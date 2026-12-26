import { requireOptionalNativeModule } from 'expo';

type DomfinEngineModule = {
  /**
   * Starts the engine, if it isn't running: its port on 127.0.0.1 and the
   * token each request carries (other apps on the phone reach 127.0.0.1 too).
   */
  start(): Promise<{ port: number; token: string }>;
  /** Only on iOS: whether the system's own prompt is over the app (see setPrompting). */
  setPrompting?(prompting: boolean): void;
  /** See deviceClock. */
  clock?(): DeviceClock;
} & Partial<CloudModule>;

type DeviceClock = { now: number; left: number | null };

/**
 * Only on iOS: Domfin's own folder in iCloud Drive, where the engine leaves
 * the encrypted backups, and the keys that open them, in the iCloud Keychain.
 */
type CloudModule = {
  /** Tells the engine where the folder is now, and answers whether there's one: not without an iCloud session. */
  refreshCloud(): Promise<boolean>;
  /** Brings the backups in iCloud to this device, which can take a while on a new one, and answers how many there are. */
  findBackups(): Promise<number>;
  /** The keys that open the backups, the newest first: usually one, none before turning them on. */
  readBackupKeys(): Promise<string[]>;
  /** Keeps a key next to the ones there are: none is ever replaced, since it may be the only way into some backup. */
  saveBackupKey(key: string): Promise<void>;
};

/**
 * Domfin's engine inside the app (api/mobile), or null where it isn't built
 * in: the web talks to domfin-api.
 */
export const DomfinEngine = requireOptionalNativeModule<DomfinEngineModule>('DomfinEngine');

/** What iOS adds to it for backups; null on Android and the web. */
export const DomfinCloud: CloudModule | null =
  DomfinEngine?.refreshCloud && DomfinEngine.findBackups && DomfinEngine.readBackupKeys && DomfinEngine.saveBackupKey
    ? (DomfinEngine as DomfinEngineModule & CloudModule)
    : null;

/**
 * Milliseconds on a clock that nobody can set and that goes on while the
 * phone sleeps, and when the app last left the screen by it: setting the
 * phone's own clock back doesn't fool the lock. That one, in a build made
 * before this.
 */
export const deviceClock = (): DeviceClock => DomfinEngine?.clock?.() ?? { now: Date.now(), left: null };

/**
 * Around the system's prompt for Face ID. iOS covers Domfin whenever it's out
 * of front (ios/PrivacyCover.swift), and that prompt takes it out: without
 * this, the screen behind would blink.
 */
export const setPrompting = (prompting: boolean) => DomfinEngine?.setPrompting?.(prompting);
