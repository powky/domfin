# La app por dentro

Cómo está hecha la app: de dónde sale cada dato, la estructura de carpetas y
las reglas del design system, las monedas y las animaciones. Para montar
Domfin, ver el [README principal](../../README.md); para proponer cambios,
[CONTRIBUTING.md](../../CONTRIBUTING.md).

```bash
npm install
npm run web          # web, en http://localhost:8081
npx expo run:ios     # development build (Unistyles usa módulos nativos: Expo Go no sirve); compila también el motor
npx expo run:android # además del SDK, necesita el NDK para el motor
npm run typecheck && npm run lint
npm run contrast     # el contraste de los colores, en el tema claro y el oscuro
npm test             # las pruebas de lo que no tiene pantalla
```

## Datos

Todo sale de domfin-api: los estados de cuenta importados y lo que se agrega
a mano. Sin nada, la primera vez la app abre en la bienvenida (`/welcome`, sin
la barra de pestañas) y después en *Empieza con Domfin* (`/start`,
`features/start`): importar, agregar cuentas a mano, restaurar un respaldo (en
un iPhone nuevo, el que haya en iCloud, que se busca desde la bienvenida) o ver
datos de ejemplo. Esos datos
(`features/demo`) los inventa domfin-api en una base aparte (`/demo`), y una
franja arriba de cada pantalla lo dice hasta que se sale. Importar un estado
sale solo, para que caiga en los datos del usuario.

Con los primeros datos, *Flujo de caja* muestra los *Primeros pasos*
(`FirstSteps`, con la lista en `lib/steps.ts`): activar los respaldos, el
bloqueo y los gastos fijos, o el primer gasto si las cuentas son a mano. Se
van cuando están todos o cuando se ocultan, y no vuelven. Para ver otra vez la
bienvenida o los pasos, borra `domfin.welcomed` y `domfin.firstSteps` del
almacenamiento del navegador, o la app en el teléfono.

En la web, domfin-api corre en la computadora (`EXPO_PUBLIC_API_URL`). En iOS
y Android, la app lleva adentro el mismo código: `modules/domfin-engine`
compila `api/mobile` con gomobile y `services/api/client.ts` lo arranca y le
habla por 127.0.0.1 (ver su [README](../modules/domfin-engine/README.md)).
Cualquier app del teléfono llega a ese puerto, así que el motor solo le
responde a quien manda el secreto que genera al arrancar
(`Authorization: Bearer …`). Su base vive en el teléfono. iOS le quita la
conexión a una app suspendida sin avisarle, así que al salir la app olvida la
dirección del motor y lo primero que pida al volver lo arranca otra vez
(`client.ts`), que es cuando vuelve a escuchar.

- *Importar estados* (`/imports`) sube los PDF del banco, o un .zip con
  ellos, a domfin-api (`POST /statements/import`), que los abre con la
  contraseña guardada en *Configuración* (o la de `STATEMENTS_PDF_PASSWORD`),
  y muestra qué meses tiene cada cuenta. Los archivos van a una cola que
  comparte toda la app (`api/importQueue.ts`) y suben uno por petición: cada
  uno muestra cómo le fue apenas termina (un .zip, con una fila por cada PDF
  que traía), ninguna subida pasa de los 128 MB de domfin-api, y los que
  fallan por la contraseña o porque domfin-api no contestó se pueden
  reintentar. Si un PDF necesita contraseña, la tarjeta para guardarla
  aparece en la misma pantalla y, al guardarla, se reintenta solo. El
  selector de archivos (`expo-document-picker`) es un módulo nativo: los
  development builds anteriores a él no lo traen, así que hay que volver a
  compilarlos para importar desde iOS o Android.
