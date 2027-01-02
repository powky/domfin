# Publicar en la App Store

La app se compila y se firma en una Mac con Xcode 27.1 o más nuevo, Go y
[fastlane](https://fastlane.tools) (`brew install fastlane`). Nada pasa por
los servidores de Expo.

Con ese Xcode, iOS cierra al abrir cualquier app que no use escenas. Expo 57 no
las trae en su plantilla: las activa `enableSceneSupport`, de
`expo-build-properties` en `app.json`. Con Expo 58 sobra, y se puede quitar.

## La primera vez

1. **Credenciales.** Agrega a `app/.env` tu equipo de Apple y una clave de
   App Store Connect; `app/.env.example` dice cuáles y de dónde salen. El
   archivo `.p8` va fuera del repositorio.
2. **Xcode con tu cuenta** (*Settings → Accounts*): la firma es automática y
   Xcode registra lo que falta. La app usa tres identificadores:
   `com.powky.domfin`, `com.powky.domfin.expo-sharing-extension` (la hoja de
   compartir) y el grupo `group.com.powky.domfin`; y el contenedor
   `iCloud.com.powky.domfin`, para los respaldos. Si publicas tu propia
   versión, cámbialos en `app.json` y en `api/internal/backup/places.go`.
3. **La app en App Store Connect**: acepta primero el contrato vigente en
   *Business*, que sin eso Apple no deja crear apps. Después, *Apps → + → New
   App*, con el identificador `com.powky.domfin` (sale en la lista cuando ya
   está registrado) y español (México) como idioma principal. Si el nombre ya
   lo usa otra app, lo dice ahí. Apple pregunta también si eres comerciante
   (*trader*), por una ley europea, aunque no publiques en Europa: si dices que
   sí, muestra allá tu dirección, tu teléfono y tu correo.
4. **Privacidad de la app** (*App Privacy*): *Data Not Collected*. Domfin no
   recibe ningún dato; los respaldos van al iCloud del usuario.
5. **Países** (*Pricing and Availability*): gratis, y **sin Francia**. La app
   cifra los respaldos con algoritmos estándar que no son los de iOS, y para
   distribuirla en Francia Apple pide una declaración aparte. Sin Francia no
   pide documentos, y por eso `app.json` lleva
   `usesNonExemptEncryption: false`. Si algún día se publica ahí, hay que
   subir la declaración y cambiar ese valor. Es una declaración de quien
   publica: léela en
   [Complying with encryption export regulations](https://developer.apple.com/documentation/security/complying-with-encryption-export-regulations).
6. **Edad y contacto**: el cuestionario de edad (Domfin no tiene nada de lo
   que pregunta), y el nombre, teléfono y correo para la revisión (*App Review
   Information*), que no van en el repositorio.
7. **Capturas**: ya están en `fastlane/screenshots`, en español y en inglés,
   para el iPhone de 6.9 pulgadas y el de 6.3, con los datos de ejemplo. Nunca
   con datos reales, ni con logos de otras marcas a la vista. Las sube el mismo
   comando que los textos (abajo). Desde abril de 2027 Apple pide también las
   de un iPhone Duo.
8. **Otros aparatos**: por ahora la app es solo para iPhone (`supportsTablet`
   en `app.json`). En un iPad se ve bien, pero al girarlo algunas tarjetas
   quedan descuadradas; arréglalo antes de activarlo, porque Apple no deja
   quitar el iPad en una versión siguiente, y pide sus capturas, de 13
   pulgadas. En *Pricing and Availability*, apaga también las Mac con chip de
   Apple y el Vision Pro: ahí no se ha probado.

## Cada versión

1. Sube la versión como dice *Publicar una versión* en
   [CONTRIBUTING.md](../../CONTRIBUTING.md).
2. Desde `app/`:

   ```bash
   npm run release:ios
   ```

   Genera el proyecto de iOS, compila el motor y la app, la firma y la sube a
   TestFlight. El número de compilación sigue al último que haya allí.
3. Pruébala desde TestFlight en un iPhone de verdad (abajo).
4. Si cambiaron los textos o las capturas de la ficha (`fastlane/metadata` y
   `fastlane/screenshots`), súbelos:

   ```bash
   fastlane ios metadata
   ```

5. En App Store Connect, elige la compilación y *Submit for Review*. Las
   notas para el revisor están en
   `fastlane/metadata/review_information/notes.txt`.

## Qué probar en un iPhone de verdad

iCloud, el llavero y Face ID no se pueden probar bien en un simulador:

- **Que abra**: desde TestFlight, con la app cerrada del todo. Lo que falla
  con un Xcode nuevo falla ahí, no al compilar.
- **Volver después de un rato**: con la app abierta, bloquea el iPhone 10
  minutos sin cargarlo, vuelve y entra a otra sección: tiene que cargar. iOS le
  quita la conexión al motor mientras la app está suspendida.
- **Bienvenida**: la primera vez sale la portada; *Empezar* lleva a *Empieza
  con Domfin*. Con datos, *Flujo de caja* muestra los *Primeros pasos*.
- **Bloqueo**: actívalo en *Configuración → Bloqueo*. Cierra la app y ábrela:
  pide Face ID sobre el logo y no se ve ningún monto antes. Cancela: queda el
  botón. Sal a otra app y vuelve. Falla Face ID a propósito: tiene que ofrecer
  el código. Con *Después de 1 minuto*, volver antes no pide nada y volver a
  los 2 minutos sí. Prueba también con un menú abierto (el de un filtro), con
  el selector de archivos y con el teclado arriba.
- **Tapa**: con y sin bloqueo, abre el selector de apps y baja el Centro de
  control desde Flujo de caja: sale el logo, nunca los montos.
- **Contraseña de los PDF**: guárdala, borra la app e instálala de nuevo:
  *Configuración* tiene que decir que hay una guardada.
- **Respaldos**: *Configuración → Respaldos → Activar respaldos*. En *Archivos
  → iCloud Drive* aparece la carpeta *Domfin* con un respaldo. Agrega un
  movimiento, sal de la app y mira que llegue otro.
- **iPhone nuevo**: borra la app e instálala de nuevo. *Empieza con Domfin*
  tiene que encontrar el respaldo y restaurarlo sin que escribas nada: solo
  pide Face ID, aunque el bloqueo esté apagado.
- **Sin iCloud**: con la sesión cerrada, la tarjeta lo dice en vez de fallar.
- **Desde la computadora**: restaura un respaldo de domfin-api eligiendo sus
  archivos.
- **Cuando algo falla**: con un `throw` temporal en un `onPress` y
  `npx expo run:ios --configuration Release`, la app muestra su página en vez
  de cerrarse, y *Volver a intentarlo* la abre de nuevo.
- **La hora de la barra de estado**: con una Apariencia distinta a la del
  teléfono (*Configuración → Apariencia*), que se lea. React Native tiene un
  fallo abierto con eso en iOS 27.
- **Datos de ejemplo**: entra, cambia algo, comparte un PDF desde Correo (tiene
  que salir solo de los datos de ejemplo) y revisa que no quede nada.
- **Compartir**: un PDF con contraseña, sin tenerla guardada: la pide y, al
  guardarla, lo importa. Y dos PDF con el mismo nombre a la vez: entran los dos.

## Si Apple pregunta

- **Por qué la publica una persona** (reglas 3.2.1(viii) y 5.1.1(ix)): Domfin
  no presta un servicio financiero. No se conecta con bancos, no mueve ni
  guarda dinero y no da asesoría; es una herramienta para llevar tus propias
  cuentas, que corre entera en tu teléfono.
- **Los logos** (5.2.1): identifican los movimientos y las cuentas del
  usuario, y la descripción dice que no hay afiliación.
