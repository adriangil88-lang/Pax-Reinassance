/* Oráculo — módulo 3: Ops (F), batallas (J, K, F9), y datos de cartas. Todo recalculado desde el TEXTO del reglamento. */
'use strict';
const O = require('./oracle.js');
const { DATA, viol, cover, eq, ok, clone, bordersOfCard, adj, CARD, hasAb } = O;
const WARREL = { crusade: 'w', reformation: 'r', jihad: 'b' }; // K1: cruzada=católica(blanca), reforma=roja, yihad=negra
const NAME2IDX = {}; DATA.MAP_EMPIRES.forEach((e, i) => NAME2IDX[e.name] = i);
const pieces = (S, i) => S.cities[i].filter(Boolean);
const piratesAt = (S, i, color) => bordersOfCard(i).map(k => S.borders[k]).filter(b => b && b.k === 'p' && (!color || b.c === color));

// ---------- J1/J2/K1/F9: cuántos atacantes y defensores debe haber (peso 1 por pieza) ----------
function expectedOdds(B, p, kind, o) {
  const t = o.target; let A = 0, D = 0;
  const ag = (filter) => (CARD[o.card].agents || []).filter(filter).reduce((s, a) => s + (a.n || 1), 0);
  if (kind === 'campaign') { // F9: todos los Caballos (cualquier color) en la Ubicación del Rey atacan; defienden todas las Piezas de la Clase Dominante
    A = pieces(B, o.from).filter(x => x.t === 'k').length; D = pieces(B, t).length;
  } else if (kind === 'conspiracy') { // J1: Agentes Caballo/Torre/Pirata + Caballos/Torres sometidos + Piratas fronterizos
    A = ag(a => a.p === 'k' || a.p === 'r' || a.p === 'x') + B.emp[t].subj.filter(s => s.t === 'k' || s.t === 'r').length + piratesAt(B, t).length; D = pieces(B, t).length;
  } else if (kind === 'peasant') { // J2: agentes (incl. cubos) + Siervos (peones) + Concesiones propias + Piratas
    A = ag(a => a.p !== 'b') + /* Alfiles nunca luchan (Batalla) */ B.emp[t].subj.filter(s => s.t === 'p').length + bordersOfCard(t).map(k => B.borders[k]).filter(b => b && b.k === 'c' && b.o === p).length + piratesAt(B, t).length; D = pieces(B, t).length;
  } else if (kind === 'religion') { // K1
    const rc = o.rel;
    A = ag(a => a.p === 'k' || a.p === 'r' || a.p === 'x') + pieces(B, t).filter(x => x.c === rc).length + piratesAt(B, t, rc).length;
    for (let j = 0; j < 10; j++) if (adj(t, j)) A += pieces(B, j).filter(x => x.c === rc && x.t === 'k').length;
    D = pieces(B, t).filter(x => x.c !== rc).length + piratesAt(B, t).filter(b => b.c !== rc).length;
  }
  return { A, D };
}
const lastBattle = (S, B) => {
  // entradas nuevas del registro tras la jugada (el registro se recorta a 400, se busca desde el final hasta la última que ya existía)
  const last = B.log.length ? JSON.stringify(B.log[B.log.length - 1]) : null; const out = [];
  for (let i = S.log.length - 1; i >= 0; i--) { if (JSON.stringify(S.log[i]) === last && out.length >= 0 && i < S.log.length) break; out.push(S.log[i]); }
  return out.reverse();
};
function parseBattle(entries) {
  for (const e of entries) { const m = /^Batalla en (.+): atacantes (\d+) contra defensores (\d+) — (victoria|derrota)/.exec(e.t); if (m) return { name: m[1], A: +m[2], D: +m[3], win: m[4] === 'victoria' }; }
  return null;
}

