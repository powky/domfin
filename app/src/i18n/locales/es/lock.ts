import type { lock as en } from '../en/lock';
import { plural, type Translation } from '../types';

export const lock = {
  lock: {
    title: 'Domfin está bloqueada',
    unlock: 'Desbloquear',
    unlockWith: 'Desbloquear con {{method}}',
    reason: 'Desbloquea Domfin para ver tus finanzas.',
    confirm: 'Confirma que eres tú para usar la clave de tus respaldos.',
    cancel: 'Cancelar',
    failed: 'No se pudo comprobar que eres tú. Vuelve a intentarlo.',
    methods: {
      faceId: 'Face ID',
      touchId: 'Touch ID',
      passcode: 'tu código',
      device: 'el desbloqueo de tu teléfono',
    },
    card: {
      title: 'Bloqueo',
      description: 'Para que nadie más vea tus finanzas, aunque tenga tu teléfono desbloqueado en la mano.',
      ask: 'Pedir {{method}} para abrir Domfin',
      when: 'Pedirlo',
      always: 'Cada vez que salgo de Domfin',
      ...plural('after', 'Después de {{count}} minuto fuera', 'Después de {{count}} minutos fuera'),
      noPasscode: 'Para usarlo, ponle primero un código a tu dispositivo, en sus ajustes.',
      failed: 'No se pudo comprobar que eres tú, así que no cambió nada. Vuelve a intentarlo.',
      fallback: 'Si no te reconoce, también sirve el código de tu dispositivo.',
      cover: 'Al cambiar de app, Domfin siempre tapa tus montos, con o sin bloqueo.',
      confirmOn: 'Confirma que eres tú para activar el bloqueo.',
      confirmOff: 'Confirma que eres tú para apagar el bloqueo.',
    },
  },
} satisfies Translation<typeof en>;
