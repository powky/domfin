import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { BackLink } from '@/components/BackLink';
import { PageHeader } from '@/components/PageHeader';
import { Screen } from '@/components/Screen';
import { Button, Card, SegmentedControl, Select, Text, TextField } from '@/components/ui';
import { Field } from '@/features/ledger';
import { parseCents, toInput } from '@/lib/amount';
import { currencySymbols, type Currency } from '@/lib/currency';
import { today } from '@/lib/dates';

import { useLiveAccounts, type LiveAccount } from '../api/liveAccounts';
import {
  addAccount,
  alreadyExists,
  deleteAccount,
  updateAccount,
  type ManualAccountKind,
} from '../api/manualAccounts';
import { bankOptions } from '../lib/institutions';

const KINDS = ['savings', 'checking', 'credit_card'] as const satisfies readonly ManualAccountKind[];

/** The bank choice that opens a field to write any other: never a bank's own value. */
const OTHER_BANK = 'other';

type Message = 'invalid' | 'exists' | 'failed';

/** An amount typed in a field that may stay empty: its cents, 0 when empty and allowed, NaN when it isn't one. */
const centsOf = (text: string, empty: number) => (text.trim() === '' ? empty : parseCents(text));

/**
 * Adds an account by hand (a bank Domfin reads no statements from, or one
 * whose statement hasn't come), or changes one's name, balance and limit by
 * its id.
 */
export function AccountFormScreen({ id }: { id?: string }) {
  const { t } = useTranslation();
  const { accounts, status } = useLiveAccounts();
  if (!id) return <AddAccount />;
  const account = accounts.find((item) => item.id === id && item.manual);
  if (account) return <EditAccount account={account} />;
  return (
    <Screen header={<BackLink href="/accounts" label={t('accounts.detail.back')} />}>
      <Card>
        <Text tone="secondary">{status === 'loading' ? t('accounts.live.loading') : t('accounts.detail.notFoundBody')}</Text>
      </Card>
    </Screen>
  );
}

function AddAccount() {
  const { t } = useTranslation();
  const router = useRouter();
  const [kind, setKind] = useState<ManualAccountKind>('savings');
  const [bank, setBank] = useState('');
  const [otherBank, setOtherBank] = useState('');
  const [name, setName] = useState('');
  const [last4, setLast4] = useState('');
  const [currency, setCurrency] = useState<Currency>('DOP');
  const [balance, setBalance] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [message, setMessage] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);
  const card = kind === 'credit_card';

  const change = (next: () => void) => {
    next();
    setMessage(null);
  };
  const save = () => {
    const institution = bank === OTHER_BANK ? otherBank.trim() : bank;
    const amount = centsOf(balance, NaN);
    const limit = card ? centsOf(creditLimit, 0) : 0;
    if (institution === '' || Number.isNaN(amount) || Number.isNaN(limit) || !/^(\d{4})?$/.test(last4)) {
      setMessage('invalid');
      return;
    }
    setBusy(true);
    addAccount({
      institution,
      kind,
      name: name.trim() || t(`accounts.form.kinds.${kind}`),
      last4,
      currency,
      balance: amount,
      date: today(),
      creditLimit: limit,
    })
      .then((added) => router.replace(pageOf(added)))
      .catch((error: unknown) => {
        setMessage(alreadyExists(error) ? 'exists' : 'failed');
        setBusy(false);
      });
  };

  return (
    <Screen
      header={
        <PageHeader
          back={{ href: '/accounts', label: t('accounts.detail.back') }}
          title={t('accounts.form.newTitle')}
          subtitle={t('accounts.form.newSubtitle')}
        />
      }
    >
      <Card>
        <Field label={t('accounts.form.kind')}>
          <SegmentedControl
            options={KINDS.map((value) => ({ value, label: t(`accounts.form.shortKinds.${value}`) }))}
            value={kind}
            onChange={(next) => change(() => setKind(next))}
            accessibilityLabel={t('accounts.form.kind')}
          />
        </Field>
        <Field label={t('accounts.form.bank')}>
          <View style={styles.row}>
            <Select
              options={[...bankOptions, { value: OTHER_BANK, label: t('accounts.form.otherBank') }]}
              value={bank}
              onChange={(next) => change(() => setBank(next))}
              placeholder={t('accounts.form.chooseBank')}
              accessibilityLabel={t('accounts.form.bank')}
            />
          </View>
          {bank === OTHER_BANK ? (
            <TextField
              value={otherBank}
              onChangeText={(next) => change(() => setOtherBank(next))}
              placeholder={t('accounts.form.otherBankPlaceholder')}
              accessibilityLabel={t('accounts.form.otherBankPlaceholder')}
              autoCapitalize="words"
              maxLength={MAX_NAME}
            />
          ) : null}
        </Field>
        <Field label={t('accounts.form.name')}>
          <TextField
            value={name}
            onChangeText={(next) => change(() => setName(next))}
            placeholder={t(`accounts.form.kinds.${kind}`)}
            accessibilityLabel={t('accounts.form.name')}
            autoCapitalize="sentences"
            maxLength={MAX_NAME}
          />
        </Field>
        <Field label={t('accounts.form.last4')} hint={t('accounts.form.last4Hint')}>
          <TextField
            value={last4}
            onChangeText={(next) => change(() => setLast4(next.replace(/\D/g, '')))}
            keyboardType="number-pad"
            maxLength={4}
            accessibilityLabel={t('accounts.form.last4')}
          />
        </Field>
        <Field label={t('accounts.form.currency')} hint={card ? t('accounts.form.cardCurrencyHint') : undefined}>
          <SegmentedControl
            options={(['DOP', 'USD'] as const).map((value) => ({ value, label: currencySymbols[value] }))}
            value={currency}
            onChange={(next) => change(() => setCurrency(next))}
            accessibilityLabel={t('accounts.form.currency')}
          />
        </Field>
        <BalanceFields
          card={card}
          balance={balance}
          creditLimit={creditLimit}
          onBalance={(next) => change(() => setBalance(next))}
          onCreditLimit={(next) => change(() => setCreditLimit(next))}
        />
        <View style={styles.actions}>
          <Button variant="primary" label={t('accounts.form.add')} onPress={save} disabled={busy} />
        </View>
        {message ? <Text tone="accent">{t(`accounts.form.messages.${message}`)}</Text> : null}
      </Card>
    </Screen>
  );
}

