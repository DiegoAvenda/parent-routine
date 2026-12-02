/* Service Worker de Parent Routine: PWA + notificaciones push. */

const SHELL_CACHE = 'parent-routine-shell-v1';
const CONFIG_CACHE = 'parent-routine-config-v1';
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/badge-72.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== SHELL_CACHE && key !== CONFIG_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

/* ── Configuración (URL del API para el botón "Ya lo hice") ─────────────── */

async function saveApiUrl(apiUrl) {
  const cache = await caches.open(CONFIG_CACHE);
  await cache.put(
    '/__api_url',
    new Response(apiUrl || '', { headers: { 'Content-Type': 'text/plain' } }),
  );
}

async function getApiUrl() {
  try {
    const cache = await caches.open(CONFIG_CACHE);
    const response = await cache.match('/__api_url');
    if (response) return (await response.text()) || '';
  } catch {
    // sin caché de configuración
  }
  return '';
}

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'config' && typeof data.apiUrl === 'string') {
    event.waitUntil(saveApiUrl(data.apiUrl));
  }
  if (data.type === 'skip-waiting') {
    self.skipWaiting();
  }
});

/* ── Push ───────────────────────────────────────────────────────────────── */

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {
      title: 'Parent Routine',
      body: event.data ? event.data.text() : 'Tienes una rutina pendiente.',
    };
  }

  const title = payload.title || 'Parent Routine';
  const options = {
    body: payload.body || 'Tienes una rutina pendiente.',
    icon: payload.icon || '/icons/icon-192.png',
    badge: payload.badge || '/icons/badge-72.png',
    tag: payload.tag || 'parent-routine',
    renotify: payload.renotify !== false,
    requireInteraction: Boolean(payload.requireInteraction),
    vibrate: payload.vibrate || [120, 60, 120],
    timestamp: payload.timestamp || Date.now(),
    data: payload.data || {},
    actions: payload.actions || [],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};

  if (event.action === 'mark-done' && data.routineId && data.dateStr) {
    event.waitUntil(markDone(data));
    return;
  }

  event.waitUntil(openApp(data.url || '/'));
});

async function markDone(data) {
  const apiUrl = data.apiUrl || (await getApiUrl());
  let ok = false;

  try {
    const response = await fetch(`${apiUrl}/api/today/toggle`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ routineId: data.routineId, dateStr: data.dateStr }),
    });
    ok = response.ok;
  } catch {
    ok = false;
  }

  const windows = await self.clients.matchAll({
    type: 'window',
    includeUncontrolled: true,
  });

  if (ok) {
    for (const client of windows) {
      client.postMessage({
        type: 'routine-completed',
        routineId: data.routineId,
        dateStr: data.dateStr,
        ok: true,
      });
    }
    if (windows.length > 0) {
      await windows[0].focus();
      return;
    }
    await self.clients.openWindow('/');
    return;
  }

  // El fetch falló (p. ej. cookie cross-site): que la app abierta lo intente.
  for (const client of windows) {
    client.postMessage({
      type: 'routine-completed',
      routineId: data.routineId,
      dateStr: data.dateStr,
      ok: false,
    });
  }

  if (windows.length > 0) {
    await windows[0].focus();
    return;
  }

  const url = `/?complete=${encodeURIComponent(data.routineId)}&date=${encodeURIComponent(
    data.dateStr,
  )}`;
  await self.clients.openWindow(url);
}

async function openApp(url) {
  const windows = await self.clients.matchAll({
    type: 'window',
    includeUncontrolled: true,
  });

  for (const client of windows) {
    if ('focus' in client) {
      await client.focus();
      return;
    }
  }

  await self.clients.openWindow(url);
}

/* ── Fetch: shell cacheado, red primero para navegación ─────────────────── */

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // no interceptar el API

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches
            .open(SHELL_CACHE)
            .then((cache) => cache.put('/index.html', copy))
            .catch(() => undefined);
          return response;
        })
        .catch(async () => {
          const cached = await caches.match('/index.html');
          return cached || Response.error();
        }),
    );
    return;
  }

  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/manifest.json'
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const copy = response.clone();
            caches
              .open(SHELL_CACHE)
              .then((cache) => cache.put(request, copy))
              .catch(() => undefined);
            return response;
          }),
      ),
    );
  }
});
