import { useState, type ReactNode } from 'react';
import { BackHandler, Modal, Platform, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';
import { StyleSheet } from 'react-native-unistyles';

import { canLock, useLock } from '../api/lock';
import { LockScreen } from './LockScreen';

/**
 * Keeps the app behind its lock. Nothing of it mounts before the first
 * unlock; after that it stays mounted, so whoever comes back finds what they
 * were writing, but out of sight and out of the screen reader's reach.
 */
export function LockGate({ children }: { children: ReactNode }) {
  // Whether there can be a lock doesn't change while the app runs.
  return canLock ? <Gate>{children}</Gate> : children;
}

function Gate({ children }: { children: ReactNode }) {
  const { covered, locked } = useLock();
  const [entered, setEntered] = useState(!covered);
  if (!covered && !entered) setEntered(true);

  return (
    <>
      {entered ? (
        // Never flattened: Android would take everything inside out and in
        // again as it hides, and an open menu would come back over the lock.
        <View
          collapsable={false}
          style={[styles.app, covered && styles.hidden]}
          accessibilityElementsHidden={covered}
          importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}
        >
          {children}
        </View>
      ) : null}
      {covered ? (
        <OverEverything>
          <LockScreen locked={locked} />
        </OverEverything>
      ) : null}
    </>
  );
}

/** Above the app's own menus too: they're modals, which the system draws over the app's views. */
function OverEverything({ children }: { children: ReactNode }) {
  if (Platform.OS === 'ios') return <FullWindowOverlay>{children}</FullWindowOverlay>;
  return (
    <Modal
      visible
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => BackHandler.exitApp()}
    >
      {children}
    </Modal>
  );
}

const styles = StyleSheet.create(() => ({
  app: {
    flex: 1,
  },
  hidden: {
    opacity: 0,
  },
}));
