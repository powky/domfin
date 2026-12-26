// Command demo fills a new Domfin database with made-up data (see
// internal/demo), so the app can be tried (and shown) without anyone's bank
// data. It never touches an existing database.
//
//	DOMFIN_DATA_DIR=/tmp/domfin-demo go run ./cmd/demo
//	DOMFIN_DATA_DIR=/tmp/domfin-demo go run ./cmd/api
package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"time"

	"github.com/powky/domfin/api/internal/demo"
	"github.com/powky/domfin/api/internal/store"
)

func main() {
	if err := run(time.Now()); err != nil {
		fmt.Fprintln(os.Stderr, "demo:", err)
		os.Exit(1)
	}
}

func run(now time.Time) error {
	if os.Getenv("DOMFIN_DATA_DIR") == "" {
		return errors.New("pon DOMFIN_DATA_DIR en una carpeta vacía: la demo nunca usa la base de siempre")
	}
	path := store.DefaultPath()
	if _, err := os.Stat(path); err == nil {
		return fmt.Errorf("ya hay una base en %s: usa una carpeta vacía", path)
	}
	db, err := store.Open(path)
	if err != nil {
		return err
	}
	defer db.Close()
	if err := demo.Fill(context.Background(), db, now); err != nil {
		return err
	}
	fmt.Printf("Base de demostración lista en %s.\n", path)
	fmt.Println("Arranca la API con el mismo DOMFIN_DATA_DIR para verla en la app.")
	return nil
}
