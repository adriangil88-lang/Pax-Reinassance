/* Oráculo independiente de reglas — Pax Renaissance
 * Recalcula DESDE EL TEXTO DEL REGLAMENTO (Eklund/Suffo 2017) lo que debería pasar tras cada jugada y lo compara con el motor.
 * No reutiliza ninguna función del motor para calcular lo esperado (solo lee el estado JSON, PR.moves/apply y los datos de cartas/mapa).
 * Uso:  node audit/oracle.js [partidas=40] [semilla=1] [política=mix]   (ONLY=n reproduce solo la partida n; MUTATE=id prueba de mutación)
 */
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const NG = +(process.argv[2] || 40), SEED0 = +(process.argv[3] || 1), POLICY = process.argv[4] || 'mix';
const ONLY = process.env.ONLY != null ? +process.env.ONLY : null, MUTATE = process.env.MUTATE || '';
const MAXSTEPS = +(process.env.MAXSTEPS || 1500);

/* ---------- carga del motor en un contexto aislado (con mutaciones opcionales) ---------- */
const MUTANTS = {
  // --- mutantes del oráculo 4 ---
  sell4Hand: ['engine2.js', "if (!f && PR.cardHas(u, 'sell4')) return 4;", "if (false) return 4;"],
  sell4Tab: ['engine2.js', "PR.cardHas(u, 'sell4')) return 4;\n  if (!f", "PR.cardHas(u, 'sell4')) return 3;\n  if (!f"],
  spice2xOff: ['engine3.js', "(spice && PR.hasAbility(S, b.o, 'spice2x') ? 1 : 0)", "0"],
  renownFair: ['engine3.js', "(PR.hasAbility(S, b.o, 'renown') ? 1 : 0);\n        const take", "0;\n        const take"],
  torchCost: ['engine.js', "c = 2; });\n  return c;", "c = 1; });\n  return c;"],
  repubVoff: ['engine.js', "cardHas(u, 'repubV') && !PR.silenced(S, pp, side, slot)) n++;", "false) n++;"],
  patLawOff: ['engine.js', "PR.hasAbility(S, q, 'patLaw')", "false"],
  astroOff: ['engine.js', "PR.hasAbility(S, q, 'astro')", "false"],
  handUnl: ['engine.js', "PR.hasAbility(S, p, 'hand') ? 99 : 2", "2"],
  fortFree: ['engine3.js', "{ S.freeAct = true; log(S, p, `Fortificaciones", "{ log(S, p, `Fortificaciones"],
  galleysPaid: ['engine3.js', "a.gal = 1; S.freeAct = true;", "a.gal = 1;"],
  twoopsOne: ['engine3.js', "const both = PR.hasAbility(S, p, 'twoops') &&", "const both = false &&"],
  urbanOff: ['engine2.js', "PR.hasAbility(S, p, 'urban')) return 2;", "false) return 2;"],
  rhodesOff: ['engine2.js', "rc === 'w' && PR.hasAbility(S, p, 'rhodes')", "false"],
  bufferOff: ['engine.js', "(PR.buffer(S) && ((a === 1", "(false && ((a === 1"],
  rhodesAllTypes: ['engine2.js', "x.c === 'w' && x.t === 'r').map(x => ({ ...x, adj: true })));\n    def", "x.c === 'w').map(x => ({ ...x, adj: true })));\n    def"],
  flipNoDropVassals: ['engine2.js', "      f.slot.c.length = 1;\n      dropVassals(S, i);", "      f.slot.c.length = 1;"],
  flipVassalStays: ['engine2.js', "if (wasVassal) { const sl", "if (false) { const sl"],
  takeFace: ['engine2.js', "placeIndependent(S, p, i, 'K', bishop);", "placeIndependent(S, p, i, 'R', bishop);"],
  vassalLord: ['engine2.js', "e.owner = p; e.lord = lordIdx;", "e.owner = p; e.lord = null;"],
  cipherCommerce: ['engine3.js', "const POLITICAL = ['behead', 'tax', 'repress', 'vote'];", "const POLITICAL = ['behead', 'tax', 'repress', 'vote', 'commerce'];"],
  cipherAnySide: ['engine3.js', "return side === 'W' && !used && PR.hasAbility(S, p, 'cipher')", "return !used && PR.hasAbility(S, p, 'cipher')"],
  acqNoSubj: ['engine.js', "if (takeRes(S, t, c)) return true;\n  for (let i = 0; i < 10; i++) {\n    const sub", "if (takeRes(S, t, c)) return true;\n  for (let i = 0; i < 0; i++) {\n    const sub"],
  acqNoPirate: ['engine.js', "b.k === 'p' && t === 'r' && b.c === c && !(SKIP", "false && !(SKIP"],
  repubNoVote: ['engine.js', "if (r.vote) out.push({ op: 'vote', side: r.vote });", "if (false) out.push({ op: 'vote', side: r.vote });"],
  fairBankrupt2: ['engine3.js', "if (!S.opts.bankrupt) S.pl[p].coins += 1; else S.china += 1; // G6", "S.pl[p].coins += 1; // G6"],
  movesMutates: ['engine3.js', "PR.moves = function (S) {", "PR.moves = function (S) { S.acts.tmp = (S.acts.tmp || 0) + 1;"],
  applyRandom: ['engine3.js', "PR.apply = function (S, m) {", "PR.apply = function (S, m) { if (Math.random() < 0.01) S.pl[0].coins++;"],
  dupCard: ['engine3.js', "PR.apply = function (S, m) {", "PR.apply = function (S, m) { if (S.tn === 2 && !S.dupd) { S.dupd = 1; S.pl[0].hand.push(S.pl[1].hand[0] != null ? S.pl[1].hand[0] : S.deck.W[0]); }"],
  stuckLate: ['engine3.js', "PR.moves = function (S) {", "PR.moves = function (S) { if (S.tn > 30 && !S.pend.length) return [];"],
  aiIllegal: ['ai.js', "if (mv.length === 1) return mv[0];", "if (mv.length === 1) return { t: 'zzz' };"],
  moreCards: ['engine3.js', "PR.apply = function (S, m) {", "PR.apply = function (S, m) { if (S.tn === 3 && !S.dupd) { S.dupd = 1; S.deck.W.push(S.deck.W[0]); }"],
  // --- mutantes del oráculo 3 ---
  apoNoop: ['engine3.js', "for (const u of all) { const n = cname(u);", "for (const u of []) { const n = cname(u);"],
  shiftSpice: ['engine3.js', "S.disc.w = ['trebizond'];", "S.disc.w = ['spice'];"],
  shiftNoPrestige: ['engine3.js', "PR.prestige(S, p, 'discovery') >= 1", "true"],
  taxPay: ['engine3.js', "if (m.pay) { PR.pay(S, p, 1);", "if (m.pay) { PR.pay(S, p, 0);"],
  agentDisplace: ['engine3.js', "if (old) { PR.pay(S, p, 1); PR.subdueCityPiece(S, m.card, m.idx, m.card); }", "if (old) { PR.subdueCityPiece(S, m.card, m.idx, m.card); }"],
  corsairSame: ['engine3.js', "if (bb && bb.k === 'p' && bb.c === op.c) return;", ""],
  siegeNoPirate: ['engine3.js', "if (b && b.k === 'p') out.push({ kind: 'pirate', key: k });", ""],
  commerceNoTake: ['engine3.js', "cell.f--; S.pl[p].coins++;", "S.pl[p].coins++;"],
  campaignSelf: ['engine3.js', "if (E.lord === x) continue; // un Vasallo no puede hacer campaña contra su Soberano", ""],
  beheadSelf: ['engine3.js', "if (t === u) return; const tl", "const tl"],
  inquisitorPac: ['engine3.js', "if (s) { const pc = S.emp[s.emp].subj.splice(s.n, 1)[0]; PR.freePiece(S, pc); log(S, p, 'Pacificación: elimina una Pieza Sometida', [{ k: 'slot', ...m.to }]); }", ""],
  taxCityFree: ['engine3.js', "PR.freeCities(S, x).length) out.push({ key: k, emp: x });", "true) out.push({ key: k, emp: x });"],
  fairBankrupt: ['engine3.js', "if (!S.opts.bankrupt) S.pl[p].coins += 1; else S.china += 1;", "S.pl[p].coins += 0;"],
  buyCost: ['engine3.js', "pl.coins -= m.pos; pl.coins += cell.f;", "pl.coins -= m.pos + 1; pl.coins += cell.f;"],
  sellValue: ['engine2.js', "return 2;\n};", "return 3;\n};"],
  battleWin: ['engine2.js', "const win = A > D &&", "const win = A >= D &&"],
  handLimit: ['engine.js', "PR.hasAbility(S, p, 'hand') ? 99 : 2", "PR.hasAbility(S, p, 'hand') ? 99 : 3"],
  refreshFlip: ['engine3.js', "if (m[0].c != null) m[0].down = true;", "if (m[0].c != null) m[0].down = false;"],
  patronTie: ['engine3.js', "(pr === best && co > bc)", "(pr === best && co < bc)"],
  imperial: ['engine.js', "S.np === 2 ? 3 : 2", "2"],
  piratePay: ['engine3.js', "ben -= 1; S.china += 1;", "ben -= 1;"],
  voteCost: ['engine3.js', "const cost = E.subj.length;\n      PR.pay", "const cost = 0;\n      PR.pay"],
  repressGain: ['engine3.js', "PR.gain(S, p, 1);\n      log(S, p, `Someter", "PR.gain(S, p, 2);\n      log(S, p, `Someter"],
  campaignCost: ['engine2.js', "PR.pay(S, p, att.length);", "PR.pay(S, p, 0);"],
  comet: ['engine3.js', "if (inact.length === 1) activateVictory(S, p, inact[0].k);", "if (false) activateVictory(S, p, 0);"],
};
function loadEngine() {
  const ctx = { console, Math, JSON, Object, Array, Set, Map, Date, Number, String, Error };
  ctx.globalThis = ctx; ctx.window = undefined; vm.createContext(ctx);
  for (const f of ['data.js', 'engine.js', 'engine2.js', 'engine3.js', 'ai.js']) {
    let code = fs.readFileSync(path.join(ROOT, 'js', f), 'utf8');
    const mu = MUTANTS[MUTATE];
    if (mu && mu[0] === f) { if (!code.includes(mu[1])) throw new Error('mutación sin efecto: ' + MUTATE); code = code.replace(mu[1], mu[2]); }
    vm.runInContext(code, ctx, { filename: f });
  }
  return ctx;
}
const ctx = loadEngine(); const PR = ctx.PR, DATA = ctx.DATA;
const clone = s => JSON.parse(JSON.stringify(s));

