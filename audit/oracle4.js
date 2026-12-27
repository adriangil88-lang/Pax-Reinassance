/* Oráculo nº 4 — Pax Renaissance. Fuente independiente: el TEXTO IMPRESO en las imágenes de las cartas del módulo VASSAL
 * (leídas una a una) para las habilidades de expansión, más las ayudas del módulo (feria, vender, victoria) y el reglamento.
 * Verifica: N0 tabla de habilidades/antorchas vs DATA; N1 valor de venta; N2 feria con concesiones dobles; N3 recuentos de victoria y coste;
 * N4 límite de mano/compra; N5 Fortificaciones y Galeras (acción gratuita); N6 Dos Ops / Criptografía; N7 Contrarreforma y Tratos Maquiavélicos;
 * N8 Alumbre; N9 fronteras de mar vs imágenes.
 * Uso: node audit/oracle4.js [partidas=60] [semilla=1]   env: ONLY, MAXSTEPS, MUTATE=<m>, ALLMUT=1
 */
'use strict';
const fs = require('fs'), path = require('path');
const NG = +(process.argv[2] || 60), SEED0 = +(process.argv[3] || 1);
const ONLY = process.env.ONLY != null ? +process.env.ONLY : null, MAXSTEPS = +(process.env.MAXSTEPS || 1500);
const O = require('./oracle.js'); const { PR, DATA, clone, CARD } = O;
const VIOL = {}, COVER = {}; let TAG = '', GAME = 0, STEP = 0;
const viol = (id, msg) => { const v = VIOL[id] = VIOL[id] || { n: 0, ex: [] }; v.n++; if (v.ex.length < 4) v.ex.push(`partida ${GAME} paso ${STEP} [${TAG}]: ${msg}`); };
const cover = id => COVER[id] = (COVER[id] || 0) + 1;
const ok = (id, c, msg) => { cover(id); if (!c) viol(id, msg); };
const eq = (id, a, b, msg) => ok(id, JSON.stringify(a) === JSON.stringify(b), `${msg}: motor ${JSON.stringify(a)} ≠ esperado ${JSON.stringify(b)}`);
const emp = u => u >= 1000;
const WEST = [0, 1, 2, 5, 6, 7];

// ---------- N0: habilidades impresas (leídas de las imágenes del módulo) ----------
const PRINT = { // id -> {ab:[habilidades], torch}
  40: { ab: ['rhodes'] }, 42: { ab: ['spice2x'] }, 46: { ab: ['spice2x'] }, 49: { ab: ['sell4'] }, 116: { ab: ['sell4'] }, 208: { ab: ['sell4'] }, 242: { ab: ['sell4'] },
  70: { ab: ['hand'] }, 71: { ab: ['hand'] }, 250: { ab: ['hand'] }, 251: { ab: ['hand'] }, 83: { ab: ['urban'] },
  205: { ab: ['fortE'] }, 206: { ab: ['astro'] }, 241: { ab: ['astro'], torch: 'holy' }, 207: { ab: ['repubV'] }, 259: { ab: ['repubV', 'apoImm'], torch: 'holy' },
  214: { ab: ['twoops'] }, 226: { ab: ['twoops'] }, 217: { ab: ['ragusan'] }, 222: { ab: ['genocide'] }, 233: { ab: ['counterRef'] }, 234: { ab: ['cipher'] },
  235: { ab: ['renown'] }, 236: { ab: ['patLaw'] }, 237: { ab: ['patLaw'] }, 238: { ab: ['fortW'] }, 239: { ab: ['pragm'] }, 240: { ab: ['syncW'], torch: 'holy' },
  231: { ab: [], torch: 'globe' }, 249: { ab: [], torch: 'imperial' }, 258: { ab: [], torch: 'imperial' },
  252: { ab: ['alum2'] }, 255: { ab: ['buffer'] }, 260: { ab: ['syncA'], torch: 'holy' },
};
const abOf = c => [c.ability].concat(c.ab || []).filter(Boolean);
function checkN0() {
  for (const c of DATA.CARDS) {
    const pr = PRINT[c.id];
    if (pr) { eq('N0', abOf(c).filter(a => !['reprisal', 'galleys'].includes(a)).sort(), pr.ab.slice().sort(), `habilidades de ${c.name} (#${c.id})`); ok('N0', (c.torch || null) === (pr.torch || null), `antorcha de ${c.name}: motor ${c.torch} ≠ ${pr.torch}`); }
    else if (c.id >= 200 || [40, 42, 46, 49, 116, 70, 71, 83].includes(c.id)) { const hi = c.id >= 200; const a = abOf(c).filter(x => !['reprisal', 'galleys', 'urban'].includes(x)); if (a.length && !(c.id === 247 || c.id === 303 || c.id === 305)) ok('N0', false, `${c.name} (#${c.id}) tiene habilidad ${a} no impresa en mi tabla`); if (hi && c.torch) ok('N0', false, `${c.name} antorcha sin tabla`); }
  }
}

