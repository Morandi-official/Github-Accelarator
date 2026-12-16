// SPDX-License-Identifier: GPL-3.0-only
package hostfile

import (
	"bytes"
	"maps"
	"net/netip"
	"testing"
)

func TestDiagnosticReadsOnlyValidatedManagedRows(t *testing.T) {
	original := image{data: []byte("# unrelated user comment\r\n10.0.0.2 internal.example\r\n127.0.0.73 avatars.githubusercontent.com"), exists: true}
	untouched := bytes.Clone(original.data)
	if got, err := managedPins(original); err != nil || len(got) != 0 {
		t.Fatal("read manual rows", err)
	}
	pins := map[string]netip.Addr{"github.com": netip.MustParseAddr(RelayIP), "api.github.com": netip.MustParseAddr("20.205.243.168")}
	active, _, err := render(original, pins)
	if err != nil {
		t.Fatal(err)
	}
	snapshot := bytes.Clone(active.data)
	for _, src := range [][]byte{snapshot, bytes.ReplaceAll(snapshot, []byte("\r\n"), []byte("\n"))} {
		got, err := managedPins(image{data: src, exists: true})
		if err != nil || !maps.Equal(got, pins) {
			t.Fatal("missing verified rows", got, err)
		}
	}
	if !bytes.Equal(active.data, snapshot) || !bytes.Equal(original.data, untouched) {
		t.Fatal("read changed input")
	}
	for _, damaged := range [][]byte{bytes.ReplaceAll(snapshot, []byte("20.205.243.168"), []byte("20.205.243.167")), append(bytes.Clone(snapshot), snapshot...), snapshot[:len(snapshot)-7]} {
		if got, err := managedPins(image{data: damaged, exists: true}); got != nil || err == nil {
			t.Fatal("accepted damaged management block")
		}
	}
}
