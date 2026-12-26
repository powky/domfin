/** What the app shows when something fails, instead of closing or staying blank (features/errors). */
export const errors = {
  errors: {
    retry: 'Try again',
    /** On a page that came back right after trying again. */
    again: 'It failed again. Reload the page and, if it keeps happening, report it with the details below.',
    /** One screen failed; the rest of the app is around it. */
    screen: {
      title: 'This screen couldn’t be shown',
      body: 'Something went wrong while showing it, but your data is still saved. Meanwhile, you can use the rest of Domfin.',
    },
    /** The whole app failed. */
    app: {
      title: 'Domfin ran into a problem',
      body: 'Something went wrong and the app couldn’t go on, but your data is still saved. Try again to reopen it.',
    },
    /** The user's data doesn't open, by reason (domfin-api's `/store`). It isn't always safe: these don't say it is. */
    data: {
      newer: {
        title: 'Update Domfin to open your data',
        body: 'A newer version of Domfin saved it, and this one can’t read it. Pull the new version (git pull), as the README explains, and start Domfin again.',
      },
      damaged: {
        title: 'The file with your data is damaged',
        body: 'Domfin can’t read it. Try again and, if it still doesn’t open, start over with an empty file: afterwards you can bring your data back from a backup, if you have one.',
      },
      no_space: {
        title: 'There’s no space to open your data',
        body: 'The device is full, and Domfin needs a little room to work. Delete something you no longer use and try again.',
      },
      failed: {
        title: 'Your data couldn’t be opened',
        body: 'Domfin couldn’t open the file where it’s kept. Try again, or restart domfin-api. If nothing works, you can start over with an empty file.',
      },
      /** Only on a phone: the engine inside the app didn't start. */
      engine: {
        title: 'Domfin couldn’t start',
        body: 'The part of the app that reads your data didn’t answer. Try again and, if nothing changes, close the app and open it again.',
      },
      checking: 'Checking…',
      still: 'Still the same.',
      startOver: {
        action: 'Start over',
        title: 'Start with an empty file?',
        body: 'Domfin sets the file that doesn’t open aside, without deleting it, and starts with an empty one. Then you can restore a backup, if you have one, or import your statements again. If you don’t restore any, backups stay off until you turn them on again.',
        confirm: 'Start with an empty one',
        working: 'Starting over…',
        cancel: 'Cancel',
        failed: 'Couldn’t start over. Try again.',
      },
    },
    notFound: {
      title: 'This page doesn’t exist',
      body: 'The link may have a mistake, or be from another version of Domfin.',
      home: 'Go to the start',
    },
    details: {
      title: 'Details to report it',
      about: 'The version of Domfin, your system and what failed, without your amounts or accounts. Domfin doesn’t send them anywhere: you choose who gets them.',
      share: 'Share',
      copy: 'Copy',
      copied: 'Copied',
      report: 'Report it on GitHub',
    },
  },
};
