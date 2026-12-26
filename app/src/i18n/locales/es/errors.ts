import type { errors as en } from '../en/errors';
import type { Translation } from '../types';

export const errors = {
  errors: {
    retry: 'Volver a intentarlo',
    again: 'Volvió a fallar. Recarga la página y, si sigue igual, repórtalo con los detalles de abajo.',
    screen: {
      title: 'No se pudo mostrar esta pantalla',
      body: 'Algo falló al mostrarla, pero tus datos siguen guardados. Mientras tanto, puedes usar el resto de Domfin.',
    },
    app: {
      title: 'Domfin tuvo un problema',
      body: 'Algo falló y la app no pudo continuar, pero tus datos siguen guardados. Vuelve a intentarlo para abrirla de nuevo.',
    },
    data: {
      newer: {
        title: 'Actualiza Domfin para abrir tus datos',
        body: 'Los guardó una versión más nueva de Domfin, y esta no puede leerlos. Baja la versión nueva (git pull), como explica el README, y vuelve a arrancar Domfin.',
      },
      damaged: {
        title: 'El archivo de tus datos está dañado',
        body: 'Domfin no puede leerlo. Vuelve a intentarlo y, si sigue sin abrir, empieza de nuevo con un archivo vacío: después puedes traer tus datos de un respaldo, si tienes uno.',
      },
      no_space: {
        title: 'No hay espacio para abrir tus datos',
        body: 'El dispositivo está lleno, y Domfin necesita un poco de lugar para funcionar. Borra algo que ya no uses y vuelve a intentarlo.',
      },
      failed: {
        title: 'No se pudieron abrir tus datos',
        body: 'Domfin no pudo abrir el archivo donde los guarda. Vuelve a intentarlo, o reinicia domfin-api. Si nada funciona, puedes empezar de nuevo con un archivo vacío.',
      },
      engine: {
        title: 'Domfin no pudo arrancar',
        body: 'La parte de la app que lee tus datos no respondió. Vuelve a intentarlo y, si sigue igual, cierra la app y vuelve a abrirla.',
      },
      checking: 'Revisando…',
      still: 'Sigue igual.',
      startOver: {
        action: 'Empezar de nuevo',
        title: '¿Empezar con un archivo vacío?',
        body: 'Domfin aparta el archivo que no abre, sin borrarlo, y empieza con uno vacío. Después puedes restaurar un respaldo, si tienes uno, o importar tus estados otra vez. Si no restauras ninguno, los respaldos quedan apagados hasta que los actives de nuevo.',
        confirm: 'Empezar con uno vacío',
        working: 'Empezando de nuevo…',
        cancel: 'Cancelar',
        failed: 'No se pudo empezar de nuevo. Vuelve a intentarlo.',
      },
    },
    notFound: {
      title: 'Esta página no existe',
      body: 'El enlace puede tener un error o ser de otra versión de Domfin.',
      home: 'Ir al inicio',
    },
    details: {
      title: 'Detalles para reportarlo',
      about: 'La versión de Domfin, tu sistema y qué falló, sin tus montos ni tus cuentas. Domfin no los envía a ningún lado: tú eliges a quién dárselos.',
      share: 'Compartir',
      copy: 'Copiar',
      copied: 'Copiados',
      report: 'Reportarlo en GitHub',
    },
  },
} satisfies Translation<typeof en>;
