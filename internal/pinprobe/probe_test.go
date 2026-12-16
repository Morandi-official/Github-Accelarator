package pinprobe

import (
	"bytes"
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math/big"
	"net"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"net/url"
	"strings"
	"testing"
	"time"
)

type responseFunc func(*http.Request) (*http.Response, error)

func (f responseFunc) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func reply(status int, kind, body string) *http.Response {
	return &http.Response{StatusCode: status, Header: http.Header{"Content-Type": []string{kind}}, Body: io.NopCloser(strings.NewReader(body)), ContentLength: int64(len(body))}
}

func redirect(path string) *http.Response {
	r := reply(302, "text/html", "")
	r.Header.Set("Location", path)
	return r
}

func fixture() string {
	return "https://" + assets + cdnPath + "?sig=private&se=" + url.QueryEscape(time.Now().Add(time.Hour).UTC().Format(time.RFC3339))
}

func TestRejectsOtherDomainsAndSpecialAddresses(t *testing.T) {
	ctx := context.Background()
	for _, v := range []string{"10.0.0.2", "127.1.2.3", "198.18.0.1", "169.254.1.2", "::1", "fe80::1", "::ffff:10.0.0.1"} {
		ip := netip.MustParseAddr(v)
		if _, err := Check(ctx, web, ip, Asset{}); !errors.Is(err, errTarget) {
			t.Fatal(v, err)
		}
		if _, err := Ticket(ctx, ip); !errors.Is(err, errTarget) {
			t.Fatal(v, err)
		}
		if _, err := APITicket(ctx, ip); !errors.Is(err, errTarget) {
			t.Fatal(v, err)
		}
		if err := Git(ctx, ip); !errors.Is(err, errTarget) {
			t.Fatal(v, err)
		}
	}
	ip := netip.MustParseAddr("140.82.114.3")
	for _, host := range []string{"github.com.example", "github.com:443", "github.com/", "api.github.com@localhost", "example.com", "foo.github.com"} {
		if _, err := Check(ctx, host, ip, Asset{}); !errors.Is(err, errTarget) {
			t.Fatal(host, err)
		}
	}
	if _, err := Check(ctx, assets, ip, Asset{}); !errors.Is(err, errTicket) {
		t.Fatal(err)
	}
	tr, err := transport(ctx, web, ip)
	if err != nil || tr.Proxy != nil || tr.TLSClientConfig.InsecureSkipVerify || tr.TLSClientConfig.ServerName != web || tr.TLSClientConfig.MinVersion < tls.VersionTLS12 {
		t.Fatal(err)
	}
	for _, a := range []string{web + ":80", api + ":443", "localhost:443"} {
		if _, err := tr.DialContext(ctx, "tcp", a); !errors.Is(err, errTarget) {
			t.Fatal(a, err)
		}
	}
}

func TestSampleBoundedNoCredentials(t *testing.T) {
	ctx := context.Background()
	calls := 0
	body := strings.NewReader("<title>GitHub - " + repo + "</title>" + strings.Repeat("x", 512<<10))
	start := body.Len()
	tr := responseFunc(func(r *http.Request) (*http.Response, error) {
		calls++
		if r.Method != "GET" || r.Header.Get("User-Agent") != "Github-Accelarator" || r.Header.Get("Accept-Encoding") != "identity" || r.URL.Scheme != "https" || r.Host != web {
			t.Fatal(r.Host, r.Method)
		}
		for _, name := range []string{"Cookie", "Referer", "Authorization", "Proxy-Authorization"} {
			if r.Header.Get(name) != "" {
				t.Fatal(name)
			}
		}
		if r.URL.Path == releasePath {
			if r.Header.Get("Range") != releaseRange || r.Header.Get("Accept") != "application/octet-stream" {
				t.Error("wrong range or content type")
			}
			return redirect(fixture()), nil
		}
		if r.URL.Path != "/"+repo || r.URL.RawQuery != "" {
			t.Fatal(r.URL.Path)
		}
		res := reply(200, "text/html; charset=utf-8", "")
		res.Body = io.NopCloser(body)
		res.ContentLength = int64(start)
		return res, nil
	})
	result, err := check(ctx, tr, web, Asset{})
	if err != nil || calls != 2 || !result.Asset.Valid() || result.BPS <= 0 || result.Delay < 0 || result.Bytes != 32<<10 || start-body.Len() != 32<<10 {
		t.Fatal(calls, result, err)
	}
	text, _ := json.Marshal(result)
	if strings.Contains(string(text)+fmt.Sprintf("%+v %#v", result, result), "private") {
		t.Fatal("ticket exposed in result")
	}
	body.Seek(0, io.SeekStart)
	if _, err := check(ctx, tr, web, result.Asset); err != nil || calls != 3 {
		t.Fatal(calls, err)
	}
	apiTicket, err := ticket(ctx, responseFunc(func(r *http.Request) (*http.Response, error) {
		if r.Host != api || r.URL.Path != apiPath {
			t.Error("unexpected API ticket path")
		}
		return redirect(fixture()), nil
	}), api)
	if err != nil || !apiTicket.Valid() {
		t.Fatal(err)
	}
}

