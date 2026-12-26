import { useEffect, useState } from 'react';

import { hasStatements, useLiveAccounts } from '@/features/accounts';
import { backsUp, backupsOn, useRestored } from '@/features/backup';
import { useBudget } from '@/features/budget';
import { useDemo } from '@/features/demo';
import { useLedger } from '@/features/ledger';
import { canLock, useLock } from '@/features/lock';

import { stepsFor, type Step } from '../lib/steps';
import { putStepsAway, useStepsAway } from './welcome';

/**
 * What's left to set up once there's data, or null when there's nothing to
 * say: no data yet, made-up data, everything done, or put away. Null too
 * until it's all known, so the steps don't change as they load.
 */
export function useFirstSteps(): Step[] | null {
  const away = useStepsAway();
  const demo = useDemo();
  const { status, accounts } = useLiveAccounts();
  const wanted = away === false && !demo && status === 'ready' && accounts.length > 0;

  const ledger = useLedger();
  const { status: budgetStatus, budget } = useBudget();
  const lock = useLock();
  const backedUp = useBackupsOn(wanted);

  const known = wanted && ledger.status === 'ready' && budgetStatus === 'ready' && backedUp !== undefined;
  const steps = known
    ? stepsFor({
        statements: accounts.some(hasStatements),
        movements: ledger.movements.length > 0,
        backedUp,
        locked: canLock ? lock.on : null,
        fixedCosts: budget.items.length > 0,
      })
    : null;

  // Done once is done: turning the lock off later doesn't bring them back.
  const finished = steps !== null && steps.every((step) => step.done);
  useEffect(() => {
    if (finished) putStepsAway();
  }, [finished]);

  return finished ? null : steps;
}

/** Whether backups are on; null where this device can't make them, undefined until it's known. */
function useBackupsOn(wanted: boolean): boolean | null | undefined {
  const { epoch } = useRestored();
  const [on, setOn] = useState<boolean | null>();
  useEffect(() => {
    if (!wanted || !backsUp) return;
    let active = true;
    backupsOn()
      .then((answer) => active && setOn(answer))
      .catch(() => active && setOn(null));
    return () => {
      active = false;
    };
  }, [wanted, epoch]);
  return backsUp ? on : null;
}
