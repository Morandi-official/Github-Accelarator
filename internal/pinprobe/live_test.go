package pinprobe

import (
	"context"
	"net/http"
	"os"
	"testing"
	"time"
)

// Check fixture URLs separately from address selection. This opt-in test
// uses the test machine's normal route, including its environment proxy;
// production Check never uses DefaultTransport.
func TestPublicFixtures(t *testing.T) {
	if os.Getenv("GA_FIXTURE_TEST") != "1" {
		t.Skip("set GA_FIXTURE_TEST=1 to verify the public GitHub fixtures")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 90*time.Second)
	defer cancel()
	tr := http.DefaultTransport
	for _, host := range []string{web, api, raw, avatars, icons, code} {
		t.Run(host, func(t *testing.T) {
			result, err := check(ctx, tr, host, Asset{})
			if err != nil {
				t.Fatal(err)
			}
			t.Logf("%d valid bytes", result.Bytes)
		})
	}
	if _, err := sample(ctx, tr, web, gitPath, 1024); err != nil {
		t.Errorf("Git: %v", err)
	}
	for _, host := range []string{web, api} {
		t.Run(host+"-ticket", func(t *testing.T) {
			asset, err := ticket(ctx, tr, host)
			if err != nil {
				t.Fatal(err)
			}
			result, err := check(ctx, tr, assets, asset)
			if err != nil {
				t.Fatal(err)
			}
			t.Logf("%d verified Release bytes", result.Bytes)
		})
	}
}
