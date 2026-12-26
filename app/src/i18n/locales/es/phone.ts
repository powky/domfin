import type { phone as en } from '../en/phone';
import { plural, type Translation } from '../types';

export const phone = {
  common: {
    data: {
      offline: 'No se pudieron cargar tus datos. Cierra la app y vuelve a abrirla.',
    },
  },
  currency: {
    rate: {
      status: {
        offline: 'Domfin no pudo leer la tasa; esta es la última conocida.',
      },
    },
  },
  transactions: {
    add: {
      failed: 'No se pudo agregar. Vuelve a intentarlo.',
    },
    rule: {
      failed: 'No se pudo crear la regla. Vuelve a intentarlo.',
    },
    selection: {
      categorizeFailed: 'No se pudo guardar la categoría. Vuelve a intentarlo.',
      saveFailed: 'No se pudo guardar el cambio. Vuelve a intentarlo.',
    },
  },
  accounts: {
    live: {
      offline: 'No se pudieron cargar tus datos. Cierra la app y vuelve a abrirla.',
    },
    form: {
      messages: {
        failed: 'No se pudo guardar. Vuelve a intentarlo.',
      },
    },
  },
  loans: {
    plan: {
      failed: 'No se pudo guardar. Vuelve a intentarlo.',
    },
  },
  imports: {
    password: {
      messages: {
        failed: 'No se pudo guardar. Vuelve a intentarlo.',
      },
      privacy: 'Se guarda en el llavero de tu dispositivo, cifrada y aparte de tus datos. Domfin nunca la muestra ni la envía.',
    },
    subtitle: 'PDF del banco, revisados y guardados en este dispositivo',
    errors: {
      offline: 'Algo salió mal. Cierra la app y vuelve a abrirla.',
      unavailable: 'Domfin no pudo abrir tus datos. Cierra la app y vuelve a abrirla.',
    },
  },
  classification: {
    offline: 'No se pudieron cargar tus datos. Cierra la app y vuelve a abrirla.',
    saveFailed: 'No se pudo guardar. Vuelve a intentarlo.',
  },
  salary: {
    failed: 'No se pudo guardar. Vuelve a intentarlo.',
  },
  assets: {
    form: {
      failed: 'No se pudo guardar. Vuelve a intentarlo.',
    },
    link: {
      failed: 'No se pudieron vincular. Vuelve a intentarlo.',
    },
  },
  start: {
    welcome: {
      points: {
        privacy: {
          title: 'Tus datos se quedan en tu dispositivo',
        },
      },
    },
    steps: {
      backups: {
        body: 'Una copia cifrada en tu iCloud, por si pierdes el teléfono.',
      },
    },
  },
  updates: {
    api: 'Motor',
  },
  backup: {
    where: {
      otherHint: 'La ruta completa de una carpeta en este dispositivo.',
      none: 'Domfin no encontró tu iCloud Drive.',
    },
    status: {
      unavailable:
        'Domfin no encuentra tu iCloud Drive. En Ajustes → tu nombre → iCloud, revisa que iniciaste sesión y que Domfin puede usar iCloud Drive.',
      automatic: 'Respaldar automáticamente: al salir de Domfin con algo nuevo, y cada día',
      ...plural('count', '{{count}} respaldo en iCloud', '{{count}} respaldos en iCloud'),
    },
    actions: {
      disableConfirm: '¿Apagar los respaldos? Los que hiciste se quedan en iCloud Drive.',
    },
    messages: {
      disabled: 'Apagaste los respaldos. Los que hiciste se quedan en iCloud Drive.',
      restored: 'Restauraste el respaldo del {{date}}. Domfin guardó una copia de tus datos de antes en este dispositivo.',
    },
    restore: {
      empty: 'Ahí no hay respaldos de Domfin.',
      noKey: 'Ábrelo con tu clave de recuperación: su contraseña solo funciona junto al archivo domfin-clave.age.',
      warning:
        'Restaurar reemplaza todos tus datos por los del respaldo. Antes, Domfin guarda una copia de tus datos actuales en este dispositivo.',
    },
    errors: {
      store_unavailable: 'Domfin no pudo abrir tus datos. Cierra la app y vuelve a abrirla.',
      backup_failed: 'Algo salió mal. Vuelve a intentarlo.',
      offline: 'Algo salió mal. Cierra la app y vuelve a abrirla.',
      folder_missing:
        'Domfin no encuentra tu iCloud Drive. En Ajustes → tu nombre → iCloud, revisa que iniciaste sesión y que Domfin puede usar iCloud Drive.',
      bad_file: 'Eso no es un respaldo de Domfin: elige un archivo domfin-….age.',
      newer_version: 'Ese respaldo viene de un Domfin más nuevo. Actualiza la app primero.',
    },
  },
  errors: {
    again: 'Volvió a fallar. Cierra la app y vuelve a abrirla; si sigue igual, repórtalo con los detalles de abajo.',
    data: {
      newer: {
        body: 'Los guardó una versión más nueva de la app, y esta no puede leerlos. Actualiza Domfin en tu tienda de aplicaciones y vuelve a abrirla.',
      },
      failed: {
        body: 'Domfin no pudo abrir el archivo donde los guarda. Vuelve a intentarlo, o cierra la app y vuelve a abrirla. Si nada funciona, puedes empezar de nuevo con un archivo vacío.',
      },
    },
  },
} satisfies Translation<typeof en>;
