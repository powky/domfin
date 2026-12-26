package main

import (
	"os"
	"testing"
	"time"

	"github.com/powky/domfin/api/internal/store"
)

func TestRun(t *testing.T) {
	t.Setenv("DOMFIN_DATA_DIR", t.TempDir())
	now := time.Date(2026, 10, 1, 12, 0, 0, 0, time.UTC)
	if err := run(now); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(store.DefaultPath()); err != nil {
		t.Fatal(err)
	}
	// Never over a database that's there.
	if err := run(now); err == nil {
		t.Error("ran over an existing database")
	}
}
