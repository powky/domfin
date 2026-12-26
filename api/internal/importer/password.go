package importer

import (
	"context"
	"log"
)

// Vault keeps secrets out of the database, where the system guards them: a
// phone's keychain.
type Vault interface {
	// Read gives what's kept under name, "" when there's nothing.
	Read(name string) (string, error)
	// Save keeps value under name, in place of what was there; "" forgets it.
	Save(name, value string) error
}

// passwordName is what the PDFs' password goes by in the Vault.
const passwordName = "statements_password"

// password is the one saved in Settings, or else Password.
func (im *Importer) password(ctx context.Context) string {
	if im.Store != nil {
		saved, err := im.savedPassword(ctx)
		if err != nil {
			log.Printf("contraseña de los estados: %v", err)
		} else if saved != "" {
			return saved
		}
	}
	return im.Password
}

// savedPassword is the one saved in Settings, "" without one. With a Vault
// it's there, but one still in the database goes first: it's waiting to take
// the place of the Vault's (see MovePassword).
func (im *Importer) savedPassword(ctx context.Context) (string, error) {
	saved, err := im.Store.StatementsPassword(ctx)
	if err != nil || saved != "" || im.Vault == nil {
		return saved, err
	}
	return im.Vault.Read(passwordName)
}

// keepPassword saves the password in Settings, or forgets it with "". With a
// Vault it only goes there: if it's refused, it isn't saved.
func (im *Importer) keepPassword(ctx context.Context, password string) error {
	if im.Vault == nil {
		return im.Store.SetStatementsPassword(ctx, password)
	}
	im.keeping.Lock()
	defer im.keeping.Unlock()
	if err := im.Vault.Save(passwordName, password); err != nil {
		return err
	}
	// Also if the request is gone: one left in the database would take the
	// place of this one.
	return im.Store.EraseStatementsPassword(context.WithoutCancel(ctx))
}

// MovePassword takes the password out of the database and into the Vault, in
// place of the one there: it was saved before there was a Vault, or came in a
// computer's backup. One the Vault refuses stays in the database, and works,
// until the next time.
func (im *Importer) MovePassword(ctx context.Context) error {
	if im.Vault == nil {
		return nil
	}
	im.keeping.Lock()
	defer im.keeping.Unlock()
	saved, err := im.Store.StatementsPassword(ctx)
	if err != nil {
		return err
	}
	if saved != "" {
		if err := im.Vault.Save(passwordName, saved); err != nil {
			return err
		}
	}
	return im.Store.EraseStatementsPassword(ctx)
}
