import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';
import { BackupCard, useRestored } from '@/features/backup';
import { CurrencyCard } from '@/features/currency';
import { useDemo } from '@/features/demo';
import { PdfPasswordCard } from '@/features/imports';
import { PayrollCard, RulesCard } from '@/features/ledger';
import { LockCard, canLock } from '@/features/lock';
import { AboutCard } from '@/features/updates';

import { AppearanceCard } from './AppearanceCard';
import { FormatPreviewCard } from './FormatPreviewCard';
import { LanguageCard } from './LanguageCard';

/** The screen's cards, in order: a feature adds its settings by adding its card here. */
const sections: ComponentType[] = [
  ...(canLock ? [LockCard] : []),
  BackupCard,
  PdfPasswordCard,
  PayrollCard,
  RulesCard,
  LanguageCard,
  AppearanceCard,
  CurrencyCard,
  FormatPreviewCard,
  AboutCard,
];

/** What the made-up data has no use for: it isn't backed up, and takes no statements. */
const notInDemo: ComponentType[] = [PdfPasswordCard, BackupCard];

export function SettingsScreen() {
  const { t } = useTranslation();
  const demo = useDemo();
  // A restored backup replaces what the cards read when they mounted: they mount again.
  const { epoch } = useRestored();
  return (
    <Screen header={<PageHeader title={t('settings.title')} />}>
      <View key={epoch} style={styles.grid}>
        {sections.filter((section) => !demo || !notInDemo.includes(section)).map((Section, index) => (
          <View key={index} style={styles.cell}>
            <Section />
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create((theme) => ({
  // Two cards per row from `lg` up, one per row below.
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: theme.space[4],
  },
  cell: {
    flexGrow: 1,
    flexBasis: { xs: '100%', lg: '40%' },
    minWidth: 0,
  },
}));
