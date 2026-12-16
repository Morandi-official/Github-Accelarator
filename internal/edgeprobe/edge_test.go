package edgeprobe

import (
	"context"
	"io"
	"runtime"
	"slices"
	"strings"
	"testing"
	"testing/iotest"
	"time"
)

func TestNoDOMAndCancellation(t *testing.T) {
	ctx, cancel := context.WithDeadline(context.Background(), time.Unix(1, 0))
	defer cancel()
	if got := waitResult(ctx, nil); got != timeout {
		t.Fatal(got)
	}
	done := make(chan string, 1)
	done <- result(strings.NewReader(""))
	if got := waitResult(context.Background(), done); got != unknown {
		t.Fatal(got)
	}
	ctx, stop := context.WithCancel(context.Background())
	stop()
	done <- ""
	if got := waitResult(ctx, done); got != cancelled {
		t.Fatal(got)
	}
}

func TestResult(t *testing.T) {
	page := func(title, content string) string {
		return "<!DOCTYPE html><html><head><title>" + title + "</title></head><body>" + content + "</body></html>\r\n"
	}
	title := "GitHub - Morandi-official/Github-Accelarator: a public repository"
	link := `<a class="Link" href="/Morandi-official/Github-Accelarator/blob/main/README.md">README</a>`
	valid := page(title, link)
	for _, tc := range []struct{ name, dom, want string }{
		{"file", valid, ""},
		{"tree", page(title, `<a href="https://github.com/morandi-official/github-accelarator/tree/main/internal">internal</a>`), ""},
		{"README quotes error", page(title, link+" ERR_TIMED_OUT"), ""},
		{"empty", "", unknown},
		{"truncated", strings.Split(valid, "</body>")[0], unknown},
		{"wrong title", page("Sign in to GitHub", link), unknown},
		{"missing listing", page(title, "Loading..."), unknown},
		{"different repository", page(title, strings.ReplaceAll(link, "Morandi-official", "other")), unknown},
		{"portal", page("Sign in to Wi-Fi", "ERR_TIMED_OUT "+repository), unknown},
		{"timeout", page("github.com", `<div id="main-frame-error">ERR_TIMED_OUT</div>`), timeout},
		{"connection timeout", page("github.com", `<div class="error-code">ERR_CONNECTION_TIMED_OUT</div>`), timeout},
		{"dns timeout", page("github.com", `<div id="error-code">ERR_DNS_TIMED_OUT</div>`), timeout},
		{"dns failed", page("github.com", `<div id="main-frame-error">DNS_PROBE_FINISHED_NXDOMAIN</div>`), failed},
		{"TLS error", page("Certificate error", `<div id="error-code">net::ERR_CERT_AUTHORITY_INVALID</div>`), failed},
		{"TCP error", page("github.com", `<main class="neterror">ERR_CONNECTION_RESET</main>`), failed},
		{"unrecognized", page("github.com", `<div id="main-frame-error">?</div>`), unknown},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if got := result(strings.NewReader(tc.dom)); got != tc.want {
				t.Fatalf("got %q, want %q", got, tc.want)
			}
		})
	}
	r := strings.NewReader(valid + strings.Repeat(" ", maxDOM))
	start := r.Len()
	if result(r) != unknown || start-r.Len() != maxDOM+1 {
		t.Fatal("oversized DOM accepted or unbounded read")
	}
	if result(io.MultiReader(strings.NewReader(valid), iotest.ErrReader(io.ErrUnexpectedEOF))) != unknown {
		t.Fatal("accepted interrupted output")
	}
}

func TestArgumentsUseOnlyPrivateProfileAndFixedTarget(t *testing.T) {
	dir := `C:\users\Normal User\Temp\test session\profile`
	args := arguments(dir)
	if args[len(args)-1] != "https://github.com/Morandi-official/Github-Accelarator" {
		t.Fatal("unexpected target")
	}
	for _, required := range []string{"--user-data-dir=" + dir, "--headless=new", "--dump-dom", "--inprivate", "--disable-quic", "--blink-settings=imagesEnabled=false"} {
		if !slices.Contains(args, required) {
			t.Fatal(required)
		}
	}
	for _, arg := range args[:len(args)-1] {
		if !strings.HasPrefix(arg, "--") {
			t.Fatal("additional target")
		}
		for _, forbidden := range []string{"proxy", "resolver", "debugging", "password", "disable-web-security", "no-sandbox", "ignore-certificate", "log-file"} {
			if strings.Contains(arg, forbidden) {
				t.Fatal(forbidden)
			}
		}
	}
}

func TestCheckWithoutLaunchingBrowser(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if got := Check(ctx); got != cancelled {
		t.Fatal(got)
	}
	if runtime.GOOS != "windows" && Check(context.Background()) != unknown {
		t.Fatal("unsupported platform reported a probe")
	}
}
