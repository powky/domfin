package server

import (
	"bytes"
	"encoding/json"
	"mime/multipart"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/powky/domfin/api/internal/testpdf"
)

type client struct {
	*testing.T
	api *API
}

func (c client) send(method, path, contentType, body string) (int, map[string]any) {
	c.Helper()
	r := httptest.NewRequest(method, path, strings.NewReader(body))
	r.RemoteAddr = "127.0.0.1:50000"
	if contentType != "" {
		r.Header.Set("Content-Type", contentType)
	}
	w := httptest.NewRecorder()
	c.api.ServeHTTP(w, r)
	var answer map[string]any
	json.Unmarshal(w.Body.Bytes(), &answer)
	return w.Code, answer
}

func (c client) accounts() int {
	c.Helper()
	code, answer := c.send("GET", "/accounts", "", "")
	list, ok := answer["accounts"].([]any)
	if code != 200 || !ok {
		c.Fatalf("GET /accounts: %d %v", code, answer)
	}
	return len(list)
}

const savings = `{"institution": "bhd", "kind": "savings", "name": "Mi cuenta", "currency": "DOP", "balance": 100, "date": "2026-10-01"}`

// The made-up data never mixes with the user's: it has its own database,
// takes no statements or backups, and leaves nothing behind.
func TestDemo(t *testing.T) {
	dir := t.TempDir()
	cfg := Config{DBPath: filepath.Join(dir, "domfin.db"), RateCache: filepath.Join(dir, "usd-dop.json")}
	c := client{t, New(cfg)}
	if code, answer := c.send("GET", "/demo", "", ""); code != 200 || answer["on"] != false {
		t.Fatalf("GET /demo: %d %v", code, answer)
	}
	if code, answer := c.send("POST", "/accounts", "", savings); code != 201 {
		t.Fatalf("POST /accounts: %d %v", code, answer)
	}

	if code, answer := c.send("PUT", "/demo", "", `{"on": true}`); code != 200 || answer["on"] != true {
		t.Fatalf("PUT /demo: %d %v", code, answer)
	}
	made := c.accounts()
	if made < 8 {
		t.Errorf("%d accounts in the demo", made)
	}
	if code, answer := c.send("POST", "/accounts", "", savings); code != 201 {
		t.Errorf("trying things out: %d %v", code, answer)
	}
	var form bytes.Buffer
	writer := multipart.NewWriter(&form)
	part, _ := writer.CreateFormFile("files", "cuenta.pdf")
	part.Write(testpdf.PopularAccount(t))
	writer.Close()
	for _, refused := range []struct{ method, path, contentType, body string }{
		{"POST", "/statements/import", writer.FormDataContentType(), form.String()},
		{"PUT", "/statements/password", "", `{"password": "x"}`},
		{"GET", "/backup", "", ""},
		{"POST", "/backup/run", "", ""},
	} {
		if code, answer := c.send(refused.method, refused.path, refused.contentType, refused.body); code != 409 || answer["error"] != "demo" {
			t.Errorf("%s %s in the demo: %d %v", refused.method, refused.path, code, answer)
		}
	}

	// Closing the app doesn't end it.
	c.api = New(cfg)
	if got := c.accounts(); got != made+1 {
		t.Errorf("%d accounts after opening again, want %d", got, made+1)
	}

	if code, answer := c.send("PUT", "/demo", "", `{"on": false}`); code != 200 || answer["on"] != false {
		t.Fatalf("ending it: %d %v", code, answer)
	}
	if got := c.accounts(); got != 1 {
		t.Errorf("%d accounts of the user's, want 1", got)
	}
	left, _ := filepath.Glob(filepath.Join(dir, "domfin-demo*"))
	if len(left) != 0 {
		t.Errorf("left behind %v", left)
	}
	if code, _ := c.send("GET", "/backup", "", ""); code != 200 {
		t.Errorf("backups after the demo: %d", code)
	}
}

// On a phone, leaving the app backs up what changed, whatever changed it.
func TestLeave(t *testing.T) {
	dir := t.TempDir()
	cloud := filepath.Join(dir, "Documents")
	c := client{t, New(Config{DBPath: filepath.Join(dir, "domfin.db"), Cloud: func() string { return cloud }, Device: "iphone"})}
	_, key := c.send("POST", "/backup/key", "", "")
	body, _ := json.Marshal(map[string]any{"folder": cloud, "recoveryKey": key["recoveryKey"]})
	if code, answer := c.send("POST", "/backup/setup", "", string(body)); code != 200 {
		t.Fatalf("setup: %d %v", code, answer)
	}
	count := func() int {
		entries, _ := os.ReadDir(cloud)
		return len(entries)
	}
	c.api.Leave(t.Context())
	if count() != 1 {
		t.Fatalf("%d files after the first one", count())
	}
	c.api.Leave(t.Context())
	c.send("POST", "/accounts", "", `{}`) // turned away
	c.api.Leave(t.Context())
	if count() != 1 {
		t.Errorf("%d files with nothing changed", count())
	}
	if code, _ := c.send("POST", "/accounts", "", savings); code != 201 {
		t.Fatalf("POST /accounts: %d", code)
	}
	_, status := c.send("GET", "/backup", "", "")
	last := status["last"].(map[string]any)["file"]
	// A second apart, the next one has its own name.
	c.api.user.backups.Now = laterThan(c.api.user.backups.Now)
	c.api.Leave(t.Context())
	_, status = c.send("GET", "/backup", "", "")
	if status["last"].(map[string]any)["file"] == last {
		t.Error("an account added wasn't backed up")
	}
}

func laterThan(now func() time.Time) func() time.Time {
	return func() time.Time { return now().Add(time.Minute) }
}
