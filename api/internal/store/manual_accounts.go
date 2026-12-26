package store

import (
	"cmp"
	"context"
	"database/sql"
	"errors"
	"fmt"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/powky/domfin/api/internal/ledger"
)

// ErrExists means there's an account like that already.
var ErrExists = errors.New("already exists")

// maxAccountName is the longest name of an account added by hand, and of
// its bank.
const maxAccountName = 60

var fourDigits = regexp.MustCompile(`^\d{4}$`)

// ManualAccount is an account the user adds by hand: one at a bank whose
// statements Domfin doesn't read, or whose statement hasn't come yet.
type ManualAccount struct {
	// Institution is a bank Domfin knows, by its ID ("popular"), or the name
	// of any other.
	Institution string
	// Kind is ledger.Savings, ledger.Checking or ledger.CreditCard.
	Kind ledger.AccountKind
	Name string
	// Last4 is optional. With it, the account's first statement takes over
	// (see adoptAccount).
	Last4    string
	Currency string
	// CreditLimit of a card, 0 when the user doesn't say.
	CreditLimit int64
	// Balance on Date, "YYYY-MM-DD", in cents: what the account holds, or
	// what's owed on a card.
	Balance int64
	Date    string
}

// AccountChange is what UpdateAccount changes; nil fields stay as they are.
type AccountChange struct {
	Name        *string
	CreditLimit *int64
	// Balance is the account's on Date.
	Balance *int64
	Date    string
}

// AddAccount adds an account by hand and returns its ID: the one its
// statements would give it when the user says its last 4 digits, so their
// movements and corrections stay with it when one is imported.
func (s *Store) AddAccount(ctx context.Context, a ManualAccount) (string, error) {
	a.Institution, a.Name = strings.TrimSpace(a.Institution), strings.TrimSpace(a.Name)
	slug := strings.Trim(notSlug.ReplaceAllString(ledger.Normalize(a.Institution), "-"), "-")
	switch {
	case slug == "" || utf8.RuneCountInString(a.Institution) > maxAccountName:
		return "", fmt.Errorf("%w: the bank takes 1 to %d characters", ErrInvalid, maxAccountName)
	case a.Kind != ledger.Savings && a.Kind != ledger.Checking && a.Kind != ledger.CreditCard:
		return "", fmt.Errorf("%w: no accounts of kind %q by hand", ErrInvalid, a.Kind)
	case a.Last4 != "" && !fourDigits.MatchString(a.Last4):
		return "", fmt.Errorf("%w: the last 4 digits are 4 digits", ErrInvalid)
	case a.Currency != "DOP" && a.Currency != "USD":
		return "", fmt.Errorf("%w: no currency %q", ErrInvalid, a.Currency)
	}
	if err := checkAccount(a.Name, a.CreditLimit, a.Date); err != nil {
		return "", err
	}
	if a.Kind != ledger.CreditCard {
		a.CreditLimit = 0
	}

	now := s.now().UTC()
	number := a.Last4
	if number == "" {
		// Never a card's or account's number, nor one used before.
		number = "m" + strconv.FormatInt(now.UnixMilli(), 36)
	}
	id := ledger.AccountID(slug, a.Kind, number, a.Currency)
	accounts, err := s.Accounts(ctx)
	if err != nil {
		return "", err
	}
	if slices.ContainsFunc(accounts, func(other ledger.Account) bool { return other.ID == id }) {
		return "", fmt.Errorf("%w: account %q", ErrExists, id)
	}

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return "", err
	}
	defer tx.Rollback()
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO manual_accounts (id, institution, kind, last4, currency, name, credit_limit, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		id, a.Institution, a.Kind, a.Last4, a.Currency, a.Name, a.CreditLimit, now.Format(time.RFC3339)); err != nil {
		return "", err
	}
	if err := setBalance(ctx, tx, id, a.Date, a.Balance); err != nil {
		return "", err
	}
	return id, tx.Commit()
}

