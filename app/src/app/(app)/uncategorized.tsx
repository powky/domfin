import { useTranslation } from 'react-i18next';

import { TransactionsScreen } from '@/features/transactions';

export { ErrorBoundary } from '@/features/errors';

export default function UncategorizedRoute() {
  const { t } = useTranslation();
  return <TransactionsScreen title={t('nav.uncategorized')} status="uncategorized" />;
}
