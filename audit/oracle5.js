/* Oráculo nº 5 — Pax Renaissance. Fuentes independientes nuevas:
 *  - las imágenes de las 20 cartas de Imperio del módulo (card015…024_e = Reino, _r = República) leídas una a una: prestigios y Ops de Reyes y Repúblicas;
 *  - el glosario/reglamento: Gestión de Piezas, Fronteras de Mar y rutas comerciales (G3), Ops políticas (iconos púrpura de las cartas), Criptografía.
 * Cierra los límites LIM3-4 (Dos Ops/Criptografía: conjuntos exactos), LIM3-5 (Ops de Imperios), LIM3-6/LIM4-4 (marcas de mar),
 * LIM-4/LIM-5/LIM4-9 (reserva agotada) y LIM4-3 (feria en bancarrota con habilidades).
 * Uso: node audit/oracle5.js [partidas=60] [semilla=1]   env: ONLY, MAXSTEPS, MUTATE, ALLMUT=1
 */
'use strict';
const fs = require('fs'), path = require('path');
const NG = +(process.argv[2] || 60), SEED0 = +(process.argv[3] || 1);
const MAXSTEPS = +(process.env.MAXSTEPS || 1500);
const O = require('./oracle.js'); const { PR, DATA, clone, CARD } = O;
const O3 = require('./oracle3.js');
const VIOL = {}, COVER = {}; let TAG = '', GAME = 0, STEP = 0;
const viol = (id, msg) => { const v = VIOL[id] = VIOL[id] || { n: 0, ex: [] }; v.n++; if (v.ex.length < 4) v.ex.push(`partida ${GAME} paso ${STEP} [${TAG}]: ${msg}`); };
const cover = id => COVER[id] = (COVER[id] || 0) + 1;
const ok = (id, c, msg) => { cover(id); if (!c) viol(id, msg); };
const J = x => JSON.stringify(x);
const eqSet = (id, got, exp, msg) => { cover(id); const g = new Set(got), e = new Set(exp); const extra = [...g].filter(x => !e.has(x)), lack = [...e].filter(x => !g.has(x)); if (extra.length || lack.length) viol(id, `${msg} — de más: ${J(extra.slice(0, 3))}; faltan: ${J(lack.slice(0, 3))}`); };
const mk = s => { s = s >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const emp = u => u >= 1000;
const WEST = [0, 1, 2, 5, 6, 7];

// ---------- Q0: cartas de Imperio (imágenes card015…024 _e/_r), índice del motor: 0 Ing,1 Fra,2 SIR,3 Hun,4 Biz,5 Por,6 Ara,7 Pap,8 Oto,9 Mam ----------
const KING_PRINT = [[], [], [], ['patronage'], [], ['discovery'], [], ['patronage', 'catholic'], ['islamic'], ['patronage']];
const REP_PRINT = [ // [prestigio, voto(lado)|null, comercio(lado)]
  [['law'], 'W', 'W'], [[], null, 'W'], [['law'], 'W', 'W'], [['law'], 'E', 'E'], [[], null, 'E'],
  [['discovery'], null, 'W'], [['law'], 'W', 'W'], [['law'], 'W', 'W'], [['islamic'], null, 'E'], [['islamic'], null, 'E']];
function checkQ0() {
  for (let i = 0; i < 10; i++) {
    cover('Q0'); const n = DATA.MAP_EMPIRES[i].name;
    if (J(DATA.KINGS[i]) !== J(KING_PRINT[i])) viol('Q0', `prestigio del Rey de ${n}: motor ${J(DATA.KINGS[i])} ≠ carta ${J(KING_PRINT[i])}`);
    const r = DATA.REPUB[i], p = REP_PRINT[i];
    if (J(r.prestige) !== J(p[0]) || r.vote !== p[1] || r.commerce !== p[2]) viol('Q0', `República de ${n}: motor ${J(r)} ≠ carta ${J(p)}`);
    // Los Reyes sólo tienen Campaña (icono de todas las cartas _e)
    const ops = PR.uidOps({ emp: DATA.MAP_EMPIRES.map(() => ({ face: 'K' })) }, 1000 + i); ok('Q0', ops.length === 1 && ops[0].op === 'campaign', `Ops del Rey de ${n}`);
    const E = { emp: DATA.MAP_EMPIRES.map(() => ({ face: 'R' })) }; const ro = PR.uidOps(E, 1000 + i).map(o => o.op + (o.side || '')).sort().join();
    const exp = [p[1] ? 'vote' + p[1] : null, 'commerce' + p[2]].filter(Boolean).sort().join(); ok('Q0', ro === exp, `Ops de la República de ${n}: motor ${ro} ≠ carta ${exp}`);
  }
}
// ---------- Q1: todas las Fronteras de la ruta comercial son de Mar (G3: sólo las Concesiones de Frontera de Mar cobran) ----------
function checkQ1() {
  for (const s of ['east', 'west']) for (const k in DATA.MAP_ROUTES[s]) { const r = DATA.MAP_ROUTES[s][k].path; for (let n = 1; n < r.length; n += 2) ok('Q1', DATA.MAP_BORDERS[r[n]] && DATA.MAP_BORDERS[r[n]].sea === 1 || DATA.MAP_BORDERS[r[n]].sea === true, `la frontera ${r[n]} de la ruta ${k} es de mar`); }
  // y las Fronteras que ninguna ruta cruza (2-3, 1-6, 2-7, 4-9) no son de Mar (imágenes de mapa: sin agua en el borde)
  const used = new Set(); for (const s of ['east', 'west']) for (const k in DATA.MAP_ROUTES[s]) { const r = DATA.MAP_ROUTES[s][k].path; for (let n = 1; n < r.length; n += 2) used.add(r[n]); }
  for (const k of Object.keys(DATA.MAP_BORDERS)) if (!used.has(k)) ok('Q1', !DATA.MAP_BORDERS[k].sea, `la frontera ${k}, sin ruta, no debe ser de mar`);
}
// ---------- Q2: Gestión de Piezas (glosario): sin Piezas en la reserva se retiran de las Fichas Sometidas; si no, de cualquier posición ----------
function scenarioPieceMgmt() {
  const rng = mk(SEED0 * 17 + 1);
  const cnt = (S, t, c) => { let sub = 0, city = 0, pir = 0; for (let i = 0; i < 10; i++) { sub += S.emp[i].subj.filter(x => x.t === t && x.c === c).length; city += S.cities[i].filter(x => x && x.t === t && x.c === c).length; } if (t === 'r') for (const k of Object.keys(DATA.MAP_BORDERS)) { const b = S.borders[k]; if (b && b.k === 'p' && b.c === c) pir++; } return { sub, city, pir }; };
  for (let n = 0; n < 600; n++) {
    GAME = 9100 + n; STEP = 0; TAG = 'gestión de piezas';
    const S = PR.newGame({ players: 3, seed: SEED0 * 31 + n, expansion: true });
    const t = rng() < 0.5 ? 'r' : 'k', c = ['w', 'b', 'r'][Math.floor(rng() * 3)];
    S.res[t][c] = 0;
    for (let i = 0; i < 10; i++) { if (rng() < 0.4) S.emp[i].subj.push({ t, c }); S.cities[i].forEach((pc, j) => { if (rng() < 0.3) S.cities[i][j] = { t, c }; }); }
    if (t === 'r') for (const k of Object.keys(DATA.MAP_BORDERS)) if (!S.borders[k] && rng() < 0.2) S.borders[k] = { k: 'p', c };
    if (rng() < 0.3) for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) S.emp[i].subj = S.emp[i].subj.filter(x => !(x.t === t && x.c === c));
    if (rng() < 0.45) for (let i = 0; i < 10; i++) S.cities[i].forEach((pc, j) => { if (pc && pc.t === t && pc.c === c) S.cities[i][j] = null; });
    const b = cnt(S, t, c), tot = b.sub + b.city + b.pir; const r = PR.acquire(S, t, c), a = cnt(S, t, c), tot2 = a.sub + a.city + a.pir;
    if (b.sub > 0) { cover('Q2-sometidas'); ok('Q2', r && a.sub === b.sub - 1 && a.city === b.city && a.pir === b.pir, `con Sometidas disponibles se retira de ellas (antes ${J(b)}, después ${J(a)})`); }
    else if (b.city + b.pir > 0) { cover('Q2-mapa'); ok('Q2', r && tot2 === tot - 1 && a.sub === 0, `sin Sometidas se retira del mapa (antes ${J(b)}, después ${J(a)})`); }
    else { cover('Q2-ninguna'); ok('Q2', !r && S.res[t][c] === 0, 'sin ninguna Pieza no se puede obtener'); }
    ok('Q2', S.res[t][c] === 0, 'la reserva sigue en 0');
  }
}
// ---------- partidas: marcos de Ops con Criptografía / Dos Ops ----------
const abOf = c => [c.ability].concat(c.ab || []).filter(Boolean);
function play(g) {
  const rng = mk(SEED0 * 6151 + g * 7919 + 71); GAME = g;
  const np = [2, 3, 4, 3, 2, 4][g % 6];
  const S = PR.newGame({ players: np, seed: SEED0 * 100 + g, expansion: true, promos: g % 3 === 1, bankrupt: g % 5 === 4 });
  // siembra: Criptografía (234) o Dos Ops (214/226) en el muestrario de algunos jugadores; cartas variadas en todos los muestrarios para tener Ops políticas ajenas
  const take = id => { const d = CARD[id].deck, ix = S.deck[d].indexOf(id); if (ix < 0) return false; S.deck[d].splice(ix, 1); return true; };
  for (let q = 0; q < np; q++) {
    const sp = [234, 214, 226][(g + q) % 3]; if (rng() < 0.7 && take(sp)) S.pl[q][CARD[sp].deck === 'W' ? 'W' : 'E'].push({ c: [sp], b: null });
    for (let k = 0; k < 3; k++) { const d = rng() < 0.7 ? 'W' : 'E'; const id = S.deck[d].find(x => !CARD[x].bomb && !abOf(CARD[x]).length && (CARD[x].ops || true)); if (id != null && take(id)) S.pl[q][d].push({ c: [id], b: rng() < 0.15 ? 'w' : null }); }
  }
  let steps = 0;
  while (!S.over && steps < MAXSTEPS && S.tn < 100) {
    steps++; STEP = steps; const B = clone(S); const moves = PR.moves(S); if (!moves.length) { viol('STUCK', 'sin movimientos'); break; }
    const f = B.pend.length ? B.pend[B.pend.length - 1] : null; const p = PR.who(B);
    if (f && f.k === 'ops') {
      const cipher = O3.hasAb(B, p, 'cipher') && f.side === 'W' && !f.cip, two = O3.hasAb(B, p, 'twoops');
      TAG = 'marco ops' + (cipher ? ' cipher' : '') + (two ? ' twoops' : '');
      const exp = O3.opKeys(B, p, f).filter(k => { const pt = k.split('|'); return O3.SIMPLE.has(O3.opsOf(B, +pt[1])[+pt[2]].op); });
      if (cipher) for (let q = 0; q < B.np; q++) if (q !== p) exp.push(...O3.opKeys(B, p, f, q, true).filter(k => { const pt = k.split('|'); return O3.SIMPLE.has(O3.opsOf(B, +pt[1])[+pt[2]].op); }));
      const got = moves.filter(m => m.t === 'op' && O3.SIMPLE.has(m.op)).map(O3.engOpKey).filter(Boolean);
      eqSet(cipher ? 'Q3-cipher' : two ? 'Q3-twoops' : 'Q3-ops', got, exp, `Ops legales de ${B.pl[p].name} (${f.side}${cipher ? ', con Criptografía' : ''})`);
      if (cipher) { const fm = moves.filter(m => m.foreign != null); ok('Q3-cipher', fm.every(m => m.side === 'W' && ['behead', 'tax', 'repress', 'vote'].includes(m.op) && m.foreign !== p), 'Criptografía: sólo Ops políticas occidentales de muestrarios ajenos'); cover(fm.length ? 'Q3-cipher-usable' : 'Q3-cipher-sin-objetivo'); }
    }
    let pool = moves; const pref = moves.filter(m => (m.t === 'op' && (m.foreign != null || rng() < 0.6)) || m.t === 'ops' || m.t === 'play');
    if (pref.length && rng() < 0.8) pool = pref; else { const n2 = moves.filter(m => m.t !== 'pass' && m.t !== 'endops' && m.kind !== 'skip' && m.kind !== 'skipall'); if (n2.length && rng() < 0.9) pool = n2; }
    PR.apply(S, pool[Math.floor(rng() * pool.length)]);
  }
  return steps;
}
// ---------- Q4: feria en bancarrota con concesiones dobles ----------
function scenarioFairBankrupt() {
  const rng = mk(SEED0 * 41 + 11);
  for (let t = 0; t < 400; t++) {
    GAME = 9300 + t; STEP = 0; TAG = 'feria bancarrota';
    const np = 2 + (t % 3), S = PR.newGame({ players: np, seed: SEED0 * 313 + t, expansion: true, bankrupt: true });
    const line = rng() < 0.6 ? 'W' : 'E', east = line === 'E';
    if (!east && rng() < 0.7) S.disc.w = [];
    const key = east ? ['tana', 'novgorod', 'timbuktu'].find(e => !S.disc.b.includes(e)) : ['spice', 'trebizond'].find(e => !S.disc.w.includes(e)); const route = (east ? DATA.MAP_ROUTES.east : DATA.MAP_ROUTES.west)[key].path;
    for (let n = 1; n < route.length; n += 2) { const r = rng(); if (r < 0.55) S.borders[route[n]] = { k: 'c', o: Math.floor(rng() * np) }; else if (r < 0.7) S.borders[route[n]] = { k: 'p', c: 'b' }; }
    for (let q = 0; q < np; q++) for (const id of [42, 46, 235]) if (rng() < 0.3) S.pl[q][CARD[id].deck === 'W' ? 'W' : 'E'].push({ c: [id], b: null });
    S.mkt[line][0] = { c: S.mkt[line][0].c || 64, f: Math.floor(rng() * 6), down: true };
    const B = clone(S); const mv = PR.moves(S).find(m => m.t === 'fair' && m.line === line); if (!mv) continue;
    const P = clone(S); P.acts.n -= 10; PR.apply(P, mv); cover('Q4');
    const add = np === 2 ? 1 : 2; let ben = B.mkt[line][0].f + add; const coins = B.pl.map(x => x.coins); let china = B.china - add; china += 1; ben -= 1; // G6: el iniciador no recibe florín
    const mult = (o, sp) => 1 + (sp && O3.hasAb(B, o, 'spice2x') ? 1 : 0) + (O3.hasAb(B, o, 'renown') ? 1 : 0);
    if (ben > 0) for (let n = 1; n < route.length; n += 2) { const b = B.borders[route[n]]; if (b && b.k === 'c') { const tk = Math.min(mult(b.o, key === 'spice'), ben); ben -= tk; coins[b.o] += tk; if (ben <= 0) break; } else if (b && b.k === 'p') { ben--; china++; if (ben <= 0) break; } }
    ok('Q4', J(P.pl.map(x => x.coins)) === J(coins) && P.china === china && P.mkt[line][0].f === Math.max(0, ben), `feria bancarrota ${key}: florines ${J(P.pl.map(x => x.coins))} vs ${J(coins)}, China ${P.china} vs ${china}, sobrante ${P.mkt[line][0].f} vs ${Math.max(0, ben)}`);
  }
}
const LIMITS = [
  ['LIM5-1', 'Prestigios y Ops de Reyes/Repúblicas: leídos de las imágenes de las 20 cartas de Imperio del módulo (Q0). Los prestigios de Rey de HRE, Bizancio, Francia, Inglaterra y Aragón se dan por «ninguno» al no verse icono; si la imagen lo ocultara no habría otra fuente.', 'Q0'],
  ['LIM5-2', 'Criptografía: el texto dice «una Op política occidental en un muestrario ajeno»; «política» = iconos púrpura (Decapitar, Impuestos, Someter, Votar), contrastado con las imágenes de las cartas y la ayuda («una Votación es una batalla política»). La frase del libro no define el término: ambigüedad resuelta por los iconos.', 'Q3-cipher'],
  ['LIM5-3', 'Gestión de Piezas: el glosario define Piezas sólo como Torres y Caballos (los Alfiles y cubos no se retiran de ningún sitio). El oráculo lo modela así; la elección de QUÉ posición del mapa se retira (cuando no hay Sometidas) es del jugador según el glosario («cualquier posición») y el motor toma la primera: se verifica el origen (Sometidas antes que mapa) y el recuento, no la elección.', 'Q2-mapa'],
  ['LIM5-4', 'Concesiones dobles: persiste la ambigüedad de LIM4-2 (suma vs. producto). Urbanización: persiste LIM4-8.', null],
  ['LIM5-5', 'Cartas 247, 303 y 305 (promos) sin imagen en el módulo: sin fuente independiente.', null],
  ['LIM5-7', 'Religión suprema (L3): la ayuda del módulo cuenta las Piezas «en juego» y el reglamento en español «en sus Teocracias»; el motor sigue el libro (el oráculo 1 lo verifica). Discrepancia módulo↔libro documentada.', null],
  ['LIM5-6', 'IA, interfaz, vídeo, deshacer y PDFs: fuera de alcance.', null],
];
function main() {
  if (process.env.ALLMUT) return mutAll();
  const t0 = Date.now(); checkQ0(); checkQ1(); scenarioPieceMgmt(); scenarioFairBankrupt(); let steps = 0;
  for (let g = 0; g < NG; g++) { try { steps += play(g); } catch (e) { viol('CRASH', `partida ${g}: ${e.stack.split('\n').slice(0, 3).join(' | ')}`); } }
  console.log(`Oráculo 5 Pax Renaissance — ${NG} partidas, ${steps} jugadas, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  console.log('Reglas comprobadas:', Object.keys(COVER).sort().map(i => i + ':' + COVER[i]).join('  '));
  const bad = Object.keys(VIOL).sort();
  if (!bad.length) console.log('Violaciones: ninguna'); else { console.log('VIOLACIONES:'); bad.forEach(id => { console.log(` ${id}  ×${VIOL[id].n}`); VIOL[id].ex.forEach(e => console.log('    · ' + e)); }); }
  console.log('LÍMITES (incluidos en el oráculo):'); LIMITS.forEach(([id, t, k]) => console.log(`  ${id}${k ? ' [' + k + ': ' + (COVER[k] || 0) + ']' : ''} ${t}`));
  fs.writeFileSync(path.join(__dirname, 'oracle5_report.json'), JSON.stringify({ cover: COVER, viol: VIOL, limits: LIMITS }, null, 1)); process.exitCode = bad.length ? 1 : 0;
}
function mutAll() { const cp = require('child_process'); const names = (require('./oracle.js').MUTANTS5 || []); let miss = 0; for (const n of names) { const r = cp.spawnSync('node', [__filename, '300', '2'], { env: { ...process.env, ALLMUT: '', MUTATE: n }, encoding: 'utf8' }); const ids = (r.stdout.match(/^ [A-Za-z0-9.-]+ +×\d+/gm) || []).map(x => x.trim()); console.log(`${ids.length ? 'DETECTADO   ' : 'NO DETECTADO'} ${n} ${ids.slice(0, 4).join(' | ')}`); if (!ids.length) miss++; } console.log(miss ? `FALLO: ${miss}` : `Todos (${names.length}) detectados`); process.exit(miss ? 1 : 0); }
main();
