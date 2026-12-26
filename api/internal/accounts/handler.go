// Package accounts serves the accounts found in the imported statements, and
// the ones added by hand, with their balances, for the app's Accounts screen.
package accounts

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"time"

	"github.com/powky/domfin/api/internal/ledger"
	"github.com/powky/domfin/api/internal/localonly"
	"github.com/powky/domfin/api/internal/store"
)

// At most this many months per request.
const maxMonths = 60

// Handler serves
//
//	GET /accounts?from=2026-01&to=2026-09
//
// every account of the ledger (one per currency: a card billed in pesos
// and dollars is two) with its latest balance and the balance at the end
// of each month in the range. Without a range it answers the last twelve
// months up to the latest statement.
//
//	POST   /accounts       adds one by hand
//	PUT    /accounts/{id}  renames one added by hand, or changes its limit or balance
//	DELETE /accounts/{id}  removes one added by hand, with its movements
//
// Like the statement endpoints, they only answer this computer and pages
// served from localhost.
func Handler(s *store.Store) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /accounts", func(w http.ResponseWriter, r *http.Request) { add(s, w, r) })
	mux.HandleFunc("PUT /accounts/{id}", func(w http.ResponseWriter, r *http.Request) { update(s, w, r) })
	mux.HandleFunc("DELETE /accounts/{id}", func(w http.ResponseWriter, r *http.Request) {
		if err := s.DeleteAccount(r.Context(), r.PathValue("id")); err != nil {
			reject(w, err)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	})
	mux.HandleFunc("GET /accounts", func(w http.ResponseWriter, r *http.Request) {
		months, ok := monthRange(r.URL.Query().Get("from"), r.URL.Query().Get("to"))
		if !ok {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "bad_range"})
			return
		}
		if months == nil {
			// Twelve months up to the latest statement.
			latest, err := s.AccountBalances(r.Context(), nil)
			if err != nil {
				fail(w, err)
				return
			}
			last := time.Now().Format("2006-01")
			if newest := newestMonth(latest); newest != "" {
				last = newest
			}
			months, _ = monthRange(addMonths(last, -11), last)
		}
		balances, err := s.AccountBalances(r.Context(), months)
		if err != nil {
			fail(w, err)
			return
		}
		owned, err := s.AssetBalances(r.Context(), months)
		if err != nil {
			fail(w, err)
			return
		}
		balances = append(balances, owned...)
		body := response{Accounts: make([]accountJSON, len(balances))}
		for i, b := range balances {
			a := accountJSON{
				ID: b.Account.ID, Institution: b.Account.Institution, Kind: string(b.Account.Kind), Name: b.Account.Name,
				Last4: b.Account.Last4, Currency: b.Account.Currency, Balance: b.Balance, AsOf: b.AsOf,
				CreditLimit: b.CreditLimit, Manual: b.Account.Manual, Months: make([]monthJSON, len(b.Months)),
			}
			for j, m := range b.Months {
				a.Months[j] = monthJSON{Month: m.Month, Balance: m.Balance}
			}
			body.Accounts[i] = a
		}
		writeJSON(w, http.StatusOK, body)
	})
	return localonly.Handler(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if s == nil {
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "store_unavailable"})
			return
		}
		mux.ServeHTTP(w, r)
	}))
}

// add adds an account by hand and answers its ID.
func add(s *store.Store, w http.ResponseWriter, r *http.Request) {
	var body struct {
		// Institution is a bank's ID ("popular") or any other's name.
		Institution string `json:"institution"`
		Kind        string `json:"kind"`
		Name        string `json:"name"`
		Last4       string `json:"last4"`
		Currency    string `json:"currency"`
		CreditLimit int64  `json:"creditLimit"`
		// Balance on Date, in cents, like the ones answered.
		Balance int64  `json:"balance"`
		Date    string `json:"date"`
	}
	if !decode(w, r, &body) {
		return
	}
	id, err := s.AddAccount(r.Context(), store.ManualAccount{
		Institution: body.Institution, Kind: ledger.AccountKind(body.Kind), Name: body.Name, Last4: body.Last4,
		Currency: body.Currency, CreditLimit: body.CreditLimit, Balance: body.Balance, Date: body.Date,
	})
	if err != nil {
		reject(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]string{"id": id})
}

// update changes what the body has: the rest stays.
func update(s *store.Store, w http.ResponseWriter, r *http.Request) {
	var body struct {
		Name        *string `json:"name"`
		CreditLimit *int64  `json:"creditLimit"`
		Balance     *int64  `json:"balance"`
		Date        string  `json:"date"`
	}
	if !decode(w, r, &body) {
		return
	}
	change := store.AccountChange{Name: body.Name, CreditLimit: body.CreditLimit, Balance: body.Balance, Date: body.Date}
	if err := s.UpdateAccount(r.Context(), r.PathValue("id"), change); err != nil {
		reject(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func decode(w http.ResponseWriter, r *http.Request, v any) bool {
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<14)).Decode(v); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "bad_request"})
		return false
	}
	return true
}

// reject answers a change that couldn't be made.
func reject(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, store.ErrInvalid):
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid"})
	case errors.Is(err, store.ErrExists):
		writeJSON(w, http.StatusConflict, map[string]string{"error": "exists"})
	case errors.Is(err, store.ErrNotFound):
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "not_found"})
	default:
		fail(w, err)
	}
}

type response struct {
	Accounts []accountJSON `json:"accounts"`
}

// Amounts are in cents, as the bank prints them: what a bank account or
// certificate holds, what's owed on a card or loan.
type accountJSON struct {
	ID          string `json:"id"`
	Institution string `json:"institution"`
	Kind        string `json:"kind"`
	Name        string `json:"name"`
	Last4       string `json:"last4"`
	Currency    string `json:"currency"`
	Balance     int64  `json:"balance"`
	AsOf        string `json:"asOf"`
	CreditLimit int64  `json:"creditLimit,omitempty"`
	// Manual marks one the user added by hand.
	Manual bool        `json:"manual,omitempty"`
	Months []monthJSON `json:"months"`
}

// Balance is null before the account's first statement.
type monthJSON struct {
	Month   string `json:"month"`
	Balance *int64 `json:"balance"`
}

// monthRange lists the months from one to another, both included. Both
// empty means no range (nil, true).
func monthRange(from, to string) ([]string, bool) {
	if from == "" && to == "" {
		return nil, true
	}
	start, err1 := time.Parse("2006-01", from)
	end, err2 := time.Parse("2006-01", to)
	if err1 != nil || err2 != nil || end.Before(start) {
		return nil, false
	}
	var months []string
	for m := start; !m.After(end); m = m.AddDate(0, 1, 0) {
		months = append(months, m.Format("2006-01"))
		if len(months) > maxMonths {
			return nil, false
		}
	}
	return months, true
}

func addMonths(month string, n int) string {
	t, _ := time.Parse("2006-01", month)
	return t.AddDate(0, n, 0).Format("2006-01")
}

func newestMonth(balances []store.AccountBalance) string {
	newest := ""
	for _, b := range balances {
		if len(b.AsOf) >= 7 && b.AsOf[:7] > newest {
			newest = b.AsOf[:7]
		}
	}
	return newest
}

func fail(w http.ResponseWriter, err error) {
	log.Printf("cuentas: %v", err)
	writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "accounts_failed"})
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(body); err != nil {
		log.Printf("responder: %v", err)
	}
}
