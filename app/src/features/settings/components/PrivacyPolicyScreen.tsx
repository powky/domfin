import { ExternalLink } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';
import { Button, Card, Text } from '@/components/ui';
import { SUPPORT_URL } from '@/features/updates';

const SECTIONS = ['short', 'data', 'backups', 'lock', 'network', 'bank', 'diagnostics', 'control', 'contact'] as const;

/** The app's privacy policy, which the App Store asks to have inside the app too. */
export function PrivacyPolicyScreen() {
  const { t } = useTranslation();
  return (
    <Screen
      header={
        <PageHeader
          back={{ href: '/settings', label: t('policy.back') }}
          title={t('policy.title')}
          subtitle={t('policy.updated')}
        />
      }
    >
      <Card>
        {SECTIONS.map((section) => (
          <View key={section} style={styles.section}>
            <Text variant="bodyStrong">{t(`policy.sections.${section}.title`)}</Text>
            <Text tone="secondary">{t(`policy.sections.${section}.body`)}</Text>
          </View>
        ))}
        <View style={styles.action}>
          <Button icon={ExternalLink} label={t('policy.contact')} onPress={() => Linking.openURL(SUPPORT_URL)} />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create((theme) => ({
  section: {
    gap: theme.space[1],
  },
  action: {
    flexDirection: 'row',
  },
}));
