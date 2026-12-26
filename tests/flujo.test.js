// Diálisis Contigo · Copyright (C) 2026 Enrique Ortiz · SPDX-License-Identifier: GPL-3.0-or-later
// Prueba del flujo de familia nueva con un DOM mínimo simulado.
// Uso, desde la carpeta del repositorio: node tests/flujo.test.js
const fs = require('fs');
const path = require('path');
const htmlPath = process.argv[2] || path.join(__dirname, '..', 'docs', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
// El código de la app: contenido.js (aparte en la app, copiado dentro en la presentación) y el script principal.
// Se deja fuera el script que registra el service worker.
const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).filter(b => !/^\s*\/\/ Funcionamiento sin internet/.test(b));
const CONTENIDO_SRC = html.includes('<script src="contenido.js"></script>') ? fs.readFileSync(path.join(path.dirname(htmlPath), 'contenido.js'), 'utf8') : '';
const js = CONTENIDO_SRC + '\n' + blocks.join('\n');

let appHTML = '', handler, toastMsg = '';
const inputs = {}, store = {};
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const attr = id => { const m = appHTML.match(new RegExp('id="' + id + '"[^>]*?value="([^"]*)"')); return m ? m[1] : ''; };
const app = {
  set innerHTML(v) { appHTML = v; for (const k in inputs) delete inputs[k]; },
  get innerHTML() { return appHTML; },
  querySelector(sel) {
    if (sel.startsWith('#')) {
      const id = sel.slice(1);
      if (!appHTML.includes('id="' + id + '"')) return null;
      return { get value() { return id in inputs ? inputs[id] : attr(id); }, set value(v) { inputs[id] = v; } };
    }
    return { scrollTop: 0, style: {}, set textContent(v) {} };
  },
  addEventListener(t, f) { if (t === 'click') handler = f; }
};
global.document = {
  hidden: false, addEventListener(t, f) { if (t === 'visibilitychange') this.onvis = f; },
  getElementById: () => app, querySelectorAll: () => [],
  querySelector: s => (s === '.toast' ? null : { appendChild() {}, remove() {} }),
  documentElement: { style: { setProperty() {} } },
  // video y canvas para la cámara simulada del modo automático (ver CAM más abajo).
  createElement: tag => tag === 'video' ? { setAttribute() {}, play: () => Promise.resolve(), readyState: 2 }
    : tag === 'canvas' ? { getContext: () => ({ drawImage() {}, getImageData: () => ({ data: CAM.frame }) }) }
    // input: el selector de archivo de "Recuperar copia"; a: el enlace que descarga "Guardar copia".
    : tag === 'input' ? (FILES.input = { click() {} })
    : tag === 'a' ? { click() { FILES.saved++; }, remove() {} }
    : { remove() {}, set textContent(v) { toastMsg = v; } }
};
const FILES = { input: null, saved: 0, blob: null };
URL.createObjectURL = b => { FILES.blob = b; return 'blob:copia'; };
URL.revokeObjectURL = () => {};
global.window = global; global.navigator = {};
// Cámara simulada: la imagen que "ve" es CAM.frame; open cuenta las cámaras encendidas.
const frame = v => new Uint8ClampedArray(32 * 24 * 4).fill(v);
const CAM = { open: 0, frame: frame(90) };
// Voz simulada: guarda lo que se pide leer; cancel() avisa "interrupted" como el navegador.
// Avisa "start" al empezar y "end" al terminar (finish), con la propiedad onend y con addEventListener.
global.SpeechSynthesisUtterance = class {
  constructor(t) { this.text = t; this.ls = {}; }
  addEventListener(t, f) { (this.ls[t] = this.ls[t] || []).push(f); }
  emit(t, e) { const p = this['on' + t]; if (p) p(e); (this.ls[t] || []).forEach(f => f(e)); }
};
global.speechSynthesis = {
  spoken: [], cur: null, getVoices: () => [],
  // block: el teléfono no deja hablar (al volver a abrir la app, antes de tocar la pantalla).
  speak(u) { if (this.block) { this.block = false; u.emit('error', { error: 'not-allowed' }); return; } this.spoken.push(u); this.cur = u; u.emit('start'); },
  finish() { const u = this.cur; if (!u) return false; this.cur = null; u.emit('end'); return true; },
  cancel() { const u = this.cur; this.cur = null; if (u) u.emit('error', { error: 'interrupted' }); }
};
// Simula abrir la app (o volver a abrirla) con lo que haya guardado en el teléfono.
const boot = () => eval(js);
boot();

