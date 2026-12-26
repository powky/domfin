import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { i18n } from '@/i18n';

import { setPrompting } from '../../../../modules/domfin-engine';
import {
  answered,
  asked,
  changed,
  covered,
  left,
  opened,
  parseSettings,
  returned,
  type Lock,
  type LockDelay,
  type LockSettings,
} from '../lib/lock';

/**
 * The app's lock: asks for Face ID, Touch ID or the device's passcode to open
 * Domfin, and again after leaving it. Off until it's turned on in Settings,
 * and only for this device: it's neither in the database nor in its backups.
 */
const STORAGE_KEY = 'domfin.lock';

const OFF: LockSettings = { on: false, delay: 0 };

/** Whether this device can ask: iOS and Android, in a build that carries the module. */
export const canLock = Platform.OS !== 'web' && requireOptionalNativeModule('ExpoLocalAuthentication') !== null;

let lock: Lock = opened(OFF);
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const getSnapshot = () => lock;

function set(next: Lock) {
  if (next === lock) return;
  lock = next;
  listeners.forEach((listener) => listener());
}

// Read once at startup, before the first screen renders (see useLockReady).
// If it can't be read, it asks: whoever's it is can still open it.
const loading = canLock
  ? AsyncStorage.getItem(STORAGE_KEY).then(
      (saved) => set(opened(parseSettings(saved) ?? OFF)),
      () => set(opened({ on: true, delay: 0 })),
    )
  : Promise.resolve();

/** Trips to another app that Domfin itself started and is waiting on. */
let errands = 0;

if (canLock) {
  AppState.addEventListener('change', (state) => {
    if (state === 'background') set(left(lock, Date.now(), errands > 0));
    else if (state === 'active') set(returned(lock, Date.now()));
  });
}

/**
 * Runs something that waits on another app, without locking Domfin for the
 * trip. Only Android leaves for them (its file picker, its share sheet); on
 * iOS they open over the app.
 */
export async function runErrand<T>(work: () => Promise<T>): Promise<T> {
  if (Platform.OS !== 'android') return work();
  errands++;
  try {
    return await work();
  } finally {
    errands--;
  }
}

/** What this device asks for; `none` without even a passcode. */
export type LockMethod = 'faceId' | 'touchId' | 'passcode' | 'device' | 'none';

async function readMethod(): Promise<LockMethod> {
  const auth = await import('expo-local-authentication');
  const level = await auth.getEnrolledLevelAsync();
  if (level === auth.SecurityLevel.NONE) return 'none';
  // Android doesn't tell which of its readers has something enrolled.
  if (Platform.OS !== 'ios') return 'device';
  if (level === auth.SecurityLevel.SECRET) return 'passcode';
  const types = await auth.supportedAuthenticationTypesAsync();
  return types.includes(auth.AuthenticationType.FACIAL_RECOGNITION) ? 'faceId' : 'touchId';
}

type Answer = 'theirs' | 'cancelled' | 'interrupted' | 'failed';

/** Asks the system whether it's them, with its own prompt. */
async function prompt(reason: string): Promise<Answer> {
  try {
    const auth = await import('expo-local-authentication');
    const result = await auth.authenticateAsync({ promptMessage: reason, cancelLabel: i18n.t('lock.cancel') });
    if (result.success) return 'theirs';
    if (result.error === 'user_cancel' || result.error === 'user_fallback') return 'cancelled';
    if (result.error === 'system_cancel' || result.error === 'app_cancel') return 'interrupted';
    return 'failed';
  } catch {
    return 'failed';
  }
}

/**
 * Asks whether it's them and takes the answer to the lock. A device left
 * without a passcode has nothing to ask for, and nobody took it off without
 * typing it: Domfin doesn't lock them out of their own data.
 */
async function ask(reason: string): Promise<Answer> {
  // From here on it counts as asking, so nothing asks twice.
  set(asked(lock));
  let answer: Answer = 'theirs';
  if ((await readMethod().catch(() => null)) !== 'none') {
    setPrompting(true);
    answer = await prompt(reason);
    setPrompting(false);
  }
  set(answered(lock, answer === 'theirs', answer === 'interrupted' && AppState.currentState !== 'active'));
  catchUp();
  return answer;
}

/**
 * They may have left while an answer or a change was on its way, when leaving
 * didn't count. It counts now, with an errand's time to come back: Android's
 * own prompt can still have the app behind it.
 */
function catchUp() {
  if (AppState.currentState === 'background') set(left(lock, Date.now(), true));
}

/** Asks for whoever's locked out to come in. Answers false when something went wrong, and not just a change of mind. */
export async function unlock(): Promise<boolean> {
  if (!lock.locked || lock.asking) return true;
  return (await ask(i18n.t('lock.reason'))) !== 'failed';
}

/** Turns the lock on or off, once they prove it's them. Answers whether it did. */
export async function setLockOn(on: boolean): Promise<Answer> {
  if (lock.asking) return 'cancelled';
  if (on && (await readMethod().catch(() => 'none')) === 'none') return 'failed';
  const answer = await ask(on ? i18n.t('lock.card.confirmOn') : i18n.t('lock.card.confirmOff'));
  if (answer === 'theirs') await save({ on, delay: lock.delay });
  return answer;
}

export const setLockDelay = (delay: LockDelay) => save({ on: lock.on, delay });

/** Saved before it counts: a lock that's gone the next time would be worse than none. */
async function save(settings: LockSettings) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  set(changed(lock, settings));
  catchUp();
}

/** The lock, and whether what's on screen is covered by it. */
export function useLock() {
  const current = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return { ...current, covered: covered(current) };
}

const subscribeToFront = (listener: () => void) => {
  const subscription = AppState.addEventListener('change', listener);
  return () => subscription.remove();
};
const inFront = () => AppState.currentState === 'active';

/** Whether the app is in front: the system only asks for one that is. */
export const useInFront = () => useSyncExternalStore(subscribeToFront, inFront, () => true);

/** What this device asks for, read again each time the app comes back: they may have been in its settings. Null while it's read. */
export function useLockMethod(): LockMethod | null {
  const front = useInFront();
  const [method, setMethod] = useState<LockMethod | null>(null);
  useEffect(() => {
    if (!canLock || !front) return;
    let active = true;
    readMethod()
      .then((next) => active && setMethod(next))
      .catch(() => active && setMethod('none'));
    return () => {
      active = false;
    };
  }, [front]);
  return method;
}

/** False until it's known whether the app opens locked, so nothing shows before. */
export function useLockReady() {
  const [ready, setReady] = useState(!canLock);
  useEffect(() => {
    let active = true;
    void loading.then(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);
  return ready;
}
