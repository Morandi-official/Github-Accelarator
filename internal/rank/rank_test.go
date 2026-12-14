package rank

import (
	"fmt"
	"strings"
	"testing"
	"time"
)

func TestWarp(t *testing.T) {
	csv := "endpoint,loss,delay\r\n162.159.192.1:2408,0.1%,1 ms\n[2606:4700:d0::1]:2408,0%,23.5ms\n162.159.192.1:2408,0%,35 ms\n162.159.192.2:2408,1%,timeout ms\n127.0.0.1:1,0,0\n162.159.192.3:2408,100%,1 ms\n"
	got, err := Warp(strings.NewReader(csv), 0)
	if err != nil || len(got) != 2 || got[0].Delay != 23500*time.Microsecond || got[1].Loss != 0 {
		t.Fatalf("%v %v", got, err)
	}
	for _, family := range []int{4, 6} {
		got, err := Warp(strings.NewReader(csv), family)
		if err != nil || len(got) != 1 || got[0].Endpoint.Addr().Is4() != (family == 4) {
			t.Fatal(family, got, err)
		}
	}
}
func TestTopTen(t *testing.T) {
	var csv strings.Builder
	for i := 1; i <= 14; i++ {
		fmt.Fprintf(&csv, "162.159.192.%d:2408,%d%%,%d ms\n", i, 14-i, i)
	}
	got, err := Warp(strings.NewReader(csv.String()), 4)
	if err != nil || len(got) != 10 || got[0].Loss != 0 || got[9].Loss != 0.09 {
		t.Fatal(got, err)
	}
	if _, err := Warp(strings.NewReader("bad\n1.1.1.1:443,NaN%,0 ms"), 0); err == nil {
		t.Fatal("invalid accepted")
	}
}
