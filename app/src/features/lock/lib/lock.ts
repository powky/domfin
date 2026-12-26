/**
 * When the app asks who's there, apart from React Native so it can be tested:
 * each function takes the lock as it was and answers how it is now.
 */

/** How long out of the app before it locks, in minutes: 0 locks it on leaving. */
export const LOCK_DELAYS = [0, 1, 5, 15] as const;
export type LockDelay = (typeof LOCK_DELAYS)[number];

export type LockSettings = { on: boolean; delay: LockDelay };

export type Lock = LockSettings & {
  /** Nothing of the app shows until whoever holds it proves it's theirs. */
  locked: boolean;
  /** Out of the app since then: what it shows stays covered until it's back. */
  away: { since: number; errand: boolean } | null;
  /** To ask as soon as the app is in front, without waiting for a tap. */
  ask: boolean;
  /** The system's prompt is up. */
  asking: boolean;
};

/**
 * How long an errand gets, in minutes: another app Domfin itself opened to
 * come back from, like Android's file picker. Locking right away would ask
 * for the fingerprint after picking each file.
 */
const ERRAND = 2;

/** As the app opens: with the lock on, it opens locked. */
export const opened = ({ on, delay }: LockSettings): Lock => ({
  on,
  delay,
  locked: on,
  away: null,
  ask: on,
  asking: false,
});

/** The app left the screen. */
export function left(lock: Lock, now: number, errand = false): Lock {
  if (!lock.on || lock.away) return lock;
  // Locked and asking there's nothing more to lock, and it may be the system's
  // own prompt that took the app off the screen (Android's PIN).
  if (lock.locked && lock.asking) return lock;
  const locked = lock.locked || (lock.delay === 0 && !errand);
  return { ...lock, locked, ask: locked, away: { since: now, errand } };
}

/** The app is back in front. */
export function returned(lock: Lock, now: number): Lock {
  if (!lock.away) return lock;
  const minutes = lock.away.errand ? Math.max(lock.delay, ERRAND) : lock.delay;
  const gone = now - lock.away.since;
  // A clock that went back can't tell how long it was: it locks.
  const locked = lock.locked || gone < 0 || gone >= minutes * 60_000;
  return { ...lock, locked, ask: locked, away: null };
}

/** The system's prompt goes up. */
export const asked = (lock: Lock): Lock => ({ ...lock, ask: false, asking: true });

/**
 * The prompt is gone: whether it was them. `again` when nobody answered it,
 * because the system took it down as the app left: it asks once it's back.
 */
export const answered = (lock: Lock, theirs: boolean, again = false): Lock => ({
  ...lock,
  asking: false,
  locked: lock.locked && !theirs,
  ask: lock.locked && !theirs && again,
});

/**
 * Turned on, off or to another delay, by someone who was in. Only turning it
 * off opens it: they may have left, and it locked, while it was being saved.
 */
export const changed = (lock: Lock, settings: LockSettings): Lock =>
  settings.on ? { ...lock, ...settings } : { ...lock, ...settings, locked: false, ask: false, away: null };

/** Whether what's on screen is covered: locked, or out of the app until it's known. */
export const covered = (lock: Lock) => lock.locked || lock.away !== null;

/** What was saved, or null when nothing was or it can't be read. */
export function parseSettings(saved: string | null): LockSettings | null {
  if (saved === null) return null;
  try {
    const { on, delay } = JSON.parse(saved) as Partial<LockSettings>;
    if (typeof on !== 'boolean') return null;
    return { on, delay: LOCK_DELAYS.find((known) => known === delay) ?? 0 };
  } catch {
    return null;
  }
}
