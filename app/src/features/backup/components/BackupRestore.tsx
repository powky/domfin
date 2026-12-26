import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Button, SegmentedControl, Text, TextField } from '@/components/ui';
import { Field } from '@/features/ledger';
import { confirmOwner } from '@/features/lock';

import { listBackups, pickBackup, restoreBackup, useBackupPlaces } from '../api/backup';
import { hasCloud, onPhone, openWithKeychain, useHasBackupKeys } from '../api/cloud';
import { backupErrorOf } from '../lib/errors';
import { formatSize, formatWhen, placeName } from '../lib/format';
import type { BackupErrorCode, BackupListing, BackupStatus, Unlock } from '../types';
import { OTHER } from './BackupSetup';
import { ChoiceList, type Choice } from './ChoiceList';
import { SecretField } from './PasswordFields';

type Listing = BackupListing | 'missing';

/**
 * Brings a backup back: from this computer's backup folder, another cloud
 * folder with Domfin's backups (a new computer) or any folder, opened with
 * the password or the recovery key. On a phone, from iCloud, opened with the
 * key in its keychain, or from files the user picks.
 */
export function BackupRestore({
  status,
  onCancel,
  onRestored,
}: {
  status: BackupStatus | null;
  onCancel: () => void;
  onRestored: () => void;
}) {
  const { t } = useTranslation();
  const places = useBackupPlaces();
  const [source, setSource] = useState<string | null>(null);
  const [other, setOther] = useState('');
  const [searched, setSearched] = useState('');
  const [listings, setListings] = useState<Record<string, Listing>>({});
  const [picked, setPicked] = useState<string | null>(null);
  const [method, setMethod] = useState<'password' | 'recoveryKey'>('password');
  const [secret, setSecret] = useState('');
  const [error, setError] = useState<BackupErrorCode | null>(null);
  const [busy, setBusy] = useState(false);
  // The keychain's key opens what's in iCloud, unless it turns out it doesn't.
  const hasKeys = useHasBackupKeys();
  const [keysFailed, setKeysFailed] = useState(false);

  // An iPhone starts with iCloud, once it's known to be there.
  const loading = onPhone && (places === null || hasKeys === undefined);
  const current = status?.configured ? status.folder : undefined;
  const sources: Choice<string>[] = [
    ...(current && !onPhone ? [{ value: current, label: t('backup.restore.current'), detail: current }] : []),
    ...(places ?? [])
      // What iCloud has may not have reached this iPhone yet: it's looked for once chosen.
      .filter((place) => onPhone || (place.hasBackups && place.folder !== current))
      .map((place) => ({
        value: place.folder,
        label: placeName(place, t),
        detail: onPhone ? undefined : place.folder,
      })),
    onPhone
      ? { value: OTHER, label: t('backup.phone.pick'), detail: t('backup.phone.pickDetail') }
      : { value: OTHER, label: t('backup.where.other') },
  ];
  const value = source ?? sources[0].value;
  const folder = value === OTHER ? searched : value;
  const listing = folder ? listings[folder] : undefined;

  const ours = hasCloud && value !== OTHER;

  useEffect(() => {
    // Picked files come with their listing.
    if (!folder || (onPhone && value === OTHER)) return;
    let active = true;
    listBackups(folder)
      .then((answer) => active && setListings((known) => ({ ...known, [folder]: answer })))
      .catch(() => active && setListings((known) => ({ ...known, [folder]: 'missing' })));
    return () => {
      active = false;
    };
  }, [folder, value]);

  const backups = listing && listing !== 'missing' ? listing.backups : [];
  const backup = backups.find((candidate) => candidate.file === picked) ?? backups[0];
  // Without the key file next to them, only the recovery key opens them.
  const unlockWith = listing && listing !== 'missing' && !listing.hasKey ? 'recoveryKey' : method;
  const byKeychain = ours && hasKeys === true && !keysFailed;
  const unlock: Unlock | null =
    secret === '' ? null : unlockWith === 'password' ? { password: secret } : { recoveryKey: secret };
  const ready = !busy && folder !== '' && backup !== undefined && (byKeychain || unlock !== null);

  const submit = () => {
    if (!ready || !backup) return;
    setBusy(true);
    const restore = (by: Unlock) => restoreBackup(folder, backup, by, { ours });
    // Nobody typed anything to open it with: it takes more than an open phone.
    const withKeychain = async () => {
      if (!(await confirmOwner())) return false;
      if (await openWithKeychain(restore)) return true;
      // Made with another key: the user has to give it.
      setKeysFailed(true);
      setError('wrong_key');
      return false;
    };
    const restoring = byKeychain ? withKeychain() : restore(unlock as Unlock).then(() => true);
    restoring
      .then((restored) => (restored ? onRestored() : setBusy(false)))
      .catch((reason) => {
        setError(backupErrorOf(reason));
        setBusy(false);
      });
  };
  const pick = () => {
    setBusy(true);
    setError(null);
    pickBackup()
      .then((found) => {
        if (!found) return;
        setListings((known) => ({ ...known, [found.folder]: found }));
        setSearched(found.folder);
        setPicked(null);
      })
      .catch((reason) => setError(backupErrorOf(reason)))
      .finally(() => setBusy(false));
  };
  const change = (next: () => void) => {
    next();
    setError(null);
  };

  if (loading) return <Text tone="secondary">{t('backup.loading')}</Text>;
  return (
    <View style={styles.form}>
      <Field label={t('backup.restore.from')}>
        <ChoiceList
          choices={sources}
          value={value}
          onChange={(next) => change(() => setSource(next))}
          accessibilityLabel={t('backup.restore.from')}
        />
      </Field>
      {value === OTHER && onPhone ? (
        <Field label={t('backup.phone.files')} hint={t('backup.phone.filesHint')}>
          <View style={styles.search}>
            <Button label={t('backup.phone.choose')} onPress={pick} disabled={busy} />
          </View>
        </Field>
      ) : value === OTHER ? (
        <Field label={t('backup.where.other')} hint={t('backup.where.otherHint')}>
          <View style={styles.search}>
            <TextField
              value={other}
              onChangeText={(next) => change(() => setOther(next))}
              onSubmitEditing={() => setSearched(other.trim())}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder={t('backup.where.otherPlaceholder')}
              accessibilityLabel={t('backup.where.other')}
              containerStyle={styles.searchField}
            />
            <Button label={t('backup.restore.search')} onPress={() => setSearched(other.trim())} disabled={other.trim() === ''} />
          </View>
        </Field>
      ) : null}

      {!folder ? null : listing === undefined ? (
        <Text tone="secondary">{t('backup.restore.loading')}</Text>
      ) : listing === 'missing' ? (
        <Text tone="accent">{t('backup.errors.folder_missing')}</Text>
      ) : backups.length === 0 ? (
        <Text tone="secondary">{t('backup.restore.empty')}</Text>
      ) : (
        <>
          <Field label={t('backup.restore.pick')}>
            <ChoiceList
              choices={backups.slice(0, 10).map((candidate) => ({
                value: candidate.file,
                label: t('backup.restore.option', {
                  date: formatWhen(candidate.at),
                  size: formatSize(candidate.bytes, t),
                }),
                detail: candidate.device ? t(`backup.devices.${candidate.device}`) : undefined,
              }))}
              value={backup?.file ?? null}
              onChange={(next) => change(() => setPicked(next))}
              accessibilityLabel={t('backup.restore.pick')}
            />
          </Field>
          {byKeychain ? null : listing.hasKey ? (
            <Field label={t('backup.restore.unlock')}>
              <SegmentedControl
                options={[
                  { value: 'password', label: t('backup.restore.withPassword') },
                  { value: 'recoveryKey', label: t('backup.restore.withRecoveryKey') },
                ]}
                value={method}
                onChange={(next) =>
                  change(() => {
                    setMethod(next);
                    setSecret('');
                  })
                }
                accessibilityLabel={t('backup.restore.unlock')}
              />
            </Field>
          ) : (
            <Text tone="secondary">{t('backup.restore.noKey')}</Text>
          )}
          {byKeychain ? null : (
            <SecretField
              label={unlockWith === 'password' ? t('backup.password.label') : t('backup.recovery.label')}
              value={secret}
              onChange={(next) => change(() => setSecret(next))}
              onSubmit={submit}
              placeholder={unlockWith === 'recoveryKey' ? t('backup.recovery.placeholder') : undefined}
            />
          )}
          <Text variant="caption" tone="tertiary">
            {t('backup.restore.warning')}
          </Text>
        </>
      )}
      {error ? <Text tone="accent">{t(`backup.errors.${error}`)}</Text> : null}
      <View style={styles.actions}>
        <Button
          variant="primary"
          label={t('backup.restore.confirm')}
          onPress={submit}
          disabled={!ready}
        />
        <Button label={t('backup.cancel')} onPress={onCancel} disabled={busy} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  form: {
    gap: theme.space[4],
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
  },
  searchField: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space[2],
  },
}));
