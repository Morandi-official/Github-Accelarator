// SPDX-License-Identifier: GPL-3.0-only
package pin

import (
	"context"
	"errors"
	"maps"
	"net/netip"
	"slices"
	"sync/atomic"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/diaglog"
	"github.com/Morandi-official/Github-Accelarator/internal/edgeprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/hostfile"
	"github.com/Morandi-official/Github-Accelarator/internal/pinprobe"
	"github.com/Morandi-official/Github-Accelarator/internal/pinview"
	"github.com/Morandi-official/Github-Accelarator/internal/route"
	"github.com/Morandi-official/Github-Accelarator/internal/webrelay"
	"github.com/Morandi-official/Github-Accelarator/internal/winproxy"
)

type poolServer interface {
	Close()
	CountHost(string) uint64
}
type campusConfig struct {
	fast         bool
	demand       func([]netip.Addr) bool
	progress     func(context.Context, string, netip.Addr, pinprobe.Asset, string, func(pinprobe.Sample)) pinprobe.Sample
	partials     func(string) []netip.Addr
	markPartial  func(string, netip.Addr, bool)
	detect       func() winproxy.State
	network      func() (string, bool)
	load         func(string) map[string][]netip.Addr
	save         func(string, map[string][]netip.Addr)
	apply        writer
	listen       func(context.Context, func(string) []netip.Addr, func(string, netip.Addr, time.Duration, bool)) (poolServer, error)
	lookup       func(context.Context, string, bool) []route.Candidate
	beat         func(context.Context, string, netip.Addr) pinprobe.Sample
	recheck      func(context.Context, netip.Addr) pinprobe.Sample
	recover      func(context.Context, string, netip.Addr) pinprobe.Sample
	alternatives func(time.Time) []route.Candidate
	measure      func(context.Context, string, netip.Addr, pinprobe.Asset, string) pinprobe.Sample
	meta         func(context.Context, netip.Addr) ([]netip.Prefix, []netip.Prefix)
	ticket       func(context.Context, netip.Addr, netip.Addr) pinprobe.Asset
	edge         func(context.Context) string
	download     func()
	policy       string
	interval     time.Duration
	recorder     journal
}

func defaults() campusConfig {
	return campusConfig{
		partials: winproxy.WebPartials, markPartial: winproxy.MarkWebPartial,
		detect: winproxy.DetectForPins, network: winproxy.CampusNetwork, load: winproxy.LoadPeers, save: winproxy.SavePeers, apply: hostfile.Apply,
		lookup: route.CampusCandidates, beat: pinprobe.Heartbeat,
		recheck: pinprobe.RecheckWeb, recover: pinprobe.Recovery, alternatives: route.WebSeeds, measure: pinprobe.Measure, meta: route.GitHubMeta, ticket: fetchTicket,
		policy: edgeprobe.Policy(), interval: 500 * time.Millisecond,
		listen: func(ctx context.Context, pick func(string) []netip.Addr, report func(string, netip.Addr, time.Duration, bool)) (poolServer, error) {
			return webrelay.StartPool(ctx, pick, report)
		},
	}
}

// Each network generation owns its own channel and relay. A canceled probe
// cannot publish results to a subsequent network, even after a fast reconnect.
type cycle struct {
	ctx                               context.Context
	cancel                            context.CancelFunc
	cfg                               campusConfig
	current                           winproxy.State
	key                               string
	v6                                bool
	started                           time.Time
	events                            chan event
	log                               *timeline
	groups                            map[string]*group
	names                             []string
	relay                             poolServer
	unavailable                       bool
	offered                           atomic.Value // map[string][]netip.Addr, immutable
	applied, desired                  map[string]netip.Addr
	skipped                           []string
	review, saveAt                    time.Time
	pending                           map[string][]netip.Addr
	dnsJobs, tlsJobs, bodyJobs        int
	asset                             pinprobe.Asset
	css                               string
	webRanges, apiRanges              []netip.Prefix
	nextMeta, nextTicket, nextEdge    time.Time
	metaBusy, ticketBusy, edgeBusy    bool
	edgeStatus                        string
	edgeCancel                        context.CancelFunc
	edgeSeq                           int
	webStats                          webAttempts
	cdn                               cdnRecovery
	nextPoll, nextDemand, demandUntil time.Time
	repairUntil                       time.Time
	repairHost                        string
}

