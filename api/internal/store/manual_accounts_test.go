package store

import (
	"context"
	"errors"
	"slices"
	"testing"

	"github.com/powky/domfin/api/internal/ledger"
	"github.com/powky/domfin/api/internal/statements"
)

// byHand is an account at a bank Domfin reads no statements from.
func byHand() ManualAccount {
	return ManualAccount{Institution: "Banco de Prueba", Kind: ledger.Savings, Name: "Mi cuenta", Currency: "DOP",
		Balance: 1_000_000, Date: "2026-10-05"}
}

// balancesOf gives an account's balance now and at the end of each month.
func (m manualTest) balancesOf(id string, months ...string) (now int64, ends []int64) {
	m.Helper()
	list, err := m.s.AccountBalances(m.ctx, months)
	if err != nil {
		m.Fatal(err)
	}
	i := slices.IndexFunc(list, func(b AccountBalance) bool { return b.Account.ID == id })
	if i < 0 {
		m.Fatalf("no account %q in %+v", id, list)
	}
	for _, month := range list[i].Months {
		if month.Balance == nil {
			ends = append(ends, -1)
		} else {
			ends = append(ends, *month.Balance)
		}
	}
	return list[i].Balance, ends
}

func TestAddAccountRejects(t *testing.T) {
	m := newManualTest(t)
	for name, change := range map[string]func(*ManualAccount){
		"no bank":        func(a *ManualAccount) { a.Institution = "  " },
		"no name":        func(a *ManualAccount) { a.Name = "" },
		"a loan":         func(a *ManualAccount) { a.Kind = ledger.Loan },
		"three digits":   func(a *ManualAccount) { a.Last4 = "123" },
		"euros":          func(a *ManualAccount) { a.Currency = "EUR" },
		"no date":        func(a *ManualAccount) { a.Date = "" },
		"negative limit": func(a *ManualAccount) { a.Kind, a.CreditLimit = ledger.CreditCard, -1 },
	} {
		a := byHand()
		change(&a)
		if _, err := m.s.AddAccount(m.ctx, a); !errors.Is(err, ErrInvalid) {
			t.Errorf("%s: %v", name, err)
		}
	}
	a := byHand()
	a.Last4 = "4455"
	id, err := m.s.AddAccount(m.ctx, a)
	if err != nil || id != "banco-de-prueba:savings:4455:DOP" {
		t.Fatalf("AddAccount = %q, %v", id, err)
	}
	if _, err := m.s.AddAccount(m.ctx, a); !errors.Is(err, ErrExists) {
		t.Errorf("the same account again: %v", err)
	}
}

// A balance is what the account has with the movements added so far; the
// ones before it tell what it had back then, and the ones after move it.
func TestManualAccountBalances(t *testing.T) {
	m := newManualTest(t)
	id, err := m.s.AddAccount(m.ctx, byHand())
	if err != nil {
		t.Fatal(err)
	}
	m.add(Manual{AccountID: id, Date: "2026-09-20", Description: "Antes", Amount: -30_000})
	m.add(Manual{AccountID: id, Date: "2026-10-05", Description: "Ese día", Amount: -50_000})
	m.add(Manual{AccountID: id, Date: "2026-11-03", Description: "Después", Amount: 200_000})
	now, ends := m.balancesOf(id, "2026-08", "2026-09", "2026-10", "2026-11")
	if now != 1_150_000 || !slices.Equal(ends, []int64{-1, 1_000_000, 950_000, 1_150_000}) {
		t.Errorf("balance %d, months %v", now, ends)
	}

	// Another balance starts over from there, today's movements included.
	m.add(Manual{AccountID: id, Date: "2026-11-10", Description: "Ya contado", Amount: -10_000})
	if err := m.s.UpdateAccount(m.ctx, id, AccountChange{Balance: ptr(int64(900_000)), Date: "2026-11-10"}); err != nil {
		t.Fatal(err)
	}
	m.add(Manual{AccountID: id, Date: "2026-11-10", Description: "Luego", Amount: -1_000})
	now, ends = m.balancesOf(id, "2026-10", "2026-11")
	if now != 899_000 || !slices.Equal(ends, []int64{950_000, 899_000}) {
		t.Errorf("with a new balance: %d, months %v", now, ends)
	}
}

