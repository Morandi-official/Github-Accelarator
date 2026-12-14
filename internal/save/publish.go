//go:build !windows && !(android && arm64)

package save

import "os"

// The staging and destination files are on the same filesystem.
func publish(from, to string) error { return os.Link(from, to) }
