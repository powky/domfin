import { Slot, router } from 'expo-router';

import { AppShell } from '@/components/navigation';
import { ExchangeRateSummary } from '@/features/currency';
import { DemoBanner } from '@/features/demo';
import { useSharedStatements } from '@/features/imports';
import { UpdateNotice } from '@/features/updates';

export default function AppLayout() {
  // PDFs shared from another app go straight to Importar estados.
  useSharedStatements();
  return (
    <AppShell
      banner={<DemoBanner onLeave={() => router.replace('/')} />}
      sidebarFooter={
        <>
          <UpdateNotice />
          <ExchangeRateSummary />
        </>
      }
    >
      <Slot />
    </AppShell>
  );
}