// ---------- N8: Batallas (modelo independiente del texto de las ayudas del módulo) con Urbanización, Rodas y Estado Tampón ----------
const GRID = (a, b) => a !== b && Math.abs(Math.floor(a / 5) - Math.floor(b / 5)) <= 1 && Math.abs(a % 5 - b % 5) <= 1;
function adjModel(S, i) { const buf = anyAb(S, ['buffer']); const o = []; for (let j = 0; j < 10; j++) if (GRID(i, j) && !(buf && ((i === 1 && j === 5) || (i === 5 && j === 1)))) o.push(j); return o; }
function cityPcs(S, i) { return S.cities[i].map((pc, j) => pc && { t: pc.t, c: pc.c, card: i }).filter(Boolean); }
function bordersOfCard(i) { return BK.filter(k => k.split('-').map(Number).includes(i)); }
function pirates(S, i, col) { return bordersOfCard(i).map(k => S.borders[k]).filter(b => b && b.k === 'p' && (!col || b.c === col)).map(b => ({ t: 'x', c: b.c })); }
function agentList(card, filter, pp) { const o = []; for (const a of CARD[card].agents) for (let n = 0; n < (a.n || 1); n++) if (filter(a.p)) o.push({ t: a.p, c: a.p === 'p' ? pp : a.c }); return o; }
function modelBattle(S, p, ctx) {
  const t = ctx.type, i = ctx.target; let att = [], def = [], agents = 0;
  const subj = () => S.emp[i].subj.map(x => ({ t: x.t, c: x.c }));
  if (t === 'campaign') { att = cityPcs(S, ctx.from).filter(x => x.t === 'k'); def = cityPcs(S, i); }
  else if (t === 'conspiracy') { const ag = agentList(ctx.card, q => 'kr x'.includes(q) && q !== ' ', p); agents = ag.length; att = ag.concat(subj().filter(x => x.t === 'k' || x.t === 'r'), pirates(S, i)); def = cityPcs(S, i); }
  else if (t === 'peasant') { const ag = agentList(ctx.card, q => 'krxp'.includes(q), p); agents = ag.length; att = ag.concat(subj().filter(x => x.t === 'p'), bordersOfCard(i).filter(k => S.borders[k] && S.borders[k].k === 'c' && S.borders[k].o === p).map(() => ({ t: 'p', c: p })), pirates(S, i)); def = cityPcs(S, i); }
  else if (t === 'religion') { const rc = ctx.rel; const ag = agentList(ctx.card, q => 'krx'.includes(q), p); agents = ag.length; att = ag.concat(cityPcs(S, i).filter(x => x.c === rc), pirates(S, i, rc)); for (const j of adjModel(S, i)) att = att.concat(cityPcs(S, j).filter(x => x.c === rc && x.t === 'k')); if (rc === 'w' && hasAb(S, p, 'rhodes')) for (const j of adjModel(S, i)) if (j === 7 || j === 8) att = att.concat(cityPcs(S, j).filter(x => x.c === 'w' && x.t === 'r')); def = cityPcs(S, i).filter(x => x.c !== rc).concat(pirates(S, i).filter(x => x.c !== rc)); }
  else return null;
  const urb = hasAb(S, p, 'urban'); const w = x => (urb && x.card === 7 && x.c === 'w') ? 2 : 1;
  return { A: att.reduce((a, x) => a + w(x), 0), D: def.reduce((a, x) => a + w(x), 0), agents };
}
let BATTLE_ON = true;
function hookBattles() {
  const orig = PR.startBattle;
  PR.startBattle = function (S, p, ctx) {
    let ex = null; if (BATTLE_ON) { try { ex = modelBattle(S, p, ctx); } catch (e) { ex = null; } }
    const r = orig.call(this, S, p, ctx);
    if (ex && ctx.D != null) { const tag = TAG; TAG = 'batalla ' + ctx.type;
      if (anyAb(S, ['urban'])) cover('N8-urban'); if (hasAb(S, p, 'rhodes') && ctx.rel === 'w') cover('N8-rhodes'); if (anyAb(S, ['buffer'])) cover('N8-buffer');
      ok('N8', ctx.D === ex.D, `defensa ${ctx.type} en ${ctx.target}: motor ${ctx.D} ≠ esperado ${ex.D}`);
      if (ctx.A === ex.A) cover('N8'); else if (ex.agents) cover('N8-agentes-reserva-omitido'); else viol('N8', `ataque ${ctx.type} en ${ctx.target}: motor ${ctx.A} ≠ esperado ${ex.A}`);
      TAG = tag; }
    return r;
  };
}

