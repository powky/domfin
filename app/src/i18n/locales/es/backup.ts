import type { backup as en } from '../en/backup';
import { plural, type Translation } from '../types';

export const backup = {
  backup: {
    title: 'Respaldos',
    description:
      'Guarda una copia cifrada de tus datos en la carpeta de tu nube: iCloud Drive, Google Drive, Dropbox u OneDrive. Solo la abren tu contraseña de respaldo o tu clave de recuperación: ni el servicio ni Domfin pueden leerla.',
    privacy:
      'Cifrada con age, un formato abierto, con una clave poscuántica. Domfin nunca ve tu contraseña, y puedes abrir tus respaldos sin Domfin, con la herramienta age.',
    loading: 'Cargando los respaldos…',
    turnOn: 'Activar respaldos',
    restoreOne: 'Restaurar un respaldo',
    cancel: 'Cancelar',
    services: {
      icloud: 'iCloud Drive',
      'google-drive': 'Google Drive',
      dropbox: 'Dropbox',
      onedrive: 'OneDrive',
    },
    serviceAccount: '{{service}} ({{account}})',
    devices: {
      iphone: 'iPhone',
      ipad: 'iPad',
    },
    phone: {
      cloudDescription:
        'Domfin guarda sola una copia cifrada de tus datos en tu iCloud Drive: cada vez que sales de la app con algo nuevo, y cada día que la usas. La clave que la abre vive en tu llavero de iCloud, así que en un iPhone nuevo solo tienes que restaurar. Ni Apple ni Domfin pueden leerla.',
      noCloudDescription:
        'En Android, Domfin todavía no hace respaldos por su cuenta. Puedes traer uno hecho en tu computadora o en tu iPhone.',
      looking: 'Preparando iCloud y buscando respaldos…',
      seeKey: 'Ver clave de recuperación',
      keyBody:
        'Está en tu llavero de iCloud, y con ella tus otros dispositivos abren tus respaldos solos. Si no usas el llavero, guárdala también en otro lugar: sin ella, nadie los puede abrir. También la necesitas para abrirlos en una computadora.',
      locked:
        'Tu iCloud ya tiene respaldos de Domfin, pero este dispositivo no tiene la clave que los abre. Ponla aquí y Domfin los sigue usando.',
      lostKey:
        'Si ya no la tienes, borra esos respaldos en Archivos → iCloud Drive → Domfin y vuelve a activar los respaldos.',
      pick: 'Archivos de un respaldo',
      pickDetail: 'De Archivos, Google Drive, Dropbox u otra app',
      files: 'Los archivos del respaldo',
      filesHint:
        'Elige un respaldo (domfin-….age). Para abrirlo con su contraseña, elige también domfin-clave.age, de la misma carpeta.',
      choose: 'Elegir archivos',
    },
    where: {
      label: 'Dónde',
      other: 'Otra carpeta',
      otherHint: 'La ruta completa de una carpeta en esta computadora, como una en un disco externo.',
      otherPlaceholder: 'Ruta de la carpeta',
      hasBackups: 'Ya tiene respaldos de Domfin',
      none: 'Domfin no encontró iCloud Drive, Google Drive, Dropbox ni OneDrive en esta computadora. Instala la app de escritorio del servicio, o elige otra carpeta.',
    },
    password: {
      label: 'Contraseña de respaldo',
      existing: 'Contraseña de esos respaldos',
      existingHint: 'La que usaste al crearlos: Domfin los sigue usando.',
      repeat: 'Repítela',
      hint: 'Al menos 10 caracteres. Una frase de varias palabras es fácil de recordar y difícil de adivinar. Domfin no la guarda.',
    },
    recovery: {
      title: 'Tu clave de recuperación',
      body: 'Si olvidas tu contraseña, esta clave es la única forma de abrir tus respaldos. Guárdala en tu gestor de contraseñas o imprímela: Domfin no la vuelve a mostrar.',
      copy: 'Copiar',
      copied: 'Copiada',
      saved: 'Ya la guardé en un lugar seguro',
      done: 'Listo',
      label: 'Clave de recuperación',
      placeholder: 'AGE-SECRET-KEY-PQ-1…',
    },
    status: {
      in: 'En {{place}}',
      inFolder: 'En {{folder}}',
      last: 'Último respaldo: {{date}} · {{size}}',
      never: 'Aún no hay respaldos.',
      failed: 'El último respaldo falló. {{reason}}',
      unavailable: 'Domfin no encuentra la carpeta de respaldos. ¿Cerraste sesión en tu nube o desconectaste un disco?',
      ...plural('count', '{{count}} respaldo en la carpeta', '{{count}} respaldos en la carpeta'),
      automatic: 'Respaldar automáticamente: cada día y después de cada importación',
      needsPassword:
        'Elige una contraseña de respaldo: restauraste con la clave de recuperación, y todavía ninguna contraseña abre estos respaldos.',
    },
    actions: {
      run: 'Respaldar ahora',
      restore: 'Restaurar…',
      password: 'Cambiar contraseña',
      choosePassword: 'Elegir contraseña',
      disable: 'Apagar',
      disableConfirm: '¿Apagar los respaldos? Los que hiciste se quedan en la carpeta.',
    },
    messages: {
      ran: 'Listo: tus datos quedaron respaldados.',
      adopted: 'Listo: Domfin sigue usando los respaldos de esa carpeta.',
      enabled: 'Los respaldos están activados.',
      passwordChanged: 'Listo: tus respaldos ahora se abren con la contraseña nueva.',
      restored: 'Restauraste el respaldo del {{date}}. Tus datos de antes quedaron en {{path}}.',
      disabled: 'Apagaste los respaldos. Los que hiciste se quedan en la carpeta.',
    },
    restore: {
      from: 'Desde',
      current: 'Tu carpeta de respaldos',
      search: 'Buscar respaldos',
      loading: 'Buscando respaldos…',
      empty: 'Esa carpeta no tiene respaldos de Domfin.',
      noKey: 'Esa carpeta no tiene la clave de los respaldos (domfin-clave.age): ábrelos con tu clave de recuperación.',
      pick: 'Respaldo',
      option: '{{date}} · {{size}}',
      unlock: 'Abrir con',
      withPassword: 'Contraseña',
      withRecoveryKey: 'Clave de recuperación',
      warning:
        'Restaurar reemplaza todos tus datos por los del respaldo. Antes, Domfin guarda una copia de tus datos actuales en esta computadora.',
      confirm: 'Restaurar este respaldo',
    },
    changePassword: {
      title: 'Cambiar la contraseña de respaldo',
      withCurrent: 'Contraseña actual',
      current: 'Contraseña actual',
      newPassword: 'Contraseña nueva',
      save: 'Guardar contraseña',
    },
    size: {
      kb: '{{size}} KB',
      mb: '{{size}} MB',
    },
    errors: {
      not_configured: 'Los respaldos están apagados.',
      bad_folder: 'Escribe la ruta completa de la carpeta.',
      folder_missing: 'Domfin no encuentra la carpeta. ¿Cerraste sesión en tu nube o desconectaste un disco?',
      short_password: 'La contraseña necesita al menos 10 caracteres.',
      mismatch: 'Las contraseñas no coinciden.',
      wrong_password: 'Esa contraseña no abre estos respaldos.',
      wrong_key: 'Esa clave no abre este respaldo.',
      bad_recovery_key: 'Eso no es una clave de recuperación: empieza con AGE-SECRET-KEY-PQ-1.',
      no_key: 'Esa carpeta no tiene la clave de los respaldos: ábrelos con tu clave de recuperación.',
      other_key: 'Esa carpeta ya tiene respaldos de Domfin con otra clave. Activa los respaldos ahí con su contraseña.',
      bad_file: 'Domfin no encuentra ese respaldo.',
      damaged: 'Ese respaldo está dañado o lo cambiaron, así que Domfin no lo usa.',
      newer_version: 'Ese respaldo viene de un Domfin más nuevo. Actualiza Domfin primero.',
      store_unavailable: 'domfin-api no pudo abrir su base de datos.',
      backup_failed: 'Algo salió mal. La terminal de domfin-api dice qué.',
      offline: 'No se pudo conectar con domfin-api. ¿Está corriendo?',
    },
  },
} satisfies Translation<typeof en>;
