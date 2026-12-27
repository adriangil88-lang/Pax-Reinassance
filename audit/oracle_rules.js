/* Oráculo — módulo 2: acciones de primer nivel (E1–E6), mercado (D2), ferias (G), victoria (L). Todo recalculado desde el texto del reglamento. */
'use strict';
const O = require('./oracle.js');
const { PR, DATA, clone, viol, cover, eq, ok, CARD, REL, hasAb, eachCard, eachSlot, silenced, isEmpU, empOf, WEST, EAST } = O;

/* ---------- prestigio y recuentos de victoria (B4, L3–L6, I2) ---------- */
function cardPrestige(S, u) {
  if (isEmpU(u)) { const i = empOf(u); return S.emp[i].face === 'K' ? DATA.KINGS[i].slice() : DATA.REPUB[i].prestige.slice(); }
  const c = CARD[u]; return [c.prestige, c.prestige2].filter(Boolean);
}
function prestigeOf(S, p, type, withMaids) {
  let n = 0;
  eachCard(S, (u, pp) => { if (pp === p) n += cardPrestige(S, u).filter(t => t === type).length; }); // el Prestigio nunca se silencia (F1)
  if (withMaids) for (const u of S.pl[p].maids) n += cardPrestige(S, u).filter(t => t === type).length; // I2
  return n;
}
function abilityActive(S, p, ab) { let r = false; eachCard(S, (u, pp, side, i, j, sl) => { if (pp === p && hasAb(u, ab) && !silenced(S, p, side, sl)) r = true; }); return r; }
function nConc(S, p) { let n = 0; for (const k of Object.keys(S.borders)) { const b = S.borders[k]; if (b && b.k === 'c' && b.o === p) n++; } return n; }
function nKings(S, p) { let n = 0; eachCard(S, (u, pp) => { if (pp === p && isEmpU(u) && S.emp[empOf(u)].face === 'K') n++; }); return n; }
function nRepubs(S, p) { let n = 0; eachCard(S, (u, pp, side, i, j, sl) => { if (pp !== p) return; if (isEmpU(u) && S.emp[empOf(u)].face === 'R') n++; if (hasAb(u, 'repubV') && !silenced(S, p, side, sl)) n++; }); return n; }
function law(S, p) { return prestigeOf(S, p, 'law', true) + (abilityActive(S, p, 'patLaw') ? prestigeOf(S, p, 'patronage', true) : 0); }
function conc(S, p) { return nConc(S, p) + (abilityActive(S, p, 'astro') ? prestigeOf(S, p, 'patronage', true) : 0); }
// Teocracia vigente de una carta de mapa (B5): religión de la cara si es teocrática
function theoOf(S, i) {
  const fl = DATA.MAP_EMPIRES[i].flip; const side = S.side[i];
  if (i === 7 || i === 9) return side === 'A' ? 'w' : 'b';
  if (side === 'A') return null;
  return { r: 'r', i: 'b', c: 'w' }[fl];
}
// Religión suprema (L3): (1) más Alfiles de su color que las otras dos juntas y (2) más Piezas (Caballos, Torres, Piratas) de su color en sus Teocracias que las otras dos juntas
function supremacy(S) {
  const bish = { w: 0, b: 0, r: 0 }, army = { w: 0, b: 0, r: 0 };
  eachSlot(S, sl => { if (sl.b) bish[sl.b]++; });
  for (let i = 0; i < 10; i++) { const th = theoOf(S, i); if (th) for (const pc of S.cities[i]) if (pc && pc.c === th) army[th]++; }
  for (const k of O.BORDERS) { const b = S.borders[k]; if (!b || b.k !== 'p') continue; if (O.bCards(k).some(i => theoOf(S, i) === b.c)) army[b.c]++; } // una pieza cuenta una sola vez
  for (const r of ['w', 'b', 'r']) { const o = ['w', 'b', 'r'].filter(x => x !== r); if (bish[r] > bish[o[0]] + bish[o[1]] && army[r] > army[o[0]] + army[o[1]]) return r; }
  return null;
}
function canWin(S, p, k) {
  const others = [...Array(S.np).keys()].filter(q => q !== p); const mx = f => Math.max(...others.map(f));
  if (k === 'holy') { const r = supremacy(S); if (!r) return false; const t = REL[r]; return prestigeOf(S, p, t, true) > mx(q => prestigeOf(S, q, t, true)); }
  if (k === 'imperial') return nKings(S, p) - mx(q => nKings(S, q)) >= (S.np === 2 ? 3 : 2);
  if (k === 'globe') return conc(S, p) - mx(q => conc(S, q)) >= 2 && prestigeOf(S, p, 'discovery', true) > mx(q => prestigeOf(S, q, 'discovery', true));
  if (k === 'renaissance') return nRepubs(S, p) > mx(q => nRepubs(S, q)) && law(S, p) - mx(q => law(S, q)) >= 2;
  return false;
}
// M3: antorcha sin silenciar de ese tipo => declarar cuesta 2 acciones
function victCost(S, k) { let c = 1; eachCard(S, (u, p, side, i, j, sl) => { if (!isEmpU(u) && CARD[u].torch === k && !silenced(S, p, side, sl)) c = 2; }); return c; }

