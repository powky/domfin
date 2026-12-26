import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import { sharedStatements, type StatementFile } from '../lib/queue';

/**
 * The PDFs another app shares with Domfin. expo-sharing keeps a copy of each
 * until it's told to forget them, which also deletes the copies: that waits
 * until they're imported, or an import that needs the password would have
 * nothing to try again with.
 */

/**
 * The last share that was taken and left without importing, to not bring it
 * back the next time the app opens. Only iOS keeps shares until then, each
 * with paths of its own; on Android, sharing a file again looks the same.
 */
const LEFT_KEY = 'domfin.sharedLeft';
const keepsShares = Platform.OS === 'ios';

/** The share being imported, by what it brought. */
let taken: string | null = null;
/** One is on its way in: its copies aren't to be deleted with the last one's. */
let taking = false;

const signatureOf = (payloads: readonly { value: string }[]) => payloads.map((payload) => payload.value).join('\n');

// A build made before sharing was added lacks the module, and has nothing to take.
const available = () => requireOptionalNativeModule('ExpoSharing') !== null;

/** What's been shared since the last time it was asked for: each share comes once. */
export async function takeShared(): Promise<StatementFile[]> {
  if (!available() || taking) return [];
  taking = true;
  try {
    const sharing = await import('expo-sharing');
    const signature = signatureOf(sharing.getSharedPayloads());
    if (signature === '' || signature === taken) return [];
    if (keepsShares && taken === null && signature === (await AsyncStorage.getItem(LEFT_KEY))) {
      await forgetShared();
      return [];
    }
    taken = signature;
    const files = sharedStatements(await sharing.getResolvedSharedPayloadsAsync());
    if (files.length === 0) await forgetShared();
    return files;
  } catch {
    // What couldn't be read: a build without the share extension's app group, a file already gone.
    return [];
  } finally {
    taking = false;
  }
}

/**
 * Once the queue stops: deletes the copies, unless some file is still to be
 * tried again. One that only waits for its password doesn't come back the
 * next time the app opens; one that Domfin couldn't take in does.
 */
export async function settleShared(remaining: 'nothing' | 'password' | 'failed') {
  if (taken === null || taking) return;
  try {
    const { getSharedPayloads } = await import('expo-sharing');
    // One that came in the meantime isn't imported yet.
    if (signatureOf(getSharedPayloads()) !== taken) return;
    if (remaining === 'nothing') await forgetShared();
    else if (remaining === 'password' && keepsShares) await AsyncStorage.setItem(LEFT_KEY, taken);
  } catch {
    // They stay until the next share.
  }
}

async function forgetShared() {
  const { clearSharedPayloads } = await import('expo-sharing');
  clearSharedPayloads();
  taken = null;
  await AsyncStorage.removeItem(LEFT_KEY);
}
