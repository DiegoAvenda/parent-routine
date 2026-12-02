# Parent Routine

PWA para gestionar las rutinas de **hijos y mascotas** y mantenerlas sincronizadas entre los **dos padres/cuidadores**, con notificaciones push reales y registro de quién completó cada actividad.

## Stack

| Capa | Tecnología |
| --- | --- |
| Frontend | React 19 + TypeScript + Vite + Tailwind CSS 4 + TanStack Query + Zustand |
| Backend | Node.js + Express + TypeScript + `node-cron` + `web-push` |
| Base de datos | MongoDB (driver oficial, tipado estricto) |
| Auth | Better Auth + `mongodbAdapter` + Google OAuth |
| Tiempo real | Server-Sent Events (`/api/sync/stream`) |

## Estructura

```
parent-routine/
├── client/                 # React + Vite + PWA
│   ├── public/
│   │   ├── manifest.json
│   │   ├── sw.js           # Service Worker (push + "✓ Ya lo hice")
│   │   └── icons/          # PNG generados por script
│   └── src/
│       ├── components/     # Hoy, Familia, Historial, modales…
│       ├── hooks/          # useSyncStream (SSE)
│       ├── store/          # Zustand: UI state y toasts
│       └── lib/            # api, auth, push, fechas, tipos
└── server/
    └── src/
        ├── auth.ts         # Better Auth + hook que crea el hogar
        ├── db.ts           # conexión e índices
        ├── scheduler.ts    # cron cada minuto + envío push
        ├── events.ts       # hub SSE por hogar
        └── routes/         # household, routines, today, history, push, sync
```

## Requisitos

- Node.js 20+ (probado con Node 22)
- MongoDB local o MongoDB Atlas
- Un proyecto de Google Cloud con OAuth 2.0
- HTTPS (o `localhost`) para instalar la PWA y usar push

## 1. Instalación

```bash
git clone <tu-repo> parent-routine
cd parent-routine
npm install
npm run install:all
```

## 2. Variables de entorno

Copia los ejemplos y complétalos:

```bash
# Linux/macOS
cp server/.env.example server/.env
cp client/.env.example client/.env
# Windows PowerShell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
```

### `server/.env`

| Variable | Descripción |
| --- | --- |
| `MONGODB_URI` | Cadena de MongoDB. El nombre de la base sale del path, p. ej. `mongodb://127.0.0.1:27017/parent-routine` |
| `BETTER_AUTH_SECRET` | Secreto de 32+ caracteres. Genera uno con `openssl rand -hex 32` |
| `BETTER_AUTH_URL` | URL pública del backend (sin slash final) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Credenciales OAuth de Google |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Llaves para Web Push |
| `VAPID_SUBJECT` | `mailto:` de contacto para Web Push |
| `CLIENT_URL` | Origen del frontend (CORS + trustedOrigins) |
| `PUBLIC_URL` | URL del backend incluida en el payload de las notificaciones |
| `PORT` | Puerto del API (por defecto `4000`) |

### `client/.env`

```env
VITE_API_URL=http://localhost:4000
```

## 3. Google OAuth

