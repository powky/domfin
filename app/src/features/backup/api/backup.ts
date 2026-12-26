import { useCallback, useEffect, useState } from 'react';

import { runErrand } from '@/features/lock';
import { apiDelete, apiGet, apiPostForm, apiSend } from '@/services/api/client';

import { DomfinCloud } from '../../../../modules/domfin-engine';
import type { BackupFile, BackupListing, BackupPlace, BackupStatus, Unlock } from '../types';
import { keepBackupKey } from './cloud';
import { markRestored } from './restored';

type State = { status: 'loading' | 'ready' | 'offline'; backup: BackupStatus | null };

/** How backups are going, and what turns them on, runs them and changes them. */
export function useBackup() {
  const [state, setState] = useState<State>({ status: 'loading', backup: null });
  const refresh = useCallback(
    () =>
      // On an iPhone, first whether iCloud is there: the user can sign out of it at any moment.
      Promise.resolve(DomfinCloud?.refreshCloud())
        .then(() => apiGet<BackupStatus>('/backup'))
        .then((backup) => setState({ status: 'ready', backup }))
        .catch(() => setState((current) => ({ ...current, status: 'offline' }))),
    [],
  );
  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    ...state,
    refresh,
    /** Turns backups on in folder; answers the recovery key, or '' when the folder's backups were adopted. */
    setup: async (folder: string, password: string) => {
      const { recoveryKey } = await apiSend<{ recoveryKey: string }>('POST', '/backup/setup', { folder, password });
      await refresh();
      return recoveryKey;
    },
    run: async () => {
      try {
        await apiSend<{ backup: BackupFile }>('POST', '/backup/run', {});
      } finally {
        // Even a failed backup changes the status: it says why.
        await refresh();
      }
    },
    update: (change: { automatic?: boolean; folder?: string }) =>
      apiSend<BackupStatus>('PUT', '/backup', change).then((backup) => setState({ status: 'ready', backup })),
    changePassword: (unlock: Unlock, newPassword: string) =>
      apiSend('PUT', '/backup/password', { ...unlock, newPassword }).then(refresh),
    disable: () => apiDelete('/backup').then(refresh),
  };
}

/** The cloud folders on the computer domfin-api runs on; on an iPhone, Domfin's own in iCloud Drive. */
export function useBackupPlaces() {
  const [places, setPlaces] = useState<BackupPlace[] | null>(null);
  useEffect(() => {
    let active = true;
    Promise.resolve(DomfinCloud?.refreshCloud())
      .then(() => apiGet<{ places: BackupPlace[] }>('/backup/places'))
      .then((answer) => active && setPlaces(answer.places))
      .catch(() => active && setPlaces([]));
    return () => {
      active = false;
    };
  }, []);
  return places;
}

/** Whether backups are on, for whoever only wants to know that. */
export const backupsOn = () => apiGet<BackupStatus>('/backup').then((backup) => backup.configured);

/** The backups in a folder. An iPhone brings the ones in iCloud first. */
export async function listBackups(folder: string) {
  await DomfinCloud?.findBackups();
  return apiGet<BackupListing>(`/backup/files?folder=${encodeURIComponent(folder)}`);
}

/**
 * Lets the user pick a backup's files (the backup and, to open it with its
 * password, domfin-clave.age), wherever they are: Files on a phone also shows
 * Google Drive, Dropbox and OneDrive. Answers where they wait, or null when
 * nothing was picked.
 */
export async function pickBackup(): Promise<BackupListing | null> {
  const { getDocumentAsync } = await import('expo-document-picker');
  const picked = await runErrand(() => getDocumentAsync({ type: '*/*', multiple: true, base64: false }));
  if (picked.canceled) return null;
  const form = new FormData();
  for (const { uri, name, mimeType, file } of picked.assets) {
    if (file) form.append('files', file, name);
    else form.append('files', { uri, name, type: mimeType ?? 'application/octet-stream' } as unknown as Blob);
  }
  return apiPostForm<BackupListing>('/backup/files', form);
}

/**
 * Replaces all of domfin-api's data with a backup's, then has the app read
 * it again. `ours` when it's from this device's own folder in iCloud: what
 * opened it is then the key to keep. Another folder's key is another one.
 */
export async function restoreBackup(folder: string, backup: BackupFile, unlock: Unlock, { ours = false } = {}) {
  const { safetyCopy } = await apiSend<{ safetyCopy: string }>('POST', '/backup/restore', {
    folder,
    file: backup.file,
    ...unlock,
  });
  if (ours) await keepBackupKey(unlock).catch(() => undefined);
  await markRestored(backup.at, safetyCopy);
}
