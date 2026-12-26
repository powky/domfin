import { useTranslation } from 'react-i18next';

import { ComingSoon } from '@/components/ComingSoon';

export { ErrorBoundary } from '@/features/errors';

export default function UncategorizedRoute() {
  const { t } = useTranslation();
  return <ComingSoon title={t('nav.uncategorized')} />;
}