// UpdateAccount renames an account added by hand, or changes its limit or
// its balance: a new balance is what the account has on its date, with every
// movement the user added so far, and those added later move it.
func (s *Store) UpdateAccount(ctx context.Context, id string, change AccountChange) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var name, kind string
	var limit int64
	err = tx.QueryRowContext(ctx, `SELECT name, kind, credit_limit FROM manual_accounts WHERE id = ?`, id).Scan(&name, &kind, &limit)
	if errors.Is(err, sql.ErrNoRows) {
		return fmt.Errorf("%w: no account %q added by hand", ErrNotFound, id)
	}
	if err != nil {
		return err
	}
	if change.Name != nil {
		name = strings.TrimSpace(*change.Name)
	}
	if change.CreditLimit != nil && kind == string(ledger.CreditCard) {
		limit = *change.CreditLimit
	}
	date := change.Date
	if change.Balance == nil {
		date = s.now().Format(dateLayout) // none to check
	}
	if err := checkAccount(name, limit, date); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `UPDATE manual_accounts SET name = ?, credit_limit = ? WHERE id = ?`, name, limit, id); err != nil {
		return err
	}
	if change.Balance != nil {
		if err := setBalance(ctx, tx, id, change.Date, *change.Balance); err != nil {
			return err
		}
	}
	return tx.Commit()
}

// DeleteAccount removes an account added by hand with the movements added to
// it, and what the user did to them.
func (s *Store) DeleteAccount(ctx context.Context, id string) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	result, err := tx.ExecContext(ctx, `DELETE FROM manual_accounts WHERE id = ?`, id)
	if err != nil {
		return err
	}
	if n, err := result.RowsAffected(); err != nil || n == 0 {
		return cmp.Or(err, ErrNotFound)
	}
	for _, table := range []string{"classifications", "movement_marks", "asset_links"} {
		if _, err := tx.ExecContext(ctx, `DELETE FROM `+table+` WHERE movement_id IN
			(SELECT '`+manualPrefix+`' || id FROM manual_movements WHERE account_id = ?)`, id); err != nil {
			return err
		}
	}
	if _, err := tx.ExecContext(ctx, `DELETE FROM manual_movements WHERE account_id = ?`, id); err != nil {
		return err
	}
	return tx.Commit()
}

func checkAccount(name string, limit int64, date string) error {
	if name == "" || utf8.RuneCountInString(name) > maxAccountName {
		return fmt.Errorf("%w: the name takes 1 to %d characters", ErrInvalid, maxAccountName)
	}
	if limit < 0 {
		return fmt.Errorf("%w: a negative limit", ErrInvalid)
	}
	if _, err := time.Parse(dateLayout, date); err != nil {
		return fmt.Errorf("%w: bad date %q", ErrInvalid, date)
	}
	return nil
}

// setBalance notes what an account has on a day, after the movements added
// by hand so far.
func setBalance(ctx context.Context, tx *sql.Tx, id, date string, balance int64) error {
	_, err := tx.ExecContext(ctx, `
		INSERT INTO manual_balances (account_id, date, balance, last_movement)
		VALUES (?, ?, ?, (SELECT coalesce(MAX(id), 0) FROM manual_movements))
		ON CONFLICT (account_id, date) DO UPDATE SET balance = excluded.balance, last_movement = excluded.last_movement`,
		id, date, balance)
	return err
}

