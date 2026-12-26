import { refreshLedger } from '@/features/ledger';
import type { Currency } from '@/lib/currency';
import { ApiError, apiDelete, apiSend } from '@/services/api/client';

import { refreshLiveAccounts } from './liveAccounts';

/** Kinds of account that can be added by hand; the rest are assets and debts (`/investments/new`). */
export type ManualAccountKind = 'savings' | 'checking' | 'credit_card';

/** An account to add by hand: at a bank Domfin reads no statements from, or before the first one. */
export type NewAccount = {
  /** A bank's id ("popular"), or any other's name. */
  institution: string;
  kind: ManualAccountKind;
  name: string;
  /** With them, the account's first statement takes its place; '' without. */
  last4: string;
  currency: Currency;
  /** Cents: what it holds, or what's owed on a card, on `date` (`YYYY-MM-DD`). */
  balance: number;
  date: string;
  /** Cents; 0 when unknown. */
  creditLimit: number;
};

/** What changes on one: a new balance is as of `date`, with every movement added so far. */
export type AccountChange = Partial<Pick<NewAccount, 'name' | 'creditLimit' | 'balance' | 'date'>>;

/** Whether domfin-api said there's an account like that already. */
export const alreadyExists = (error: unknown) => error instanceof ApiError && error.status === 409;

const refresh = () => Promise.all([refreshLiveAccounts(), refreshLedger()]);

/** Adds an account by hand and answers its id. */
export async function addAccount(account: NewAccount): Promise<string> {
  const { id } = await apiSend<{ id: string }>('POST', '/accounts', account);
  await refresh();
  return id;
}

export async function updateAccount(id: string, change: AccountChange): Promise<void> {
  await apiSend('PUT', `/accounts/${encodeURIComponent(id)}`, change);
  await refresh();
}

/** Removes an account added by hand, with the movements added to it. */
export async function deleteAccount(id: string): Promise<void> {
  await apiDelete(`/accounts/${encodeURIComponent(id)}`);
  await refresh();
}