/* ---------- movimientos de primer nivel esperados ---------- */
const handLimit = (S, p) => abilityActive(S, p, 'hand') ? 99 : 2;
function expectedTop(S, sh) {
  const p = S.cur, a = S.acts, pl = S.pl[p], out = { buy: new Set(), fair: new Set(), victory: new Set(), sell: new Set(), pass: true };
  if (a.buy < 2) for (const line of ['E', 'W']) for (let pos = 1; pos < 6; pos++) {
    const c = S.mkt[line][pos]; if (c.c == null || c.down) continue;
    if (pl.coins < pos) continue;
    if (sh.fed.has(line + pos)) continue; // E1: una carta que recibió un florín este turno no se puede comprar
    if (CARD[c.c].kind !== 'comet' && pl.hand.length >= handLimit(S, p)) continue;
    out.buy.add(line + pos);
  }
  if (a.sell < 2) {
    pl.hand.forEach(u => out.sell.add(u));
    pl.maids.forEach(u => out.sell.add(u)); // FAQ-Dama2 (REGLAS.md): las Damas solteras también se pueden vender; las FAQ mandan sobre el libro (E3/I2)
    // E3: sólo Mano o Muestrario (la Dama soltera no forma parte del Muestrario, I2)
    for (const side of ['W', 'E']) for (const sl of pl[side]) out.sell.add(sl.c[0]);
  }
  for (const line of ['E', 'W']) if (a['fair' + line] < 1 && S.mkt[line][0].c != null && S.mkt[line][0].down) out.fair.add(line);
  if (a.vic < 1) for (const v of S.vict) if (v.on && canWin(S, p, v.k) && (victCost(S, v.k) === 1 || a.n === 0)) out.victory.add(v.k);
  return out;
}
function compareTopMoves(S, sh, moves) {
  const ex = expectedTop(S, sh);
  const got = { buy: new Set(), fair: new Set(), victory: new Set(), sell: new Set() };
  for (const m of moves) {
    if (m.t === 'buy') got.buy.add(m.line + m.pos); else if (m.t === 'fair') got.fair.add(m.line);
    else if (m.t === 'victory') got.victory.add(m.k); else if (m.t === 'sell' && !m.bomb) got.sell.add(m.u);
  }
  const sorted = s => [...s].sort();
  eq('E1-legal', sorted(got.buy), sorted(ex.buy), 'compras legales');
  eq('E5-legal', sorted(got.fair), sorted(ex.fair), 'ferias legales');
  eq('L2-legal', sorted(got.victory), sorted(ex.victory), 'acciones de victoria legales');
  if (!O.anyAbility(S, ['pragm'])) eq('E3-legal', sorted(got.sell), sorted(ex.sell), 'cartas vendibles (Mano, Muestrario y Damas solteras por FAQ)');
  ok('E-pass', moves.some(m => m.t === 'pass'), 'siempre se puede saltar una acción (A2)');
  // límites de acciones por turno (D1)
  const has = t => moves.some(m => m.t === t && !m.bomb);
  if (S.acts.sell >= 2) ok('D1', !moves.some(m => m.t === 'sell'), 'tercera venta ofrecida');
  if (S.acts.play >= 2) ok('D1', !has('play'), 'tercera carta jugada ofrecida');
  if (S.acts.buy >= 2) ok('D1', !has('buy'), 'tercera compra ofrecida');
  if (S.acts.fairE >= 1) ok('D1', !moves.some(m => m.t === 'fair' && m.line === 'E'), 'segunda feria oriental ofrecida');
  if (S.acts.fairW >= 1) ok('D1', !moves.some(m => m.t === 'fair' && m.line === 'W'), 'segunda feria occidental ofrecida');
  if (S.acts.opsE >= 1) ok('D1', !moves.some(m => m.t === 'ops' && m.side === 'E'), 'segundas Ops orientales ofrecidas');
  if (S.acts.opsW >= 1) ok('D1', !moves.some(m => m.t === 'ops' && m.side === 'W'), 'segundas Ops occidentales ofrecidas');
}