- En iOS y Android, otras apps comparten PDF o .zip con Domfin (Correo,
  Archivos, WhatsApp, Drive), uno o varios, y se importan solos.
  `plugins/with-statement-sharing.js` configura `expo-sharing`: en iOS, una
  extensión que solo aparece cuando todo lo compartido es PDF o .zip; en
  Android, los intents `SEND` y `SEND_MULTIPLE` de `application/pdf` y
  `application/zip`. La hoja de compartir abre la app en
  `domfin://expo-sharing`, que `app/+native-intent.ts` manda a `/imports`, y
  `useSharedStatements` pasa los archivos a la cola (también
  cuando la app abre o vuelve al frente). `expo-sharing` guarda una copia de
  cada archivo, y olvidar lo compartido las borra: `api/shared.ts` lo hace
  cuando la cola termina y no queda nada que reintentar. Lo que Domfin no pudo
  recibir (el motor no respondía, la base no abría) se importa solo la próxima
  vez que abra; lo que solo esperaba su contraseña, no. Hace falta un
  development build
  nuevo. En iOS, la extensión y la app comparten el grupo
  `group.com.powky.domfin`, que en un teléfono de verdad tiene que estar
  registrado en tu equipo de Apple (con la firma automática, Xcode lo
  registra). Con un development build, compartir con la app cerrada pasa
  por la pantalla de servidores de Expo, que en Android pierde los archivos:
  pruébalo con la app abierta o con `npx expo run:android --variant release`.
- *Cuentas*, *Patrimonio neto* y *Préstamos* salen de `GET /accounts`: las
  cuentas de los estados, con sus balances de fin de mes. Los historiales de
  préstamo no traen tasa ni plazo, así que Préstamos muestra balance y pagos,
  sin amortización.
- Una cuenta de cualquier banco se agrega a mano (`/accounts/new`,
  `AccountFormScreen`): banco, tipo, moneda y cuánto tiene hoy. Trae `manual`
  en `GET /accounts`; en su página, en vez de importar, se actualiza el saldo
  (`/accounts/edit/[id]`). Con los últimos 4 dígitos, el primer estado que se
  importe toma su lugar.
- *Transacciones*, *Gastos*, *Flujo de caja* y el detalle de cada cuenta salen
  del libro (`features/ledger`: `GET /ledger/movements` y
  `/ledger/categories`), que se pide una vez para todos los meses y se
  refresca al importar. Lo que se marca como revisado u oculto y lo que se
  agrega a mano también va a domfin-api (`features/ledger/api/movements.ts`:
  `PUT /ledger/marks`, `POST` y `DELETE /ledger/movements`). Las marcas se
  ven al instante, antes de la respuesta. Los ocultos llegan aparte
  (`hidden` en el estado del libro), así que ninguna pantalla los suma, y
  Transacciones los lista en *Ocultas*. Una fila agregada a mano dice *A
  mano* (o *No está en su estado*, si su estado llegó sin ella) y solo esas
  se pueden borrar.
- El nombre de cada fila sale de domfin-api (`name`, ver *Nombres* en
  `api/docs/modelo-de-datos.md`): `counterparty` (`features/ledger`) lo usa,
  y traduce las operaciones del banco (`operation`, con `operationLabel` de
  `src/i18n`). Lo que el banco imprimió se sigue buscando (`description`), y
  *Cambiar nombre* en la selección (`PUT /ledger/names`) cambia todos los
  movimientos de su `nameKey`.
- El círculo de cada fila (`MerchantAvatar`, con `avatarLook` de
  `features/transactions/lib/avatar.ts`) es el logo del comercio conocido
  (`app/assets/merchants`, la lista en `lib/merchantLogos.ts`, que escribe
  `scripts/merchant-logo.sh`); si no lo hay, un ícono de lo que es (una
  operación del banco, una persona, el efectivo sin detallar) en el tono
  `neutral`; y si no, la inicial.
- *Efectivo* (`kind: 'cash'`) es una cuenta más del libro, una por moneda,
  sin saldo: no sale en Cuentas ni en Patrimonio neto. El formulario de
  agregar empieza en ella. domfin-api calcula lo que quedó sin detallar de
  cada retiro (`kind: 'undetailed_cash'`, categoría `undetailed-cash`), que
  `counterparty` nombra en el idioma de la app; no se vincula a un activo
  ni se borra, y Presupuesto nunca lo toma por un gasto fijo.
