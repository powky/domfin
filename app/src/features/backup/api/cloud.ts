import { useCallback, useEffect, useState } from 'react';

import { apiGet, apiSend } from '@/services/api/client';

import { DomfinCloud, DomfinEngine } from '../../../../modules/domfin-engine';
import { backupErrorOf } from '../lib/errors';
import type { BackupPlace, Unlock } from '../types';

/**
 * Backups on the iPhone: the engine leaves them in Domfin's own folder in
 * iCloud Drive, encrypted to a key that lives in the user's iCloud Keychain.
 * There's nothing to choose or type, on this iPhone or on the next one.
 */

/** On a phone there are no folders to type: backups go to iCloud (iOS) or come from files the user picks. */
export const onPhone = DomfinEngine !== null;

/** Whether this device backs up on its own: only iPhones and iPads so far. */
export const hasCloud = DomfinCloud !== null;

/** Whether Domfin can make backups here at all: not yet on Android. */
export const backsUp = hasCloud || !onPhone;

/** Domfin's folder in iCloud Drive, or null without an iCloud session. */
async function cloudPlace(): Promise<BackupPlace | null> {
  if (!DomfinCloud || !(await DomfinCloud.refreshCloud())) return null;
  const { places } = await apiGet<{ places: BackupPlace[] }>('/backup/places');
  return places[0] ?? null;
}

/** The same folder once the backups in it are on this device: on a new iPhone they take a moment to come. */
export async function findCloudBackups(): Promise<BackupPlace | null> {
  if (!DomfinCloud) return null;
  const found = await DomfinCloud.findBackups();
  const place = await cloudPlace();
  // The ones iCloud knows of count, even if they're still on their way.
  return place && { ...place, hasBackups: place.hasBackups || found > 0 };
}

/** The keys that open the backups, from the iCloud Keychain, the newest first. */
async function readBackupKeys(): Promise<string[]> {
  try {
    return (await DomfinCloud?.readBackupKeys()) ?? [];
  } catch {
    return []; // the keychain said no: the user can still type one
  }
}

const isWrongKey = (error: unknown) => ['wrong_key', 'bad_recovery_key'].includes(backupErrorOf(error));

/**
 * Tries something with each key in the keychain until one opens it. Usually
 * there's one; a new iPhone that made its own before the keychain brought the
 * old one leaves two. Undefined when none does.
 */
async function withBackupKeys<T>(attempt: (key: string) => Promise<T>): Promise<{ value: T } | undefined> {
  for (const key of await readBackupKeys()) {
    try {
      return { value: await attempt(key) };
    } catch (error) {
      if (!isWrongKey(error)) throw error;
    }
  }
  return undefined;
}

/** Runs something with the keychain's key that opens it; false when none does, and the user has to give one. */
export const openWithKeychain = async (attempt: (unlock: Unlock) => Promise<void>) =>
  (await withBackupKeys((recoveryKey) => attempt({ recoveryKey }))) !== undefined;

/** Whether the keychain has some key, for a screen: undefined while it's read. */
export function useHasBackupKeys() {
  const [has, setHas] = useState<boolean>();
  useEffect(() => {
    let active = true;
    void readBackupKeys().then((keys) => active && setHas(keys.length > 0));
    return () => {
      active = false;
    };
  }, []);
  return has;
}

/**
 * The key backups are made with now, for a screen to show it: null while
 * it's read, and when the keychain doesn't have it. `refresh` reads it again,
 * and answers it.
 */
export function useBackupKey() {
  const [key, setKey] = useState<string | null>(null);
  const refresh = useCallback(
    () =>
      withBackupKeys((recoveryKey) => apiSend('POST', '/backup/key/check', { recoveryKey }).then(() => recoveryKey))
        .catch(() => undefined) // backups are off, or domfin-api didn't answer
        .then((found) => {
          setKey(found?.value ?? null);
          return found?.value ?? null;
        }),
    [],
  );
  useEffect(() => {
    void refresh();
  }, [refresh]);
  return { key, refresh };
}

/** Keeps a key the user typed, once it opened something, so the next time there's nothing to type. */
export async function keepBackupKey(unlock: Unlock): Promise<void> {
  if ('recoveryKey' in unlock) await DomfinCloud?.saveBackupKey(unlock.recoveryKey.replace(/\s/g, '').toUpperCase());
}

/**
 * How turning backups on went: `locked` when iCloud already has backups and
 * the keychain has no key that opens them (it's off, or was off when they
 * were made), so the user has to give their key or password.
 */
export type CloudSetup = { status: 'on' } | { status: 'no_cloud' } | { status: 'locked'; folder: string };

/**
 * Turns backups on with the keychain's key, or with a new one, kept there
 * before any backup needs it. Then makes the first backup.
 */
export async function turnOnCloudBackups(): Promise<CloudSetup> {
  const place = await findCloudBackups();
  if (!place) return { status: 'no_cloud' };
  if (!place.hasBackups && (await readBackupKeys()).length === 0) {
    const { recoveryKey } = await apiSend<{ recoveryKey: string }>('POST', '/backup/key', {});
    await DomfinCloud?.saveBackupKey(recoveryKey);
  }
  const { folder } = place;
  if (!(await openWithKeychain((unlock) => apiSend('POST', '/backup/setup', { folder, ...unlock })))) {
    return { status: 'locked', folder };
  }
  await apiSend('POST', '/backup/run', {});
  return { status: 'on' };
}

/** Turns backups on over the ones iCloud already has, with what opens them. */
export async function unlockCloudBackups(folder: string, unlock: Unlock): Promise<void> {
  await apiSend('POST', '/backup/setup', { folder, ...unlock });
  await keepBackupKey(unlock);
  await apiSend('POST', '/backup/run', {});
}
