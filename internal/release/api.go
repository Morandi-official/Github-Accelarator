package release

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/segments"
)

var errTicket = segments.ErrTicket

type directBody struct {
	io.ReadCloser
	cancel context.CancelFunc
}

func (b directBody) Close() error {
	defer b.cancel()
	return b.ReadCloser.Close()
}

// Use each origin at most once within the downloader's 50 s header budget.
// With API preference, only availability failures permit a web fallback.
// A malformed manifest, digest or redirect is final.
func (t restricted) download(r *http.Request) (*http.Response, error) {
	if t.preferAPI {
		if tr, ok := t.RoundTripper.(*http.Transport); ok {
			// The signed redirect always lands on the asset host. Open one
			// TLS connection there while the API metadata requests run so
			// following the redirect reuses it from the idle pool.
			go warmAsset(r.Context(), tr)
		}
		resp, err := t.apiRedirect(r)
		if err != errAPI || r.Context().Err() != nil {
			return resp, err
		}
	}
	ctx, cancel := context.WithCancel(r.Context())
	timer := time.AfterFunc(8*time.Second, cancel)
	resp, err := t.RoundTripper.RoundTrip(r.Clone(ctx))
	stopped := timer.Stop()
	if err == nil && stopped && resp.StatusCode != 408 && (resp.StatusCode < 500 || resp.StatusCode == 501) {
		resp.Body = directBody{resp.Body, cancel}
		return resp, nil
	}
	cancel()
	if resp != nil {
		resp.Body.Close()
	}
	if r.Context().Err() != nil {
		return nil, r.Context().Err()
	}
	if t.preferAPI {
		return nil, errTicket
	}
	return t.apiRedirect(r)
}

type releaseAsset struct {
	ID                  int64
	Size                int64
	Name, State, Digest string
	BrowserURL          string `json:"browser_download_url"`
}

// Metadata may not widen the download scope. Only GitHub's canonical URL
// for the requested repository, exact tag and filename is acceptable.
func (a releaseAsset) matches(org, repository, tag string) bool {
	if a.ID <= 0 || a.Size < 0 || a.State != "uploaded" || !ValidLink(a.BrowserURL) {
		return false
	}
	u, _ := url.Parse(a.BrowserURL)
	p := strings.Split(strings.TrimPrefix(u.Path, "/"), "/")
	return strings.EqualFold(p[0], org) && strings.EqualFold(p[1], repository) &&
		p[3] == "download" && p[4] == tag && p[5] == a.Name
}

// Only use the numeric ID after checking the tag and canonical download URL.
// Never dial a host or follow a link supplied by the metadata.
func lookupAsset(body io.Reader, parts []string) (releaseAsset, error) {
	const limit = 4 << 20
	var metadata struct {
		Tag    string `json:"tag_name"`
		Draft  bool
		Assets []releaseAsset
	}
	data, err := io.ReadAll(io.LimitReader(body, limit+1))
	if err != nil {
		return releaseAsset{}, errAPI
	}
	if len(data) > limit || json.Unmarshal(data, &metadata) != nil ||
		metadata.Draft || metadata.Tag == "" || parts[3] == "download" && metadata.Tag != parts[4] {
		return releaseAsset{}, errTicket
	}
	var selected releaseAsset
	for _, a := range metadata.Assets {
		if a.Name != parts[5] {
			continue
		}
		if selected.ID != 0 || !a.matches(parts[0], parts[1], metadata.Tag) {
			return releaseAsset{}, errTicket
		}
		selected = a
	}
	if selected.ID == 0 {
		return releaseAsset{}, errTicket
	}
	return selected, nil
}

// Only called for a validated public attachment. Neither the Range request nor
// cookies, credentials, or a referrer belong on either API request.
func (t restricted) apiRedirect(r *http.Request) (*http.Response, error) {
	ctx, cancel := context.WithTimeout(r.Context(), 18*time.Second)
	defer cancel()
	p := strings.Split(strings.TrimPrefix(r.URL.Path, "/"), "/")
	base := "https://" + apiHost + "/repos/" + p[0] + "/" + p[1] + "/releases/"
	get := func(path, accept string) (*http.Response, error) {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, base+path, nil)
		if err != nil {
			return nil, errTicket
		}
		req.Header.Set("User-Agent", "Github-Accelarator")
		req.Header.Set("Accept-Encoding", "identity")
		req.Header.Set("Accept", accept)
		resp, err := t.RoundTripper.RoundTrip(req)
		if err != nil {
			return nil, errAPI
		}
		switch resp.StatusCode {
		case 403, 404, 408, 429, 500, 502, 503, 504:
			resp.Body.Close()
			return nil, errAPI
		}
		return resp, nil
	}
	path := "latest"
	if p[3] == "download" {
		path = "tags/" + url.PathEscape(p[4])
	}
	meta, err := get(path, "application/vnd.github+json")
	if err != nil {
		return nil, err
	}
	if meta.StatusCode != http.StatusOK {
		meta.Body.Close()
		return nil, errTicket
	}
	asset, err := lookupAsset(meta.Body, p)
	meta.Body.Close()
	if err != nil {
		return nil, err
	}
	// Keep a verified digest even if quota runs out on the second API call
	// and we have to request the original public URL instead.
	if asset.Digest != "" {
		raw, ok := strings.CutPrefix(asset.Digest, "sha256:")
		sum, err := hex.DecodeString(raw)
		if !ok || err != nil || len(sum) != sha256.Size {
			return nil, errTicket
		}
		if d, ok := r.Context().Value(digestKey{}).(*digest); ok {
			d.remember(sum)
		}
	}
	ticket, err := get("assets/"+strconv.FormatInt(asset.ID, 10), "application/octet-stream")
	if err != nil {
		return nil, err
	}
	ticket.Body.Close()
	locations := ticket.Header.Values("Location")
	if (ticket.StatusCode != 302 && ticket.StatusCode != 307) || len(locations) != 1 || !validTicket(locations[0]) {
		return nil, errTicket
	}
	// Let the existing redirect policy and range machinery handle the CDN.
	return &http.Response{StatusCode: http.StatusFound, Request: r,
		Header: http.Header{"Location": locations}, Body: http.NoBody}, nil
}

type digestKey struct{}
type digest struct {
	mu       sync.Mutex
	sum      []byte
	conflict bool
}

func (d *digest) remember(sum []byte) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.sum != nil && !bytes.Equal(sum, d.sum) {
		d.conflict = true
	}
	d.sum = sum
}

// VerifyDownload scopes optional GitHub digests to a single saved download.
// Parallel renewals of an expired CDN ticket must all agree.
func (restricted) VerifyDownload(ctx context.Context) (context.Context, func([]byte) bool) {
	d := new(digest)
	return context.WithValue(ctx, digestKey{}, d), func(sum []byte) bool {
		d.mu.Lock()
		defer d.mu.Unlock()
		return !d.conflict && (d.sum == nil || bytes.Equal(sum, d.sum))
	}
}
