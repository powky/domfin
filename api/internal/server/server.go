// Package server puts domfin-api together: the database, the BCRD rate,
// the imports, the ledger, the backups and the HTTP handlers. cmd/api
// serves it on a port of the computer; mobile runs the same inside the app.
package server

import (
	"context"
	"log"
	"net/http"
	"path/filepath"
	"time"

	"github.com/powky/domfin/api/internal/accounts"
	"github.com/powky/domfin/api/internal/assets"
	"github.com/powky/domfin/api/internal/backup"
	"github.com/powky/domfin/api/internal/books"
	"github.com/powky/domfin/api/internal/importer"
	"github.com/powky/domfin/api/internal/rates"
	"github.com/powky/domfin/api/internal/store"
	"github.com/powky/domfin/api/internal/updates"
	"github.com/powky/domfin/api/internal/version"
)

// Config says where the data lives and what the API may reach.
type Config struct {
	// DBPath is the SQLite database, created if missing. The one with the
	// made-up data of /demo goes next to it.
	DBPath string
	// RateCache is where the last BCRD rate survives restarts; empty keeps
	// it in memory.
	RateCache string
	// PDFPassword opens the bank's PDFs when none is saved in Settings.
	PDFPassword string
	// Vault keeps the one saved in Settings, in a phone's keychain; nil, on a
	// computer, leaves it in the database.
	Vault importer.Vault
	// Updates asks GitHub for new releases; nil never does.
	Updates *updates.Checker
	// Cloud and Device are the backups' on a phone (see backup.Service).
	Cloud  func() string
	Device string
}

// API answers every endpoint.
type API struct {
	http.Handler
	backups *backup.Service
}

// New opens the database and returns the API. Without a database it still
// answers the rate and the updates, and the rest says so.
func New(cfg Config) *API {
	rateService := rates.NewService(rates.NewSource(&http.Client{Timeout: 30 * time.Second}), cfg.RateCache, log.Default())

	db, err := store.Open(cfg.DBPath)
	if err != nil {
		log.Printf("sin base local, no se pueden importar estados ni leer el libro: %v", err)
	}
	backups := backup.New(db, version.Version)
	backups.Cloud, backups.Device = cfg.Cloud, cfg.Device
	user := dataRoutes(db, backups, cfg.Vault, rateService, cfg.PDFPassword)
	if db != nil {
		backups.Start(context.Background())
	}
	try := newTrial(filepath.Join(filepath.Dir(cfg.DBPath), "domfin-demo.db"), func(db *store.Store) http.Handler {
		return dataRoutes(db, nil, nil, rateService, cfg.PDFPassword)
	})

	public := http.NewServeMux()
	public.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("ok"))
	})
	public.Handle("GET /rates/usd-dop", rates.Handler(rateService))
	public.Handle("GET /updates", updates.Handler(cfg.Updates, version.Version))

	mux := http.NewServeMux()
	// Bank data: only for this computer, with its own CORS rules.
	data := try.over(user)
	for _, path := range []string{"/statements/", "/ledger/", "/accounts", "/accounts/", "/backup", "/backup/"} {
		mux.Handle(path, data)
	}
	mux.Handle("/demo", try.serve())
	mux.Handle("/", allowCORS(public))
	return &API{Handler: mux, backups: backups}
}

// Leave makes the backup that's due as the user leaves the app, on a phone
// (see backup.Service.Leave).
func (a *API) Leave(ctx context.Context) {
	if a.backups.Store != nil {
		a.backups.Leave(ctx)
	}
}

// dataRoutes serves what's in a database. backups are its own, nil for one
// that isn't backed up, and vault keeps the user's password out of it: the
// made-up data has neither.
func dataRoutes(db *store.Store, backups *backup.Service, vault importer.Vault, rateService *rates.Service, pdfPassword string) http.Handler {
	rateOn := func(ctx context.Context, date string) (float64, float64, error) {
		rate, err := rateService.On(ctx, date)
		return rate.Buy, rate.Sell, err
	}
	convert := func(ctx context.Context, cents int64, from, to, date string) (int64, error) {
		return assets.Convert(ctx, rateOn, cents, from, to, date)
	}
	statements := &importer.Importer{Store: db, Password: pdfPassword, Vault: vault}
	if db != nil {
		statements.AfterSave = func(ctx context.Context) {
			if err := db.SyncAssetLinks(ctx, convert); err != nil {
				log.Printf("activos: %v", err)
			}
			if backups != nil {
				backups.Imported()
			}
		}
		movePassword := func(ctx context.Context) {
			if err := statements.MovePassword(ctx); err != nil {
				log.Printf("la contraseña de los estados sigue en la base: %v", err)
			}
		}
		movePassword(context.Background())
		if backups != nil {
			backups.AfterRestore = movePassword
		}
	}

	mux := http.NewServeMux()
	mux.Handle("/statements/", noticed(backups, importer.Handler(statements)))
	mux.Handle("/ledger/", noticed(backups, books.Handler(db, convert, rateOn)))
	accountsHandler := noticed(backups, accounts.Handler(db))
	mux.Handle("/accounts", accountsHandler)
	mux.Handle("/accounts/", accountsHandler)
	if backups != nil {
		backupHandler := backup.Handler(backups)
		mux.Handle("/backup", backupHandler)
		mux.Handle("/backup/", backupHandler)
	}
	return mux
}

// noticed tells the backups when a request changed the data.
func noticed(backups *backup.Service, next http.Handler) http.Handler {
	if backups == nil {
		return next
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if reads(r) {
			next.ServeHTTP(w, r)
			return
		}
		answer := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
		next.ServeHTTP(answer, r)
		if answer.status < http.StatusBadRequest {
			backups.Changed()
		}
	})
}

type statusRecorder struct {
	http.ResponseWriter
	status int
}

func (r *statusRecorder) WriteHeader(status int) {
	r.status = status
	r.ResponseWriter.WriteHeader(status)
}

// allowCORS lets the web app, served from another port, read the public
// endpoints.
func allowCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		if r.Method == http.MethodOptions {
			w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Accept, Content-Type")
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}
