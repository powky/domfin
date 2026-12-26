import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useDisplayCurrencyReady } from '@/features/currency';
// By its path, not the feature's index: what shows when the rest fails can't bring all of it along.
import { AppErrorBoundary, Uncaught } from '@/features/errors/components/AppFailed';
import { LockGate, useLockReady } from '@/features/lock';
import { useLanguageReady, useSystemLocaleSync } from '@/i18n';
import { useAmountsPreferenceReady } from '@/lib/privacy';
import { useAppearanceReady, useThemeChrome } from '@/theme';

export { AppErrorBoundary as ErrorBoundary };

// The splash screen (expo-splash-screen in app.json) stays until the app can
// draw its first screen. On the web there is none.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontsFailed] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  const languageReady = useLanguageReady();
  const currencyReady = useDisplayCurrencyReady();
  const amountsReady = useAmountsPreferenceReady();
  const appearanceReady = useAppearanceReady();
  const lockReady = useLockReady();
  const statusBarStyle = useThemeChrome();
  useSystemLocaleSync();
  // Without Inter the app still opens, in the system's font.
  const ready =
    (fontsLoaded || fontsFailed !== null) &&
    languageReady &&
    currencyReady &&
    amountsReady &&
    appearanceReady &&
    lockReady;

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style={statusBarStyle} />
      {/* Outside the lock: what escaped shows its page even while it's locked. */}
      <Uncaught />
      <LockGate>
        <Stack screenOptions={{ headerShown: false }} />
      </LockGate>
    </SafeAreaProvider>
  );
}
