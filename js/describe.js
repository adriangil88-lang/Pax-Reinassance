/* Textos en español y descripción de movimientos para la interfaz */
(function (root) {
'use strict';
const PR = root.PR, D = root.DATA;
const ES = PR.ES = {};
ES.emp = ['Inglaterra', 'Francia', 'Sacro Imperio', 'Hungría', 'Bizancio', 'Portugal', 'Aragón', 'Est. Pontificios', 'Otomanos', 'Mamelucos'];
ES.empFull = ['Inglaterra', 'Francia', 'Sacro Imperio Romano', 'Hungría', 'Bizancio', 'Portugal/Castilla', 'Aragón', 'Estados Pontificios', 'Otomanos', 'Mamelucos'];
ES.col = { w: 'blanco', b: 'negro', r: 'rojo' };
ES.colF = { w: 'blanca', b: 'negra', r: 'roja' };
ES.rel = { w: 'Católica', b: 'Islámica', r: 'Reformista' };
ES.piece = { k: 'Caballo', r: 'Torre', x: 'Pirata', b: 'Alfil', p: 'Peón' };
ES.pieceCol = (t, c) => t === 'p' ? 'Peón' : (t === 'r' || t === 'b' ? ES.piece[t] + ' ' + ES.colF[c] : ES.piece[t] + ' ' + ES.col[c]);
ES.op = { inquisitor: 'Inquisidor', commerce: 'Comercio', behead: 'Decapitar', tax: 'Recaudar impuestos', repress: 'Someter', vote: 'Votación', corsair: 'Corsario', siege: 'Asedio', campaign: 'Campaña' };
ES.opIc = { inquisitor: '♝', commerce: '🪙', behead: '🗡️', tax: '💰', repress: '⛓️', vote: '🗳️', corsair: '☠️', siege: '🏹', campaign: '⚔️' };
ES.bomb = { coronation: 'Coronación', conspiracy: 'Conspiración', peasant: 'Revuelta de campesinos', crusade: 'Cruzada', reformation: 'Reforma', jihad: 'Yihad', trade_shift: 'Cambio en el comercio', apostasy: 'Apostasía' };
ES.abil = { fortE: 'Fortificaciones: las Ops orientales no gastan acción.', fortW: 'Fortificaciones: las Ops occidentales no gastan acción.', astro: 'Los Prestigios de Patrocinio cuentan como concesiones en la victoria de Globalización.', repubV: 'Cuenta como República en la victoria del Renacimiento.', sell4: 'Rescate: se vende por 4 florines en vez de 2.', twoops: 'Puedes hacer Ops orientales y occidentales en una sola acción.', genocide: 'Su Op sólo puede usarse contra una carta oriental con un Alfil negro.', ragusan: 'Tus concesiones no pueden ser eliminadas por piratas.', cipher: 'En tu acción de Ops occidentales puedes hacer una Op política occidental de un muestrario ajeno.', renown: 'Tus concesiones cuentan doble en las ferias comerciales y las votaciones.', patLaw: 'Tu Prestigio de Patrocinio cuenta como Prestigio de Ley en la victoria del Renacimiento.', pragm: 'Al vender una carta puedes realizar su ahora-o-nunca (guerra civil, cruzada o apostasía) en vez de cobrar 2 florines.', syncW: 'Tus cartas occidentales son inmunes al silencio de los Alfiles.', syncA: 'Tus cartas son inmunes al silencio de los Alfiles.', urban: 'Una pieza blanca en Venecia cuenta doble en todas las batallas.', hand: 'Tu límite de mano es ilimitado.', alum2: 'Puedes vender dos cartas con una sola acción.', buffer: 'Portugal y Francia no son adyacentes para ningún jugador.', apoImm: 'Eres inmune a la apostasía; cuenta como República en el Renacimiento.', counterRef: 'Como acción, puedes realizar la apostasía de cualquier carta de tu muestrario.', rhodes: 'Caballeros de Rodas: las Torres blancas de Rodas y Atenas cuentan como atacantes adyacentes.', spice2x: 'Tus concesiones de la ruta de las Especias cuentan doble.', galleys: 'Comandante de las galeras: una vez por turno puedes hacer una feria comercial sin gastar acción.', reprisal: 'Represalias populares: descarta esta carta para lanzar una revuelta de campesinos en su Imperio.' };
ES.torch = { holy: 'Declarar la victoria Santa cuesta 2 acciones (todos los jugadores).', imperial: 'Declarar la victoria Imperial cuesta 2 acciones (todos los jugadores).', globe: 'Declarar la victoria de Globalización cuesta 2 acciones (todos los jugadores).', renaissance: 'Declarar la victoria del Renacimiento cuesta 2 acciones (todos los jugadores).' };
ES.prest = { catholic: 'Católico', reform: 'Reformista', islamic: 'Islámico', law: 'Ley', discovery: 'Descubrimiento', patronage: 'Patrocinio' };
ES.rel2 = { catholic: 'Católica', reform: 'Reformista', islamic: 'Islámica' };
ES.prestIc = { catholic: '✝', reform: '✚', islamic: '☪', law: '⚖', discovery: '⛵', patronage: '🎨' };
ES.vict = { holy: 'Victoria Santa', imperial: 'Victoria Imperial', globe: 'Globalización', renaissance: 'Renacimiento' };
ES.victDesc = {
  holy: 'Tener más Prestigio en la religión suprema (más Alfiles propios y más piezas en teocracias que las otras dos religiones juntas).',
  imperial: 'Tener al menos 2 Reyes más que el rival con más Reyes (3 más en partidas de 2).',
  globe: 'Tener 2 Concesiones más y más Prestigio de Descubrimiento que el rival con más.',
  renaissance: 'Tener más Repúblicas y al menos 2 Prestigios de Ley más que el rival con más.'
};
ES.bank = { Fugger: 'Fugger', Medici: 'Medici', Coeur: 'Coeur', Marchionni: 'Marchionni' };
const nameU = u => PR.cname(u);
const empN = i => ES.emp[i];
PR.ES.bkey = key => { const [a, b] = PR.cardsOfBorder(key); return `${ES.emp[a]}/${ES.emp[b]}`; };
const locTxt = l => l === 'W' ? 'Oeste' : l === 'E' ? 'Este' : l == null ? '—' : ES.emp[l];
ES.loc = locTxt;
function cityTxt(S, card, idx) { const d = PR.cityDef(S, card, idx); return `${d.n}`; }
function pcTxt(pc) { return pc ? ES.pieceCol(pc.t, pc.c) : 'vacío'; }
function slotTxt(S, r) { const sl = S.pl[r.p][r.s][r.i]; return sl ? sl.c.map(nameU).join(' + ') : '?'; }
ES.slotTxt = slotTxt;

// descripción de un movimiento: {ic, t, s, refs, g}
PR.describe = function (S, m) {
  const p = PR.who(S);
  const R = []; let ic = '•', t = m.t, s = '', g = '';
  switch (m.t) {
    case 'buy': {
      const c = S.mkt[m.line][m.pos]; const cd = PR.CBY[c.c];
      ic = '🛒'; t = `Comprar «${cd.name}»`; s = `${m.pos} florín(es)` + (c.f ? ` · recibes ${c.f} de la carta` : '') + (cd.kind === 'comet' ? ' · Cometa: activa una carta de Victoria' : '');
      R.push({ k: 'mkt', line: m.line, pos: m.pos }); g = 'Comprar'; break;
    }
    case 'play': {
      const cd = PR.CBY[m.c]; g = cd.name;
      if (cd.kind === 'queen') {
        if (m.mode === 'revolt') { ic = '🔥'; t = `Represalias populares: revuelta en ${empN(m.tgt)}`; s = 'Se descarta la Dama; ataque de un solo golpe con tus cubos reprimidos, concesiones y piratas'; R.push({ k: 'map', i: m.tgt }); break; }
        if (m.mode === 'maid') { ic = '👸'; t = 'Jugar como dama soltera'; s = 'Se guarda bajo tu carta de jugador; su Prestigio cuenta al final'; }
        else { ic = '👑'; t = `Coronación en ${empN(m.e)}`; s = 'Cambio de Régimen: el Rey entra en tu muestrario con la Dama (+ concesión opcional)'; R.push({ k: 'map', i: m.e }); }
        break;
      }
      if (!m.bomb) { ic = '🃏'; t = cd.bomb ? 'Jugar SIN ahora-o-nunca' : 'Jugar carta'; s = agentsTxt(cd) || 'Sin Agentes'; }
      else if (cd.bomb.type === 'apostasy') { ic = '⚡'; t = `Ahora-o-nunca: Apostasía (${cd.bomb.rel.map(r => ES.rel2[r]).join(' / ')})`; s = 'Todos los jugadores con cartas de ambas religiones las descartan'; }
      else if (cd.bomb.type === 'trade_shift') { ic = '💣'; t = `Ahora-o-nunca: ${ES.bomb.trade_shift}`; s = 'Mueve un disco de quiebra y redirige el comercio'; }
      else {
        const ctx = PR.bombCtx(S, m.c, m.tgt); const od = PR.battleOdds(S, p, ctx);
        ic = '💣'; t = `Ahora-o-nunca: ${ES.bomb[cd.bomb.type]} en ${empN(m.tgt)}`;
        s = `Atacantes ${od.A} contra defensores ${od.D}` + (od.A > od.D ? ' · victoria' : ' · derrota');
        R.push({ k: 'map', i: m.tgt });
      }
      break;
    }
    case 'sell': {
      ic = '💱'; const val = PR.sellValue(S, p, m.u); t = `Vender «${nameU(m.u)}»`; s = `Recibes ${val} florines`; g = 'Vender';
      if (m.bomb) { const b = PR.CBY[m.u].bomb; ic = '💣'; t = `Vender «${nameU(m.u)}» y hacer su ${ES.bomb[b.type]}`; s = b.type === 'apostasy' ? 'Sin florines: se activa la apostasía' : `Sin florines: ${ES.bomb[b.type]} en ${empN(m.tgt)}`; g = 'Vender con ahora-o-nunca'; if (m.tgt != null) R.push({ k: 'map', i: m.tgt }); }
      break;
    }
    case 'counter': ic = '⚡'; t = `Contrarreforma: apostasía de «${nameU(m.u)}»`; s = 'Cuenta como una acción'; g = 'Contrarreforma'; break;
    case 'ops': ic = '⚙️'; t = m.side === 'E' ? 'Realizar Ops Orientales' : 'Realizar Ops Occidentales'; s = 'Una Op por carta de ese muestrario'; break;
    case 'fair': ic = '⛵'; t = m.line === 'E' ? 'Convocar Feria Comercial Oriental' : 'Convocar Feria Comercial Occidental'; s = 'Viaje por la ruta ' + (m.line === 'E' ? 'negra' : 'blanca') + ': beneficios y levas'; R.push({ k: 'mkt', line: m.line, pos: 0 }); break;
    case 'victory': ic = '🏆'; t = `Declarar ${ES.vict[m.k]}`; s = '¡Ganas la partida!' + (PR.victCost(S, m.k) === 2 ? ' (cuesta 2 acciones por una antorcha)' : ''); break;
    case 'hdis': ic = '🗑️'; t = `Descartar «${nameU(m.c)}»`; s = 'Tu Mano supera su tamaño máximo'; break;
    case 'pass': ic = '⏭️'; t = 'Pasar'; s = 'Te saltas esta acción'; break;
    case 'endops': ic = '✔️'; t = 'Terminar las Ops'; s = 'Fin de esta acción'; break;
    case 'op': { const r = describeOp(S, m); if (m.foreign != null) { r.s = `Muestrario de ${S.pl[m.foreign].name} (Criptografía) · ` + r.s; r.g = 'Criptografía (muestrario ajeno)'; } return r; }
    case 'ag': return describeAgent(S, m);
    case 'kill': { ic = '☠️'; if (m.src === 'city') { const pc = S.cities[m.card][m.idx]; t = `Eliminar ${pcTxt(pc)} en ${cityTxt(S, m.card, m.idx)}`; R.push({ k: 'city', card: m.card, idx: m.idx }); } else { t = `Eliminar Pirata en ${ES.bkey(m.key)}`; R.push({ k: 'border', key: m.key }); } s = 'Baja del defensor (la elige el atacante)'; break; }
    case 'loss': { ic = '💀'; t = `Pierdes ${({ agent: 'Agente', subj: 'Sometido', city: 'Pieza del mapa', conc: 'Concesión', pirate: 'Pirata' })[m.src]} ${m.pt ? ES.piece[m.pt] || '' : ''}${m.src === 'city' ? ' en ' + cityTxt(S, m.card, m.idx) : ''}`; if (m.src === 'city') R.push({ k: 'city', card: m.card, idx: m.idx }); if (m.key) R.push({ k: 'border', key: m.key }); s = 'Baja de tu ejército (la eliges tú)'; break; }
    case 'place': { ic = '📍'; const it = S.pend[S.pend.length - 1].q[0]; if (m.idx != null) { t = `Colocar ${ES.piece[it.t]} en ${cityTxt(S, S.pend[S.pend.length - 1].i, m.idx)}`; R.push({ k: 'city', card: S.pend[S.pend.length - 1].i, idx: m.idx }); } else { t = `Colocar ${it.t === 'x' ? 'Pirata' : 'Concesión'} en ${ES.bkey(m.key)}`; R.push({ k: 'border', key: m.key }); } s = S.pend[S.pend.length - 1].emanc ? 'Emancipación: dónde queda la pieza liberada' : 'Dónde se asienta la pieza superviviente'; break; }
    case 'conc': { ic = '🧊'; t = `Concesión en ${ES.bkey(m.key)}`; s = m.cost ? 'Someter la concesión rival: 1 florín' : 'Frontera libre'; R.push({ k: 'border', key: m.key }); break; }
    case 'skip': { const fk = S.pend.length && S.pend[S.pend.length - 1].k; ic = '✖️'; t = fk === 'sell2' ? 'No vender una segunda carta' : 'No poner concesión'; break; }
    case 'emanc': ic = '🕊️'; t = { none: 'No emancipar', all: 'Emancipar todas las piezas sometidas', army: 'Emancipar sólo Caballos y Torres', cubes: 'Emancipar sólo los cubos' }[m.mode]; break;
    case 'mapflip': ic = '🔄'; t = m.yes ? 'Volver la carta de mapa (otra cara)' : 'Dejar la carta de mapa como está'; break;
    case 'leva': { const d = PR.cityDef(S, m.card, m.idx); ic = '🪖'; t = `Leva en ${d.n}`; s = `${ES.emp[m.card]} · ${ES.pieceCol(d.t, d.c)}`; R.push({ k: 'city', card: m.card, idx: m.idx }); break; }
    case 'taxpay': ic = m.pay ? '🪙' : '⛓️'; t = m.pay ? 'Pagar 1 florín a China' : 'Dejar que sometan mi concesión'; s = m.pay ? 'La concesión se queda' : 'La concesión pasa a ser pieza sometida'; break;
    case 'activate': ic = '☄️'; t = `Activar ${ES.vict[m.k]}`; break;
  }
  return { ic, t, s, g, refs: R };
};
function agentsTxt(cd) { return cd.agents.map(a => `${a.n || 1}× ${ES.piece[a.p]}${a.c ? ' ' + ES.col[a.c] : ''}`).join(', '); }
function describeAgent(S, m) {
  const f = S.pend[S.pend.length - 1]; const u = f.units[0]; const R = []; let ic = '•', t = '', s = '';
  const unit = `${ES.piece[u.p]}${u.c ? ' ' + (u.p === 'r' || u.p === 'b' ? ES.colF[u.c] : ES.col[u.c]) : ''}`;
  if (m.kind === 'skip') { ic = '⤼'; t = `No poner este Agente (${unit})`; }
  else if (m.kind === 'skipall') { ic = '⏭️'; t = 'No poner más Agentes'; }
  else if (m.kind === 'bishop') { ic = '♝'; const sl = S.pl[m.slot.p][m.slot.s][m.slot.i]; t = `Alfil ${ES.rel[u.c].toLowerCase()} en «${slotTxt(S, m.slot)}»`; s = (sl.b ? 'Dieta de Worms: se eliminan ambos Alfiles' : (m.pac >= 0 ? 'Pacifica: elimina una Pieza Sometida' : `Muestrario de ${S.pl[m.slot.p].name}`)); R.push({ k: 'slot', ...m.slot }); }
  else if (m.kind === 'city') { const old = S.cities[m.card][m.idx]; ic = u.p === 'k' ? '♞' : '♜'; t = `${unit} en ${cityTxt(S, m.card, m.idx)} (${ES.emp[m.card]})`; s = old ? `Somete ${pcTxt(old)} · cuesta 1 florín` : 'Ciudad libre'; R.push({ k: 'city', card: m.card, idx: m.idx }); }
  else if (m.kind === 'pirate') { const old = S.borders[m.key]; ic = '☠️'; t = `Pirata ${ES.col[u.c]} en ${ES.bkey(m.key)}`; s = old ? 'Elimina lo que había (sin coste)' : 'Frontera de mar libre'; R.push({ k: 'border', key: m.key }); }
  else if (m.kind === 'border') { const old = S.borders[m.key]; ic = '🧊'; t = `Concesión (peón) en ${ES.bkey(m.key)}`; s = old ? 'Somete la concesión rival: 1 florín' : 'Frontera libre'; R.push({ k: 'border', key: m.key }); }
  return { ic, t, s, g: 'Agentes', refs: R };
}
function describeOp(S, m) {
  const R = []; let ic = ES.opIc[m.op], t = '', s = '', g = nameU(m.u);
  const nm = ES.op[m.op];
  switch (m.op) {
    case 'commerce': t = `${nm}: 1 florín del mercado ${m.line === 'E' ? 'oriental' : 'occidental'}`; s = `Posición ${m.pos} (${S.mkt[m.line][m.pos].f} florines)`; R.push({ k: 'mkt', line: m.line, pos: m.pos }); break;
    case 'inquisitor': {
      const dst = S.pl[m.to.p][m.to.s][m.to.i]; const col = S.pl[m.from.p][m.from.s][m.from.i].b;
      t = m.stay ? `Pacificar dentro de «${slotTxt(S, m.to)}»` : `Mover Alfil ${ES.rel[col].toLowerCase()} a «${slotTxt(S, m.to)}»`;
      s = m.stay ? 'Elimina una Pieza Sometida' : `desde «${slotTxt(S, m.from)}»` + (dst.b ? ' · Dieta de Worms: ambos Alfiles se eliminan' : (m.pac >= 0 ? ' · pacifica una Pieza Sometida' : ''));
      R.push({ k: 'slot', ...m.to }, { k: 'slot', ...m.from }); break;
    }
    case 'behead': t = `Decapitar «${nameU(m.target)}»`; s = PR.isEmp(m.target) ? 'Es un Imperio: tu carta también se elimina (Asesino)' : 'Se descarta'; R.push({ k: 'card', u: m.target }); break;
    case 'tax': { const b = S.borders[m.key]; t = `Impuestos a la concesión de ${S.pl[b.o].name} (${ES.bkey(m.key)})`; s = `Leva en ${ES.emp[m.emp]}`; R.push({ k: 'border', key: m.key }); break; }
    case 'repress': t = m.kind === 'city' ? `Someter ${pcTxt(S.cities[m.card][m.idx])} en ${cityTxt(S, m.card, m.idx)}` : `Someter concesión en ${ES.bkey(m.key)}`; s = `Gana 1 florín · pasa a ser Pieza Sometida de ${ES.emp[m.kind === 'city' ? m.card : m.emp]}`; R.push(m.kind === 'city' ? { k: 'city', card: m.card, idx: m.idx } : { k: 'border', key: m.key }); break;
    case 'vote': { const E = S.emp[m.e]; t = `Votar el cambio de régimen de ${ES.emp[m.e]}`; s = `Coste: ${E.subj.length} florín(es)` + (E.owner === PR.who(S) ? ' · hombre de paja: cambia Rey/República' : ' · pasa a tu muestrario como Rey'); R.push({ k: 'map', i: m.e }); break; }
    case 'corsair': t = `Mover Pirata de ${ES.bkey(m.from)} a ${ES.bkey(m.to)}`; s = S.borders[m.to] ? 'Elimina lo que hubiera en destino' : 'Frontera de mar libre'; R.push({ k: 'border', key: m.from }, { k: 'border', key: m.to }); break;
    case 'siege': t = m.kind === 'city' ? `Asediar ${pcTxt(S.cities[m.card][m.idx])} en ${cityTxt(S, m.card, m.idx)}` : `Asediar Pirata en ${ES.bkey(m.key)}`; s = 'Elimina la pieza'; R.push(m.kind === 'city' ? { k: 'city', card: m.card, idx: m.idx } : { k: 'border', key: m.key }); break;
    case 'campaign': {
      const ctx = { type: 'campaign', from: PR.eIdx(m.u), target: m.target }; const od = PR.battleOdds(S, PR.who(S), ctx);
      t = `Campaña de ${ES.emp[PR.eIdx(m.u)]} contra ${ES.emp[m.target]}`; s = `Atacantes ${od.A} (cuestan ${od.att.length} florín) contra defensores ${od.D}` + (od.A > od.D ? ' · victoria' : ' · derrota'); R.push({ k: 'map', i: m.target }, { k: 'map', i: PR.eIdx(m.u) }); break;
    }
  }
  return { ic, t, s, g, refs: R };
}
// texto de prompt según el marco pendiente
PR.promptFor = function (S) {
  const f = S.pend[S.pend.length - 1];
  if (!f) return null;
  switch (f.k) {
    case 'ops': return `Elige una Op (${f.side === 'E' ? 'Oriental' : 'Occidental'}) o termina`;
    case 'agents': { const u = f.units[0]; return `Coloca el Agente: ${ES.piece[u.p]}${u.c ? ' ' + ES.col[u.c] : ''} (${f.units.length} por colocar)`; }
    case 'kill': return `Elige qué defensor eliminas (${f.need} baja${f.need > 1 ? 's' : ''})`;
    case 'loss': return `Elige qué pierdes de tu ejército (${f.need} baja${f.need > 1 ? 's' : ''})`;
    case 'place': return f.emanc ? 'Emancipación: elige dónde colocas la pieza liberada' : 'Elige dónde se asienta la pieza superviviente';
    case 'conc': return 'Cambio de Régimen: ¿pones una Concesión?';
    case 'emanc': return 'Emancipación: ¿liberas Piezas Sometidas?';
    case 'mapflip': return '¿Vuelves la carta de mapa a su otra cara?';
    case 'levas': return `Elige dónde reclutar la Leva en ${ES.emp[f.list[0]]}`;
    case 'taxpay': return `Impuestos de «${f.card}»: paga 1 florín o pierde la concesión`;
    case 'activate': return 'Cometa: elige qué carta de Victoria se activa';
    case 'hdis': return 'Tamaño de Mano superado: descarta una carta de tu mano';
    case 'sell2': return 'Monopolio del Alumbre: puedes vender una segunda carta gratis';
  }
  return '';
};
})(typeof window !== 'undefined' ? window : globalThis);
