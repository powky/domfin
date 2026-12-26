/** Where Domfin starts with no data, and the made-up data to try it. */
export const start = {
  start: {
    /** Shown once, before anything else. */
    welcome: {
      title: 'Welcome to Domfin',
      lead: 'See where your money goes, with all your accounts in one place.',
      points: {
        statements: {
          title: 'It builds itself from your statements',
          body: 'Domfin reads the PDFs from Banco Popular and Qik, and files every transaction. From any other bank, you add the account by hand.',
        },
        flow: {
          title: 'All of it clear, in pesos and dollars',
          body: 'Cash flow, spending, budget and loans, at the Central Bank’s rate.',
        },
        privacy: {
          title: 'Your data stays on your computer',
          body: 'No account to create, no ads and no connection to your bank.',
        },
      },
      start: 'Get started',
    },
    title: 'Start with Domfin',
    subtitle: 'Pick how to bring your data in. You can combine several ways later.',
    import: {
      title: 'Import your statements',
      body: 'The PDFs from Banco Popular and Qik. Domfin reads them, files every transaction and works out your balances.',
    },
    byHand: {
      title: 'Add your accounts by hand',
      body: 'From any bank: write down what each one holds today and add your spending as you go.',
    },
    demo: {
      title: 'Look around first',
      body: 'Fill Domfin with made-up data to see how it works. It’s kept apart: leaving erases it, and yours starts clean.',
      action: 'See it with sample data',
      failed: 'Couldn’t load the sample data. Try again.',
    },
    restore: {
      title: 'Did you already use Domfin?',
      body: 'Bring your data back from a backup.',
      looking: 'Looking for your backups in iCloud…',
      foundTitle: 'You have backups in iCloud',
      foundBody: 'Bring your data back from the latest one and go on where you left off.',
      action: 'Restore a backup',
    },
    /** Above Cash flow, until they're done or put away. */
    steps: {
      title: 'First steps',
      hide: 'Hide the first steps',
      done: '{{step}}: done',
      movement: {
        title: 'Add your first expense',
        body: 'From the account or card you paid with.',
      },
      backups: {
        title: 'Turn on backups',
        body: 'An encrypted copy, in case something happens to your computer.',
      },
      lock: {
        title: 'Put a lock on Domfin',
        body: 'So only you can open it.',
      },
      budget: {
        title: 'Pick your fixed costs',
        body: 'Domfin looks for the payments that repeat in your statements: say which ones count.',
      },
    },
  },
  demo: {
    title: 'You’re looking at sample data',
    body: 'None of it is real, and what you change is erased when you leave.',
    leave: 'Use my data',
  },
};
