import { Slot, router, usePathname } from 'expo-router';

import { AppShell } from '@/components/navigation';
import { ExchangeRateSummary } from '@/features/currency';
import { DemoBanner } from '@/features/demo';
import { useSharedStatements } from '@/features/imports';
import { UpdateNotice } from '@/features/updates';

/** Where the app decides what to open with, and its welcome. */
const WITHOUT_NAVIGATION = ['/', '/welcome'];

export default function AppLayout() {
  const pathname = usePathname();
  // PDFs shared from another app go straight to Importar estados.
  useSharedStatements();
  return (
    <AppShell
      bare={WITHOUT_NAVIGATION.includes(pathname)}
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
