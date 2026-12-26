import { Redirect } from 'expo-router';

import { useLiveAccounts } from '@/features/accounts';

import { useWelcomed } from '../api/welcome';

/**
 * What the app opens with: Flujo de caja or, while there's nothing to show in
 * it, the welcome the first time and where to start after that.
 */
export function StartGate() {
  const { status, accounts } = useLiveAccounts();
  const welcomed = useWelcomed();
  if (status === 'loading' || welcomed === null) return null;
  // Without an answer, Flujo de caja says what's wrong.
  if (status !== 'ready' || accounts.length > 0) return <Redirect href="/cash-flow" />;
  return <Redirect href={welcomed ? '/start' : '/welcome'} />;
}
