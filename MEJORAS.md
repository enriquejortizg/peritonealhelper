# Plan de mejoras

Lista de mejoras pendientes, en orden de prioridad, salida de una revisión de la app (diciembre de 2026).
Sirve para retomar el trabajo con cualquier persona o modelo: antes de empezar, lea `CLAUDE.md`
(restricciones, estructura y forma de trabajar) y siga sus pasos (rama nueva, subir versión, pruebas,
regenerar la presentación, PR).

Al terminar un punto, márquelo con `[x]`, anote la versión y muévalo a "Hecho".

## Criterios que pidió el usuario
- Los campos numéricos **mantienen un valor por defecto** (es más fácil ajustar desde él que escribir desde cero).
  Por ejemplo, el volumen drenado propone 2000 ml y la concentración propone la última usada.
- Textos en español, de "usted", frases cortas, pensados para personas nerviosas o que leen poco.
- Costo cero, sin servidor, todo funciona sin internet y los datos quedan solo en el teléfono.

## Pendiente

### 1. Datos clínicos del registro
- [ ] Confirmar con la enfermera los porcentajes y colores de `CONCS` (solo 1,5 % = amarillo está confirmado).
- [ ] Confirmar con la enfermera si ajustar `SCALE.density` (hoy `1` g/ml) o `SCALE.tareG` (peso de bolsa vacía, hoy `0` g) en `docs/contenido.js`.
- [ ] Revisar con la enfermera si agregar el aspecto "con hilos o fibrina" y la presión arterial (opcional).

### 2. Sin internet y datos guardados
Hecho en 0.0.20.1 (ver "Hecho"). Nota: el registro **no se borra** nunca solo, porque son datos clínicos;
ocupa poco (unos 150 KB por año). Mi registro muestra los últimos 30 días y lo anterior va en la copia.

### 3. Uso diario
- [ ] Revisar con la enfermera el margen del aviso de recambio atrasado (`LATE_MIN`, hoy 2 h).
- Descartado por el usuario: esconder "Ver video" cuando el paso no tiene video. Los botones se quedan.

### 4. Accesibilidad y código
- [ ] `#app` tiene `aria-live="polite"` y se reescribe completo en cada `render()`: un lector de pantalla lee todo
  cada vez. Anunciar solo el título y mover el foco a él.
- [ ] Versiones por hospital: hoy hay un solo `docs/contenido.js`. Si llegan otros hospitales, decidir cómo elegir
  el suyo (por ejemplo, desde el código QR de configuración).
- [ ] Más pruebas del registro (concentración con varias marcas, cambio de día a medianoche).

## Hecho
- [x] 0.0.18.1: los recambios con alarma también anotan cuánto salió (2000 ml por defecto); "Drenado hoy" y el
  resumen ya no muestran `NaN`; al terminar con alarma recuerda llamar y no dice que bote la bolsa.
- [x] 0.0.19.1: balance (ultrafiltración) por recambio y por día en Mi registro, la pantalla final y el resumen copiable;
  concentración de la bolsa en Anotar (`CONCS`, la última usada por defecto).
- [x] 0.0.20.1: la app abre la versión guardada si la red tarda más de 2,5 s (`NET_WAIT` en `sw.js`); fuentes
  guardadas con la app (`docs/fonts`, licencia OFL; la presentación sigue usando las de Google); `storage.persist()`;
  "Guardar copia" y "Recuperar copia" (Ajustes y bienvenida); Mi registro muestra los últimos 30 días; resumen de
  los **últimos 7 días** (recambios, balance, peso y días con alarma) con la tendencia del peso, también en el
  resumen copiable; prueba nueva `tests/sw.test.js`.
- [x] 0.0.21.1: aviso de **recambio atrasado** en Inicio (más de 2 h de su hora sin anotar; se puede escuchar);
  **contenido separado** en `docs/contenido.js` (`PREP`, `STEPS`, `ALARMS`, `DEFAULTS`, `CONCS`, `SCHEDULES`), con instrucciones
  para quien lo edite. Se eligió `.js` y no `.json`: carga sin esperas, permite comentarios y funciona en la presentación.
- [x] 0.0.22.1: ajustes tras revisar el video de referencia (mascarilla antes del lavamanos, agarre de líneas, desconexión, pinza, pie de amigo, cámara azul yodada, paño/servilleta); se quita el reloj de 5 min en el lavado quirúrgico; dibujo nuevo de línea cerrada (`lineclosed`); ingreso en **kg (balanza) o ml** con conversión automática en Anotar (`SCALE` en `contenido.js`).
