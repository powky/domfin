package server

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/powky/domfin/api/internal/demo"
	"github.com/powky/domfin/api/internal/localonly"
	"github.com/powky/domfin/api/internal/store"
)

// trial is Domfin with made-up data, for whoever wants to see it before
// bringing in theirs. It has a database of its own next to the user's, which
// it never touches, and is on while that file is there: closing the app
// doesn't end it.
type trial struct {
	path string
	// routes serves the endpoints over a database.
	routes func(*store.Store) http.Handler
	// fill makes the data up, in a new database.
	fill func(context.Context, *store.Store, time.Time) error

	// mu is held to read while a request is answered, so none is left
	// halfway when the database it reads goes.
	mu      sync.RWMutex
	db      *store.Store
	handler http.Handler // nil while it's off
}

func newTrial(path string, routes func(*store.Store) http.Handler) *trial {
	t := &trial{path: path, routes: routes, fill: demo.Fill}
	if _, err := os.Stat(path); err == nil {
		if err := t.open(); err != nil {
			log.Printf("datos de ejemplo: %v", err)
			removeDatabase(path)
		}
	}
	return t
}

func (t *trial) open() error {
	db, err := store.Open(t.path)
	if err != nil {
		return err
	}
	t.db, t.handler = db, t.routes(db)
	return nil
}

// write makes the data up apart, and puts it where it's on once it's whole:
// stopped halfway, whatever the reason, the user's own data stays in its
// place. Half on, what they wrote down would go to data that gets erased.
func (t *trial) write(ctx context.Context) error {
	draft := t.path + ".new"
	removeDatabase(draft)
	defer removeDatabase(draft)
	db, err := store.Open(draft)
	if err != nil {
		return err
	}
	err = t.fill(ctx, db, time.Now())
	if closing := db.Close(); err == nil {
		err = closing
	}
	if err != nil {
		return err
	}
	removeDatabase(t.path)
	return os.Rename(draft, t.path)
}

func removeDatabase(path string) {
	for _, suffix := range []string{"", "-wal", "-shm"} {
		os.Remove(path + suffix)
	}
}

// set starts the trial, with new data as of today, or ends it for good.
func (t *trial) set(ctx context.Context, on bool) error {
	t.mu.Lock()
	defer t.mu.Unlock()
	if on == (t.handler != nil) {
		return nil
	}
	if !on {
		err := t.db.Close()
		t.db, t.handler = nil, nil
		removeDatabase(t.path)
		return err
	}
	if err := t.write(ctx); err != nil {
		return err
	}
	if err := t.open(); err != nil {
		removeDatabase(t.path)
		return err
	}
	return nil
}

// over answers from the trial's data while it's on, and with next, the
// user's, while it's off. What would mix the two is turned away: importing
// the user's statements into data that goes away, and backups of it.
func (t *trial) over(next http.Handler) http.Handler {
	refuse := localonly.Handler(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusConflict, map[string]string{"error": "demo"})
	}))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		t.mu.RLock()
		defer t.mu.RUnlock()
		switch {
		case t.handler == nil:
			next.ServeHTTP(w, r)
		case strings.HasPrefix(r.URL.Path, "/backup"), strings.HasPrefix(r.URL.Path, "/statements/") && !reads(r):
			refuse.ServeHTTP(w, r)
		default:
			t.handler.ServeHTTP(w, r)
		}
	})
}

// reads says whether a request changes nothing.
func reads(r *http.Request) bool {
	return r.Method == http.MethodGet || r.Method == http.MethodHead || r.Method == http.MethodOptions
}

// serve handles
//
//	GET /demo  {"on"}: whether the data is made up
//	PUT /demo  {"on"}: starts the trial, or ends it and removes its data
func (t *trial) serve() http.Handler {
	mux := http.NewServeMux()
	answer := func(w http.ResponseWriter) {
		t.mu.RLock()
		defer t.mu.RUnlock()
		writeJSON(w, http.StatusOK, map[string]bool{"on": t.handler != nil})
	}
	mux.HandleFunc("GET /demo", func(w http.ResponseWriter, _ *http.Request) { answer(w) })
	mux.HandleFunc("PUT /demo", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			On bool `json:"on"`
		}
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<10)).Decode(&body); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "bad_request"})
			return
		}
		// Not the request's context: halfway through, there would be half
		// the data.
		if err := t.set(context.WithoutCancel(r.Context()), body.On); err != nil {
			log.Printf("datos de ejemplo: %v", err)
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "demo_failed"})
			return
		}
		answer(w)
	})
	return localonly.Handler(mux)
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(body); err != nil {
		log.Printf("responder: %v", err)
	}
}