// initialDNSDelay spreads secondary host refreshes so thirty domains do
// not start their first heartbeat in the same second after launch.
func initialDNSDelay(index int) time.Duration {
	if index < len(primaryNames) {
		return 0
	}
	return 3*time.Second + time.Duration(index-len(primaryNames))*250*time.Millisecond
}

func (cfg campusConfig) begin(parent context.Context, state winproxy.State, direct bool, log *timeline, now time.Time) *cycle {
	ctx, cancel := context.WithCancel(parent)
	key, v6 := cfg.network()
	c := &cycle{ctx: ctx, cancel: cancel, cfg: cfg, current: state, key: key, v6: v6, started: now, log: log,
		events: make(chan event, 192), groups: make(map[string]*group), pending: make(map[string][]netip.Addr),
		names: slices.Clone(primaryNames), saveAt: now.Add(15 * time.Second)}
	for _, host := range hostfile.AllHosts() {
		if !slices.Contains(primaryNames, host) {
			c.names = append(c.names, host)
		}
	}
	cached := cfg.load(key)
	for i, h := range c.names {
		g := &group{host: h, main: i < len(primaryNames), peers: make(map[netip.Addr]*peer)}
		c.groups[h] = g
		if !g.main {
			g.nextDNS = now.Add(initialDNSDelay(i))
		}
		if h == "gist.github.com" {
			continue
		} // Rebuild only from fresh encrypted DNS.
		for _, ip := range cached[h] {
			g.seed([]route.Candidate{{IP: ip, Source: "历史"}}, v6, now)
		}
	}
	if cfg.partials != nil {
		for _, ip := range cfg.partials(key) {
			if p := c.groups[web].peers[ip.Unmap()]; p != nil {
				p.partial = true
				p.source = "历史·半通"
			}
		}
	}
	c.log.log(now, "新网络。IPv6=%t，历史地址一律重新验证", v6)
	if !direct {
		c.offered.Store(map[string][]netip.Addr{})
		// Remove the hosts rows before closing the listener on every exit path.
		server, err := cfg.listen(context.WithoutCancel(ctx), func(h string) []netip.Addr {
			ips := c.routes()[h]
			if len(ips) == 0 {
				// Only an allowed SNI reaches this callback. Cached loopback
				// addresses can outlive a withdrawn hosts row in a browser.
				select {
				case c.events <- event{kind: "无路由", host: h}:
				default:
				}
			}
			return ips
		}, func(h string, ip netip.Addr, d time.Duration, ok bool) {
			s := pinprobe.Sample{Elapsed: d}
			if !ok {
				s.Status = "接力失败"
			}
			select {
			case c.events <- event{kind: "接力", host: h, ip: ip, s: s}:
			default:
			}
		})
		if err != nil {
			c.unavailable = true
			log.log(now, "本机 443 监听失败，使用公网地址")
		} else {
			c.relay = server
			if observer, ok := server.(interface{ Observe(func(string, netip.Addr, int64)) }); ok {
				observer.Observe(func(host string, ip netip.Addr, bps int64) {
					select {
					case c.events <- event{kind: "下行", host: host, ip: ip, s: pinprobe.Sample{BPS: bps}}:
					default:
					}
				})
			}
		}
	}
	return c
}
func (c *cycle) close() {
	c.cancel()
	if c.relay != nil {
		c.relay.Close()
	}
}

// Reset the listener snapshot on every tick, including ticks on which hosts
// stays unchanged. Public IP rotation never requires rewriting a relay row.
func (c *cycle) mappings(now time.Time, public bool) (map[string]netip.Addr, map[string][]netip.Addr) {
	pins := map[string]netip.Addr{}
	pool := map[string][]netip.Addr{}
	for _, host := range c.names {
		g := c.groups[host]
		ranked := g.ranked(now)
		if public {
			if !g.main || !c.applied[host].IsValid() {
				continue
			}
			for _, p := range ranked {
				if p.content(now) && p.misses == 0 && now.Sub(p.lastBody) < freshness {
					pins[host] = p.ip
					break
				}
			}
			continue
		}
		if len(ranked) == 0 {
			continue
		}
		best := ranked[0]
		if g.prior != best.ip {
			c.log.log(now, "%s 首选 %s", host, best.ip)
			g.prior = best.ip
		}
		if c.relay == nil {
			// Avoid continually replacing a working public pin for tiny timing changes.
			if prev := g.peers[c.applied[host]]; prev != nil && prev.healthy(now) && prev.misses == 0 && prev.score(now)+4 >= best.score(now) {
				best = prev
			}
			pins[host] = best.ip
			continue
		}
		if ips := relayPicks(ranked, now); len(ips) > 0 {
			pool[host] = ips
			pins[host] = hostfile.RelayAddr(host)
		}
	}
	return pins, pool
}

