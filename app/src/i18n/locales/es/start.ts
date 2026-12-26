import type { start as en } from '../en/start';
import type { Translation } from '../types';

export const start = {
  start: {
    welcome: {
      title: 'Te damos la bienvenida a Domfin',
      lead: 'Mira a dónde va tu dinero, con todas tus cuentas en un solo lugar.',
      points: {
        statements: {
          title: 'Se arma con tus estados de cuenta',
          body: 'Domfin lee los PDF del Banco Popular y de Qik, y clasifica cada movimiento. De otro banco, agregas la cuenta a mano.',
        },
        flow: {
          title: 'Todo claro, en pesos y en dólares',
          body: 'Flujo de caja, gastos, presupuesto y préstamos, con la tasa del Banco Central.',
        },
        privacy: {
          title: 'Tus datos se quedan en tu computadora',
          body: 'Sin crear una cuenta, sin anuncios y sin conectarse con tu banco.',
        },
      },
      start: 'Empezar',
    },
    title: 'Empieza con Domfin',
    subtitle: 'Elige cómo traer tus datos. Después puedes combinar varias formas.',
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
    steps: {
      title: 'Primeros pasos',
      hide: 'Ocultar los primeros pasos',
      done: '{{step}}: hecho',
      movement: {
        title: 'Agrega tu primer gasto',
        body: 'Desde la cuenta o la tarjeta con que pagaste.',
      },
      backups: {
        title: 'Activa los respaldos',
        body: 'Una copia cifrada, por si le pasa algo a tu computadora.',
      },
      lock: {
        title: 'Ponle un bloqueo a Domfin',
        body: 'Para que solo tú puedas abrirla.',
      },
      budget: {
        title: 'Elige tus gastos fijos',
        body: 'Domfin busca los pagos que se repiten en tus estados: di cuáles cuentan.',
      },
    },
  },
  demo: {
    title: 'Estás viendo datos de ejemplo',
    body: 'Nada de esto es real, y lo que cambies se borra al salir.',
    leave: 'Usar mis datos',
  },
} satisfies Translation<typeof en>;