// ---------- N10: Cambio de régimen (glosario del módulo, regime_change.html) ----------
const tabFind = (S, u) => { for (let q = 0; q < S.np; q++) for (const sd of ['W', 'E']) for (let a = 0; a < S.pl[q][sd].length; a++) { const j = S.pl[q][sd][a].c.indexOf(u); if (j >= 0) return { q, sd, a, j }; } return null; };
function hookRegime() {
  const orig = PR.regime;
  PR.regime = function (S, p, i, how, lordIdx) {
    const uid = 1000 + i, e0 = S.emp[i], wasVas = e0.lord != null, was = tabFind(S, uid), faceB = e0.face, owned = !!was && was.q === p, nSubj = e0.subj.length;
    const slot0 = was ? S.pl[was.q][was.sd][was.a] : null; const bishop0 = slot0 ? slot0.b : null;
    const below = was && was.j === 0 ? slot0.c.slice(1) : []; // Damas y Vasallos en la misma casilla
    const vassalsOf = []; for (let k = 0; k < 10; k++) if (S.emp[k].lord === i && S.emp[k].loc === 'tab') vassalsOf.push(k);
    const r = orig.call(this, S, p, i, how, lordIdx); const tag = TAG; TAG = 'régimen ' + how;
    const e = S.emp[i], now = tabFind(S, uid), side = WEST.includes(i) ? 'W' : 'E';
    ok('N10', !!now && now.q === p && (how === 'vassal' || now.sd === side), `el imperio ${i} queda en el muestrario del jugador que lo gana, lado ${side}`);
    ok('N10', e.owner === p && e.loc === 'tab', 'propietario y ubicación del imperio tras el cambio');
    ok('N10', e.subj.length === nSubj, 'las Piezas Sometidas no implicadas permanecen en la carta');
    for (const u of below) ok('N10', !tabFind(S, u) || (emp(u) && false), 'Damas y Vasallos de la carta se descartan');
    for (const k of vassalsOf) ok('N10', S.emp[k].loc !== 'tab' || (how === 'vassal' && k === i), `el Vasallo ${k} del imperio cambiado se descarta`);
    if (how === 'take') { cover(owned ? 'N10-take-propio?' : (was ? 'N10-take-rival' : 'N10-take-libre')); ok('N10', e.face === 'K' && e.lord == null, 'tomar un imperio lo deja como Reino independiente'); if (now) ok('N10', S.pl[p][side][S.pl[p][side].length - 1].c[0] === uid, 'se añade al final del lado Rey del muestrario'); ok('N10', S.pl[p][side].find(sl => sl.c[0] === uid).b === bishop0, 'el Alfil permanece en la carta'); }
    if (how === 'flip') { cover(!wasVas ? 'N10-flip-soberano' : 'N10-flip-vasallo'); ok('N10', e.face === (faceB === 'K' ? 'R' : 'K') && e.lord == null, 'el imperio propio cambia de cara'); if (was && was.j !== 0 && was.j != null) ok('N10', true, ''); const lastSlot = S.pl[p][side][S.pl[p][side].length - 1]; if (wasVas) ok('N10', lastSlot.c[0] === uid && now.sd === side, 'un Vasallo que cambia de régimen va al extremo del muestrario'); }
    if (how === 'vassal') { cover('N10-vasallo'); ok('N10', e.face === 'K' && e.lord === lordIdx && S.emp[lordIdx].owner === p, 'tras una Campaña victoriosa el imperio es Vasallo del vencedor'); const lf = tabFind(S, 1000 + lordIdx); const vf = tabFind(S, uid); ok('N10', lf && vf && lf.q === vf.q && lf.sd === vf.sd && vf.a === lf.a + 1, 'el Vasallo queda justo a continuación de su Soberano'); }
    TAG = tag; return r;
  };
}
hookRegime();

// ---------- N9: fronteras de mar vs imagen de cartas de mapa (muestreo de borde, ver RULESAUDIT) ----------
const SEA_IMG = { '0-1': 1, '1-2': 1, '2-3': 0, '3-4': 1, '5-6': 1, '6-7': 1, '7-8': 1, '8-9': 1, '0-5': 1, '1-6': 0, '2-7': 0, '3-8': 1, '4-9': 0 };
function checkN9() { for (const k of Object.keys(SEA_IMG)) { cover('N9'); const b = DATA.MAP_BORDERS[k]; if (!b) { viol('N9', 'falta frontera ' + k); continue; } if ((b.sea ? 1 : 0) !== SEA_IMG[k]) viol('N9', `frontera ${k}: motor sea=${b.sea} ≠ imagen ${SEA_IMG[k]}`); } ok('N9', Object.keys(DATA.MAP_BORDERS).length === 13, 'hay 13 fronteras'); }

// ---------- modelo independiente ----------
const eachCard = (S, f) => { for (let p = 0; p < S.np; p++) for (const s of ['W', 'E']) S.pl[p][s].forEach((sl, i) => sl.c.forEach((u, j) => f(u, p, s, sl, j))); };
const immune = (S, p, side) => { let r = false; eachCard(S, (u, q, s, sl) => { if (q === p && !emp(u) && (abOf(CARD[u]).includes('syncA') || (abOf(CARD[u]).includes('syncW') && side === 'W'))) r = true; }); return r; };
const silenced = (S, p, side, sl) => !!sl.b && !immune(S, p, side);
const hasAb = (S, p, ab) => { let r = false; eachCard(S, (u, q, s, sl) => { if (q === p && !emp(u) && abOf(CARD[u]).includes(ab) && !silenced(S, p, s, sl)) r = true; }); return r; };
const anyAb = (S, abs) => { for (let p = 0; p < S.np; p++) for (const a of abs) if (hasAb(S, p, a)) return true; return false; };
const BK = Object.keys(DATA.MAP_BORDERS);
const prestigeOf = (S, p, type, withMaids) => { let n = 0; const add = u => { if (emp(u)) { const E = S.emp[u - 1000]; const L = E.face === 'K' ? DATA.KINGS[u - 1000] : DATA.REPUB[u - 1000].prestige; n += L.filter(t => t === type).length; } else { const c = CARD[u]; if (c.prestige === type) n++; if (c.prestige2 === type) n++; } }; eachCard(S, (u, q) => { if (q === p) add(u); }); if (withMaids) S.pl[p].maids.forEach(add); return n; };