const click = (o) => handler({ target: { id: o.id || '', dataset: o.data || {}, closest() { return this; }, classList: { add() {}, remove() {} } } });
let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'OK   ' : 'FALLA') + ' ' + msg); if (!cond) fails++; };
const has = s => appHTML.includes(s);
const STEPS_SRC = js.match(/const STEPS = \[([\s\S]*?)\n  \];/)[1];
// Pantallas del recambio: una por paso y una por cada subpaso con pantalla propia.
const NSTEPS = STEPS_SRC.match(/\{ pic:/g).length + (STEPS_SRC.match(/\{ title:/g) || []).length;

(async () => {
  ok(has('Bienvenidos'), 'Primera vez: pantalla de bienvenida');

  // Versión visible e igual en la app y en el service worker
  const appVer = (js.match(/APP_VERSION = '([^']+)'/) || [])[1];
  const swVer = (fs.readFileSync(path.join(__dirname, '..', 'docs', 'sw.js'), 'utf8').match(/VERSION = '([^']+)'/) || [])[1];
  ok(/^\d+\.\d+\.\d+\.\d+$/.test(appVer || '') && has('v' + appVer), `Se muestra la versión v${appVer} junto al título`);
  ok(appVer === swVer, `La versión de la app (${appVer}) es igual a la de sw.js (${swVer})`);

  // Contenido separado (contenido.js): está completo y cada dibujo y alarma existe en el código.
  const C = window.CONTENIDO;
  const picKeys = new Set([...js.match(/const P = \{([\s\S]*?)\n  \};/)[1].matchAll(/^    (\w+): `/gm)].map(m => m[1]));
  const iconKeys = new Set([...js.match(/const ALARM_ICONS = \{([\s\S]*?)\n  \};/)[1].matchAll(/^    (\w+): /gm)].map(m => m[1]));
  ok(C && ['PREP', 'STEPS', 'ALARMS', 'DEFAULTS', 'CONCS', 'SCHEDULES'].every(k => C[k]), 'contenido.js trae los textos, los horarios, el teléfono y las bolsas');
  const pics = C.STEPS.flatMap(s => [s.pic, ...(s.subs || []).map(x => x.pic).filter(Boolean)]);
  const badPics = pics.filter(p => !picKeys.has(p));
  ok(!badPics.length, `Cada paso usa un dibujo que existe${badPics.length ? ' (faltan: ' + badPics.join(', ') + ')' : ''}`);
  ok(C.STEPS.every(s => s.title && (s.text || s.subs)) && C.PREP.every(p => p.label && p.items && p.items.length), 'Cada paso y cada punto de "Antes de empezar" tiene sus textos');
  ok(C.ALARMS[0].key === 'turbio' && C.ALARMS[1].key === 'sangre' && C.ALARMS.every(a => iconKeys.has(a.key) && a.title && a.what && a.todo), 'Las alarmas empiezan por turbio y sangre, y cada una tiene dibujo y textos');
  ok([1, 2, 3, 4].every(n => C.SCHEDULES[n] && C.SCHEDULES[n].length === n) && C.CONCS.length > 0 && C.DEFAULTS.phone, 'Hay horarios para 1 a 4 recambios, bolsas y teléfono');

  // Escuchar: pausar, continuar y detener
  const ss = speechSynthesis, sayText = () => appHTML.match(/data-say="([^"]*)"/)[1];
  click({ data: { say: sayText() } });
  ok(has('Pausar') && has('Detener') && ss.cur.text === 'Bienvenidos.', 'Escuchar empieza a leer y muestra Pausar y Detener');
  ss.finish();
  ok(ss.cur.text.startsWith('Esta guía'), 'Lee la frase siguiente');
  click({ data: { say: sayText() } });
  ok(has('Continuar') && ss.cur === null, 'Pausar calla la voz y ofrece Continuar');
  click({ data: { say: sayText() } });
  ok(ss.cur && ss.cur.text.startsWith('Esta guía'), 'Continuar sigue desde la frase en curso');
  click({ data: { saystop: '1' } });
  ok(has('Escuchar') && !has('Detener') && ss.cur === null, 'Detener calla la voz y vuelve a Escuchar');
  click({ data: { say: sayText() } });
  ok(ss.cur.text === 'Bienvenidos.', 'Después de Detener empieza desde el principio');
  click({ data: { saystop: '1' } });
  click({ data: { act: 'start' } });
  ok(has('¿Cómo se llama el paciente?'), 'Empezar → nombre del paciente');
  click({ id: 'ob-next' });
  ok(has('¿Cómo se llama el paciente?') && toastMsg.includes('nombre'), 'Sin nombre no avanza y avisa');
  inputs['ob-patient'] = 'Don José';
  click({ id: 'ob-next' });
  ok(has('¿Qué tipo de diálisis'), 'Avanza a tipo de diálisis');
  click({ id: 'ob-next' });
  ok(has('¿Cuántos recambios al día?') && has('data-pick="count:4" aria-pressed="true"'), 'Avanza a recambios, con 4 por defecto');
  click({ data: { pick: 'count:3' } });
  ok(has('Recambio 3') && !has('Recambio 4'), 'Elegir 3 recambios muestra 3 horarios');
  ok(has('data-pick="count:1"') && has('data-pick="count:4"') && !has('data-pick="count:5"'), 'Se pueden elegir de 1 a 4 recambios');
  inputs['ob-t2'] = '20:30';
  click({ id: 'ob-next' });
  ok(has('¿A dónde llamar') && !has('¿De qué tamaño es la bolsa?'), 'Avanza a teléfono sin preguntar la bolsa');
  inputs['ob-phone'] = '33 1234 5678';
  click({ id: 'ob-next' });
  ok(has('Revise los datos') && has('Don José') && has('2 L') && !has('data-edit="obBag"') && has('20:30') && has('33 1234 5678'), 'Resumen con todos los datos y la bolsa fija de 2 L');
  click({ data: { edit: 'obPatient' } });
  ok(has('¿Cómo se llama el paciente?') && has('Listo'), 'Cambiar desde el resumen');
  inputs['ob-patient'] = 'Don José Pérez';
  click({ id: 'ob-next' });
  ok(has('Revise los datos') && has('Don José Pérez'), 'Vuelve al resumen con el cambio');
  click({ id: 'ob-save' });
  ok(has('Todo listo') && JSON.parse(store['dp-config']).patient === 'Don José Pérez', 'Guarda la configuración');

  click({ data: { act: 'practice' } });
  ok(has('Antes de empezar') && has('Marque cada casilla') && !has('tapón nuevo y las pinzas') && has('MODO PRÁCTICA'), 'Práctica: lista de preparación en modo práctica');
  ok((appHTML.match(/data-act="prep-info"/g) || []).length === 5, 'Cada punto de preparación tiene su botón de información');
  click({ data: { act: 'prep-info', i: '3' } });
  ok(has('Para darlo por listo') && has('Limpie la mesa 1') && has('otra de repuesto'), 'El botón i muestra qué hacer para la mesa 1');
  click({ data: { act: 'prep-done' } });
  ok(/aria-checked="true" data-check="3"/.test(appHTML) && has('Para darlo por listo') && has('<h3 id="m-t">Lavé en la bandeja'), '"Listo, ya lo hice" marca el punto y abre el detalle del siguiente');
  click({ data: { act: 'prep-done' } });
  ok(/aria-checked="true" data-check="4"/.test(appHTML) && has('<h3 id="m-t">El paciente se bañó'), 'Después del último, vuelve al primero que falta');
  click({ data: { act: 'modal-close' } });
  ok(!has('Para darlo por listo'), 'Cerrar deja la lista');
  for (let i = 0; i < 3; i++) click({ data: { check: String(i) } });
  click({ data: { go: 'step' } });
  for (let i = 0; i < NSTEPS; i++) click({ id: 'next' });
  click({ data: { aspect: 'claro' } });
  ok(has('Líquido que salió') && attr('vol') === '2000', 'Registro propone el volumen de la bolsa (2000 ml)');
  click({ id: 'save' });
  ok(has('¡Práctica terminada!') && JSON.parse(store['dp-log']).length === 0, 'La práctica no se anota');
  click({ data: { go: 'home' } });
  ok(has('Hola, familia de Don José Pérez') && has('3 recambios al día') && !has('MODO PRÁCTICA'), 'Inicio con los datos de la familia');

  click({ data: { go: 'prep' } });
  for (let i = 0; i < 5; i++) click({ data: { check: String(i) } });
  click({ data: { go: 'step' } });
  ok(has('disabled title="Todavía no hay video'), 'Paso sin video: botón Ver video deshabilitado');
  let sawParts = false;
  for (let i = 0; i < NSTEPS; i++) {
    if (has('Conozca las partes') && has('Línea blanca')) sawParts = true;
    click({ id: 'next' });
  }
  ok(sawParts, 'Incluye el paso Conozca las partes con su lista');
  // Se prueban varios colores antes del correcto: debe quedar una sola entrada, con la última opción.
  click({ data: { aspect: 'turbio' } });
  click({ data: { go: 'aspect' } });
  click({ data: { aspect: 'sangre' } });
  click({ data: { go: 'aspect' } });
  click({ data: { aspect: 'claro' } });
  ok(has('data-conc="1.5" aria-pressed="true"'), 'La concentración propone 1,5 % la primera vez');
  inputs['peso'] = '68.5';
  click({ data: { conc: '2.5' } });
  ok(has('data-conc="2.5" aria-pressed="true"') && attr('peso') === '68.5', 'Elegir otra concentración no borra el peso escrito');
  click({ data: { unit: 'kg' } });
  ok(has('Líquido que salió (kg)') && attr('vol') === '2.00' && /Equivale a <b>2[.,]?000 ml<\/b>/.test(appHTML), 'Cambiar a kg convierte 2000 ml a 2.00 kg y muestra la equivalencia');
  click({ data: { adj: 'vol', d: '0.05' } });
  click({ data: { unit: 'ml' } });
  ok(attr('vol') === '2050', 'Subir 0.05 kg y volver a ml conserva 2050 ml');
  click({ data: { adj: 'vol', d: '-50' } });
  click({ id: 'save' });
  const log1 = JSON.parse(store['dp-log']);
  ok(has('¡Recambio terminado!') && log1.length === 1 && log1[0].aspect === 'claro' && log1[0].vol === 2000 && log1[0].peso === 68.5 && log1[0].conc === '2.5', 'Probar varios colores deja una sola entrada con la última opción y guarda el peso y la concentración');
  ok(has('Balance de este recambio') && has('<b>0 ml</b>'), 'Al terminar muestra el balance del recambio');
  click({ data: { go: 'home' } });
  ok(has('<b>1 de 3</b>'), 'Inicio: 1 de 3 recambios hoy');
  click({ data: { go: 'log' } });
  let copied = '';
  navigator.clipboard = { writeText: t => { copied = t; return Promise.resolve(); } };
  ok(has('68.5 kg') && has('id="copy-log"'), 'Mi registro muestra el peso y el botón para copiar resumen');
  click({ id: 'copy-log' });
  await Promise.resolve();
  ok(copied.includes('Don José Pérez') && copied.includes('68.5 kg') && copied.includes('Claro'), 'Copiar resumen incluye paciente, aspecto y peso');

  // Recambios con alarma: se puede anotar el volumen, y si no se anota, los totales no se rompen.
  const recambio = () => {
    click({ data: { go: 'home' } });
    click({ data: { go: 'prep' } });
    for (let i = 0; i < 5; i++) click({ data: { check: String(i) } });
    click({ data: { go: 'step' } });
    for (let i = 0; i < NSTEPS; i++) click({ id: 'next' });
  };
  recambio();
  click({ data: { aspect: 'turbio' } });
  ok(has('Atención: líquido turbio') && has('data-go="register"'), 'La alarma ofrece anotar cuánto salió');
  click({ data: { go: 'home' } });
  click({ data: { go: 'log' } });
  click({ id: 'copy-log' });
  await Promise.resolve();
  ok(!has('NaN') && !copied.includes('NaN') && has('Turbio') && has('2000 ml'), 'Un recambio con alarma sin volumen no rompe "Drenado hoy" ni el resumen');
  recambio();
  click({ data: { aspect: 'sangre' } });
  click({ data: { go: 'register' } });
  ok(has('Atención: líquido con sangre') && has('Líquido que salió') && attr('vol') === '2000' && has('data-go="alert"'), 'Desde la alarma se anota el volumen, con 2000 ml por defecto y Atrás a la alarma');
  ok(has('data-conc="2.5" aria-pressed="true"'), 'La concentración propone la última que se usó');
  inputs['vol'] = '1800';
  click({ id: 'save' });
  const log2 = JSON.parse(store['dp-log']), last2 = log2[log2.length - 1];
  ok(log2.length === 3 && last2.aspect === 'sangre' && last2.vol === 1800, 'Se guarda el volumen sin perder el aspecto de alarma');
  ok(has('¡Recambio terminado!') && has('No olvide llamar al hospital') && has('33 1234 5678') && !has('la bolsa en la basura'), 'Al terminar con alarma recuerda llamar y no dice que bote la bolsa');
  click({ data: { go: 'home' } });
  click({ data: { go: 'log' } });
  ok(has('3800 ml') && !has('NaN'), 'Drenado hoy suma solo los volúmenes anotados');
  ok(has('Balance hoy') && has('<b>−200 ml</b>') && has('2,5 %'), 'Balance hoy suma lo que salió menos lo que entró, sin contar el recambio sin volumen');
  click({ id: 'copy-log' });
  await Promise.resolve();
  ok(copied.includes('balance (UF) −200 ml') && copied.includes('(UF −200 ml)') && copied.includes('bolsa 2,5 %'), 'El resumen copiable incluye el balance y la concentración');

  // Últimos 7 días y copia de seguridad
  ok(has('Últimos 7 días') && has('<span role="cell">Hoy ⚠</span>') && has('3 de 3') && !has('Peso en 7 días: </b>subió'), 'Mi registro muestra los últimos 7 días y marca el día con alarma');
  click({ data: { go: 'settings' } });
  click({ data: { act: 'backup-save' } });
  const backup = JSON.parse(await FILES.blob.text());
  ok(FILES.saved === 1 && backup.app === 'dialisis-contigo' && backup.log.length === 3 && backup.config.patient === 'Don José Pérez' && toastMsg.includes('Descargas'), 'Guardar copia descarga un archivo con la configuración y el registro');
  const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(9, 0, 0, 0); return d.getTime(); };
  const old = { app: 'dialisis-contigo', log: [backup.log[0], { id: 'a3', t: daysAgo(3), aspect: 'claro', vol: 2100, conc: '1.5', peso: 67 }, { id: 'a40', t: daysAgo(40), aspect: 'claro', vol: 1990 }] };
  const restore = async text => { click({ data: { act: 'backup-open' } }); FILES.input.files = [{ text: () => Promise.resolve(text) }]; FILES.input.onchange(); await new Promise(r => setTimeout(r, 20)); };
  await restore('no es una copia');
  ok(toastMsg.includes('no es una copia') && JSON.parse(store['dp-log']).length === 3, 'Recuperar un archivo que no es copia avisa y no cambia nada');
  await restore(JSON.stringify(old));
  ok(toastMsg.includes('2 recambios agregados') && JSON.parse(store['dp-log']).length === 5, 'Recuperar copia agrega solo los recambios que faltan');
  click({ data: { go: 'log' } });
  ok(has('+100 ml') && has('67.0 kg') && has('subió 1.5 kg (de 67.0 a 68.5 kg)'), 'Los 7 días muestran el balance y el peso de cada día, y la tendencia del peso');
  ok(!has('1990 ml') && has('los últimos 30 días'), 'La lista muestra solo los últimos 30 días y avisa que lo anterior sigue guardado');
  click({ id: 'copy-log' });
  await Promise.resolve();
  ok(copied.includes('Últimos 7 días') && copied.includes('Peso en 7 días: subió 1.5 kg') && copied.includes('ALARMA') && !copied.includes('1990'), 'El resumen copiable trae los 7 días, la tendencia del peso y no lo antiguo');
  click({ data: { go: 'home' } });
  click({ data: { go: 'alarms' } });
  ok(has('33 1234 5678') && !has('Número de ejemplo'), 'Alarmas muestran el teléfono configurado');
  ok(has('Se rompió la línea del paciente'), 'Alarmas incluyen la ruptura de línea del paciente');
  click({ data: { open: 'linea' } });
  ok(has('Es una emergencia'), 'La alarma de línea rota explica la emergencia');

  // Recambio interrumpido: se retoma al reabrir, e Inicio pide confirmación
  click({ data: { go: 'home' } });
  click({ data: { go: 'prep' } });
  for (let i = 0; i < 5; i++) click({ data: { check: String(i) } });
  click({ data: { go: 'step' } });
  for (let i = 0; i < 80 && !has('<h2 class="scr">Primer lavado de manos</h2>'); i++) click({ id: 'next' });
  click({ id: 't-toggle' });
  ok(JSON.parse(store['dp-progress']).timer.running, 'Se guarda el progreso con el reloj corriendo');
  boot();
  ok(has('Primer lavado de manos') && has('id="t-toggle">Pausar') && toastMsg.includes('Continuamos'), 'Al reabrir la app sigue en el mismo paso con el reloj corriendo');
  for (let i = 0; i < 80 && !has('<h2 class="scr">Lavado de manos quirúrgico</h2>'); i++) click({ id: 'next' });
  ok(has('Lavado de manos quirúrgico') && has('data-act="home-ask"'), 'Durante el recambio, Inicio pide confirmación');
  ok(has('class="substeps"') && has('<li>Palma con palma</li>') && has('Son 8 movimientos') && !has('id="t-toggle"'), 'El paso con subpasos muestra primero el resumen (y el lavado quirúrgico no tiene reloj)');
  click({ id: 'next' });
  ok(has('Movimiento 1 de 8') && has('<h2 class="scr">Palma con palma</h2>') && /data-say="Movimiento 1 de 8. Palma con palma/.test(appHTML), 'Cada subpaso tiene su pantalla y se lee con Escuchar');
  click({ id: 'next' });
  ok(has('Movimiento 2 de 8'), 'Siguiente pasa al otro subpaso');
  click({ id: 'prev' });
  click({ id: 'prev' });
  ok(has('Son 8 movimientos') && !has('Movimiento 1 de 8'), 'Atrás vuelve del subpaso al resumen del paso');
  click({ id: 'next' });
  boot();
  ok(has('Lavado de manos quirúrgico') && has('Movimiento 1 de 8') && toastMsg.includes('Continuamos'), 'Al reabrir la app sigue en el mismo subpaso');
  click({ data: { act: 'home-ask' } });
  ok(has('¿Volver al inicio?') && has('se perderá el progreso'), 'Inicio muestra la confirmación');
  click({ data: { act: 'modal-close' } });
  ok(!has('¿Volver al inicio?') && has('Lavado de manos quirúrgico'), '"No, seguir" vuelve al mismo paso');
  click({ data: { act: 'home-ask' } });
  click({ data: { act: 'home-yes' } });
  ok(has('Hola, familia') && !store['dp-progress'] && JSON.parse(store['dp-log']).length === 5, '"Sí, ir al inicio" descarta el progreso sin anotar nada');

  click({ data: { go: 'settings' } });
  click({ data: { act: 'edit' } });
  click({ data: { edit: 'obTimes' } });
  click({ data: { pick: 'count:1' } });
  click({ id: 'ob-next' });
  click({ id: 'ob-save' });
  ok(has('Ajustes') && JSON.parse(store['dp-config']).count === 1 && JSON.parse(store['dp-log']).length === 5, 'Editar en Ajustes conserva el registro');

  ok(has('GPL-3.0') && has('Código fuente'), 'Ajustes muestra la licencia libre y el enlace al código');
  click({ data: { act: 'reset' } });
  ok(has('Sí, borrar todo'), 'Reiniciar pide confirmación');
  click({ data: { act: 'reset-yes' } });
  ok(has('Bienvenidos') && !store['dp-config'] && !store['dp-log'], 'Reinicio vuelve a familia nueva');
  ok(has('data-act="backup-open"'), 'La bienvenida ofrece recuperar una copia');
  await restore(JSON.stringify(backup));
  ok(has('Hola, familia de Don José Pérez') && JSON.parse(store['dp-log']).length === 3, 'Recuperar la copia en un teléfono nuevo trae la configuración y el registro');
  click({ data: { act: 'reset-yes' } });

  click({ data: { go: 'obScan' } });
  ok(has('Escanee el código'), 'Pantalla del código QR');
  await new Promise(r => setTimeout(r, 2900));
  ok(has('Código leído') && has('Rosa'), 'El código simulado carga la configuración de ejemplo');
  click({ id: 'ob-save' });
  ok(has('Todo listo'), 'Guardar desde el código termina la configuración');

  // Aviso de recambio atrasado en Inicio: se simula la hora del teléfono. Horarios de ejemplo: 07:00, 12:00, 17:00, 22:00.
  const RealDate = Date;
  const at = (h, m) => { const d = new RealDate(); d.setHours(h, m, 0, 0); const fixed = d.getTime(); global.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [fixed])); } static now() { return fixed; } }; };
  at(8, 30); click({ data: { go: 'home' } });
  ok(!has('Recambio atrasado'), 'A las 8:30 todavía no hay aviso (el de las 07:00 tiene 2 horas de margen)');
  at(9, 5); click({ data: { go: 'home' } });
  ok(has('Recambio atrasado') && has('El de las <b>07:00</b>') && !has('faltan'), 'A las 9:05 avisa que falta el recambio de las 07:00');
  at(15, 0); click({ data: { go: 'home' } });
  ok(has('El de las <b>07:00</b>') && has('(faltan 2)'), 'A las 15:00, sin nada anotado, faltan 2');
  const d730 = new Date(); d730.setHours(7, 30, 0, 0);
  await restore(JSON.stringify({ app: 'dialisis-contigo', log: [{ id: 'h730', t: d730.getTime(), aspect: 'claro', vol: 2000 }] }));
  ok(has('El de las <b>12:00</b>') && !has('faltan'), 'Con un recambio anotado, el aviso pasa al de las 12:00');
  at(13, 0); click({ data: { go: 'home' } });
  ok(!has('Recambio atrasado'), 'Con el de la mañana anotado y dentro del margen, no hay aviso');
  global.Date = RealDate;

  // Modo automático: lee cada paso y avanza cuando el familiar pasa la mano frente a la cámara, sin tocar el teléfono.
  navigator.mediaDevices = { getUserMedia: () => { CAM.open++; return Promise.resolve({ getTracks: () => [{ stop() { CAM.open--; } }] }); } };
  const camOn = () => CAM.open > 0;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  // La cámara aprende cómo se ve quieta; luego aparece algo (la mano) y en menos de 2 s vuelve a verse igual.
  const passHand = async () => { await wait(800); CAM.frame = frame(220); await wait(400); CAM.frame = frame(90); await wait(300); };
  // Termina de "leer" todo lo pendiente y devuelve lo que se dijo.
  const finishSpeech = async () => {
    const from = speechSynthesis.spoken.length - (speechSynthesis.cur ? 1 : 0);
    for (let k = 0; k < 200; k++) if (!speechSynthesis.finish()) break;
    await wait(300);
    return speechSynthesis.spoken.slice(from).map(u => u.text).join(' ');
  };
  click({ data: { go: 'home' } });
  click({ data: { go: 'prep' } });
  ok(/data-act="auto-start" disabled/.test(appHTML) && has('Empezar los pasos') === false, 'Modo automático espera a que se marque todo');
  for (let i = 0; i < 4; i++) click({ data: { check: String(i) } });
  ok(has('Falta 1') && !has('Faltan 1'), 'Con una casilla sin marcar dice "Falta 1"');
  click({ data: { check: '4' } });
  ok(has('Empezar los pasos') && /data-act="auto-start" >/.test(appHTML), '"Antes de empezar" tiene Empezar los pasos y Modo automático');
  ok(!/Siguiente»|diga/i.test(appHTML.match(/autonote[\s\S]*?<\/p>/)[0]) && has('pase la mano'), 'El modo automático se explica solo con la mano (sin voz)');
  const n0 = speechSynthesis.spoken.length;
  click({ data: { act: 'auto-start' } });
  await wait(700);   // primero enciende la cámara, después lee
  ok(has('Paso 1 de') && has('Leyendo') && camOn(), 'Modo automático: lee el primer paso y mira la cámara a la vez');
  ok(speechSynthesis.spoken[n0] && speechSynthesis.spoken[n0].text === 'Modo automático.', 'Lo primero que dice es "Modo automático." (no se corta el paso)');
  ok(typeof webkitSpeechRecognition === 'undefined' && !has('micrófono') && !has('Diga'), 'No usa el reconocimiento de voz ni habla del micrófono');
  await passHand();
  ok(has('Lave el lavamanos'), 'Pasar la mano mientras lee avanza al paso siguiente');
  let said = await finishSpeech();
  ok(/Use jabón por todos lados/.test(said) && /pase la mano una vez frente a la cámara de arriba/.test(said) && !/diga/i.test(said), 'Lee el paso y dice que pase la mano (no que diga «Siguiente»)');
  ok(camOn() && has('Pase la mano una vez frente a la cámara'), 'Al terminar de leer, sigue mirando la cámara');
  await passHand();
  said = await finishSpeech();
  ok(has('Primer lavado de manos') && /El reloj empieza ahora/.test(said) && has('id="t-toggle">Pausar'), 'En los pasos con reloj, el reloj arranca solo al terminar de leer');
  // Salir de la app y volver: se calla y apaga la cámara; al volver la enciende y lee el paso en el que iba.
  const setHidden = h => { document.hidden = h; document.onvis(); };
  setHidden(true);
  ok(!camOn() && !speechSynthesis.cur, 'Al salir de la app se callan la voz y la cámara');
  setHidden(false);
  await wait(700);
  ok(camOn() && speechSynthesis.cur && speechSynthesis.cur.text === 'Seguimos en modo automático.' && has('Primer lavado de manos'), 'Al volver a la app sigue en modo automático y lee el paso en el que iba');
  // Cerrar la app y volver a abrirla: sigue en el mismo paso y en modo automático.
  ok(JSON.parse(store['dp-progress']).auto === true, 'Se guarda que el recambio iba en modo automático');
  CAM.open = 0; speechSynthesis.cur = null;
  speechSynthesis.block = true;   // el teléfono no deja hablar hasta que se toque la pantalla
  boot();
  await wait(700);
  ok(has('Primer lavado de manos') && camOn() && has('Toque una vez') && has('data-act="auto-resume"'), 'Al volver a abrir la app sigue en modo automático; si el teléfono no deja hablar, pide tocar una vez');
  click({ data: { act: 'auto-resume' } });
  ok(speechSynthesis.cur && speechSynthesis.cur.text === 'Seguimos en modo automático.' && has('Leyendo'), 'Al tocar "Seguir" lee el paso en el que iba');
  click({ data: { act: 'auto-exit' } });
  ok(!has('autobar') && !camOn() && has('Primer lavado de manos'), 'Salir del modo automático apaga la cámara y deja el paso en modo táctil');
  click({ data: { act: 'home-ask' } });
  click({ data: { act: 'home-yes' } });

  console.log(fails ? `\n${fails} fallas` : '\nTodo bien');
  process.exit(fails ? 1 : 0);
})();
