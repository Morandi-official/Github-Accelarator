package route

import (
	"context"
	"net/netip"
	"time"

	"github.com/Morandi-official/Github-Accelarator/internal/resolve"
)

// PinCandidates never calls the OS resolver: it could return our own
// hosts entry, an outdated DHCP answer or a proxy's synthetic address.
// This is a list for HTTPS tests only, never an authorization to pin.
func PinCandidates(ctx context.Context, host string) []netip.Addr {
	answers, _ := resolve.Secure(ctx, host)
	if ctx.Err() != nil {
		return nil
	}
	return candidates(answers, bootstrap(host, time.Now()))
}
