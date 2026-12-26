import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { CircleAlert } from 'lucide-react-native';
import { Component, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Platform, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { i18n } from '@/i18n';

import { failedAgain, markRetry } from '../lib/again';
import { catchUncaught, getCaught, goOn, stopAt, subscribe } from '../lib/uncaught';
import { useReadFirst } from './screenReader';
import { useDetails } from './useDetails';

// On the web they close nothing: the browser logs them and the page goes on.
if (Platform.OS !== 'web') catchUncaught();

/**
 * Throws again, as part of the app, the exceptions nobody caught: the root
 * layout has it, so its page takes over. Draws nothing.
 */
export function Uncaught() {
  const caught = useSyncExternalStore(subscribe, getCaught, getCaught);
  if (caught) throw caught;
  return null;
}

/**
 * What the root layout shows when it fails, or anything in it that no route
 * caught: the whole app. What broke may be any part of it, so this page only
 * uses React Native's own views, the theme and the texts, not the design
 * system. The letters are the system's, since Inter may not have loaded.
 */
export function AppErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  // While it's up, the exceptions that come after don't close the app either.
  useSyncExternalStore(subscribe, getCaught, getCaught);
  // A module that fails as it loads is caught on its own, before what's missing from it fails here.
  const [cause] = useState(() => getCaught() ?? error);
  const [again] = useState(failedAgain);
  const readFirst = useReadFirst();
  const details = useDetails({ error: cause });
  useEffect(() => {
    // The app may have failed before it got to hide it.
    SplashScreen.hide();
  }, []);

  const tryAgain = () => {
    markRetry();
    goOn();
    void retry();
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <View style={styles.message}>
        <Optional>
          <Icon />
        </Optional>
        <View style={styles.text}>
          <View {...readFirst} style={styles.titleBox}>
            <Text style={styles.title}>{i18n.t('errors.app.title')}</Text>
          </View>
          <Text style={styles.body}>{i18n.t('errors.app.body')}</Text>
          {again ? (
            <Text style={styles.note} accessibilityRole="alert">
              {i18n.t('errors.again')}
            </Text>
          ) : null}
        </View>
        <View style={styles.actions}>
          <Action primary label={i18n.t('errors.retry')} onPress={tryAgain} />
        </View>
        <View style={styles.details}>
          <View style={styles.actions}>
            <Action label={i18n.t('errors.details.title')} onPress={details.toggle} expanded={details.open} />
          </View>
          {details.open ? (
            <>
              <Text style={styles.about}>{i18n.t('errors.details.about')}</Text>
              <View style={styles.box}>
                <Text selectable style={styles.about}>
                  {details.text}
                </Text>
              </View>
              <View style={styles.actions}>
                {details.share ? <Action label={i18n.t('errors.details.share')} onPress={details.share} /> : null}
                {details.copy ? (
                  <Action
                    label={details.copied ? i18n.t('errors.details.copied') : i18n.t('errors.details.copy')}
                    onPress={details.copy}
                  />
                ) : null}
                <Action label={i18n.t('errors.details.report')} onPress={details.report} />
              </View>
            </>
          ) : null}
        </View>
      </View>
    </ScrollView>
  );
}

type ActionProps = { label: string; onPress: () => void; primary?: boolean; expanded?: boolean };

/** A button like the design system's, on its own. */
function Action({ label, onPress, primary = false, expanded }: ActionProps) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      aria-expanded={expanded}
      onPress={onPress}
      style={[styles.action, primary && styles.primary]}
    >
      <Text style={[styles.actionLabel, primary && styles.primaryLabel]}>{label}</Text>
    </TouchableOpacity>
  );
}

function Icon() {
  const { theme } = useUnistyles();
  return (
    <View style={styles.icon}>
      <CircleAlert size={24} strokeWidth={1.75} color={theme.colors.text.secondary} />
    </View>
  );
}

/** Its children, or nothing if they fail too: the page can do without its icon. */
class Optional extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

// Lets you see this page from the dev console: `__failApp()`.
if (__DEV__) {
  (globalThis as { __failApp?: () => void }).__failApp = () => stopAt(new Error('preview'));
}

const styles = StyleSheet.create((theme, rt) => ({
  page: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: rt.insets.top + theme.space[8],
    paddingBottom: rt.insets.bottom + theme.space[8],
    paddingHorizontal: { xs: theme.space[4], md: theme.space[6] },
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
  titleBox: {
    _web: {
      outlineStyle: 'none',
    },
  },
  title: {
    fontSize: theme.font.size['3xl'],
    lineHeight: theme.font.lineHeight['3xl'],
    fontWeight: 'bold',
    letterSpacing: theme.font.letterSpacing.tight,
    color: theme.colors.text.primary,
  },
  body: {
    fontSize: theme.font.size.base,
    lineHeight: theme.font.lineHeight.base,
    color: theme.colors.text.secondary,
  },
  note: {
    fontSize: theme.font.size.base,
    lineHeight: theme.font.lineHeight.base,
    fontWeight: '500',
    color: theme.colors.text.primary,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space[2],
  },
  action: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: theme.space[3],
    borderRadius: theme.radius.md,
    borderWidth: theme.layout.hairline,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  primary: {
    borderColor: theme.colors.accent.default,
    backgroundColor: theme.colors.accent.default,
  },
  actionLabel: {
    fontSize: theme.font.size.base,
    lineHeight: theme.font.lineHeight.base,
    fontWeight: '600',
    color: theme.colors.text.primary,
  },
  primaryLabel: {
    color: theme.colors.accent.onAccent,
  },
  details: {
    gap: theme.space[3],
    paddingTop: theme.space[4],
    borderTopWidth: theme.layout.hairline,
    borderTopColor: theme.colors.border,
  },
  about: {
    fontSize: theme.font.size.sm,
    lineHeight: theme.font.lineHeight.sm,
    color: theme.colors.text.secondary,
  },
  box: {
    padding: theme.space[3],
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceMuted,
  },
}));
