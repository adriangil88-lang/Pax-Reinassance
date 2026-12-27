/* Oráculo — bucle de partidas IA/aleatorias y acoplamiento de comprobaciones */
'use strict';
const fs = require('fs'), path = require('path');
if (process.env.ALLMUT) { // prueba de mutación: rompe cada regla a propósito y exige que el oráculo la detecte
  const cp = require('child_process'); const OR = require('./oracle.js'); const names = Object.keys(OR.MUTANTS).filter(n => !(OR.MUTANTS3 || []).includes(n) && !(OR.MUTANTS4 || []).includes(n) && !(OR.MUTANTS5 || []).includes(n) && !(OR.MUTANTS6 || []).includes(n)); let miss = 0;
  for (const n of names) {
    const r = cp.spawnSync('node', [path.join(__dirname, 'oracle.js'), '200', '3'], { env: { ...process.env, ALLMUT: '', MUTATE: n }, encoding: 'utf8' });
    const ids = (r.stdout.match(/^ [A-Za-z0-9.-]+ +×\d+/gm) || []).map(x => x.trim().replace(/ +/g, ' '));
    console.log(`${ids.length ? 'DETECTADO   ' : 'NO DETECTADO'} ${n}  ${ids.slice(0, 4).join(' | ')}`); if (!ids.length) miss++;
  }
  console.log(miss ? `FALLO: ${miss} mutantes sin detectar` : `Todos los mutantes (${names.length}) detectados`); process.exit(miss ? 1 : 0);
}
const R = require('./oracle_rules.js');
let OPS = null; try { OPS = require('./oracle_ops.js'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
const { PR, DATA, clone, viol, cover, eq, ok, NG, SEED0, POLICY, ONLY, MAXSTEPS, VIOL, COVER } = R;

// RNG propio (no usa el del motor)
function mk(s) { s = s >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
let NET = null; try { NET = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'models', 'best.json'), 'utf8')); } catch (e) { }
function pickMove(S, moves, g, rng, step) {
  const pol = POLICY === 'mix' ? ['random', 'ai', 'mixed'][g % 3] : POLICY;
  if (pol === 'ai' || (pol === 'mixed' && rng() < 0.7)) {
    try { PR.AI.net = NET || PR.AI.net || PR.AI.newNet(1); return PR.AI.choose(S, 'easy', { net: PR.AI.net, rng }); } catch (e) { /* cae al azar */ }
  }
  // al azar, evitando pasar si hay otras jugadas (explora más estados)
  const np = moves.filter(m => m.t !== 'pass' && m.t !== 'endops' && m.t !== 'skip' && !(m.t === 'ag' && (m.kind === 'skip' || m.kind === 'skipall')));
  const pool = np.length && rng() < 0.93 ? np : moves;
  return pool[Math.floor(rng() * pool.length)];
}

