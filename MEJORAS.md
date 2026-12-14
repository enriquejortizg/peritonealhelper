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
- [ ] **Pedir lo que marca la balanza** en lugar de "ml" y convertir (falta que la enfermera diga cómo:
  peso de la bolsa vacía, 1 g ≈ 1 ml).
- [ ] Revisar con la enfermera si agregar el aspecto "con hilos o fibrina" y la presión arterial (opcional).

### 2. Sin internet y datos guardados
- [ ] `sw.js`: al abrir, hoy intenta primero la red (`fetch` de la navegación). Con mala señal la app tarda en abrir.
  Cambiar a "primero lo guardado y actualizar por detrás", o ponerle un límite de 2 a 3 s a la red.
- [ ] Fuentes de Google (`<link>` en `docs/index.html`): guardarlas junto a la app o usar fuentes del sistema
  (sin internet la primera vez se ven otras fuentes, y se avisa a un tercero).
- [ ] Pedir `navigator.storage.persist()` para que el navegador no borre el registro.
- [ ] "Guardar copia" y "Recuperar copia" del registro y la configuración en un archivo (Ajustes).
- [ ] Limitar el crecimiento del registro (archivar o resumir lo que tenga más de unos 90 días).

### 3. Uso diario
- [ ] Resumen de los **últimos 7 días** en Mi registro y en el resumen copiable (balance diario y tendencia del peso).
- [ ] Aviso en Inicio cuando un recambio se atrasó (más de 2 h de su hora sin anotar nada).
- [ ] Esconder "Ver video" mientras ningún paso tenga `video` (un botón gris confunde).

### 4. Accesibilidad y código
- [ ] `#app` tiene `aria-live="polite"` y se reescribe completo en cada `render()`: un lector de pantalla lee todo
  cada vez. Anunciar solo el título y mover el foco a él.
- [ ] Separar el contenido (`PREP`, `STEPS`, `ALARMS`) en un `contenido.json`, para que la enfermera revise
  solo textos y para tener versiones por hospital. Implica ajustar `sw.js`, la presentación y la prueba.
- [ ] Más pruebas del registro (balance, concentración, totales por día).

## Hecho
- [x] 0.0.18.1: los recambios con alarma también anotan cuánto salió (2000 ml por defecto); "Drenado hoy" y el
  resumen ya no muestran `NaN`; al terminar con alarma recuerda llamar y no dice que bote la bolsa.
- [x] 0.0.19.1: balance (ultrafiltración) por recambio y por día en Mi registro, la pantalla final y el resumen copiable;
  concentración de la bolsa en Anotar (`CONCS`, la última usada por defecto).
