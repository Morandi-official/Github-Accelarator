// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"fmt"
	"math"
	"net/netip"
	"slices"
	"strings"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
)

const (
	assetsHost = "github.githubassets.com"
	avatarHost = "avatars.githubusercontent.com"
	codeHost   = "codeload.github.com"
	cooldown   = time.Minute
	freshness  = 5 * time.Minute
	staleLimit = 15 * time.Minute
	// A single transient miss leaves the route usable; recheck it soon so
	// a brief blip does not keep a row in "波动" for most of a minute.
	transientRecheck = 2 * time.Second
	// A transient body failure is retried before a full page/edge sample
	// window so a recovered route turns green again within five seconds.
	bodyRetryDelay = time.Second
	// When every candidate is quarantined, try one recovery handshake per
	// second per slot. A short grace avoids an immediate retry loop.
	rescueInterval = time.Second
	rescueGrace    = time.Second
	// Prefer candidates that recently carried a complete body sample so a
	// large pool cannot delay retrying a known-good address past a few
	// seconds. A proven address already retried in this window yields to
	// other fresh candidates instead of being hammered every second.
	rescueFresh = 5 * time.Minute
	rescueReuse = 4 * time.Second
)

var primaryNames = []string{web, raw, release, avatarHost, assetsHost, api, codeHost}

func essential(host string) bool {
	return host == web || host == release || host == raw || host == avatarHost || host == assetsHost
}

// All mutable ratings belong to the controller. A relay gets only an
// immutable list of exact public addresses authenticated on this network.
type peer struct {
	ip                                                  netip.Addr
	source                                              string
	lastTLS, lastBody, nextTLS, nextBody, blocked, seen time.Time
	latency, jitter                                     time.Duration
	pulse, body                                         pinprobe.Sample
	ok, bad, misses                                     int
	tlsBusy, bodyBusy, official                         bool
	longWeb, alternate, mainSite, partial               bool
	lastAttempt, blockedAt                              time.Time
	lastGoodBody, lastRescue                            time.Time
	transient, prefix                                   bool
	seedOrder                                           int
	activeAt, lastNoise, demoted                        time.Time
	activeBPS                                           int64
	lastError                                           string
	quietCount                                          int
}

