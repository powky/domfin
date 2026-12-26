package mobile

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"mime/multipart"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/powky/domfin/api/internal/testpdf"
)

// TestMain gives the tests a TMPDIR when the system sets none (Linux, CI).
// Without one, Start points it into the first test's data folder, which is
// gone once that test ends, and every later t.TempDir() fails. ownTemp has
// a test of its own.
func TestMain(m *testing.M) {
	if os.Getenv("TMPDIR") == "" {
		os.Setenv("TMPDIR", os.TempDir())
	}
	os.Exit(m.Run())
}

// samples are made-up Popular statements: a card, a scanned savings account
// (it goes through the OCR), a loan and a certificate.
func samples(t *testing.T) map[string][]byte {
	return map[string][]byte{
		"tarjeta.pdf":     testpdf.PopularCard(t, ""),
		"cuenta.pdf":      testpdf.PopularAccount(t),
		"prestamo.pdf":    testpdf.PopularLoan(t),
		"certificado.pdf": testpdf.PopularCertificate(t),
	}
}

// call makes a request to the engine with its token, as the app does.
func call(t *testing.T, method, url, contentType string, body io.Reader) *http.Response {
	t.Helper()
	req, err := http.NewRequest(method, url, body)
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Authorization", "Bearer "+Token())
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	return res
}

// keychain is the phone's, as the app gives it: in memory.
type keychain map[string]string

func (k keychain) Read(name string) (string, error) { return k[name], nil }

func (k keychain) Save(name, value string) error {
	k[name] = value
	return nil
}

func TestStartServesTheAPIAndImports(t *testing.T) {
	dir := t.TempDir()
	phone := keychain{}
	SetVault(phone)
	began := time.Now()
	port, err := Start(dir)
	if err != nil {
		t.Fatal(err)
	}
	t.Logf("arrancó en %s", time.Since(began))
	if again, err := Start(dir); err != nil || again != port {
		t.Fatalf("Start again = %d, %v; want %d", again, err, port)
	}
	base := "http://127.0.0.1:" + strconv.Itoa(port)

	res := call(t, "GET", base+"/health", "", nil)
	body, _ := io.ReadAll(res.Body)
	res.Body.Close()
	if string(body) != "ok" {
		t.Fatalf("/health = %q", body)
	}

	var form bytes.Buffer
	writer := multipart.NewWriter(&form)
	for name, data := range samples(t) {
		part, err := writer.CreateFormFile("files", name)
		if err != nil {
			t.Fatal(err)
		}
		part.Write(data)
	}
	writer.Close()
	began = time.Now()
	res = call(t, "POST", base+"/statements/import", writer.FormDataContentType(), &form)
	var imported struct {
		Results []struct {
			File   string `json:"file"`
			Status string `json:"status"`
		} `json:"results"`
	}
	json.NewDecoder(res.Body).Decode(&imported)
	res.Body.Close()
	t.Logf("importó %d estados en %s", len(imported.Results), time.Since(began))
	if res.StatusCode != http.StatusOK || len(imported.Results) != 4 {
		t.Fatalf("import: status %d, results %+v", res.StatusCode, imported.Results)
	}
	for _, result := range imported.Results {
		if result.Status != "added" {
			t.Errorf("%s: %s", result.File, result.Status)
		}
	}

	res = call(t, "GET", base+"/accounts", "", nil)
	var accounts struct {
		Accounts []json.RawMessage `json:"accounts"`
	}
	json.NewDecoder(res.Body).Decode(&accounts)
	res.Body.Close()
	if len(accounts.Accounts) == 0 {
		t.Fatal("no accounts after importing")
	}
	if _, err := os.Stat(filepath.Join(dir, "domfin.db")); err != nil {
		t.Fatal(err)
	}

	// The password of the PDFs goes to the phone's keychain.
	res = call(t, "PUT", base+"/statements/password", "application/json", strings.NewReader(`{"password": "clave de prueba"}`))
	res.Body.Close()
	if res.StatusCode != http.StatusNoContent || phone["statements_password"] != "clave de prueba" {
		t.Errorf("saving the password: %d, and the keychain has %v", res.StatusCode, phone)
	}
}

