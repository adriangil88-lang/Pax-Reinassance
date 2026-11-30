/* Tutorial: lecciones con test + entrenador (consejos durante la partida). Reglas según el reglamento. */
(function () {
  const IMG = (f, c) => `<img class="tu-img ${c || ''}" src="${f}" alt="">`;
  const PIECES = ['wk', 'bk', 'rk', 'wr', 'br', 'rr', 'wb', 'bb', 'rb'].map(x => IMG('img/s/' + x + '.webp', 'pc')).join('');
  const LESSONS = [
    { id: 'l1', t: 'Qué es Pax Renaissance', pages: [
      { h: 'Eres banquero en el Renacimiento', p: ['Entre 1460 y 1530 (cada turno son unos dos años) financias reyes y repúblicas, patrocinas viajes de descubrimiento, te unes a sociedades secretas o desencadenas la yihad o la inquisición.', 'Tus decisiones deciden hacia dónde irá Europa: imperialismo, globalización comercial, ciencia y arte bajo la ley, o totalitarismo religioso.'] },
      { h: 'Cómo se gana', p: ['Hay cuatro victorias: <b>Santa</b>, <b>Imperial</b>, <b>Globalización</b> y <b>Renacimiento</b>. Al principio ninguna está activa.', 'Dos cartas de <b>Cometa</b> están cerca del final de los mazos. Quien compra una elige qué carta de victoria se activa. Desde entonces, cualquier jugador puede gastar una acción para <b>declarar la victoria</b> si cumple las condiciones de esa carta.', 'Si los dos mazos se agotan, gana quien tenga más Prestigio de Patrocinio (🎨); el empate lo rompe quien tenga más florines.'] },
      { h: 'Un turno en una frase', p: ['En tu turno eliges <b>2 acciones</b> y después se refresca el mercado. Puedes saltarte una acción.'] }],
      q: { q: '¿Cuántas acciones haces en tu turno?', o: ['1', '2', '3', 'Las que quieras'], a: 1, e: 'Dos acciones por turno (y puedes saltarte una). Después se refresca el mercado.' } },
    { id: 'l2', t: 'El mapa y las piezas', pages: [
      { h: 'Cartas de Mapa', img: IMG('img/m/3A.webp', 'card'), p: ['El mapa se forma con 10 Cartas de Mapa, una por Imperio (Inglaterra, Francia, Sacro Imperio, Hungría, Bizancio, Portugal/Castilla, Aragón, Estados Pontificios, Otomanos y Mamelucos).', 'En cada carta hay <b>Ciudades</b> (como Budapest o Belgrado en Hungría) donde se colocan Caballos y Torres, y <b>Fronteras</b> entre dos cartas donde van las <b>Concesiones</b> (cubos de tu color) y los Piratas.'] },
      { h: 'Las piezas', img: '<div class="tu-row">' + PIECES + '</div>', p: ['El color indica la religión: <b>blanco</b> católica, <b>negro</b> islámica, <b>rojo</b> reformista.', '<b>Caballos y Torres</b> en las Ciudades forman la Clase Dominante. Los <b>Alfiles</b> van en cartas de Muestrario y silencian sus Ops (menos la religiosa). Los <b>Peones</b> representan a los campesinos.', 'Las piezas de la Clase Dominante y los Piratas no pertenecen a ningún jugador: cualquiera puede usarlas en una guerra de religión o para su victoria.'] },
      { h: 'Imperios', p: ['Un Imperio es una carta que puede ser Monarquía (con Rey) o República, según la cara. Las piezas <b>Sometidas</b> a un Imperio se guardan en su carta como siervos.', 'Una carta de Imperio que estará en tu Muestrario te da sus Ops y su Prestigio.'] }],
      q: { q: '¿Dónde se colocan las Concesiones (cubos de tu color)?', o: ['En las Ciudades', 'En las Fronteras entre dos cartas de mapa', 'En tu Mano', 'En el Mercado'], a: 1, e: 'Las Concesiones van en las Fronteras. En las Ciudades se colocan Caballos y Torres.' } },
    { id: 'l3', t: 'Cartas, Muestrario y Mano', pages: [
      { h: 'Anatomía de una carta', img: IMG('img/c/60.webp', 'card'), p: ['Ejemplo: <b>Duke of Milan</b>.', '• Abajo a la izquierda: su <b>Ubicación</b> (Aragón) y en el pie el lado <b>WEST</b> (Oeste).', '• Iconos morado y rojo: sus <b>Ops</b> (Impuestos y Asedio).', '• Banda con la bomba: un <b>ahora-o-nunca</b> (aquí, una Conspiración).', '• Arriba a la izquierda: los <b>Agentes</b> que colocas al jugarla (Caballos).'] },
      { h: 'Muestrario y Mano', p: ['Tu <b>Muestrario</b> es la fila de cartas jugadas delante de ti. Las cartas del <b>Oeste</b> se colocan a la izquierda y las del <b>Este</b> a la derecha. Las Ops se activan por lado.', 'Tu <b>Mano</b> admite como máximo <b>2 cartas</b> (algunas cartas lo cambian, como Gutenberg o Höchstetter, que la dejan ilimitada). Si te pasas, debes descartar enseguida.'] },
      { h: 'Prestigio', p: ['Algunas cartas dan Prestigio: ✝ católico, ✚ reformista, ☪ islámico, ⚖ ley, ⛵ descubrimiento, 🎨 patrocinio. Cuenta para las victorias.'] }],
      q: { q: '¿Cuántas cartas puedes tener en la Mano (sin habilidades especiales)?', o: ['1', '2', '3', '5'], a: 1, e: 'Dos. Si superas tu Tamaño de Mano debes descartar de inmediato.' } },
    { id: 'l4', t: 'Tu turno paso a paso', pages: [
      { h: 'Las acciones', p: ['Eliges 2 de estas acciones, en cualquier orden:', '1. <b>Comprar</b> una carta del Mercado (hasta 2 veces).', '2. <b>Jugar</b> una carta de tu Mano (hasta 2 veces).', '3. <b>Vender</b> una carta (hasta 2 veces).', '4. <b>Ops del Este</b> (una vez).', '5. <b>Ops del Oeste</b> (una vez).', '6. <b>Feria Comercial del Este</b> (una vez).', '7. <b>Feria Comercial del Oeste</b> (una vez).', '8. <b>Victoria</b>: gana la partida si cumples las condiciones.'] },
      { h: 'Refrescar el mercado', p: ['Tras tus dos acciones se cierran los huecos del Mercado hacia la izquierda y se rellena hasta tener 6 cartas por línea.', 'Si una carta bocarriba queda en la columna de coste cero, se da la vuelta: ya no puede comprarse y sirve para convocar una feria comercial.'] }],
      q: { q: '¿Cuántas veces por turno puedes realizar las Ops del Oeste?', o: ['Una', 'Dos', 'Tantas como cartas tengas', 'Ninguna, solo las del Este'], a: 0, e: 'Las Ops del Este y las del Oeste son acciones distintas, y cada una se hace una sola vez por turno.' } },
    { id: 'l5', t: 'El Mercado: comprar y vender', pages: [
      { h: 'Comprar', p: ['Hay dos líneas de Mercado, Este y Oeste, de 6 cartas. La primera carta bocarriba cuesta <b>1 florín</b>, la siguiente 2, luego 3…', 'Para pagar pones <b>1 florín en cada carta a la izquierda</b> de la que compras. Después coges la carta y <b>los florines que tenía encima</b> (no puedes usarlos para esa compra).', 'Si pones un florín en una carta, no puedes comprarla ese turno. Los Cometas se juegan al comprarlos y no ocupan la Mano.'] },
      { h: 'Vender', p: ['Descartas una carta de tu Mano o Muestrario y recibes <b>2 florines</b> de China. Si vendes una carta del Muestrario, pierdes también sus Vasallos y Piezas.'] }],
      q: { q: 'Compras la cuarta carta de la izquierda del Mercado. ¿Cuántos florines pagas?', o: ['1', '2', '3', '4'], a: 2, e: 'La columna de coste cero es la bocabajo; la cuarta carta cuesta 3 florines, que se reparten entre las tres cartas de su izquierda.' } },
    { id: 'l6', t: 'Jugar cartas y colocar Agentes', pages: [
      { h: 'Jugar una carta', p: ['Pones una carta de tu Mano en tu Muestrario: la del Oeste a la izquierda, la del Este a la derecha.', 'Después puedes colocar los <b>Agentes</b> que muestra la carta. Es opcional: puedes poner todos, algunos o ninguno.'] },
      { h: 'Dónde van los Agentes', p: ['<b>Alfil</b>: en la propia carta, o en cualquier carta de Muestrario con la misma Ubicación (incluso de un rival).', '<b>Torres y Caballos</b>: en Ciudades de la Carta de Mapa indicada. Si la Ciudad está ocupada, <b>Sometes</b> esa pieza y pagas 1 florín por pieza.', 'Las cartas con bomba permiten un <b>ahora-o-nunca</b>: lo anuncias antes de colocar nada.'] }],
      q: { q: 'Si no activas ningún ahora-o-nunca, ¿es obligatorio colocar los Agentes de la carta?', o: ['Sí, todos', 'No, es opcional', 'Solo los Alfiles', 'Solo los Caballos'], a: 1, e: 'Sin ahora-o-nunca, colocar Agentes es opcional: todos, algunos o ninguno.' } },
    { id: 'l7', t: 'Las Ops', pages: [
      { h: 'Cuatro colores', p: ['Cada carta puede hacer <b>una sola Op</b> por acción de Ops, aunque tenga varios iconos.', '• <b>Religiosa</b> (celeste): <i>Inquisidor</i> mueve un Alfil. Es la única Op que un Alfil no silencia.', '• <b>Económica</b> (naranja): <i>Comercio</i>, coges 1 florín de una carta del Mercado.', '• <b>Políticas</b> (moradas): <i>Decapitar</i>, <i>Impuestos</i>, <i>Someter</i> y <i>Votación</i>.', '• <b>Militares</b> (rojo oscuro): <i>Corsario</i>, <i>Asedio</i> y <i>Campaña</i>.'] },
      { h: 'Las Ops políticas', p: ['<b>Decapitar</b>: descarta una carta de cualquier Muestrario con tu misma Ubicación (no a sí misma).', '<b>Impuestos</b>: una Concesión en la frontera paga 1 florín a China o es Sometida, y su dueño pone una Leva en el Imperio.', '<b>Someter</b>: quita una pieza del Mapa y la guardas como Sometida en el Imperio. Ganas 1 florín.', '<b>Votación</b>: provoca un Cambio de Régimen en un Imperio. Pagas un florín por cada pieza Sometida y necesitas más Concesiones que nadie en sus Fronteras.'] },
      { h: 'Las Ops militares', p: ['<b>Asedio</b>: elimina una Torre, Caballo o Pirata en la Ubicación de la carta.', '<b>Corsario</b>: mueve un Pirata en el Mapa, como el Inquisidor mueve un Alfil.', '<b>Campaña</b>: ataca un objetivo adyacente a la Ubicación de la carta.', 'Las Ops solo pueden tener como objetivo lo que muestra su icono. Puedes elegir tus propias cartas o piezas (un «hombre de paja»).'] }],
      q: { q: '¿Qué Op política te da 1 florín al retirar una pieza del Mapa?', o: ['Decapitar', 'Impuestos', 'Someter', 'Votación'], a: 2, e: 'Someter retira una pieza del Mapa, la guarda como Sometida en su Imperio y te da 1 florín.' } },
    { id: 'l8', t: 'Ferias Comerciales', pages: [
      { h: 'Convocar una feria', p: ['Con esta acción descartas la carta <b>bocabajo</b> de la línea Este u Oeste. Esa carta no se compra: sirve de feria.', 'Los <b>beneficios</b> son los florines sobre esa carta más 1 florín de China (2 en partidas de 3 o 4 jugadores).'] },
      { h: 'El viaje', p: ['El viaje empieza en el Emporio negro (feria oriental) o blanco (occidental) y sigue la ruta. Los beneficios se reparten <b>primero al que convoca</b> y después a cada Concesión con dueño que se encuentre, hasta agotarlos.', 'Donde acaba el viaje, los Imperios recorridos reclutan <b>Levas</b>: se pone una pieza del color del icono de una Ciudad libre. Si todas las Ciudades están ocupadas, el Imperio está <b>saturado</b>.', 'El viaje termina en el Sacro Imperio Romano (ruta blanca) o en los Mamelucos (ruta negra).'] }],
      q: { q: 'En una feria comercial, ¿quién cobra el primer beneficio?', o: ['El dueño de la primera Concesión', 'El jugador que convoca la feria', 'El jugador de su izquierda', 'Nadie, va a China'], a: 1, e: 'El iniciador cobra primero; luego cobran los propietarios de las Concesiones a lo largo de la ruta.' } },
    { id: 'l9', t: 'Ahora-o-nunca y Cambios de Régimen', pages: [
      { h: 'La bomba', p: ['Las cartas con icono de bomba permiten un <b>ahora-o-nunca</b>: lo anuncias al jugar la carta. Hay cinco tipos: cambio en el comercio, coronación, conspiración, revuelta de campesinos y guerra de religión (cruzada, reforma o yihad).'] },
      { h: 'Guerras y batallas', p: ['En una conspiración, revuelta o guerra de religión, tus Agentes (Torres incluyendo piratas, Caballos y Peones) atacan a los defensores de esa Ubicación.', 'Si queda algún superviviente, ganas y se produce un <b>Cambio de Régimen</b>: normalmente recibes el Imperio, un Rey y puedes poner una Concesión.', 'La Regla Sangrienta: una guerra de religión no puede activarse si no hay herejes que eliminar.'] },
      { h: 'Coronaciones y comercio', p: ['Una <b>coronación</b> casa a una Dama con un Rey que aún esté en el mazo de Imperios. Siempre produce un Rey (una República solo nace de un hombre de paja contra un Rey de tu propio Muestrario).', 'Un <b>cambio en el comercio</b> mueve un disco de quiebra para tapar un Emporio y redirige la Ruta Comercial.'] }],
      q: { q: 'Si una guerra de religión no tiene herejes que eliminar, ¿puede activarse?', o: ['Sí, siempre', 'No (Regla Sangrienta)', 'Solo en el Este', 'Solo con un Alfil'], a: 1, e: 'La Regla Sangrienta lo impide: debe haber herejes (piezas de otro color) en la Ubicación objetivo.' } },
    { id: 'l10', t: 'Cómo se gana', pages: [
      { h: 'Las cuatro victorias', p: ['<b>Santa</b>: más Prestigio en la religión suprema (más Alfiles propios y más piezas en sus teocracias que las otras dos religiones).', '<b>Imperial</b>: al menos 2 Reyes más que el rival con más Reyes (3 más en partidas de 2).', '<b>Globalización</b>: 2 Concesiones más que el rival con más Concesiones y más Prestigio de Descubrimiento.', '<b>Renacimiento</b>: más Repúblicas que nadie y al menos 2 Prestigios de Ley más.'] },
      { h: 'Declarar la victoria', p: ['La victoria debe estar <b>activa</b> (por un Cometa). Cumpliendo las condiciones, gastas una acción de Victoria y la partida termina.', 'En la expansión, algunas victorias con antorcha cuestan 2 acciones.', 'Si los mazos se agotan, gana el Patrocinio.'] }],
      q: { q: '¿Qué hace falta para poder declarar una victoria?', o: ['Nada, en cualquier momento', 'Que esté activa por un Cometa y cumplir sus condiciones', 'Tener 10 florines', 'Haber jugado 20 turnos'], a: 1, e: 'Solo una carta de victoria activa, y cumplir sus condiciones, permite gastar la acción de Victoria.' } },
    { id: 'l12', t: 'Ejemplo de un turno completo', pages: [
      { h: 'Turno de ejemplo', p: ['Tienes 3 florines y la Mano vacía. Quieres crecer y cobrar.', '<b>Acción 1 · Comprar:</b> eliges la carta de la columna 2 del Mercado Oeste. Pones 1 florín en la carta de la columna 1 (a su izquierda) y 1 en la de coste cero, y te llevas la carta más los florines que tuviera encima.', '<b>Acción 2 · Jugar:</b> pones esa carta en tu Muestrario (Oeste a la izquierda) y colocas sus Agentes: un Caballo en una Ciudad libre.'] },
      { h: 'Fin del turno', p: ['Se cierran los huecos del Mercado y se rellena. Si una carta bocarriba cae en la columna de coste cero, se gira y pasa a ser una Feria posible.', 'En tu siguiente turno podrás activar las <b>Ops</b> de esa carta (una vez las del Oeste) o convocar la Feria.', 'Recuerda: puedes pasar una acción si ninguna te conviene.'] }],
      q: { q: 'En el ejemplo, ¿cuántas acciones has gastado al comprar y jugar la carta?', o: ['1', '2', '3', '0'], a: 1, e: 'Comprar es una acción y jugar es otra: las dos de tu turno.' } },
    { id: 'l13', t: 'Errores frecuentes', pages: [
      { h: 'Lo que suele confundirse', p: ['• Los florines que pones para comprar van a las cartas de la <b>izquierda</b>, no a China.', '• No puedes comprar una carta cuya compra pagaste con florines puestos en ella ese turno.', '• Las piezas de la Clase Dominante y los Piratas son de <b>todos</b>: no pertenecen a un jugador.', '• Un Alfil silencia todas las Ops de la carta salvo la religiosa.', '• Una carta hace <b>una sola</b> Op por acción de Ops.', '• Sin una carta de Victoria activada por un Cometa, nadie puede ganar por victoria.'] }],
      q: { q: '¿Qué Ops no silencia un Alfil?', o: ['Las militares', 'Las políticas', 'La religiosa', 'Ninguna'], a: 2, e: 'El Alfil silencia las Ops de su carta excepto la religiosa.' } },
    { id: 'l14', t: 'La expansión (opcional)', pages: [
      { h: 'Qué cambia', p: ['La expansión se activa al crear la partida. Añade cartas y habilidades nuevas, y las victorias con antorcha cuestan <b>2 acciones</b> en lugar de 1.', 'Algunas cartas cambian el Tamaño de Mano (por ejemplo, la dejan ilimitada); si luego la pierdes, descartas hasta el límite.', 'Las reglas base siguen igual; aprende primero con la partida básica.'] }],
      q: { q: '¿Cuántas acciones cuesta una victoria con antorcha en la expansión?', o: ['1', '2', '3', '4'], a: 1, e: 'Cuestan 2 acciones.' } },
    { id: 'l15', t: 'Ejemplo: una Feria Comercial', pages: [
      { h: 'Paso a paso', p: ['1. Hay una carta bocabajo en la columna de coste cero del Mercado Este con 2 florines encima. La descartas: es tu acción de Feria.', '2. Beneficios: 2 florines de la carta + 1 de China (partida de 2) = <b>3</b>.', '3. El viaje arranca en el Emporio negro. Tú, como iniciador, cobras primero; después cobra cada dueño de Concesión que aparezca en la ruta, hasta agotar los beneficios.', '4. Al acabar, los Imperios recorridos reclutan Levas y se comprueba la saturación.'] }],
      q: { q: 'Una feria tiene 2 florines sobre la carta en una partida de 2 jugadores. ¿Cuáles son los beneficios?', o: ['2', '3', '4', '1'], a: 1, e: '2 florines de la carta más 1 de China en partida de 2 jugadores.' } },
    { id: 'l16', t: 'Ejemplo: una guerra de religión', pages: [
      { h: 'Antes de lanzarla', p: ['Necesitas una carta con bomba de guerra de religión (cruzada, reforma o yihad) y herejes que eliminar en la Ubicación objetivo (Regla Sangrienta).', 'Anuncias el ahora-o-nunca <b>antes</b> de colocar nada.'] },
      { h: 'Resolución', p: ['Tus Agentes atacan a los defensores. Si queda algún superviviente, ganas la batalla y sigue un <b>Cambio de Régimen</b>: recibes el Imperio, un Rey y puedes poner una Concesión.', 'Si no queda ninguno, la guerra fracasa.'] }],
      q: { q: '¿Cuándo debes anunciar un ahora-o-nunca?', o: ['Después de colocar Agentes', 'Antes de colocar nada', 'Al final del turno', 'En el turno rival'], a: 1, e: 'Se anuncia antes de colocar ningún Agente.' } },
    { id: 'l17', t: 'Cometas y victorias activas', pages: [
      { h: 'Activar una victoria', p: ['Las dos cartas de Cometa están cerca del final de los mazos. Quien compra una la juega al instante (no ocupa Mano) y elige qué carta de victoria se activa.', 'Desde entonces cualquiera puede gastar una acción de Victoria si cumple las condiciones.', 'Controla qué victoria está activa: te dice qué debes impedir o buscar.'] }],
      q: { q: '¿Ocupa sitio en la Mano un Cometa comprado?', o: ['Sí, 1 carta', 'No, se juega al comprarlo', 'Sí, 2 cartas', 'Solo en 2 jugadores'], a: 1, e: 'Los Cometas se juegan al comprarlos y no ocupan la Mano.' } },
    { id: 'l11', t: 'Consejos para empezar', pages: [
      { h: 'Consejos (no son reglas)', p: ['• El <b>florín</b> manda: al principio tienes pocos. Las Ops de Comercio y Someter y vender una carta son formas de conseguirlos.', '• Comprar una carta <b>cargada de florines</b> del mercado es una ganancia: te llevas lo que tenga encima.', '• Mira <b>qué victoria está activa</b> y qué le falta a cada rival: puedes frenarla con Decapitar, Asedio o una Votación.', '• Pon <b>Concesiones</b> en rutas comerciales muy transitadas: cobrarás en cada feria.', '• Un <b>Alfil</b> rival silencia tus Ops; el Inquisidor lo mueve.', '• Practica en la <b>Partida guiada</b>: el entrenador te explica cada decisión.'] }],
      q: { q: '¿Qué ocurre al comprar una carta con florines encima?', o: ['Se pierden', 'Te los llevas con la carta', 'Van a China', 'Se reparten entre rivales'], a: 1, e: 'Cuando compras una carta te llevas también los florines que tenía encima.' } }
  ];

  const KEY = 'pr_tut';
  const done = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
  const mark = id => { try { const d = done(); if (!d.includes(id)) { d.push(id); localStorage.setItem(KEY, JSON.stringify(d)); } } catch (e) { } };
  const esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  function show(ctx) {
    const $ = s => document.querySelector(s);
    const m = ctx.showModal(''); m.onclick = null;
    function list() {
      const d = done();
      m.innerHTML = `<div class="box tu"><div class="tuh"><h3>Aprender a jugar</h3><button class="btn sm" data-close>✕</button></div>
      <p>Diecisiete lecciones breves con un test al final de cada una, basadas en el reglamento. Después, practica con la partida guiada.</p>
      <div class="tul">${LESSONS.map((l, i) => `<button class="tuli" data-i="${i}"><span class="tun">${d.includes(l.id) ? '✔' : i + 1}</span>${esc(l.t)}</button>`).join('')}</div>
      <p><button class="btn primary" id="tuMis">🎯 Misiones guiadas sobre el mapa (comprar, jugar, Agente, feria, Ops, vender)</button></p><p><button class="btn" id="tuExam">📝 Examen de repaso (10 preguntas)</button></p><p><button class="btn primary" id="tuPlay">Partida guiada · 2 jugadores, IA fácil</button></p><p><button class="btn" id="tuPlay3">Guiada · 3 jugadores, IA fácil</button> <button class="btn" id="tuPlayM">Guiada · 2 jugadores, IA media</button></p>
      <p><small style="color:var(--mute)">${d.length}/${LESSONS.length} lecciones completadas</small></p></div>`;
      m.querySelector('[data-close]').onclick = () => m.hidden = true;
      m.querySelectorAll('.tuli').forEach(b => b.onclick = () => lesson(+b.dataset.i, 0));
      $('#tuMis').onclick = () => { m.hidden = true; ctx.startGuided({ mission: true }); };
      $('#tuExam').onclick = () => exam();
      $('#tuPlay').onclick = () => { m.hidden = true; ctx.startGuided(); };
      $('#tuPlay3').onclick = () => { m.hidden = true; ctx.startGuided({ np: 3 }); };
      $('#tuPlayM').onclick = () => { m.hidden = true; ctx.startGuided({ level: 'medium' }); };
    }
    function lesson(i, pg) {
      const L = LESSONS[i], P = L.pages[pg];
      if (!P) return quiz(i);
      m.innerHTML = `<div class="box tu"><div class="tuh"><h3>${i + 1}. ${esc(L.t)}</h3><button class="btn sm" data-close>✕</button></div>
      <div class="tubody"><h4>${esc(P.h)}</h4>${P.img ? `<div class="tuimg">${P.img}</div>` : ''}${P.p.map(x => `<p>${x}</p>`).join('')}</div>
      <div class="tunav"><button class="btn sm" id="tuBack">${pg ? '◀ Anterior' : 'Índice'}</button><span class="tudots">${L.pages.map((_, k) => `<i class="${k === pg ? 'on' : ''}"></i>`).join('')}<i></i></span><button class="btn primary sm" id="tuNext">${pg === L.pages.length - 1 ? 'Test ▶' : 'Siguiente ▶'}</button></div></div>`;
      m.querySelector('[data-close]').onclick = () => m.hidden = true;
      $('#tuBack').onclick = () => pg ? lesson(i, pg - 1) : list();
      $('#tuNext').onclick = () => lesson(i, pg + 1);
    }
    function quiz(i) {
      const L = LESSONS[i], Q = L.q;
      m.innerHTML = `<div class="box tu"><div class="tuh"><h3>Test: ${esc(L.t)}</h3><button class="btn sm" data-close>✕</button></div>
      <div class="tubody"><h4>${esc(Q.q)}</h4><div class="tuopts">${Q.o.map((o, k) => `<button class="btn tuop" data-k="${k}">${esc(o)}</button>`).join('')}</div><p id="tuFb"></p></div>
      <div class="tunav"><button class="btn sm" id="tuBack">◀ Repasar</button><span></span><button class="btn primary sm" id="tuNext" hidden>${i < LESSONS.length - 1 ? 'Siguiente lección ▶' : 'Terminar'}</button></div></div>`;
      m.querySelector('[data-close]').onclick = () => m.hidden = true;
      $('#tuBack').onclick = () => lesson(i, 0);
      m.querySelectorAll('.tuop').forEach(b => b.onclick = () => {
        const ok = +b.dataset.k === Q.a; m.querySelectorAll('.tuop').forEach(x => x.disabled = true);
        b.classList.add(ok ? 'ok' : 'ko'); if (!ok) m.querySelectorAll('.tuop')[Q.a].classList.add('ok');
        $('#tuFb').innerHTML = `<b>${ok ? '¡Correcto!' : 'No exactamente.'}</b> ${esc(Q.e)}`; if (ok) mark(L.id);
        const nx = $('#tuNext'); nx.hidden = false; nx.onclick = () => i < LESSONS.length - 1 ? lesson(i + 1, 0) : list();
      });
    }
    function exam() {
      const Q = LESSONS.map(l => l.q).sort(() => Math.random() - .5).slice(0, 10); let k = 0, ok = 0;
      const ask = () => {
        if (k >= Q.length) { m.innerHTML = `<div class="box tu"><h3>Resultado</h3><p style="font-size:1.4rem"><b>${ok} / ${Q.length}</b></p><p>${ok >= 8 ? '¡Excelente! Ya puedes jugar.' : ok >= 5 ? 'Bien. Repasa las lecciones donde fallaste.' : 'Repasa las lecciones y vuelve a intentarlo.'}</p><button class="btn primary" id="tuX1">Repetir</button> <button class="btn" id="tuX2">Índice</button></div>`; $('#tuX1').onclick = exam; $('#tuX2').onclick = list; return; }
        const q = Q[k]; m.innerHTML = `<div class="box tu"><div class="tuh"><h3>Examen ${k + 1}/${Q.length}</h3><button class="btn sm" data-close>✕</button></div><div class="tubody"><h4>${esc(q.q)}</h4><div class="tuopts">${q.o.map((o, i) => `<button class="btn tuop" data-k="${i}">${esc(o)}</button>`).join('')}</div><p id="tuFb"></p></div><div class="tunav"><span></span><span></span><button class="btn primary sm" id="tuNext" hidden>Siguiente ▶</button></div></div>`;
        m.querySelector('[data-close]').onclick = () => m.hidden = true;
        m.querySelectorAll('.tuop').forEach(b => b.onclick = () => { const good = +b.dataset.k === q.a; if (good) ok++; m.querySelectorAll('.tuop').forEach(x => x.disabled = true); b.classList.add(good ? 'ok' : 'ko'); m.querySelectorAll('.tuop')[q.a].classList.add('ok'); $('#tuFb').innerHTML = `<b>${good ? '¡Correcto!' : 'No exactamente.'}</b> ${esc(q.e)}`; const nx = $('#tuNext'); nx.hidden = false; nx.onclick = () => { k++; ask(); }; });
      };
      ask();
    }
    list();
  }

  /* ---------- Entrenador ---------- */
  const FR = {
    ops: 'Estás activando las <b>Ops</b> de tu Muestrario. Cada carta hace una sola Op. Elige una Op o termina cuando no quieras más.',
    agents: 'Colocas los <b>Agentes</b> de la carta jugada. Alfil: en un Muestrario con la misma Ubicación. Torres y Caballos: en una Ciudad de la carta de mapa; si hay una pieza, la Sometes y pagas 1 florín. Puedes omitir.',
    kill: '<b>Batalla</b>: elige qué defensores eliminas con tus supervivientes.',
    conc: '<b>Cambio de Régimen</b>: puedes poner una Concesión (cubo de tu color) en una Frontera del Imperio.',
    emanc: '<b>Emancipación</b>: decide si liberas las Piezas Sometidas del Imperio o las conservas como siervos.',
    mapflip: '<b>Conspiración teocrática</b>: puedes dar la vuelta a la Carta de Mapa; la Clase Gobernante pasa a la otra cara.',
    levas: 'Elige la Ciudad libre donde se <b>recluta la Leva</b> (pieza del color de su icono).',
    taxpay: 'Te cobran <b>impuestos</b>: paga 1 florín a China o Somete tu Concesión.',
    activate: 'Has comprado un <b>Cometa</b>: elige qué carta de Victoria se activa.',
    hdis: 'Tienes más cartas que tu <b>Tamaño de Mano</b>: descarta una.',
    sell2: 'Puedes vender una segunda carta sin gastar acción.'
  };
  function tip(PR, S, me) {
    const f = S.pend[S.pend.length - 1];
    if (f) return FR[f.k] || PR.promptFor(S) || '';
    const mv = PR.moves(S), has = t => mv.some(m => m.t === t), pl = S.pl[me], left = 2 - S.acts.n;
    const L = [];
    L.push(`Te quedan <b>${left === 1 ? '1 acción' : left + ' acciones'}</b>. Tienes <b>${pl.coins}</b> ${pl.coins === 1 ? 'florín' : 'florines'} y ${pl.hand.length} carta${pl.hand.length === 1 ? '' : 's'} en la Mano.`);
    if (has('victory')) L.push('🏆 <b>Puedes declarar la victoria.</b>');
    const o = [];
    if (has('buy')) o.push('<b>Comprar</b> (pagas por columna; coges los florines de la carta)');
    if (has('play')) o.push('<b>Jugar</b> una carta de tu Mano');
    if (has('sell')) o.push('<b>Vender</b> (2 florines)');
    if (has('ops')) o.push('<b>Ops</b> de tu Muestrario');
    if (has('fair')) o.push('<b>Feria</b> comercial');
    if (o.length) L.push('Opciones: ' + o.join(' · '));
    let sug = '';
    if (has('victory')) sug = 'Declara la victoria ahora.';
    else if (has('play') && pl.hand.length) sug = 'Juega una carta para ampliar tu Muestrario y colocar Agentes.';
    else if (has('buy') && pl.hand.length < 2) sug = 'Compra una carta que te dé Ops o Prestigio.';
    else if (has('ops')) sug = 'Activa tus Ops (Comercio te da florines).';
    if (sug) L.push('💡 ' + sug);
    L.push('<small>Consejo: el botón FAQ muestra las reglas de la acción antes de ejecutarla.</small>');
    return L.join('<br>');
  }
  globalThis.PRTutor = { show, tip, LESSONS, done };
})();
