import { useLocalSearchParams } from 'expo-router';

import { AssetFormScreen } from '@/features/accounts';

export { ErrorBoundary } from '@/features/errors';

export default function EditAssetRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AssetFormScreen id={id} />;
}
