import type { Dictionary } from '../en';
import type { Translation } from '../types';
import { accounts } from './accounts';
import { assets } from './assets';
import { backup } from './backup';
import { budget } from './budget';
import { cashFlow } from './cashFlow';
import { classification } from './classification';
import { common } from './common';
import { currency } from './currency';
import { errors } from './errors';
import { imports } from './imports';
import { loans } from './loans';
import { lock } from './lock';
import { netWorth } from './netWorth';
import { policy } from './policy';
import { possessions } from './possessions';
import { salary } from './salary';
import { settings } from './settings';
import { spending } from './spending';
import { start } from './start';
import { transactions } from './transactions';
import { updates } from './updates';

/** Neutral Latin American Spanish: "tú", no regional words. */
export const es = {
  ...common,
  ...settings,
  ...currency,
  ...cashFlow,
  ...spending,
  ...budget,
  ...salary,
  ...transactions,
  ...netWorth,
  ...accounts,
  ...loans,
  ...imports,
  ...classification,
  ...assets,
  ...possessions,
  ...updates,
  ...backup,
  ...start,
  ...lock,
  ...policy,
  ...errors,
} satisfies Translation<Dictionary>;
