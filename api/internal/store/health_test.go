package store

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"syscall"
	"testing"

	sqlite3 "modernc.org/sqlite/lib"
)

// code is an error from SQLite, by its code.
type code int

func (c code) Error() string { return fmt.Sprintf("sqlite (%d)", int(c)) }
func (c code) Code() int     { return int(c) }

func TestExplain(t *testing.T) {
	other := errors.New("other")
	for _, c := range []struct {
		err  error
		want error
	}{
		{code(sqlite3.SQLITE_CORRUPT), ErrDamaged},
		{code(sqlite3.SQLITE_CORRUPT_INDEX), ErrDamaged},
		{code(sqlite3.SQLITE_NOTADB), ErrDamaged},
		{code(sqlite3.SQLITE_FULL), ErrNoSpace},
		{code(sqlite3.SQLITE_IOERR_SHMSIZE), ErrNoSpace},
		{code(sqlite3.SQLITE_IOERR_WRITE), other},
		{code(sqlite3.SQLITE_BUSY), other},
		{syscall.ENOSPC, ErrNoSpace},
		{syscall.EACCES, other},
	} {
		// As Open has them.
		err := explain(&fs.PathError{Op: "migrate", Path: "domfin.db", Err: fmt.Errorf("query: %w", c.err)})
		for _, known := range []error{ErrDamaged, ErrNoSpace, ErrNewer} {
			if errors.Is(err, known) != (known == c.want) {
				t.Errorf("%v is %v, want %v", c.err, err, c.want)
			}
		}
		if !errors.Is(err, c.err) {
			t.Errorf("%v lost the error it came from: %v", c.err, err)
		}
	}
}

func TestOpenRefuses(t *testing.T) {
	path := filepath.Join(t.TempDir(), "domfin.db")
	s, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	s.Close()
	setVersion(t, path, len(migrations)+1)
	before, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := Open(path); !errors.Is(err, ErrNewer) {
		t.Errorf("one from a newer Domfin: %v", err)
	}
	if after, _ := os.ReadFile(path); string(after) != string(before) {
		t.Error("it changed the one from a newer Domfin")
	}

	// Half of it is missing.
	setVersion(t, path, len(migrations))
	if err := os.Truncate(path, int64(len(before)/2)); err != nil {
		t.Fatal(err)
	}
	if _, err := Open(path); !errors.Is(err, ErrDamaged) {
		t.Errorf("half a database: %v", err)
	}
	if err := os.WriteFile(path, []byte("no es una base de datos"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := Open(path); !errors.Is(err, ErrDamaged) {
		t.Errorf("another file: %v", err)
	}
}

// Damage where opening doesn't look: Check finds it, on the disk and not in
// what's already in memory.
func TestCheck(t *testing.T) {
	s := openTest(t)
	ctx := context.Background()
	if err := s.Check(ctx); err != nil {
		t.Fatalf("a fine one: %v", err)
	}
	if _, err := s.db.ExecContext(ctx, `PRAGMA wal_checkpoint(TRUNCATE)`); err != nil {
		t.Fatal(err)
	}
	var page, size int64
	if err := s.db.QueryRowContext(ctx, `SELECT rootpage FROM sqlite_schema WHERE name = 'payslips'`).Scan(&page); err != nil {
		t.Fatal(err)
	}
	if err := s.db.QueryRowContext(ctx, `PRAGMA page_size`).Scan(&size); err != nil {
		t.Fatal(err)
	}
	// The page is in memory from here on, as it was.
	if err := s.db.QueryRowContext(ctx, `SELECT id FROM payslips`).Scan(new(int)); !errors.Is(err, sql.ErrNoRows) {
		t.Fatal(err)
	}
	file, err := os.OpenFile(s.path, os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer file.Close()
	if _, err := file.WriteAt([]byte("esto no es una página"), (page-1)*size); err != nil {
		t.Fatal(err)
	}
	if err := s.Check(ctx); !errors.Is(err, ErrDamaged) {
		t.Errorf("with a page spoiled: %v", err)
	}
}