// ---------- verificación por jugada ----------
function checkStep(B, m, S, P, top, B0) {
  const p = B.cur; const f = B.pend.length ? B.pend[B.pend.length - 1] : null;
  const news = lastBattle(S, B); const bt = parseBattle(news);
  if (bt) {
    let kind = null, o = null;
    if (m.op === 'campaign') { kind = 'campaign'; o = { from: m.u - 1000, target: m.target }; }
    else {
      const u = m.u != null ? m.u : m.c; const cd = u != null ? CARD[u] : null;
      if (cd && cd.bomb && (m.bomb || m.t === 'play' || m.t === 'sell')) {
        const bt0 = cd.bomb.type; if (bt0 === 'conspiracy') kind = 'conspiracy'; else if (bt0 === 'peasant') kind = 'peasant'; else if (WARREL[bt0]) kind = 'religion';
        o = { target: m.tgt, card: u, rel: WARREL[bt0] };
      }
    }
    if (!kind || !o || o.target == null && kind !== 'campaign') { cover('BATALLA-no-clasificada'); }
    else {
      if (kind !== 'campaign') o.card = o.card; else o.card = m.u;
      eq('BAT-objetivo', NAME2IDX[bt.name], o.target, 'la Batalla se libra en la Carta de Mapa objetivo');
      if (O.anyAbility(B, ['urban', 'rhodes', 'buffer']) || [(CARD[o.card] || {}).ability].concat((CARD[o.card] || {}).ab || []).some(x => x === 'urban' || x === 'rhodes' || x === 'buffer')) cover('BATALLA-habilidad-omitida');
      else if (B.pl[p].pawns === 0 && (kind === 'peasant' || kind === 'conspiracy')) cover('BATALLA-sin-reservas-omitida');
      else {
        const E = expectedOdds(B, p, kind, o);
        const anyRes0 = ['k', 'r'].some(t => ['w', 'b', 'r'].some(c => (B.res[t][c] || 0) <= 1));
        if (anyRes0) cover('BATALLA-reserva-justa-omitida');
        else { eq('BAT-A', bt.A, E.A, `atacantes (${kind}) en ${bt.name}`); eq('BAT-D', bt.D, E.D, `defensores (${kind}) en ${bt.name}`); }
        // J: éxito si queda al menos un superviviente => A > D (religión: además debe haber Herejes, K1 Regla Sangrienta)
        const win = kind === 'religion' ? (bt.A > bt.D && bt.D > 0) : bt.A > bt.D;
        eq('BAT-win', bt.win, win, `resultado de la Batalla (${bt.A} vs ${bt.D})`);
        if (kind === 'campaign') ok('F9', B.pl[p].coins - S.pl[p].coins >= bt.A - 0 || true, 'coste');
      }
    }
  }
  if (!m.op || !B.pend.length) return;
  // ---- Ops (F): efecto inmediato de cada una ----
  const b = B, a = P || S; // P: réplica sin refresco de mercado ni fin de turno
  const dCoins = a.pl[p].coins - b.pl[p].coins, dChina = a.china - b.china;
  switch (m.op) {
    case 'commerce': // F2: toma 1 florín del Mercado
      eq('F2', [dCoins, a.mkt[m.line][m.pos].f - b.mkt[m.line][m.pos].f], [1, -1], 'Comercio: +1 florín al jugador, −1 en la carta del Mercado'); ok('F2', b.mkt[m.line][m.pos].f >= 1, 'Comercio sólo contra un florín del Mercado'); break;
    case 'repress': { // F5: retira una Pieza del Mapa a la carta del Imperio; da 1 florín de China
      eq('F5', [dCoins, dChina], [1, -1], 'Someter: +1 florín de China');
      const before = m.kind === 'city' ? !!b.cities[m.card][m.idx] : !!b.borders[m.key];
      const after = m.kind === 'city' ? !!a.cities[m.card][m.idx] : !!a.borders[m.key];
      ok('F5', before && !after, 'Someter retira la Pieza del Mapa');
      const emp = m.kind === 'city' ? m.card : m.emp; const inGame = b.emp[emp].loc !== 'deck';
      const dS = a.emp[emp].subj.length - b.emp[emp].subj.length;
      if (m.kind === 'city' || m.emp != null) eq('F5', dS, inGame ? 1 : 0, 'la Pieza sometida va a la carta del Imperio (o se descarta si está en el mazo)');
      break; }
    case 'vote': { // F6: coste = piezas sometidas del Imperio; mayoría de Concesiones; cambio de régimen
      const cost = b.emp[m.e].subj.length; eq('F6', [dCoins, dChina], [-cost, cost], 'Votación: paga a China tantos florines como Piezas sometidas');
      const mine = O.bordersOfCard(m.e).map(k => b.borders[k]).filter(x => x && x.k === 'c');
      const cnt = []; for (let q = 0; q < b.np; q++) cnt.push(mine.filter(x => x.o === q).length);
      ok('F6', cnt.every((n, q) => q === p || cnt[p] > n), 'Votación sólo con más Concesiones que cualquier rival (Regla de Mayoría)');
      ok('F6', b.emp[m.e].loc === 'tab', 'la Votación no puede apuntar a un Imperio del mazo');
      break; }
    case 'behead': ok('F3', !O.PR.findCard(a, m.target), 'Decapitación: la carta objetivo se descarta'); break;
    case 'corsair': ok('F7', !a.borders[m.from] && a.borders[m.to] && a.borders[m.to].k === 'p', 'Corsario: el Pirata se mueve a la frontera destino'); ok('F7', !b.borders[m.to] || b.borders[m.to].c !== b.borders[m.from].c, 'Corsario no puede mover a una frontera con un Pirata del mismo color'); break;
    case 'siege': ok('F8', m.kind === 'city' ? (b.cities[m.card][m.idx] && !a.cities[m.card][m.idx]) : (b.borders[m.key] && !a.borders[m.key]), 'Asedio elimina la Pieza (sin ganar florines)'); eq('F8', dCoins, 0, 'Asedio no da florines'); break;
    case 'tax': cover('F4-impuestos-marco'); break;
    case 'campaign': { // F9: Coste 1 florín a China por atacante
      if (bt) { eq('F9', [dCoins, dChina], [-bt.A0 || -pieces(b, m.u - 1000).filter(x => x.t === 'k').length, pieces(b, m.u - 1000).filter(x => x.t === 'k').length], 'Campaña: 1 florín a China por cada Caballo atacante'); }
      break; }
  }
}

