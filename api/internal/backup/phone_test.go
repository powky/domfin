package backup

import (
	"bytes"
	"context"
	"errors"
	"io"
	"mime/multipart"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// newPhone is a Service that keeps its backups in the app's own folder in
// iCloud, as the iPhone's does.
func newPhone(t *testing.T, cloud string) *Service {
	t.Helper()
	s := newService(t)
	s.Cloud = func() string { return cloud }
	s.Device = "iphone"
	return s
}

// A phone turns backups on with a key it keeps, no password, and another
// one with that key brings them back wherever its folder is.
func TestPhoneBacksUpWithItsOwnKey(t *testing.T) {
	ctx := context.Background()
	cloud := filepath.Join(t.TempDir(), "un-telefono", "Documents")
	s := newPhone(t, cloud)
	setPDFPassword(t, s, "la del banco")
	key, err := NewKey()
	if err != nil {
		t.Fatal(err)
	}
	if again, err := s.Setup(ctx, cloud, "", key); err != nil || again != "" {
		t.Fatalf("Setup = %q, %v", again, err)
	}
	if _, err := os.Stat(filepath.Join(cloud, KeyFile)); !os.IsNotExist(err) {
		t.Errorf("a key file without a password: %v", err)
	}
	file, err := s.Backup(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasSuffix(file.Name, "-iphone.age") || file.Device != "iphone" {
		t.Errorf("backup %+v", file)
	}
	status, err := s.Status(ctx)
	if err != nil || !status.Configured || !status.Available || status.Place == nil || status.Place.Service != "icloud" ||
		len(status.Backups) != 1 || status.Backups[0].Device != "iphone" || !status.NeedsPassword {
		t.Errorf("status %+v, %v", status, err)
	}

	// Another phone finds the same files under another path.
	moved := filepath.Join(t.TempDir(), "otro-telefono", "Documents")
	if err := os.MkdirAll(filepath.Dir(moved), 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.Rename(cloud, moved); err != nil {
		t.Fatal(err)
	}
	other := newPhone(t, moved)
	places := other.places()
	if len(places) != 1 || places[0].Folder != moved || !places[0].HasBackups {
		t.Fatalf("places %+v", places)
	}
	if _, err := other.Restore(ctx, moved, file.Name, "", key); err != nil {
		t.Fatal(err)
	}
	if got := pdfPassword(t, other); got != "la del banco" {
		t.Errorf("restored %q", got)
	}
	if _, err := other.Backup(ctx); err != nil {
		t.Errorf("it doesn't go on there: %v", err)
	}

	// With iCloud signed out, it says so instead of making a folder.
	other.Cloud = func() string { return "" }
	if _, err := other.Backup(ctx); !errors.Is(err, ErrFolderMissing) {
		t.Errorf("without iCloud: %v", err)
	}
	if status, err := other.Status(ctx); err != nil || !status.Configured || status.Available || status.Place == nil {
		t.Errorf("status without iCloud %+v, %v", status, err)
	}

	// Another key opens nothing there, and isn't the one in use.
	stranger, _ := NewKey()
	if err := other.CheckKey(ctx, key); err != nil {
		t.Errorf("its own key: %v", err)
	}
	if err := other.CheckKey(ctx, stranger); !errors.Is(err, ErrWrongKey) {
		t.Errorf("checking another key: %v", err)
	}
	if _, err := newPhone(t, moved).Setup(ctx, moved, "", stranger); !errors.Is(err, ErrWrongKey) {
		t.Errorf("another key: %v", err)
	}
	if _, err := newPhone(t, moved).Setup(ctx, moved, "", "AGE-NO"); !errors.Is(err, ErrBadRecoveryKey) {
		t.Errorf("not a key: %v", err)
	}
}

// Leaving the app backs up what changed, and otherwise once a day.
func TestLeave(t *testing.T) {
	ctx := context.Background()
	cloud := filepath.Join(t.TempDir(), "Documents")
	s := newPhone(t, cloud)
	clock := time.Date(2026, 10, 1, 9, 30, 0, 0, time.Local)
	s.Now = func() time.Time { return clock }
	count := func() int {
		files, _, _ := List(cloud)
		return len(files)
	}
	s.Changed()
	s.Leave(ctx) // not on yet
	key, _ := NewKey()
	if _, err := s.Setup(ctx, cloud, "", key); err != nil {
		t.Fatal(err)
	}
	for i, step := range []struct {
		wait    time.Duration
		changed bool
		want    int
	}{
		{0, false, 1}, // the first one
		{time.Minute, false, 1},
		{time.Minute, true, 2},
		{time.Minute, false, 2},
		{25 * time.Hour, false, 2}, // a new one, and the day before's older one goes
	} {
		clock = clock.Add(step.wait)
		if step.changed {
			s.Changed()
		}
		s.Leave(ctx)
		if got := count(); got != step.want {
			t.Errorf("step %d: %d backups, want %d", i, got, step.want)
		}
	}

	// One that fails is still pending the next time.
	s.Cloud = func() string { return "" }
	clock = clock.Add(time.Minute)
	s.Changed()
	s.Leave(ctx)
	s.Cloud = func() string { return cloud }
	clock = clock.Add(time.Minute)
	before := count()
	s.Leave(ctx)
	if got := count(); got != before+1 {
		t.Errorf("after a failure: %d backups, want %d", got, before+1)
	}
}

// Once stopped, nothing makes automatic backups: the database can go.
func TestStop(t *testing.T) {
	s := newService(t)
	stop := s.Start(context.Background())
	stop()
	s.Imported()
	if len(s.soon) != 1 {
		t.Error("something still waits for imports")
	}
}

// Two devices with the same folder prune each its own.
func TestPruneLeavesOtherDevices(t *testing.T) {
	ctx := context.Background()
	cloud := filepath.Join(t.TempDir(), "Documents")
	if err := os.MkdirAll(cloud, 0o700); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{
		"domfin-2026-09-01-080000-ipad.age", "domfin-2026-09-01-090000-ipad.age",
		"domfin-2026-09-01-080000-iphone.age", "domfin-2026-09-01-090000-iphone.age",
	} {
		if err := os.WriteFile(filepath.Join(cloud, name), []byte("x"), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	s := newPhone(t, cloud)
	key, _ := NewKey()
	if _, err := s.Setup(ctx, cloud, "", key); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Backup(ctx); err != nil {
		t.Fatal(err)
	}
	files, _, err := List(cloud)
	if err != nil {
		t.Fatal(err)
	}
	devices := map[string]int{}
	for _, f := range files {
		devices[f.Device]++
	}
	if devices["ipad"] != 2 || devices["iphone"] != 2 {
		t.Errorf("left %v", devices)
	}
}

// A backup made on a computer comes back on a phone from its files, picked
// by hand, and the phone's own backups stay as they were.
func TestRestorePickedFiles(t *testing.T) {
	ctx := context.Background()
	computer := newService(t)
	setPDFPassword(t, computer, "la del banco")
	folder := filepath.Join(t.TempDir(), "Domfin")
	if _, err := computer.Setup(ctx, folder, password, ""); err != nil {
		t.Fatal(err)
	}
	file, err := computer.Backup(ctx)
	if err != nil {
		t.Fatal(err)
	}
	read := func(name string) []byte {
		data, err := os.ReadFile(filepath.Join(folder, name))
		if err != nil {
			t.Fatal(err)
		}
		return data
	}
	pick := func(s *Service, files map[string][]byte) (int, string) {
		var form bytes.Buffer
		writer := multipart.NewWriter(&form)
		for name, data := range files {
			part, _ := writer.CreateFormFile("files", name)
			part.Write(data)
		}
		writer.Close()
		r := httptest.NewRequest("POST", "/backup/files", &form)
		r.Header.Set("Content-Type", writer.FormDataContentType())
		r.RemoteAddr = "127.0.0.1:50000"
		w := httptest.NewRecorder()
		Handler(s).ServeHTTP(w, r)
		return w.Code, w.Body.String()
	}

	phone := newPhone(t, "")
	if code, body := pick(phone, map[string][]byte{"foto.jpg": []byte("no es un respaldo")}); code != 404 {
		t.Errorf("no backup among them: %d %s", code, body)
	}
	code, body := pick(phone, map[string][]byte{file.Name: read(file.Name), "domfin-clave 2.age": read(KeyFile), "nota.txt": []byte("x")})
	if code != 200 || !strings.Contains(body, `"hasKey":true`) || !strings.Contains(body, file.Name) {
		t.Fatalf("picked: %d %s", code, body)
	}
	if _, err := phone.Restore(ctx, phone.inbox(), file.Name, "otra contraseña", ""); !errors.Is(err, ErrWrongPassword) {
		t.Errorf("wrong password: %v", err)
	}
	if _, err := phone.Restore(ctx, phone.inbox(), file.Name, password, ""); err != nil {
		t.Fatal(err)
	}
	if got := pdfPassword(t, phone); got != "la del banco" {
		t.Errorf("restored %q", got)
	}
	// The computer's folder isn't the phone's.
	if status, err := phone.Status(ctx); err != nil || status.Configured {
		t.Errorf("status %+v, %v", status, err)
	}
	if _, err := os.Stat(phone.inbox()); !os.IsNotExist(err) {
		t.Errorf("the picked files are still there: %v", err)
	}

	// With backups on, they stay on.
	cloud := filepath.Join(t.TempDir(), "Documents")
	phone.Cloud = func() string { return cloud }
	key, _ := NewKey()
	if _, err := phone.Setup(ctx, cloud, "", key); err != nil {
		t.Fatal(err)
	}
	if _, err := phone.Receive(once(file.Name, read(file.Name))); err != nil {
		t.Fatal(err)
	}
	if _, err := phone.Receive(once("sin nombre.age", read(file.Name))); err != nil {
		t.Fatal(err)
	}
	files, hasKey, err := List(phone.inbox())
	if err != nil || len(files) != 1 || hasKey || files[0].Name == file.Name {
		t.Fatalf("a backup with another name: %+v %v %v", files, hasKey, err)
	}
}

// once is a Receive source with one file.
func once(name string, data []byte) func() (string, io.Reader, error) {
	done := false
	return func() (string, io.Reader, error) {
		if done {
			return "", nil, io.EOF
		}
		done = true
		return name, bytes.NewReader(data), nil
	}
}