var changedRoute = errors.New("网络已切换")

func (c *cycle) commit(now time.Time) error {
	pins, pool := c.mappings(now, false)
	before := c.routes()
	if c.relay != nil {
		for host, ip := range c.applied {
			if ip == hostfile.RelayAddr(host) && len(before[host]) == 0 {
				c.alertRoute(host, now)
			}
		}
	}
	if !maps.Equal(c.desired, pins) || !now.Before(c.review) {
		if c.cfg.detect() != c.current || c.ctx.Err() != nil {
			return changedRoute
		}
		// Prepare new upstreams BEFORE publishing the hosts block. Keep
		// outgoing routes until Windows has removed the old rows. Never
		// mutate either snapshot while a session may be reading it.
		if c.relay != nil {
			staged := maps.Clone(pool)
			for host, old := range before {
				if len(staged[host]) == 0 && c.applied[host] == hostfile.RelayAddr(host) {
					staged[host] = old
				}
			}
			c.offered.Store(staged)
		}
		skipped, err := c.cfg.apply(pins)
		if err != nil {
			return err
		}
		if c.cfg.detect() != c.current || c.ctx.Err() != nil {
			return changedRoute
		}
		c.desired, c.skipped, c.review = pins, skipped, now.Add(2*time.Second)
		actual := maps.Clone(pins)
		for _, host := range skipped {
			delete(actual, host)
		}
		for _, h := range c.names {
			if actual[h] == c.applied[h] {
				continue
			}
			if actual[h].IsValid() {
				c.log.log(now, "hosts %s → %s", h, actual[h])
			} else {
				c.log.log(now, "hosts 移除 %s", h)
			}
			if h == web {
				c.resetEdge()
			}
		}
		c.applied = actual
	}
	if c.relay != nil {
		for _, h := range c.skipped {
			delete(pool, h)
		}
		c.offered.Store(pool)
		// A loopback row can be unchanged even though the browser will
		// reach an entirely different set of web endpoints.
		if len(before[web]) > 0 && len(pool[web]) > 0 && !slices.ContainsFunc(pool[web], func(ip netip.Addr) bool { return slices.Contains(before[web], ip) }) {
			c.resetEdge()
			c.log.log(now, "主站上游已全部更换，重新验证 Edge")
		}
		for _, h := range c.names {
			if !slices.Equal(before[h], pool[h]) {
				if len(pool[h]) > 0 {
					c.log.log(now, "%s 接力路由 %v", h, pool[h])
				} else {
					c.log.log(now, "%s 撤销接力路由", h)
				}
			}
		}
	}
	if !now.Before(c.saveAt) && len(c.pending) > 0 {
		c.cfg.save(c.key, c.pending)
		c.pending = map[string][]netip.Addr{}
		c.saveAt = now.Add(2 * time.Minute)
	}
	return nil
}
func (c *cycle) resetEdge() {
	if c.edgeCancel != nil {
		c.edgeCancel()
		c.edgeCancel = nil
	}
	c.edgeSeq++
	c.nextEdge = time.Time{}
	c.edgeStatus = ""
	c.edgeBusy = false
}
func (c *cycle) refresh(now time.Time, onlyWeb bool) {
	c.resetEdge()
	for _, g := range c.groups {
		if onlyWeb && g.host != web {
			continue
		}
		g.nextDNS = now
		g.nextPulse = now
		g.nextCompare = time.Time{}
		g.lastCompare = time.Time{}
		for _, p := range g.peers {
			p.nextTLS = now
			p.nextBody = now
		}
	}
	c.nextTicket = now
}

func RunDesktop(ctx context.Context, states chan pinview.State, actions <-chan string, check func(context.Context) string, directOnly bool) error {
	_, err := RunWindow(ctx, states, actions, check, nil, directOnly)
	return err
}
func RunWindow(ctx context.Context, states chan pinview.State, actions <-chan string, check func(context.Context) string, download func(), directOnly bool) (bool, error) {
	cfg := defaults()
	cfg.edge, cfg.download = check, download
	cfg.demand, cfg.progress = winproxy.WebDemand, pinprobe.MeasureProgress
	if recorder, err := diaglog.Open(); err == nil && recorder != nil {
		cfg.recorder = recorder
		defer recorder.Close()
	}
	return cfg.run(ctx, states, actions, directOnly)
}