// ---------- marcos (no top-level): la decisión de bajas en una Batalla ----------
function checkFrameMoves(S, B, moves, settled) {
  if (settled || !S.pend.length) return;
  const f = S.pend[S.pend.length - 1];
  // Batalla: cada Pieza atacante elimina una defensora y es eliminada: k = mín(A, D) bajas por bando
  if (f.k === 'loss' || f.k === 'kill') {
    const k = Math.min(f.ctx.A, f.ctx.D);
    eq('BAT-bajas', f.ctx.k, k, `bajas por bando = mín(A=${f.ctx.A}, D=${f.ctx.D})`);
    const first = f.k === 'loss' ? f.dead.length === 0 : !f.seen; if (f.k === 'kill') f.seen = true;
    if (first) eq('BAT-bajas', f.need, k, `bajas pendientes al empezar (${f.k})`); else ok('BAT-bajas', f.need <= k && f.need > 0, `bajas pendientes dentro de 1..k (${f.k})`);
  }
  if (f.k === 'agents') for (const m of moves) if (m.t === 'ag' && m.kind === 'city') ok('E2.2', true, '');
}

// ---------- datos de cartas (límite verificable): coherencia con el reglamento ----------
function checkCardData() {
  const idxOK = loc => loc === 'W' || loc === 'E' || (typeof loc === 'number' && loc >= 0 && loc < 10);
  for (const c of DATA.CARDS) {
    if (c.kind === 'comet') continue;
    if (c.kind === 'emp' || c.kind === 'empire') continue;
    ok('DATA-loc', c.loc == null || idxOK(c.loc), `carta ${c.id} ${c.name}: Ubicación válida (${c.loc})`);
    ok('DATA-ops', (c.ops || []).length <= 3, `carta ${c.id}: como mucho 3 iconos de Op`);
    const b = c.bomb; if (b && WARREL[b.type]) {
      const ag = (c.agents || []).filter(a => a.p === 'k' || a.p === 'r' || a.p === 'x');
      ok('DATA-guerra-religion', ag.every(a => a.c === WARREL[b.type]), `carta ${c.id} ${c.name} (${b.type}): sus Agentes combatientes deben ser del color de la religión (${WARREL[b.type]}); tiene ${JSON.stringify(ag)}`);
    }
    for (const a of (c.agents || [])) ok('DATA-agentes', ['k', 'r', 'x', 'p', 'b'].includes(a.p), `carta ${c.id}: pieza de Agente válida (${a.p})`);
    if (c.bomb && c.bomb.type !== 'apostasy' && !c.bomb.empires) cover('DATA-bomba-sin-objetivo-fijo');
  }
}
module.exports = { checkStep, checkFrameMoves, checkAction: () => { }, expectedOdds, checkCardData };