func TestRejectsCaptivePortalAndMisleadingReplies(t *testing.T) {
	ctx := context.Background()
	for _, host := range []string{web, api, raw, avatars, icons, code} {
		for _, status := range []int{200, 302, 403, 429} {
			tr := responseFunc(func(r *http.Request) (*http.Response, error) {
				return reply(status, "text/html", "<title>Wi-Fi Sign In</title> Continue to Morandi-official/Github-Accelarator"), nil
			})
			if _, err := check(ctx, tr, host, Asset{}); err == nil {
				t.Fatal("accepted", host, status)
			}
		}
	}
	tr := responseFunc(func(req *http.Request) (*http.Response, error) {
		if req.URL.Path == releasePath {
			return redirect("https://other.example.net/login"), nil
		}
		return reply(200, "text/html", "<title>GitHub - "+repo+"</title>"), nil
	})
	if r, err := check(ctx, tr, web, Asset{}); err != nil || r.Asset.Valid() {
		t.Error("valid web route should not depend on ticket", err)
	}
}

func TestTicketTrustAndAssetBounds(t *testing.T) {
	good := fixture()
	for _, bad := range []string{
		strings.Replace(good, "https://", "http://", 1),
		strings.Replace(good, assets, assets+".example", 1),
		strings.Replace(good, assets, "user@"+assets, 1),
		strings.Replace(good, assets, assets+":443", 1),
		strings.Replace(good, cdnPath, "/another-file", 1),
		strings.Replace(good, cdnPath, "/../"+cdnPath, 1),
		strings.Replace(good, "sig=", "nosig=", 1),
		strings.Replace(good, "se=", "se=2000-01-01T00:00:00Z&dummy=", 1),
		good + "&sig=other", good + "#fragment", good + strings.Repeat("!", 17<<10),
	} {
		tr := responseFunc(func(*http.Request) (*http.Response, error) { return redirect(bad), nil })
		if a, err := ticket(context.Background(), tr, web); !errors.Is(err, errTicket) || a.Valid() {
			t.Fatal("unsafe ticket accepted")
		}
	}
	a := Asset{path: strings.TrimPrefix(good, "https://"+assets), until: time.Now().Add(time.Minute)}
	if (Asset{path: a.path, until: time.Now().Add(-time.Second)}).Valid() {
		t.Fatal("expired ticket")
	}
	for _, test := range []string{"ignored", "truncated", "wrong range", "wrong hash", "timeout", "error"} {
		t.Run(test, func(t *testing.T) {
			body := bytes.NewReader(bytes.Repeat([]byte{1}, 256<<10))
			tr := responseFunc(func(r *http.Request) (*http.Response, error) {
				if r.URL.String() != good || r.Header.Get("Range") != releaseRange || r.Header.Get("Referer") != "" {
					t.Fatal("wrong request")
				}
				v := reply(206, "application/octet-stream", "")
				v.Body = io.NopCloser(body)
				v.Header.Set("Content-Range", releaseContentRange)
				v.ContentLength = releaseSize
				switch test {
				case "ignored":
					v.StatusCode = 200
				case "truncated":
					v.ContentLength--
				case "wrong range":
					v.Header.Set("Content-Range", "bytes 0-65535/500000")
				case "error":
					return nil, errors.New(good)
				case "timeout":
					return nil, fmt.Errorf("%s: %w", good, context.DeadlineExceeded)
				}
				return v, nil
			})
			_, err := check(context.Background(), tr, assets, a)
			if err == nil || strings.Contains(err.Error(), "private") {
				t.Fatal("unexpected success or leaked secret")
			}
			if test == "wrong hash" && body.Len() != 256<<10-releaseSize {
				t.Fatal("exceeded body limit")
			}
			if test != "wrong hash" && body.Len() != 256<<10 {
				t.Fatal("read unexpected body")
			}
		})
	}
}

