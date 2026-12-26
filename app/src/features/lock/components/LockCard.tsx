import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Card, Checkbox, Select, Text } from '@/components/ui';

import { setLockDelay, setLockOn, useLock, useLockMethod } from '../api/lock';
import { LOCK_DELAYS } from '../lib/lock';

/** Android 12 and earlier can't hide the app switcher's picture without taking screenshots away too. */
const COVERS_SWITCHER = Platform.OS === 'ios' || Number(Platform.Version) >= 33;

/** Asking for Face ID (or what the device has) to open Domfin, and how soon after leaving it. Only on phones. */
export function LockCard() {
  const { t } = useTranslation();
  const { on, delay } = useLock();
  const method = useLockMethod();
  const [failed, setFailed] = useState(false);

  const notes = [
    ...(on && method !== 'passcode' ? [t('lock.card.fallback')] : []),
    ...(COVERS_SWITCHER ? [t('lock.card.cover')] : []),
  ];

  // One that was on stays reachable, to turn it off.
  const available = method !== null && (method !== 'none' || on);
  const label = t('lock.card.ask', { method: t(`lock.methods.${method === null || method === 'none' ? 'device' : method}`) });
  const change = (next: boolean) => {
    if (!available) return;
    setFailed(false);
    setLockOn(next)
      .then((answer) => setFailed(answer === 'failed'))
      .catch(() => setFailed(true));
  };

  return (
    <Card title={t('lock.card.title')}>
      <Text tone="secondary" style={styles.description}>
        {t('lock.card.description')}
      </Text>
      <View style={styles.row}>
        <Checkbox checked={on} onChange={change} accessibilityLabel={label} disabled={!available} />
        <Text tone={available ? 'primary' : 'tertiary'} onPress={() => change(!on)} style={styles.rowText}>
          {label}
        </Text>
      </View>
      {on ? (
        <View style={styles.delay}>
          <Text variant="label" tone="secondary">
            {t('lock.card.when')}
          </Text>
          <Select
            options={LOCK_DELAYS.map((value) => ({
              value: String(value),
              label: value === 0 ? t('lock.card.always') : t('lock.card.after', { count: value }),
            }))}
            value={String(delay)}
            onChange={(next) => {
              const known = LOCK_DELAYS.find((value) => String(value) === next);
              if (known !== undefined) setLockDelay(known).catch(() => setFailed(true));
            }}
            accessibilityLabel={t('lock.card.when')}
          />
        </View>
      ) : null}
      {method === 'none' ? <Text tone="accent">{t('lock.card.noPasscode')}</Text> : null}
      {failed ? <Text tone="accent">{t('lock.card.failed')}</Text> : null}
      {notes.length > 0 ? (
        <Text variant="caption" tone="tertiary">
          {notes.join(' ')}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  description: {
    marginTop: -theme.space[2],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
  },
  rowText: {
    flex: 1,
  },
  delay: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.space[3],
  },
}));