// What's bought with a card adds to what's owed, and a payment takes from it.
func TestManualCard(t *testing.T) {
	m := newManualTest(t)
	a := byHand()
	a.Kind, a.CreditLimit = ledger.CreditCard, 5_000_000
	id, err := m.s.AddAccount(m.ctx, a)
	if err != nil {
		t.Fatal(err)
	}
	m.add(Manual{AccountID: id, Date: "2026-10-06", Description: "Compra", Amount: -250_000})
	m.add(Manual{AccountID: id, Date: "2026-10-07", Description: "Pago", Amount: 1_000_000})
	if now, _ := m.balancesOf(id); now != 250_000 {
		t.Errorf("owed %d", now)
	}
	if err := m.s.UpdateAccount(m.ctx, id, AccountChange{Name: ptr("Clásica"), CreditLimit: ptr(int64(6_000_000))}); err != nil {
		t.Fatal(err)
	}
	list, err := m.s.AccountBalances(m.ctx, nil)
	if err != nil {
		t.Fatal(err)
	}
	if len(list) != 1 || list[0].Account.Name != "Clásica" || list[0].CreditLimit != 6_000_000 || list[0].Balance != 250_000 ||
		!list[0].Account.Manual || list[0].AsOf != "2026-10-07" {
		t.Errorf("after changing it: %+v", list)
	}
}

// The first statement of an account added by hand takes over, and brings
// what the user added to it.
func TestStatementAdoptsManualAccount(t *testing.T) {
	m := newManualTest(t)
	id, err := m.s.AddAccount(m.ctx, ManualAccount{Institution: "popular", Kind: ledger.CreditCard, Name: "Mi tarjeta",
		Last4: "1234", Currency: "DOP", Balance: 0, Date: "2026-10-01"})
	if err != nil || id != cardInPesos {
		t.Fatalf("AddAccount = %q, %v", id, err)
	}
	m.add(Manual{Date: "2026-10-10", Description: "Súper", Amount: -150_000, Notes: "la semana"})
	m.save(card("2026-10-28", purchase("2026-10-11", "R1", "SUPERMERCADO", 150_000)))
	m.expect("2026-10-01", "2026-10-31", cardInPesos+":R1 2026-10-11 «la semana»")
	accounts, err := m.s.Accounts(m.ctx)
	if err != nil || len(accounts) != 1 || accounts[0].Manual || accounts[0].Name == "Mi tarjeta" {
		t.Errorf("accounts %+v, %v", accounts, err)
	}
}

// What the user calls savings, the bank may call checking: it's still the
// same account.
func TestStatementAdoptsOtherKind(t *testing.T) {
	m := newManualTest(t)
	was, err := m.s.AddAccount(m.ctx, ManualAccount{Institution: "popular", Kind: ledger.Checking, Name: "Mi cuenta",
		Last4: "5678", Currency: "DOP", Date: "2026-10-01"})
	if err != nil {
		t.Fatal(err)
	}
	m.add(Manual{AccountID: was, Date: "2026-10-10", Description: "Colmado", Amount: -5_000})
	if _, err := m.s.SaveAccountStatement(m.ctx, statements.AccountStatement{Institution: "popular", Product: "AHORRO",
		Last4: "5678", Currency: "DOP", CutDate: day("2026-10-31")}, nil, Source{Name: "octubre.pdf"}); err != nil {
		t.Fatal(err)
	}
	accounts, err := m.s.Accounts(m.ctx)
	if err != nil || len(accounts) != 1 || accounts[0].ID != "popular:savings:5678:DOP" {
		t.Fatalf("accounts %+v, %v", accounts, err)
	}
	movements, err := m.s.Movements(m.ctx, "2026-10-01", "2026-10-31")
	if err != nil || len(movements) != 1 || movements[0].AccountID != accounts[0].ID || !movements[0].Missing {
		t.Errorf("movements %+v, %v", movements, err)
	}
}

func TestDeleteAccount(t *testing.T) {
	m := newManualTest(t)
	id, err := m.s.AddAccount(m.ctx, byHand())
	if err != nil {
		t.Fatal(err)
	}
	movement := m.add(Manual{AccountID: id, Date: "2026-10-06", Description: "Compra", Amount: -1_000, CategoryID: "groceries"})
	if err := m.s.SetMarks(m.ctx, []string{movement}, ptr(true), nil); err != nil {
		t.Fatal(err)
	}
	if err := m.s.DeleteAccount(m.ctx, id); err != nil {
		t.Fatal(err)
	}
	if err := m.s.DeleteAccount(m.ctx, id); !errors.Is(err, ErrNotFound) {
		t.Errorf("deleting it again: %v", err)
	}
	accounts, _ := m.s.Accounts(m.ctx)
	marks, _ := m.s.Marks(m.ctx)
	overrides, _ := m.s.Overrides(m.ctx)
	if len(accounts)+len(marks)+len(overrides) != 0 {
		t.Errorf("left behind: %v %v %v", accounts, marks, overrides)
	}
	m.expect("2026-10-01", "2026-10-31")
	if err := m.s.UpdateAccount(context.Background(), id, AccountChange{Name: ptr("Otra")}); !errors.Is(err, ErrNotFound) {
		t.Errorf("changing it once gone: %v", err)
	}
}