- La clasificación se ajusta en la app y la guarda domfin-api: en
  *Transacciones*, la categoría de cada fila es un selector (o se
  seleccionan varios movimientos y *Categorizar*), con una corrección por
  movimiento. El selector solo ofrece lo que tiene sentido para el
  movimiento (`fits` en `features/ledger/lib/fit.ts`): lo que entra a una
  cuenta es ingreso o una transferencia de entrada, nunca un retiro. Si lo
  corregido es una transferencia a una persona o cuenta
  (`recipientOf`, `lib/recipient.ts`), la app ofrece crear la regla para
  todas las de esa persona. En *Configuración*, la *Nómina* (cuenta, texto y
  días de pago, que separan Salario de Ingreso adicional) y las *Reglas*.
  Guardar vuelve a clasificar todo.
- *Inversiones que ningún estado muestra* (una casa comprada en plano,
  acciones, el fondo de pensiones, un vehículo) y *deudas fuera de tus
  estados* (un préstamo de un familiar, o uno que paga tu empleador): las
  posesiones tienen su pantalla, *Posesiones* (`/possessions`), por tipo, con
  lo que vale cada una y, en un inmueble, cómo va su plan de pagos (o el botón
  para agregarlo). Se agregan desde ahí o desde *Cuentas → Agregar inversión
  o deuda* (ruta
  `/investments/new`; `/assets` no sirve, Metro la usa en desarrollo) y
  domfin-api las guarda (`/ledger/assets`). La casa tiene precio y plan de
  pagos (reserva, inicial, cuotas cada *n* meses, entrega); su página
  muestra qué está pagado y qué falta, y sus pagos se vinculan solos por un
  texto de la descripción o desde *Transacciones → Vincular a*. Cuentan en
  Patrimonio neto, y en Flujo de caja van aparte de los gastos, como
  Inversiones. Una deuda se vincula igual (lo que te prestaron y lo que
  pagas): sale en Préstamos y resta en Patrimonio neto; su id empieza por
  `asset:` como las inversiones (`isAsset`), pero su tipo es `loan`. El
  fondo de pensiones (la AFP) lleva los saldos de sus estados, con su fecha:
  vale el más reciente, suma en Patrimonio neto como *Pensiones* y nunca es
  ingreso, porque lo que la nómina le aporta no pasa por tus cuentas. Un
  vehículo vale lo que costó menos lo que pierde cada año (*Vehículos* en
  Patrimonio neto). Una deuda con *plan de cuotas* (saldo a una fecha, tasa,
  primera y última cuota) baja con sus cuotas sin movimientos: es para un
  préstamo que otro paga por ti, y en Préstamos sus pagos salen de ese plan.
- *Presupuesto* (`features/budget`) son los gastos fijos y el plan del mes.
  Los pagos que se repiten salen del libro, en la app
  (`lib/recurring.ts`): se agrupan por a quién van (el comercio o la
  descripción sin números, `payeeOf`) y su moneda, y son sugerencia los que
  se pagaron en al menos 3 de los últimos 12 meses completos, en 3 de cada 4
  meses desde el primero, todavía, una o dos veces al mes y por un monto
  parecido. Lo que sigue lo que haces ese mes (supermercado, combustible,
  restaurantes, viajes) y la retención de la DGII nunca son gasto fijo. Lo
  que el usuario agrega, descarta y el ingreso con que planea se guarda en
  domfin-api (`/ledger/budget`); cada gasto fijo se sigue por su `match`, y
  si falta un pago se juzga con el último estado de la cuenta de la que
  sale. Las funciones de `lib/` no cargan React Native, para que
  `npm test` las pruebe.
- *Préstamos* (`features/loans`) dice cuándo termina cada préstamo con la
  tasa anual y la cuota que les pone el usuario, y lo que paga otra persona
  de cada cuota si es subsidiado (`/ledger/loans`, en la página de la
  cuenta). `lib/payoff.ts` cuenta mes a mes desde el último saldo: el
  interés del mes primero y el resto a capital, los centavos del redondeo en
  la última cuota. Lo pagado de intereses sale de `principal` en los
  movimientos del préstamo. Una deuda con plan de cuotas usa su tasa y su
  cuota, y la paga toda otra persona. La página de la cuenta importa
  `LoanPlanSection` por su ruta, no por `@/features/loans`, que importa
  `@/features/accounts` y cerraría un ciclo.