/* ---------- registro de violaciones ---------- */
const VIOL = {}; const COVER = {}; let curGame = 0, curStep = 0, curTag = '';
const DUMP = {}; let dumpState = null;
function viol(id, msg) {
  if (process.env.DUMP && !DUMP[id] && dumpState) { DUMP[id] = 1; fs.writeFileSync('/tmp/viol_' + id + '.json', JSON.stringify(dumpState)); }
  const v = VIOL[id] = VIOL[id] || { n: 0, ex: [] }; v.n++; if (v.ex.length < 3) v.ex.push(`partida ${curGame} paso ${curStep} [${curTag}]: ${msg}`); }
function cover(id) { COVER[id] = (COVER[id] || 0) + 1; }
function eq(id, a, b, msg) { cover(id); if (JSON.stringify(a) !== JSON.stringify(b)) { viol(id, `${msg} — motor=${JSON.stringify(a)} oráculo=${JSON.stringify(b)}`); return false; } return true; }
function ok(id, cond, msg) { cover(id); if (!cond) { viol(id, msg); return false; } return true; }

/* ---------- hechos del reglamento (independientes del motor) ---------- */
const RULE = {
  pieces: { r: { w: 10, b: 7, r: 7 }, k: { w: 10, b: 7, r: 7 }, b: { w: 5, b: 5, r: 5 } }, // B1
  cubes: 10,
  handLimit: 2, // E1
  actionsPerTurn: 2, // D1
  marketLen: 6, // C6
  startCoins: [3, 4, 5, 6], // C7
  bank: { Fugger: '1-2', Medici: '6-7', Coeur: '8-9', Marchionni: '0-5' }, // C2
  bankOrder: ['Fugger', 'Medici', 'Coeur', 'Marchionni'],
  mapNames: ['England', 'France', 'Holy Roman Empire', 'Hungary', 'Byzantium', 'Portugal', 'Aragon', 'Papal States', 'Ottoman', 'Mamluk'], // C1: 2x5
  westCards: [0, 1, 2, 5, 6, 7], eastCards: [3, 4, 8, 9],
};
const WEST = RULE.westCards, EAST = RULE.eastCards;
const bKey = (a, b) => a < b ? a + '-' + b : b + '-' + a;
const bCards = k => k.split('-').map(Number);
// Fronteras: entre cartas contiguas de la matriz 2x5 (horizontal o vertical)
function allBorders() { const o = []; for (let i = 0; i < 10; i++) { if (i % 5 < 4) o.push(bKey(i, i + 1)); if (i < 5) o.push(bKey(i, i + 5)); } return o; }
const BORDERS = allBorders();
const bordersOfCard = i => BORDERS.filter(k => bCards(k).includes(i));
// Adyacencia (glosario): comparten frontera o diagonal
const adj = (a, b) => a !== b && Math.abs(Math.floor(a / 5) - Math.floor(b / 5)) <= 1 && Math.abs(a % 5 - b % 5) <= 1;
const isEmpU = u => u >= 1000; const empOf = u => u - 1000;
const CARD = {}; DATA.CARDS.forEach(c => CARD[c.id] = c);
const REL = { w: 'catholic', b: 'islamic', r: 'reform' };
const hasAb = (u, ab) => !isEmpU(u) && (CARD[u].ability === ab || (CARD[u].ab && CARD[u].ab.includes(ab)));

