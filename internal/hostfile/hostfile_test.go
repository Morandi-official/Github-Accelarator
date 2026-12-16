package hostfile

import (
	"bytes"
	"errors"
	"net/netip"
	"slices"
	"strings"
	"testing"

	"github.com/Morandi-official/Github-Accelarator/internal/tunnel"
)

var web = netip.MustParseAddr("20.247.166.64")
var raw = netip.MustParseAddr("2606:50c0:8001::154")

func TestExactRoundTrip(t *testing.T) {
	pins := map[string]netip.Addr{"github.com": web, "raw.githubusercontent.com": raw}
	for _, base := range []image{
		{}, {exists: true},
		{[]byte("# A single comment"), true},
		{[]byte("# Windows\r\n127.0.0.1 localhost\r\n"), true},
		{[]byte("# mixed\r\n127.0.0.1 localhost\n# 尾行无换行"), true},
		{[]byte("\xef\xbb\xbf# UTF-8\n# github.com\n"), true},
		{[]byte("# CP936 \xb2\xe2\xca\xd4\r"), true},
	} {
		old := bytes.Clone(base.data)
		current, skipped, err := render(base, pins)
		if err != nil || len(skipped) != 0 || !current.exists || !bytes.HasPrefix(current.data, base.data) || !bytes.Contains(current.data, []byte(web.String()+"\tgithub.com\r\n"+raw.String()+"\traw.githubusercontent.com\r\n")) {
			t.Fatal(base, current, skipped, err)
		}
		same, _, err := render(current, pins)
		if err != nil || !bytes.Equal(current.data, same.data) {
			t.Fatal("not idempotent", err)
		}
		swapped, _, err := render(current, map[string]netip.Addr{"api.github.com": web})
		if err != nil || bytes.Contains(swapped.data, []byte(raw.String())) || bytes.Count(swapped.data, []byte(begin)) != 1 {
			t.Fatal("wrong update", err)
		}
		for _, pinned := range []image{current, swapped} {
			clean, _, err := render(pinned, nil)
			if err != nil || !bytes.Equal(base.data, old) || !bytes.Equal(clean.data, old) || base.exists != clean.exists {
				t.Fatalf("restore changed %q to %q, %v", base.data, clean.data, err)
			}
			again, _, err := render(clean, nil)
			if err != nil || !bytes.Equal(again.data, old) || base.exists != again.exists {
				t.Fatal("restore repeated", err)
			}
		}
	}
}

func TestScope(t *testing.T) {
	names := []string{"github.com", "api.github.com", "raw.githubusercontent.com", "release-assets.githubusercontent.com", "github.githubassets.com", "codeload.github.com", "avatars.githubusercontent.com"}
	if !slices.Equal(Hosts(), names) {
		t.Fatal("scope changed")
	}
	Hosts()[0] = "example.com"
	for _, s := range []string{"example.com", "GitHub.com", "github.com.", "github.com\r\n127.0.0.1\tbad", "github.io", "*.github.com", "github.com:443", "github.com#", "github.com\x00"} {
		if _, _, err := render(image{}, map[string]netip.Addr{s: web}); err == nil {
			t.Fatal("accepted", s)
		}
	}
	for _, s := range []string{"10.0.0.1", "0.0.0.0", "127.0.0.1", "198.18.0.1", "::1", "::ffff:20.247.166.64", "fd00::1", "fe80::1%2", "2606:50c0::1%7"} {
		if _, _, err := render(image{}, map[string]netip.Addr{"github.com": netip.MustParseAddr(s)}); err == nil {
			t.Fatal("accepted", s)
		}
	}
}

func TestRelayScope(t *testing.T) {
	relay := netip.MustParseAddr("127.0.0.73")
	all := AllHosts()
	if len(all) != 30 || !slices.Equal(all, tunnel.Hosts()) {
		t.Fatalf("unexpected relay allowlist: %v", all)
	}
	AllHosts()[0] = "example.com"
	if !slices.Equal(all, AllHosts()) {
		t.Fatal("caller changed the managed hosts")
	}
	for _, name := range append(AllHosts(), "github.com.", "GitHub.com", "example.com",
		"*.githubusercontent.com", "github.io", "objects.githubusercontent.com.attacker.test",
		".githubusercontent.com", "media.githubusercontent.com\tuser.example") {
		for _, ip := range []netip.Addr{
			relay, netip.MustParseAddr("127.0.0.72"), netip.MustParseAddr("127.0.0.74"),
			netip.MustParseAddr("::ffff:127.0.0.73"), netip.MustParseAddr("::1"),
		} {
			if slices.Contains(all, name) && ip == relay {
				continue
			}
			if _, _, err := render(image{}, map[string]netip.Addr{name: ip}); err == nil {
				t.Fatalf("wrote %s for %s", ip, name)
			}
			// Even a matching digest cannot authorize a different hostname or IP.
			forged := block("plain", []string{ip.String() + "\t" + name})
			if _, _, err := render(image{[]byte(forged), true}, nil); !errors.Is(err, errMarker) {
				t.Fatalf("accepted saved %s for %s", ip, name)
			}
		}
	}
}