func (cfg campusConfig) run(ctx context.Context, states chan pinview.State, actions <-chan string, direct bool) (keep bool, err error) {
	ticker := time.NewTicker(cfg.interval)
	defer ticker.Stop()
	var c *cycle
	var events <-chan event
	l := timeline{recorder: cfg.recorder}
	var snapshotAt time.Time
	sendState := func(v pinview.State, now time.Time) {
		if cfg.recorder != nil && !now.Before(snapshotAt) {
			cfg.recorder.Snapshot(v.Diagnostic)
			snapshotAt = now.Add(2 * time.Second)
		}
		publish(states, v)
	}
	paused := false
	var current winproxy.State
	clear := func() error {
		if c != nil {
			c.cancel()
		}
		_, e := cfg.apply(nil)
		if c != nil {
			c.close()
			c = nil
			events = nil
		}
		if e == nil {
			l.log(time.Now(), "已撤销本程序的 hosts 映射")
		} else {
			l.log(time.Now(), "撤销 hosts 映射失败")
		}
		snapshotAt = time.Time{}
		return e
	}
	defer func() {
		if !keep || err != nil {
			err = errors.Join(err, clear())
		} else if c != nil {
			c.close()
		}
	}()
	if err = clear(); err != nil {
		return false, err
	}
	for {
		if ctx.Err() != nil {
			return false, nil
		}
		now := time.Now()
		state := cfg.detect()
		if state != current || paused && c != nil {
			if c != nil {
				if err = clear(); err != nil {
					return false, err
				}
			}
			current = state
			l.log(now, "网络模式 %s", state.Mode)
		}
		if state.Mode == "direct" && !paused {
			if c == nil {
				c = cfg.begin(ctx, state, direct, &l, now)
				events = c.events
			}
			if err = c.commit(now); err != nil {
				if errors.Is(err, changedRoute) {
					if err = clear(); err != nil {
						return false, err
					}
					continue
				}
				return false, err
			}
			c.schedule(now)
			sendState(c.view(now), now)
		} else {
			sendState(cfg.inactive(current, paused, &l), now)
		}
	wait:
		for {
			select {
			case <-ctx.Done():
				return false, nil
			case <-ticker.C:
				break wait
			case e := <-events:
				c.receive(e, time.Now())
				// Certificate and body results change routing and row
				// status. Apply them immediately instead of waiting for
				// the next half-second tick so recovery is not delayed.
				if e.kind == "TLS" || e.kind == "正文" {
					break wait
				}
			case action, ok := <-actions:
				if !ok {
					return false, nil
				}
				now = time.Now()
				switch action {
				case "fast", "gentle":
					cfg.fast = action == "fast"
					if c != nil {
						c.cfg.fast = cfg.fast
					}
					l.log(now, "切换为%s", cfg.modeName())
				case "pause":
					paused = true
				case "resume":
					paused = false
				case "download":
					if cfg.download != nil {
						cfg.download()
					}
				case "refresh", "retry":
					if c != nil {
						c.refresh(now, action == "retry")
					}
				case "edge":
					if c != nil && !c.edgeBusy {
						c.resetEdge()
					}
				case "switch":
					if c == nil {
						continue
					}
					c.resetEdge()
					if srv := c.relay; srv != nil {
						direct = true
						c.relay = nil
						err = c.commit(now)
						if err != nil {
							c.relay = srv
							if errors.Is(err, changedRoute) {
								if err = clear(); err != nil {
									return false, err
								}
								break
							}
							return false, err
						}
						srv.Close()
						c.offered.Store(map[string][]netip.Addr{})
						l.log(now, "手动退回公网 IP")
					} else if p := c.groups[web].peers[c.applied[web]]; p != nil && len(c.groups[web].ranked(now)) > 1 {
						p.quarantine(now, cooldown, false)
						p.nextTLS = p.blocked
					}
				case "keep":
					if c == nil || cfg.detect() != current || ctx.Err() != nil {
						return false, nil
					}
					pins, _ := c.mappings(now, true)
					if len(pins) == 0 {
						return false, nil
					}
					skipped, e := cfg.apply(pins)
					if e != nil {
						return false, e
					}
					return len(skipped) < len(pins) && cfg.detect() == current && ctx.Err() == nil, nil
				}
				break wait
			}
		}
	}
}