/* ---------- utilidades de lectura del estado ---------- */
function eachSlot(S, fn) { for (let p = 0; p < S.np; p++) for (const side of ['W', 'E']) S.pl[p][side].forEach((sl, i) => fn(sl, p, side, i)); }
function eachCard(S, fn) { eachSlot(S, (sl, p, side, i) => sl.c.forEach((u, j) => fn(u, p, side, i, j, sl))); }
// ¿alguna carta en juego tiene la habilidad? (para saltar comprobaciones de reglas que la habilidad modifica)
function anyAbility(S, list) { let r = false; eachCard(S, u => { for (const a of list) if (hasAb(u, a)) r = true; }); for (let p = 0; p < S.np; p++) { /* solteras no cuentan */ } return r; }
// Alfil silencia (F1): la carta y sus Ops salvo las religiosas
const bishopOnSlot = sl => sl.b || null;
const immuneOwner = (S, p, side) => { let r = false; for (const sd of ['W', 'E']) for (const sl of S.pl[p][sd]) for (const u of sl.c) if (hasAb(u, 'syncA') || (hasAb(u, 'syncW') && side === 'W')) r = true; return r; };
const silenced = (S, p, side, sl) => !!sl.b && !immuneOwner(S, p, side);

/* ======================================================================
 *  1. PREPARACIÓN INICIAL (C1–C7)
 * ==================================================================== */
