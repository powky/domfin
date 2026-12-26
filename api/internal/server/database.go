package server

import (
	"context"
	"errors"
	"io/fs"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"sync/atomic"
	"time"

	"github.com/powky/domfin/api/internal/backup"
	"github.com/powky/domfin/api/internal/localonly"
	"github.com/powky/domfin/api/internal/store"
)

// database is the user's, with the endpoints over it. It may not open: a
// newer Domfin made it, it's damaged, the disk is full. Those endpoints then
// answer 503, and the ones in serve say why and get out of it with the app
// running.
type database struct {
	path string
	// openStore is store.Open; a test's doesn't always.
	openStore func(path string) (*store.Store, error)
	// routes puts together the endpoints over a store, nil when there's none,
	// and its backups.
	routes func(*store.Store) (http.Handler, *backup.Service)
	// health is how it was the last time someone looked.
	health atomic.Pointer[health]

	// mu is held to read while a request is answered, so none is left
	// halfway when the store it reads goes.
	mu      sync.RWMutex
	db      *store.Store // nil while it doesn't open
	handler http.Handler
	backups *backup.Service
	stop    func() // ends the automatic backups
}

// health is how the database is, for the app.
type health struct {
	Status string `json:"status"` // "ok" or "failed"
	// Reason is "newer", "damaged", "no_space" or, for anything else, "failed".
	Reason string `json:"reason,omitempty"`
	// Detail is the error as it came, for a bug report.
	Detail string `json:"detail,omitempty"`
}

func healthOf(err error) *health {
	if err == nil {
		return &health{Status: "ok"}
	}
	h := &health{Status: "failed", Reason: "failed", Detail: withoutPath(err)}
	switch {
	case errors.Is(err, store.ErrNewer):
		h.Reason = "newer"
	case errors.Is(err, store.ErrDamaged):
		h.Reason = "damaged"
	case errors.Is(err, store.ErrNoSpace):
		h.Reason = "no_space"
	}
	return h
}

// withoutPath is what an error says but for where the file is, which on a
// computer has the user's name.
func withoutPath(err error) string {
	var at *fs.PathError
	var link *os.LinkError
	switch {
	case errors.As(err, &at):
		return at.Op + ": " + withoutPath(at.Err)
	case errors.As(err, &link):
		return link.Op + ": " + withoutPath(link.Err)
	}
	return err.Error()
}

func newDatabase(path string, routes func(*store.Store) (http.Handler, *backup.Service)) *database {
	d := &database{path: path, openStore: store.Open, routes: routes}
	d.open()
	return d
}

// open opens the store and what depends on it, with mu held.
func (d *database) open() {
	db, err := d.openStore(d.path)
	if err != nil {
		log.Printf("sin base local, no se pueden importar estados ni leer el libro: %v", err)
	}
	d.health.Store(healthOf(err))
	d.db = db
	d.handler, d.backups = d.routes(db)
	if db == nil {
		return
	}
	// A restore changes all of it, damage included.
	restored := d.backups.AfterRestore
	d.backups.AfterRestore = func(ctx context.Context) {
		restored(ctx)
		d.look()
	}
	d.stop = d.backups.Start(context.Background())
}

// look reads an open database whole, which opening it doesn't, with mu held
// at least to read.
func (d *database) look() { d.health.Store(healthOf(d.db.Check(context.Background()))) }

func (d *database) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	d.mu.RLock()
	defer d.mu.RUnlock()
	d.handler.ServeHTTP(w, r)
}

func (d *database) leave(ctx context.Context) {
	d.mu.RLock()
	defer d.mu.RUnlock()
	if d.db != nil {
		d.backups.Leave(ctx)
	}
}

// check looks again: it opens the database if it hadn't opened, and reads it
// whole, while others use it, if it had.
func (d *database) check() {
	d.mu.RLock()
	open := d.db != nil
	if open {
		d.look()
	}
	d.mu.RUnlock()
	if open {
		return
	}
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.db == nil {
		d.open()
	}
}

// replace keeps aside the database that doesn't open, or is damaged, and
// starts an empty one. It looks at it first, and answers false if it's fine:
// then it stays.
func (d *database) replace() bool {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.db == nil {
		d.open()
	} else {
		d.look()
	}
	switch h := d.health.Load(); {
	case h.Status == "ok":
		return false
	case h.Reason == "no_space":
		// Nothing is wrong with it, and another wouldn't fit either.
		return true
	}
	if d.db != nil {
		d.stop()
		d.db.Close()
	}
	err := setAside(d.path, time.Now())
	d.open()
	if err != nil {
		log.Printf("no se pudo apartar la base: %v", err)
		d.health.Store(healthOf(err))
	}
	return true
}

// setAside renames the files of the database at path, to keep them next to
// it.
func setAside(path string, now time.Time) error {
	var aside string
	for ; ; now = now.Add(time.Second) {
		aside = filepath.Join(filepath.Dir(path), "domfin-unreadable-"+now.Format("2006-01-02-150405")+".db")
		if _, err := os.Lstat(aside); err != nil {
			break // no other has that name
		}
	}
	// All of them or none: the log may have most of the data, and SQLite
	// deletes one it finds without its database, so that one goes last.
	suffixes := []string{"-wal", "-shm", ""}
	for i, suffix := range suffixes {
		if err := os.Rename(path+suffix, aside+suffix); err != nil && !errors.Is(err, fs.ErrNotExist) {
			for _, gone := range suffixes[:i] {
				os.Rename(aside+gone, path+gone)
			}
			return err
		}
	}
	return nil
}

// serve handles
//
//	GET  /store          how the database is: {"status", "reason"?, "detail"?}
//	POST /store/check    looks again: opens it if it hadn't opened, reads it whole if it had
//	POST /store/replace  keeps aside the one that doesn't open and starts an empty one
//
// always the user's, also while the made-up data is on.
func (d *database) serve() http.Handler {
	mux := http.NewServeMux()
	answer := func(w http.ResponseWriter) { writeJSON(w, http.StatusOK, d.health.Load()) }
	mux.HandleFunc("GET /store", func(w http.ResponseWriter, _ *http.Request) { answer(w) })
	mux.HandleFunc("POST /store/check", func(w http.ResponseWriter, _ *http.Request) {
		d.check()
		answer(w)
	})
	mux.HandleFunc("POST /store/replace", func(w http.ResponseWriter, _ *http.Request) {
		if !d.replace() {
			writeJSON(w, http.StatusConflict, map[string]string{"error": "store_ok"})
			return
		}
		answer(w)
	})
	return localonly.Handler(mux)
}
