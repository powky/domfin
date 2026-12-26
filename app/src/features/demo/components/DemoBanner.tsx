import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Button, Text } from '@/components/ui';

import { setDemo, useDemo } from '../api/demo';

/** Above every page while the data is made up: says so, and goes back to the user's. */
export function DemoBanner({ onLeave }: { onLeave: () => void }) {
  const { t } = useTranslation();
  const demo = useDemo();
  const [busy, setBusy] = useState(false);
  if (!demo) return null;

  const leave = () => {
    setBusy(true);
    setDemo(false)
      .then(onLeave)
      .catch(() => undefined)
      .finally(() => setBusy(false));
  };
  return (
    <View style={styles.banner}>
      <View style={styles.text}>
        <Text variant="bodyStrong">{t('demo.title')}</Text>
        <Text variant="caption" tone="secondary">
          {t('demo.body')}
        </Text>
      </View>
      <Button label={t('demo.leave')} onPress={leave} disabled={busy} />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  banner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space[3],
    paddingVertical: theme.space[2.5],
    paddingHorizontal: { xs: theme.space[4], md: theme.space[6] },
    backgroundColor: theme.colors.accent.subtle,
  },
  // Beside the button; on a narrow phone, above it.
  text: {
    flexGrow: 1,
    flexBasis: 200,
    flexShrink: 1,
    gap: theme.space[0.5],
  },
}));
