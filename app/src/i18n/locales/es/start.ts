import type { start as en } from '../en/start';
import type { Translation } from '../types';

export const start = {
  start: {
    title: 'Empieza con Domfin',
    subtitle: 'Tus cuentas, tarjetas y préstamos, claros y en un solo lugar. Tus datos se quedan contigo.',
    import: {
      title: 'Importa tus estados de cuenta',
      body: 'Los PDF del Banco Popular y de Qik. Domfin los lee, clasifica cada movimiento y calcula tus saldos.',
    },
    byHand: {
      title: 'Agrega tus cuentas a mano',
      body: 'De cualquier banco: pon cuánto tiene cada una hoy y anota tus gastos a medida que los haces.',
    },
    demo: {
      title: 'Mira primero cómo es',
      body: 'Llena Domfin con datos inventados para ver cómo funciona. Van aparte: al salir se borran, y lo tuyo empieza limpio.',
      action: 'Ver con datos de ejemplo',
      failed: 'No se pudieron cargar los datos de ejemplo. Vuelve a intentarlo.',
    },
    restore: {
      title: '¿Ya usabas Domfin?',
      body: 'Trae tus datos de un respaldo.',
      looking: 'Buscando tus respaldos en iCloud…',
      foundTitle: 'Tienes respaldos en iCloud',
      foundBody: 'Trae tus datos del más reciente y sigue donde te quedaste.',
      action: 'Restaurar un respaldo',
    },
  },
  demo: {
    title: 'Estás viendo datos de ejemplo',
    body: 'Nada de esto es real, y lo que cambies se borra al salir.',
    leave: 'Usar mis datos',
  },
} satisfies Translation<typeof en>;
