import { useLocalSearchParams } from 'expo-router';

import { AccountFormScreen } from '@/features/accounts';

export { ErrorBoundary } from '@/features/errors';

export default function EditAccountRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AccountFormScreen id={id} />;
}
