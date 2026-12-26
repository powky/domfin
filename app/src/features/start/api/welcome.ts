import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

/** What this device has already been shown once: the welcome, and the first steps once they're done or put away. */
const KEYS = { welcome: 'domfin.welcomed', steps: 'domfin.firstSteps' } as const;
type Seen = keyof typeof KEYS;

/** Null until it's read. */
const seen: Record<Seen, boolean | null> = { welcome: null, steps: null };
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

for (const name of ['welcome', 'steps'] as const) {
  AsyncStorage.getItem(KEYS[name])
    .then((saved) => saved === 'true')
    // Shown again and again would be worse than not at all.
    .catch(() => true)
    .then((was) => {
      seen[name] ??= was;
      notify();
    });
}

function markSeen(name: Seen) {
  if (seen[name]) return;
  seen[name] = true;
  AsyncStorage.setItem(KEYS[name], 'true').catch(() => undefined);
  notify();
}

export const markWelcomed = () => markSeen('welcome');
export const putStepsAway = () => markSeen('steps');

/** Starting over with an empty file: they know Domfin, but backups are off again and the first steps say so. */
export function startOver() {
  markWelcomed();
  seen.steps = false;
  AsyncStorage.removeItem(KEYS.steps).catch(() => undefined);
  notify();
}

const welcomed = () => seen.welcome;
const stepsAway = () => seen.steps;

/** Whether they've been through the welcome; null until it's known. */
export const useWelcomed = () => useSyncExternalStore(subscribe, welcomed, welcomed);

/** Whether the first steps are done with; null until it's known. */
export const useStepsAway = () => useSyncExternalStore(subscribe, stepsAway, stepsAway);
