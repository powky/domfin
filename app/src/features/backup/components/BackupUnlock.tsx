import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Button, SegmentedControl, Text } from '@/components/ui';
import { Field } from '@/features/ledger';

import { listBackups } from '../api/backup';
import { unlockCloudBackups } from '../api/cloud';
import { backupErrorOf } from '../lib/errors';
import type { BackupErrorCode } from '../types';
import { SecretField } from './PasswordFields';

/**
 * For an iPhone whose iCloud has backups its keychain has no key for: with
 * the recovery key, or the password if they have one, it keeps backing up
 * over them.
 */
export function BackupUnlock({
  folder,
  onCancel,
  onDone,
}: {
  folder: string;
  onCancel: () => void;
  onDone: () => Promise<void>;
}) {
  const { t } = useTranslation();
  // Only a key file, next to the backups, makes a password open them.
  const [hasKey, setHasKey] = useState(false);
  const [method, setMethod] = useState<'password' | 'recoveryKey'>('recoveryKey');
  const [secret, setSecret] = useState('');
  const [error, setError] = useState<BackupErrorCode | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    listBackups(folder)
      .then((listing) => active && setHasKey(listing.hasKey))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [folder]);

  const submit = () => {
    if (busy || secret === '') return;
    setBusy(true);
    unlockCloudBackups(folder, method === 'password' ? { password: secret } : { recoveryKey: secret })
      .then(onDone)
      .catch((reason) => {
        setError(backupErrorOf(reason));
        setBusy(false);
      });
  };

  return (
    <View style={styles.form}>
      <Text>{t('backup.phone.locked')}</Text>
      {hasKey ? (
        <Field label={t('backup.restore.unlock')}>
          <SegmentedControl
            options={[
              { value: 'recoveryKey', label: t('backup.restore.withRecoveryKey') },
              { value: 'password', label: t('backup.restore.withPassword') },
            ]}
            value={method}
            onChange={(next) => {
              setMethod(next);
              setSecret('');
              setError(null);
            }}
            accessibilityLabel={t('backup.restore.unlock')}
          />
        </Field>
      ) : null}
      <SecretField
        label={method === 'password' ? t('backup.password.label') : t('backup.recovery.label')}
        hint={t('backup.phone.lostKey')}
        value={secret}
        onChange={(next) => {
          setSecret(next);
          setError(null);
        }}
        onSubmit={submit}
        placeholder={method === 'recoveryKey' ? t('backup.recovery.placeholder') : undefined}
      />
      {error ? <Text tone="accent">{t(`backup.errors.${error}`)}</Text> : null}
      <View style={styles.actions}>
        <Button variant="primary" label={t('backup.turnOn')} onPress={submit} disabled={busy || secret === ''} />
        <Button label={t('backup.cancel')} onPress={onCancel} disabled={busy} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  form: {
    gap: theme.space[4],
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space[2],
  },
}));