/* ---------- efectos esperados de las acciones ---------- */
// Compra (E1). Devuelve el mercado esperado y los florines.
function expectedBuy(B, m) {
  const p = B.cur, E = { coins: B.pl[p].coins, mkt: clone(B.mkt), fedAdd: [] };
  const cell = E.mkt[m.line][m.pos];
  for (let q = 0; q < m.pos; q++) {
    // florín sobre cada carta a la izquierda; si ese hueco está vacío se paga sobre la carta de la otra línea en esa columna (E1)
    const own = E.mkt[m.line][q], oth = E.mkt[m.line === 'E' ? 'W' : 'E'][q], othLine = m.line === 'E' ? 'W' : 'E';
    if (own.c != null) { own.f++; E.fedAdd.push(m.line + q); }
    else if (oth.c != null) { oth.f++; E.fedAdd.push(othLine + q); }
    else { E.china = (E.china || 0) + 1; E.noTarget = true; } // sin carta en ninguna línea: ambigüedad del libro
  }
  E.coins += -m.pos + cell.f; cell.f = 0; cell.c = null; cell.down = false;
  return E;
}
function checkBuy(B, m, A, sh) {
  const p = B.cur; const E = expectedBuy(B, m);
  if (E.noTarget) { cover('E1e-ambiguo'); return; }
  eq('E1', A.pl[p].coins, E.coins, 'florines del comprador (coste = columna, recibe los de la carta)');
  eq('E1', A.mkt.E.map(c => [c.c, c.f]), E.mkt.E.map(c => [c.c, c.f]), 'mercado oriental tras comprar');
  eq('E1', A.mkt.W.map(c => [c.c, c.f]), E.mkt.W.map(c => [c.c, c.f]), 'mercado occidental tras comprar');
  const c = B.mkt[m.line][m.pos].c;
  if (CARD[c].kind === 'comet') {
    ok('L1', !A.pl[p].hand.includes(c), 'el Cometa no va a la Mano');
    const inact = B.vict.filter(v => !v.on).length;
    if (inact === 1) eq('L1', A.vict.filter(v => v.on).length, B.vict.filter(v => v.on).length + 1, 'se activa la única carta de victoria inactiva');
    else if (inact === 0) eq('L1', A.vict.filter(v => v.on).length, 4, 'sin cartas inactivas el Cometa no activa nada');
  } else {
    eq('E1', A.pl[p].hand, B.pl[p].hand.concat([c]), 'la carta comprada va a la Mano');
  }
  E.fedAdd.forEach(k => sh.fed.add(k));
}
function checkSell(B, m, A) {
  const p = B.cur; if (m.bomb) return;
  let val = 2;
  if (!isEmpU(m.u)) { /* sell4: habilidad de la propia carta si no está silenciada */ }
  const f = (() => { let r = null; eachCard(B, (u, pp, side, i, j, sl) => { if (u === m.u) r = { pp, side, sl, j }; }); return r; })();
  if (f && hasAb(m.u, 'sell4') && !silenced(B, f.pp, f.side, f.sl)) val = 4;
  if (!f && hasAb(m.u, 'sell4')) val = 4; // Rescate (cartas 49/116/x008/x042): «Vende esta carta por 4»; en la Mano no hay Alfil que la silencie (4ª auditoría)
  if (f && f.j === 0 && f.sl.c.length === 2) val = 4; // pareja coronada: 4 florines (E3)
  const d = A.pl[p].coins - B.pl[p].coins;
  if (O.anyAbility(B, ['alum2'])) { cover('E3-alum2-segunda-venta'); ok('E3', d === val || (d >= val + 2 && d <= val + 4), `venta de ${m.u} (con Monopolio del Alumbre: venta + segunda gratuita opcional)`); }
  else eq('E3', d, val, `venta de ${m.u}`);
  const inHand = B.pl[p].hand.includes(m.u);
  if (inHand) { if (O.anyAbility(B, ['alum2'])) ok('E3', !A.pl[p].hand.includes(m.u), 'sale de la Mano'); else eq('E3', A.pl[p].hand, B.pl[p].hand.filter(x => x !== m.u), 'sale de la Mano'); }
  else ok('E3', !O.PR.findCard(A, m.u), 'la carta vendida del Muestrario se descarta');
}

