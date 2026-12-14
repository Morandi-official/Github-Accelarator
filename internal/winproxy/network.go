package winproxy

import (
	"hash/maphash"
	"net"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"
)

// A Wi-Fi or hotspot change can invalidate an entire set of previously
// verified addresses while leaving the Windows proxy settings untouched.
// Keep only a process-local digest. The address set never leaves this call.
var networkSeed = maphash.MakeSeed()

type networkCache struct {
	mu   sync.Mutex
	next time.Time
	id   uint64
}

func (c *networkCache) current(now time.Time, adapters []net.Interface, addrs func(*net.Interface) ([]net.Addr, error)) uint64 {
	c.mu.Lock()
	defer c.mu.Unlock()
	if now.Before(c.next) {
		return c.id
	}
	// On Windows each Addrs call enumerates the system's adapter table.
	// Only cache these extra reads; proxy and TUN checks stay immediate.
	c.next = now.Add(time.Second)
	var keys []string
	for i := range adapters {
		n := &adapters[i]
		if n.Flags&net.FlagUp == 0 || n.Flags&net.FlagLoopback != 0 {
			continue
		}
		list, err := addrs(n)
		if err != nil {
			// Don't invalidate a good route on a partial OS snapshot.
			return c.id
		}
		for _, addr := range list {
			// Windows reports unicast as IPNet, anycast as IPAddr.
			// Include private DHCP addresses but ignore link-local IPs.
			ip, ok := addr.(*net.IPNet)
			if ok && ip.IP.IsGlobalUnicast() {
				keys = append(keys, strconv.Itoa(n.Index)+":"+ip.IP.String())
			}
		}
	}
	slices.Sort(keys)
	c.id = maphash.String(networkSeed, strings.Join(slices.Compact(keys), ","))
	return c.id
}
