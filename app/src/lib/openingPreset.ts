import type { PeriodPreset } from './period';

/**
 * What a screen opens with in a given month, 'YYYY-MM': the year so far or,
 * while that's less than 6 months, the last 6. Statements come in after the
 * month they cover, so in January this year alone has nothing to show.
 */
export function openingPreset(month: string): PeriodPreset {
  return Number(month.slice(5, 7)) < 6 ? 'last6' : 'ytd';
}
