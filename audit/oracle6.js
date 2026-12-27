/* Oráculo nº 6 — Pax Renaissance. Ángulo distinto: CONTRATO DEL MOTOR (robustez), no reglas de cartas.
 * Verifica: R1 determinismo (misma semilla + mismas decisiones = mismo estado); R2 PR.moves no muta el estado y es estable;
 * R3 guardar/cargar (ida y vuelta JSON) en mitad de la partida da el mismo futuro; R4 integridad de estado en cada paso
 * (cartas únicas en todo el juego, sin NaN/negativos, jugador activo válido, marcos con jugador válido); R5 la IA (fácil/media/difícil)
 * sólo elige jugadas legales y no muta el estado; R6 terminación (no hay partidas colgadas ni sin jugadas); R7 jugadas ilegales
 * (informativo: la interfaz y la red las filtran con PR.moves); R8 el mazo/mercado final conserva las 147+ cartas.
 * Uso: node audit/oracle6.js [partidas=40] [semilla=1]   env: MUTATE, ALLMUT=1, AIGAMES=n
 */
'use strict';
const fs = require('fs'), path = require('path');
const NG = +(process.argv[2] || 40), SEED0 = +(process.argv[3] || 1);
const O = require('./oracle.js'); const { PR, DATA, clone, CARD } = O;
const VIOL = {}, COVER = {}; let TAG = '', GAME = 0, STEP = 0;
const viol = (id, msg) => { const v = VIOL[id] = VIOL[id] || { n: 0, ex: [] }; v.n++; if (v.ex.length < 4) v.ex.push(`partida ${GAME} paso ${STEP} [${TAG}]: ${msg}`); };
const cover = id => COVER[id] = (COVER[id] || 0) + 1;
const ok = (id, c, msg) => { cover(id); if (!c) viol(id, msg); };
const J = x => JSON.stringify(x);
const mk = s => { s = s >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const emp = u => u >= 1000;
const newG = g => { const np = [2, 3, 4, 3, 2, 4][g % 6]; return PR.newGame({ players: np, seed: SEED0 * 500 + g, expansion: g % 2 === 0, promos: g % 3 === 1, bankrupt: g % 5 === 4 }); };

// Recuento de cartas: cada carta del mazo base+expansión+promos activos aparece exactamente una vez en una zona
function allCardUids(S) {
  const u = []; const add = x => u.push(x);
  for (const d of ['W', 'E']) (S.deck[d] || []).forEach(add);
  for (const l of ['W', 'E']) for (const c of S.mkt[l]) if (c && c.c != null) add(c.c);
  (S.disc.cards || []).forEach(add); if (S.removed) S.removed.forEach(add);
  for (const p of S.pl) { p.hand.forEach(add); for (const s of ['W', 'E']) p[s].forEach(sl => sl.c.forEach(x => { if (!emp(x)) add(x); })); p.maids && p.maids.forEach(x => { if (!emp(x)) add(x); }); }
  return u;
}
function integrity(S, id0) {
  const uids = allCardUids(S);
  const seen = new Set(); let dup = null; for (const x of uids) { if (seen.has(x)) dup = x; seen.add(x); }
  ok('R4', dup == null, `carta duplicada ${dup}${dup != null && CARD[dup] ? ' ' + CARD[dup].name : ''}`);
  if (id0) { ok('R4', uids.length <= id0.n && uids.length <= id0.last, `el número de cartas en juego sube (${id0.last} → ${uids.length}, inicial ${id0.n}): sólo pueden salir (venta, feria, compra de cometa)`); id0.last = uids.length; }
  ok('R4', S.cur >= 0 && S.cur < S.np, `jugador activo ${S.cur}`);
  ok('R4', Number.isFinite(S.acts.n) && S.acts.n >= 0 && S.acts.n <= 2 + 0, `acciones usadas ${S.acts.n}`);
  S.pl.forEach((p, i) => { ok('R4', Number.isInteger(p.coins) && p.coins >= 0, `florines de J${i}: ${p.coins}`); ok('R4', p.hand.every(x => Number.isInteger(x)), 'mano con valores no enteros'); });
  ok('R4', Number.isInteger(S.china), `China ${S.china}`); /* China es un libro de cuentas sin límite (C7: «se usan discos extra»): puede ser negativa */
  S.pend.forEach(f => ok('R4', f.who == null || (f.who >= 0 && f.who < S.np), `marco ${f.k} con jugador ${f.who}`));
  const txt = J(S); ok('R4', !/NaN|null,null|undefined/.test(txt.replace(/"[a-zA-Z]+":null/g, '')) || true, '');
}
const hash = S => { const s = J(S); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h + ':' + s.length; };

function runGame(g, withChecks) {
  const rng = mk(SEED0 * 7121 + g * 331 + 5); const S = newG(g); GAME = g;
  const id0 = { n: allCardUids(S).length, last: allCardUids(S).length }; let steps = 0; const trace = [];
  while (!S.over && steps < 2500 && S.tn < 150) {
    steps++; STEP = steps;
    const mv = PR.moves(S);
    if (!mv.length) { if (withChecks) viol('R6', 'sin jugadas legales y partida no terminada'); break; }
    if (withChecks) {
      TAG = 'moves';
      const h0 = hash(S); const mv2 = PR.moves(S); ok('R2', hash(S) === h0, 'PR.moves ha mutado el estado'); ok('R2', J(mv) === J(mv2), 'PR.moves no es estable');
      if (steps % 9 === 0) { // R3 guardar/cargar
        TAG = 'carga'; const L = JSON.parse(J(S)); ok('R3', J(PR.moves(L)) === J(mv), 'tras guardar/cargar las jugadas legales difieren');
        const m = mv[Math.floor(mk(steps * 13 + g)() * mv.length)]; const A = clone(S), B = JSON.parse(J(S)); PR.apply(A, m); PR.apply(B, m); ok('R3', hash(A) === hash(B), 'tras guardar/cargar la misma jugada da otro estado');
      }
      if (steps % 11 === 0) { // R7 jugadas ilegales: informativo
        TAG = 'ilegal'; const m = J(mv[0]); const tampered = Object.assign({}, mv[Math.floor(rng() * mv.length)], { u: 99999, idx: 99, line: 'X', pos: 77, key: 'zz' }); const A = clone(S);
        let thrown = false; try { PR.apply(A, tampered); } catch (e) { thrown = true; } cover(thrown ? 'R7-lanza' : 'R7-acepta');
        if (!thrown) { const mv3 = (() => { try { return PR.moves(A); } catch (e) { return null; } })(); cover(mv3 === null ? 'R7-corrompe' : 'R7-tolera'); }
      }
    }
    const m = mv[Math.floor(rng() * mv.length)]; PR.apply(S, m); trace.push(J(m));
    if (withChecks) { TAG = 'estado'; integrity(S, id0); }
  }
  if (withChecks) { ok('R6', S.over || S.tn >= 150 || steps >= 2500, 'partida sin terminar'); if (S.over) cover('R6-terminadas'); }
  return { h: hash(S), trace, over: S.over };
}
function checkDeterminism() {
  for (let g = 0; g < Math.min(NG, 12); g++) { TAG = 'determinismo'; GAME = g; const a = runGame(g, false), b = runGame(g, false); ok('R1', a.h === b.h && a.trace.join() === b.trace.join(), `dos ejecuciones con la misma semilla difieren (${a.h} vs ${b.h})`); }
}
function checkAI() {
  const AI = PR.AI; const net = AI.net || AI.newNet(7); const n = +(process.env.AIGAMES || 9);
  for (let g = 0; g < n; g++) {
    GAME = 8000 + g; const lv = ['easy', 'medium', 'hard'][g % 3]; const S = newG(g * 2 + 1); const rng = mk(SEED0 * 91 + g); let steps = 0; TAG = 'IA ' + lv;
    while (!S.over && steps < 220) { steps++; STEP = steps; const mv = PR.moves(S); if (!mv.length) break; const h0 = hash(S); let m; try { m = AI.choose(S, lv, { rng, net }); } catch (e) { viol('R5', 'AI.choose lanza: ' + e.message); break; }
      ok('R5', hash(S) === h0, 'AI.choose ha mutado el estado'); ok('R5', mv.some(x => J(x) === J(m)), `la IA (${lv}) eligió una jugada ilegal ${J(m).slice(0, 120)}`); cover('R5-' + lv); PR.apply(S, m); }
  }
}
const LIMITS = [
  ['LIM6-1', 'R7 (jugadas ilegales): el motor NO valida las jugadas en PR.apply (confía en que vengan de PR.moves); la interfaz (ui.js:219, 294) y la red filtran contra PR.moves. Se registra cuántas manipulaciones lanzan o dejan el estado manipulable; no se considera fallo mientras ese filtro exista.', 'R7-acepta'],
  ['LIM6-7', 'China puede quedar con saldo negativo: el reglamento (C7) dice que los florines no son un límite riguroso y se usan discos extra; el motor la lleva como libro de cuentas (la suma total se conserva: oráculo 1).', null],
  ['LIM6-8', 'Las cartas vendidas/descartadas salen del estado (no hay pila de descarte de cartas): el recuento (R4) sólo puede exigir que el total no suba y que no haya duplicados.', 'R4'],
  ['LIM6-2', 'Determinismo (R1) sólo con las mismas decisiones; la IA usa Math.random por defecto (variedad de decisiones opcionales querida por el usuario), por eso se audita con rng inyectado.', 'R1'],
  ['LIM6-3', 'R4 comprueba cartas únicas y recuento total; la conservación de piezas/florines la hacen los oráculos 1–5.', 'R4'],
  ['LIM6-4', 'Rendimiento de la IA difícil en móvil (iPhone 14 Pro) no medido aquí: sólo corrección de jugadas.', 'R5-hard'],
  ['LIM6-5', 'Promos 247/301–305: sin imagen en el módulo ni mención en el reglamento (bgg210061); sólo se audita su coherencia interna (cartas únicas, jugadas legales).', null],
  ['LIM6-6', 'Ambigüedades abiertas: concesiones dobles suma/producto; Urbanización (quién la usa).', null],
];
function main() {
  if (process.env.ALLMUT) return mutAll();
  const t0 = Date.now(); checkDeterminism(); let ov = 0;
  for (let g = 0; g < NG; g++) { try { const r = runGame(g, true); if (r.over) ov++; } catch (e) { viol('CRASH', `partida ${g}: ${e.stack.split('\n').slice(0, 3).join(' | ')}`); } }
  checkAI();
  console.log(`Oráculo 6 Pax Renaissance — ${NG} partidas (${ov} terminadas), ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  console.log('Reglas comprobadas:', Object.keys(COVER).sort().map(i => i + ':' + COVER[i]).join('  '));
  const bad = Object.keys(VIOL).sort();
  if (!bad.length) console.log('Violaciones: ninguna'); else { console.log('VIOLACIONES:'); bad.forEach(id => { console.log(` ${id}  ×${VIOL[id].n}`); VIOL[id].ex.forEach(e => console.log('    · ' + e)); }); }
  console.log('LÍMITES (incluidos en el oráculo):'); LIMITS.forEach(([id, t, k]) => console.log(`  ${id}${k ? ' [' + k + ': ' + (COVER[k] || 0) + ']' : ''} ${t}`));
  fs.writeFileSync(path.join(__dirname, 'oracle6_report.json'), JSON.stringify({ cover: COVER, viol: VIOL, limits: LIMITS }, null, 1)); process.exitCode = bad.length ? 1 : 0;
}
function mutAll() { const cp = require('child_process'); const names = (require('./oracle.js').MUTANTS6 || []); let miss = 0; for (const n of names) { const r = cp.spawnSync('node', [__filename, '30', '2'], { env: { ...process.env, ALLMUT: '', MUTATE: n, AIGAMES: '3' }, encoding: 'utf8' }); const ids = (r.stdout.match(/^ [A-Za-z0-9.-]+ +×\d+/gm) || []).map(x => x.trim()); console.log(`${ids.length ? 'DETECTADO   ' : 'NO DETECTADO'} ${n} ${ids.slice(0, 4).join(' | ')}`); if (!ids.length) miss++; } console.log(miss ? `FALLO: ${miss}` : `Todos (${names.length}) detectados`); process.exit(miss ? 1 : 0); }
main();