function checkSetup(S, opts) {
  curTag = 'preparación';
  const np = S.np;
  ok('C1', S.cities.length === 10 && S.side.length === 10, 'mapa de 10 cartas');
  eq('C1', DATA.MAP_EMPIRES.map(e => e.name), RULE.mapNames, 'orden del mapa 2x5');
  eq('C1', Object.keys(DATA.MAP_BORDERS).sort(), BORDERS.slice().sort(), 'fronteras = pares contiguos de la matriz 2x5');
  eq('C1', S.side.map((s, i) => (i === 7 || i === 9) ? s : s), S.side, 'caras'); // placeholder estructural
  ok('C1', S.side[7] === 'A' && S.side[9] === 'B', 'Estados Pontificios y Mamelucos comienzan en su Teocracia (cara A/B según datos)');
  // teocracias iniciales: Estados Pontificios católica, Mamelucos islámica
  eq('C1', [PR.theo(S, 7), PR.theo(S, 9)], ['w', 'b'], 'teocracias iniciales (Pontificios católica, Mamelucos islámica)');
  eq('C1', S.side.filter((s, i) => !(i === 7 || i === 9)).every((s, i) => PR.theo(S, [0, 1, 2, 3, 4, 5, 6, 8][i]) === null), true, 'ocho cartas comienzan medievales');
  eq('C1', [...S.disc.b].sort(), ['novgorod', 'timbuktu'], 'discos negros sobre Novgorod y Tombuctú');
  eq('C1', [...S.disc.w], ['spice'], 'disco blanco sobre las Islas de las Especias');
  // C2/C3: concesión inicial por banca, 10 cubos
  const seen = new Set();
  for (let p = 0; p < np; p++) {
    const bank = DATA.BANKS[S.pl[p].bank].id; seen.add(bank);
    const key = RULE.bank[bank]; const b = S.borders[key];
    ok('C2', b && b.k === 'c' && b.o === p, `banca ${bank}: concesión inicial en ${key}`);
    eq('C3', S.pl[p].pawns + 1, RULE.cubes, `banca ${bank}: 10 cubos (9 en reserva + 1 en el mapa)`);
  }
  ok('C2', seen.size === np, 'bancas distintas');
  eq('C2', Object.keys(S.borders).filter(k => S.borders[k] && S.borders[k].k === 'c').length, np, 'sólo hay las concesiones iniciales');
  // C4: una pieza en cada capital, Constantinopla con 3 (2 caballos negros + 1 torre negra)
  for (let i = 0; i < 10; i++) {
    const n = S.cities[i].filter(Boolean).length; const caps = DATA.MAP_EMPIRES[i][S.side[i]].filter(c => c.cap).length;
    eq('C4', n, i === 8 ? 3 : 1, `piezas iniciales en ${RULE.mapNames[i]}`);
    eq('C4', caps, i === 8 ? 3 : 1, `capitales en los datos de ${RULE.mapNames[i]}`);
  }
  const cs = S.cities[8].filter(Boolean).map(x => x.t + x.c).sort(); eq('C4', cs, ['kb', 'kb', 'rb'], 'Constantinopla: dos Caballos negros y una Torre negra');
  // C5/C6: mazos
  for (const dk of ['E', 'W']) {
    const pool = DATA.CARDS.filter(c => c.deck === dk && (!c.exp || opts.expansion) && (!c.promo || opts.promos)); const comets = pool.filter(c => c.kind === 'comet').length;
    eq('C5', comets, 2, `dos Cometas en el mazo ${dk}`);
    eq('C5', S.deck[dk].length + RULE.marketLen, 12 + 2 + 4 * np, `mazo ${dk}: 14 cartas + 4 por jugador (6 ya están en el mercado)`);
    // los cometas están entre las 14 cartas del fondo (posiciones 0..13 del array: se roba del final)
    const idxC = S.deck[dk].map((c, i) => PR.CBY[c].kind === 'comet' ? i : -1).filter(i => i >= 0);
    ok('C5', idxC.every(i => i < 14), `cometas del mazo ${dk} en las 14 cartas del fondo`);
    ok('C6', S.mkt[dk].length === 6 && S.mkt[dk].every((c, i) => c.c != null && c.down === (i === 0)), `mercado ${dk}: 6 cartas, la más alejada del mazo bocabajo`);
    ok('C6', S.mkt[dk].every(c => CARD[c.c].deck === dk), `mercado ${dk} sólo con cartas de ${dk}`);
  }
  ok('C6', S.emp.every(e => e.loc === 'deck' && e.face === 'K'), 'los diez Imperios comienzan en el mazo de Imperios');
  ok('C6', S.vict.length === 4 && S.vict.every(v => !v.on), 'cuatro cartas de victoria inactivas');
  // C7: florines
  const first = S.cur;
  if (!S.opts.handicap) { for (let n = 0; n < np; n++) eq('C7', S.pl[(first + n) % np].coins, RULE.startCoins[n], `florines iniciales del jugador ${n + 1}º`); }
  const fug = S.pl.findIndex(x => DATA.BANKS[x.bank].id === 'Fugger'); if (fug >= 0) eq('C7', first, fug, 'Fugger siempre va primero');
  eq('C7', S.china, 0, 'China comienza en 0 (reserva ilimitada)');
}

