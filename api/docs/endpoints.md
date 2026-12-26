# Endpoints de domfin-api

La API escucha en `http://localhost:8080` (`PORT` lo cambia). Los endpoints
con datos del banco (`/statements/*`, `/accounts`, `/ledger/*`) solo
responden a esta computadora y a páginas servidas desde `localhost`, nunca a
otros equipos de la red ni a otros sitios abiertos en el navegador. Los
públicos (`/health`, `/rates/usd-dop`, `/updates`) no tienen datos tuyos.

## `GET /rates/usd-dop`

Tasa de cambio de referencia del dólar (mercado spot) que publica el Banco
Central de la República Dominicana, en pesos por dólar:

```json
{
  "base": "USD",
  "quote": "DOP",
  "date": "2026-09-28",
  "buy": 59.2669,
  "sell": 59.5577,
  "source": "Banco Central de la República Dominicana",
  "sourceUrl": "https://cdn.bancentral.gov.do/documents/estadisticas/mercado-cambiario/documents/TASA_DOLAR_REFERENCIA_MC.xlsx",
  "fetchedAt": "2026-09-29T05:12:35Z",
  "stale": false
}
```

- `buy` es la tasa de compra y `sell` la de venta; `date` es el día hábil al
  que corresponden.
- La fuente es el Excel de la serie diaria que el BCRD enlaza en
  [Mercado cambiario](https://www.bancentral.gov.do/a/d/2538-mercado-cambiario)
  y actualiza cada día hábil antes de las 6:30 p. m.
- Caché diaria: la API descarga la serie una vez por publicación (después de
  las 6:30 p. m., hora de Santo Domingo) y guarda la tasa en
  `$DOMFIN_CACHE_DIR/usd-dop.json` (por defecto `~/Library/Caches/domfin-api`
  en macOS). Si a esa hora aún no sale la del día, vuelve a mirar cada hora.
- Si el BCRD no responde, devuelve la última tasa guardada con `stale: true`
  y espera 5 minutos antes de reintentar. Sin ninguna tasa guardada responde
  `503`.
- La caché guarda la serie diaria completa (desde 1991): con ella se
  convierten los pagos a un activo a la tasa de su fecha.

## `POST /statements/import`

Importa estados de cuenta en PDF (ver [estados-de-cuenta.md](estados-de-cuenta.md)).
Recibe un formulario `multipart/form-data` con uno o más archivos en `files`
(hasta 128 MB en total), PDF o .zip con PDF en sus carpetas, y responde qué
pasó con cada PDF:

```json
{
  "results": [
    {
      "file": "estado.pdf",
      "status": "added",
      "account": { "kind": "credit_card", "institution": "popular", "name": "Contigo", "brand": "Mastercard", "product": "MC CONTIGO", "last4": "1234" },
      "date": "2026-01-28",
      "sections": [{ "currency": "DOP", "transactions": 60 }, { "currency": "USD", "transactions": 11 }]
    },
    { "file": "otro.pdf", "status": "skipped", "reason": "unsupported" }
  ]
}
```

- `status`: `added`, `replaced` (había un estado de esa tarjeta y fecha de
  corte con otro contenido), `unchanged` (ya estaba), `skipped` (no es un
  estado que sepa leer) o `failed`, con `reason` `missing_password`,
  `wrong_password`, `unreadable` o `not_saved` y el error en `detail`.
- Cada PDF de un .zip trae como `file` su ruta adentro
  (`estados.zip/tarjeta/enero.pdf`), también los de un .zip dentro de otro;
  lo que no es PDF no aparece. El .zip mismo solo tiene resultado cuando no
  da ninguno: `skipped` con `reason` `empty_archive` (no trae PDF), o
  `failed` con `encrypted_archive` (tiene contraseña) o `unreadable`.
- `date` es la fecha de corte de una tarjeta, o el día en que se generó el
  historial de un préstamo (`kind: "loan"`), que además trae `from`, su
  primer movimiento. `issues` lista, en español, lo que no cuadró.
- Un volante de pago trae, en vez de `account`, `payslip`: `{"employer",
  "income", "deductions", "net"}` en centavos, y `date` es la fecha de la
  nómina. No agrega movimientos.

## `GET /statements/coverage`

Los meses importados de cada cuenta, del primero al último, con `status`
`ok`, `review` (importado con problemas, en `issues`) o `missing`:

```json
{
  "accounts": [
    {
      "account": { "kind": "credit_card", "institution": "popular", "name": "Contigo", "brand": "Mastercard", "last4": "1234" },
      "months": [
        { "month": "2026-01", "status": "ok", "date": "2026-01-28", "sections": [{ "currency": "DOP", "transactions": 60 }] },
        { "month": "2026-02", "status": "missing" }
      ]
    }
  ]
}
```

Estos dos endpoints manejan datos del banco: solo responden a esta
computadora (la app web en desarrollo o un simulador) y a páginas servidas
desde `localhost`, nunca a otros equipos de la red ni a otros sitios abiertos
en el navegador.

## `/statements/password`

La contraseña con que se abren los PDF que la tienen (los estados de tarjeta
del Banco Popular). La app la guarda desde *Configuración*.

- `GET` dice si hay una: `{"saved": true, "environment": false}` (`environment`:
  si `STATEMENTS_PDF_PASSWORD` tiene una). Nunca devuelve la contraseña.
- `PUT` la guarda: `{"password": "..."}`. `DELETE` la olvida.
- En una computadora se guarda en la base local (solo legible por tu
  usuario). La guardada gana sobre `STATEMENTS_PDF_PASSWORD`, que queda como
  respaldo.
- En iOS y Android va al llavero del sistema (`importer.Vault`), nunca a la
  base ni a los respaldos. Si el llavero no la acepta, `PUT` y `DELETE`
  responden 500 con `password_failed` y todo queda como estaba. La que ya
  esté en la base, o la que traiga el respaldo de una computadora, pasa al
  llavero en lugar de la que haya, y se borra de los archivos de la base sin
  dejar rastro. Si el llavero no la acepta, sigue en la base, sirve igual y
  se intenta otra vez la próxima vez que se abra.

## `/accounts`

`GET /accounts` da las cuentas que salen de los estados importados y las que
agregas a mano (`"manual": true`), una por moneda (una tarjeta
que factura en pesos y dólares son dos), con su balance más reciente y el de
fin de cada mes del rango (`?from=2026-01&to=2026-09`; sin rango, los doce
meses hasta el último estado). Montos en centavos, como los imprime el banco:
lo que tiene una cuenta o un certificado, lo que se debe en una tarjeta o un
préstamo.

```json
{
  "accounts": [
    {
      "id": "popular:savings:1234:DOP",
      "institution": "popular",
      "kind": "savings",
      "name": "Ahorro Empleado",
      "last4": "1234",
      "currency": "DOP",
      "balance": 1229106,
      "asOf": "2026-09-21",
      "months": [{ "month": "2026-08", "balance": 1839662 }, { "month": "2026-09", "balance": 1229106 }]
    }
  ]
}
```

- `kind`: `savings`, `checking`, `credit_card` (con `creditLimit`), `loan` o
  `certificate`; `asOf` es la fecha del último estado o historial.
- El balance de un mes es el que queda después del último movimiento
  registrado hasta su fin; antes del primer estado de la cuenta es `null`.
- En una cuenta agregada a mano, el balance es el que dijiste más los
  movimientos que le agregaste después, y `asOf`, la fecha del último de los
  dos.
- Solo responde a esta computadora y a páginas servidas desde `localhost`.

Las cuentas a mano sirven para un banco cuyos estados Domfin no lee, o antes
del primer estado (ver *Cuentas agregadas a mano* en
[modelo-de-datos.md](modelo-de-datos.md)):

- `POST /accounts` `{"institution", "kind", "name", "last4"?, "currency",
  "balance", "date", "creditLimit"?}`: agrega una y responde `{"id"}`.
  `institution` es el id de un banco conocido (`popular`) o el nombre de
  cualquier otro; `kind`, `savings`, `checking` o `credit_card`; `currency`,
  `DOP` o `USD`; `balance`, en centavos, lo que tiene (o lo que debes en una
  tarjeta) el día `date`.
- `PUT /accounts/{id}` `{"name"?, "creditLimit"?, "balance"?, "date"}`: cambia
  lo que venga. Un balance nuevo cuenta desde `date`, con los movimientos que
  ya agregaste incluidos.
- `DELETE /accounts/{id}`: la borra con sus movimientos.

Los errores son `{"error": "<código>"}`: `invalid`, `exists` (ya hay una con
ese banco, tipo, últimos 4 y moneda) y `not_found` (también para las que
vienen de un estado, que no se cambian).

## `/demo`

Datos inventados para ver Domfin antes de traer los tuyos (`internal/demo`,
los mismos de `cmd/demo`), en una base aparte, `domfin-demo.db`, junto a la
tuya, que no se toca.

- `GET /demo`: `{"on": false}`.
- `PUT /demo` `{"on": true}`: los crea al día de hoy, y todos los endpoints
  con datos responden con ellos, también después de reiniciar. Con `false`,
  se borran y vuelven los tuyos.

Mientras están, importar estados, guardar la contraseña de los PDF y
`/backup` responden 409 con `{"error": "demo"}`: lo tuyo nunca cae en datos
que se van a borrar. Tampoco ven la contraseña del llavero de un teléfono.

## `/store`

Cómo está la base y qué hacer cuando no abre. Mientras tanto, la API sigue
corriendo y los endpoints con tus datos responden 503 con
`{"error": "store_unavailable"}`. Siempre habla de la tuya, también con los
datos de ejemplo puestos, y solo responde a esta computadora.

- `GET /store`: cómo estaba la última vez que se miró, `{"status": "ok"}` o:

  ```json
  { "status": "failed", "reason": "damaged", "detail": "migrate: file is not a database (26)" }
  ```

  `reason` es `newer` (la hizo un Domfin más nuevo: hay que actualizar este),
  `damaged` (SQLite no puede leerla, o no completa), `no_space` (no queda
  espacio en el disco) o `failed` (cualquier otra cosa). `detail` es el error
  tal como salió, para un reporte, sin la ruta del archivo.
- `POST /store/check`: mira otra vez y responde igual. Si no había abierto, la
  abre. Si está abierta, la lee completa (`PRAGMA quick_check`), y así
  encuentra un daño que no impide abrirla: en ese caso los demás endpoints
  siguen respondiendo con lo que se puede leer.
- `POST /store/replace`: aparta la que no abre, o la dañada, y empieza una
  vacía, donde se puede restaurar un respaldo. La anterior nunca se borra:
  queda en la misma carpeta como `domfin-unreadable-2026-10-01-093015.db`, con
  su `-wal` y su `-shm` si los tiene. Antes la mira otra vez: si está bien no
  la toca, y responde 409 con `{"error": "store_ok"}`; si lo que falta es
  espacio tampoco, y responde `no_space`.

## `/ledger/*`

El libro: las cuentas y movimientos de todos los estados importados, ya
clasificados como ingreso, gasto o transferencia, lo que los clasifica
(categorías, tus reglas y correcciones, y la configuración de nómina), los
activos que ningún estado muestra (un apartamento en plano, acciones), con
los movimientos que les pagan, el presupuesto (tus gastos fijos), la tasa y
la cuota de tus préstamos, tu sueldo (los volantes de pago y lo que dijiste
de él), lo que agregas a mano, lo que marcas como revisado u oculto, tu
efectivo (lo que sacas y en qué se fue) y el nombre de cada comercio. Como los
de estados de cuenta, solo responden a esta computadora. El modelo, las reglas
y cada endpoint están en [modelo-de-datos.md](modelo-de-datos.md).

## `/backup`

Respaldos cifrados de la base en una carpeta que elijas, normalmente la de tu
nube (iCloud Drive, Google Drive, Dropbox u OneDrive), que la app de
escritorio del servicio sube sola. Domfin nunca habla con el servicio. Como
los de estados de cuenta, solo responden a esta computadora.

- `GET /backup`: cómo van.

  ```json
  {
    "configured": true,
    "folder": "/Users/ana/Library/Mobile Documents/com~apple~CloudDocs/Domfin",
    "place": { "service": "icloud", "root": "/Users/ana/Library/Mobile Documents/com~apple~CloudDocs", "folder": "/Users/ana/Library/Mobile Documents/com~apple~CloudDocs/Domfin", "hasBackups": true },
    "automatic": true,
    "needsPassword": false,
    "available": true,
    "last": { "at": "2026-10-01T09:30:15-04:00", "file": "domfin-2026-10-01-093015.age", "bytes": 67585 },
    "backups": [{ "file": "domfin-2026-10-01-093015.age", "at": "2026-10-01T09:30:15-04:00", "bytes": 67585 }]
  }
  ```

  Si el último falló, `last.error` trae el código (como `folder_missing`).
  `available` dice si la carpeta está; `needsPassword`, si se restauró con la
  clave de recuperación desde una carpeta sin `domfin-clave.age` y falta
  elegir una contraseña.
- `GET /backup/places`: las carpetas de nube de esta computadora, con
  `service` (`icloud`, `google-drive`, `dropbox` u `onedrive`), `account` si
  la carpeta lo dice, `folder` (la de Domfin dentro) y `hasBackups`. En una
  Mac también sale la del iPhone, con `restoreOnly`: sirve para restaurar
  aquí sus respaldos, no para guardar los de la Mac.
- `POST /backup/setup` `{"folder", "password"}`: los activa. Con una clave
  nueva responde `{"recoveryKey": "AGE-SECRET-KEY-PQ-1…"}`, la única vez que
  sale; si la carpeta ya tiene respaldos, la contraseña tiene que abrirlos,
  se sigue usando su clave y responde `{"recoveryKey": ""}`. Con
  `"recoveryKey"` en vez de contraseña usa esa clave, que tiene que abrir los
  respaldos que ya haya; así los activa el iPhone, que la guarda en su
  llavero.
- `POST /backup/key`: una clave nueva, `{"recoveryKey"}`, para guardarla antes
  de activar los respaldos con ella. `POST /backup/key/check`
  `{"recoveryKey"}` responde 204 si es la que usan los respaldos de ahora, o
  `wrong_key`: un llavero puede tener varias.
- `POST /backup/run`: respalda ahora: `{"backup": {"file", "at", "bytes"}}`.
- `PUT /backup` `{"automatic"?, "folder"?}`: los automáticos y la carpeta.
  Responde como `GET /backup`.
- `PUT /backup/password` `{"password"` o `"recoveryKey", "newPassword"}`:
  cambia la contraseña; los respaldos no cambian.
- `GET /backup/files?folder=…`: los respaldos de una carpeta, del más nuevo
  al más viejo, y si tiene la clave (`hasKey`). `device` dice cuáles hizo un
  teléfono (`iphone` o `ipad`).
- `POST /backup/files` (formulario, campo `files`): los archivos de un
  respaldo elegidos a mano, para donde Domfin no puede abrir la carpeta (un
  teléfono). Los reconoce por su contenido, los guarda aparte y responde como
  `GET`, con la `folder` desde la que se restauran. Restaurar desde ahí no
  cambia dónde se guardan los respaldos de este dispositivo.
- `POST /backup/restore` `{"folder", "file", "password"` o `"recoveryKey"}`:
  reemplaza la base por la del respaldo sin reiniciar la API y deja una copia
  de la anterior junto a ella: `{"safetyCopy": "…/domfin-antes-de-restaurar-2026-10-01-101500.db"}`
  (quedan las últimas 3). También repara una base dañada: si no se puede
  copiar entera, deja sus archivos como están.
- `DELETE /backup`: los apaga. Los respaldos se quedan donde están.

Los errores son `{"error": "<código>"}`: `bad_folder` (la ruta no es
absoluta), `folder_missing`, `short_password` (menos de 10 caracteres),
`wrong_password`, `wrong_key`, `bad_recovery_key`, `no_key` (la carpeta no
tiene `domfin-clave.age`), `other_key` (la carpeta tiene respaldos con otra
clave), `bad_file`, `damaged`, `newer_version` y `not_configured`.

Cómo se cifran:

- Cada respaldo es una copia de la base (`VACUUM INTO`) comprimida con gzip
  y cifrada con [age](https://age-encryption.org) a una clave poscuántica
  (ML-KEM-768 + X25519) que Domfin crea al activarlos.
- La parte pública de la clave queda en la base, así que los automáticos no
  necesitan la contraseña. La privada va en `domfin-clave.age`, junto a los
  respaldos, cifrada con la contraseña (scrypt), y es también la clave de
  recuperación.
- Hay un respaldo al día y otro un minuto después de cada importación. Se
  guardan todos los del último día, el más nuevo de cada uno de los últimos
  7 días con respaldos y el de cada uno de los últimos 12 meses.
- Sin Domfin, con la clave de recuperación en `clave.txt`:
  `age -d -i clave.txt domfin-2026-10-01-093015.age | gunzip > domfin.db`.

## `GET /updates`

La versión de Domfin que corre y su último release en GitHub, para que la
app avise cuando hay uno nuevo:

```json
{ "version": "0.1.0", "latest": "0.2.0", "url": "https://github.com/powky/domfin/releases/tag/v0.2.0", "available": true }
```

- Le pregunta a GitHub como mucho dos veces al día, y solo por el
  repositorio de Domfin (`DOMFIN_REPO`). Sin releases no trae `latest`.
- La app y la API tienen la misma versión; la app también compara la suya
  con `latest`.
- Con `DOMFIN_UPDATE_CHECK=off` nunca le pregunta a GitHub: solo devuelve
  `version`.

## `GET /health`

Responde `ok`.
