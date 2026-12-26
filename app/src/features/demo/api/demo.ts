import { useEffect, useSyncExternalStore } from 'react';

// Not the feature's index, which brings its screens: this only reads the data again.
import { reloadData } from '@/features/backup/api/restored';
import { apiGet, apiSend } from '@/services/api/client';

/**
 * Whether domfin-api answers with made-up data (`/demo`), kept apart from the
 * user's in a database of its own: to see Domfin before bringing in anything.
 * It stays on when the app closes, until the user leaves it.
 */
let on: boolean | null = null;
let request: Promise<void> | null = null;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const getSnapshot = () => on === true;

function set(next: boolean) {
  on = next;
  listeners.forEach((listener) => listener());
}

function load() {
  request ??= apiGet<{ on: boolean }>('/demo')
    .then((answer) => set(answer.on))
    .catch(() => {
      // An older domfin-api has no demo; one that didn't answer is asked again.
      request = null;
    });
  return request;
}

/** Whether what screens show is made up. */
export function useDemo() {
  useEffect(() => {
    void load();
  }, []);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Shows the made-up data, or goes back to the user's and drops it. */
export async function setDemo(next: boolean) {
  await apiSend('PUT', '/demo', { on: next });
  set(next);
  await reloadData();
}

/** Before anything of the user's comes in, like a statement: it must land in their data. */
export async function leaveDemo() {
  await load();
  if (on) await setDemo(false);
}