func TestHTTPSNameAndChain(t *testing.T) {
	keyPublic, key, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	cert := &x509.Certificate{SerialNumber: big.NewInt(1), DNSNames: []string{api}, NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(time.Hour)}
	der, err := x509.CreateCertificate(rand.Reader, cert, cert, keyPublic, key)
	if err != nil {
		t.Fatal(err)
	}
	s := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != api || r.TLS.ServerName != api || r.URL.Path != "/rate_limit" {
			t.Error("SNI, Host or path changed")
		}
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, `{"resources":{"core":{"limit":60}}}`)
	}))
	// Keep the trusted loopback stages distinguishable even on Windows
	// where an entire local handshake can complete in one clock tick.
	s.TLS = &tls.Config{Certificates: []tls.Certificate{{Certificate: [][]byte{der}, PrivateKey: key}}, GetConfigForClient: func(*tls.ClientHelloInfo) (*tls.Config, error) {
		time.Sleep(20 * time.Millisecond)
		return nil, nil
	}}
	s.StartTLS()
	defer s.Close()
	for _, test := range []string{"untrusted", "mismatch", "trusted"} {
		t.Run(test, func(t *testing.T) {
			host := api
			if test == "mismatch" {
				host = web
			}
			ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
			defer cancel()
			tr, err := transport(ctx, host, netip.MustParseAddr("20.205.243.168"))
			if err != nil {
				t.Fatal(err)
			}
			defer tr.CloseIdleConnections()
			tr.DialContext = func(ctx context.Context, _, _ string) (net.Conn, error) {
				time.Sleep(20 * time.Millisecond)
				return (&net.Dialer{}).DialContext(ctx, "tcp", s.Listener.Addr().String())
			}
			tr.TLSClientConfig.RootCAs = x509.NewCertPool()
			if test != "untrusted" {
				tr.TLSClientConfig.RootCAs.AddCert(s.Certificate())
			}
			_, err = check(ctx, tr, host, Asset{})
			if test == "trusted" && err != nil {
				t.Error(err)
			}
			if test != "trusted" && (err == nil || err.Error() != "TLS 证书验证失败") {
				t.Error("bad certificate accepted", err)
			}
			tr.CloseIdleConnections()
			s := measure(ctx, tr, host, Asset{}, "")
			if test != "trusted" {
				if s.Status != "证书失败" || s.Bytes != 0 {
					t.Error(s)
				}
			} else if s.Status != "" || s.TCP <= 0 || s.TLS <= 0 || s.TTFB < s.TCP+s.TLS || s.TTFB > s.Elapsed || s.Bytes == 0 {
				t.Error(s)
			}
		})
	}
}

func TestSlowRepositoryKeepsResultWithoutTicket(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	response, err := check(ctx, responseFunc(func(req *http.Request) (*http.Response, error) {
		if req.URL.Path != "/"+repo {
			t.Fatal("started optional redirect without sufficient budget")
		}
		return reply(200, "text/html", "<title>GitHub - "+repo+"</title>"), nil
	}), web, Asset{})
	if err != nil || response.Bytes == 0 || response.Asset.Valid() {
		t.Fatal(response, err)
	}
}

func TestFailureSafeLabels(t *testing.T) {
	for err, want := range map[error]string{
		errCert: "证书失败", errTimeout: "请求超时", context.DeadlineExceeded: "请求超时", errContent: "内容不符", errConnection: "连接失败", errors.New("private token"): "未通过",
	} {
		if got := Failure(err); got != want {
			t.Errorf("got %q, want %q", got, want)
		}
	}
}
