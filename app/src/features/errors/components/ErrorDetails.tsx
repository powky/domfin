import { ChevronDown, ChevronRight, Copy, ExternalLink, Share } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Button, Text, Touchable } from '@/components/ui';

import type { Failure } from '../lib/report';
import { useDetails } from './useDetails';

/** What to report about a failure, folded away until the user wants it. */
export function ErrorDetails({ failure }: { failure: Failure }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const details = useDetails(failure);
  const Chevron = details.open ? ChevronDown : ChevronRight;
  return (
    <View style={styles.details}>
      <Touchable
        accessibilityRole="button"
        aria-expanded={details.open}
        onPress={details.toggle}
        containerStyle={styles.toggleContainer}
        surfaceStyle={styles.toggle}
        hoverStyle={styles.toggleHovered}
        pressedStyle={styles.toggleHovered}
      >
        <Chevron size={16} strokeWidth={2} color={theme.colors.text.secondary} />
        <Text variant="label" tone="secondary">
          {t('errors.details.title')}
        </Text>
      </Touchable>
      {details.open ? (
        <>
          <Text variant="caption" tone="secondary">
            {t('errors.details.about')}
          </Text>
          <View style={styles.box}>
            <Text selectable variant="caption">
              {details.text}
            </Text>
          </View>
          <View style={styles.actions}>
            {details.share ? <Button icon={Share} label={t('errors.details.share')} onPress={details.share} /> : null}
            {details.copy ? (
              <Button
                icon={Copy}
                label={details.copied ? t('errors.details.copied') : t('errors.details.copy')}
                onPress={details.copy}
              />
            ) : null}
            <Button icon={ExternalLink} label={t('errors.details.report')} onPress={details.report} />
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  details: {
    gap: theme.space[3],
    paddingTop: theme.space[4],
    borderTopWidth: theme.layout.hairline,
    borderTopColor: theme.colors.border,
  },
  toggleContainer: {
    alignSelf: 'flex-start',
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[1.5],
    paddingVertical: theme.space[2],
    paddingRight: theme.space[2],
    borderRadius: theme.radius.sm,
  },
  toggleHovered: {
    backgroundColor: theme.colors.surfaceHover,
  },
  box: {
    padding: theme.space[3],
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceMuted,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space[2],
  },
}));