- *Tu sueldo* y *Salario de Navidad y otros pagos* (`features/salary`, en
  Presupuesto) salen de los volantes de pago importados
  (`/ledger/payslips`) y de lo que el usuario dice de su sueldo
  (`/ledger/salary`: sueldos a mano con sus descuentos, fecha de ingreso y
  los pagos extra que describe). `lib/salary.ts` arma el sueldo bruto de
  cada mes: el de los volantes en un mes que cubren entero (tantos pagos de
  sueldo como el mes más completo), si no el puesto a mano desde su mes, si
  no el del mes conocido más cercano; un sueldo puesto a mano trae los
  descuentos que el usuario dio y los demás por ley (`lib/tax.ts`).
  `lib/yearEnd.ts` estima el salario de Navidad (la doceava parte del año) y
  cada pago extra como lo describe el usuario: días de sueldo (entre 23.83,
  45 o 60 por antigüedad), sueldos o un monto, sobre el promedio del año o
  el sueldo de su mes, con el ISR por la escala de la DGII de 2026, un
  porcentaje o ninguno. Un volante no es un movimiento: su neto ya está en
  el libro.
- *Configuración → Respaldos* (`features/backup`) activa los respaldos
  cifrados de domfin-api en una carpeta de nube (`/backup/*`), los corre y
  restaura uno, aquí o en otra computadora. Restaurar cambia todo lo que la
  API tiene: la app vuelve a pedir el libro, los activos, las cuentas, el
  presupuesto, los préstamos y el sueldo, y las
  tarjetas de Configuración se montan de nuevo (`useRestored`). La clave de
  recuperación se muestra una vez; en la web se puede copiar, y en el
  teléfono se selecciona.
- En el iPhone, los respaldos no piden nada (`features/backup/api/cloud.ts`):
  van a la carpeta de la app en iCloud Drive (`iCloud.com.powky.domfin`, que
  se ve en *Archivos*), y la clave, al llavero de iCloud, así que en un iPhone
  nuevo se restaura sin escribir nada. La clave se guarda en el llavero antes
  de que un respaldo la necesite, y ninguna reemplaza a otra: un iPhone nuevo
  puede hacer la suya antes de que el llavero le traiga la vieja, así que se
  prueban todas. Si iCloud ya tiene respaldos y el llavero no
  tiene su clave, la app la pide (`BackupUnlock`) en vez de empezar otra. El
  respaldo que toca se hace al salir de la app
  (`OnAppEntersBackground` en el módulo), si algo cambió o pasó un día,
  porque iOS la puede parar segundos después. En Android todavía no hay
  respaldos automáticos; en los dos se restaura uno de otro lado eligiendo
  sus archivos.
- El *Bloqueo* (`features/lock`, en *Configuración*, solo en el teléfono)
  pide Face ID, Touch ID o el código para abrir Domfin, y otra vez al volver:
  enseguida o después de 1, 5 o 15 minutos. Se guarda en el dispositivo, no en
  la base ni en los respaldos. `LockGate` envuelve toda la app en
  `app/_layout.tsx`: nada se monta antes del primer desbloqueo; después, la app
  sigue montada (nadie pierde lo que escribía) pero invisible, tapada por
  `LockScreen`, que se ve igual que la pantalla de carga. Cuándo se bloquea y
  cuándo pregunta está en `lib/lock.ts`, sin React Native y con pruebas. Un
  teléfono al que le quitaron el código no deja a nadie afuera. El tiempo
  fuera se cuenta con el reloj del dispositivo que nadie puede cambiar
  (`deviceClock`), no con la hora. En Android, lo que sale de la app para
  volver (el selector de archivos) va dentro de `runErrand`, para que no la
  bloquee.
- La clave de los respaldos vive en el llavero, que sobrevive a borrar la app:
  usarla para restaurar, o verla, pasa por `confirmOwner` (Face ID o el
  código), con el bloqueo puesto o no. Si no, bastaría con borrar Domfin e
  instalarla otra vez para saltárselo. Lo que abra algo con esa clave va
  detrás de lo mismo.