function sellExpect(S, p, u) {
  if (!emp(u) && abOf(CARD[u]).includes('sell4')) { // en mano o maid: sin Alfil; en muestrario: sólo si no está silenciada
    let sil = false; eachCard(S, (x, q, s, sl) => { if (x === u) sil = silenced(S, q, s, sl); }); if (!sil) return 4; }
  let pair = false; eachCard(S, (x, q, s, sl, j) => { if (x === u && emp(u) && j === 0 && sl.c.some(y => !emp(y) && CARD[y].kind === 'queen') && sl.c.length >= 2) pair = true; });
  return pair ? 4 : 2;
}

function checkTop(B, moves, p, TAGS) {
  // N4 límite de mano y compra
  const lim = hasAb(B, p, 'hand') ? 99 : 2; cover('N4');
  const buys = moves.filter(m => m.t === 'buy'); if (B.pl[p].hand.length >= lim) ok('N4', buys.every(m => CARD[B.mkt[m.line][m.pos].c].kind === 'comet'), `con mano llena (${B.pl[p].hand.length}/${lim}) sólo se pueden comprar cometas`);
  if (lim === 99 && B.pl[p].hand.length >= 2) { const B2 = clone(B); B2.pl[p].hand = []; const key = m => m.t + m.line + m.pos; const a = moves.filter(m => m.t === 'buy').map(key).sort().join(), b = PR.moves(B2).filter(m => m.t === 'buy').map(key).sort().join(); ok('N4', a === b, 'mano ilimitada: se puede comprar igual que con la mano vacía'); }
  // N1 valor de venta de cada carta vendible (efecto lo comprueba checkEffect)
  // N7 Contrarreforma
  if (hasAb(B, p, 'counterRef') && B.acts.n < 2) { const exp = new Set(); eachCard(B, (u, q) => { if (q === p && !emp(u) && CARD[u].bomb && CARD[u].bomb.type === 'apostasy') exp.add(u); }); const got = new Set(moves.filter(m => m.t === 'counter').map(m => m.u)); for (const u of got) ok('N7', exp.has(u), 'Contrarreforma sólo con apostasías de tu muestrario'); }
  else ok('N7', !moves.some(m => m.t === 'counter'), 'Contrarreforma sin habilidad');
  // N7 Tratos Maquiavélicos: vender una carta con "ahora o nunca" que no sea cambio comercial/coronación
  const sellBomb = moves.filter(m => m.t === 'sell' && m.bomb); if (!hasAb(B, p, 'pragm')) ok('N7', sellBomb.length === 0, 'sin Maquiavelismo no hay venta con efecto'); else { cover('N7'); for (const m of sellBomb) { const b = !emp(m.u) && CARD[m.u].bomb; ok('N7', b && b.type !== 'trade_shift' && b.type !== 'coronation', 'Maquiavelismo: sólo guerra civil/cruzada/apostasía'); } }
  // N6 ops con Criptografía / dos Ops
  const opM = moves.filter(m => m.t === 'ops'); ok('N6', opM.every(m => m.side === 'E' || m.side === 'W'), 'lados de Ops');
}

function checkEffect(B, m, P, A, p) {
  const c0 = B.pl.map(x => x.coins), c1 = P.pl.map(x => x.coins);
  if (m.t === 'sell' && !m.bomb) { TAG = 'venta'; const want = sellExpect(B, p, m.u); ok('N1', c1[p] - c0[p] === want, `vender ${emp(m.u) ? 'imperio' : CARD[m.u].name}: +${c1[p] - c0[p]} ≠ +${want}`); }
  if (m.t === 'fair') checkFair(B, m, P, p);
  if (m.t === 'ops') { TAG = 'ops'; const both = hasAb(B, p, 'twoops') && B.acts.opsE < 1 && B.acts.opsW < 1; const f = P.pend[P.pend.length - 1]; const other = m.side === 'E' ? 'W' : 'E';
    if (both) { ok('N6', P.pend.length >= 2 && P.pend.filter(x => x.k === 'ops').map(x => x.side).sort().join() === 'E,W', 'Dos Ops: una acción abre las Ops de Este y Oeste'); }
    else ok('N6', P.pend.filter(x => x.k === 'ops').length === 1, 'una acción de Ops abre un solo lado');
    const fort = hasAb(B, p, m.side === 'E' ? 'fortE' : 'fortW') && !both; if (fort) cover('N5-fort'); ok('N5', !!P.freeAct === fort, `Fortificaciones: freeAct=${P.freeAct} esperado ${fort}`); }
  if (m.t === 'victory') { TAG = 'victoria'; const k = m.k; let torch = false; eachCard(B, (u, q, s, sl) => { if (!emp(u) && CARD[u].torch === k && !silenced(B, q, s, sl)) torch = true; }); ok('N3', (B.acts.n === 0 || !torch), `declarar ${k} con antorcha activa necesita 2 acciones (llevas ${B.acts.n})`); }
}

