import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { i18n } from '@/i18n';

import { deviceClock, setPrompting } from '../../../../modules/domfin-engine';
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
    // Android's own prompt can take the app off the screen: that's an errand too.
    if (state === 'background') leave(errands > 0 || (lock.asking && Platform.OS === 'android'));
    else if (state === 'active') set(returned(lock, deviceClock().now));
  });
}

/** Counts from when the device saw the app leave: word of it may only get here once it's back. */
function leave(errand: boolean) {
  const clock = deviceClock();
  set(left(lock, clock.left ?? clock.now, errand));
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
    // The share sheet says it's done as it opens, before the app leaves.
    setTimeout(() => errands--, ERRAND_LINGERS);
  }
}

const ERRAND_LINGERS = 1000;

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

/** Which prompt is the last one: the answer of one given up on doesn't count. */
let turn = 0;

/**
 * Asks whether it's them and takes the answer to the lock. A device left
 * without a passcode has nothing to ask for, and nobody took it off without
 * typing it: Domfin doesn't lock them out of their own data.
 */
async function ask(reason: string): Promise<Answer> {
  const mine = ++turn;
  // From here on it counts as asking, so nothing asks twice.
  set(asked(lock));
  let answer: Answer = 'theirs';
  if ((await readMethod().catch(() => null)) !== 'none') {
    setPrompting(true);
    answer = await prompt(reason);
    setPrompting(false);
  }
  if (mine !== turn) return 'cancelled';
  const theirs = answer === 'theirs';
  set(answered(lock, theirs, answer === 'interrupted' && AppState.currentState !== 'active'));
  // An answer that finds the app away gets an errand's time to come back: if
  // it's the system's prompt that hides it, locking again would never end.
  catchUp(true);
  return answer;
}

/** They may have left while they were locked out, or while a change was being saved, when it didn't count: it does now. */
function catchUp(errand: boolean) {
  if (!lock.locked && AppState.currentState === 'background') leave(errand);
}

/**
 * Asks for whoever's locked out to come in. Answers false when something went
 * wrong, and not just a change of mind. `again` gives up on a prompt that
 * never showed: Android loses the one asked for just as the app leaves.
 */
export async function unlock(again = false): Promise<boolean> {
  if (!lock.locked) return true;
  if (lock.asking) {
    if (!again) return true;
    turn++;
    await import('expo-local-authentication')
      .then((auth) => auth.cancelAuthenticate())
      .catch(() => undefined); // only Android can
  }
  return (await ask(i18n.t('lock.reason'))) !== 'failed';
}

/**
 * Whether it's the device's owner, lock or no lock, for what an open phone
 * isn't enough: the key in the keychain, and the backups it opens. Without
 * it, deleting Domfin and installing it again would get around the lock.
 */
export async function confirmOwner(): Promise<boolean> {
  if (!canLock) return true;
  if (lock.asking) return false;
  return (await ask(i18n.t('lock.confirm'))) === 'theirs';
}

/** Turns the lock on or off, once they prove it's them. Answers whether it did. */
export async function setLockOn(on: boolean): Promise<Answer> {
  if (on && (await readMethod().catch(() => 'none')) === 'none') return 'failed';
  if (lock.asking) return 'cancelled';
  const answer = await ask(on ? i18n.t('lock.card.confirmOn') : i18n.t('lock.card.confirmOff'));
  if (answer === 'theirs') await save({ on, delay: lock.delay });
  return answer;
}

export const setLockDelay = (delay: LockDelay) => save({ on: lock.on, delay });

/** Saved before it counts: a lock that's gone the next time would be worse than none. */
async function save(settings: LockSettings) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  set(changed(lock, settings));
  catchUp(false);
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
