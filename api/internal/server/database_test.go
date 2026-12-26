package server

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"net/http/httptest"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"syscall"
	"testing"
	"time"

	"github.com/powky/domfin/api/internal/store"
)

// databaseFile is a database with one account and a password, closed.
func databaseFile(t *testing.T) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "domfin.db")
	db, err := store.Open(path)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if _, err := db.AddAccount(t.Context(), store.ManualAccount{
		Institution: "bhd", Kind: "savings", Name: "Mi cuenta", Currency: "DOP", Balance: 100, Date: "2026-10-01",
	}); err != nil {
		t.Fatal(err)
	}
	if err := db.SetStatementsPassword(t.Context(), "la del banco"); err != nil {
		t.Fatal(err)
	}
	return path
}

// The ways a database doesn't open.
var spoiled = map[string]struct {
	reason string
	spoil  func(t *testing.T, path string)
}{
	"from a newer Domfin": {"newer", func(t *testing.T, path string) {
		db, err := sql.Open("sqlite", path)
		if err != nil {
			t.Fatal(err)
		}
		defer db.Close()
		if _, err := db.Exec(`PRAGMA user_version = 9999`); err != nil {
			t.Fatal(err)
		}
	}},
	"not a database": {"damaged", func(t *testing.T, path string) {
		if err := os.WriteFile(path, []byte("no es una base de datos"), 0o600); err != nil {
			t.Fatal(err)
		}
	}},
	"half of it": {"damaged", func(t *testing.T, path string) {
		info, err := os.Stat(path)
		if err != nil {
			t.Fatal(err)
		}
		if err := os.Truncate(path, info.Size()/2); err != nil {
			t.Fatal(err)
		}
	}},
	"a folder": {"failed", func(t *testing.T, path string) {
		if err := os.Remove(path); err != nil {
			t.Fatal(err)
		}
		if err := os.Mkdir(path, 0o700); err != nil {
			t.Fatal(err)
		}
	}},
}