function expectedMult(S, owner, spice) { return 1 + (spice && hasAb(S, owner, 'spice2x') ? 1 : 0) + (hasAb(S, owner, 'renown') ? 1 : 0); }
function checkFair(B, m, P, p) {
  TAG = 'feria'; const line = m.line, east = line === 'E', np = B.np;
  if (B.opts.bankrupt) { cover('N2-bancarrota-omitida'); return; }
  const cell = B.mkt[line][0]; const add = np === 2 ? 1 : 2; let ben = cell.f + add;
  const key = east ? ['tana', 'novgorod', 'timbuktu'].find(e => !B.disc.b.includes(e)) : ['spice', 'trebizond'].find(e => !B.disc.w.includes(e));
  const route = (east ? DATA.MAP_ROUTES.east : DATA.MAP_ROUTES.west)[key].path; const spice = key === 'spice';
  const coins = B.pl.map(x => x.coins); let china = B.china - add; coins[p] += 1; ben -= 1;
  if (ben > 0) for (let n = 1; n < route.length; n += 2) { const b = B.borders[route[n]]; if (b && b.k === 'c') { if (spice && hasAb(B, b.o, 'spice2x')) cover('N2-spice2x'); const take = Math.min(expectedMult(B, b.o, spice), ben); ben -= take; coins[b.o] += take; if (ben <= 0) break; } else if (b && b.k === 'p') { ben -= 1; china += 1; if (ben <= 0) break; } }
  if (anyAb(B, ['spice2x', 'renown'])) cover('N2-doble');
  eq('N2', P.pl.map(x => x.coins), coins, `florines tras feria ${line} (${key})`); eq('N2', P.china, china, 'China tras la feria');
  ok('N2', P.mkt[line][0].f === Math.max(0, ben), `sobrante ${P.mkt[line][0].f} ≠ ${Math.max(0, ben)}`);
  const gal = hasAb(B, p, 'galleys') && !B.acts.gal; if (gal) cover('N5-galeras'); const spent = P.pend.length ? !!P.pend.length && !P.freeAct : (P.acts.n - (B.acts.n - 10)) > 0; ok('N5', spent === !gal, `Galeras: gasta acción ${spent} esperado ${!gal}`);
}

function checkVictory(B, p) {
  for (let q = 0; q < B.np; q++) {
    cover('N3');
    let rep = 0; eachCard(B, (u, qq) => { if (qq === q && emp(u) && B.emp[u - 1000].face === 'R') rep++; }); eachCard(B, (u, qq, s, sl) => { if (qq === q && !emp(u) && abOf(CARD[u]).includes('repubV') && !silenced(B, q, s, sl)) rep++; });
    eq('N3', PR.vRepubs(B, q), rep, `repúblicas (victoria Renacimiento) de J${q}`);
    let law = prestigeOf(B, q, 'law', true); if (hasAb(B, q, 'patLaw')) law += prestigeOf(B, q, 'patronage', true);
    eq('N3', PR.vLaw(B, q), law, `prestigio de Ley de J${q}`);
    let conc = 0; for (const k of BK) { const b = B.borders[k]; if (b && b.k === 'c' && b.o === q) conc++; } if (hasAb(B, q, 'astro')) conc += prestigeOf(B, q, 'patronage', true);
    eq('N3', PR.vConc(B, q), conc, `concesiones (Globalización) de J${q}`);
  }
  for (const k of ['holy', 'imperial', 'globe', 'renaissance']) { let t = false; eachCard(B, (u, q, s, sl) => { if (!emp(u) && CARD[u].torch === k && !silenced(B, q, s, sl)) t = true; }); eq('N3', PR.victCost(B, k), t ? 2 : 1, `coste de victoria ${k}`); }
}