- Con o sin bloqueo, los montos no se ven en el selector de apps. En el iPhone
  los tapa una ventana nativa con la pantalla de carga
  (`modules/domfin-engine/ios/PrivacyCover.swift`) cada vez que la app deja de
  estar al frente: iOS le toma la foto justo al salir, y JavaScript puede
  llegar tarde. En Android 13 o más nuevo, la tarjeta sale en blanco; antes no
  se puede sin bloquear también las capturas de pantalla.
- Los periodos van de enero de hace tres años al mes en curso (`LEDGER_MONTHS`
  en `src/lib/period.ts`). Las pantallas abren en el año en curso o, mientras
  tenga menos de seis meses, en los últimos seis (`openingPreset`): los estados
  llegan después del mes que cubren, y en enero el año solo no tiene nada.
- La tasa de cambio viene de `GET /rates/usd-dop`. Los ingresos, gastos,
  inversiones y pagos en otra moneda se suman con el valor de cada movimiento
  a la tasa del BCRD de su fecha (`amounts` del libro, `valueInDisplay`): lo
  que entra a la tasa de compra y lo que sale a la de venta. Los saldos van a
  la tasa de hoy.

domfin-api solo acepta los pedidos con datos del banco desde la misma
computadora (web o simulador).

Las versiones nuevas: en la web, domfin-api pregunta a GitHub por los releases
(`GET /updates`) y `features/updates` muestra el aviso en la barra lateral,
en *Más* y en *Configuración → Acerca de Domfin*. En el teléfono actualiza la
tienda, así que nadie pregunta: ahí esa tarjeta lleva a la política de
privacidad (`/privacy`, la misma de [PRIVACY.md](../../PRIVACY.md)), a la
ayuda y al código. La versión de la app es la de `app.json`.

Publicar en la App Store: [app-store.md](app-store.md).

## Cuando algo falla

`features/errors`: cada página dice qué pasó y qué hacer. Abajo, plegados, van
los detalles para reportarlo (`lib/report.ts`): la versión, el sistema, el
error y el comienzo de su pila, con los montos y los números largos del
mensaje tapados. Solo salen de la app si el usuario los comparte o, en la web,
los copia.

- **Una pantalla**: cada ruta de `app/(app)/` exporta el `ErrorBoundary` de
  `@/features/errors`, y la navegación se queda. `npm test` falla si a una le
  falta.
- **Toda la app**: `AppErrorBoundary`, en el layout raíz. Solo usa vistas de
  React Native, el tema y los textos, porque lo roto puede ser cualquier otra
  cosa.
- **Una excepción fuera de lo que se dibuja** (un `onPress`, un temporizador):
  en una release de iOS o Android llega a esa misma página, en vez de cerrar la
  app. `lib/uncaught.ts` va antes del manejador de React Native, y
  `<Uncaught />` la lanza otra vez al dibujar. Lo que falla antes de la primera
  pantalla sigue hacia React Native. Al desarrollar queda LogBox.
- **Los datos no abren**: si las cuentas o el libro no cargan, `StoreGate`
  pregunta a `POST /store/check` y muestra el motivo en lugar de la app. Si el
  problema es el archivo, ofrece empezar con uno vacío (`POST /store/replace`),
  que deja el otro apartado. Una base dañada que todavía carga las dos cosas no
  tapa la app, y restaurar un respaldo la repara.
  En la web, sin domfin-api o con una sin `/store`, queda el aviso de siempre.
- **Un enlace a nada**: `app/+not-found.tsx`.

Para verlas mientras desarrollas: `__failApp()` y `__failStore('damaged')` en la
consola (también `newer`, `no_space`, `failed` y `engine`). Al subir React
Native, revisa que las excepciones sigan llegando a `ErrorUtils`
(`ReactCommon/jserrorhandler/JsErrorHandler.cpp`).

## Íconos y pantalla de carga

Todos salen del logo (`LogoMark` en `src/components/brand/Logo.tsx`) con
`scripts/icons.sh`, que los dibuja con `rsvg-convert` (librsvg) e
ImageMagick:

