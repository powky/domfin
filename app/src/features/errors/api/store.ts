import { useSyncExternalStore } from 'react';

import { refreshLiveAccounts } from '@/features/accounts';
// Not the feature's index, which brings its screens: this only reads the data again.
import { reloadData } from '@/features/backup/api/restored';
import { refreshLedger } from '@/features/ledger';
import { ApiError, apiSend, reconnect } from '@/services/api/client';

import { DomfinEngine } from '../../../../modules/domfin-engine';
import { tryToOpen, type Asked, type StoreProblem, type StoreStatus } from '../lib/store';

type Attempt = 'check' | 'replace';

type StoreState = {
  /** What keeps the user's data from opening; its page takes the app's place. */
  problem: StoreProblem | null;
  /** What's being tried from that page, and the last thing that didn't fix it. */
  trying: Attempt | null;
  failed: Attempt | null;
};

let state: StoreState = { problem: null, trying: null, failed: null };
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const getSnapshot = () => state;

function set(next: StoreState) {
  state = next;
  listeners.forEach((listener) => listener());
}

/** Whether the user's data opens, and what's being done about it. It only watches: StoreGate is who asks. */
export const useStoreState = () => useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

/** Asks domfin-api why the data didn't load, and loads it again if it opens after all. */
export const checkStore = () => attempt('check');

/**
 * Leaves the file that doesn't open aside and starts with an empty one; one
 * that opens by now stays. Answers whether there's data to go on with.
 */
export const replaceStore = () => attempt('replace');

async function attempt(what: Attempt): Promise<boolean> {
  if (state.trying) return false;
  const shown = state.problem;
  set({ ...state, trying: what, failed: null });
  const { problem, opens } = await tryToOpen(shown, DomfinEngine !== null, {
    ask: () => ask(what),
    dataLoads: async () => (await Promise.all([refreshLiveAccounts(), refreshLedger()])).every(Boolean),
    reload: reloadData,
  });
  // Only now, with the data back: the app opens on it, instead of on what couldn't be loaded.
  set({ problem, trying: null, failed: shown && problem ? what : null });
  return opens;
}

async function ask(what: Attempt, again = false): Promise<Asked> {
  try {
    return { answer: await apiSend<StoreStatus>('POST', `/store/${what}`, {}) };
  } catch (error) {
    if (error instanceof ApiError) return { httpStatus: error.status };
    if (!DomfinEngine || again) return { silence: error };
    // It may only be the engine's socket, which the system closes in the background: once more, starting it.
    reconnect();
    return ask(what, true);
  }
}

// Lets you see its page from the dev console: `__failStore('damaged')`, or
// 'newer', 'no_space', 'failed' and 'engine'. Trying again from it asks for real.
if (__DEV__) {
  (globalThis as { __failStore?: (reason: StoreProblem['reason']) => void }).__failStore = (reason) =>
    set({ problem: { reason, detail: 'preview' }, trying: null, failed: null });
}
