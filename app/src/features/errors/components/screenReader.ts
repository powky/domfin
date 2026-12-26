import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Platform, type View } from 'react-native';

/**
 * For the title of a page that takes another's place: a screen reader goes to
 * it and reads it, since what it was on is gone. Spread `props` on the view
 * around the title.
 */
export function useReadFirst() {
  const ref = useRef<View>(null);
  useEffect(() => {
    const title = ref.current;
    if (!title) return;
    if (Platform.OS === 'web') (title as unknown as HTMLElement).focus();
    else AccessibilityInfo.sendAccessibilityEvent(title, 'focus');
  }, []);
  return {
    ref,
    accessibilityRole: 'header' as const,
    // What makes it focusable, by code and not with the Tab key.
    ...(Platform.OS === 'web' ? { tabIndex: -1 as const } : { accessible: true }),
  };
}

/**
 * Reads out what shows up in a page that's already there, like how the last
 * try went. On the web, `accessibilityRole="alert"` does it.
 */
export function useReadOut(text: string | undefined) {
  const opening = useRef(true);
  useEffect(() => {
    // What the page opens with comes after its title.
    if (text && !opening.current && Platform.OS !== 'web') AccessibilityInfo.announceForAccessibility(text);
    opening.current = false;
  }, [text]);
}
