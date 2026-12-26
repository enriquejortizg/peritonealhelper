// Diálisis Contigo · Copyright (C) 2026 Enrique Ortiz · SPDX-License-Identifier: GPL-3.0-or-later
// CONTENIDO DE LA APP: los textos que se ven y se escuchan, los horarios, el teléfono y las bolsas.
// Se puede revisar y cambiar sin tocar el código (docs/index.html). Reglas:
//   - Los textos van entre comillas simples ('...'). Si un texto lleva un apóstrofo, escríbalo como \'.
//   - Cada elemento de una lista termina en coma, menos el último.
//   - Frases cortas, una idea por frase, tratando de "usted". El texto de un paso no repite su título.
//   - pic es el nombre de un dibujo que ya existe en el código (constante P de docs/index.html).
//   - Después de cambiar algo, suba la versión (APP_VERSION en index.html y VERSION en sw.js) y corra
//     las pruebas: node tests/flujo.test.js. Si no sube la versión, los teléfonos no reciben el cambio.
window.CONTENIDO = (function () {
  // ---------- Textos (en revisión) ----------
  // Pasos dictados por una enfermera del servicio (27/11/2026). Falta la aprobación formal del equipo de nefrología.
  // "Antes de empezar". Cada punto tiene un detalle (botón de información) con lo que hay que hacer
  // para darlo por cumplido. Pendiente de validar con el equipo de nefrología.
  //   label: texto de la lista · items: qué hacer · ask: lo que hay que confirmar con la enfermera (opcional)
  const PREP = [
    {
      label: 'El paciente se bañó y se lavó las manos',
      items: [
        'El paciente se baña antes del recambio.',
        'Si hay costras alrededor del orificio del catéter, las lava en el baño con un pedazo de jabón que usa solo para eso.',
        'Se lava bien las manos con agua y jabón.'
      ]
    },
    {
      label: 'La habitación está cerrada y solo con lo necesario',
      items: [
        'Deje en la habitación solo lo estrictamente necesario. Saque las cajas.',
        'Cierre las puertas y las ventanas.',
        'Apague el ventilador y el aire acondicionado, mejor media hora antes.',
        'Si el cuarto está húmedo, trate de secarlo.',
        'Saque a las mascotas.',
        'Pida que nadie entre ni salga durante el recambio.'
      ]
    },
    {
      label: 'Uñas cortas, sin anillos, reloj ni pulseras',
      items: [
        'Las uñas, cortas y sin esmalte.',
        'Quítese anillos, pulseras y reloj.',
        'Súbase las mangas hasta el codo.'
      ]
    },
    {
      label: 'La mesa 1 está limpia y con todo el material',
      items: [
        'Limpie la mesa 1 con una limpieza normal.',
        'Ponga encima dos bolsas completas, con la concentración que le indicó el médico: una para usar y otra de repuesto, por si una se cae o tiene una fuga.',
        'Ponga también los pañitos, la pinza, el Exsept, el alcohol y la bandeja. Tenga listo el paral o el pie de amigo.',
        'Prepare una segunda mesa aparte: la mesa 2. Ahí va todo lo que ya limpió. Si no tiene dos mesas, puede apoyar el material sin limpiar en la cama.'
      ]
    },
    {
      label: 'Lavé en la bandeja el Exsept, la pinza y el alcohol',
      items: [
        'En la bandeja, lave el Exsept, la pinza y el frasco de alcohol con agua y el jabón antiséptico del programa.'
      ]
    }
  ];
  // Cada paso puede tener video: ruta del archivo, por ejemplo video: 'videos/lavado-manos.mp4'.
  // Sin video, el botón "Ver video" aparece deshabilitado.
  //   items: lista corta opcional, se muestra numerada en la misma pantalla y se lee con Escuchar.
  //   subs: subpasos con pantalla propia, para los pasos que hay que explicar uno por uno.
  //     Cada subpaso: { title, text (opcional), tip (opcional), pic (opcional, si no usa el del paso), video (opcional) }.
  //     El paso se muestra primero con el resumen y el reloj, y luego cada subpaso en su pantalla.
  //   subLabel: cómo se llama cada subpaso en pantalla ("Movimiento 3 de 8"). Por defecto, "Parte".
  const WASH = 'Frote las manos hasta que termine el reloj';
  // Textos: frases cortas, una idea por frase. El texto no repite el título, porque se leen seguidos.
  // Desde 0.0.14.1 se agregan detalles y "porqués" de un video de enfermería usado como referencia.
  const STEPS = [
    { pic: 'mask', title: 'Póngase la mascarilla', text: 'Usted y el paciente. Debe tapar nariz y boca.', tip: 'Protege de los microbios de la boca y la nariz, que causan infecciones. No la toque más. Si la toca, lávese las manos.' },
    { pic: 'hands', title: 'Lave el lavamanos', text: 'Use jabón por todos lados. Enjuáguelo echando el agua hacia atrás, para que caiga en la batea.' },
    { pic: 'faucet', title: 'Primer lavado de manos', text: 'Este lavado es solo para limpiar todo el material. Use agua y jabón. Enjuague con las manos hacia arriba. No las sacuda: el agua sucia volvería a los dedos.', tip: 'Séquese con una servilleta, igual que se lavó. Cierre el grifo con ella y bótela. Deje otra servilleta sobre la llave del grifo, para no tocarla en los otros lavados.', timer: 60, timerLabel: WASH },
    { pic: 'cloth', title: 'Doble el paño', text: 'Use un paño solo para la diálisis. Dóblelo dos veces, en cuadrado. Cada cara es para una cosa.',
      items: ['Cara 1: la que se ve.', 'Cara 2: el otro lado.', 'Caras 3 y 4: voltee el segundo doblez.', 'Cara 5: ábralo. Use el lado que nunca tocó.'] },
    { pic: 'table', title: 'Cara 1: limpie la mesa 2', text: 'Ponga alcohol en el paño, no en la mesa: así no levanta polvo. Limpie de adentro hacia afuera. Termine con los bordes, donde empezó.', tip: 'El último borde es el que tiene delante, porque lo roza con el cuerpo.' },
    { pic: 'inspect', title: 'Cara 2: limpie las bolsas', text: 'Limpie de lo más grande a lo más pequeño: primero las bolsas. Ponga alcohol en la cara 2.',
      subs: [
        { title: 'El frente', text: 'De arriba hacia abajo, sin devolverse. Pase por todos los pliegues.' },
        { title: 'Los bordes', text: 'Todos los bordes, también el de abajo.' },
        { title: 'El otro lado', text: 'Voltee la bolsa. Limpie el otro lado igual.' },
        { title: 'Déjela en la mesa 2', text: 'Limpie la esquina por donde la agarró. Lo que toque, lo limpia.' },
        { title: 'La bolsa de repuesto', text: 'Limpie la otra bolsa igual. Sirve si una se cae o tiene una fuga.' }
      ] },
    { pic: 'bottle', title: 'Cara 3: limpie el Exsept', text: 'Ponga alcohol en la cara 3. Frote la base. Suba dando vueltas hasta la tapa.', tip: 'Quite la tapa con el paño, sin tocarla. Déjela boca abajo, aparte. Limpie la parte que quedó debajo de la tapa y ponga el Exsept en la mesa 2.' },
    { pic: 'clampopen', title: 'Cara 4: limpie la pinza', text: 'Ponga alcohol en la cara 4. Límpiela abierta, también los dientes. Limpie los dos lados. Déjela en la mesa 2.' },
    { pic: 'pole', title: 'Cara 5: limpie el paral o pie de amigo', text: 'Abra el paño. Ponga alcohol en el lado que nunca tocó. Limpie lo que va a sostener la bolsa.', tip: 'Si usa pie de amigo en lugar de paral, límpielo siempre desde la base hacia afuera: los lados y la parte de arriba.',
      subs: [
        { title: 'La parte de arriba', text: 'Donde se cuelga la bolsa. Límpiela de adentro hacia afuera, sin devolverse.' },
        { title: 'El tubo', text: 'Bájelo dando vueltas, hasta las patas.' }
      ] },
    { pic: 'trash', title: 'Aparte o bote el paño', text: 'Si es servilleta, bótela. Si es pañito de tela, apártelo para lavar. No lo vuelva a usar en este recambio.' },
    { pic: 'hands', title: 'Segundo lavado de manos', text: 'Use agua y jabón. Enjuague con las manos hacia arriba, sin sacudir. Séquese con una servilleta o pañito limpio y cierre el grifo con ella.', tip: 'Este lavado es para abrir el empaque y preparar la línea.', timer: 60, timerLabel: WASH },
    { pic: 'pack', title: 'Abra el empaque', text: 'Rásguelo por la primera pestaña. Si no se abre todo, use la segunda. Deje el material a su derecha, para no tumbar nada al sacarlo.', tip: 'Todavía no saque nada.' },
    { pic: 'lineclosed', title: 'Prepare la línea del paciente', text: 'Ponga un pañito limpio. Saque la línea de la fajita y póngala encima. Déjela lista: después del lavado solo tendrá que agarrarla y conectar.', tip: 'Revise que la línea esté cerrada: las dos marcas quedan alineadas. El paciente puede ayudar.' },
    { pic: 'look', title: 'Mire el orificio', text: 'Mire la piel donde sale el catéter. No debe tener costras, líquido ni pus.', tip: 'Si ve líquido, pus o la piel roja, avise a la doctora.' },
    { pic: 'line', title: 'Rocíe la línea con alcohol', text: 'La línea que está sobre el pañito.' },
    { pic: 'hands', title: 'Lavado de manos quirúrgico', text: 'Use agua y jabón. Tenga las manos a la altura del pecho. Haga cada movimiento 10 veces.', tip: 'Puede cerrar el grifo mientras frota. Si le falta jabón, ponga un poco más.', subLabel: 'Movimiento',
      subs: [
        { title: 'Palma con palma', text: 'Hágalo 10 veces.' },
        { title: 'Palma con dorso', text: 'En las dos manos. Hágalo 10 veces.' },
        { title: 'Dedo por dedo', text: 'Hágalo 10 veces.' },
        { title: 'Uñas y cutícula', text: 'Hágalo 10 veces.' },
        { title: 'Candadito', text: 'Entrelace los dedos: así termina de limpiar las uñas. Hágalo 10 veces.' },
        { title: 'Los pulgares', text: 'Frótelos con los dedos de la misma mano, siempre hacia afuera. Hágalo 10 veces.' },
        { title: 'Entre los dedos', text: 'Hacia afuera y luego hacia adentro. Hágalo 10 veces.' },
        { title: 'De la muñeca al codo', text: 'En círculos, con las manos hacia arriba. Hágalo 10 veces.' }
      ] },
    { pic: 'hands', title: 'Enjuague y seque', text: 'Primero enjuague y después seque.', tip: 'Si el lavamanos está fuera del cuarto, cúbrase las manos con la servilleta en el camino. Abra la puerta con ella.',
      subs: [
        { title: 'Enjuague', text: 'Las manos no se tocan. Empiece por las manos y siga hacia el codo. No las sacuda. Si el brazo no cabe bajo el grifo, eche el agua hacia atrás.' },
        { title: 'Seque', pic: 'dry', text: 'Con un pañito limpio, a toquecitos, sin frotar. Use una cara para cada mano. Primero las manos, luego hacia el codo.' }
      ] },
    { pic: 'handsup', title: 'No toque nada más', text: 'Desde ahora, tenga las manos hacia arriba. Toque solo el material, ni su cara.', tip: 'Si toca algo, lávese las manos otra vez.' },
    { pic: 'inspect', title: 'Saque la bolsa y revísela', text: 'Saque el paquete con la mano que más usa. Bote el empaque. Revise tres cosas:',
      items: ['El color del tapón: es la concentración.', 'La fecha de vencimiento.', 'Que no tenga fugas.'], tip: 'Si tiene una fuga, use la bolsa de repuesto.' },
    { pic: 'pack', title: 'Separe la bolsa de drenaje', text: 'Las puntas de las líneas no deben tocar nada.',
      subs: [
        { title: 'Voltee el paquete', text: 'Quite los precintos. Bótelos a la derecha, sin pasar sobre el material.' },
        { title: 'Quite la envoltura', text: 'Es la bolsa que cubre la bolsa de drenaje.' },
        { title: 'Despegue las líneas', text: 'Sepárelas de la bolsa. Las puntas no deben tocar nada.' },
        { title: 'Despegue la bolsa de drenaje', text: 'Si queda pegada, el líquido no sale bien. Esta bolsa sí puede tocar abajo.' }
      ] },
    { pic: 'parts', title: 'Conozca las partes', text: 'Así entiende mejor los pasos que siguen.',
      items: ['Línea blanca: la de infusión. Trae el líquido nuevo.', 'Línea verde: la de drenaje. Lleva el líquido a la bolsa de abajo.', 'Acople verde: está en la línea blanca. Se usa en la conexión.', 'Cámara azul: viene yodada para dar más seguridad y evitar infecciones.', 'Acople rojo: se usa en la desconexión.', 'Obturador inviolable: va junto al acople rojo. Se usa solo para desconectar.', 'Línea de transferencia: la del paciente. Se cambia cada 6 meses.'] },
    { pic: 'fill', title: 'Cuelgue la bolsa', text: 'En el paral va solo la bolsa de solución. La de drenaje va en el suelo.' },
    { pic: 'clamp', title: 'Ponga la pinza', text: 'En la línea blanca, a unos 10 centímetros de la unión. Es la línea de infusión.' },
    { pic: 'grip', title: 'Sostenga las líneas', text: 'Agarre la línea por el área verde junto a la conexión, sin rozar la punta. Ponga la línea de la bolsa (la del tapón de color y la cámara azul) entre el índice y el dedo del medio. Con el pulgar, sostenga la línea del paciente. Con los otros dedos, sostenga las demás líneas.' },
    { pic: 'connect', title: 'Quite los tapones y ponga Exsept', text: 'Empiece por el tapón más lejos del paciente.', tip: 'No toque las puntas.',
      subs: [
        { title: 'El primer tapón', text: 'Es el de la bolsa. Aflójelo y quítelo. Ponga un puff de Exsept, a unos 10 centímetros.' },
        { title: 'El tapón del paciente', text: 'Agárrelo por detrás, sin pasar la mano frente a las puntas. Aflójelo, quítelo y ponga un puff de Exsept.' }
      ] },
    { pic: 'connect', title: 'Conecte', text: 'Hágalo sin apuro. Lo importante es hacerlo seguro.', tip: 'Cuide de no halar el catéter.' },
    { pic: 'drain', title: 'Drene el líquido', text: 'Abra la línea del paciente. Si sale líquido, espere a que salga todo. Luego cierre la línea.', tip: 'Ábrala siempre, aunque crea que no tiene líquido. Termina cuando deja de salir.' },
    { pic: 'flush', title: 'Saque el aire de la línea', text: 'Deje cerrada la línea del paciente. Rompa el acople verde y quite la pinza de la línea blanca. Cuente hasta 5: el aire se va a la bolsa de drenaje. Luego ponga la pinza en la línea verde (de drenaje).', tip: 'El aire en la barriga duele mucho.', timer: 5, timerLabel: 'Cuente hasta 5' },
    { pic: 'fill', title: 'Pase el líquido nuevo', text: 'Revise que no haya aire en la línea blanca. Abra la línea del paciente. Deje pasar todo el líquido.', tip: 'Termina cuando la bolsa queda vacía.' },
    { pic: 'disconnect', title: 'Desconecte', text: 'Siga estos pasos en orden.', tip: 'El líquido se queda en la barriga el tiempo que dijo el médico.',
      subs: [
        { title: 'Cierre la línea del paciente' },
        { title: 'Cierre el obturador inviolable' },
        { title: 'Ponga la pinza en las dos líneas', text: 'Así no se moja.' },
        { title: 'Baje la bolsa' },
        { title: 'Rompa el acople rojo' },
        { title: 'Separe la bolsa y guarde la línea', text: 'La línea del paciente queda corta y tapada. Guárdela en la fajita.' }
      ] },
    { pic: 'scale', title: 'Pese y mire el líquido', text: 'Pese la bolsa de drenaje y mire el líquido. Luego le preguntamos cómo se ve.', tip: 'Lleve su registro a cada consulta.' }
  ];
  // Señales de alarma. key identifica cada una y su dibujo (ALARM_ICONS en index.html); no la cambie.
  // turbio y sangre deben ser las dos primeras: también se usan al elegir cómo se ve el líquido.
  //   title: nombre · what: qué puede ser · todo: qué hacer
  const ALARMS = [
    { key: 'turbio', title: 'Líquido turbio', what: 'Puede ser una infección (peritonitis).', todo: 'Guarde la bolsa sin tirarla y llame hoy mismo al hospital.' },
    { key: 'sangre', title: 'Líquido con sangre', what: 'Puede tener varias causas.', todo: 'Guarde la bolsa y llame al hospital para avisar.' },
    { key: 'nodrena', title: 'El líquido no sale', what: 'La línea puede estar doblada o tapada.', todo: 'Revise que la línea esté abierta y sin dobleces, y que la bolsa de drenaje esté despegada. Si sigue sin salir, llame al hospital.' },
    { key: 'fiebre', title: 'Fiebre o escalofríos', what: 'Puede ser una infección.', todo: 'Tome la temperatura y llame al hospital.' },
    { key: 'dolor', title: 'Dolor fuerte de panza', what: 'Sobre todo si viene con líquido turbio.', todo: 'Llame al hospital. No espere al día siguiente.' },
    { key: 'orificio', title: 'Orificio rojo o con pus', what: 'La piel alrededor del catéter está roja, hinchada, duele o sale pus.', todo: 'Mantenga limpio el orificio y llame al hospital.' },
    { key: 'linea', title: 'Se rompió la línea del paciente', what: 'La línea de transferencia se cortó, se rajó o se zafó.', todo: 'Es una emergencia. Venga de inmediato al hospital.' }
  ];

  // ---------- Datos del hospital ----------
  // Unidad y teléfono que se proponen en la configuración inicial.
  const DEFAULTS = { unit: 'Unidad de Diálisis Peritoneal', phone: '55 0000 0000' };
  // Concentraciones de la bolsa, por el color del tapón. Solo 1,5 % = amarillo está confirmado (video de referencia);
  // los demás porcentajes y colores dependen de la marca y faltan por confirmar con la enfermera.
  const CONCS = [
    { key: '1.5', label: '1,5 %', color: '#f2c94c', name: 'amarillo' },
    { key: '2.5', label: '2,5 %', color: '#3fae5a', name: 'verde' },
    { key: '4.25', label: '4,25 %', color: '#d64545', name: 'rojo' }
  ];
  // Horarios que se proponen según los recambios al día (de 1 a 4).
  const SCHEDULES = {
    1: ['08:00'],
    2: ['08:00', '20:00'],
    3: ['07:00', '14:00', '21:00'],
    4: ['07:00', '12:00', '17:00', '22:00']
  };

  // Conversión de balanza (kg) a ml para la bolsa de drenaje.
  // density: densidad del líquido drenado en g/ml (estándar clínico: 1 g = 1 ml; el líquido peritoneal real es ~1,01 g/ml).
  // tareG: peso de la bolsa vacía en gramos si el hospital pide restarlo (0 si se anota el peso directo).
  const SCALE = { density: 1, tareG: 0 };

  return { PREP, STEPS, ALARMS, DEFAULTS, CONCS, SCHEDULES, SCALE };
})();