func TestFullManagedBlock(t *testing.T) {
	// The widest valid rows exercise the saved-block size limit, even
	// though a typical relay setup uses a much shorter loopback address.
	longV6 := netip.MustParseAddr("2606:50c0:abcd:1234:5678:90ab:cdef:aaab")
	for _, addr := range []netip.Addr{netip.MustParseAddr(RelayIP), web, longV6} {
		pins := make(map[string]netip.Addr)
		for _, name := range AllHosts() {
			pins[name] = addr
		}
		initial := image{[]byte("# Original hosts\n127.0.0.1 localhost"), true}
		got, skipped, err := render(initial, pins)
		if err != nil || len(skipped) > 0 {
			t.Fatal(err, skipped)
		}
		for name := range pins {
			if bytes.Count(got.data, []byte(addr.String()+"\t"+name+"\r\n")) != 1 {
				t.Fatalf("missing or duplicate row for %s", name)
			}
		}
		again, _, err := render(got, pins)
		if err != nil || !bytes.Equal(again.data, got.data) {
			t.Fatal("full block did not survive refresh", err)
		}
		delete(pins, "media.githubusercontent.com")
		part, _, err := render(got, pins)
		if err != nil || bytes.Contains(part.data, []byte("media.githubusercontent.com")) ||
			bytes.Count(part.data, []byte(addr.String()+"\t")) != len(pins) {
			t.Fatal("changed unrelated mappings while removing one name", err)
		}
		for _, pinned := range []image{got, part} {
			clean, _, err := render(pinned, nil)
			if err != nil || !bytes.Equal(clean.data, initial.data) {
				t.Fatal("could not remove expanded block", err)
			}
		}
	}
}

func TestVerifyPublicRejectsMixedOrInvalidSelection(t *testing.T) {
	manual := RelayIP + "\tmanual.example\r\n"
	public := block("plain", []string{web.String() + "\tgithub.com", raw.String() + "\tmedia.githubusercontent.com"})
	for _, text := range []string{manual + public, public + manual, strings.ReplaceAll(public, "\r\n", "\n")} {
		if err := verifyPublic(image{[]byte(text), true}); err != nil {
			t.Fatal("valid public selection rejected", err)
		}
	}
	for _, text := range []string{
		manual, public + public, strings.Replace(public, web.String(), "20.247.166.65", 1),
		block("plain", []string{RelayIP + "\tgithub.com"}),
		block("plain", []string{web.String() + "\tgithub.com", RelayIP + "\tobjects.githubusercontent.com"}),
		block("plain", []string{"127.0.0.1\tgithub.com"}),
		block("plain", []string{web.String() + "\tthird.party"}),
	} {
		if verifyPublic(image{[]byte(text), true}) == nil {
			t.Fatal("accepted an invalid selection", text)
		}
	}
}

func TestExpandedScopeUpgradeAndAliases(t *testing.T) {
	legacy := make([]string, 0, len(Hosts()))
	for _, name := range Hosts() {
		value := web.String()
		if name == "github.com" {
			value = RelayIP
		}
		legacy = append(legacy, value+"\t"+name)
	}
	original := "10.3.1.10\tlocal Gist.GitHub.Com. OBJECTS.GITHUBUSERCONTENT.COM\r\n"
	old := image{[]byte(original + block("plain", legacy)), true}
	pins := make(map[string]netip.Addr)
	for _, name := range AllHosts() {
		pins[name] = netip.MustParseAddr(RelayIP)
	}
	next, skipped, err := render(old, pins)
	if err != nil || !slices.Equal(skipped, []string{"gist.github.com", "objects.githubusercontent.com"}) ||
		bytes.Count(next.data, []byte(RelayIP+"\t")) != len(pins)-2 {
		t.Fatal("legacy upgrade overwrote existing aliases", skipped, err)
	}
	for _, pinned := range []image{old, next} {
		clean, _, err := render(pinned, nil)
		if err != nil || string(clean.data) != original {
			t.Fatal("failed to restore manual aliases", err)
		}
	}
}

