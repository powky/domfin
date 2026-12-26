import { Link } from 'expo-router';
import { FileUp, Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Button, Card, Text } from '@/components/ui';
// Not the feature's index: its screens use this notice.
import { hasStatements, useLiveAccounts } from '@/features/accounts/api/liveAccounts';

/**
 * Stands in for a screen's cards while it has nothing to show: while
 * domfin-api answers, when it doesn't, or when no imported statement covers
 * the period. With no data at all, it also leads to the other ways to start.
 * Where `movements` are what's missing, whoever keeps their accounts by hand
 * is asked to write one down instead.
 */
export function DataNotice({
  status,
  movements = false,
}: {
  status: 'loading' | 'ready' | 'offline';
  movements?: boolean;
}) {
  const { t } = useTranslation();
  const { accounts } = useLiveAccounts();
  if (status !== 'ready') {
    return (
      <Card>
        <Text tone="secondary">{status === 'loading' ? t('common.data.loading') : t('common.data.offline')}</Text>
      </Card>
    );
  }
  if (movements && accounts.length > 0 && !accounts.some(hasStatements)) {
    return (
      <Card>
        <Text tone="secondary">{t('common.data.emptyByHand')}</Text>
        <View style={styles.action}>
          <Link href="/transactions?add=1" asChild>
            <Button variant="primary" icon={Plus} label={t('transactions.add.button')} />
          </Link>
          <Link href="/imports" asChild>
            <Button icon={FileUp} label={t('nav.imports')} />
          </Link>
        </View>
      </Card>
    );
  }
  return (
    <Card>
      <Text tone="secondary">{t('common.data.empty')}</Text>
      <View style={styles.action}>
        <Link href="/imports" asChild>
          <Button variant="primary" icon={FileUp} label={t('nav.imports')} />
        </Link>
        {accounts.length === 0 ? (
          <Link href="/start" asChild>
            <Button label={t('common.data.moreWays')} />
          </Link>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  action: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space[2],
  },
}));