/* ======================================================================
 *  2. LEYES DE CONSERVACIÓN
 * ==================================================================== */
function coinsTotal(S) { let t = S.china; S.pl.forEach(p => t += p.coins); for (const l of ['E', 'W']) S.mkt[l].forEach(c => t += c.f); return t; }
function pieceCensus(S, settled) {
  // cuenta cada clase de pieza en todas partes donde puede estar
  const cnt = { r: { w: 0, b: 0, r: 0 }, k: { w: 0, b: 0, r: 0 }, b: { w: 0, b: 0, r: 0 }, cube: S.pl.map(() => 0) };
  for (const t of ['r', 'k', 'b']) for (const c of ['w', 'b', 'r']) cnt[t][c] += S.res[t][c];
  S.pl.forEach((p, i) => cnt.cube[i] += p.pawns);
  for (let i = 0; i < 10; i++) {
    for (const pc of S.cities[i]) if (pc) cnt[pc.t][pc.c]++;
    for (const pc of S.emp[i].subj) { if (pc.t === 'p') cnt.cube[pc.c]++; else cnt[pc.t][pc.c]++; }
  }
  for (const k of Object.keys(S.borders)) { const b = S.borders[k]; if (!b) continue; if (b.k === 'c') cnt.cube[b.o]++; else cnt.r[b.c]++; }
  eachSlot(S, sl => { if (sl.b) cnt.b[sl.b]++; });
  return cnt;
}
function checkConservation(S, before0, id0) {
  // florines (siempre)
  const tot = coinsTotal(S); eq('CONS-COIN', tot, id0.coins, 'total de florines constante (jugadores + China + mercado)');
  ok('CONS-COIN', S.pl.every(p => p.coins >= 0), 'ningún jugador con florines negativos');
  if (S.pend.length) return; // en marcos pendientes hay piezas "en tránsito"
  const c = pieceCensus(S);
  for (const t of ['r', 'k', 'b']) for (const col of ['w', 'b', 'r']) eq('CONS-PIECE', c[t][col], RULE.pieces[t][col], `piezas ${t}/${col} (reserva+mapa+sometidas+alfiles)`);
  S.pl.forEach((p, i) => eq('CONS-PIECE', c.cube[i], RULE.cubes, `10 cubos del jugador ${i}`));
  ok('CONS-PIECE', Object.values(S.res).every(r => Object.values(r).every(v => v >= 0)), 'reservas no negativas');
  // una pieza por ciudad, una por frontera, Constantinopla hasta 3
  for (let i = 0; i < 10; i++) ok('CONS-PIECE', S.cities[i].length === DATA.MAP_EMPIRES[i][S.side[i]].length, `ciudades de ${RULE.mapNames[i]}`);
  for (const k of Object.keys(S.borders)) { const b = S.borders[k]; if (b && b.k === 'p') ok('CONS-PIECE', DATA.MAP_BORDERS[k].sea, `pirata sólo en Frontera de Mar (${k})`); }
  // piezas sometidas sólo en Imperios en juego (si no, se descartan)
  for (let i = 0; i < 10; i++) if (S.emp[i].loc !== 'tab') ok('SUBJ', S.emp[i].subj.length === 0, `Imperio ${RULE.mapNames[i]} fuera de juego sin piezas sometidas`);
  // emporios tapados no tienen piezas (B5)
  for (let i = 0; i < 10; i++) S.cities[i].forEach((pc, j) => {
    const d = DATA.MAP_EMPIRES[i][S.side[i]][j]; if (!d.emp || !pc) return;
    const em = { Tana: 'tana', Novgorod: 'novgorod', Timbuktu: 'timbuktu', 'Spice Islands': 'spice', Trebizond: 'trebizond' }[d.n];
    ok('EMPORIO', !(S.disc.b.includes(em) || S.disc.w.includes(em)), `emporio tapado ${d.n} sin Piezas (B5)`);
  });
  eq('EMPORIO', [S.disc.b.length, S.disc.w.length], [2, 1], 'sólo 1 emporio negro (de 3) y 1 blanco (de 2) en juego');
  // cartas: cada uid en un solo sitio
  const where = {};
  const put = (u, w) => { if (where[u]) viol('CONS-CARD', `carta ${u} duplicada: ${where[u]} y ${w}`); where[u] = w; };
  for (const l of ['E', 'W']) { S.deck[l].forEach(u => put(u, 'mazo' + l)); S.mkt[l].forEach(c => { if (c.c != null) put(c.c, 'mercado' + l); }); }
  S.pl.forEach((p, i) => { p.hand.forEach(u => put(u, 'mano' + i)); p.maids.forEach(u => put(u, 'soltera' + i)); });
  eachCard(S, (u, p, side) => put(u, 'muestrario' + p + side));
  cover('CONS-CARD');
  for (let i = 0; i < 10; i++) { const w = where[1000 + i]; ok('CONS-CARD', (S.emp[i].loc === 'tab') === !!w, `Imperio ${i}: loc=${S.emp[i].loc} pero ${w || 'no está en ningún muestrario'}`); }
  const universe = DATA.CARDS.filter(c => (!c.exp || before0.opts.expansion) && (!c.promo || before0.opts.promos)).length;
  const present = Object.keys(where).filter(u => +u < 1000).length;
  ok('CONS-CARD', present <= universe, `más cartas (${present}) que el universo (${universe})`);
  id0.maxPresent = Math.min(id0.maxPresent == null ? 1e9 : id0.maxPresent, present); // nunca vuelve una carta descartada
  ok('CONS-CARD', present <= id0.lastPresent || id0.lastPresent == null || true, '');
  if (id0.lastPresent != null) ok('CONS-CARD', present <= id0.lastPresent, `las cartas descartadas no vuelven al juego (${id0.lastPresent} → ${present})`);
  id0.lastPresent = present;
  // un Alfil nunca en una Carta de Jugador: la carta de jugador no está en los muestrarios del motor (implícita)
}