func TestRelaySwitchAndRestore(t *testing.T) {
	pins := map[string]netip.Addr{"github.com": web, "raw.githubusercontent.com": raw}
	for _, base := range []image{{}, {exists: true}, {[]byte("# no final newline"), true}} {
		pins["github.com"] = web
		direct, _, err := render(base, pins)
		if err != nil {
			t.Fatal(err)
		}
		pins["github.com"] = netip.MustParseAddr(RelayIP)
		local, skipped, err := render(direct, pins)
		if err != nil || len(skipped) != 0 || bytes.Contains(local.data, []byte(web.String())) ||
			!bytes.Contains(local.data, []byte("127.0.0.73\tgithub.com\r\n"+raw.String()+"\traw.githubusercontent.com\r\n")) {
			t.Fatalf("relay switch: %q, %v, %v", local.data, skipped, err)
		}
		pins["github.com"] = web
		back, _, err := render(local, pins)
		if err != nil || !bytes.Equal(back.data, direct.data) {
			t.Fatal("direct pin not restored", err)
		}
		clean, _, err := render(local, nil)
		if err != nil || clean.exists != base.exists || !bytes.Equal(clean.data, base.data) {
			t.Fatal("relay cleanup failed", err)
		}
	}
	manual := image{[]byte("127.0.0.73\tlocalhost GitHub.COM."), true}
	got, skipped, err := render(manual, map[string]netip.Addr{"github.com": netip.MustParseAddr(RelayIP)})
	if err != nil || !slices.Equal(skipped, []string{"github.com"}) || !bytes.Equal(got.data, manual.data) {
		t.Fatal("user alias overwritten", skipped, err)
	}
}

func TestUserMappingsTakePriority(t *testing.T) {
	src := "\xef\xbb\xbf# raw.githubusercontent.com\n" +
		"127.0.0.1\tOTHER GITHUB.COM. a.example # release-assets.githubusercontent.com\n" +
		"::1 api.GitHub.com# comment\r\n" +
		"10.0.0.1 sub.raw.githubusercontent.com"
	pins := map[string]netip.Addr{"github.com": web, "api.github.com": web, "raw.githubusercontent.com": raw, "release-assets.githubusercontent.com": web}
	result, skipped, err := render(image{[]byte(src), true}, pins)
	if err != nil || !slices.Equal(skipped, []string{"github.com", "api.github.com"}) || !bytes.HasPrefix(result.data, []byte(src)) {
		t.Fatal(err, skipped)
	}
	tail := string(result.data[len(src):])
	if strings.Contains(tail, "\tgithub.com") || strings.Contains(tail, "\tapi.github.com") || !strings.Contains(tail, "\traw.githubusercontent.com") || !strings.Contains(tail, "\trelease-assets.githubusercontent.com") {
		t.Fatal(tail)
	}
	after := "127.0.0.1 raw.githubusercontent.com release-assets.githubusercontent.com"
	result.data = append(result.data, after...)
	newFile, skipped, err := render(result, pins)
	if err != nil || len(skipped) != 4 || string(newFile.data) != src+"\r\n"+after {
		t.Fatal("failed to preserve new aliases", skipped, string(newFile.data), err)
	}
}

func TestPreserveLaterEdits(t *testing.T) {
	pins := map[string]netip.Addr{"github.com": web}
	origin := image{[]byte("# before\r\n"), true}
	changed, _, err := render(origin, pins)
	if err != nil {
		t.Fatal(err)
	}
	edited := "# prefixed\n" + strings.ReplaceAll(string(changed.data), "\r\n", "\n") + "# edit after"
	current, _, err := render(image{[]byte(edited), true}, nil)
	if err != nil || string(current.data) != "# prefixed\n# before\n# edit after" {
		t.Fatal(string(current.data), err)
	}
	created, _, err := render(image{}, pins)
	if err != nil {
		t.Fatal(err)
	}
	created.data = append(created.data, "# user's new file"...)
	restored, _, err := render(created, nil)
	if err != nil || !restored.exists || string(restored.data) != "# user's new file" {
		t.Fatal(restored, err)
	}
}

func TestCorruptBlockRefused(t *testing.T) {
	pins := map[string]netip.Addr{"github.com": web}
	good := block("plain", []string{web.String() + "\tgithub.com"})
	for _, s := range []string{
		good + good, begin, end, good + end, "x" + good,
		strings.Replace(good, web.String(), "20.247.166.65", 1),
		strings.Replace(good, "plain", "padded", 1),
		strings.Replace(good, end, "# note\r\n"+end, 1),
		strings.Replace(good, end, end+"  x", 1),
		block("created", []string{"10.0.0.1\tgithub.com"}),
		block("created", []string{web.String() + "\tuser.example"}),
		block("created", []string{web.String() + "\tgithub.com", web.String() + "\tgithub.com"}),
		block("created", []string{web.String() + "\tgithub.com example.com"}),
	} {
		for _, p := range []map[string]netip.Addr{nil, pins} {
			if _, _, err := render(image{[]byte(s), true}, p); !errors.Is(err, errMarker) {
				t.Fatalf("accepted %q, %v", s, err)
			}
		}
	}
}

func TestUnsafeFormats(t *testing.T) {
	for _, s := range []string{"\xff\xfe", "\xfe\xff", "abc\x00def", "abc\x1adef"} {
		if _, _, err := render(image{[]byte(s), true}, map[string]netip.Addr{"github.com": web}); !errors.Is(err, errFormat) {
			t.Fatal(s, err)
		}
	}
	if _, _, err := render(image{make([]byte, maxBytes+1), true}, nil); !errors.Is(err, errLarge) {
		t.Fatal(err)
	}
}
