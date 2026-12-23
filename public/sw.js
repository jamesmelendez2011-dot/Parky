/* Parky Service Worker: Live timer notification bar, actions, and offline app shell */

const CACHE_NAME = 'parky-shell-v1';
const APP_SHELL_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
  '/badge-96x96.png',
];

const LIVE_TIMER_TAG = 'parky-live-timer';
const EXPIRED_TAG = 'parky-timer-expired';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_ASSETS))
      .catch(() => {
        // Ignore individual precache failures in dev environments
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Network-first for navigation and app assets so updates arrive immediately while keeping offline fallback
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/@vite') || url.pathname.startsWith('/src/') || url.pathname.includes('node_modules')) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && request.mode !== 'cors') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match('/')))
  );
});

function buildLiveNotificationOptions(payload) {
  const isPaused = payload.status === 'paused';
  const taskId = payload.taskId || '';
  const sessionId = payload.sessionId || '';
  const bodyParts = [payload.taskTitle || 'Focus session'];
  if (payload.metaText) {
    bodyParts.push(payload.metaText);
  }

  const actions = isPaused
    ? [
        { action: 'resume', title: 'Resume' },
        { action: 'finish', title: 'Finish' },
      ]
    : [
        { action: 'pause', title: 'Pause' },
        { action: 'extend5', title: '+5m' },
        { action: 'finish', title: 'Finish' },
      ];

  return {
    body: bodyParts.join(' · '),
    icon: '/pwa-192x192.png',
    badge: '/badge-96x96.png',
    tag: LIVE_TIMER_TAG,
    renotify: false,
    silent: true,
    requireInteraction: !isPaused,
    data: {
      type: 'live-timer',
      taskId,
      sessionId,
      url: '/',
    },
    actions,
  };
}

self.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;

  if (msg.type === 'SHOW_LIVE_TIMER' && msg.payload) {
    const title = msg.payload.title || 'Parky';
    event.waitUntil(
      self.registration.showNotification(title, buildLiveNotificationOptions(msg.payload))
    );
    return;
  }

  if (msg.type === 'CLEAR_LIVE_TIMER') {
    event.waitUntil(
      self.registration
        .getNotifications({ tag: LIVE_TIMER_TAG })
        .then((list) => list.forEach((n) => n.close()))
    );
    return;
  }

  if (msg.type === 'SHOW_EXPIRED_ALERT' && msg.payload) {
    const { taskTitle, taskId, sessionId, vibrate } = msg.payload;
    const options = {
      body: `Allocated time ended for "${taskTitle || 'your task'}". Finish or add more time.`,
      icon: '/pwa-192x192.png',
      badge: '/badge-96x96.png',
      tag: EXPIRED_TAG,
      renotify: true,
      requireInteraction: true,
      silent: false,
      vibrate: vibrate === false ? undefined : [220, 110, 220, 110, 360],
      data: {
        type: 'expired',
        taskId: taskId || '',
        sessionId: sessionId || '',
        url: '/',
      },
      actions: [
        { action: 'extend5', title: '+5m' },
        { action: 'finish', title: 'Finish' },
      ],
    };

    event.waitUntil(
      Promise.all([
        self.registration
          .getNotifications({ tag: LIVE_TIMER_TAG })
          .then((list) => list.forEach((n) => n.close())),
        self.registration.showNotification('Time is up — Parky', options),
      ])
    );
    return;
  }

  if (msg.type === 'CLEAR_EXPIRED_ALERT') {
    event.waitUntil(
      self.registration
        .getNotifications({ tag: EXPIRED_TAG })
        .then((list) => list.forEach((n) => n.close()))
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const action = event.action || 'open';
  const data = notification.data || {};

  // Close expiration alerts on click; keep live timer controlled cleanly by app state sync
  if (data.type === 'expired' || action === 'finish') {
    notification.close();
  }

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(async (clientList) => {
        const message = {
          type: 'NOTIFICATION_ACTION',
          action,
          taskId: data.taskId || '',
          sessionId: data.sessionId || '',
        };

        if (clientList.length > 0) {
          const client = clientList.find((c) => c.focused) || clientList[0];
          client.postMessage(message);
          if (action === 'open' || action === 'finish' || data.type === 'expired') {
            try {
              await client.focus();
            } catch {
              // Focusing may be restricted in certain contexts
            }
          }
          return;
        }

        if (self.clients.openWindow) {
          const params = new URLSearchParams({ from: 'notification' });
          if (data.sessionId) params.set('session', String(data.sessionId));
          if (data.taskId) params.set('task', String(data.taskId));
          await self.clients.openWindow(`/?${params.toString()}`);
        }
      })
  );
});
