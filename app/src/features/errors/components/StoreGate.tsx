import { useEffect, type ReactNode } from 'react';

import { useAccountsOffline } from '@/features/accounts';
import { useLedgerOffline } from '@/features/ledger';

import { checkStore, useStoreState } from '../api/store';
import { StoreFailed } from './StoreFailed';

/**
 * The app, unless the user's data doesn't open. It asks why only when the
 * accounts or the ledger couldn't be loaded: with everything fine, it makes
 * no request.
 */
export function StoreGate({ children }: { children: ReactNode }) {
  const accountsOffline = useAccountsOffline();
  const ledgerOffline = useLedgerOffline();
  const offline = accountsOffline || ledgerOffline;
  const { problem } = useStoreState();
  // Once each time they stop loading: if the data opens and they still don't, the screens say so.
  useEffect(() => {
    if (offline) void checkStore();
  }, [offline]);
  return problem ? <StoreFailed problem={problem} /> : children;
}