// spoilPage damages a table opening doesn't read: only reading it whole
// tells.
func spoilPage(t *testing.T, path string) {
	t.Helper()
	db, err := sql.Open("sqlite", path)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	var page, size int64
	if err := db.QueryRow(`SELECT rootpage FROM sqlite_schema WHERE name = 'payslips'`).Scan(&page); err != nil {
		t.Fatal(err)
	}
	if err := db.QueryRow(`PRAGMA page_size`).Scan(&size); err != nil {
		t.Fatal(err)
	}
	db.Close()
	file, err := os.OpenFile(path, os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer file.Close()
	if _, err := file.WriteAt([]byte("esto no es una página"), (page-1)*size); err != nil {
		t.Fatal(err)
	}
}

// health asks for /store and its actions; reason is "" when it's fine.
func (c client) health(method, path string) (reason, detail string) {
	c.Helper()
	code, answer := c.send(method, path, "", "")
	reason, _ = answer["reason"].(string)
	detail, _ = answer["detail"].(string)
	want := "ok"
	if reason != "" {
		want = "failed"
	}
	if code != 200 || answer["status"] != want || (reason == "") != (detail == "") {
		c.Fatalf("%s %s: %d %v", method, path, code, answer)
	}
	return reason, detail
}

// A database that doesn't open says why, without saying where it is, and
// opens once what was wrong isn't.
func TestStoreSaysWhyItDoesNotOpen(t *testing.T) {
	for name, way := range spoiled {
		t.Run(name, func(t *testing.T) {
			path := databaseFile(t)
			good, err := os.ReadFile(path)
			if err != nil {
				t.Fatal(err)
			}
			way.spoil(t, path)
			vault := &keychain{kept: map[string]string{}}
			c := client{t, New(Config{DBPath: path, Vault: vault})}
			for _, look := range []struct{ method, path string }{{"GET", "/store"}, {"POST", "/store/check"}, {"GET", "/store"}} {
				if reason, detail := c.health(look.method, look.path); reason != way.reason || strings.Contains(detail, filepath.Dir(path)) {
					t.Errorf("%s %s: %s, %q", look.method, look.path, reason, detail)
				}
			}
			for _, path := range []string{"/accounts", "/ledger/movements", "/statements/password", "/backup"} {
				if code, answer := c.send("GET", path, "", ""); code != 503 || answer["error"] != "store_unavailable" {
					t.Errorf("GET %s: %d %v", path, code, answer)
				}
			}
			c.api.Leave(t.Context()) // nothing to back up, and nothing to break

			if err := os.RemoveAll(path); err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(path, good, 0o600); err != nil {
				t.Fatal(err)
			}
			if reason, detail := c.health("POST", "/store/check"); reason != "" {
				t.Fatalf("once it's fine: %s, %q", reason, detail)
			}
			if reason, _ := c.health("GET", "/store"); reason != "" || c.accounts() != 1 {
				t.Errorf("after opening: %q, %d accounts", reason, c.accounts())
			}
			// All of it, like the password that goes to the keychain.
			if vault.password() != "la del banco" || len(filesWith(t, filepath.Dir(path), "la del banco")) != 0 {
				t.Errorf("the keychain has %q", vault.password())
			}
		})
	}
}

// Replacing one that doesn't open keeps its file as it was and starts from
// nothing.
func TestReplaceStore(t *testing.T) {
	for name, way := range spoiled {
		t.Run(name, func(t *testing.T) {
			path := databaseFile(t)
			way.spoil(t, path)
			before, _ := os.ReadFile(path)
			c := client{t, New(Config{DBPath: path})}
			if reason, detail := c.health("POST", "/store/replace"); reason != "" {
				t.Fatalf("%s, %q", reason, detail)
			}
			if got := c.accounts(); got != 0 {
				t.Errorf("%d accounts in an empty one", got)
			}
			if code, _ := c.send("POST", "/accounts", "", savings); code != 201 {
				t.Errorf("adding one: %d", code)
			}
			aside, _ := filepath.Glob(filepath.Join(filepath.Dir(path), "domfin-unreadable-*"))
			if len(aside) != 1 || !regexp.MustCompile(`^domfin-unreadable-\d{4}-\d\d-\d\d-\d{6}\.db$`).MatchString(filepath.Base(aside[0])) {
				t.Fatalf("kept aside %v", aside)
			}
			if after, _ := os.ReadFile(aside[0]); !bytes.Equal(after, before) {
				t.Error("what was kept aside isn't what there was")
			}

			// The new one is fine, and stays.
			if code, answer := c.send("POST", "/store/replace", "", ""); code != 409 || answer["error"] != "store_ok" {
				t.Errorf("replacing one that's fine: %d %v", code, answer)
			}
			if got := c.accounts(); got != 1 {
				t.Errorf("%d accounts after that", got)
			}
		})
	}
}

// Without room on the disk nothing is wrong with the database: it isn't
// replaced, and opens once there's some.
func TestStoreWithoutSpace(t *testing.T) {
	path := databaseFile(t)
	c := client{t, New(Config{DBPath: filepath.Join(path, "none")})} // not open, for now
	c.api.user.path = path
	c.api.user.openStore = func(path string) (*store.Store, error) {
		return nil, fmt.Errorf("%w: %w", store.ErrNoSpace, &fs.PathError{Op: "migrate", Path: path, Err: syscall.ENOSPC})
	}
	for _, action := range []string{"/store/check", "/store/replace"} {
		if reason, _ := c.health("POST", action); reason != "no_space" {
			t.Errorf("POST %s: %q", action, reason)
		}
	}
	c.api.user.openStore = store.Open
	if reason, _ := c.health("POST", "/store/check"); reason != "" || c.accounts() != 1 {
		t.Errorf("with room again: %q, %d accounts", reason, c.accounts())
	}
}

// One that can't be set aside stays where it was, to try again.
func TestReplaceStoreThatStaysPut(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("root writes anywhere")
	}
	path := databaseFile(t)
	dir := filepath.Dir(path)
	if err := os.Chmod(dir, 0o500); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.Chmod(dir, 0o700) })
	c := client{t, New(Config{DBPath: path})}
	if reason, _ := c.health("GET", "/store"); reason != "failed" {
		t.Fatalf("in a folder that can't be written: %q", reason)
	}
	if reason, detail := c.health("POST", "/store/replace"); reason != "failed" || !strings.HasPrefix(detail, "rename: ") {
		t.Errorf("replacing it: %s, %q", reason, detail)
	}
	if err := os.Chmod(dir, 0o700); err != nil {
		t.Fatal(err)
	}
	if reason, _ := c.health("POST", "/store/check"); reason != "" || c.accounts() != 1 {
		t.Errorf("once it can: %q, %d accounts", reason, c.accounts())
	}
}

