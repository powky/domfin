import { Link } from 'expo-router';
import { Compass } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';

import { FailurePage } from './FailurePage';

/** Where a link to nothing in Domfin ends: one from another version, or an address typed wrong. */
export function NotFoundScreen() {
  const { t } = useTranslation();
  return (
    <FailurePage
      full
      icon={Compass}
      title={t('errors.notFound.title')}
      body={t('errors.notFound.body')}
      actions={
        // Back to the app if it's open under this page, instead of opening it twice.
        <Link href="/" dismissTo asChild>
          <Button variant="primary" label={t('errors.notFound.home')} />
        </Link>
      }
    />
  );
}
