import { useEffect, useSyncExternalStore } from 'react';

import { findCloudBackups, hasCloud } from '@/features/backup';

/** Whether iCloud has backups, on an iPhone: a new one takes a few seconds to know. */
type CloudBackups = 'looking' | 'found' | 'none';

let state: CloudBackups = hasCloud ? 'looking' : 'none';
let search: Promise<void> | null = null;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const getSnapshot = () => state;

function set(next: CloudBackups) {
  state = next;
  listeners.forEach((listener) => listener());
}

/** Looks for them, one search at a time. The welcome already does, so where to start has the answer sooner. */
export function lookForBackups() {
  if (!hasCloud) return;
  search ??= findCloudBackups()
    .then((place) => set(place?.hasBackups ? 'found' : 'none'))
    .catch(() => set('none'))
    .finally(() => {
      search = null;
    });
}

export function useCloudBackups() {
  useEffect(lookForBackups, []);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