// Other apps on the phone reach 127.0.0.1 too: without the token, or with
// another one, the engine doesn't answer.
func TestStartTurnsAwayRequestsWithoutTheToken(t *testing.T) {
	port, err := Start(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	if len(Token()) < 26 {
		t.Fatalf("token %q is too short", Token())
	}
	base := "http://127.0.0.1:" + strconv.Itoa(port)
	for _, path := range []string{"/health", "/accounts", "/ledger/movements", "/statements/password"} {
		for _, auth := range []string{"", "Bearer ", "Bearer otro", Token(), "bearer " + Token()} {
			req, _ := http.NewRequest("GET", base+path, nil)
			if auth != "" {
				req.Header.Set("Authorization", auth)
			}
			res, err := http.DefaultClient.Do(req)
			if err != nil {
				t.Fatal(err)
			}
			res.Body.Close()
			if res.StatusCode != http.StatusUnauthorized {
				t.Errorf("GET %s with %q: %d, want 401", path, auth, res.StatusCode)
			}
		}
	}
	if res := call(t, "GET", base+"/accounts", "", nil); res.StatusCode != http.StatusOK {
		t.Errorf("GET /accounts with the token: %d", res.StatusCode)
	}
}

// Leaving the app before it starts, or with backups off, does nothing.
func TestLeaveWithoutBackups(t *testing.T) {
	if _, err := Start(t.TempDir()); err != nil {
		t.Fatal(err)
	}
	SetCloud(t.TempDir())
	Leave()
	if files, _ := os.ReadDir(cloudFolder()); len(files) != 0 {
		t.Errorf("backed up without being asked to: %v", files)
	}
	SetCloud("")
}

// Android sets no TMPDIR and apps can't write Go's fallback: the engine
// uses a folder of its own, emptied when it starts. Where the system sets
// one (iOS), it stays.
func TestOwnTemp(t *testing.T) {
	data := t.TempDir()
	env := map[string]string{}
	getenv := func(key string) string { return env[key] }
	setenv := func(key, value string) error { env[key] = value; return nil }

	leftover := filepath.Join(data, "tmp", "domfin-restore-1")
	if err := os.MkdirAll(leftover, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := ownTemp(data, getenv, setenv); err != nil {
		t.Fatal(err)
	}
	if want := filepath.Join(data, "tmp"); env["TMPDIR"] != want {
		t.Fatalf("TMPDIR = %q, want %q", env["TMPDIR"], want)
	}
	if _, err := os.Stat(leftover); !os.IsNotExist(err) {
		t.Errorf("what was left in tmp is still there: %v", err)
	}

	env["TMPDIR"] = "/private/var/mobile/tmp"
	if err := ownTemp(data, getenv, setenv); err != nil || env["TMPDIR"] != "/private/var/mobile/tmp" {
		t.Errorf("with TMPDIR set: %q, %v", env["TMPDIR"], err)
	}
}

// With DOMFIN_SAMPLES set to a folder, this writes the sample statements
// there, to import them in the app.
func TestWriteSamples(t *testing.T) {
	dir := os.Getenv("DOMFIN_SAMPLES")
	if dir == "" {
		t.Skip("DOMFIN_SAMPLES no está puesto")
	}
	for name, data := range samples(t) {
		if err := os.WriteFile(filepath.Join(dir, name), data, 0o644); err != nil {
			t.Fatal(err)
		}
	}
}

// The app starts the engine each time it comes back, because iOS takes the
// sockets of a suspended app away without the engine finding out.
func TestStartListensAnew(t *testing.T) {
	dir := t.TempDir()
	first, err := Start(dir)
	if err != nil {
		t.Fatal(err)
	}
	answers := func(port int) error {
		conn, err := net.DialTimeout("tcp", net.JoinHostPort("127.0.0.1", strconv.Itoa(port)), time.Second)
		if err != nil {
			return err
		}
		conn.Close()
		res := call(t, "GET", "http://127.0.0.1:"+strconv.Itoa(port)+"/accounts", "", nil)
		res.Body.Close()
		if res.StatusCode != http.StatusOK {
			return errors.New(res.Status)
		}
		return nil
	}
	lose := func() {
		mu.Lock()
		serving.Close()
		mu.Unlock()
	}

	lose()
	if answers(first) == nil {
		t.Fatal("it still answers without its socket")
	}
	again, err := Start(dir)
	if err != nil || again != first {
		t.Fatalf("Start again = %d, %v; want the same port, %d", again, err, first)
	}
	if err := answers(again); err != nil {
		t.Errorf("after starting again: %v", err)
	}

	lose()
	other, err := net.Listen("tcp", net.JoinHostPort("127.0.0.1", strconv.Itoa(first)))
	if err != nil {
		t.Fatal(err)
	}
	defer other.Close()
	moved, err := Start(dir)
	if err != nil || moved == first {
		t.Fatalf("with the port taken by another app, Start = %d, %v; want another port", moved, err)
	}
	if err := answers(moved); err != nil {
		t.Errorf("on the new port: %v", err)
	}
}
