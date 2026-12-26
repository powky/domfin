package store

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"syscall"

	sqlite3 "modernc.org/sqlite/lib"
)

// Why a database, or a snapshot of one, can't be used.
var (
	// ErrNewer is one from a Domfin newer than this one: it has migrations
	// this version doesn't know.
	ErrNewer = errors.New("store: from a newer Domfin")
	// ErrDamaged is one SQLite can't read, or not whole, or that isn't
	// Domfin's.
	ErrDamaged = errors.New("store: damaged")
	// ErrNoSpace is a disk without room to open it.
	ErrNoSpace = errors.New("store: no space left")
)

// explain adds to an error which of the ones above it is, if any.
func explain(err error) error {
	code := 0
	var failed interface{ Code() int } // *sqlite.Error
	if errors.As(err, &failed) {
		code = failed.Code()
	}
	switch primary := code & 0xff; { // the rest of a code is a detail
	case primary == sqlite3.SQLITE_CORRUPT, primary == sqlite3.SQLITE_NOTADB:
		return fmt.Errorf("%w: %w", ErrDamaged, err)
	// SHMSIZE is what a full disk gives when opening: there's no room for the
	// index of the database's log.
	case primary == sqlite3.SQLITE_FULL, code == sqlite3.SQLITE_IOERR_SHMSIZE, errors.Is(err, syscall.ENOSPC):
		return fmt.Errorf("%w: %w", ErrNoSpace, err)
	}
	return err
}

// CopyFiles copies the database's files as they are, with its log, to path:
// all that can be kept of one too damaged for Snapshot.
func (s *Store) CopyFiles(path string) error {
	for _, suffix := range []string{"", "-wal"} {
		data, err := os.ReadFile(s.path + suffix)
		if errors.Is(err, fs.ErrNotExist) && suffix != "" {
			continue
		}
		if err != nil {
			return err
		}
		if err := os.WriteFile(path+suffix, data, 0o600); err != nil {
			return err
		}
	}
	return nil
}

// Check reads the whole database, which opening it doesn't, and answers
// ErrDamaged when something in it isn't right.
func (s *Store) Check(ctx context.Context) error {
	// On its own, to read what the disk has and not what's in memory.
	db, err := sql.Open("sqlite", dsn(s.path, "mode=ro&_pragma=busy_timeout(5000)"))
	if err != nil {
		return err
	}
	defer db.Close()
	var found string
	if err := db.QueryRowContext(ctx, `PRAGMA quick_check(1)`).Scan(&found); err != nil {
		return explain(err)
	}
	if found != "ok" {
		return fmt.Errorf("%w: %s", ErrDamaged, found)
	}
	return nil
}
