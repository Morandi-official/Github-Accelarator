//go:build !go1.24 || (!windows && !unix)

// SPDX-License-Identifier: GPL-3.0-only
package route

import "time"

// No custom input where os.OpenRoot or link checks are unavailable.
func WebSeeds(now time.Time) []Candidate { return WebAlternatives(now) }
