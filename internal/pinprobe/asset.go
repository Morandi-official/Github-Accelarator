package pinprobe

import (
	"context"
	"net/http"
	"net/netip"
	"net/url"
	"time"
)

const (
	// Known immutable test fixture: the first 64 KiB of the public v0.3.1
	// Windows ZIP, also available in this repository's packages/v0.3.1.
	releasePath         = "/" + repo + "/releases/download/v0.3.1/Github-Accelarator-v0.3.1-windows-amd64.zip"
	apiPath             = "/repos/" + repo + "/releases/assets/878723698"
	cdnPath             = "/github-production-release-asset/1495884568/edbadaec-43e8-44a6-b6bc-2b92797fbfdf"
	releaseSize         = 65536
	releaseRange        = "bytes=0-65535"
	releaseContentRange = "bytes 0-65535/3583677"
	releaseDigest       = "fd6012bb0b0f9f6bf984d0abe45df223018677a2a22ead4af67548d00ca806ed"
)

// Asset is a short-lived public GitHub attachment ticket. It is never a
// caller-supplied URL. Do not store it on disk or pass it via arguments.
type Asset struct {
	path  string
	until time.Time
}

func (a Asset) Valid() bool      { return a.path != "" && time.Now().Before(a.until) }
func (a Asset) String() string   { return "[Release]" }
func (a Asset) GoString() string { return a.String() }

// Ticket gets a fresh attachment redirect from a github.com candidate.
func Ticket(ctx context.Context, ip netip.Addr) (Asset, error) { return obtain(ctx, web, ip) }

// APITicket is the fallback when github.com cannot be reached. Use a verified
// api.github.com address. One request counts toward the shared anonymous quota.
func APITicket(ctx context.Context, ip netip.Addr) (Asset, error) { return obtain(ctx, api, ip) }

func obtain(ctx context.Context, host string, ip netip.Addr) (Asset, error) {
	open, limit := transport, maxTime
	if host == web {
		// Avoid cutting a retried connection off just after its TCP handshake.
		open, limit = adaptiveTransport, webTCPWait+webTLSWait+webHeadWait
	}
	ctx, cancel := context.WithTimeout(ctx, limit)
	defer cancel()
	tr, err := open(ctx, host, ip)
	if err != nil {
		return Asset{}, err
	}
	defer tr.CloseIdleConnections()
	return ticket(ctx, tr, host)
}

func ticket(ctx context.Context, tr http.RoundTripper, host string) (Asset, error) {
	path := releasePath
	if host == api {
		path = apiPath
	}
	r, err := get(ctx, tr, host, path, true)
	if err != nil {
		return Asset{}, err
	}
	defer r.Body.Close()
	if r.StatusCode != http.StatusFound && r.StatusCode != http.StatusTemporaryRedirect {
		return Asset{}, errTicket
	}
	locations := r.Header.Values("Location")
	if len(locations) != 1 || len(locations[0]) > 16<<10 {
		return Asset{}, errTicket
	}
	u, err := url.Parse(locations[0])
	if err != nil || u.Scheme != "https" || u.Host != assets || u.User != nil || u.Opaque != "" || u.EscapedPath() != cdnPath || u.Fragment != "" {
		return Asset{}, errTicket
	}
	q, err := url.ParseQuery(u.RawQuery)
	if err != nil || q.Get("sig") == "" || len(q["sig"]) != 1 || len(q["se"]) != 1 {
		return Asset{}, errTicket
	}
	exp, err := time.Parse(time.RFC3339, q.Get("se"))
	now := time.Now()
	if err != nil || exp.Before(now.Add(30*time.Second)) {
		return Asset{}, errTicket
	}
	until := exp.Add(-20 * time.Second)
	if until.After(now.Add(10 * time.Minute)) {
		until = now.Add(10 * time.Minute)
	}
	return Asset{path: u.RequestURI(), until: until}, nil
}