| Archivo | Para qué | Cómo es |
| --- | --- | --- |
| `assets/icon.png` | iOS, y Android antes de los íconos adaptativos | 1024 px, naranja de borde a borde (el sistema redondea las esquinas) y la D del tamaño que tiene en el logo. Sin transparencia, como pide Apple. |
| `assets/android-icon-foreground.png` | La capa de adelante del ícono adaptativo | La D blanca en 108 dp, de los que se ven los 72 del medio; queda dentro de la zona segura de 66. El fondo es el `backgroundColor` naranja de `app.json`. |
| `assets/android-icon-monochrome.png` | El ícono temático de Android 13 | La misma D: Android la pinta con los colores del tema. |
| `assets/splash-icon.png` | La pantalla de carga (`expo-splash-screen`) | El logo, con sus esquinas dentro del círculo de los dos tercios del medio (Android 12 recorta a ese círculo), sobre el fondo de la app (`#F7F6F3`, y `#121110` con el modo oscuro del dispositivo), a 200 de ancho. |
| `public/favicon.ico` | La pestaña del navegador | El logo en 32 y 48 px, y en 16 dibujado sobre su propia cuadrícula: la D más grande y su asta de dos píxeles enteros, porque el logo reducido se ve borroso. |
| `public/apple-touch-icon.png` | La web en la pantalla de inicio del iPhone o en el Dock de la Mac | 180 px, naranja de borde a borde, como el ícono de iOS. |
| `public/icon-192.png`, `icon-512.png` y `icon-maskable.png` | La web instalada desde Chrome (`public/manifest.json`) | El logo con sus esquinas redondeadas; el `maskable`, naranja de borde a borde, con la D dentro del círculo que se ve en cualquier forma. |

`public/index.html` los enlaza, junto con el manifiesto y la descripción de la
página. Fuera de la app, `docs/images/social-preview.png` (1280×640) es la
vista previa del repositorio cuando se comparte su enlace: se sube a mano en
GitHub, en *Settings → General → Social preview*.

La pantalla de carga sigue hasta que el layout raíz tiene las fuentes, el
idioma, la moneda, la preferencia de montos y si la app abre bloqueada;
después `_layout.tsx` la esconde. Si cambia el tamaño del logo ahí, cambia
también el de `LockScreen`, que la continúa. Los íconos y la pantalla de carga cambian con un development build
nuevo; los de la web, al recargarla.

## Arquitectura

```
src/
  app/                    Rutas (Expo Router). Solo composición, sin lógica.
    _layout.tsx           Fuentes, pantalla de carga, SafeArea, Stack raíz
    (app)/_layout.tsx     AppShell: sidebar (md+) o tab bar (móvil)
    (app)/cash-flow.tsx   Cada ruta monta la pantalla de su feature
  features/<feature>/     Un módulo por dominio (cash-flow, transactions, ...)
    api/                  Hooks de datos (domfin-api)
    components/           Pantalla y componentes propios del feature
    lib/                  Lógica pura (p. ej. layout del Sankey)
    types.ts              Tipos del dominio
    index.ts              API pública del feature
  components/
    ui/                   Primitivas del design system (Text, Card, SegmentedControl, ...)
    motion/               Animaciones: entradas escalonadas, odómetro, indicadores, reduce motion
    navigation/           AppShell, Sidebar, BottomTabBar y config de navegación
    brand/                Logo (de él salen los íconos: scripts/icons.sh)
  theme/
    tokens/               Tokens crudos: palette, spacing, radius, typography, layout, motion, elevation
    themes.ts             Tokens semánticos (colors.text.primary, colors.accent.subtle, ...), claros y oscuros
    appearance.ts         Sistema, claro u oscuro: la preferencia y cómo se aplica
    breakpoints.ts        xs 0 · sm 576 · md 768 · lg 1024 · xl 1280
    unistyles.ts          StyleSheet.configure + tipos
  services/api/           Cliente HTTP compartido
  i18n/                   Idiomas con i18next: diccionarios en/ y es/ por feature, el idioma
                          del sistema o el guardado en Configuración, y el locale de formatos
  lib/                    Utilidades (formato de moneda, porcentajes y fechas en el locale,
                          meses de los periodos)
```

### Reglas