/* ---------- ferias comerciales (G) ---------- */
function expectedFair(B, line) {
  const east = line === 'E', np = B.np, p = B.cur;
  const cell = B.mkt[line][0];
  const E = { coins: B.pl.map(x => x.coins), china: B.china, entered: [], left: 0 };
  const add = np === 2 ? 1 : 2; E.china -= add;
  let ben = cell.f + add;
  const emp = east ? ['tana', 'novgorod', 'timbuktu'].find(e => !B.disc.b.includes(e)) : ['spice', 'trebizond'].find(e => !B.disc.w.includes(e));
  E.emp = emp;
  const route = (east ? DATA.MAP_ROUTES.east : DATA.MAP_ROUTES.west)[emp].path;
  if (!B.opts.bankrupt) { E.coins[p] += 1; ben -= 1; } else { ben -= 1; E.china += 1; } // G2: el iniciador recibe 1 florín; G6: no lo recibe (el emporio se lo lleva igualmente y vuelve a China)
  if (ben > 0) {
    E.entered.push(route[0]);
    for (let n = 1; n < route.length; n += 2) {
      const b = B.borders[route[n]];
      if (b && b.k === 'c') { ben -= 1; E.coins[b.o] += 1; if (ben <= 0) break; }
      else if (b && b.k === 'p') { ben -= 1; E.china += 1; if (ben <= 0) break; }
      E.entered.push(route[n + 1]);
    }
  }
  E.left = Math.max(0, ben);
  return E;
}
function checkFair(B, m, A) {
  if (O.anyAbility(B, ['spice2x', 'renown'])) { cover('G-omitida-habilidad'); return; }
  const E = expectedFair(B, m.line);
  eq('G1', A.pl.map(x => x.coins), E.coins, 'florines de cada jugador tras la feria (iniciador, concesiones)');
  eq('G3', A.china, E.china, 'China tras la feria (beneficios, piratas)');
  const cell = A.mkt[m.line][0]; ok('G1', cell.c == null, 'la carta bocabajo se descarta');
  eq('G5', cell.f, E.left, 'beneficios sobrantes permanecen en el hueco');
  // Levas: una pieza por cada Carta de Mapa recorrida (si no está saturada) del color y forma de la ciudad elegida
  let okL = true;
  for (let i = 0; i < 10; i++) {
    const bef = B.cities[i], aft = A.cities[i];
    const added = []; aft.forEach((pc, j) => { if (pc && !bef[j]) added.push(j); else if (!pc && bef[j]) okL = false; });
    const defs = DATA.MAP_EMPIRES[i][B.side[i]];
    const blocked = j => { const d = defs[j]; if (!d.emp) return false; const em = { Tana: 'tana', Novgorod: 'novgorod', Timbuktu: 'timbuktu', 'Spice Islands': 'spice', Trebizond: 'trebizond' }[d.n]; return B.disc.b.includes(em) || B.disc.w.includes(em); };
    const free = bef.map((pc, j) => (!pc && !blocked(j)) ? j : -1).filter(j => j >= 0);
    const want = E.entered.includes(i) && free.length ? 1 : 0;
    const need = free.length ? defs[free[0]] : null;
    const demand = (t, c) => E.entered.filter(e => DATA.MAP_EMPIRES[e][B.side[e]].some((d, j) => !B.cities[e][j] && d.t === t && d.c === c)).length; const short = free.some(j => (B.res[defs[j].t][defs[j].c] || 0) < demand(defs[j].t, defs[j].c)); // Gestión de Piezas (glosario): sin reserva se retira otra pieza
    if (short) { cover('G4-gestion-de-piezas'); continue; }
    eq('G4', added.length, want, `Levas en ${DATA.MAP_EMPIRES[i].name} (antes=${JSON.stringify(bef)} libres=${free} entró=${E.entered.includes(i)})`);
    added.forEach(j => eq('G4', [aft[j].t, aft[j].c], [defs[j].t, defs[j].c], `la Leva coincide con color y forma de la Ciudad (${defs[j].n})`));
  }
  if (!Object.keys(B.res).some(t => Object.values(B.res[t]).some(v => v < E.entered.length))) ok('G4', okL, 'las Levas no quitan piezas existentes');
}