func (p *peer) approved(now time.Time) bool {
	return !p.lastTLS.IsZero() && now.Sub(p.lastTLS) < staleLimit && resolve.Public(p.ip)
}
func (p *peer) healthy(now time.Time) bool {
	limit := freshness
	if p.mainSite {
		limit = 90 * time.Second
	}
	return p.approved(now) && p.blocked.IsZero() && now.Sub(p.lastTLS) < limit
}
func (p *peer) content(now time.Time) bool {
	limit := staleLimit
	if p.mainSite {
		limit = 90 * time.Second
	}
	return p.healthy(now) && !p.lastBody.IsZero() && now.Sub(p.lastBody) < limit && p.body.Status == "" && p.body.Bytes > 0
}
func (p *peer) score(now time.Time) float64 {
	ratio := float64(p.ok+1) / float64(p.ok+p.bad+2)
	rtt := float64(p.latency+p.jitter) / float64(time.Second)
	score := 45*ratio + 20/(1+rtt) + 10/(1+max(0, now.Sub(p.lastTLS).Seconds())/60)
	if p.official {
		score += 2
	}
	if p.content(now) {
		if p.mainSite {
			// Reward high sustained rates but discount older observations.
			speed := min(110, math.Log2(1+float64(max(p.rate(now), 0))/(60<<10))*20)
			if !p.observed(now) && now.Sub(p.lastBody) >= time.Minute {
				speed *= 0.4
			}
			score += 25 + speed - min(12, p.body.TTFB.Seconds()*3) - 10/(1+rtt)
			if p.slow(now) {
				score -= 24
			}
		} else {
			// File edges can differ by more than an order of magnitude
			// (58 KiB/s to 3.2 MiB/s observed on one campus network).
			// Keep that difference visible so a fast edge is not tied
			// with a much slower one at the same bonus cap.
			score += 20 + min(48, math.Log2(1+float64(max(p.rate(now), 0))/(32<<10))*8)
			if p.slow(now) {
				score -= 18
			}
		}
	} else if p.body.Status != "" {
		score -= 30
	}
	if p.observed(now) && !p.content(now) && !p.mainSite {
		// Hosts without a verified body sample still benefit from live
		// throughput estimates when ordering backup endpoints.
		score += min(30, math.Log2(1+float64(max(p.activeBPS, 0))/(32<<10))*6)
		if p.activeBPS < slowEdgeBPS {
			score -= 12
		}
	}
	if p.partial {
		score -= 16
	}
	if p.misses > 0 {
		score -= 22
	}
	if !p.blocked.IsZero() {
		score -= 1000
	}
	return score
}
func (p *peer) quarantine(now time.Time, d time.Duration, transient bool) {
	// Never let an in-flight relay error shorten a trust/content quarantine.
	if !p.transient && p.blocked.After(now) && transient {
		return
	}
	p.activeAt, p.activeBPS = time.Time{}, 0
	p.blockedAt, p.blocked, p.transient = now, now.Add(d), transient
	p.nextTLS, p.nextBody, p.lastBody = p.blocked, p.blocked, time.Time{}
}
func (p *peer) sample(now time.Time, kind string, s pinprobe.Sample) {
	p.record(now, kind, s, false)
}
func (p *peer) record(now time.Time, kind string, s pinprobe.Sample, fast bool) {
	if kind == "TLS" {
		p.tlsBusy = false
		p.pulse = s
	} else if kind == "正文" {
		p.bodyBusy, p.prefix = false, false
		if p.mainSite && s.Status == "" {
			s.Slow = slowWeb(s)
		}
		p.body = s
		p.nextBody = now.Add(5 * time.Minute)
		if p.mainSite {
			p.nextBody = now.Add(15 * time.Second)
		}
	}
	if p.ok+p.bad >= 24 {
		p.ok = (p.ok + 1) / 2
		p.bad = (p.bad + 1) / 2
	}
	if s.Status != "" {
		p.bad++
		p.misses++
		hard := s.Status == "证书失败" || s.Status == "内容不符" || s.Status == "目标无效"
		if hard {
			p.lastTLS = time.Time{}
			p.lastBody = time.Time{}
		}
		// A failed race excludes only this peer. Canceled losing sockets
		// do not constitute failures. Never stop existing data transfers.
		stalled := s.Status == "正文停滞" || s.Status == pinprobe.NoWebHeaders
		if hard || p.misses >= 2 || kind == "接力" || stalled {
			delay := cooldown
			if !hard && !stalled {
				delay = 30 * time.Second
				if fast {
					delay = 15 * time.Second
				}
			}
			p.quarantine(now, delay, !hard && !stalled)
		} else {
			p.nextTLS = now.Add(transientRecheck)
			if kind == "正文" {
				p.nextBody = now.Add(bodyRetryDelay)
			}
		}
		return
	}
	p.ok++
	// A ServerHello prefix alone does not authenticate the server and
	// cannot extend the certificate lifetime or erase heartbeat failures.
	if kind != "接力" {
		if !p.blocked.After(now) {
			// A timeout expiring only permits a new certificate check.
			// ServerHello alone cannot readmit a quarantined address.
			p.blocked, p.blockedAt, p.transient = time.Time{}, time.Time{}, false
		}
		p.lastTLS = now
		p.misses = 0
		if kind == "正文" {
			p.lastBody = now
			p.lastGoodBody = now
		}
	}
	elapsed := s.TCP + s.TLS
	if elapsed <= 0 {
		elapsed = s.Elapsed
	}
	if elapsed <= 0 {
		return
	}
	if p.latency == 0 {
		p.latency = elapsed
		return
	}
	p.jitter = (p.jitter*3 + (elapsed - p.latency).Abs()) / 4
	p.latency = (p.latency*3 + elapsed) / 4
}