- Los componentes solo leen tokens semánticos del tema (`theme.colors.*`,
  `theme.space[*]`, `theme.radius.*`, `theme.font.*`); nunca hex ni números mágicos.
- Responsive con breakpoints de Unistyles dentro de los estilos para tamaños,
  espacios y direcciones (`gap: { xs: …, md: … }`), sin re-renders. Para
  mostrar algo solo en el celular o solo en pantallas anchas, elige la
  versión con `usePhoneLayout()` (de `@/theme`; `rt.breakpoint` para otro
  corte) y dibuja solo esa. Nunca `display: 'none'` por breakpoint: en las
  compilaciones de prueba, React Native se cierra cuando cambian las vistas
  de alrededor (facebook/react-native#52349), incluso al arrancar. Una lista
  llama al hook una vez y pasa `phone` a sus filas.
- Decorados dentro de un botón (un ícono, un logo) van con
  `pointerEvents="none"`, para que el toque sea del botón: en Android, el SVG
  de un ícono puede quedárselo.
- Cada color tiene su versión clara y oscura (ver *Temas*): un token nuevo va
  en los dos temas.
- Las pantallas consumen datos solo vía hooks en `features/<feature>/api`.
- Ningún texto visible se escribe en los componentes: va como clave en
  `src/i18n/locales/en/<feature>.ts` y su traducción en `es/` (TypeScript exige que el
  español tenga todas las claves). Español neutro latinoamericano, de "tú". Los nombres
  que vienen de los datos (comercios, cuentas, notas) no se traducen. domfin-api nombra
  sus categorías en español; en inglés se traducen por id con `categoryLabel` y
  `groupLabel` (`src/i18n/locales/en/categories.ts`).
- En iOS y Android, Domfin corre dentro de la app: no hay domfin-api que
  arrancar ni computadora. Los textos que hablan de ellas (como "¿Está corriendo
  domfin-api?" o "en esta computadora") tienen su versión del teléfono en
  `src/i18n/locales/en/phone.ts` y `es/phone.ts`, que reemplaza a la de la web cuando
  la app lleva el motor adentro. `phone.test.ts` falla si un texto que se ve en el
  teléfono nombra domfin-api, la computadora o la terminal.
- Montos y fechas siempre con `src/lib/format.ts` y `src/lib/dates.ts`, que usan el
  idioma de la app con la región del dispositivo (es-US, es-DO...). Nunca `'en-US'` fijo.
- Dentro de `<Link asChild>` usar `Touchable` (de `components/ui`), porque el
  Slot de Expo Router no acepta arrays de estilos.

### Temas: claro y oscuro

- `src/theme/themes.ts` da a cada token semántico su color en el tema claro y
  en el oscuro. El oscuro usa grises cálidos, con las tarjetas más claras que
  el fondo, y conserva el naranja de la marca: sobre él, las etiquetas y las
  marcas van oscuras, y el texto naranja es un tono más claro. Los gráficos y
  los avatares de marca tienen los mismos colores en los dos temas, salvo los
  pocos que no se leían sobre el fondo oscuro. El logo no cambia
  (`colors.brand`).
- *Configuración → Apariencia* elige Sistema, Claro u Oscuro, y se guarda en
  el dispositivo (`src/theme/appearance.ts`). Con Sistema, la app sigue el
  modo del dispositivo y cambia con él aunque esté abierta. En iOS y Android,
  lo que el sistema dibuja dentro de la app (el teclado en iOS, las barras de
  desplazamiento) sigue el tema elegido (`Appearance.setColorScheme`). La app
  elige el tema y Unistyles lo pone con `setTheme`, sin `adaptiveThemes`.
- `npm test` (`scripts/test.mjs`) corre los `*.test.ts` de `src` con el
  corredor de pruebas de Node, que lee TypeScript solo (22.18 o más nuevo):
  es para lo que no tiene pantalla, así que esos archivos no importan nada
  de React Native. Corre en CI.
- `npm run contrast` (`scripts/contrast.mjs`) revisa que lo que la app pone
  junto se lea en los dos temas, con los mínimos de WCAG 2.2 AA: 4.5:1 el
  texto; 3:1 los íconos, los gráficos y el borde de los controles. Un token
  nuevo que sea texto o ícono va también en su lista de pares. El tema claro
  es anterior a esta revisión y tiene pares por debajo (`pendingInLight`, con
  el contraste de hoy, que no puede bajar). Corre en CI.
- En la web, Unistyles cambia los colores del tema por variables CSS dentro de
  `StyleSheet.create`, así que ahí no se puede operar con ellos (agregarles
  transparencia, compararlos). Para eso `useUnistyles()` da los valores
  reales, como en el Sankey. Por lo mismo las sombras (`elevation`, en
  `tokens/`) están fuera del tema: una variable no acepta la opacidad de la
  sombra.
- El fondo de cada tema está también en `app.json` (la pantalla de carga y su
  variante oscura) y en `public/index.html` (lo que pinta la web mientras
  carga la app): si cambia, cámbialo ahí.

### Monedas

- Cada cuenta tiene moneda (`DOP` o `USD`), y sus transacciones y préstamos
  la heredan. Filas y páginas de una cuenta, transacción o préstamo muestran
  su propia moneda; totales y gráficos que mezclan monedas usan la moneda de
  visualización (RD$ por defecto) que se elige en Configuración.
- Los montos se formatean con `formatCurrency(amount, currency?)`, que escribe
  `RD$` o `US$` (Intl solo lo hace con es-DO). Sin `currency`, usa la de
  visualización; el componente que lo haga debe suscribirse con
  `useDisplayCurrency()` o `useConverter()` para cambiar cuando se elige otra.
- Para convertir, los hooks de datos usan `useConverter()` de
  `features/currency`: toma la tasa de domfin-api (`GET /rates/usd-dop`, tasa
  de referencia del BCRD) y convierte al promedio de compra y venta. Si la API
  no responde, usa la última tasa conocida (la última respuesta se guarda en
  el dispositivo) y lo indica.
- Ingresos, gastos e inversiones se suman movimiento por movimiento con su
  valor a la tasa del BCRD de su fecha, que da domfin-api (`amounts`): lo que
  entra a la tasa de compra y lo que sale a la de venta (`valueInDisplay` de
  `features/currency`, `monthlyValues` de `features/ledger`). Así un mes
  cerrado no cambia con la tasa de hoy. Los saldos (Cuentas, Patrimonio neto)
  sí van a la tasa de hoy.
- El ojito de cada encabezado (`AmountsToggle`) tapa los montos:
  `src/lib/privacy.ts` guarda la preferencia y `Text` (y `Odometer`) cambian
  por x los dígitos que van junto a `RD$` o `US$`. Un texto público, como la
  tasa de cambio, lleva `revealAmounts`.

### Animaciones

Con Reanimated, en web y nativo. Duraciones, curvas y resortes salen de
`theme.motion` (`src/theme/tokens/motion.ts`); nada de números sueltos.

- **Pantallas**: `Screen` entra con un fundido y un deslizamiento corto: desde
  la derecha al avanzar (un detalle, una sección más abajo en la navegación) y
  desde la izquierda al volver. La dirección sale de `navDirection`.
- **Tarjetas**: `Card`, `StatCard` y `Reveal` suben en orden de lectura cuando
  abre la pantalla. Lo que monta después aparece sin animación.
- **Selección**: tab bar, sidebar y `SegmentedControl` usan `useSlidingIndicator`.
- **Números**: `StatCard` pinta su valor con `Odometer`; los dígitos ruedan al
  cambiar de periodo.
- **Gráficos**: se dibujan la primera vez y después se transforman hacia los
  datos nuevos (líneas, barras, dona, Sankey, barras de progreso). Las líneas
  y el Sankey aparecen de izquierda a derecha con `Wipe`, que recorta con una
  vista y no con un `ClipPath` animado dentro del SVG: Android no vuelve a
  pintar un `ClipPath` que cambia y la gráfica se quedaba vacía.
- **Reduce motion**: `useReducedMotion()` (de `components/motion`) sigue el
  ajuste del sistema en vivo. Con él activo nada se mueve: fundidos cortos y los
  valores saltan. Para probarlo en web: `__setReducedMotion(true)` en la consola.
