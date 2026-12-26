import type { Institution } from '../types';

/** Official logos from each bank's website, fitted to a 192 px circle. */
const logos = {
  popular: require('../../../../assets/institutions/popular.png'), // popularenlinea.com
  qik: require('../../../../assets/institutions/qik.png'), // qik.do
  banreservas: require('../../../../assets/institutions/banreservas.png'), // banreservas.com
  bhd: require('../../../../assets/institutions/bhd.png'), // bhd.com.do
};

/** Banks with a logo, by domfin-api's id for them: the ones it reads statements from, and some more. */
const banks: Record<string, Omit<Institution, 'syncedAt'>> = {
  popular: { name: 'Banco Popular', initials: 'P', tone: 'blue', logo: logos.popular },
  qik: { name: 'Qik', initials: 'Q', tone: 'blue', logo: logos.qik },
  banreservas: { name: 'Banreservas', initials: 'BR', tone: 'blue', logo: logos.banreservas },
  bhd: { name: 'BHD', initials: 'B', tone: 'green', logo: logos.bhd },
};

/** The other banks and savings associations of the Dominican Republic, by name: an account added by hand can be at any. */
const otherBanks = [
  'Asociación Cibao',
  'Asociación La Nacional',
  'Asociación Popular (APAP)',
  'Banco Ademi',
  'Banco BDI',
  'Banco Caribe',
  'Banco Lafise',
  'Banco López de Haro',
  'Banco Promerica',
  'Banco Santa Cruz',
  'Banco Vimenca',
  'Banesco',
  'Scotiabank',
];

/** Where an account added by hand can be: what domfin-api keeps for each bank, and its name. */
export const bankOptions = [
  ...Object.entries(banks).map(([value, { name }]) => ({ value, label: name })),
  ...otherBanks.map((name) => ({ value: name, label: name })),
];

/** "Banco Santa Cruz" → "S": what tells it from the rest. */
const initialOf = (name: string) => name.replace(/^(Banco|Asociación)\s+(La\s+)?/i, '').charAt(0).toUpperCase();

/** A bank by domfin-api's id for it ("popular"), with the date of its latest statement; any other goes by its name. */
export function institutionFor(id: string, syncedAt = ''): Institution {
  return {
    ...(banks[id] ?? { name: id, initials: initialOf(id), tone: 'neutral' }),
    syncedAt,
  };
}
