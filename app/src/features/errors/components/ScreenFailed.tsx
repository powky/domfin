import type { ErrorBoundaryProps } from 'expo-router';
import { CircleAlert, RotateCcw } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';

import { failedAgain, markRetry } from '../lib/again';
import { ErrorDetails } from './ErrorDetails';
import { FailurePage } from './FailurePage';

/**
 * What each route shows if its screen fails. Only the screen goes: the tab
 * bar or the sidebar stay, so the rest of the app is still a tap away.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const { t } = useTranslation();
  // Trying again mounts the screen anew; if it fails too, so does this page.
  const [again] = useState(failedAgain);
  return (
    <FailurePage
      icon={CircleAlert}
      title={t('errors.screen.title')}
      body={t('errors.screen.body')}
      note={again ? t('errors.again') : undefined}
      actions={
        <Button
          variant="primary"
          icon={RotateCcw}
          label={t('errors.retry')}
          onPress={() => {
            markRetry();
            void retry();
          }}
        />
      }
    >
      <ErrorDetails failure={{ error }} />
    </FailurePage>
  );
}
