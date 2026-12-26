import { Redirect } from 'expo-router';

import { useLiveAccounts } from '@/features/accounts';

/** What the app opens with: Flujo de caja, or where to start while there's nothing to show in it. */
export function StartGate() {
  const { status, accounts } = useLiveAccounts();
  if (status === 'loading') return null;
  // Without an answer, Flujo de caja says what's wrong.
  return <Redirect href={status === 'ready' && accounts.length === 0 ? '/start' : '/cash-flow'} />;
}
