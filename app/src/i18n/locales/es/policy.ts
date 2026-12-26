import type { policy as en } from '../en/policy';
import type { Translation } from '../types';

export const policy = {
  policy: {
    title: 'Política de privacidad',
    updated: '26 de diciembre de 2026',
    back: 'Configuración',
    sections: {
      short: {
        title: 'En pocas palabras',
        body: 'Domfin no tiene servidores ni cuentas. Tus datos financieros se quedan en tu dispositivo, y quien hace Domfin nunca los recibe. No hay anuncios, ni analítica, ni rastreadores.',
      },
      data: {
        title: 'Qué guarda Domfin, y dónde',
        body: 'Lo que importas o anotas (cuentas, movimientos, saldos, préstamos, volantes de pago) y tu configuración se guardan en tu dispositivo, en el espacio propio de la app, que otras apps no pueden abrir. La contraseña de tus PDF va aparte, cifrada, en tu llavero. Los PDF se leen en el dispositivo: Domfin no los guarda, y las copias temporales que usa para leerlos las borra al terminar o las borra el sistema.',
      },
      backups: {
        title: 'Respaldos',
        body: 'Si los activas, Domfin deja copias cifradas de tus datos en tu propio iCloud Drive. La clave que las abre está en tu llavero de iCloud y es solo tuya: ni Apple ni Domfin pueden leerlas. Aparte de eso, el respaldo que tu iPhone hace de sí mismo, si lo usas, incluye los datos de la app como los de cualquier otra; Apple lo protege según su propia política.',
      },
      lock: {
        title: 'Face ID y Touch ID',
        body: 'Domfin le pide a tu dispositivo que te reconozca para abrirse, si activas el bloqueo, y antes de usar la clave de tus respaldos. El dispositivo solo le dice si eres tú: Domfin nunca ve ni guarda tu cara ni tu huella.',
      },
      network: {
        title: 'Cuándo usa internet',
        body: 'Solo para bajar la tasa del dólar que publica el Banco Central de la República Dominicana. El pedido no lleva nada sobre ti; como en cualquier página web, el servidor del banco ve la dirección IP de donde viene.',
      },
      bank: {
        title: 'Tu banco',
        body: 'Domfin no se conecta con tu banco, nunca te pide la contraseña de tu banca en línea y no puede mover dinero. No está afiliada a ningún banco ni empresa cuyo nombre o logo muestra.',
      },
      diagnostics: {
        title: 'Reportes de fallos',
        body: 'Si algo falla, Domfin te muestra los detalles técnicos y no los envía: los compartes tú, si quieres. Aparte, si en los ajustes de tu iPhone elegiste compartir análisis con los desarrolladores, Apple puede pasar reportes de fallos, sin tus datos.',
      },
      control: {
        title: 'Cómo borrar tus datos',
        body: 'Al eliminar la app se borran tus datos del dispositivo. Los respaldos se quedan en tu iCloud Drive, en la carpeta Domfin, hasta que los borres. En tu llavero quedan su clave y la contraseña de tus PDF, para que un iPhone nuevo no te las pida; si no quieres dejar la contraseña, olvídala en Configuración antes de eliminar la app.',
      },
      contact: {
        title: 'Preguntas',
        body: 'El código de Domfin es público, así que cualquiera puede comprobar todo esto. Escribe cualquier pregunta o preocupación en su página de GitHub. Si esta política cambia, la nueva llega con una actualización, con su fecha.',
      },
    },
    contact: 'Preguntar en GitHub',
  },
} satisfies Translation<typeof en>;
