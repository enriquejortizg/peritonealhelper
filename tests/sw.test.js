// Diálisis Contigo · Copyright (C) 2026 Enrique Ortiz · SPDX-License-Identifier: GPL-3.0-or-later
// Prueba del service worker (docs/sw.js) y de las fuentes guardadas con la app, con red y cachés simuladas.
// Uso, desde la carpeta del repositorio: node tests/sw.test.js
const fs = require('fs');
const path = require('path');
const docs = path.join(__dirname, '..', 'docs');
// Se acorta la espera a la red para que la prueba sea rápida.
const src = fs.readFileSync(path.join(docs, 'sw.js'), 'utf8').replace(/const NET_WAIT = \d+;/, 'const NET_WAIT = 100;');

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'OK   ' : 'FALLA') + ' ' + msg); if (!cond) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));

// Cachés simuladas: un Map por nombre; la clave es la ruta.
const stores = new Map();
const keyOf = r => (typeof r === 'string' ? r : r.url);
const cacheFor = name => {
  if (!stores.has(name)) stores.set(name, new Map());
  const m = stores.get(name);
  return { put: (r, res) => { m.set(keyOf(r), res); return Promise.resolve(); }, match: r => Promise.resolve(m.get(keyOf(r))), addAll: list => { list.forEach(u => m.set(u, { body: 'guardado:' + u })); return Promise.resolve(); } };
};
global.caches = {
  open: n => Promise.resolve(cacheFor(n)),
  keys: () => Promise.resolve([...stores.keys()]),
  delete: n => Promise.resolve(stores.delete(n)),
  match: r => { for (const m of stores.values()) if (m.has(keyOf(r))) return Promise.resolve(m.get(keyOf(r))); return Promise.resolve(undefined); }
};
// Red simulada: NET.mode = 'rapida' | 'lenta' | 'sin'.
const NET = { mode: 'rapida', body: 'nueva' };
global.fetch = () => {
  const res = { ok: true, body: NET.body, clone() { return { ok: true, body: this.body }; } };
  if (NET.mode === 'sin') return Promise.reject(new Error('sin red'));
  return new Promise(r => setTimeout(() => r(res), NET.mode === 'lenta' ? 400 : 10));
};
const L = {};
global.self = { location: { origin: 'https://x' }, addEventListener: (t, f) => { L[t] = f; }, skipWaiting: () => Promise.resolve(), clients: { claim: () => Promise.resolve() } };
eval(src);

const fire = (type, extra) => { let p = null; const e = Object.assign({ waitUntil(x) { if (!p) p = x; }, respondWith(x) { this.res = x; } }, extra); L[type](e); return e; };
const open = () => fire('fetch', { request: { method: 'GET', mode: 'navigate', url: 'https://x/docs/' } }).res;

(async () => {
  const VERSION = src.match(/VERSION = '([^']+)'/)[1];
  stores.set('fuentes', new Map());   // caché de las fuentes de Google de versiones anteriores
  const inst = fire('install'); await wait(20);
  const files = [...stores.get('app-' + VERSION).keys()];
  ok(['./fonts/atkinson-400.woff2', './fonts/atkinson-700.woff2', './fonts/lexend.woff2'].every(f => files.includes(f)), 'Las fuentes se guardan al instalar la app');
  ok(files.filter(f => f.startsWith('./')).every(f => f === './' || fs.existsSync(path.join(docs, f))), 'Todos los archivos que se guardan existen en docs/');
  fire('activate'); await wait(20);
  ok(!stores.has('fuentes'), 'Se borra la caché vieja de las fuentes de Google');

  NET.mode = 'rapida'; NET.body = 'nueva';
  let r = await open();
  ok(r.body === 'nueva', 'Con buena señal abre la versión de la red');
  await wait(20);
  NET.mode = 'lenta'; NET.body = 'mas-nueva';
  const t0 = Date.now(); r = await open(); const dt = Date.now() - t0;
  ok(r.body === 'nueva' && dt < 300, `Con mala señal abre la versión guardada sin esperar a la red (${dt} ms)`);
  await wait(450);
  r = await caches.match('./index.html');
  ok(r.body === 'mas-nueva', 'Lo que llega tarde de la red se guarda para la próxima vez');
  NET.mode = 'sin';
  r = await open();
  ok(r.body === 'mas-nueva', 'Sin internet abre la versión guardada');
  // contenido.js se pide igual que la pantalla principal, para que código y contenido sean de la misma versión.
  ok(files.includes('./contenido.js'), 'contenido.js se guarda al instalar la app');
  const getContenido = () => fire('fetch', { request: { method: 'GET', mode: 'no-cors', url: 'https://x/docs/contenido.js' } }).res;
  NET.mode = 'rapida'; NET.body = 'contenido-red';
  r = await getContenido();
  ok(r.body === 'contenido-red', 'Con buena señal, contenido.js viene de la red');
  await wait(20);
  NET.mode = 'lenta'; NET.body = 'contenido-mas-nuevo';
  r = await getContenido();
  ok(r.body === 'contenido-red', 'Con mala señal, contenido.js sale de lo guardado sin esperar');
  await wait(450);
  NET.mode = 'sin';
  r = await getContenido();
  ok(r.body === 'contenido-mas-nuevo', 'Sin internet usa el contenido que llegó tarde la vez anterior');

  // Las fuentes vienen con la app: la app no las pide a Google (solo la versión de presentación).
  const html = fs.readFileSync(path.join(docs, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  ok(!html.includes('fonts.googleapis.com') && html.includes("url(fonts/lexend.woff2)"), 'La app usa sus propias fuentes y no las de Google');
  ok(fs.existsSync(path.join(docs, 'fonts', 'OFL-lexend.txt')) && fs.existsSync(path.join(docs, 'fonts', 'OFL-atkinson-hyperlegible.txt')), 'Las fuentes traen su licencia (OFL)');
  const pres = path.join(__dirname, '..', 'dialisis-contigo.html');
  if (fs.existsSync(pres)) {
    const p = fs.readFileSync(pres, 'utf8');
    ok(p.includes('<link rel="stylesheet" href="https://fonts.googleapis.com') && !p.includes('fonts/lexend.woff2'), 'La versión de presentación usa las fuentes de Google');
  }

  console.log(fails ? `\n${fails} fallas` : '\nTodo bien');
  process.exit(fails ? 1 : 0);
})();
