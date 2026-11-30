/* Pax Renaissance — motor de reglas (núcleo). Estado 100% JSON serializable. */
(function (root) {
'use strict';
const D = root.DATA;
const PR = root.PR = root.PR || {};
const { CARDS, MAP_EMPIRES, MAP_BORDERS, MAP_ROUTES, START_CONCESSIONS, BANKS, KINGS, REPUB } = D;
const CBY = {}; CARDS.forEach(c => CBY[c.id] = c);
PR.CBY = CBY;
const WEST = [0, 1, 2, 5, 6, 7], EAST = [3, 4, 8, 9];
PR.WEST = WEST; PR.EAST = EAST;
const BKEYS = Object.keys(MAP_BORDERS);
PR.BKEYS = BKEYS;
const isW = i => WEST.includes(i);
const uidE = i => 1000 + i, isEmp = u => u >= 1000, eIdx = u => u - 1000;
PR.uidE = uidE; PR.isEmp = isEmp; PR.eIdx = eIdx;
PR.RELNAME = { w: 'Católica', b: 'Islámica', r: 'Reformista' };
PR.VICT = ['holy', 'imperial', 'globe', 'renaissance'];

/* ---------- utilidades ---------- */
PR.clone = s => JSON.parse(JSON.stringify(s));
function rnd(S) { // mulberry32
  let t = S.rng = (S.rng + 0x6D2B79F5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
PR.rnd = rnd;
function shuffle(S, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(S) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
PR.shuffle = shuffle;
function cardsOfBorder(k) { return k.split('-').map(Number); }
PR.cardsOfBorder = cardsOfBorder;
const BORD_OF = []; for (let i = 0; i < 10; i++) BORD_OF[i] = BKEYS.filter(k => cardsOfBorder(k).includes(i));
PR.bordersOf = i => BORD_OF[i];
function adjCards(a, b) { if (a === b) return false; const ra = a < 5 ? 0 : 1, rb = b < 5 ? 0 : 1; return Math.abs(ra - rb) <= 1 && Math.abs(a % 5 - b % 5) <= 1; }
PR.adjCards = adjCards;
PR.adjList = a => [0,1,2,3,4,5,6,7,8,9].filter(b => adjCards(a, b));
const isSea = k => !!MAP_BORDERS[k].sea;
PR.isSea = isSea;
function locMatch(a, b) {
  if (a == null || b == null) return false;
  if (a === b) return true;
  if (a === 'E') return EAST.includes(b);
  if (b === 'E') return EAST.includes(a);
  if (a === 'W') return isW(b) && b !== 'E';
  if (b === 'W') return isW(a) && a !== 'E';
  return false;
}
PR.locMatch = locMatch;
// conjunto de cartas de mapa que corresponden a una ubicación
function locCards(loc) {
  if (loc === 'W') return WEST.slice(); if (loc === 'E') return EAST.slice();
  if (typeof loc === 'number') return [loc]; return [];
}
PR.locCards = locCards;

/* ---------- religión / teocracia ---------- */
function theo(S, i) {
  const side = S.side[i];
  if (i === 7 || i === 9) return side === 'A' ? 'w' : 'b';
  if (side === 'A') return null;
  return { r: 'r', i: 'b', c: 'w' }[MAP_EMPIRES[i].flip];
}
PR.theo = theo;
function otherTheo(S, i) { // religión de la otra cara (o null si medieval)
  const cur = S.side[i];
  const save = S.side[i]; S.side[i] = cur === 'A' ? 'B' : 'A'; const r = theo(S, i); S.side[i] = save; return r;
}
PR.otherTheo = otherTheo;
function flipMap(S, i) { S.side[i] = S.side[i] === 'A' ? 'B' : 'A'; }
PR.flipMap = flipMap;

/* ---------- reservas ---------- */
function takeRes(S, t, c) {
  const r = S.res[t]; if (r[c] > 0) { r[c]--; return true; } return false;
}
function giveRes(S, t, c) { if (S.res[t] && S.res[t][c] != null) S.res[t][c]++; }
PR.giveRes = giveRes;
// Gestión de Piezas: si no quedan, retirar de Sometidas o, si no, de cualquier posición
let SKIP = null; PR.setSkip = v => { SKIP = v; };
function acquire(S, t, c) {
  if (takeRes(S, t, c)) return true;
  for (let i = 0; i < 10; i++) {
    const sub = S.emp[i].subj;
    for (let j = 0; j < sub.length; j++) if (sub[j].t === t && sub[j].c === c) { sub.splice(j, 1); return true; }
  }
  for (let i = 0; i < 10; i++) {
    const cs = S.cities[i];
    for (let j = 0; j < cs.length; j++) if (cs[j] && cs[j].t === t && cs[j].c === c && !(SKIP && SKIP.has('c' + i + ':' + j))) { cs[j] = null; return true; }
  }
  for (const k of BKEYS) { const b = S.borders[k]; if (b && b.k === 'p' && t === 'r' && b.c === c && !(SKIP && SKIP.has('b' + k))) { S.borders[k] = null; return true; } }
  return false;
}
PR.acquire = acquire;
function takePawn(S, p) {
  const pl = S.pl[p];
  if (pl.pawns > 0) { pl.pawns--; return true; }
  for (let i = 0; i < 10; i++) { const sub = S.emp[i].subj; for (let j = 0; j < sub.length; j++) if (sub[j].t === 'p' && sub[j].c === p) { sub.splice(j, 1); return true; } }
  for (const k of BKEYS) { const b = S.borders[k]; if (b && b.k === 'c' && b.o === p && !(SKIP && SKIP.has('b' + k))) { S.borders[k] = null; return true; } }
  return false;
}
PR.takePawn = takePawn;
function freePiece(S, pc) { // devuelve pieza a reserva
  if (pc.t === 'p') { S.pl[pc.c].pawns++; } else giveRes(S, pc.t, pc.c);
}
PR.freePiece = freePiece;

/* ---------- florines ---------- */
function pay(S, p, n) { S.pl[p].coins -= n; S.china += n; }
function gain(S, p, n) { S.pl[p].coins += n; S.china -= n; }
PR.pay = pay; PR.gain = gain;

function log(S, p, text, refs) {
  S.log.push({ tn: S.tn, p, t: text, r: refs || [] });
  if (S.log.length > 400) S.log.splice(0, S.log.length - 400);
}
PR.log = log;

/* ---------- preparación (C) ---------- */
PR.newGame = function (opts) {
  opts = opts || {};
  const np = opts.players || 2;
  const S = {
    np, rng: (opts.seed != null ? opts.seed : (Math.random() * 2 ** 31) | 0) | 0,
    tn: 0, cur: 0, acts: null, pend: [], over: null,
    china: 0, log: [], hl: [],
    pl: [], side: [], cities: [], borders: {}, emp: [], res: null,
    deck: { E: [], W: [] }, mkt: { E: [], W: [] }, vict: [], disc: { b: ['novgorod', 'timbuktu'], w: ['spice'] },
    queenOf: {}, opts: { expansion: !!opts.expansion, bankrupt: !!opts.bankrupt, promos: !!opts.promos }
  };
  S.res = { r: { w: 10, b: 7, r: 7 }, k: { w: 10, b: 7, r: 7 }, b: { w: 5, b: 5, r: 5 } };
  // jugadores
  const bankIdx = [0, 1, 2, 3].slice(0, 4);
  const chosen = opts.banks || shuffle(S, [0, 1, 2, 3]).slice(0, np);
  for (let p = 0; p < np; p++) {
    S.pl.push({ bank: chosen[p], coins: 0, hand: [], W: [], E: [], maids: [], pawns: 10, name: opts.names ? opts.names[p] : BANKS[chosen[p]].name, ai: false });
  }
  // C1 mapa
  for (let i = 0; i < 10; i++) {
    S.side.push(MAP_EMPIRES[i].startB ? 'B' : 'A');
    S.cities.push(MAP_EMPIRES[i].A.map(() => null));
    S.emp.push({ loc: 'deck', face: 'K', owner: -1, lord: null, subj: [] });
  }
  for (const k of BKEYS) S.borders[k] = null;
  // C4 piezas iniciales: 1 pieza en cada capital; Constantinopla 3
  for (let i = 0; i < 10; i++) {
    const cs = MAP_EMPIRES[i][S.side[i]];
    const caps = cs.map((c, j) => c.cap ? j : -1).filter(j => j >= 0);
    for (const j of caps) { const c = cs[j]; acquire(S, c.t, c.c); S.cities[i][j] = { t: c.t, c: c.c }; }
  }
  // concesiones iniciales (C3)
  for (let p = 0; p < np; p++) {
    const key = START_CONCESSIONS[BANKS[S.pl[p].bank].id];
    S.pl[p].pawns--; S.borders[key] = { k: 'c', o: p };
  }
  // Muestrarios: la carta de jugador va implícita
  // C5 mazos
  const comets = shuffle(S, CARDS.filter(c => c.kind === 'comet').map(c => c.id));
  const cometsE = comets.filter(id => CBY[id].deck === 'E'), cometsW = comets.filter(id => CBY[id].deck === 'W');
  for (const dk of ['E', 'W']) {
    const pool = shuffle(S, CARDS.filter(c => c.deck === dk && c.kind !== 'comet' && (!c.exp || opts.expansion) && (!c.promo || opts.promos)).map(c => c.id));
    const bottom = shuffle(S, pool.splice(0, 12).concat(dk === 'E' ? cometsE : cometsW));
    const top = pool.splice(0, 4 * np);
    S.deck[dk] = bottom.concat(top); // se roba del final
  }
  // C6 mercado
  for (const dk of ['E', 'W']) {
    for (let k = 0; k < 6; k++) S.mkt[dk].push({ c: S.deck[dk].pop(), f: 0, down: k === 0 });
  }
  S.vict = PR.VICT.map(k => ({ k, on: false }));
  // C7 florines
  const first = bankFirst(S);
  S.cur = first;
  for (let n = 0; n < np; n++) { const p = (first + n) % np; S.pl[p].coins = 3 + n; }
  // Handicap opcional (no es del libro): florines extra por asiento y/o compensación al primer jugador
  if (opts.handicap) S.pl.forEach((pl, i) => { pl.coins += (opts.handicap[i] | 0); });
  if (opts.firstBonus) S.pl[first].coins += (opts.firstBonus | 0);
  S.opts.handicap = !!(opts.firstBonus || (opts.handicap && opts.handicap.some(x => x)));
  S.china = 0;
  S.acts = newActs();
  S.tn = 1;
  log(S, -1, 'Comienza la partida', []);
  return S;
};
function bankFirst(S) {
  for (let p = 0; p < S.np; p++) if (S.pl[p].bank === 0) return p; // Fugger siempre primero
  return Math.floor(rnd(S) * S.np);
}
function newActs() { return { n: 0, buy: 0, play: 0, sell: 0, opsE: 0, opsW: 0, fairE: 0, fairW: 0, vic: 0, gal: 0 }; }
PR.newActs = newActs;

/* ---------- consultas sobre muestrarios ---------- */
PR.slotsOf = (S, p, side) => S.pl[p][side];
function empFace(S, u) { return S.emp[eIdx(u)].face; }
PR.empFace = empFace;
function uidLoc(S, u) {
  if (isEmp(u)) return eIdx(u);
  if (S.queenOf[u] != null) return S.queenOf[u];
  return CBY[u].loc;
}
PR.uidLoc = uidLoc;
function uidPrestige(S, u) {
  if (isEmp(u)) {
    const i = eIdx(u);
    return S.emp[i].face === 'K' ? KINGS[i] : REPUB[i].prestige;
  }
  const cd = CBY[u]; return cd.prestige ? (cd.prestige2 ? [cd.prestige, cd.prestige2] : [cd.prestige]) : [];
}
PR.uidPrestige = uidPrestige;
function uidOps(S, u) {
  if (isEmp(u)) {
    const i = eIdx(u);
    if (S.emp[i].face === 'K') return [{ op: 'campaign' }];
    const r = REPUB[i], out = [];
    if (r.vote) out.push({ op: 'vote', side: r.vote });
    out.push({ op: 'commerce', side: r.commerce });
    return out;
  }
  return CBY[u].ops;
}
PR.uidOps = uidOps;
// iterar todas las cartas de los muestrarios
PR.eachCard = function (S, fn) {
  for (let p = 0; p < S.np; p++) for (const side of ['W', 'E']) {
    const sl = S.pl[p][side];
    for (let i = 0; i < sl.length; i++) for (let j = 0; j < sl[i].c.length; j++) fn(sl[i].c[j], p, side, i, j, sl[i]);
  }
};
PR.findCard = function (S, u) {
  for (let p = 0; p < S.np; p++) for (const side of ['W', 'E']) {
    const sl = S.pl[p][side];
    for (let i = 0; i < sl.length; i++) { const j = sl[i].c.indexOf(u); if (j >= 0) return { p, side, i, j, slot: sl[i] }; }
  }
  return null;
};
PR.prestige = function (S, p, type) {
  let n = 0;
  for (const side of ['W', 'E']) for (const sl of S.pl[p][side]) for (const u of sl.c) for (const t of uidPrestige(S, u)) if (t === type) n++;
  return n;
};
PR.prestigeEnd = function (S, p, type) { // incluye damas solteras
  let n = PR.prestige(S, p, type);
  for (const u of S.pl[p].maids) n += PR.uidPrestige(S, u).filter(t => t === type).length;
  return n;
};
PR.concessions = (S, p) => { let n = 0; for (const k of BKEYS) { const b = S.borders[k]; if (b && b.k === 'c' && b.o === p) n++; } return n; };
PR.countKings = (S, p) => { let n = 0; PR.eachCard(S, (u, pp) => { if (pp === p && isEmp(u) && S.emp[eIdx(u)].face === 'K') n++; }); return n; };
PR.countRepubs = (S, p) => { let n = 0; PR.eachCard(S, (u, pp) => { if (pp === p && isEmp(u) && S.emp[eIdx(u)].face === 'R') n++; }); return n; };
// ¿la carta u tiene la habilidad ab? (cadena heredada o lista 'ab')
const cardHas = (u, ab) => !isEmp(u) && (CBY[u].ability === ab || (CBY[u].ab && CBY[u].ab.includes(ab)));
PR.cardHas = cardHas;
// un Alfil silencia la carta salvo que su dueño tenga inmunidad (Sincretismo: Oeste; Collegium Trinigue: todas)
PR.immune = (S, p, side) => {
  let r = false;
  for (const sd of ['W', 'E']) for (const sl of S.pl[p][sd]) for (const u of sl.c) {
    if (cardHas(u, 'syncA') || (cardHas(u, 'syncW') && side === 'W')) r = true;
  }
  // la propia carta de inmunidad nunca se silencia si el efecto aplica a su lado
  return r;
};
PR.silenced = (S, p, side, slot) => !!slot.b && !PR.immune(S, p, side);
PR.hasAbility = (S, p, ab) => {
  let h = false; PR.eachCard(S, (u, pp, side, i, j, slot) => { if (pp === p && cardHas(u, ab) && !PR.silenced(S, p, side, slot)) h = true; });
  return h;
};
PR.handLimit = (S, p) => PR.hasAbility(S, p, 'hand') ? 99 : 2;
// ¿Hay una antorcha activa (no silenciada) para el tipo de victoria k? Entonces declararla cuesta 2 acciones.
PR.victCost = (S, k) => {
  let c = 1;
  PR.eachCard(S, (u, pp, side, i, j, slot) => { if (!isEmp(u) && CBY[u].torch === k && !PR.silenced(S, pp, side, slot)) c = 2; });
  return c;
};
// ¿Dos Imperios adyacentes? (Estado Tampón anula Portugal–Francia para todos)
PR.buffer = S => { let b = false; PR.eachCard(S, (u, pp, side, i, j, slot) => { if (cardHas(u, 'buffer') && !PR.silenced(S, pp, side, slot)) b = true; }); return b; };
PR.adjS = (S, a) => PR.adjList(a).filter(x => !(PR.buffer(S) && ((a === 1 && x === 5) || (a === 5 && x === 1))));
PR.emporia = function (S) { // { b: id activo, w: id activo }
  return { b: ['tana', 'novgorod', 'timbuktu'].find(e => !S.disc.b.includes(e)), w: ['spice', 'trebizond'].find(e => !S.disc.w.includes(e)) };
};
PR.EMP_CARD = { tana: 4, novgorod: 2, timbuktu: 6, spice: 5, trebizond: 4 };
PR.EMP_NAME = { tana: 'Tana', novgorod: 'Novgorod', timbuktu: 'Tombuctú', spice: 'Islas de las Especias', trebizond: 'Trebizonda' };
function emporiumCity(e) { // índice de ciudad (en cityIdx) del emporio
  const c = PR.EMP_CARD[e], nm = { tana: 'Tana', novgorod: 'Novgorod', timbuktu: 'Timbuktu', spice: 'Spice Islands', trebizond: 'Trebizond' }[e];
  return { card: c, idx: MAP_EMPIRES[c].A.findIndex(x => x.n === nm) };
}
PR.emporiumCity = emporiumCity;
// ciudades ocupables (no tapadas): índice de ciudades válidas del mapa
function cityBlocked(S, i, j) {
  const c = MAP_EMPIRES[i][S.side[i]][j]; if (!c.emp) return false;
  const e = { Tana: 'tana', Novgorod: 'novgorod', Timbuktu: 'timbuktu', 'Spice Islands': 'spice', Trebizond: 'trebizond' }[c.n];
  return S.disc.b.includes(e) || S.disc.w.includes(e);
}
PR.cityBlocked = cityBlocked;
PR.cityDef = (S, i, j) => MAP_EMPIRES[i][S.side[i]][j];
// número de piezas "de clase dominante" en una carta de mapa
PR.ruling = function (S, i) { const out = []; S.cities[i].forEach((p, j) => { if (p) out.push({ card: i, idx: j, t: p.t, c: p.c }); }); return out; };
PR.freeCities = function (S, i) { const out = []; S.cities[i].forEach((p, j) => { if (!p && !cityBlocked(S, i, j)) out.push(j); }); return out; };
// Constantinopla se considera no ocupada si <3 piezas (ya: 3 ciudades)
PR.saturated = (S, i) => PR.freeCities(S, i).length === 0;
PR.pirateCount = (S, i) => BORD_OF[i].filter(k => S.borders[k] && S.borders[k].k === 'p').length;
PR.bordersFree = (S, i) => BORD_OF[i].filter(k => !S.borders[k]);

/* ---------- supremacía religiosa (L3) ---------- */
PR.supremacy = function (S) {
  const bish = { w: 0, b: 0, r: 0 }, army = { w: 0, b: 0, r: 0 };
  for (let p = 0; p < S.np; p++) for (const side of ['W', 'E']) for (const sl of S.pl[p][side]) if (sl.b) bish[sl.b]++;
  for (let i = 0; i < 10; i++) {
    const th = theo(S, i); if (!th) continue;
    S.cities[i].forEach(pc => { if (pc && pc.c === th) army[th]++; });
    for (const k of BORD_OF[i]) { const b = S.borders[k]; if (b && b.k === 'p' && b.c === th) { /* piratas cuentan para el jugador de su religión si la frontera toca teocracia */ army[th]++; } }
  }
  for (const r of ['w', 'b', 'r']) {
    const o = ['w', 'b', 'r'].filter(x => x !== r);
    if (bish[r] > bish[o[0]] + bish[o[1]] && army[r] > army[o[0]] + army[o[1]]) return r;
  }
  return null;
};
PR.RELPRES = { w: 'catholic', b: 'islamic', r: 'reform' };

/* ---------- condiciones de victoria (L3-L6) ---------- */
// Recuentos efectivos para victorias (expansión)
PR.vRepubs = (S, q) => { let n = PR.countRepubs(S, q); PR.eachCard(S, (u, pp, side, i, j, slot) => { if (pp === q && cardHas(u, 'repubV') && !PR.silenced(S, pp, side, slot)) n++; }); return n; };
PR.vLaw = (S, q) => { let n = PR.prestigeEnd(S, q, 'law'); if (PR.hasAbility(S, q, 'patLaw')) n += PR.prestigeEnd(S, q, 'patronage'); return n; };
PR.vConc = (S, q) => { let n = PR.concessions(S, q); if (PR.hasAbility(S, q, 'astro')) n += PR.prestigeEnd(S, q, 'patronage'); return n; };
PR.canWin = function (S, p, k) {
  const others = [...Array(S.np).keys()].filter(x => x !== p);
  const maxO = f => Math.max(...others.map(f));
  if (k === 'holy') {
    const r = PR.supremacy(S); if (!r) return false;
    const t = PR.RELPRES[r];
    return PR.prestigeEnd(S, p, t) > maxO(q => PR.prestigeEnd(S, q, t));
  }
  if (k === 'imperial') {
    const need = S.np === 2 ? 3 : 2;
    return PR.countKings(S, p) - maxO(q => PR.countKings(S, q)) >= need;
  }
  if (k === 'globe') {
    return PR.vConc(S, p) - maxO(q => PR.vConc(S, q)) >= 2 && PR.prestigeEnd(S, p, 'discovery') > maxO(q => PR.prestigeEnd(S, q, 'discovery'));
  }
  if (k === 'renaissance') {
    return PR.vRepubs(S, p) > maxO(q => PR.vRepubs(S, q)) && PR.vLaw(S, p) - maxO(q => PR.vLaw(S, q)) >= 2;
  }
  return false;
};
PR.VNAME = { holy: 'Victoria Santa (Torquemada)', imperial: 'Victoria Imperial (Carlos V)', globe: 'Victoria de Globalización (Colón)', renaissance: 'Victoria del Renacimiento (Leonardo)' };

})(typeof window !== 'undefined' ? window : globalThis);