En [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services → Credentials → Create Credentials → OAuth client ID (Web)**:

- **Authorized JavaScript origin:** `http://localhost:5173`
- **Authorized redirect URI:** `http://localhost:4000/api/auth/callback/google`

Copia el Client ID y el Client Secret a `server/.env`.

## 4. Llaves VAPID

```bash
npm run vapid
```

Copia la clave pública y privada a `server/.env`. Sin ellas la app funciona, pero el cron no envía push (lo avisa por consola y el botón de avisos muestra el error).

## 5. Levantar en desarrollo

```bash
npm run dev
```

- Cliente: http://localhost:5173
- API: http://localhost:4000
- Health check: http://localhost:4000/api/health

También puedes arrancar cada servicio por separado:

```bash
npm --prefix server run dev
npm --prefix client run dev
```

## 6. Probar la PWA en el móvil

El service worker y las notificaciones push requieren **contexto seguro**: `localhost` o HTTPS.

### Opción A — Túnel HTTPS (recomendado)

```bash
# con ngrok
ngrok http 5173
# o con cloudflared
cloudflared tunnel --url http://localhost:5173
```

Ajusta las URLs para que todo apunte al túnel:

1. `client/.env` → `VITE_API_URL=https://<tu-api>.ngrok-free.app`
2. `server/.env`:
   - `BETTER_AUTH_URL=https://<tu-api>.ngrok-free.app`
   - `PUBLIC_URL=https://<tu-api>.ngrok-free.app`
   - `CLIENT_URL=https://<tu-cliente>.ngrok-free.app`
3. En Google Cloud agrega el redirect URI `https://<tu-api>.ngrok-free.app/api/auth/callback/google`.
4. Reinicia ambos servicios.

### Opción B — Red local (misma Wi-Fi)

1. Averigua la IP local (p. ej. `192.168.1.50`).
2. `server/.env`: `CLIENT_URL=http://192.168.1.50:5173`, `BETTER_AUTH_URL=http://192.168.1.50:4000`, `PUBLIC_URL=http://192.168.1.50:4000`.
3. `client/.env`: `VITE_API_URL=http://192.168.1.50:4000`.
4. Sirve el cliente con HTTPS (por ejemplo `vite --host` detrás de un proxy TLS) o usa un túnel; **sin HTTPS el móvil no permitirá instalar la PWA ni suscribir push**.

### Instalar en Android

1. Abre la URL HTTPS en Chrome.
2. Menú ⋮ → **Instalar aplicación** / **Añadir a pantalla de inicio**.
3. Abre la app instalada y pulsa **🔕 Activar avisos**.

### Instalar en iPhone/iPad

1. Abre la URL en **Safari**.
2. Compartir → **Añadir a pantalla de inicio**.
3. Abre la app desde el icono (iOS 16.4+ exige abrirla como PWA para permitir push) y pulsa **🔕 Activar avisos**.

## 7. Cómo probar las notificaciones

- **Prueba inmediata:** Familia → Notificaciones → **Enviar notificación de prueba**. Llega a todos los dispositivos suscritos del hogar.
- **Cron real:** el job corre cada minuto y compara `scheduledTime` con la hora local del hogar (según su `timezone`). Para probarlo sin esperar: crea una rutina con la hora del siguiente minuto, deja la app cerrada en el móvil y espera el aviso.
- El push incluye el botón **“✓ Ya lo hice”**: marca la rutina desde la pantalla bloqueada (envía el toggle autenticado) y, si el fetch falla, abre la app con `?complete=<routineId>`.
- Las suscripciones que devuelven **404/410** se eliminan automáticamente de `push_subscriptions`.

## 8. Flujo de vinculación de cuidadores

1. Al iniciar sesión con Google, el hook `databaseHooks.user.create.after` crea un hogar con un `inviteCode` de 6 caracteres.
2. El Padre A comparte el código (Familia → Vincular pareja).
3. El Padre B lo ingresa en **“¿Te invitaron? Ingresa el código”**.
4. Sus rutinas, integrantes, bitácoras y suscripciones se migran al hogar compartido y el hogar individual se elimina.

## 9. Modelo de datos

- `households`: nombre, `inviteCode` único, `memberUserIds`, `timezone`, `subjects[]` (hijos/mascotas con color).
- `routines`: actividad, sujeto (`null` = general), categoría, bloque horario, `scheduledTime` (`HH:mm`), `intervalDays`, `isActive`, `startDate`.
- `daily_logs`: un documento por `{ householdId, dateStr }` con `completions[]` (autor y hora).
- `push_subscriptions`: una por dispositivo, índice único en `subscription.endpoint`.
- Colecciones de Better Auth: `user`, `session`, `account`, `verification`.

## 10. Endpoints principales

| Método | Ruta | Uso |
| --- | --- | --- |
| `GET` | `/api/household/me` | Hogar, integrantes y miembros |
| `POST` | `/api/household/join` | Unirse con código (migra datos) |
| `POST/PATCH/DELETE` | `/api/household/subjects` | Hijos y mascotas |
| `GET/POST/PATCH/DELETE` | `/api/routines` | CRUD de rutinas |
| `POST` | `/api/routines/bulk` | Activación rápida en lote |
| `GET` | `/api/today?dateStr=YYYY-MM-DD` | Rutinas del día + autoría |
| `POST` | `/api/today/toggle` | Marcar/desmarcar con autor |
| `GET` | `/api/history?days=30` | Cumplimiento 7/30 días |
| `GET` | `/api/sync/stream` | SSE en vivo por hogar |
| `GET` | `/api/push/public-key` | Clave VAPID pública |
| `POST` | `/api/push/subscribe` | Registrar dispositivo |
| `POST` | `/api/push/test` | Notificación de prueba |

## 11. Arquitectura de estado

La app separa deliberadamente **estado del servidor** y **estado de interfaz**:

| Tipo de estado | Herramienta | Ejemplos |
| --- | --- | --- |
| Server state | **TanStack Query** | hogar, rutinas, vista Hoy, historial, plantillas |
| UI state | **Zustand** (`persist`) | tema oscuro, filtro por integrante, pestaña activa, toasts, estado SSE |
| Navegación compartible | URL | `?tab=family`, `?complete=<routineId>&date=YYYY-MM-DD` |

- `client/src/store/uiStore.ts` guarda preferencias con el middleware `persist` (`parent-routine-ui`); solo se serializan `dark` y `subjectFilter`. El tema se aplica antes de montar React con un pequeño script en `index.html` para evitar el flash.
- `client/src/store/toastStore.ts` reemplaza el Context de toasts: cualquier componente llama `useToast()` y una única instancia de `<Toaster />` renderiza la cola.
- El estado del canal SSE se publica en `uiStore` para que el header lo consuma sin prop drilling.
- **No** se duplica el server state en Zustand: TanStack Query sigue siendo la única fuente de verdad para los datos de la API (caché, invalidación, refetch y mutaciones optimistas).
- En desarrollo, `@tanstack/react-query-devtools` está disponible desde el icono flotante.

## 12. Producción

```bash
npm run build
npm --prefix server start
```

- Sirve `client/dist` desde un hosting estático (Vercel, Netlify, Nginx) con HTTPS.
- Configura `CLIENT_URL`, `BETTER_AUTH_URL` y `PUBLIC_URL` con los dominios reales.
- Con dominios distintos, las cookies usan `SameSite=None; Secure` automáticamente (`NODE_ENV=production`).
- Añade el redirect URI de producción en Google Cloud.

## Scripts útiles

| Comando | Acción |
| --- | --- |
| `npm run dev` | Servidor + cliente en paralelo |
| `npm run build` | Compila server y client |
| `npm run typecheck` | TypeScript estricto en ambos |
| `npm run vapid` | Genera llaves VAPID |
| `npm run icons` | Regenera los iconos PNG de la PWA |

## Notas de diseño

- **Zona horaria por hogar:** fechas y horas se calculan con `Intl.DateTimeFormat` sobre el `timezone` del hogar (por defecto `America/Mexico_City`), nunca con la hora del servidor.
- **Intervalos:** una rutina con `intervalDays: 15` solo aparece y notifica cuando `(hoy − startDate) % 15 === 0`.
- **Actualización optimista:** al tocar una tarjeta, la UI se actualiza al instante y se revierte si el API falla; luego se invalida la caché.
- **SSE:** cada toggle emite `routine-toggled` al resto de dispositivos del hogar, que refrescan “Hoy” e “Historial” sin recargar.
- **Modo oscuro:** se guarda en `localStorage` y respeta la preferencia del sistema la primera vez.
