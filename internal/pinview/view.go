// Package pinview displays the system-wide selection in a native window.
// It never reads configuration files, launches programs or makes network calls.
package pinview

// State is an immutable snapshot. Publish a fresh Rows slice for each update.
type State struct {
	Title, Detail         string
	Paused, Busy, Problem bool
	Adaptive              bool   // Show the per-connection selection and speed columns.
	Gentle                bool   // Limit concurrent checks on unstable networks.
	Route                 string // Current network / FlClash state.
	WebSummary            string // Candidate count and last successful web check.
	DomainReport          string // All domains and why some have no mapping.
	Diagnostic            string // Plain-text report, already redacted by the controller.
	Download              bool   // Offer the controller's release download action.
	CanKeep               bool   // Offer explicit retention of tested public IPs on exit.
	Relay                 bool   // The switch button can return to public addressing.
	CanEdge               bool   // The controller can start an isolated Edge check.
	CanSwitch             bool   // A replacement for github.com is available, even during checks.
	CanRetry              bool   // Retry github.com alone when no mapping is active.
	Rows                  []Row
}

// Row describes a single exact host. Display values are supplied by the
// controller so that an address is shown as locked only after it is applied.
type Row struct {
	Host, IP, Status, Delay, Speed string
}
