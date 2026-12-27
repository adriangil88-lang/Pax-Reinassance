/* Pax Renaissance — motor (parte 2): descartes, cambio de régimen, batallas */
(function (root) {
'use strict';
const PR = root.PR, D = root.DATA;
const { CBY, WEST, EAST, BKEYS, isEmp, eIdx, uidE, bordersOf, adjList, cardsOfBorder, locCards } = Object.assign({}, PR, { isEmp: PR.isEmp, eIdx: PR.eIdx, uidE: PR.uidE, bordersOf: PR.bordersOf, adjList: PR.adjList, cardsOfBorder: PR.cardsOfBorder, locCards: PR.locCards });
const { MAP_EMPIRES } = D;
const log = PR.log;

/* ---------- descartes ---------- */
function resetEmpire(S, i) {
  const e = S.emp[i];
  for (const pc of e.subj) PR.freePiece(S, pc);
  S.emp[i] = { loc: 'deck', face: 'K', owner: -1, lord: null, subj: [] };
}
PR.resetEmpire = resetEmpire;
function killBishop(S, c) { if (c) PR.giveRes(S, 'b', c); }
// Vasallos de i: cada Vasallo ocupa su propia casilla (cuenta como carta distinta para Alfiles, glosario). Se retiran al caer su Soberano.
function dropVassals(S, i) {
  for (let v = 0; v < 10; v++) {
    const E = S.emp[v]; if (E.loc !== 'tab' || E.lord !== i) continue;
    const f = PR.findCard(S, uidE(v)); if (f) { killBishop(S, f.slot.b); S.pl[f.p][f.side].splice(f.i, 1); }
    resetEmpire(S, v);
  }
}
// descarta una carta (uid) de un muestrario. Devuelve true si estaba.
PR.discardCard = function (S, u) {
  const f = PR.findCard(S, u); if (!f) return false;
  const { p, side, i, j, slot } = f;
  const sl = S.pl[p][side];
  const dropOne = uu => {
    if (isEmp(uu)) { dropVassals(S, eIdx(uu)); resetEmpire(S, eIdx(uu)); }
    else if (S.queenOf[uu] != null) delete S.queenOf[uu];
  };
  if (j === 0) { // se va todo el hueco (Rey+Dama); los Vasallos del Rey caen con él
    for (const uu of slot.c) dropOne(uu);
    killBishop(S, slot.b);
    sl.splice(sl.indexOf(slot), 1);
  } else {
    dropOne(u); slot.c.splice(j, 1);
  }
  return true;
};
PR.sellValue = function (S, p, u) {
  const f = PR.findCard(S, u);
  if (f && !PR.silenced(S, f.p, f.side, f.slot) && PR.cardHas(u, 'sell4')) return 4;
  if (!f && PR.cardHas(u, 'sell4')) return 4; // Rescate: «Vende esta carta por 4»; en la mano no hay Alfil que la silencie (texto de la carta)
  if (f && f.j === 0 && f.slot.c.some(x => !isEmp(x) && CBY[x].kind === 'queen') && f.slot.c.length >= 2 && isEmp(u)) return 4; // pareja coronada
  return 2;
};

/* ---------- colocación de imperios en muestrarios ---------- */
function tabSide(i) { return PR.WEST.includes(i) ? 'W' : 'E'; }
PR.tabSide = tabSide;
// extrae el imperio i de donde esté (mazo/muestrario). Descarta Damas y Vasallos acompañantes. Devuelve {bishop}
function extractEmpire(S, i) {
  const e = S.emp[i]; let bishop = null;
  if (e.loc === 'tab') {
    const u = uidE(i); const f = PR.findCard(S, u);
    if (f) {
      const sl = S.pl[f.p][f.side];
      if (f.j === 0) {
        dropVassals(S, i);
        for (let k = 1; k < f.slot.c.length; k++) { const uu = f.slot.c[k]; if (isEmp(uu)) resetEmpire(S, eIdx(uu)); else delete S.queenOf[uu]; }
        bishop = f.slot.b; sl.splice(sl.indexOf(f.slot), 1);
      } else { f.slot.c.splice(f.j, 1); }
    }
  }
  e.loc = 'deck'; e.lord = null; e.owner = -1;
  return { bishop };
}
function placeIndependent(S, p, i, face, bishop) {
  const e = S.emp[i]; e.loc = 'tab'; e.face = face; e.owner = p; e.lord = null;
  S.pl[p][tabSide(i)].push({ c: [uidE(i)], b: bishop || null });
}
function placeVassal(S, p, i, lordIdx, bishop) {
  const e = S.emp[i]; e.loc = 'tab'; e.face = 'K'; e.owner = p; e.lord = lordIdx;
  const f = PR.findCard(S, uidE(lordIdx));
  // el Vasallo va adyacente y bajo su Soberano, pero cuenta como carta distinta: casilla propia (conserva su Alfil)
  S.pl[f.p][f.side].splice(f.i + 1, 0, { c: [uidE(i)], b: bishop || null });
}
// cambio de régimen: how='take' (Rey para el jugador), 'flip' (propio), 'vassal' (campaña, bajo lordIdx)
PR.regime = function (S, p, i, how, lordIdx) {
  const e = S.emp[i];
  const nm = MAP_EMPIRES[i].name;
  if (how === 'flip') {
    const f = PR.findCard(S, uidE(i));
    const nf = e.face === 'K' ? 'R' : 'K';
    const wasVassal = e.lord != null; // un Vasallo ocupa su propia casilla (junto a su Soberano): pasa como República al extremo de su lado (glosario: Cambio de Régimen)
    if (f.j === 0) { // se pierden Damas y Vasallos
      for (let k = f.slot.c.length - 1; k >= 1; k--) { const uu = f.slot.c[k]; if (isEmp(uu)) resetEmpire(S, eIdx(uu)); else delete S.queenOf[uu]; }
      f.slot.c.length = 1;
      dropVassals(S, i);
      e.face = nf; e.lord = null;
      if (wasVassal) { const sl = S.pl[f.p][f.side]; sl.splice(sl.indexOf(f.slot), 1); S.pl[p][tabSide(i)].push(f.slot); }
    } else { // (defensivo) carta colgada de otra casilla
      f.slot.c.splice(f.j, 1);
      e.face = nf; e.lord = null;
      S.pl[p][tabSide(i)].push({ c: [uidE(i)], b: null });
    }
    log(S, p, `${nm} cambia de régimen y pasa a ser ${nf === 'K' ? 'Reino' : 'República'}`, [{ k: 'emp', i }]);
    return;
  }
  const { bishop } = extractEmpire(S, i);
  if (how === 'take') { placeIndependent(S, p, i, 'K', bishop); log(S, p, `${nm} pasa a ser un Reino en el muestrario de ${S.pl[p].name}`, [{ k: 'emp', i }]); }
  else { placeVassal(S, p, i, lordIdx, bishop); log(S, p, `${nm} es ahora Vasallo de ${MAP_EMPIRES[lordIdx].name}`, [{ k: 'emp', i }]); }
};

/* ---------- Someter / piezas sometidas ---------- */
// somete (convierte en Pieza Sometida de la carta de imperio i) una pieza descrita {t,c}
PR.subdue = function (S, i, pc) {
  if (S.emp[i].loc === 'tab') S.emp[i].subj.push({ t: pc.t, c: pc.c });
  else PR.freePiece(S, pc);
};
PR.subdueCityPiece = function (S, card, idx, empIdx) {
  const pc = S.cities[card][idx]; if (!pc) return;
  S.cities[card][idx] = null; PR.subdue(S, empIdx != null ? empIdx : card, { t: pc.t, c: pc.c });
};
PR.subdueBorder = function (S, key, empIdx) {
  const b = S.borders[key]; if (!b || b.k !== 'c') return;
  S.borders[key] = null; PR.subdue(S, empIdx, { t: 'p', c: b.o });
};

/* ---------- concesión tras cambio de régimen ---------- */
// opciones de bordes para una concesión alrededor del imperio i
PR.concOptions = function (S, p, i) {
  const out = [];
  for (const k of bordersOf(i)) {
    const b = S.borders[k];
    if (!b) out.push({ key: k, cost: 0 });
    else if (b.k === 'c' && b.o !== p && S.pl[p].coins >= 1) out.push({ key: k, cost: 1 });
  }
  return out;
};
PR.placeConcession = function (S, p, i, key) {
  const b = S.borders[key];
  if (b && b.k === 'c') { PR.pay(S, p, 1); PR.subdueBorder(S, key, i); }
  if (!PR.takePawn(S, p)) return false;
  S.borders[key] = { k: 'c', o: p };
  log(S, p, `Coloca una concesión en la frontera ${keyName(key)}`, [{ k: 'border', key }]);
  return true;
};
function keyName(key) { const [a, b] = cardsOfBorder(key); return MAP_EMPIRES[a].short + '/' + MAP_EMPIRES[b].short; }
PR.keyName = keyName;

/* ---------- emancipación ---------- */
PR.emancipate = function (S, p, i, mode) {
  const e = S.emp[i]; if (e.loc !== 'tab') return;
  const keep = [], q = [];
  for (const pc of e.subj) {
    if (mode === 'none') keep.push(pc);
    else if ((pc.t === 'k' || pc.t === 'r') ? mode === 'cubes' : mode === 'army') keep.push(pc);
    else q.push({ t: pc.t, c: pc.c });
  }
  e.subj = keep;
  if (q.length) S.pend.push({ k: 'place', who: p, i, q, emanc: true });
};
// colocación elegida por el jugador (supervivientes y emancipados)
PR.placeOpts = function (S, f) {
  const it = f.q[0], i = f.i; if (!it) return [];
  if (it.t === 'k' || it.t === 'r') return PR.freeCities(S, i).map(j => ({ t: 'place', idx: j }));
  const fb = bordersOf(i).filter(k => !S.borders[k]);
  if (it.t === 'x') return fb.filter(k => PR.isSea(k)).map(k => ({ t: 'place', key: k }));
  return fb.map(k => ({ t: 'place', key: k }));
};
PR.placeDo = function (S, f, m) {
  const it = f.q.shift(), i = f.i, p = f.who;
  if (m == null) { // sin sitio
    if (f.emanc) S.emp[i].subj.push({ t: it.t, c: it.c });
    else if (it.t === 'x') PR.giveRes(S, 'r', it.c); else PR.subdue(S, i, it);
    return;
  }
  if (m.idx != null) { S.cities[i][m.idx] = { t: it.t, c: it.c }; log(S, p, f.emanc ? `Emancipa una pieza en ${MAP_EMPIRES[i].name}` : `Tropa victoriosa se asienta en ${MAP_EMPIRES[i].name}`, [{ k: 'city', card: i, idx: m.idx }]); }
  else { S.borders[m.key] = it.t === 'x' ? { k: 'p', c: it.c } : { k: 'c', o: it.c }; log(S, p, it.t === 'x' ? 'Pirata victorioso toma una frontera de mar' : (f.emanc ? 'Emancipa una concesión' : 'Concesión victoriosa en una frontera vacía'), [{ k: 'border', key: m.key }]); }
};
PR.placeAuto = function (S, f) { // resuelve lo que no tiene elección; true si queda algo que decidir
  while (f.q.length) { const o = PR.placeOpts(S, f); if (!o.length) PR.placeDo(S, f, null); else if (o.length === 1) PR.placeDo(S, f, o[0]); else return true; }
  return false;
};

/* ---------- batallas ---------- */
const WARREL = { crusade: 'w', reformation: 'r', jihad: 'b' };
PR.WARREL = WARREL;
function citiesPieces(S, i) { const out = []; S.cities[i].forEach((pc, j) => { if (pc) out.push({ src: 'city', card: i, idx: j, t: pc.t, c: pc.c }); }); return out; }
function pirateBorders(S, i, color) { const out = []; for (const k of bordersOf(i)) { const b = S.borders[k]; if (b && b.k === 'p' && (!color || b.c === color)) out.push({ src: 'pirate', key: k, t: 'x', c: b.c }); } return out; }
function weight(S, p, pc, card) {
  if (card === 7 && pc.c === 'w' && PR.hasAbility(S, p, 'urban')) return 2;
  return 1;
}
// agentes de una carta jugada que van a una batalla
function agentUnits(S, u, filter, pp) {
  const out = []; const cd = CBY[u];
  for (const a of cd.agents) for (let n = 0; n < (a.n || 1); n++) if (filter(a)) out.push({ src: 'agent', t: a.p, c: a.p === 'p' ? pp : a.c });
  return out;
}
// Construye los listados de atacantes y defensores
PR.battleSides = function (S, p, ctx) {
  const t = ctx.type, i = ctx.target; let att = [], def = [];
  if (t === 'campaign') {
    att = citiesPieces(S, ctx.from).filter(x => x.t === 'k');
    def = citiesPieces(S, i);
  } else if (t === 'conspiracy') {
    att = agentUnits(S, ctx.card, a => a.p === 'k' || a.p === 'r' || a.p === 'x', p);
    for (const pc of S.emp[i].subj.map((x, n) => ({ src: 'subj', n, t: x.t, c: x.c }))) if (pc.t === 'k' || pc.t === 'r') att.push(pc);
    att = att.concat(pirateBorders(S, i));
    def = citiesPieces(S, i);
  } else if (t === 'peasant') {
    att = agentUnits(S, ctx.card, a => a.p === 'k' || a.p === 'r' || a.p === 'x' || a.p === 'p', p);
    for (const pc of S.emp[i].subj.map((x, n) => ({ src: 'subj', n, t: x.t, c: x.c }))) if (pc.t === 'p') att.push(pc);
    for (const k of bordersOf(i)) { const b = S.borders[k]; if (b && b.k === 'c' && b.o === p) att.push({ src: 'conc', key: k, t: 'p', c: p }); }
    att = att.concat(pirateBorders(S, i));
    def = citiesPieces(S, i);
  } else if (t === 'religion') {
    const rc = ctx.rel;
    att = agentUnits(S, ctx.card, a => a.p === 'k' || a.p === 'r' || a.p === 'x', p).map(x => ({ ...x, c: rc }));
    att = att.concat(citiesPieces(S, i).filter(x => x.c === rc));
    att = att.concat(pirateBorders(S, i, rc));
    for (const j of PR.adjS(S, i)) att = att.concat(citiesPieces(S, j).filter(x => x.c === rc && x.t === 'k').map(x => ({ ...x, adj: true })));
    if (rc === 'w' && PR.hasAbility(S, p, 'rhodes')) for (const j of PR.adjS(S, i)) if (j === 7 || j === 8) att = att.concat(citiesPieces(S, j).filter(x => x.c === 'w' && x.t === 'r').map(x => ({ ...x, adj: true })));
    def = citiesPieces(S, i).filter(x => x.c !== rc);
    def = def.concat(pirateBorders(S, i).filter(x => x.c !== rc));
    // Ability: Knights of Rhodes (cuentan las torres blancas en Otomano o Estados Pontificios como caballos) — ya cuentan como atacantes si son blancas
  }
  att.forEach(x => x.w = weight(S, p, x, x.card)); def.forEach(x => x.w = weight(S, p, x, x.card));
  return { att, def };
};
const sum = a => a.reduce((s, x) => s + (x.w || 1), 0);
PR.battleOdds = function (S, p, ctx) { const { att, def } = PR.battleSides(S, p, ctx); return { A: sum(att), D: sum(def), att, def }; };

function removeAttacker(S, x, ctx) {
  if (x.src === 'agent') { /* aún no sacado de la reserva: se toma al empezar la batalla */ if (x.t === 'p') S.pl[ctx.p].pawns++; else PR.giveRes(S, x.t === 'x' ? 'r' : x.t, x.c); }
  else if (x.src === 'city') { S.cities[x.card][x.idx] = null; PR.giveRes(S, x.t, x.c); }
  else if (x.src === 'pirate') { S.borders[x.key] = null; PR.giveRes(S, 'r', x.c); }
  else if (x.src === 'conc') { S.borders[x.key] = null; S.pl[x.c].pawns++; }
  else if (x.src === 'subj') { /* ya extraído */ if (x.t === 'p') S.pl[x.c].pawns++; else PR.giveRes(S, x.t, x.c); }
}
// orden en que preferimos perder atacantes (menor valor primero)
function lossRank(x) { return { pirate: 0, subj: 1, agent: 2, conc: 3, city: 4 }[x.src] + (x.adj ? -0.5 : 0); }

// Lanza la batalla. Devuelve cuando se resuelve o deja un marco 'kill' pendiente.
PR.startBattle = function (S, p, ctx) {
  let { att, def } = PR.battleSides(S, p, ctx);
  let A = sum(att); const D = sum(def);
  ctx.p = p;
  // coste campaña
  if (ctx.type === 'campaign') PR.pay(S, p, att.length);
  // retirar de la reserva los agentes que luchan; los sometidos que luchan salen de su carta
  const subjIdx = att.filter(x => x.src === 'subj').map(x => x.n).sort((a, b) => b - a);
  for (const n of subjIdx) S.emp[ctx.target].subj.splice(n, 1);
  PR.setSkip(new Set(att.filter(x => x.src === 'city').map(x => 'c' + x.card + ':' + x.idx).concat(att.filter(x => x.src === 'pirate' || x.src === 'conc').map(x => 'b' + x.key))));
  const lost = [];
  for (const x of att) if (x.src === 'agent') {
    const ok = x.t === 'p' ? PR.takePawn(S, p) : PR.acquire(S, x.t === 'x' ? 'r' : x.t, x.c);
    if (!ok) lost.push(x); // no existe esa pieza fuera de la propia batalla: no puede entrar
  }
  PR.setSkip(null);
  if (lost.length) { att = att.filter(x => !lost.includes(x)); A = sum(att); }
  const k = Math.min(A, D);
  const win = A > D && (ctx.type !== 'religion' || D > 0);
  ctx.A = A; ctx.D = D; ctx.win = win; ctx.k = k; ctx.att = att;
  log(S, p, `Batalla en ${MAP_EMPIRES[ctx.target].name}: atacantes ${A} contra defensores ${D} — ${win ? 'victoria' : 'derrota'}`, [{ k: 'map', i: ctx.target }]);
  ctx.def = def;
  // bajas atacantes: las elige el jugador (si no hay elección real, se aplican solas)
  att.forEach((x, n) => x.id = n);
  if (sum(att) <= k) { for (const x of att) removeAttacker(S, x, ctx); ctx.dead = att.map(x => x.id); return battleDefense(S, ctx); }
  S.pend.push({ k: 'loss', who: p, ctx, need: k, opts: att.slice(), dead: [] });
};
function lossKey(x) { return [x.src, x.t, x.c, x.card, x.idx, x.key].join('|'); }
PR.lossMoves = function (S, f) { const seen = {}, out = []; for (const x of f.opts) { const kk = lossKey(x); if (seen[kk]) continue; seen[kk] = 1; out.push({ t: 'loss', id: x.id, src: x.src, pt: x.t, pc: x.c, card: x.card, idx: x.idx, key: x.key }); } return out; };
PR.applyLoss = function (S, f, m) {
  const x = f.opts.find(o => o.id === m.id); removeAttacker(S, x, f.ctx); f.dead.push(x.id); f.need -= (x.w || 1); f.opts = f.opts.filter(o => o !== x);
  if (f.need <= 0 || !f.opts.length) { S.pend.pop(); f.ctx.dead = f.dead; battleDefense(S, f.ctx); }
};
function battleDefense(S, ctx) {
  const p = ctx.p, att = ctx.att, k = ctx.k, def = ctx.def;
  const survivors = att.filter(x => !ctx.dead.includes(x.id) && (x.src === 'agent' || x.src === 'subj'));
  ctx.surv = survivors.map(x => ({ t: x.t, c: x.c, src: x.src }));
  delete ctx.att; delete ctx.def;
  // bajas defensoras: elige el atacante
  const dl = def.slice();
  let need = k;
  const totalW = sum(dl);
  if (totalW <= need) { for (const d of dl) killDefender(S, d); return finishBattle(S, ctx); }
  S.pend.push({ k: 'kill', who: p, ctx, need, opts: dl });
};
function killDefender(S, d) {
  if (d.src === 'city') { const pc = S.cities[d.card][d.idx]; if (pc) { S.cities[d.card][d.idx] = null; PR.giveRes(S, pc.t, pc.c); } }
  else if (d.src === 'pirate') { const b = S.borders[d.key]; if (b) { S.borders[d.key] = null; PR.giveRes(S, 'r', b.c); } }
}
PR.killDefender = killDefender;
PR.battleDefense = battleDefense;
PR.killMoves = function (S, f) {
  // opciones actuales: piezas aún presentes
  const out = [];
  for (const d of f.opts) {
    if (d.src === 'city' && S.cities[d.card][d.idx]) out.push({ t: 'kill', src: 'city', card: d.card, idx: d.idx, w: d.w });
    if (d.src === 'pirate' && S.borders[d.key] && S.borders[d.key].k === 'p') out.push({ t: 'kill', src: 'pirate', key: d.key, w: d.w });
  }
  return out;
};
PR.applyKill = function (S, f, m) {
  killDefender(S, m.src === 'city' ? { src: 'city', card: m.card, idx: m.idx } : { src: 'pirate', key: m.key });
  f.need -= (m.w || 1);
  f.opts = f.opts.filter(d => !((d.src === 'city' && m.src === 'city' && d.card === m.card && d.idx === m.idx) || (d.src === 'pirate' && m.src === 'pirate' && d.key === m.key)));
  if (f.need <= 0 || f.opts.length === 0) { S.pend.pop(); finishBattle(S, f.ctx); }
};

function placeSurvivors(S, p, i, surv) {
  if (!surv.length) return;
  S.pend.push({ k: 'place', who: p, i, q: surv.map(x => ({ t: x.t, c: x.c })), emanc: false });
}
// tras la batalla
function finishBattle(S, ctx) {
  const p = ctx.p, i = ctx.target;
  if (!ctx.win) return;
  conquer(S, p, ctx);
}
function conquer(S, p, ctx) {
  const i = ctx.target, t = ctx.type, e = S.emp[i];
  const own = e.loc === 'tab' && e.owner === p;
  let regimeDone = true;
  if (t === 'campaign') {
    const a = ctx.from; const aE = S.emp[a];
    const lord = aE.lord != null ? aE.lord : a;
    const intra = own && (e.lord === lord || lord === e.lord || (e.lord != null && e.lord === lord) || (lord === i));
    const sameLord = own && (e.lord != null && e.lord === lord);
    const vassalOfActing = own && e.lord === a;
    if (sameLord || vassalOfActing) { regimeDone = false; /* intra-soberano: sin cambio de régimen */ }
    else PR.regime(S, p, i, 'vassal', lord);
  } else {
    if (own) PR.regime(S, p, i, 'flip'); else PR.regime(S, p, i, 'take');
  }
  // volver la carta de mapa
  if (t === 'religion' && PR.otherTheo(S, i) === ctx.rel && PR.theo(S, i) !== ctx.rel) PR.flipMap(S, i);
  if (t === 'conspiracy' && PR.theo(S, i)) S.pend.push({ k: 'mapflip', who: p, card: i });
  if (regimeDone) {
    S.pend.push({ k: 'emanc', who: p, i });
    S.pend.push({ k: 'conc', who: p, i });
  }
  placeSurvivors(S, p, i, ctx.surv || []);
  // fases siguientes (agentes no combatientes etc.) las gestiona el marco que lanzó la batalla
}
PR.conquer = conquer;

})(typeof window !== 'undefined' ? window : globalThis);