// Damage that opening doesn't find: everything else still answers, and once
// it's replaced nobody is left halfway.
func TestStoreDamagedWhileOpen(t *testing.T) {
	path := databaseFile(t)
	spoilPage(t, path)
	c := client{t, New(Config{DBPath: path})}
	if reason, _ := c.health("GET", "/store"); reason != "" || c.accounts() != 1 {
		t.Fatalf("opening found %q, %d accounts", reason, c.accounts())
	}
	if reason, _ := c.health("POST", "/store/check"); reason != "damaged" {
		t.Fatalf("reading it whole found %q", reason)
	}
	if reason, _ := c.health("GET", "/store"); reason != "damaged" || c.accounts() != 1 {
		t.Errorf("after reading it whole: %q, %d accounts", reason, c.accounts())
	}

	done := make(chan struct{})
	var asking sync.WaitGroup
	for range 8 {
		asking.Go(func() {
			for {
				select {
				case <-done:
					return
				default:
				}
				if code, answer := c.send("GET", "/accounts", "", ""); code != 200 {
					t.Errorf("GET /accounts meanwhile: %d %v", code, answer)
				}
				c.send("GET", "/store", "", "")
				c.api.Leave(t.Context())
			}
		})
	}
	reason, detail := c.health("POST", "/store/replace")
	close(done)
	asking.Wait()
	if reason != "" || c.accounts() != 0 {
		t.Errorf("replaced: %s, %q, %d accounts", reason, detail, c.accounts())
	}
}

// Restoring a backup changes all of a damaged database, and it's fine again.
func TestStoreIsFineOnceRestored(t *testing.T) {
	folder := filepath.Join(t.TempDir(), "Domfin")
	healthy := client{t, New(Config{DBPath: databaseFile(t)})}
	_, key := healthy.send("POST", "/backup/key", "", "")
	body := func(file any) string {
		data, _ := json.Marshal(map[string]any{"folder": folder, "recoveryKey": key["recoveryKey"], "file": file})
		return string(data)
	}
	if code, answer := healthy.send("POST", "/backup/setup", "", body(nil)); code != 200 {
		t.Fatalf("setup: %d %v", code, answer)
	}
	_, made := healthy.send("POST", "/backup/run", "", "")

	for name, spoil := range map[string]func(t *testing.T, path string){
		"a copy can still be made of it": func(t *testing.T, path string) {
			// How many free pages it has.
			file, err := os.OpenFile(path, os.O_WRONLY, 0)
			if err != nil {
				t.Fatal(err)
			}
			defer file.Close()
			if _, err := file.WriteAt([]byte{0, 0, 0, 9}, 36); err != nil {
				t.Fatal(err)
			}
		},
		"no copy can be made of it": spoilPage,
	} {
		t.Run(name, func(t *testing.T) {
			path := databaseFile(t)
			spoil(t, path)
			c := client{t, New(Config{DBPath: path})}
			if reason, _ := c.health("POST", "/store/check"); reason != "damaged" {
				t.Fatalf("reading it whole found %q", reason)
			}
			code, answer := c.send("POST", "/backup/restore", "", body(made["backup"].(map[string]any)["file"]))
			if code != 200 {
				t.Fatalf("restore: %d %v", code, answer)
			}
			if reason, detail := c.health("POST", "/store/check"); reason != "" || c.accounts() != 1 {
				t.Errorf("once restored: %s, %q, %d accounts", reason, detail, c.accounts())
			}
			// What there was is kept, however it is.
			kept, _ := answer["safetyCopy"].(string)
			if info, err := os.Stat(kept); err != nil || info.Size() == 0 {
				t.Errorf("the copy from before, %q: %v", kept, err)
			}
		})
	}
}

