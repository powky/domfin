import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Text } from '@/components/ui';

import { useReadFirst, useReadOut } from './screenReader';

export type FailurePageProps = {
  icon: LucideIcon;
  title: string;
  body: string;
  /** How the last try from this page went. */
  note?: string;
  /** What to do about it, the main one first. */
  actions: ReactNode;
  /** Takes the whole screen, with no tab bar or sidebar around. */
  full?: boolean;
  /** Below the actions: what to report. */
  children?: ReactNode;
};

/**
 * Stands in for a page that can't be shown: what happened, in a sentence or
 * two, and what to do. With no entrance: it isn't somewhere the user went.
 */
export function FailurePage({ icon: Icon, title, body, note, actions, full = false, children }: FailurePageProps) {
  const { theme } = useUnistyles();
  const readFirst = useReadFirst();
  useReadOut(note);
  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, full && styles.insets]}>
      <View style={styles.message}>
        <View style={styles.icon}>
          <Icon size={24} strokeWidth={1.75} color={theme.colors.text.secondary} />
        </View>
        <View style={styles.text}>
          <View {...readFirst} style={styles.title}>
            <Text variant="display">{title}</Text>
          </View>
          <Text tone="secondary">{body}</Text>
          {note ? (
            <Text variant="bodyMedium" accessibilityRole="alert">
              {note}
            </Text>
          ) : null}
        </View>
        <View style={styles.actions}>{actions}</View>
        {children}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  page: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  // In the middle of the page, and scrolls once the details don't fit.
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.space[8],
    paddingHorizontal: { xs: theme.space[4], md: theme.space[6] },
  },
  insets: {
    paddingTop: rt.insets.top + theme.space[8],
    paddingBottom: rt.insets.bottom + theme.space[8],
  },
  message: {
    width: '100%',
    maxWidth: theme.layout.messageMaxWidth,
    gap: theme.space[5],
  },
  icon: {
    width: theme.space[12],
    height: theme.space[12],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceMuted,
  },
  text: {
    gap: theme.space[2],
  },
  title: {
    _web: {
      outlineStyle: 'none',
    },
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space[2],
  },
}));
