import { router } from 'expo-router';
import { CircleArrowUp, FileX, HardDrive, RotateCcw, Unplug, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';
// Not the feature's index, which brings its screens.
import { startOver as markStartedOver } from '@/features/start/api/welcome';

import { checkStore, replaceStore, useStoreState } from '../api/store';
import { canStartOver, type StoreProblem } from '../lib/store';
import { ErrorDetails } from './ErrorDetails';
import { FailurePage } from './FailurePage';

const icons: Record<StoreProblem['reason'], LucideIcon> = {
  newer: CircleArrowUp,
  damaged: FileX,
  no_space: HardDrive,
  failed: FileX,
  engine: Unplug,
};

/**
 * The whole screen while the user's data doesn't open: nothing in the app
 * works without it. It says why and what to do; as a last resort, starting
 * over with an empty file, after asking.
 */
export function StoreFailed({ problem }: { problem: StoreProblem }) {
  const { t } = useTranslation();
  const { trying, failed } = useStoreState();
  const [asking, setAsking] = useState(false);
  const busy = trying !== null;

  const startOver = async () => {
    if (!(await replaceStore())) {
      setAsking(false);
      return;
    }
    // The start screen is where a backup comes back from, iCloud's too.
    markStartedOver();
    router.replace('/');
  };

  if (asking) {
    return (
      <FailurePage
        // A page of its own, so a screen reader starts at its title.
        key="asking"
        full
        icon={icons[problem.reason]}
        title={t('errors.data.startOver.title')}
        body={t('errors.data.startOver.body')}
        actions={
          <>
            <Button
              variant="primary"
              label={busy ? t('errors.data.startOver.working') : t('errors.data.startOver.confirm')}
              onPress={() => void startOver()}
              disabled={busy}
            />
            <Button label={t('errors.data.startOver.cancel')} onPress={() => setAsking(false)} disabled={busy} />
          </>
        }
      />
    );
  }

  return (
    <FailurePage
      key={problem.reason}
      full
      icon={icons[problem.reason]}
      title={t(`errors.data.${problem.reason}.title`)}
      body={t(`errors.data.${problem.reason}.body`)}
      note={failed ? t(failed === 'replace' ? 'errors.data.startOver.failed' : 'errors.data.still') : undefined}
      actions={
        <>
          <Button
            variant="primary"
            icon={RotateCcw}
            label={busy ? t('errors.data.checking') : t('errors.retry')}
            onPress={() => void checkStore()}
            disabled={busy}
          />
          {canStartOver(problem) ? (
            <Button label={t('errors.data.startOver.action')} onPress={() => setAsking(true)} disabled={busy} />
          ) : null}
        </>
      }
    >
      <ErrorDetails failure={{ data: problem.reason, detail: problem.detail }} />
    </FailurePage>
  );
}
