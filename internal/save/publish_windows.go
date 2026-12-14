package save

import "syscall"

// syscall.Rename uses MoveFileW, which never replaces an existing file.
// os.Rename would instead enable MOVEFILE_REPLACE_EXISTING.
func publish(from, to string) error { return syscall.Rename(from, to) }
