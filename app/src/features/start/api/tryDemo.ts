import { useRouter } from 'expo-router';
import { useState } from 'react';

import { setDemo } from '@/features/demo';

/** Fills Domfin with made-up data and opens it. */
export function useTryDemo() {
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const start = () => {
    setState('busy');
    setDemo(true)
      .then(() => router.replace('/cash-flow'))
      .catch(() => setState('failed'));
  };
  return { state, start };
}
