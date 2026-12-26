// Package mobile runs Domfin's engine inside the iOS and Android apps: the
// same API as domfin-api, on a port of 127.0.0.1 that only the phone itself
// reaches, so the app talks to it as it does to domfin-api on a computer.
// Other apps on the phone reach 127.0.0.1 too, so the engine only answers
// requests that carry its token (see Token). gomobile bind builds it
// (app/modules/domfin-engine/build.sh).
package mobile

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"errors"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"time"

	"github.com/powky/domfin/api/internal/server"
	"github.com/powky/domfin/api/internal/version"
)

var (
	mu      sync.Mutex
	api     *server.API
	handler http.Handler
	port    int // the last one it listened on
	serving net.Listener
	token   string
	device  string
	vault   Vault

	cloudMu sync.Mutex
	cloud   string
)

// SetDevice says what this is ("iphone", "ipad"), for its backups' names,
// and the time zone it's in, as seconds east of UTC: on phones, Go knows
// neither. Before Start.
func SetDevice(name string, zoneOffset int) {
	mu.Lock()
	defer mu.Unlock()
	device = name
	time.Local = time.FixedZone("Local", zoneOffset)
}

// Vault keeps secrets where the phone guards them, its keychain, and not in
// the database: the app implements it.
type Vault interface {
	// Read gives what's kept under name, "" when there's nothing.
	Read(name string) (string, error)
	// Save keeps value under name, in place of what was there; "" forgets it.
	Save(name, value string) error
}

// SetVault gives where to keep the password of the user's PDFs. Before
// Start, which takes there the one the database may still have.
func SetVault(v Vault) {
	mu.Lock()
	defer mu.Unlock()
	vault = v
}

// SetCloud gives the folder the app has in the user's cloud, where backups
// go: its iCloud container. Empty while there's none, like with no iCloud
// session; it can change while the app runs.
func SetCloud(folder string) {
	cloudMu.Lock()
	defer cloudMu.Unlock()
	cloud = folder
}

func cloudFolder() string {
	cloudMu.Lock()
	defer cloudMu.Unlock()
	return cloud
}

// Leave makes the backup that's due, if any, as the user leaves the app: the
// system may stop it seconds later. It returns when it's done.
func Leave() {
	mu.Lock()
	leaving := api
	mu.Unlock()
	if leaving == nil {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 25*time.Second)
	defer cancel()
	leaving.Leave(ctx)
}

// Start opens the database in dataDir, created if missing, and serves the
// API on 127.0.0.1. Again, it only listens anew: the app calls it each time
// it comes back. It returns the port, the same one unless another app took
// it meanwhile. Requests need Token.
func Start(dataDir string) (int, error) {
	mu.Lock()
	defer mu.Unlock()
	began := time.Now()
	if handler == nil {
		if err := ownTemp(dataDir, os.Getenv, os.Setenv); err != nil {
			// A full disk, most likely. The API still starts: its /store
			// tells the app what's wrong.
			log.Printf("carpeta temporal: %v", err)
		}
		token = rand.Text()
		// The store updates the app: no need to ask GitHub about releases.
		api = server.New(server.Config{
			DBPath:    filepath.Join(dataDir, "domfin.db"),
			RateCache: filepath.Join(dataDir, "usd-dop.json"),
			Vault:     vault,
			Cloud:     cloudFolder,
			Device:    device,
		})
		handler = timed(authorized(token, api))
	}
	// iOS takes the sockets of a suspended app away, and nothing says so:
	// this one would go on waiting for requests that can't get in.
	if serving != nil {
		serving.Close()
		serving = nil
	}
	listener, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", port))
	if err != nil && port != 0 {
		listener, err = net.Listen("tcp", "127.0.0.1:0")
	}
	if err != nil {
		return 0, err
	}
	serving, port = listener, listener.Addr().(*net.TCPAddr).Port
	go serve(listener)
	log.Printf("motor de Domfin %s: en 127.0.0.1:%d, listo en %s", version.Version, port, time.Since(began).Round(time.Millisecond))
	return port, nil
}

// ownTemp points TMPDIR, where Go and SQLite write their temporary files
// (restoring a backup, a big upload), to dataDir/tmp when the system sets
// none: on Android it's unset, and Go's fallback, /data/local/tmp, is closed
// to apps. iOS sets it to the app's own tmp. What's left there from before
// is gone.
func ownTemp(dataDir string, getenv func(string) string, setenv func(string, string) error) error {
	if getenv("TMPDIR") != "" {
		return nil
	}
	dir := filepath.Join(dataDir, "tmp")
	if err := os.RemoveAll(dir); err != nil {
		return err
	}
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return err
	}
	return setenv("TMPDIR", dir)
}

// Token is the secret each request to the engine carries, as
// "Authorization: Bearer <token>". It's new each time the app starts and
// only the app has it: other apps on the phone can reach 127.0.0.1, and
// without it they get a 401. Empty until Start.
func Token() string {
	mu.Lock()
	defer mu.Unlock()
	return token
}

// authorized turns away requests without the token.
func authorized(token string, next http.Handler) http.Handler {
	want := []byte("Bearer " + token)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if subtle.ConstantTimeCompare([]byte(r.Header.Get("Authorization")), want) != 1 {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusUnauthorized)
			w.Write([]byte(`{"error":"unauthorized"}`))
			return
		}
		next.ServeHTTP(w, r)
	})
}

func serve(listener net.Listener) {
	if err := http.Serve(listener, handler); !errors.Is(err, net.ErrClosed) {
		log.Printf("motor de Domfin: dejó de escuchar: %v", err)
	}
}

// timed logs each request with how long it took, to see how the engine
// does on a phone (Xcode's console shows it).
func timed(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		began := time.Now()
		recorder := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
		next.ServeHTTP(recorder, r)
		log.Printf("motor de Domfin: %s %s %d en %s", r.Method, r.URL.Path, recorder.status, time.Since(began).Round(time.Millisecond))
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
