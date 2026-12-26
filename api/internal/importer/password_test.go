package importer

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	"github.com/powky/domfin/api/internal/store"
	"github.com/powky/domfin/api/internal/testpdf"
)

func TestPasswordInSettings(t *testing.T) {
	db, err := store.Open(filepath.Join(t.TempDir(), "domfin.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Close() })
	// No password in the environment: only the one saved in Settings.
	handler := Handler(&Importer{Store: db})
	call := func(method, body string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(method, "/statements/password", strings.NewReader(body))
		req.RemoteAddr = "127.0.0.1:52000"
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		return rec
	}
	importCard := func() resultJSON {
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, upload(t, map[string][]byte{"estado.pdf": testpdf.PopularCard(t, testPassword)}))
		return decode[importResponse](t, rec).Results[0]
	}

	if got := decode[map[string]bool](t, call("GET", "")); got["saved"] || got["environment"] {
		t.Errorf("before saving: %v", got)
	}
	if r := importCard(); r.Reason != ReasonMissingPassword {
		t.Errorf("without a password: %+v", r)
	}
	if rec := call("PUT", `{"password": "`+testPassword+`"}`); rec.Code != http.StatusNoContent {
		t.Fatalf("save: %d %s", rec.Code, rec.Body)
	}
	rec := call("GET", "")
	if got := decode[map[string]bool](t, rec); !got["saved"] || strings.Contains(rec.Body.String(), testPassword) {
		t.Errorf("after saving: %s", rec.Body)
	}
	if r := importCard(); r.Status != Added {
		t.Errorf("with the saved password: %+v", r)
	}
	if rec := call("PUT", `{"password": ""}`); rec.Code != http.StatusBadRequest {
		t.Errorf("an empty password: %d", rec.Code)
	}
	if rec := call("DELETE", ""); rec.Code != http.StatusNoContent {
		t.Fatalf("forget: %d", rec.Code)
	}
	if got := decode[map[string]bool](t, call("GET", "")); got["saved"] {
		t.Errorf("after forgetting it: %v", got)
	}
}

// keychain is a Vault in memory, that refuses everything with refuses set.
type keychain struct {
	kept    map[string]string
	refuses error
}

func (k *keychain) Read(name string) (string, error) { return k.kept[name], k.refuses }

func (k *keychain) Save(name, value string) error {
	if k.refuses != nil {
		return k.refuses
	}
	if value == "" {
		delete(k.kept, name)
	} else {
		k.kept[name] = value
	}
	return nil
}

// With a Vault the password goes there and never to the database, also when
// the Vault refuses it.
func TestPasswordInTheVault(t *testing.T) {
	ctx := context.Background()
	db, err := store.Open(filepath.Join(t.TempDir(), "domfin.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Close() })
	vault := &keychain{kept: map[string]string{}}
	handler := Handler(&Importer{Store: db, Vault: vault})
	call := func(method, body string, code int) string {
		t.Helper()
		req := httptest.NewRequest(method, "/statements/password", strings.NewReader(body))
		req.RemoteAddr = "127.0.0.1:52000"
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		if rec.Code != code {
			t.Errorf("%s %s: %d %s, want %d", method, body, rec.Code, rec.Body, code)
		}
		return strings.TrimSpace(rec.Body.String())
	}
	importCard := func(password string) resultJSON {
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, upload(t, map[string][]byte{"estado.pdf": testpdf.PopularCard(t, password)}))
		return decode[importResponse](t, rec).Results[0]
	}
	inDatabase := func() string {
		t.Helper()
		saved, err := db.StatementsPassword(ctx)
		if err != nil {
			t.Fatal(err)
		}
		return saved
	}
	const saved, none = `{"environment":false,"saved":true}`, `{"environment":false,"saved":false}`

	if got := call("GET", "", 200); got != none {
		t.Errorf("before saving: %s", got)
	}
	call("PUT", `{"password": "`+testPassword+`"}`, 204)
	if vault.kept[passwordName] != testPassword || inDatabase() != "" {
		t.Errorf("saved %v, and %q in the database", vault.kept, inDatabase())
	}
	if got := call("GET", "", 200); got != saved {
		t.Errorf("after saving: %s", got)
	}
	if r := importCard(testPassword); r.Status != Added {
		t.Errorf("with the saved password: %+v", r)
	}

	// A phone that refuses is an error, not a password in the database.
	vault.refuses = errors.New("el llavero está cerrado")
	call("PUT", `{"password": "otra clave"}`, 500)
	call("DELETE", "", 500)
	call("GET", "", 500)
	if r := importCard(testPassword); r.Reason != ReasonMissingPassword {
		t.Errorf("without its password: %+v", r)
	}
	vault.refuses = nil
	if vault.kept[passwordName] != testPassword || inDatabase() != "" {
		t.Errorf("after refusing: %v, and %q in the database", vault.kept, inDatabase())
	}

	// One still in the database is the one in use, until it's replaced...
	for _, replace := range []func(){
		func() { call("PUT", `{"password": "otra clave"}`, 204) },
		func() { call("DELETE", "", 204) },
	} {
		if err := db.SetStatementsPassword(ctx, "la del respaldo"); err != nil {
			t.Fatal(err)
		}
		if r := importCard("la del respaldo"); r.Status == Failed {
			t.Errorf("with the one in the database: %+v", r)
		}
		replace()
		if got := inDatabase(); got != "" {
			t.Errorf("%q is still in the database", got)
		}
	}
	// ...or forgotten in both.
	if got := call("GET", "", 200); got != none || len(vault.kept) != 0 {
		t.Errorf("after forgetting it: %s, %v", got, vault.kept)
	}
}
