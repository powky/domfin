package store

import (
	"bytes"
	"context"
	"os"
	"path/filepath"
	"slices"
	"testing"
)

func TestStatementsPassword(t *testing.T) {
	s := openTest(t)
	ctx := context.Background()
	if got, err := s.StatementsPassword(ctx); err != nil || got != "" {
		t.Fatalf("before saving: %q, %v", got, err)
	}
	for _, password := range []string{"clave de prueba", "otra 'clave' #2"} {
		if err := s.SetStatementsPassword(ctx, password); err != nil {
			t.Fatal(err)
		}
		if got, _ := s.StatementsPassword(ctx); got != password {
			t.Errorf("saved %q, read %q", password, got)
		}
	}
	if err := s.SetStatementsPassword(ctx, ""); err != nil {
		t.Fatal(err)
	}
	if got, _ := s.StatementsPassword(ctx); got != "" {
		t.Errorf("after forgetting it: %q", got)
	}
}

// Erasing the password leaves nothing of it in the files, nor of the one it
// took the place of, and everything else as it was.
func TestEraseStatementsPassword(t *testing.T) {
	s := openTest(t)
	ctx := context.Background()
	// SQLite's files with the text anywhere in their bytes.
	with := func(text string) []string {
		t.Helper()
		files, err := filepath.Glob(s.path + "*")
		if err != nil {
			t.Fatal(err)
		}
		var found []string
		for _, file := range files {
			data, err := os.ReadFile(file)
			if err != nil {
				t.Fatal(err)
			}
			if bytes.Contains(data, []byte(text)) {
				found = append(found, filepath.Base(file))
			}
		}
		return found
	}
	if err := s.SetStatementsPassword(ctx, "la de antes"); err != nil {
		t.Fatal(err)
	}
	if err := s.SetSetting(ctx, "prueba", "se queda"); err != nil {
		t.Fatal(err)
	}
	if err := s.SetStatementsPassword(ctx, "la de ahora, más larga"); err != nil {
		t.Fatal(err)
	}
	if _, err := s.db.ExecContext(ctx, `PRAGMA wal_checkpoint`); err != nil {
		t.Fatal(err)
	}
	// The second didn't fit where the first was, and SQLite left it there.
	passwords := []string{"la de antes", "la de ahora"}
	for _, password := range passwords {
		if !slices.Equal(with(password), []string{"domfin.db", "domfin.db-wal"}) {
			t.Fatalf("%q is in %v to begin with", password, with(password))
		}
	}

	if err := s.EraseStatementsPassword(ctx); err != nil {
		t.Fatal(err)
	}
	if got, err := s.StatementsPassword(ctx); err != nil || got != "" {
		t.Errorf("after erasing it: %q, %v", got, err)
	}
	for _, password := range passwords {
		if left := with(password); len(left) > 0 {
			t.Errorf("%q is still in %v", password, left)
		}
	}
	var kept string
	if ok, err := s.Setting(ctx, "prueba", &kept); err != nil || !ok || kept != "se queda" {
		t.Errorf("another setting: %q, %v, %v", kept, ok, err)
	}
	if err := s.EraseStatementsPassword(ctx); err != nil {
		t.Errorf("with nothing to erase: %v", err)
	}
}
