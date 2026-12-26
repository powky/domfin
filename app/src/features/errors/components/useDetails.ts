import { useState } from 'react';
import { Linking, Platform, Share } from 'react-native';

// Not the features' indexes, which bring their screens.
import { runErrand } from '@/features/lock/api/lock';
import { SUPPORT_URL } from '@/features/updates/lib/links';
import { appVersion } from '@/features/updates/lib/version';

import { reportOf, type Failure } from '../lib/report';

/** "iOS 26.1", "Android 16 (API 36)", or the browser as it introduces itself. */
function systemName() {
  if (Platform.OS === 'ios') return `${Platform.constants.systemName} ${Platform.Version}`;
  if (Platform.OS === 'android') return `Android ${Platform.constants.Release} (API ${Platform.Version})`;
  return globalThis.navigator?.userAgent ?? Platform.OS;
}

/** The browser's clipboard, on the web; none on a page that isn't secure, where the text can still be selected. */
const clipboard = Platform.OS === 'web' ? globalThis.navigator?.clipboard : undefined;

/**
 * The details of a failure, for its page to show. They go nowhere on their
 * own: the user shares them from a phone, or copies them on the web.
 */
export function useDetails(failure: Failure) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = reportOf(failure, { version: appVersion, system: systemName() });

  const share = () => {
    runErrand(() => Share.share({ message: text })).catch(() => undefined);
  };
  const copy = () => {
    clipboard?.writeText(text).then(
      () => setCopied(true),
      () => setCopied(false),
    );
  };
  return {
    text,
    open,
    toggle: () => setOpen(!open),
    /** How they leave the page: each platform has its own way, and an insecure web page none. */
    share: Platform.OS === 'web' ? undefined : share,
    copy: clipboard ? copy : undefined,
    copied,
    /** Opens the place to report it. The details stay out of its address: whoever reports it adds them. */
    report: () => {
      Linking.openURL(SUPPORT_URL).catch(() => undefined);
    },
  };
}