type group struct {
	host                                                 string
	main                                                 bool
	peers                                                map[netip.Addr]*peer
	nextDNS, nextPulse, nextRescue                       time.Time
	rescue                                               map[netip.Addr]bool
	looking, emptyDNS                                    bool
	status                                               string
	lastWinner, prior                                    netip.Addr
	lastHandshake, lastContent, lastNoRoute, nextExplore time.Time
	lastCompare, nextCompare, lastActivity               time.Time
}

func (g *group) seed(list []route.Candidate, v6 bool, now time.Time) {
	// Expired or never-reachable DNS entries do not grow without bound.
	for ip, p := range g.peers {
		if !p.approved(now) && !p.bodyBusy && !p.tlsBusy && now.Sub(p.seen) > staleLimit {
			delete(g.peers, ip)
		}
	}
	for _, c := range list {
		ip := c.IP.Unmap()
		if !resolve.PublicForHost(g.host, ip) || !v6 && ip.Is6() {
			continue
		}
		p := g.peers[ip]
		if p == nil {
			capacity := 32
			if g.host == web {
				// Up to 12 cached + 12 current + 15 supplemental + 8 custom addresses,
				// and room for some subsequent DNS rotation.
				capacity = 56
			}
			if len(g.peers) >= capacity {
				continue
			}
			p = &peer{ip: ip, mainSite: g.host == web}
			g.peers[ip] = p
		}
		p.seen = now
		if strings.Contains(p.source, "历史") && !strings.Contains(c.Source, "历史") {
			p.source = "历史、" + c.Source
		} else {
			p.source = c.Source
		}
	}
}
func (g *group) ranked(now time.Time) []*peer {
	var ready []*peer
	for _, p := range g.peers {
		if p.healthy(now) {
			ready = append(ready, p)
		}
	}
	slices.SortFunc(ready, func(a, b *peer) int {
		good := func(p *peer) bool { return p.preferred(now) }
		if good(a) != good(b) {
			if good(a) {
				return -1
			}
			return 1
		}
		x, y := a.score(now), b.score(now)
		if x > y {
			return -1
		}
		if x < y {
			return 1
		}
		return a.ip.Compare(b.ip)
	})
	return ready
}

// Two good body samples take priority over a third address that wins
// short handshakes but stalls on content. When there is only one working
// sample, still allow a second authenticated IP as a rescue path.
func relayPicks(ranked []*peer, now time.Time) []netip.Addr {
	var good, backups []netip.Addr
	for _, p := range ranked {
		if !p.healthy(now) {
			continue
		}
		if p.preferred(now) {
			good = append(good, p.ip)
		} else {
			backups = append(backups, p.ip)
		}
	}
	if len(good) >= 2 {
		return good[:min(3, len(good))]
	}
	return append(good, backups[:min(len(backups), 3-len(good))]...)
}

type journal interface {
	Event(string)
	Snapshot(string)
}
type timeline struct {
	lines    []string
	recorder journal
}

func (l *timeline) log(t time.Time, format string, args ...any) {
	if len(l.lines) >= 320 {
		l.lines = slices.Clone(l.lines[len(l.lines)-260:])
	}
	line := t.Format("15:04:05") + " " + fmt.Sprintf(format, args...)
	l.lines = append(l.lines, line)
	if l.recorder != nil {
		l.recorder.Event(line)
	}
}
func sampleReport(s pinprobe.Sample) string {
	status := s.Status
	if status == "" {
		status = "成功"
		if s.Slow {
			status = "慢"
		}
	}
	return fmt.Sprintf("%s TCP=%d TLS=%d TTFB=%d 64KiB=%d 总计=%d ms 字节=%d 速率=%d B/s", status, s.TCP.Milliseconds(), s.TLS.Milliseconds(), s.TTFB.Milliseconds(), s.First64.Milliseconds(), s.Elapsed.Milliseconds(), s.Bytes, s.BPS)
}

// Keep counters and decisions on every event, but avoid letting repeated
// failures on the same address evict transitions from the visible log.
func (p *peer) logSample(now time.Time, status string) bool {
	if status != "" && status == p.lastError && now.Sub(p.lastNoise) < time.Minute {
		p.quietCount++
		return false
	}
	p.lastError, p.lastNoise = status, now
	return true
}
