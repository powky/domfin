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
