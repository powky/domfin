import { Link, type Href } from 'expo-router';
import { ChevronRight, Circle, CircleCheck, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Button, Card, Text, Touchable } from '@/components/ui';

import { useFirstSteps } from '../api/useFirstSteps';
import { putStepsAway } from '../api/welcome';
import type { Step, StepId } from '../lib/steps';

/** Where each step is done. */
const WHERE: Record<StepId, Href> = {
  movement: '/transactions?add=1',
  backups: '/settings',
  lock: '/settings',
  budget: '/budget',
};

/**
 * What's left to set up, above Cash flow in the first days: keeping the data
 * safe comes first. It goes away on its own once it's all done, or when it's
 * put away.
 */
export function FirstSteps() {
  const { t } = useTranslation();
  const steps = useFirstSteps();
  if (!steps) return null;
  return (
    <Card
      title={t('start.steps.title')}
      actions={<Button icon={X} iconOnly accessibilityLabel={t('start.steps.hide')} onPress={putStepsAway} />}
    >
      <View style={styles.list}>
        {steps.map((step, index) => (
          <StepRow key={step.id} step={step} divided={index > 0} />
        ))}
      </View>
    </Card>
  );
}

function StepRow({ step, divided }: { step: Step; divided: boolean }) {
  const { theme } = useUnistyles();
  const { t } = useTranslation();
  const title = t(`start.steps.${step.id}.title`);
  const body = t(`start.steps.${step.id}.body`);

  if (step.done) {
    return (
      <View
        style={[styles.row, divided && styles.divider]}
        accessible
        accessibilityLabel={t('start.steps.done', { step: title })}
      >
        <CircleCheck size={20} strokeWidth={2} color={theme.colors.positive} />
        <Text tone="secondary" style={styles.text}>
          {title}
        </Text>
      </View>
    );
  }
  return (
    <Link href={WHERE[step.id]} asChild>
      <Touchable
        accessibilityRole="link"
        accessibilityLabel={`${title}. ${body}`}
        surfaceStyle={[styles.row, divided && styles.divider]}
        hoverStyle={styles.pressed}
        pressedStyle={styles.pressed}
      >
        <Circle size={20} strokeWidth={1.75} color={theme.colors.text.tertiary} />
        <View style={styles.text}>
          <Text variant="bodyStrong">{title}</Text>
          <Text variant="caption" tone="secondary">
            {body}
          </Text>
        </View>
        <ChevronRight size={18} color={theme.colors.text.tertiary} />
      </Touchable>
    </Link>
  );
}

const styles = StyleSheet.create((theme) => ({
  list: {
    marginTop: -theme.space[2],
    marginBottom: -theme.space[2],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
    minHeight: 48,
    paddingVertical: theme.space[2.5],
  },
  divider: {
    borderTopWidth: theme.layout.hairline,
    borderTopColor: theme.colors.border,
  },
  text: {
    flex: 1,
    minWidth: 0,
    gap: theme.space[0.5],
  },
  pressed: {
    backgroundColor: theme.colors.surfaceHover,
  },
}));
