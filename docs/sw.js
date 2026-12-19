// Diálisis Contigo · Copyright (C) 2026 Enrique Ortiz · SPDX-License-Identifier: GPL-3.0-or-later
// Service worker de Diálisis Contigo: guarda la app en el teléfono para que abra sin internet.
// Debe ser igual a APP_VERSION en index.html (la prueba lo comprueba). Al cambiarla, los teléfonos descargan la app nueva.
const VERSION = '0.0.21.1';
const APP_CACHE = 'app-' + VERSION;
// Desde 0.0.20.1 las fuentes vienen con la app (fonts/); "fuentes" era la caché de las de Google.
const OLD_FONT_CACHE = 'fuentes';
// Cuánto se espera a la red al abrir la app antes de usar la versión guardada.
const NET_WAIT = 2500;

const APP_FILES = [
  './',
  './index.html',
  './contenido.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
  './fonts/atkinson-400.woff2',
  './fonts/atkinson-700.woff2',
  './fonts/lexend.woff2'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(APP_CACHE).then(cache => cache.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      // "voz" era la caché de la voz sin internet, que se quitó en 0.0.12.1.
      .then(keys => Promise.all(keys.filter(k => (k.startsWith('app-') && k !== APP_CACHE) || k === 'voz' || k === OLD_FONT_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Al tocar el aviso de "Tiempo terminado", vuelve a la app.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then(list => (list.length ? list[0].focus() : self.clients.openWindow('./')))
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin !== self.location.origin) return;

  // Pantalla principal y contenido.js: intenta traer la versión nueva, pero si la red tarda más de NET_WAIT
  // (mala señal) o falla, usa la guardada. Lo que llegue tarde de la red se guarda para la próxima vez.
  // Los dos se piden igual para que el código y el contenido sean de la misma versión.
  if (req.mode === 'navigate') { fresh(event, req, './index.html'); return; }
  if (url.pathname.endsWith('/contenido.js')) { fresh(event, req, './contenido.js'); return; }

  // Demás archivos de la app: primero lo guardado.
  event.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});

function fresh(event, req, key) {
  const net = fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(APP_CACHE).then(c => c.put(key, copy)); }
    return res;
  });
  event.waitUntil(net.catch(() => {}));
  event.respondWith(new Promise(resolve => {
    let done = false;
    const useCache = () => caches.match(key).then(hit => {
      if (done) return;
      if (hit) { done = true; resolve(hit); }
      else net.then(r => { if (!done) { done = true; resolve(r); } }, () => {});   // nunca se guardó: esperar a la red
    });
    const timer = setTimeout(useCache, NET_WAIT);
    net.then(res => { if (!done) { done = true; clearTimeout(timer); resolve(res); } }, () => { clearTimeout(timer); useCache(); });
  }));
}
