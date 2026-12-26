/** The app's lock, only on phones: the screen that asks for Face ID, and its card in Settings. */
export const lock = {
  lock: {
    title: 'Domfin is locked',
    unlock: 'Unlock',
    unlockWith: 'Unlock with {{method}}',
    /** Shown by the system, next to its prompt. */
    reason: 'Unlock Domfin to see your finances.',
    /** Before showing or using the key to the backups. */
    confirm: 'Confirm it’s you to use the key to your backups.',
    cancel: 'Cancel',
    failed: 'Couldn’t check that it’s you. Try again.',
    /** What the device asks for: "Ask for Face ID to open Domfin". */
    methods: {
      faceId: 'Face ID',
      touchId: 'Touch ID',
      passcode: 'your passcode',
      device: 'your phone’s unlock',
    },
    card: {
      title: 'Lock',
      description: 'So nobody else sees your finances, even with your phone unlocked in their hands.',
      ask: 'Ask for {{method}} to open Domfin',
      when: 'Ask',
      always: 'Every time I leave Domfin',
      after_one: 'After {{count}} minute away',
      after_other: 'After {{count}} minutes away',
      noPasscode: 'To use it, first give your device a passcode, in its settings.',
      failed: 'Couldn’t check that it’s you, so nothing changed. Try again.',
      fallback: 'If it doesn’t recognize you, your device’s passcode works too.',
      cover: 'When you switch apps, Domfin always covers your amounts, locked or not.',
      confirmOn: 'Confirm it’s you to turn the lock on.',
      confirmOff: 'Confirm it’s you to turn the lock off.',
    },
  },
} as const;
