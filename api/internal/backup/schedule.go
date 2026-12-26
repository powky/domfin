package backup

import (
	"context"
	"log"
	"time"
)

// Status is how backups are going, for the app.
type Status struct {
	Configured bool   `json:"configured"`
	Folder     string `json:"folder,omitempty"`
	// Place is the cloud folder Folder is in, if any.
	Place     *Place `json:"place,omitempty"`
	Automatic bool   `json:"automatic"`
	// NeedsPassword: the backup key has no password yet (see Config.Key).
	NeedsPassword bool `json:"needsPassword"`
	// Available: Folder is there now.
	Available bool   `json:"available"`
	Last      *Run   `json:"last,omitempty"`
	Backups   []File `json:"backups"`
}

func (s *Service) Status(ctx context.Context) (Status, error) {
	cfg, ok, err := s.config(ctx)
	if err != nil || !ok {
		return Status{Backups: []File{}}, err
	}
	status := Status{
		Configured:    true,
		Folder:        cfg.Folder,
		Automatic:     cfg.Automatic,
		NeedsPassword: cfg.Key == "",
		Last:          cfg.Last,
		Backups:       []File{},
	}
	if files, _, err := List(cfg.Folder); err == nil {
		status.Available = true
		if files != nil {
			status.Backups = files
		}
	}
	if cfg.Cloud {
		// Also while it isn't there: it still says where backups go.
		status.Place = &Place{Service: "icloud", Root: cfg.Folder, Folder: cfg.Folder, HasBackups: len(status.Backups) > 0}
		return status, nil
	}
	for _, place := range s.places() {
		if place.contains(cfg.Folder) {
			status.Place = &place
			break
		}
	}
	return status, nil
}

// Start makes the automatic backups until ctx ends: when the last good one
// is a day old (checked a minute after starting, then every hour) and a
// minute after an import saved something (see Imported). stop ends them
// before, and waits for the one being made.
func (s *Service) Start(ctx context.Context) (stop func()) {
	ctx, cancel := context.WithCancel(ctx)
	done := make(chan struct{})
	go func() {
		defer close(done)
		check := time.NewTimer(time.Minute)
		defer check.Stop()
		var afterImport <-chan time.Time
		for {
			select {
			case <-ctx.Done():
				return
			case <-s.soon:
				// Imports come in batches: wait for the last one.
				afterImport = time.After(time.Minute)
			case <-afterImport:
				afterImport = nil
				s.auto(ctx, s.changed.Load())
			case <-check.C:
				check.Reset(time.Hour)
				s.auto(ctx, false)
			}
		}
	}()
	return func() {
		cancel()
		<-done
	}
}

// Changed notes that there's data no backup has yet, for Leave.
func (s *Service) Changed() { s.changed.Store(true) }

// Leave makes the backup that's due when the user leaves the app, on a phone:
// with something changed since the last one, or a day after it. The phone
// may stop the app soon after, so Start's never come.
func (s *Service) Leave(ctx context.Context) { s.auto(ctx, s.changed.Load()) }

// Imported asks for a backup soon, after an import saved something.
func (s *Service) Imported() {
	s.Changed()
	select {
	case s.soon <- struct{}{}:
	default:
	}
}

func (s *Service) auto(ctx context.Context, changed bool) {
	cfg, ok, err := s.config(ctx)
	if err != nil || !ok || !s.due(cfg, changed) {
		return
	}
	if _, err := s.Backup(ctx); err != nil {
		log.Printf("respaldo automático: %v", err)
	}
}

// due says whether an automatic backup should run now; changed asks for one
// however recent the last is.
func (s *Service) due(cfg Config, changed bool) bool {
	if !cfg.Automatic {
		return false
	}
	if changed || cfg.Last == nil || cfg.Last.Error != "" {
		return true
	}
	return s.Now().Sub(cfg.Last.At) >= 24*time.Hour
}