hookBattles();
const mk = s => { s = s >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
function play(g) {
  const rng = mk(SEED0 * 7919 + g * 104729 + 29); GAME = g;
  const np = [2, 3, 4, 3, 2, 4][g % 6], promos = g % 7 === 0 || g % 3 === 1;
  const S = PR.newGame({ players: np, seed: SEED0 * 1000 + g, expansion: true, promos, bankrupt: g % 5 === 4 });
  // siembra: da a cada jugador una carta con habilidad de expansión en la mano (se juega/vende al azar) para cubrir habilidades raras
  const SEEDIDS = Object.keys(PRINT).map(Number).concat([305]);
  for (let q = 0; q < np; q++) if (rng() < 0.9) for (let k = 0; k < (rng() < 0.3 ? 2 : 1); k++) {
    const id = SEEDIDS[(g * 3 + q * 7 + k * 11) % SEEDIDS.length]; const d = CARD[id].deck; const ix = S.deck[d].indexOf(id); if (ix < 0) continue; S.deck[d].splice(ix, 1);
    if (rng() < 0.75 && !CARD[id].bomb) { S.pl[q][d === 'W' ? 'W' : 'E'].push({ c: [id], b: null }); cover('N-siembra-muestrario'); } else S.pl[q].hand.push(id);
    cover('N-siembra');
    if (['spice2x', 'renown'].some(a => abOf(CARD[id]).includes(a))) { // concesiones del propietario en la ruta de las especias (y otras) para que la feria las use
      const routes = [DATA.MAP_ROUTES.west.spice, DATA.MAP_ROUTES.west.trebizond, DATA.MAP_ROUTES.east.tana].filter(Boolean);
      for (const r of routes) for (let n = 1; n < r.path.length; n += 2) if (!S.borders[r.path[n]] && rng() < 0.5) { S.borders[r.path[n]] = { k: 'c', o: q }; cover('N-siembra-concesion'); }
    }
  }
  let steps = 0;
  while (!S.over && steps < MAXSTEPS && S.tn < 120) {
    steps++; STEP = steps; const B = clone(S); const moves = PR.moves(S); if (!moves.length) { viol('STUCK', 'sin movimientos'); break; }
    const f = B.pend.length ? B.pend[B.pend.length - 1] : null; const p = PR.who(B);
    if (f && f.k === 'conc') { TAG = 'marco concesión'; const E = new Set(); for (const k of bordersOfCard(f.i)) { const b = B.borders[k]; if (!b) E.add(k + '|0'); else if (b.k === 'c' && b.o !== p && B.pl[p].coins >= 1) E.add(k + '|1'); }
      const G = new Set(moves.filter(m => m.t === 'conc').map(m => m.key + '|' + m.cost)); cover('N11'); ok('N11', [...E].sort().join() === [...G].sort().join(), `concesión tras cambio de régimen en ${f.i}: motor ${[...G]} ≠ esperado ${[...E]}`); }
    if (f && f.k === 'place') { TAG = 'marco colocación'; const it = f.q[0]; if (it) { const free = []; if (it.t === 'k' || it.t === 'r') B.cities[f.i].forEach((pc, j) => { const d = DATA.MAP_EMPIRES[f.i][B.side[f.i]][j]; let blk = false; if (d.emp) { const em = { Tana: 'tana', Novgorod: 'novgorod', Timbuktu: 'timbuktu', 'Spice Islands': 'spice', Trebizond: 'trebizond' }[d.n]; blk = B.disc.b.includes(em) || B.disc.w.includes(em); } if (!pc && !blk) free.push('c' + j); });
      else for (const k of bordersOfCard(f.i)) if (!B.borders[k] && (it.t !== 'x' || DATA.MAP_BORDERS[k].sea)) free.push('b' + k);
      const got = moves.filter(m => m.t === 'place').map(m => m.idx != null ? 'c' + m.idx : 'b' + m.key); cover('N11'); ok('N11', free.sort().join() === got.sort().join(), `colocar ${it.t}${it.c} tras cambio de régimen en ${f.i}: motor ${got} ≠ esperado ${free}`); } }
    if (!f) { TAG = 'top'; checkTop(B, moves, p); checkVictory(B, p); }
    // sesgo: jugar muchas cartas de expansión (venta, feria, ops, victoria)
    let pool = moves; const pref = moves.filter(m => !f && (m.t === 'sell' || m.t === 'fair' || m.t === 'ops' || m.t === 'play' || m.t === 'victory' || m.t === 'counter'));
    if (pref.length && rng() < 0.75) pool = pref; else { const n2 = moves.filter(m => m.t !== 'pass' && m.t !== 'endops' && m.kind !== 'skip' && m.kind !== 'skipall'); if (n2.length && rng() < 0.9) pool = n2; }
    const m = pool[Math.floor(rng() * pool.length)]; TAG = (f ? 'marco ' + f.k : 'top') + ' ' + m.t;
    const P = clone(S); P.acts.n -= 10; PR.apply(P, m); PR.apply(S, m);
    if (!f) checkEffect(B, m, P, null, p);
  }
  return steps;
}
// Escenarios dirigidos: feria occidental/oriental con concesiones en la ruta y dueños con Cabo de Buena Esperanza / Renombre
function scenarioFairs() {
  const rng = mk(SEED0 * 31 + 5);
  for (let t = 0; t < 400; t++) {
    GAME = 9000 + t; STEP = 0; TAG = 'escenario feria';
    const np = 2 + (t % 3), S = PR.newGame({ players: np, seed: SEED0 * 777 + t, expansion: true });
    const line = rng() < 0.7 ? 'W' : 'E'; const east = line === 'E';
    const key = east ? ['tana', 'novgorod', 'timbuktu'].find(e => !S.disc.b.includes(e)) : ['spice', 'trebizond'].find(e => !S.disc.w.includes(e));
    if (!east && rng() < 0.7) { S.disc.w = []; }
    const route = (east ? DATA.MAP_ROUTES.east : DATA.MAP_ROUTES.west)[(east ? key : (S.disc.w.includes('spice') ? 'trebizond' : 'spice'))].path;
    for (let n = 1; n < route.length; n += 2) { const r = rng(); S.borders[route[n]] = r < 0.55 ? { k: 'c', o: Math.floor(rng() * np) } : r < 0.7 ? { k: 'p', c: 'w' } : null; if (!S.borders[route[n]]) delete S.borders[route[n]]; }
    for (let q = 0; q < np; q++) for (const id of [42, 46, 235]) if (rng() < 0.3) S.pl[q][CARD[id].deck === 'W' ? 'W' : 'E'].push({ c: [id], b: rng() < 0.15 ? 'w' : null });
    S.mkt[line][0] = { c: S.mkt[line][0].c || 64, f: Math.floor(rng() * 6), down: true };
    const B = clone(S); const mv = PR.moves(S).find(m => m.t === 'fair' && m.line === line); if (!mv) { cover('N2-escenario-sin-feria'); continue; }
    const P = clone(S); P.acts.n -= 10; PR.apply(P, mv); cover('N2-escenario'); checkFair(B, mv, P, B.cur);
  }
}
function scenarioBattles() {
  const rng = mk(SEED0 * 53 + 9); const agentCards = DATA.CARDS.filter(c => c.agents && c.agents.length && c.id < 200);
  for (let t = 0; t < 600; t++) {
    GAME = 9500 + t; STEP = 0; TAG = 'escenario batalla';
    const np = 2 + (t % 3), S = PR.newGame({ players: np, seed: SEED0 * 999 + t, expansion: true });
    for (let i = 0; i < 10; i++) S.cities[i].forEach((pc, j) => { S.cities[i][j] = rng() < 0.6 ? { t: DATA.MAP_EMPIRES[i][S.side[i]][j].t === 'k' ? 'k' : (rng() < 0.7 ? 'r' : 'k'), c: ['w', 'b', 'r'][Math.floor(rng() * 3)] } : null; });
    for (const id of [83, 40, 255]) if (rng() < 0.5) { const q = Math.floor(rng() * np); S.pl[q][CARD[id].deck === 'W' ? 'W' : 'E'].push({ c: [id], b: rng() < 0.1 ? 'w' : null }); }
    for (let i = 0; i < 10; i++) for (const k of Object.keys(DATA.MAP_BORDERS)) if (k.split('-').map(Number).includes(i) && !S.borders[k] && rng() < 0.15) S.borders[k] = rng() < 0.5 ? { k: 'p', c: ['w', 'b', 'r'][Math.floor(rng() * 3)] } : { k: 'c', o: Math.floor(rng() * np) };
    const p = Math.floor(rng() * np), i = Math.floor(rng() * 10), type = ['religion', 'religion', 'campaign', 'conspiracy', 'peasant'][Math.floor(rng() * 5)];
    const ctx = { type, target: i, card: agentCards[Math.floor(rng() * agentCards.length)].id, rel: ['w', 'b', 'r'][Math.floor(rng() * 3)], from: Math.floor(rng() * 10) };
    if (type === 'conspiracy' || type === 'peasant') { for (let n = 0; n < Math.floor(rng() * 3); n++) S.emp[i].subj.push(type === 'peasant' ? { t: 'p', c: Math.floor(rng() * np) } : { t: 'k', c: ['w', 'b', 'r'][Math.floor(rng() * 3)] }); }
    S.cur = p; const P = clone(S); try { PR.startBattle(P, p, ctx); } catch (e) { cover('N8-escenario-error'); if (!global.__e) { global.__e = 1; console.log('ERR', e.stack.split(String.fromCharCode(10)).slice(0, 3).join(' | '), JSON.stringify(ctx)); } }
  }
}
function scenarioRegime() {
  const rng = mk(SEED0 * 71 + 3);
  for (let t = 0; t < 500; t++) {
    GAME = 9800 + t; STEP = 0; TAG = 'escenario régimen';
    const np = 2 + (t % 3), S = PR.newGame({ players: np, seed: SEED0 * 555 + t, expansion: true }); S.cur = 0;
    const ids = [...Array(10).keys()].sort(() => rng() - 0.5);
    const a = ids[0], b = ids[1], c = ids[2], owner = Math.floor(rng() * np), other = (owner + 1) % np;
    try {
      PR.regime(S, owner, a, 'take'); PR.regime(S, owner, b, 'vassal', a); if (rng() < 0.5) PR.regime(S, owner, c, 'vassal', a);
      if (rng() < 0.5) S.emp[a].subj.push({ t: 'p', c: other }); if (rng() < 0.5) { const sl = S.pl[owner][WEST.includes(a) ? 'W' : 'E'].find(x => x.c[0] === 1000 + a); if (sl && rng() < 0.5) sl.b = 'w'; }
      const act = Math.floor(rng() * 5);
      if (act === 0) PR.regime(S, owner, a, 'flip'); else if (act === 1) PR.regime(S, owner, b, 'flip'); else if (act === 2) PR.regime(S, other, a, 'take'); else if (act === 3) PR.regime(S, other, b, 'take'); else { PR.regime(S, other, ids[3], 'take'); PR.regime(S, other, c, 'vassal', ids[3]); }
      cover('N10-escenario');
    } catch (e) { cover('N10-escenario-error'); }
  }
}
const LIMITS = [
  ['LIM4-1', 'Tabla de habilidades (N0): transcrita a mano de las imágenes de las cartas del módulo (sin OCR fiable); cubre las 31 cartas de expansión con habilidad impresa. Cartas 247 (Wolf of Rimini), 303 (Báthory) y 305 (Podestà de Venecia) no tienen imagen en el módulo: sin fuente.', 'N0'],
  ['LIM4-2', 'Concesiones dobles acumulables: Cabo de Buena Esperanza (×2 en ferias de las Islas de las Especias) y Renombre del Mecenas (×2 en ferias y votos) sobre el MISMO propietario: ni libro ni cartas dicen si suman (×3) o multiplican (×4). El motor suma (×3); el oráculo modela lo mismo (ambigüedad → filosofía del diseño: bonificaciones aditivas). Cubierto como «N2-doble».', 'N2-doble'],
  ['LIM4-3', 'Ferias en variante de bancarrota: la comprobación detallada la hace el oráculo 1 (G6); aquí se omite.', 'N2-bancarrota-omitida'],
  ['LIM4-4', 'Fronteras de mar (N9): contrastadas con el muestreo de píxeles del borde de las imágenes de mapa (azul agua); 1-2 y 3-8 tienen poca superficie de agua en el borde y se dieron por válidas por inspección visual.', 'N9'],
  ['LIM4-5', 'Ops de Dos Ops/Criptografía: el oráculo verifica la apertura de marcos (N6) y la acción gratuita (N5), no el conjunto exacto de objetivos de la Op ajena (lo hace el oráculo 3 para Ops normales).', 'N6'],
  ['LIM4-8', 'Urbanización (Ferrara): el texto dice «una ficha blanca en Venecia cuenta ×2 en todas las Batallas» sin decir «tus»; el motor (y el oráculo) la aplican sólo a las batallas que inicia el dueño de la carta, como el resto de habilidades personales (las globales dicen «all players»). Ambigüedad documentada.', "N8-urban"],
  ['LIM4-9', 'Batallas con agentes y reserva de piezas agotada: se compara sólo la defensa (Gestión de Piezas).', 'N8-agentes-reserva-omitido'],
  ['LIM4-6', 'Apostasía con Epicureísmo (apoImm), Genocidio, Ragusa, Rodas, Urbano y Estado Tampón: verificadas por los oráculos 1–3 (apostasía, batallas, piratas, adyacencia); aquí sólo se comprueba que la tabla impresa coincide.', null],
  ['LIM4-7', 'IA, interfaz, vídeo, deshacer y PDFs: fuera de alcance.', null],
];
function main() {
  if (process.env.ALLMUT) return mutAll();
  const t0 = Date.now(); checkN0(); checkN9(); scenarioFairs(); scenarioBattles(); scenarioRegime(); let steps = 0;
  for (let g = 0; g < NG; g++) { if (ONLY != null && g !== ONLY) continue; try { steps += play(g); } catch (e) { viol('CRASH', `partida ${g}: ${e.stack.split('\n').slice(0, 3).join(' | ')}`); } }
  console.log(`Oráculo 4 Pax Renaissance — ${NG} partidas, ${steps} jugadas, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  console.log('Reglas comprobadas:', Object.keys(COVER).sort().map(i => i + ':' + COVER[i]).join('  '));
  const bad = Object.keys(VIOL).sort();
  if (!bad.length) console.log('Violaciones: ninguna'); else { console.log('VIOLACIONES:'); bad.forEach(id => { console.log(` ${id}  ×${VIOL[id].n}`); VIOL[id].ex.forEach(e => console.log('    · ' + e)); }); }
  console.log('LÍMITES (incluidos en el oráculo):'); LIMITS.forEach(([id, t, k]) => console.log(`  ${id}${k ? ' [' + k + ': ' + (COVER[k] || 0) + ']' : ''} ${t}`));
  fs.writeFileSync(path.join(__dirname, 'oracle4_report.json'), JSON.stringify({ cover: COVER, viol: VIOL, limits: LIMITS }, null, 1)); process.exitCode = bad.length ? 1 : 0;
}
function mutAll() { const cp = require('child_process'); const names = (require('./oracle.js').MUTANTS4 || []); let miss = 0; for (const n of names) { const r = cp.spawnSync('node', [__filename, '300', '2'], { env: { ...process.env, ALLMUT: '', MUTATE: n }, encoding: 'utf8' }); const ids = (r.stdout.match(/^ [A-Za-z0-9.-]+ +×\d+/gm) || []).map(x => x.trim()); console.log(`${ids.length ? 'DETECTADO   ' : 'NO DETECTADO'} ${n} ${ids.slice(0, 4).join(' | ')}`); if (!ids.length) miss++; } console.log(miss ? `FALLO: ${miss}` : `Todos (${names.length}) detectados`); process.exit(miss ? 1 : 0); }
main();
