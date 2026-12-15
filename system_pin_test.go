package main

import (
	"context"
	"testing"
)

func TestPinRejectsExtraArguments(t *testing.T) {
	for _, cmd := range []string{"pin", "restore", "scan", "pin-guard"} {
		if err := run(context.Background(), []string{cmd, "custom-path"}); err == nil {
			t.Errorf("accepted arguments to %q", cmd)
		}
	}
}
