import type { Overrides } from '../types';
import type { Dictionary } from './index';

/**
 * What the iOS and Android app says differently. Domfin runs inside it
 * (modules/domfin-engine): there's no domfin-api to start, and the data
 * stays on the device. When its engine stops answering, closing and opening
 * the app starts it again.
 */
export const phone = {
  common: {
    data: {
      offline: "Couldn't load your data. Close the app and open it again.",
    },
  },
  currency: {
    rate: {
      status: {
        offline: "Domfin couldn't read the rate, so this is the last one known.",
      },
    },
  },
  transactions: {
    add: {
      failed: "Couldn't add it. Try again.",
    },
    rule: {
      failed: "Couldn't create the rule. Try again.",
    },
    selection: {
      categorizeFailed: "Couldn't save the category. Try again.",
      saveFailed: "Couldn't save the change. Try again.",
    },
  },
  accounts: {
    live: {
      offline: "Couldn't load your data. Close the app and open it again.",
    },
    form: {
      messages: {
        failed: 'Couldn’t save it. Try again.',
      },
    },
  },
  loans: {
    plan: {
      failed: "Couldn't save it. Try again.",
    },
  },
  imports: {
    password: {
      messages: {
        failed: 'Couldn’t save it. Try again.',
      },
      privacy: 'It’s kept in your device’s keychain, encrypted and apart from your data. Domfin never shows it nor sends it.',
    },
    subtitle: 'Bank PDFs, checked and saved on this device',
    errors: {
      offline: 'Something went wrong. Close the app and open it again.',
      unavailable: "Domfin couldn't open your data. Close the app and open it again.",
    },
  },
  classification: {
    offline: "Couldn't load your data. Close the app and open it again.",
    saveFailed: "Couldn't save. Try again.",
  },
  salary: {
    failed: "Couldn't save. Try again.",
  },
  assets: {
    form: {
      failed: "Couldn't save. Try again.",
    },
    link: {
      failed: "Couldn't link them. Try again.",
    },
  },
  start: {
    welcome: {
      points: {
        privacy: {
          title: 'Your data stays on your device',
        },
      },
    },
    steps: {
      backups: {
        body: 'An encrypted copy in your iCloud, in case you lose your phone.',
      },
    },
  },
  updates: {
    /** The engine's version: built into the app, from the same code as domfin-api. */
    api: 'Engine',
  },
  backup: {
    where: {
      otherHint: 'The full path of a folder on this device.',
      none: 'Domfin didn’t find your iCloud Drive.',
    },
    status: {
      unavailable:
        "Domfin can't find your iCloud Drive. In Settings → your name → iCloud, check that you're signed in and that Domfin can use iCloud Drive.",
      automatic: 'Back up automatically: when you leave Domfin with something new, and every day',
      count_one: '{{count}} backup in iCloud',
      count_other: '{{count}} backups in iCloud',
    },
    actions: {
      disableConfirm: 'Turn off backups? The ones you made stay in iCloud Drive.',
    },
    messages: {
      disabled: 'Backups are off. The ones you made stay in iCloud Drive.',
      restored: 'You restored the backup from {{date}}. Domfin kept a copy of your data from before on this device.',
    },
    restore: {
      empty: 'There are no Domfin backups there.',
      noKey: 'Open it with your recovery key: its password only works next to the domfin-clave.age file.',
      warning: 'Restoring replaces all your data with the backup’s. First, Domfin keeps a copy of your current data on this device.',
    },
    errors: {
      store_unavailable: "Domfin couldn't open your data. Close the app and open it again.",
      backup_failed: 'Something went wrong. Try again.',
      offline: 'Something went wrong. Close the app and open it again.',
      folder_missing:
        "Domfin can't find your iCloud Drive. In Settings → your name → iCloud, check that you're signed in and that Domfin can use iCloud Drive.",
      bad_file: 'That’s not a Domfin backup: pick a domfin-….age file.',
      newer_version: 'That backup comes from a newer Domfin. Update the app first.',
    },
  },
  errors: {
    again: 'It failed again. Close the app and open it again; if it keeps happening, report it with the details below.',
    data: {
      newer: {
        body: 'A newer version of the app saved it, and this one can’t read it. Update Domfin in your app store and open it again.',
      },
      failed: {
        body: 'Domfin couldn’t open the file where it’s kept. Try again, or close the app and open it again. If nothing works, you can start over with an empty file.',
      },
    },
  },
} satisfies Overrides<Dictionary>;
