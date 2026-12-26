import { Link, useRouter } from 'expo-router';
import { FileUp, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';
import { Button, Card, Text } from '@/components/ui';
import { BackupRestore } from '@/features/backup';

import { useCloudBackups } from '../api/cloudBackups';
import { useTryDemo } from '../api/tryDemo';

/**
 * Where Domfin starts with no data: bring it back from a backup (on a new
 * iPhone, the one iCloud has), import statements, write the accounts down, or
 * look around with made-up data first.
 */
export function StartScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const cloud = useCloudBackups();
  const [restoring, setRestoring] = useState(false);
  const demo = useTryDemo();

  const open = () => router.replace('/cash-flow');

  const restore = (
    <Card title={cloud === 'found' ? t('start.restore.foundTitle') : t('start.restore.title')}>
      {restoring ? (
        <BackupRestore status={null} onCancel={() => setRestoring(false)} onRestored={open} />
      ) : (
        <>
          <Text tone="secondary">
            {cloud === 'found'
              ? t('start.restore.foundBody')
              : cloud === 'looking'
                ? t('start.restore.looking')
                : t('start.restore.body')}
          </Text>
          <View style={styles.actions}>
            <Button
              variant={cloud === 'found' ? 'primary' : 'secondary'}
              label={t('start.restore.action')}
              onPress={() => setRestoring(true)}
            />
          </View>
        </>
      )}
    </Card>
  );

  return (
    <Screen header={<PageHeader title={t('start.title')} subtitle={t('start.subtitle')} />}>
      {cloud === 'found' ? restore : null}
      <Card title={t('start.import.title')}>
        <Text tone="secondary">{t('start.import.body')}</Text>
        <View style={styles.actions}>
          <Link href="/imports" asChild>
            <Button variant={cloud === 'found' ? 'secondary' : 'primary'} icon={FileUp} label={t('nav.imports')} />
          </Link>
        </View>
      </Card>
      <Card title={t('start.byHand.title')}>
        <Text tone="secondary">{t('start.byHand.body')}</Text>
        <View style={styles.actions}>
          <Link href="/accounts/new" asChild>
            <Button icon={Plus} label={t('accounts.form.newButton')} />
          </Link>
        </View>
      </Card>
      <Card title={t('start.demo.title')}>
        <Text tone="secondary">{t('start.demo.body')}</Text>
        <View style={styles.actions}>
          <Button label={t('start.demo.action')} onPress={demo.start} disabled={demo.state === 'busy'} />
        </View>
        {demo.state === 'failed' ? <Text tone="accent">{t('start.demo.failed')}</Text> : null}
      </Card>
      {cloud === 'found' ? null : restore}
    </Screen>
  );
}

const styles = StyleSheet.create((theme) => ({
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space[2],
  },
}));
