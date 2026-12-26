import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Linking, Platform } from 'react-native';

import { importStatements } from './importQueue';
import { takeShared } from './shared';

/**
 * Imports the PDFs another app shares with Domfin (Mail, Files, WhatsApp,
 * Drive), and opens Importar estados to show how they go. expo-sharing
 * hands them over: its share extension on iOS, its intents on Android. The
 * app looks for them when it opens, when it comes back to the front and when
 * the share sheet opens it at domfin://expo-sharing (see app/+native-intent.ts).
 */
export function useSharedStatements() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let looking = false;
    let again = false;
    const look = async () => {
      if (looking) {
        again = true;
        return;
      }
      looking = true;
      try {
        do {
          again = false;
          const files = await takeShared();
          if (files.length > 0) {
            importStatements(files, 'share');
            router.navigate('/imports');
          }
        } while (again);
      } finally {
        looking = false;
      }
    };
    void look();
    const state = AppState.addEventListener('change', (status) => {
      if (status === 'active') void look();
    });
    const link = Linking.addEventListener('url', () => void look());
    return () => {
      state.remove();
      link.remove();
    };
  }, []);
}
