import { Fingerprint, LockKeyhole, ScanFace } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { LogoMark } from '@/components/brand/Logo';
import { Button, Text } from '@/components/ui';

import { unlock, useInFront, useLock, useLockMethod } from '../api/lock';

/**
 * What the app shows while it's locked, or out of front until it's known
 * whether it locks: the same as the launch screen, so one turns into the
 * other without a jump. It asks on its own once; if they cancel, the button
 * asks again.
 */
export function LockScreen({ locked }: { locked: boolean }) {
  const { t } = useTranslation();
  const { ask, asking } = useLock();
  const front = useInFront();
  const method = useLockMethod();
  const [failed, setFailed] = useState(false);
  const lost = useLost(locked && asking && front);

  // The keyboard would stay over the cover.
  useEffect(() => Keyboard.dismiss(), []);

  const open = () => {
    setFailed(false);
    void unlock(lost).then((fine) => setFailed(!fine));
  };
  useEffect(() => {
    if (locked && ask && front) void unlock().then((fine) => setFailed(!fine));
  }, [locked, ask, front]);

  const named = method === 'faceId' || method === 'touchId';
  return (
    <View style={styles.screen}>
      <View style={styles.logo} pointerEvents="none">
        <LogoMark size={LAUNCH_LOGO} />
      </View>
      {locked && ((!ask && !asking) || lost) ? (
        <View style={styles.actions}>
          <Text variant="heading" align="center" accessibilityRole="header">
            {t('lock.title')}
          </Text>
          <Button
            variant="primary"
            icon={method === 'faceId' ? ScanFace : method === 'touchId' ? Fingerprint : LockKeyhole}
            label={named ? t('lock.unlockWith', { method: t(`lock.methods.${method}`) }) : t('lock.unlock')}
            onPress={open}
          />
          {failed ? (
            <Text tone="secondary" align="center">
              {t('lock.failed')}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Whether it's been asking for a while with the app still in front: the prompt never showed. */
function useLost(waiting: boolean) {
  const [lost, setLost] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setLost(true), LOST_AFTER);
    return () => {
      clearTimeout(timer);
      setLost(false);
    };
  }, [waiting]);
  return lost;
}

const LOST_AFTER = 3000;

/** The logo's side on the launch screen: the image is 200 wide (app.json) and the logo takes 32 of its 60 units (scripts/icons.sh). */
const LAUNCH_LOGO = (200 * 32) / 60;

const styles = StyleSheet.create((theme, rt) => ({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  logo: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    position: 'absolute',
    left: theme.space[6],
    right: theme.space[6],
    bottom: rt.insets.bottom + theme.space[12],
    alignItems: 'center',
    gap: theme.space[4],
  },
}));
