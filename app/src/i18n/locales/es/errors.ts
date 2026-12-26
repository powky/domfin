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