// manualAccounts lists the accounts added by hand, in the order they were.
func (s *Store) manualAccounts(ctx context.Context) ([]ledger.Account, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT id, institution, kind, name, last4, currency FROM manual_accounts ORDER BY created_at, id`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var accounts []ledger.Account
	for rows.Next() {
		a := ledger.Account{Manual: true}
		if err := rows.Scan(&a.ID, &a.Institution, &a.Kind, &a.Name, &a.Last4, &a.Currency); err != nil {
			return nil, err
		}
		accounts = append(accounts, a)
	}
	return accounts, rows.Err()
}

// adoptAccount hands an account the user added by hand over to its first
// statement, which names it better and tells its balances: the movements
// added to it stay, waiting for the statement's (see settleManual). It's the
// same account when the bank, its last 4 digits, its currency and one of
// kinds match: the user may have called savings what the bank calls
// checking. It runs in the transaction that saves the statement.
func adoptAccount(ctx context.Context, tx *sql.Tx, institution, last4, currency string, kind ledger.AccountKind, kinds ...ledger.AccountKind) error {
	id := ledger.AccountID(institution, kind, last4, currency)
	for _, k := range append(kinds, kind) {
		was := ledger.AccountID(institution, k, last4, currency)
		result, err := tx.ExecContext(ctx, `DELETE FROM manual_accounts WHERE id = ?`, was)
		if err != nil {
			return err
		}
		if n, err := result.RowsAffected(); err != nil {
			return err
		} else if n == 0 || was == id {
			continue
		}
		if _, err := tx.ExecContext(ctx, `UPDATE manual_movements SET account_id = ? WHERE account_id = ?`, id, was); err != nil {
			return err
		}
	}
	return nil
}

// manualPoints works out the balances of the accounts added by hand: the
// ones the user gave, moved by the movements they added after each, and
// before the first one, back through the ones before it.
func (s *Store) manualPoints(ctx context.Context, points map[string][]balancePoint, asOf map[string]string, limits map[string]int64) error {
	type balance struct {
		date          string
		amount, after int64
	}
	kinds := map[string]ledger.AccountKind{}
	balances := map[string][]balance{}
	rows, err := s.db.QueryContext(ctx, `
		SELECT a.id, a.kind, a.credit_limit, b.date, b.balance, b.last_movement
		FROM manual_accounts a JOIN manual_balances b ON b.account_id = a.id
		ORDER BY a.id, b.date`)
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var id string
		var kind ledger.AccountKind
		var limit int64
		var b balance
		if err := rows.Scan(&id, &kind, &limit, &b.date, &b.amount, &b.after); err != nil {
			return err
		}
		kinds[id], limits[id] = kind, limit
		balances[id] = append(balances[id], b)
	}
	if err := rows.Err(); err != nil || len(balances) == 0 {
		return err
	}

	type movement struct {
		row    int64
		date   string
		effect int64 // on the balance
	}
	movements := map[string][]movement{}
	added, err := s.db.QueryContext(ctx, `
		SELECT account_id, id, posted_on, amount FROM manual_movements
		WHERE account_id IN (SELECT id FROM manual_accounts) ORDER BY posted_on, id`)
	if err != nil {
		return err
	}
	defer added.Close()
	for added.Next() {
		var id string
		var m movement
		if err := added.Scan(&id, &m.row, &m.date, &m.effect); err != nil {
			return err
		}
		if kinds[id] == ledger.CreditCard {
			m.effect = -m.effect // a charge adds to what's owed
		}
		movements[id] = append(movements[id], m)
	}
	if err := added.Err(); err != nil {
		return err
	}

	for id, given := range balances {
		// after says whether a movement came once the user gave a balance.
		after := func(m movement, b balance) bool { return m.date > b.date || m.date == b.date && m.row > b.after }
		var list []balancePoint
		add := func(date string, amount int64) {
			list = append(list, balancePoint{date, len(list), amount})
			asOf[id] = max(asOf[id], date)
		}
		// Back from the first balance: what the account had after each
		// movement before it.
		moves := movements[id]
		split := slices.IndexFunc(moves, func(m movement) bool { return after(m, given[0]) })
		if split < 0 {
			split = len(moves)
		}
		running := given[0].amount
		before := make([]int64, split)
		for i := split - 1; i >= 0; i-- {
			before[i] = running
			running -= moves[i].effect
		}
		for i, amount := range before {
			add(moves[i].date, amount)
		}
		// On from it, starting over at each balance given.
		running = given[0].amount
		add(given[0].date, running)
		next := 1
		for _, m := range moves[split:] {
			for next < len(given) && after(m, given[next]) {
				running = given[next].amount
				add(given[next].date, running)
				next++
			}
			running += m.effect
			add(m.date, running)
		}
		for ; next < len(given); next++ {
			add(given[next].date, given[next].amount)
		}
		points[id] = list
	}
	return nil
}