// Its log and the log's index go with a database, which without them isn't
// whole, and nothing takes the place of one kept before.
func TestSetAside(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "domfin.db")
	at := time.Date(2026, 10, 1, 9, 30, 0, 0, time.Local)
	for i, name := range []string{"domfin-unreadable-2026-10-01-093000.db", "domfin-unreadable-2026-10-01-093001.db"} {
		for _, suffix := range []string{"", "-wal", "-shm"} {
			if err := os.WriteFile(path+suffix, []byte{byte(i)}, 0o600); err != nil {
				t.Fatal(err)
			}
		}
		if err := setAside(path, at); err != nil {
			t.Fatal(err)
		}
		for _, suffix := range []string{"", "-wal", "-shm"} {
			if data, err := os.ReadFile(filepath.Join(dir, name+suffix)); err != nil || !bytes.Equal(data, []byte{byte(i)}) {
				t.Errorf("%s: %v, %v", name+suffix, data, err)
			}
			if _, err := os.Stat(path + suffix); !errors.Is(err, fs.ErrNotExist) {
				t.Errorf("domfin.db%s is still there: %v", suffix, err)
			}
		}
	}
}

func TestHealthOf(t *testing.T) {
	full := &fs.PathError{Op: "open", Path: "/Users/ana/domfin.db", Err: syscall.ENOSPC}
	for _, c := range []struct {
		err  error
		want health
	}{
		{nil, health{Status: "ok"}},
		{errors.Join(store.ErrNoSpace, full), health{Status: "failed", Reason: "no_space", Detail: "open: " + syscall.ENOSPC.Error()}},
		{&os.LinkError{Op: "rename", Old: "/Users/ana/domfin.db", New: "/Users/ana/otra.db", Err: syscall.EACCES},
			health{Status: "failed", Reason: "failed", Detail: "rename: " + syscall.EACCES.Error()}},
	} {
		if got := *healthOf(c.err); got != c.want {
			t.Errorf("%v: %+v, want %+v", c.err, got, c.want)
		}
	}
}

// The made-up data has a database of its own: how the user's is, and what's
// done about it, is the same with it on. And only this computer asks.
func TestStoreIsTheUsers(t *testing.T) {
	path := databaseFile(t)
	spoiled["not a database"].spoil(t, path)
	c := client{t, New(Config{DBPath: path})}
	if code, answer := c.send("PUT", "/demo", "", `{"on": true}`); code != 200 {
		t.Fatalf("PUT /demo: %d %v", code, answer)
	}
	made := c.accounts()
	if reason, _ := c.health("GET", "/store"); reason != "damaged" {
		t.Errorf("with the demo on: %q", reason)
	}
	if reason, _ := c.health("POST", "/store/replace"); reason != "" || c.accounts() != made {
		t.Errorf("replaced with the demo on: %q, and %d made-up accounts of %d", reason, c.accounts(), made)
	}
	for _, path := range []string{"/store", "/store/check", "/store/replace"} {
		r := httptest.NewRequest("POST", path, nil)
		r.RemoteAddr = "192.168.1.20:50000"
		w := httptest.NewRecorder()
		c.api.ServeHTTP(w, r)
		if w.Code != 403 {
			t.Errorf("POST %s from the network: %d", path, w.Code)
		}
	}
}
