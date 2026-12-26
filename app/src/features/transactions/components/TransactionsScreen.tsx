import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { PeriodHeader, usePeriod } from '@/components/PeriodHeader';
import { Screen } from '@/components/Screen';

import { useTransactions } from '../api/useTransactions';
import type { StatusFilter } from '../types';
import { TransactionsCard } from './TransactionsCard';

/** Every transaction or, with a `status`, the ones that have it: the filter starts there, and can be changed. */
export function TransactionsScreen({ title, status }: { title?: string; status?: StatusFilter }) {
  const { t } = useTranslation();
  const { preset, range, setPreset, setRange } = usePeriod('ytd');
  const { data } = useTransactions();
  // "/transactions?add=1" comes from where the app asks for the first one.
  const { add } = useLocalSearchParams<{ add?: string }>();

  return (
    <Screen
      header={
        <PeriodHeader
          title={title ?? t('nav.transactions')}
          range={range}
          preset={preset}
          onRangeChange={setRange}
          onPresetChange={setPreset}
          latestStatement={data.latestStatement}
        />
      }
    >
      <TransactionsCard data={data} range={range} startAdding={add === '1'} startStatus={status} />
    </Screen>
  );
}