function playGame(g) {
  const rng = mk(SEED0 * 7919 + g * 104729);
  const np = [2, 3, 4, 2, 3, 2, 4, 3][g % 8], expansion = g % 2 === 1, promos = g % 5 === 0, bankrupt = process.env.NOBANK ? false : g % 4 === 3;
  const opts = { players: np, seed: SEED0 * 1000 + g, expansion, promos, bankrupt };
  R.setGame(g, 0);
  const S = PR.newGame(opts);
  R.checkSetup(S, opts);
  const id0 = { coins: R.coinsTotal(S) };
  const sh = { fed: new Set(), turnKey: S.tn };
  let steps = 0, B0 = null, top = null, P = null;
  while (!S.over && steps < MAXSTEPS && S.tn < 120) {
    steps++; R.setGame(g, steps);
    const B = clone(S); const moves = PR.moves(S);
    if (!moves.length) { viol('STUCK', 'sin movimientos'); break; }
    const settled = B.pend.length === 0;
    if (settled) {
      R.setTag('nivel superior');
      R.compareTopMoves(S, sh, moves);
      for (let p = 0; p < S.np; p++) for (const k of ['holy', 'imperial', 'globe', 'renaissance']) eq('L-canwin', !!PR.canWin(S, p, k), R.canWin(S, p, k), `¿puede ${p} ganar ${k}?`);
      eq('L3', PR.supremacy(S) || null, R.supremacy(S), 'religión suprema');
      top = null; B0 = B; P = clone(B); P.acts.n -= 10;
    } else R.setTag('marco ' + B.pend[B.pend.length - 1].k);
    if (OPS) OPS.checkFrameMoves(S, B, moves, settled);
    const m = pickMove(S, moves, g, rng, steps);
    R.setDump({ B: B0 || B, Bs: B, m, top, g, steps });
    R.setTag((settled ? 'top ' : 'marco ') + m.t + (m.op ? ':' + m.op : '') + (m.kind ? ':' + m.kind : ''));
    if (settled) top = m;
    const pendBefore = B.pend.length;
    PR.apply(S, m);
    if (P && !P.over) PR.apply(P, m);
    if (OPS) OPS.checkStep(B, m, S, P, top, B0);
    R.checkConservation(S, B0 || B, id0);
    if (S.pend.length === 0 && top) {
      // acción completada: comparar contra el estado "antes del refresco" (P)
      const ended = S.cur !== B0.cur || S.tn !== B0.tn || (S.over && top.t !== 'victory');
      R.setTag('acción ' + top.t + (top.op ? ':' + top.op : ''));
      if (top.t === 'buy') R.checkBuy(B0, top, P, sh);
      else if (top.t === 'sell') R.checkSell(B0, top, P);
      else if (top.t === 'fair') R.checkFair(B0, top, P);
      else if (top.t === 'victory') {
        ok('L2', R.canWin(B0, B0.cur, top.k) && B0.vict.find(v => v.k === top.k).on, `victoria ${top.k} declarada sin cumplir condiciones`);
        eq('L2', S.over && [S.over.winner, S.over.type], [B0.cur, top.k], 'ganador de la victoria declarada');
      }
      if (OPS) OPS.checkAction(B0, top, S, P);
      if (!R.anyAbility(S, ['fortE', 'fortW', 'galleys']) && !R.anyAbility(B0, ['fortE', 'fortW', 'galleys']) && !(S.over && top.t === 'victory')) {
        if (ended) ok('D1', B0.acts.n === 1, `el turno acabó con ${B0.acts.n + 1} acciones`); else eq('D1', S.acts.n, B0.acts.n + 1, 'cada acción completada cuenta 1');
      }
      if (ended && !(S.over && top.t === 'victory')) R.checkTurnEnd(P, S, B0);
      if (S.cur !== B0.cur) { sh.fed = new Set(); }
      if (S.over && S.over.type === 'bankruptcy') { const alive = S.pl.filter(x => !x.out).length; eq('G6', alive, 1, 'bancarrota: queda un solo banco'); }
      top = null;
    }
    if (S.pend.length === 0) {
      // Tamaño de Mano (E1): nunca más de 2 cartas al terminar de resolverse
      for (let p = 0; p < S.np; p++) ok('E1', S.pl[p].hand.length <= R.handLimit(S, p), `jugador ${p} con ${S.pl[p].hand.length} cartas en la Mano`);
    }
  }
  return { steps, over: S.over && S.over.type, tn: S.tn, np, expansion, bankrupt };
}

if (OPS) { R.setTag('datos de cartas'); R.setGame(-1, 0); OPS.checkCardData(); }