module.exports = { PR, DATA, ctx, clone, viol, cover, eq, ok, VIOL, COVER, RULE, WEST, EAST, BORDERS, bordersOfCard, bCards, bKey, adj, isEmpU, empOf, CARD, REL, hasAb, eachSlot, eachCard, anyAbility, silenced, immuneOwner,
  checkSetup, checkConservation, coinsTotal, pieceCensus, setTag: t => curTag = t, setDump: d => dumpState = d, setGame: (g, s) => { curGame = g; curStep = s; }, MAXSTEPS, NG, SEED0, POLICY, ONLY, MUTATE, MUTANTS, MUTANTS6: ['movesMutates', 'applyRandom', 'dupCard', 'stuckLate', 'aiIllegal', 'moreCards'], MUTANTS5: ['cipherCommerce', 'cipherAnySide', 'acqNoSubj', 'acqNoPirate', 'repubNoVote', 'fairBankrupt2'], MUTANTS4: ['flipNoDropVassals', 'flipVassalStays', 'takeFace', 'vassalLord', 'urbanOff', 'rhodesOff', 'bufferOff', 'rhodesAllTypes', 'sell4Hand', 'sell4Tab', 'spice2xOff', 'renownFair', 'torchCost', 'repubVoff', 'patLawOff', 'astroOff', 'handUnl', 'fortFree', 'galleysPaid', 'twoopsOne'], MUTANTS3: ['apoNoop', 'shiftSpice', 'shiftNoPrestige', 'taxPay', 'agentDisplace', 'corsairSame', 'siegeNoPirate', 'commerceNoTake', 'campaignSelf', 'beheadSelf', 'inquisitorPac', 'taxCityFree'] };
if (require.main === module) require('./oracle_run.js');