/* ---------- refrescar el mercado y fin de turno (D2) ---------- */
function oracleRefresh(P) {
  const M = clone(P.mkt), deck = clone(P.deck); let short = false;
  for (const line of ['E', 'W']) {
    const m = M[line];
    // D2: cada carta (con sus florines) se mueve al hueco vacío más a la izquierda. Los florines que quedaron en un hueco
    // (leftover de feria o E1 sin carta en ninguna línea) el libro no dice qué hacen: se quedan en la posición (documentado).
    const nm = m.map(c => ({ c: c.c, f: c.f, down: c.down }));
    if (nm.some((c, i) => c.c == null && c.f > 0)) cover('D2-florin-en-hueco-ambiguo');
    for (let h = 0; h < 6; h++) { if (nm[h].c != null) continue; let j = h + 1; while (j < 6 && nm[j].c == null) j++; if (j < 6) { nm[h].c = nm[j].c; nm[h].down = nm[j].down; nm[h].f += nm[j].f; nm[j] = { c: null, f: 0, down: false }; } }
    const other = line === 'E' ? 'W' : 'E';
    for (let h = 0; h < 6; h++) { if (nm[h].c != null) continue; let c = deck[line].pop(); if (c == null) c = deck[other].pop(); if (c == null) { short = true; continue; } nm[h].c = c; nm[h].down = false; }
    M[line] = nm;
    if (M[line][0].c != null) M[line][0].down = true; for (let h = 1; h < 6; h++) if (M[line][h].c != null) M[line][h].down = false;
  }
  return { mkt: M, deck, short };
}
function checkTurnEnd(P, S, B) {
  const R = oracleRefresh(P);
  const proj = m => m.map(c => [c.c, c.f, c.down]);
  // los florines sobrantes de un hueco sin carta que lo ocupe se conservan (ambigüedad no cubierta por el libro)
  eq('D2', proj(S.mkt.E), proj(R.mkt.E), 'mercado oriental tras refrescar');
  eq('D2', proj(S.mkt.W), proj(R.mkt.W), 'mercado occidental tras refrescar');
  eq('D2', S.deck, R.deck, 'mazos tras robar');
  if (R.short) {
    let best = null, tie = false;
    for (let p = 0; p < S.np; p++) { const pr = prestigeOf(P, p, 'patronage', true), co = P.pl[p].coins; if (!best || pr > best.pr || (pr === best.pr && co > best.co)) { best = { p, pr, co }; tie = false; } else if (pr === best.pr && co === best.co) tie = true; }
    ok('L2', !!S.over && S.over.type === 'patronage', 'los mazos se agotan en el refresco: Victoria de Patrocinio');
    if (!tie && S.over) eq('L2', S.over.winner, best.p, 'ganador por Prestigio de Patrocinio (desempate: más florines)');
    if (tie) cover('L2-empate-total-ambiguo');
  } else ok('L2', !(S.over && S.over.type === 'patronage'), 'no hay Victoria de Patrocinio si los mazos no se agotan');
  if (!S.over) {
    let nxt = (B.cur + 1) % S.np; while (S.pl[nxt].out) nxt = (nxt + 1) % S.np;
    eq('D1', S.cur, nxt, 'el turno pasa al siguiente jugador (sentido horario)');
    eq('D1', S.tn, B.tn + 1, 'contador de turnos');
    eq('D1', Object.values(S.acts).filter(x => typeof x === 'number').reduce((a, b) => a + b, 0), 0, 'acciones reiniciadas');
  }
}

module.exports = Object.assign(O, { prestigeOf, nConc, nKings, nRepubs, law, conc, supremacy, canWin, victCost, theoOf, expectedTop, compareTopMoves, checkBuy, checkSell, checkFair, checkTurnEnd, oracleRefresh, expectedFair, handLimit, abilityActive });