// ---------- LÍMITES: lo que el oráculo NO puede verificar de forma independiente (se declara aquí, dentro del oráculo) ----------
const LIMITS = [
  ['LIM-1', 'Texto/iconos de las cartas de Muestrario (agentes, ops, prestigio, ubicación, habilidades): el oráculo comprueba su coherencia interna (DATA-*), pero no puede compararlos con las imágenes de las cartas (no hay OCR de iconos).', 'DATA-loc'],
  ['LIM-2', 'Habilidades spice2x y renown (feria G): el texto sale de las cartas, no del libro; la feria se comprueba por conservación de florines pero se omite el reparto exacto.', 'G-omitida-habilidad'],
  ['LIM-3', 'Habilidades urban, rhodes y buffer en Batallas: las cuentas A/D se omiten cuando intervienen (pesos/adyacencias de la carta).', 'BATALLA-habilidad-omitida'],
  ['LIM-4', 'Batallas con reserva de piezas casi agotada (Gestión de Piezas, glosario): el atacante puede quedarse sin pieza que colocar; se omite la cuenta exacta.', 'BATALLA-reserva-justa-omitida'],
  ['LIM-5', 'Levas con reserva agotada (Gestión de Piezas): se omite la comprobación de la Leva concreta.', 'G4-gestion-de-piezas'],
  ['LIM-6', 'Florines sobre un hueco del Mercado (leftover de feria o compra sin carta en ninguna línea): el libro no lo regula; D2 se modela como «se quedan en su posición».', 'D2-florin-en-hueco-ambiguo'],
  ['LIM-7', 'Compra con la misma columna vacía en las dos líneas (E1): ambigüedad del libro.', 'E1e-ambiguo'],
  ['LIM-8', 'Empate total de Patronazgo (mismo prestigio y mismos florines): el libro no da desempate.', 'L2-empate-total-ambiguo'],
  ['LIM-9', 'Impuestos (F4): su efecto va por marco de decisión (pago o sometimiento); sólo se verifica por conservación de florines y piezas.', 'F4-impuestos-marco'],
  ['LIM-10', 'Batallas no clasificables (revuelta por Represalias, habilidad de carta): sólo se verifican por conservación.', 'BATALLA-no-clasificada'],
  ['LIM-11', 'Segunda venta de Monopolio del Alumbre (alum2): se verifica el rango del importe, no cuál de las cartas se vendió.', 'E3-alum2-segunda-venta'],
  ['LIM-12', 'La IA y el autoaprendizaje no se verifican contra el libro (sólo que sus jugadas sean legales según PR.moves, que sí se compara con el oráculo).', null],
  ['LIM-13', 'Interfaz, vídeo, deshacer y PDFs: fuera del alcance del oráculo (probados aparte).', null],
];
const t0 = Date.now(); const games = [];
for (let g = 0; g < NG; g++) { if (ONLY != null && g !== ONLY) continue; try { games.push(playGame(g)); } catch (e) { viol('CRASH', `partida ${g}: ${e.stack.split('\n').slice(0, 4).join(' | ')}`); } }
const overs = {}; games.forEach(x => overs[x.over || 'sin fin'] = (overs[x.over || 'sin fin'] || 0) + 1);
console.log(`Oráculo Pax Renaissance — ${games.length} partidas, ${games.reduce((a, x) => a + x.steps, 0)} jugadas, ${((Date.now() - t0) / 1000).toFixed(1)} s · finales: ${JSON.stringify(overs)}`);
const ids = Object.keys(COVER).sort();
console.log('Reglas comprobadas (nº de comprobaciones):', ids.map(i => i + ':' + COVER[i]).join('  '));
const bad = Object.keys(VIOL).sort();
if (!bad.length) console.log('Violaciones: ninguna');
else { console.log('VIOLACIONES:'); for (const id of bad) { console.log(` ${id}  ×${VIOL[id].n}`); VIOL[id].ex.forEach(e => console.log('    · ' + e)); } }
console.log('LÍMITES (no verificados de forma independiente; incluidos en el oráculo):');
LIMITS.forEach(([id, txt, key]) => console.log(`  ${id}${key ? ' [' + key + ': ' + (COVER[key] || 0) + ' casos]' : ''} ${txt}`));
fs.writeFileSync(path.join(__dirname, 'oracle_report.json'), JSON.stringify({ games, limits: LIMITS, cover: COVER, viol: VIOL, mutate: R.MUTATE }, null, 1));
process.exitCode = bad.length ? 1 : 0;