function EditAccount({ account }: { account: LiveAccount }) {
  const { t } = useTranslation();
  const router = useRouter();
  const card = account.kind === 'credit_card';
  const [name, setName] = useState(account.name);
  const [balance, setBalance] = useState(() => toInput(account.balance));
  const [creditLimit, setCreditLimit] = useState(() => (account.creditLimit ? toInput(account.creditLimit) : ''));
  const [message, setMessage] = useState<Message | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const change = (next: () => void) => {
    next();
    setMessage(null);
  };
  const save = () => {
    const amount = centsOf(balance, NaN);
    const limit = card ? centsOf(creditLimit, 0) : 0;
    if (name.trim() === '' || Number.isNaN(amount) || Number.isNaN(limit)) {
      setMessage('invalid');
      return;
    }
    updateAccount(account.id, {
      name: name.trim(),
      creditLimit: limit,
      // Only a balance that changed starts over from today.
      ...(amount === account.balance ? {} : { balance: amount, date: today() }),
    })
      .then(() => router.replace(pageOf(account.id)))
      .catch(() => setMessage('failed'));
  };
  const remove = () => {
    deleteAccount(account.id)
      .then(() => router.replace('/accounts'))
      .catch(() => setMessage('failed'));
  };

  return (
    <Screen
      header={
        <PageHeader
          back={{ href: pageOf(account.id), label: t('accounts.form.back') }}
          title={t('accounts.form.editTitle', { name: account.name })}
        />
      }
    >
      <Card>
        <Field label={t('accounts.form.name')}>
          <TextField
            value={name}
            onChangeText={(next) => change(() => setName(next))}
            accessibilityLabel={t('accounts.form.name')}
            autoCapitalize="sentences"
            maxLength={MAX_NAME}
          />
        </Field>
        <BalanceFields
          card={card}
          balance={balance}
          creditLimit={creditLimit}
          onBalance={(next) => change(() => setBalance(next))}
          onCreditLimit={(next) => change(() => setCreditLimit(next))}
        />
        <View style={styles.actions}>
          <Button variant="primary" label={t('accounts.form.save')} onPress={save} />
          {confirmDelete ? (
            <Button label={t('accounts.form.deleteYes')} onPress={remove} />
          ) : (
            <Button label={t('accounts.form.delete')} onPress={() => setConfirmDelete(true)} />
          )}
        </View>
        {confirmDelete ? <Text tone="secondary">{t('accounts.form.deleteConfirm')}</Text> : null}
        {message ? <Text tone="accent">{t(`accounts.form.messages.${message}`)}</Text> : null}
      </Card>
    </Screen>
  );
}

/** What the account holds today (what's owed, on a card) and a card's limit. */
function BalanceFields({
  card,
  balance,
  creditLimit,
  onBalance,
  onCreditLimit,
}: {
  card: boolean;
  balance: string;
  creditLimit: string;
  onBalance: (text: string) => void;
  onCreditLimit: (text: string) => void;
}) {
  const { t } = useTranslation();
  const balanceLabel = card ? t('accounts.form.owed') : t('accounts.form.balance');
  return (
    <>
      <Field label={balanceLabel} hint={t('accounts.form.balanceHint')}>
        <TextField
          value={balance}
          onChangeText={onBalance}
          placeholder="0.00"
          keyboardType={card ? 'decimal-pad' : 'numbers-and-punctuation'}
          accessibilityLabel={balanceLabel}
        />
      </Field>
      {card ? (
        <Field label={t('accounts.form.creditLimit')}>
          <TextField
            value={creditLimit}
            onChangeText={onCreditLimit}
            placeholder="0.00"
            keyboardType="decimal-pad"
            accessibilityLabel={t('accounts.form.creditLimit')}
          />
        </Field>
      ) : null}
    </>
  );
}

/** The longest name domfin-api takes, for the account and its bank. */
const MAX_NAME = 60;

const pageOf = (id: string): Href => ({ pathname: '/accounts/[id]', params: { id } });

const styles = StyleSheet.create((theme) => ({
  // Keeps the select as wide as its label, not the card.
  row: {
    flexDirection: 'row',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space[2],
  },
}));
