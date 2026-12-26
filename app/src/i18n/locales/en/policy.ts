/** The privacy policy of the iOS and Android app (Settings). PRIVACY.md, in the repository, says the same. */
export const policy = {
  policy: {
    title: 'Privacy policy',
    updated: 'December 26, 2026',
    back: 'Settings',
    sections: {
      short: {
        title: 'In short',
        body: 'Domfin has no servers and no accounts. Your financial data stays on your device, and whoever makes Domfin never receives it. There are no ads, no analytics and no trackers.',
      },
      data: {
        title: 'What Domfin keeps, and where',
        body: 'What you import or write down (accounts, transactions, balances, loans, pay stubs) and your settings are kept on your device, in the app’s own storage, which other apps can’t open. The password of your PDFs goes apart, encrypted, in your keychain. The PDFs are read on the device: Domfin doesn’t keep them, and the temporary copies used to read them are erased when it’s done or by the system.',
      },
      backups: {
        title: 'Backups',
        body: 'If you turn them on, Domfin leaves encrypted copies of your data in your own iCloud Drive. The key that opens them is in your iCloud Keychain and is only yours: neither Apple nor Domfin can read them. Apart from that, the backup your iPhone makes of itself, if you use it, includes the app’s data like any other app’s; Apple protects it under its own policy.',
      },
      lock: {
        title: 'Face ID and Touch ID',
        body: 'Domfin asks your device to recognize you to open, if you turn its lock on, and before it uses the key to your backups. The device only tells it whether it’s you: Domfin never sees nor keeps your face or your fingerprint.',
      },
      network: {
        title: 'When it uses the internet',
        body: 'Only to download the dollar rate that the Central Bank of the Dominican Republic publishes. The request carries nothing about you; like any website, the bank’s server sees the IP address it comes from.',
      },
      bank: {
        title: 'Your bank',
        body: 'Domfin doesn’t connect to your bank, never asks for your online banking password and can’t move money. It isn’t affiliated with any bank or company whose name or logo it shows.',
      },
      diagnostics: {
        title: 'Crash reports',
        body: 'If something fails, Domfin shows you the technical details and doesn’t send them: you share them, if you want. Apart from that, if you chose in your iPhone’s settings to share analytics with developers, Apple can pass on crash reports without your data.',
      },
      control: {
        title: 'How to erase your data',
        body: 'Deleting the app erases your data from the device. Backups stay in your iCloud Drive, in the Domfin folder, until you delete them. Their key and the password of your PDFs stay in your keychain, so a new iPhone doesn’t ask you for them; if you’d rather not leave the password there, forget it in Settings before you delete the app.',
      },
      contact: {
        title: 'Questions',
        body: 'Domfin’s code is public, so anyone can check all this. Write with any question or concern on its GitHub page. If this policy changes, the new one comes with an update, with its date.',
      },
    },
    contact: 'Ask on GitHub',
  },
};
