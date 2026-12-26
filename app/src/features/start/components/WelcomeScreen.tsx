import { useRouter } from 'expo-router';
import { ChartPie, FileText, ShieldCheck, type LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { LogoMark } from '@/components/brand/Logo';
import { EntranceScope, Reveal } from '@/components/motion';
import { Button, Text } from '@/components/ui';
import { usePhoneLayout } from '@/theme';

import { lookForBackups } from '../api/cloudBackups';
import { useTryDemo } from '../api/tryDemo';
import { markWelcomed } from '../api/welcome';
import { FlowArt } from './FlowArt';

const POINTS: { id: 'statements' | 'flow' | 'privacy'; icon: LucideIcon }[] = [
  { id: 'statements', icon: FileText },
  { id: 'flow', icon: ChartPie },
  { id: 'privacy', icon: ShieldCheck },
];

/**
 * The first thing whoever just got Domfin sees, once: what it does, where
 * their data stays and how to go on. On a phone the buttons stay in reach
 * under what scrolls.
 */
export function WelcomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const phone = usePhoneLayout();
  const demo = useTryDemo();
  useEffect(lookForBackups, []);

  const actions = (
    <View style={styles.actions}>
      <Button
        variant="primary"
        size="large"
        label={t('start.welcome.start')}
        onPress={() => {
          markWelcomed();
          router.replace('/start');
        }}
      />
      <Button
        size="large"
        label={t('start.demo.action')}
        onPress={() => {
          markWelcomed();
          demo.start();
        }}
        disabled={demo.state === 'busy'}
      />
      {demo.state === 'failed' ? (
        <Text tone="accent" align="center">
          {t('start.demo.failed')}
        </Text>
      ) : null}
    </View>
  );

  return (
    <View style={styles.page}>
      <EntranceScope>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          <View style={styles.column}>
            <Reveal style={styles.heading}>
              <LogoMark size={LOGO} />
              <Text variant="display" accessibilityRole="header">
                {t('start.welcome.title')}
              </Text>
              <Text tone="secondary" style={styles.lead}>
                {t('start.welcome.lead')}
              </Text>
            </Reveal>
            <Reveal>
              <FlowArt />
            </Reveal>
            <View style={styles.points}>
              {POINTS.map(({ id, icon }) => (
                <Point
                  key={id}
                  icon={icon}
                  title={t(`start.welcome.points.${id}.title`)}
                  body={t(`start.welcome.points.${id}.body`)}
                />
              ))}
            </View>
            {phone ? null : <Reveal>{actions}</Reveal>}
          </View>
        </ScrollView>
        {phone ? <Reveal style={styles.footer}>{actions}</Reveal> : null}
      </EntranceScope>
    </View>
  );
}

function Point({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  const { theme } = useUnistyles();
  return (
    <Reveal style={styles.point}>
      <View style={styles.icon}>
        <Icon size={20} strokeWidth={1.75} color={theme.colors.accent.default} />
      </View>
      <View style={styles.pointText}>
        <Text variant="bodyStrong">{title}</Text>
        <Text tone="secondary">{body}</Text>
      </View>
    </Reveal>
  );
}

const LOGO = 48;
/** The widest a line reads well, and the buttons look like buttons. */
const COLUMN = 460;

const styles = StyleSheet.create((theme, rt) => ({
  page: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: theme.space[6],
    paddingHorizontal: theme.space[6],
  },
  column: {
    width: '100%',
    maxWidth: COLUMN,
    alignSelf: 'center',
    gap: theme.space[6],
  },
  heading: {
    gap: theme.space[3],
  },
  lead: {
    fontSize: theme.font.size.lg,
    lineHeight: theme.font.lineHeight.xl,
  },
  points: {
    gap: theme.space[4],
  },
  point: {
    flexDirection: 'row',
    gap: theme.space[3],
  },
  icon: {
    width: theme.space[10],
    height: theme.space[10],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.accent.subtle,
  },
  pointText: {
    flex: 1,
    gap: theme.space[0.5],
  },
  actions: {
    gap: theme.space[2],
  },
  footer: {
    paddingTop: theme.space[3],
    paddingHorizontal: theme.space[6],
    paddingBottom: Math.max(rt.insets.bottom, theme.space[4]),
  },
}));
