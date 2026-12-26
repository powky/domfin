package server

import (
	"bytes"
	"encoding/json"
	"errors"
	"log"
	"os"
	"path/filepath"
	"testing"

	"github.com/powky/domfin/api/internal/store"
)

// keychain is a phone's, in memory: it refuses everything with refuses set.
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

func (k *keychain) password() string { return k.kept["statements_password"] }

// filesWith are the files in dir with the text anywhere in their bytes.
func filesWith(t *testing.T, dir, text string) []string {
	t.Helper()
	var found []string
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		data, err := os.ReadFile(filepath.Join(dir, entry.Name()))
		if err != nil {
			t.Fatal(err)
		}
		if bytes.Contains(data, []byte(text)) {
			found = append(found, entry.Name())
		}
	}
	return found
}

// logged is what the log says until the test ends.
func logged(t *testing.T) *bytes.Buffer {
	t.Helper()
	var out bytes.Buffer
	log.SetOutput(&out)
	t.Cleanup(func() { log.SetOutput(os.Stderr) })
	return &out
}

func (c client) passwordSaved() bool {
	c.Helper()
	code, answer := c.send("GET", "/statements/password", "", "")
	if code != 200 {
		c.Fatalf("GET /statements/password: %d %v", code, answer)
	}
	return answer["saved"] == true
}

// A phone's keychain takes the password the database had, which leaves no
// trace. While the keychain refuses it, it stays and works.
func TestVaultTakesThePasswordInTheDatabase(t *testing.T) {
	const password = "la clave de antes"
	out := logged(t)
	dir := t.TempDir()
	path := filepath.Join(dir, "domfin.db")
	db, err := store.Open(path)
	if err != nil {
		t.Fatal(err)
	}
	if err := db.SetStatementsPassword(t.Context(), password); err != nil {
		t.Fatal(err)
	}
	db.Close()

	vault := &keychain{kept: map[string]string{"statements_password": "una más vieja"}, refuses: errors.New("cerrado")}
	c := client{t, New(Config{DBPath: path, Vault: vault})}
	if !c.passwordSaved() || len(filesWith(t, dir, password)) == 0 {
		t.Error("lost, though the keychain refused it")
	}
	if !bytes.Contains(out.Bytes(), []byte("cerrado")) || bytes.Contains(out.Bytes(), []byte(password)) {
		t.Errorf("logged %q", out)
	}

	vault.refuses = nil
	c = client{t, New(Config{DBPath: path, Vault: vault})}
	if !c.passwordSaved() || vault.password() != password {
		t.Errorf("the keychain has %q", vault.password())
	}
	if left := filesWith(t, dir, password); len(left) > 0 {
		t.Errorf("still in %v", left)
	}
	// Opening again doesn't bring anything back, nor forget it.
	c = client{t, New(Config{DBPath: path, Vault: vault})}
	if !c.passwordSaved() || vault.password() != password {
		t.Errorf("after opening again, the keychain has %q", vault.password())
	}
}

// A computer's backup brings its password in the database: on a phone, it
// goes to the keychain too. One without a password leaves the keychain's.
func TestVaultTakesThePasswordInABackup(t *testing.T) {
	const password = "la de la computadora"
	folder := filepath.Join(t.TempDir(), "Domfin")
	computer := client{t, New(Config{DBPath: filepath.Join(t.TempDir(), "domfin.db")})}
	_, key := computer.send("POST", "/backup/key", "", "")
	body := func(fields map[string]any) string {
		fields["folder"], fields["recoveryKey"] = folder, key["recoveryKey"]
		data, _ := json.Marshal(fields)
		return string(data)
	}
	if code, answer := computer.send("POST", "/backup/setup", "", body(map[string]any{})); code != 200 {
		t.Fatalf("setup: %d %v", code, answer)
	}
	backup := func() any {
		// A minute apart, each has its own name.
		computer.api.user.backups.Now = laterThan(computer.api.user.backups.Now)
		code, answer := computer.send("POST", "/backup/run", "", "")
		if code != 200 {
			t.Fatalf("backup: %d %v", code, answer)
		}
		return answer["backup"].(map[string]any)["file"]
	}
	without := backup()
	if code, _ := computer.send("PUT", "/statements/password", "", `{"password": "`+password+`"}`); code != 204 {
		t.Fatalf("saving it on the computer: %d", code)
	}
	with := backup()

	dir := t.TempDir()
	vault := &keychain{kept: map[string]string{"statements_password": "la del teléfono"}}
	phone := client{t, New(Config{DBPath: filepath.Join(dir, "domfin.db"), Vault: vault, Device: "iphone"})}
	for _, step := range []struct {
		file any
		want string
	}{{without, "la del teléfono"}, {with, password}, {without, password}} {
		phone.api.user.backups.Now = laterThan(phone.api.user.backups.Now)
		if code, answer := phone.send("POST", "/backup/restore", "", body(map[string]any{"file": step.file})); code != 200 {
			t.Fatalf("restore: %d %v", code, answer)
		}
		if vault.password() != step.want || !phone.passwordSaved() {
			t.Errorf("after restoring %v the keychain has %q, want %q", step.file, vault.password(), step.want)
		}
		// Nor in the copy of what there was before restoring.
		if left := filesWith(t, dir, step.want); len(left) > 0 {
			t.Errorf("%q is in %v", step.want, left)
		}
	}
}

// The made-up data has no password, and leaves the user's where it is.
func TestVaultIsNotTheDemos(t *testing.T) {
	const password = "la clave del usuario"
	vault := &keychain{kept: map[string]string{"statements_password": password}}
	c := client{t, New(Config{DBPath: filepath.Join(t.TempDir(), "domfin.db"), Vault: vault})}
	if code, answer := c.send("PUT", "/demo", "", `{"on": true}`); code != 200 {
		t.Fatalf("PUT /demo: %d %v", code, answer)
	}
	if c.passwordSaved() {
		t.Error("the demo says there's a password")
	}
	for _, method := range []string{"PUT", "DELETE"} {
		if code, answer := c.send(method, "/statements/password", "", `{"password": "x"}`); code != 409 || answer["error"] != "demo" {
			t.Errorf("%s in the demo: %d %v", method, code, answer)
		}
	}
	if code, _ := c.send("PUT", "/demo", "", `{"on": false}`); code != 200 {
		t.Fatalf("ending the demo: %d", code)
	}
	if !c.passwordSaved() || vault.password() != password {
		t.Errorf("after the demo the keychain has %q", vault.password())
	}
}
