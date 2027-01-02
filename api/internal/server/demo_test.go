package server

import (
	"context"
	"net/http"
	"path/filepath"
	"testing"
	"time"

	"github.com/powky/domfin/api/internal/demo"
	"github.com/powky/domfin/api/internal/store"
)

// The made-up data once panicked halfway: the app said it couldn't load it,
// and everything written down from then on went to it, to be erased with it.
func TestTrialIsNeverHalfOn(t *testing.T) {
	path := filepath.Join(t.TempDir(), "domfin-demo.db")
	routes := func(*store.Store) http.Handler { return http.NotFoundHandler() }
	trial := newTrial(path, routes)
	trial.fill = func(ctx context.Context, db *store.Store, now time.Time) error {
		if err := demo.Fill(ctx, db, now); err != nil {
			return err
		}
		panic("halfway")
	}
	func() {
		defer func() { _ = recover() }()
		_ = trial.set(t.Context(), true)
	}()
	if trial.handler != nil {
		t.Error("on, with half the data")
	}
	if newTrial(path, routes).handler != nil {
		t.Error("on the next time Domfin opens")
	}

	trial.fill = demo.Fill
	if err := trial.set(t.Context(), true); err != nil || trial.handler == nil {
		t.Fatalf("trying again: %v", err)
	}
	if err := trial.set(t.Context(), false); err != nil || trial.handler != nil {
		t.Errorf("leaving: %v", err)
	}
	if newTrial(path, routes).handler != nil {
		t.Error("still there after leaving")
	}
}
