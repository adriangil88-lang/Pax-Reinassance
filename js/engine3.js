/* Pax Renaissance — motor (parte 3): acciones, operaciones, ferias, turnos */
(function (root) {
'use strict';
const PR = root.PR, D = root.DATA;
const { CBY, WEST, EAST, BKEYS, isEmp, eIdx, uidE, bordersOf, adjList, cardsOfBorder, locCards, locMatch, log } = PR;
const { MAP_EMPIRES, MAP_ROUTES, MAP_BORDERS } = D;
const cname = u => isEmp(u) ? MAP_EMPIRES[eIdx(u)].name : CBY[u].name;
PR.cname = cname;
const slotAt = (S, r) => S.pl[r.p][r.s][r.i];
const slotLocs = (S, slot) => slot.c.map(u => PR.uidLoc(S, u)).filter(x => x != null);
PR.slotLocs = slotLocs;

/* ============ generación de movimientos ============ */
PR.who = S => { const f = S.pend[S.pend.length - 1]; return f && f.who != null ? f.who : S.cur; };
PR.moves = function (S) {
  if (S.over) return [];
  const f = S.pend[S.pend.length - 1];
  return f ? frameMoves(S, f) : topMoves(S);
};

function topMoves(S) {
  const p = S.cur, a = S.acts, pl = S.pl[p], out = [];
  // comprar
  if (a.buy < 2) for (const line of ['E', 'W']) for (let pos = 1; pos < 6; pos++) {
    const cell = S.mkt[line][pos]; if (!cell.c || cell.down) continue;
    if (pl.coins < pos) continue;
    if (a.fed && a.fed[line + pos]) continue; // E1: carta que recibió florín este turno
    const cd = CBY[cell.c];
    if (cd.kind !== 'comet' && pl.hand.length >= PR.handLimit(S, p)) continue;
    out.push({ t: 'buy', line, pos });
  }
  // jugar
  if (a.play < 2) for (const c of pl.hand) for (const m of playVariants(S, p, c)) out.push(m);
  // vender
  if (a.sell < 2) {
    const sl0 = sellables(S, p);
    for (const u of sl0) out.push({ t: 'sell', u });
    if (PR.hasAbility(S, p, 'pragm')) for (const u of sl0) if (!isEmp(u) && CBY[u].bomb && CBY[u].bomb.type !== 'trade_shift' && CBY[u].bomb.type !== 'coronation')
      for (const o of bombOptions(S, p, u)) out.push(Object.assign({ t: 'sell', u }, o));
  }
  // Contrarreforma: apostasía de cualquier carta del muestrario como acción
  if (PR.hasAbility(S, p, 'counterRef')) PR.eachCard(S, (u, pp, side, i, j, slot) => { if (pp === p && !isEmp(u) && CBY[u].bomb && CBY[u].bomb.type === 'apostasy' && PR.apoAffects(S, CBY[u].bomb.rel)) out.push({ t: 'counter', u }); });
  // ops
  if (a.opsE < 1 && opMoves(S, p, 'E', [], cipherOK(S, p, 'E', 0)).length) out.push({ t: 'ops', side: 'E' });
  if (a.opsW < 1 && opMoves(S, p, 'W', [], cipherOK(S, p, 'W', 0)).length) out.push({ t: 'ops', side: 'W' });
  // feria
  for (const line of ['E', 'W']) if (a['fair' + line] < 1) { const c = S.mkt[line][0]; if (c.c && c.down) out.push({ t: 'fair', line }); }
  // victoria
  if (a.vic < 1) for (const v of S.vict) if (v.on && PR.canWin(S, p, v.k) && (PR.victCost(S, v.k) === 1 || a.n === 0)) out.push({ t: 'victory', k: v.k });
  out.push({ t: 'pass' }); // E: puedes saltarte una acción
  return out;
}

function sellables(S, p) {
  const pl = S.pl[p], out = pl.hand.slice().concat(pl.maids); // FAQ-Dama2: las damas solteras también se pueden vender (E3); las FAQ mandan sobre el libro
  for (const side of ['W', 'E']) for (const sl of pl[side]) sl.c.forEach((u, j) => { if (j === 0 || isEmp(u)) out.push(u); });
  return out;
}
function cipherOK(S, p, side, used) { return side === 'W' && !used && PR.hasAbility(S, p, 'cipher'); }

/* ---------- jugar carta ---------- */
function playVariants(S, p, c) {
  const cd = CBY[c], out = [];
  if (cd.kind === 'queen') {
    out.push({ t: 'play', c, mode: 'maid' });
    for (const e of cd.bomb.empires) if (S.emp[e].loc === 'deck') out.push({ t: 'play', c, mode: 'crown', e });
    if (cd.revolt != null && cd.ability === 'reprisal') for (const tgt of locCards(cd.revolt)) { const od = PR.battleOdds(S, p, { type: 'peasant', target: tgt, card: c }); if (od.A > 0) out.push({ t: 'play', c, mode: 'revolt', tgt }); }
    return out;
  }
  out.push({ t: 'play', c, bomb: 0 });
  if (cd.bomb) for (const o of bombOptions(S, p, c)) out.push(Object.assign({ t: 'play', c }, o));
  return out;
}
// variantes del ahora-o-nunca de una carta (sirve para jugar y para vender con Tratos Maquiavélicos)
function bombOptions(S, p, c) {
  const b = CBY[c].bomb, out = [];
  if (!b) return out;
  if (b.type === 'trade_shift') { if (tradeShiftOk(S, p, b)) out.push({ bomb: 1 }); }
  else if (b.type === 'apostasy') { if (PR.apoAffects(S, b.rel)) out.push({ bomb: 1 }); }
  else if (b.type === 'coronation') { }
  else {
    for (const tgt of bombTargets(S, c)) {
      const ctx = bombCtx(S, c, tgt); const od = PR.battleOdds(S, p, ctx);
      if (od.A > 0 && (b.type === 'peasant' || b.type === 'conspiracy' ? true : od.D > 0)) out.push({ bomb: 1, tgt });
    }
  }
  return out;
}
function bombTargets(S, c) { return locCards(CBY[c].loc); }
function bombCtx(S, c, tgt) {
  const b = CBY[c].bomb; const t = b.type;
  if (t === 'conspiracy') return { type: 'conspiracy', target: tgt, card: c };
  if (t === 'peasant') return { type: 'peasant', target: tgt, card: c };
  return { type: 'religion', target: tgt, card: c, rel: PR.WARREL[t] };
}
PR.bombCtx = bombCtx;
function tradeShiftOk(S, p, b) {
  if (b.to === 'spice') return S.disc.w.includes('spice') && PR.prestige(S, p, 'discovery') >= 1;
  if (b.to === 'kremlin') return S.disc.b.includes('novgorod');
  if (b.to === 'wangara') return S.disc.b.includes('timbuktu');
  return false;
}
function coverEmporium(S, name) { // H1: las Piezas del emporio que se tapa quedan Sometidas
  const nm = { trebizond: 'Trebizond', tana: 'Tana', novgorod: 'Novgorod', timbuktu: 'Timbuktu' }[name];
  for (let i = 0; i < 10; i++) for (const side of ['A', 'B']) { /* por si hay caras */ }
  for (let i = 0; i < 10; i++) S.cities[i].forEach((pc, j) => { if (pc && PR.cityDef(S, i, j).n === nm) PR.subdueCityPiece(S, i, j); });
}
function doTradeShift(S, p, b) {
  const em = PR.emporia(S);
  coverEmporium(S, b.to === 'spice' ? em.w : em.b);
  if (b.to === 'spice') { S.disc.w = ['trebizond']; log(S, p, 'Cambio en el comercio: la ruta occidental pasa a Trebizonda', [{ k: 'city', card: 4, idx: 2 }]); }
  else {
    const from = b.to === 'kremlin' ? 'novgorod' : 'timbuktu';
    S.disc.b = S.disc.b.filter(x => x !== from); S.disc.b.push(em.b);
    log(S, p, `Cambio en el comercio: se reabre ${PR.EMP_NAME[from]} (ahora tapado ${PR.EMP_NAME[em.b]})`, []);
  }
}
function agentUnitsAfter(S, c, mode) { // unidades que se despliegan como Agentes normales
  const cd = CBY[c], out = [];
  for (const a of cd.agents) for (let n = 0; n < (a.n || 1); n++) {
    if (mode === 'all') out.push({ p: a.p, c: a.c });
    else if (mode === 'nonfight') {
      const t = cd.bomb && cd.bomb.type;
      const fights = (t === 'peasant') ? ['k', 'r', 'x', 'p'] : ['k', 'r', 'x'];
      if (!fights.includes(a.p)) out.push({ p: a.p, c: a.c });
    }
  }
  return out;
}

/* ---------- Ops ---------- */
function allSlotRefs(S) { const out = []; for (let p = 0; p < S.np; p++) for (const s of ['W', 'E']) S.pl[p][s].forEach((sl, i) => out.push({ p, s, i })); return out; }
const POLITICAL = ['behead', 'tax', 'repress', 'vote'];
function opMoves(S, p, side, used, cipher) {
  const out = [];
  const slots = S.pl[p][side];
  slots.forEach((sl, si) => {
    for (const u of sl.c) {
      if (used.includes(u)) continue;
      const ops = PR.uidOps(S, u);
      ops.forEach((op, oi) => {
        if (PR.silenced(S, p, side, sl) && op.op !== 'inquisitor') return; // silenciada
        for (const m of opTargets(S, p, u, op, oi, side, si)) out.push(Object.assign({ t: 'op', side, u, oi, op: op.op }, m));
      });
    }
  });
  if (cipher) { // Criptografía: una Op política occidental en un muestrario ajeno
    for (let q = 0; q < S.np; q++) if (q !== p) S.pl[q].W.forEach((sl, si) => {
      if (PR.silenced(S, q, 'W', sl)) return;
      for (const u of sl.c) {
        if (used.includes(u)) continue;
        PR.uidOps(S, u).forEach((op, oi) => {
          if (!POLITICAL.includes(op.op)) return;
          for (const m of opTargets(S, p, u, op, oi, 'W', si)) out.push(Object.assign({ t: 'op', side: 'W', u, oi, op: op.op, foreign: q }, m));
        });
      }
    });
  }
  return out;
}
PR.opMoves = opMoves;
function opTargets(S, p, u, op, oi, side, si) {
  const out = []; const loc = PR.uidLoc(S, u); const L = locCards(loc);
  switch (op.op) {
    case 'commerce': {
      S.mkt[op.side].forEach((c, pos) => { if (c.f > 0) out.push({ line: op.side, pos }); });
      break;
    }
    case 'inquisitor': {
      for (const r of allSlotRefs(S)) {
        const src = slotAt(S, r); if (src.b !== op.c) continue;
        const sLocs = slotLocs(S, src);
        const dests = [];
        const arr = S.pl[r.p][r.s];
        if (r.i > 0) dests.push({ p: r.p, s: r.s, i: r.i - 1 });
        if (r.i < arr.length - 1) dests.push({ p: r.p, s: r.s, i: r.i + 1 });
        for (const q of allSlotRefs(S)) {
          if (q.p === r.p && q.s === r.s && q.i === r.i) continue;
          if (dests.some(d => d.p === q.p && d.s === q.s && d.i === q.i)) continue;
          const ql = slotLocs(S, slotAt(S, q));
          if (sLocs.some(a => ql.some(b => locMatch(a, b)))) dests.push(q);
        }
        for (const d of dests) {
          const ds = slotAt(S, d);
          if (ds.b) { out.push({ from: r, to: d, pac: -1 }); continue; }
          out.push({ from: r, to: d, pac: -1 });
          const subs = slotSubjects(S, ds);
          subs.forEach((x, n) => out.push({ from: r, to: d, pac: n }));
        }
        // pacificar dentro del mismo hueco (Soberano/Vasallo)
        const own = slotSubjects(S, src);
        if (src.c.length > 1) own.forEach((x, n) => out.push({ from: r, to: r, pac: n, stay: 1 }));
      }
      break;
    }
    case 'behead': {
      const geno = PR.cardHas(u, 'genocide');
      for (const r of allSlotRefs(S)) { const sl = slotAt(S, r); if (geno && !(r.s === 'E' && sl.b === 'b')) continue; sl.c.forEach(t => {
        if (t === u) return; const tl = PR.uidLoc(S, t); if (tl == null) return;
        if (locMatch(loc, tl)) out.push({ target: t });
      }); }
      break;
    }
    case 'tax': {
      for (const k of BKEYS) { const b = S.borders[k]; if (!b || b.k !== 'c') continue;
        for (const x of cardsOfBorder(k)) if (L.includes(x) && PR.freeCities(S, x).length) out.push({ key: k, emp: x });
      }
      break;
    }
    case 'repress': {
      for (const x of L) {
        if (op.t.includes('k') || op.t.includes('r')) S.cities[x].forEach((pc, j) => { if (pc && op.t.includes(pc.t)) out.push({ kind: 'city', card: x, idx: j }); });
        if (op.t.includes('p')) for (const k of bordersOf(x)) { const b = S.borders[k]; if (b && b.k === 'c') out.push({ kind: 'conc', key: k, emp: x }); }
      }
      break;
    }
    case 'vote': {
      for (let e = 0; e < 10; e++) {
        const E = S.emp[e]; if (E.loc !== 'tab') continue;
        if ((op.side === 'W') !== PR.WEST.includes(e)) continue;
        const cost = E.subj.length; if (S.pl[p].coins < cost) continue;
        const wt = q => PR.hasAbility(S, q, 'renown') ? 2 : 1;
        const mine = wt(p) * bordersOf(e).filter(k => S.borders[k] && S.borders[k].k === 'c' && S.borders[k].o === p).length;
        let ok = mine > 0;
        for (let q = 0; q < S.np && ok; q++) if (q !== p) { const n = wt(q) * bordersOf(e).filter(k => S.borders[k] && S.borders[k].k === 'c' && S.borders[k].o === q).length; if (n >= mine) ok = false; }
        if (ok) out.push({ e });
      }
      break;
    }
    case 'corsair': {
      for (const k of BKEYS) { const b = S.borders[k]; if (!b || b.k !== 'p' || b.c !== op.c || !PR.isSea(k)) continue;
        const cs = cardsOfBorder(k); if (!cs.some(x => L.includes(x))) continue;
        const dests = new Set();
        for (const kk of BKEYS) if (kk !== k && PR.isSea(kk)) {
          const kc = cardsOfBorder(kk);
          if (kc.some(x => L.includes(x))) dests.add(kk);
        }
        // ubicación adyacente que comparta frontera de mar con la ubicación
        for (const x of L) for (const kk of bordersOf(x)) if (PR.isSea(kk)) { const y = cardsOfBorder(kk).find(z => z !== x); for (const k2 of bordersOf(y)) if (PR.isSea(k2) && k2 !== k) dests.add(k2); }
        dests.forEach(to => { const bb = S.borders[to]; if (bb && bb.k === 'p' && bb.c === op.c) return; if (bb && bb.k === 'c' && PR.hasAbility(S, bb.o, 'ragusan')) return; out.push({ from: k, to }); });
      }
      break;
    }
    case 'siege': {
      for (const x of L) {
        S.cities[x].forEach((pc, j) => { if (pc) out.push({ kind: 'city', card: x, idx: j }); });
        for (const k of bordersOf(x)) { const b = S.borders[k]; if (b && b.k === 'p') out.push({ kind: 'pirate', key: k }); }
      }
      break;
    }
    case 'campaign': {
      const a = eIdx(u); if (!isEmp(u) || S.emp[a].face !== 'K') break;
      const kn = S.cities[a].filter(pc => pc && pc.t === 'k').length;
      if (kn < 1 || S.pl[p].coins < kn) break;
      for (const x of PR.adjS(S, a)) {
        const E = S.emp[a];
        if (E.lord === x) continue; // un Vasallo no puede hacer campaña contra su Soberano
        out.push({ target: x });
      }
      break;
    }
  }
  return out;
}
function minKey(a, b) { return a < b ? a + '-' + b : b + '-' + a; }
function slotSubjects(S, slot) { // lista [{emp, idx}]
  const out = [];
  for (const u of slot.c) if (isEmp(u)) S.emp[eIdx(u)].subj.forEach((pc, n) => out.push({ emp: eIdx(u), n }));
  return out;
}
PR.slotSubjects = slotSubjects;

function doOp(S, p, m, f) {
  const u = m.u; const loc = PR.uidLoc(S, u);
  f.used.push(u);
  const nm = cname(u);
  switch (m.op) {
    case 'commerce': {
      const cell = S.mkt[m.line][m.pos]; cell.f--; S.pl[p].coins++;
      log(S, p, `Comercio (${nm}): toma 1 florín del mercado ${m.line === 'E' ? 'oriental' : 'occidental'}`, [{ k: 'mkt', line: m.line, pos: m.pos }]);
      break;
    }
    case 'inquisitor': {
      const src = slotAt(S, m.from), dst = slotAt(S, m.to);
      const color = src.b;
      if (!m.stay) {
        if (dst.b) { PR.giveRes(S, 'b', dst.b); PR.giveRes(S, 'b', src.b); dst.b = null; src.b = null; log(S, p, `Dieta de Worms: dos Alfiles se eliminan entre sí`, [{ k: 'slot', ...m.to }]); break; }
        src.b = null; dst.b = color;
        log(S, p, `Inquisidor (${nm}): mueve un Alfil ${PR.RELNAME[color]}`, [{ k: 'slot', ...m.to }, { k: 'slot', ...m.from }]);
      }
      if (m.pac >= 0) {
        const subs = slotSubjects(S, dst); const s = subs[m.pac];
        if (s) { const pc = S.emp[s.emp].subj.splice(s.n, 1)[0]; PR.freePiece(S, pc); log(S, p, 'Pacificación: elimina una Pieza Sometida', [{ k: 'slot', ...m.to }]); }
      }
      break;
    }
    case 'behead': {
      const t = m.target; const isE = isEmp(t); const tn = cname(t);
      const f2 = PR.findCard(S, t);
      PR.discardCard(S, t);
      log(S, p, `Decapitación (${nm}): ${tn} es descartada`, [{ k: 'cardGone', u: t }]);
      if (isE && PR.findCard(S, u)) { PR.discardCard(S, u); log(S, p, `${nm} se elimina a sí misma (Asesino)`, []); }
      break;
    }
    case 'tax': {
      S.pend.push({ k: 'taxpay', who: S.borders[m.key].o, key: m.key, emp: m.emp, actor: p, card: nm });
      break;
    }
    case 'repress': {
      if (m.kind === 'city') PR.subdueCityPiece(S, m.card, m.idx, m.card);
      else PR.subdueBorder(S, m.key, m.emp);
      PR.gain(S, p, 1);
      log(S, p, `Someter (${nm}): retira una Pieza del mapa y gana 1 florín`, m.kind === 'city' ? [{ k: 'city', card: m.card, idx: m.idx }] : [{ k: 'border', key: m.key }]);
      break;
    }
    case 'vote': {
      const E = S.emp[m.e]; const cost = E.subj.length;
      PR.pay(S, p, cost);
      const own = E.owner === p;
      log(S, p, `Votación (${nm}): paga ${cost} florín(es) y cambia el régimen de ${MAP_EMPIRES[m.e].name}`, [{ k: 'emp', i: m.e }]);
      PR.regime(S, p, m.e, own ? 'flip' : 'take');
      S.pend.push({ k: 'emanc', who: p, i: m.e });
      S.pend.push({ k: 'conc', who: p, i: m.e });
      break;
    }
    case 'corsair': {
      const b = S.borders[m.from]; S.borders[m.from] = null;
      const t = S.borders[m.to];
      if (t) { if (t.k === 'c') S.pl[t.o].pawns++; else PR.giveRes(S, 'r', t.c); }
      S.borders[m.to] = b;
      log(S, p, `Corsario (${nm}): mueve un Pirata a ${PR.keyName(m.to)}${t ? ' y elimina lo que había' : ''}`, [{ k: 'border', key: m.to }]);
      break;
    }
    case 'siege': {
      if (m.kind === 'city') { const pc = S.cities[m.card][m.idx]; S.cities[m.card][m.idx] = null; PR.giveRes(S, pc.t, pc.c); log(S, p, `Asedio (${nm}): elimina una pieza en ${MAP_EMPIRES[m.card].name}`, [{ k: 'city', card: m.card, idx: m.idx }]); }
      else { const b = S.borders[m.key]; S.borders[m.key] = null; PR.giveRes(S, 'r', b.c); log(S, p, `Asedio (${nm}): elimina un Pirata`, [{ k: 'border', key: m.key }]); }
      break;
    }
    case 'campaign': {
      log(S, p, `Campaña (${nm}) contra ${MAP_EMPIRES[m.target].name}`, [{ k: 'map', i: m.target }]);
      PR.startBattle(S, p, { type: 'campaign', from: eIdx(u), target: m.target, card: u });
      break;
    }
  }
}

/* ============ marcos pendientes ============ */
function frameMoves(S, f) {
  const p = f.who != null ? f.who : S.cur;
  switch (f.k) {
    case 'ops': { const mv = opMoves(S, p, f.side, f.used, cipherOK(S, p, f.side, f.cip)); mv.push({ t: 'endops' }); return mv; }
    case 'hdis': return S.pl[p].hand.map(c => ({ t: 'hdis', c }));
    case 'sell2': { const mv = sellables(S, p).map(u => ({ t: 'sell', u })); mv.push({ t: 'skip' }); return mv; }
    case 'agents': return agentMoves(S, p, f);
    case 'kill': return PR.killMoves(S, f);
    case 'loss': return PR.lossMoves(S, f);
    case 'place': return PR.placeOpts(S, f);
    case 'conc': { const mv = PR.concOptions(S, p, f.i).map(o => ({ t: 'conc', key: o.key, cost: o.cost })); mv.push({ t: 'skip' }); return mv; }
    case 'emanc': { const E = S.emp[f.i]; const mv = [{ t: 'emanc', mode: 'none' }]; if (E.subj.length) { mv.push({ t: 'emanc', mode: 'all' }); if (E.subj.some(x => x.t !== 'p') && E.subj.some(x => x.t === 'p')) { mv.push({ t: 'emanc', mode: 'army' }); mv.push({ t: 'emanc', mode: 'cubes' }); } } return mv; }
    case 'mapflip': return [{ t: 'mapflip', yes: 1 }, { t: 'mapflip', yes: 0 }];
    case 'levas': { const c = f.list[0]; return PR.freeCities(S, c).map(j => ({ t: 'leva', card: c, idx: j })); }
    case 'taxpay': { const mv = []; if (S.pl[p].coins >= 1) mv.push({ t: 'taxpay', pay: 1 }); mv.push({ t: 'taxpay', pay: 0 }); return mv; }
    case 'activate': return S.vict.filter(v => !v.on).map(v => ({ t: 'activate', k: v.k }));
  }
  return [];
}

function agentMoves(S, p, f) {
  const u = f.units[0]; const out = [{ t: 'ag', kind: 'skip' }, { t: 'ag', kind: 'skipall' }];
  const loc = CBY[f.card].loc; const L = locCards(loc);
  if (u.p === 'b') {
    const col = u.c;
    for (const r of allSlotRefs(S)) {
      const sl = slotAt(S, r); const ll = slotLocs(S, sl);
      if (!(sl.c.includes(f.card) || ll.some(x => locMatch(loc, x)))) continue;
      if (sl.b) { out.push({ t: 'ag', kind: 'bishop', slot: r, pac: -1 }); continue; }
      out.push({ t: 'ag', kind: 'bishop', slot: r, pac: -1 });
      slotSubjects(S, sl).forEach((x, n) => out.push({ t: 'ag', kind: 'bishop', slot: r, pac: n }));
    }
  } else if (u.p === 'k' || u.p === 'r') {
    for (const x of L) S.cities[x].forEach((pc, j) => {
      if (PR.cityBlocked(S, x, j)) return;
      if (!pc) out.push({ t: 'ag', kind: 'city', card: x, idx: j });
      else if (S.pl[p].coins >= 1) out.push({ t: 'ag', kind: 'city', card: x, idx: j });
    });
  } else if (u.p === 'x') {
    for (const x of L) for (const k of bordersOf(x)) {
      if (!PR.isSea(k)) continue; const b = S.borders[k];
      if (b && b.k === 'p' && b.c === u.c) continue;
      if (b && b.k === 'c' && PR.hasAbility(S, b.o, 'ragusan')) continue;
      out.push({ t: 'ag', kind: 'pirate', key: k });
    }
  } else if (u.p === 'p') {
    for (const x of L) for (const k of bordersOf(x)) {
      const b = S.borders[k]; if (b && (b.k === 'p' || b.o === p)) continue;
      if (b && S.pl[p].coins < 1) continue;
      out.push({ t: 'ag', kind: 'border', key: k, emp: x });
    }
  }
  return dedupe(out);
}
function dedupe(a) { const seen = new Set(); return a.filter(m => { const k = JSON.stringify(m); if (seen.has(k)) return false; seen.add(k); return true; }); }

function takeBishop(S, c) {
  if (S.res.b[c] > 0) { S.res.b[c]--; return true; }
  for (const r of allSlotRefs(S)) { const sl = slotAt(S, r); if (sl.b === c) { sl.b = null; return true; } }
  return false;
}

function applyAgent(S, p, f, m) {
  const u = f.units[0]; const nm = cname(f.card);
  if (m.kind === 'skipall') { f.units = []; return; }
  f.units.shift();
  if (m.kind === 'skip') return;
  if (m.kind === 'bishop') {
    const sl = slotAt(S, m.slot);
    if (sl.b) { PR.giveRes(S, 'b', sl.b); sl.b = null; log(S, p, 'Dieta de Worms: el Alfil recién puesto y el presente se eliminan', [{ k: 'slot', ...m.slot }]); return; }
    if (!takeBishop(S, u.c)) return;
    sl.b = u.c;
    log(S, p, `Pone un Alfil ${PR.RELNAME[u.c]} (${nm})`, [{ k: 'slot', ...m.slot }]);
    if (m.pac >= 0) { const s = slotSubjects(S, sl)[m.pac]; if (s) { const pc = S.emp[s.emp].subj.splice(s.n, 1)[0]; PR.freePiece(S, pc); log(S, p, 'Pacificación: elimina una Pieza Sometida', [{ k: 'slot', ...m.slot }]); } }
  } else if (m.kind === 'city') {
    const old = S.cities[m.card][m.idx];
    if (old) { PR.pay(S, p, 1); PR.subdueCityPiece(S, m.card, m.idx, m.card); }
    if (PR.acquire(S, u.p, u.c)) { S.cities[m.card][m.idx] = { t: u.p, c: u.c }; log(S, p, `Agente en ${MAP_EMPIRES[m.card].name}${old ? ' (somete una pieza)' : ''} (${nm})`, [{ k: 'city', card: m.card, idx: m.idx }]); }
  } else if (m.kind === 'pirate') {
    const old = S.borders[m.key];
    if (old) { if (old.k === 'c') S.pl[old.o].pawns++; else PR.giveRes(S, 'r', old.c); }
    if (PR.acquire(S, 'r', u.c)) { S.borders[m.key] = { k: 'p', c: u.c }; log(S, p, `Pirata en ${PR.keyName(m.key)} (${nm})`, [{ k: 'border', key: m.key }]); }
  } else if (m.kind === 'border') {
    const old = S.borders[m.key];
    if (old) { PR.pay(S, p, 1); PR.subdueBorder(S, m.key, m.emp); }
    if (PR.takePawn(S, p)) { S.borders[m.key] = { k: 'c', o: p }; log(S, p, `Concesión en ${PR.keyName(m.key)} (${nm})`, [{ k: 'border', key: m.key }]); }
  }
}

function applyFrame(S, f, m) {
  const p = f.who != null ? f.who : S.cur;
  switch (f.k) {
    case 'ops': {
      if (m.t === 'endops') { S.pend.pop(); return; }
      if (m.foreign != null) f.cip = 1;
      doOp(S, p, m, f); return;
    }
    case 'hdis': { const i = S.pl[p].hand.indexOf(m.c); if (i >= 0) S.pl[p].hand.splice(i, 1); log(S, p, `${S.pl[p].name} descarta ${cname(m.c)} (supera su Tamaño de Mano)`, []); if (S.pl[p].hand.length <= PR.handLimit(S, p)) S.pend.pop(); return; }
    case 'sell2': S.pend.pop(); if (m.t === 'sell') doSell(S, p, m, true); return;
    case 'agents': applyAgent(S, p, f, m); return;
    case 'kill': PR.applyKill(S, f, m); return;
    case 'loss': PR.applyLoss(S, f, m); return;
    case 'place': PR.placeDo(S, f, m); return;
    case 'conc': S.pend.pop(); if (m.t === 'conc') PR.placeConcession(S, p, f.i, m.key); return;
    case 'emanc': S.pend.pop(); PR.emancipate(S, p, f.i, m.mode); return;
    case 'mapflip': S.pend.pop(); if (m.yes) { PR.flipMap(S, f.card); log(S, p, `${MAP_EMPIRES[f.card].name} vuelve a su otra cara`, [{ k: 'map', i: f.card }]); } return;
    case 'levas': {
      S.pend[S.pend.length - 1].list.shift();
      placeLeva(S, p, m.card, m.idx); return;
    }
    case 'taxpay': {
      S.pend.pop();
      if (m.pay) { PR.pay(S, p, 1); log(S, p, `Paga 1 florín a China por el impuesto (${f.card})`, [{ k: 'border', key: f.key }]); }
      else { PR.subdueBorder(S, f.key, f.emp); log(S, p, `Su concesión es sometida (impuestos de ${f.card})`, [{ k: 'border', key: f.key }]); }
      S.pend.push({ k: 'levas', who: p, list: [f.emp] });
      return;
    }
    case 'activate': S.pend.pop(); activateVictory(S, p, m.k); return;
  }
}
function placeLeva(S, p, card, idx) {
  const d = PR.cityDef(S, card, idx);
  if (PR.acquire(S, d.t, d.c)) { S.cities[card][idx] = { t: d.t, c: d.c }; log(S, p, `Leva en ${MAP_EMPIRES[card].name} (${d.n})`, [{ k: 'city', card, idx }]); }
}
function activateVictory(S, p, k) { const v = S.vict.find(x => x.k === k); if (v) { v.on = true; log(S, p, `Se activa: ${PR.VNAME[k]}`, []); } }

/* ============ acciones de primer nivel ============ */
function applyTop(S, m) {
  const p = S.cur, pl = S.pl[p], a = S.acts;
  S.inAct = true;
  switch (m.t) {
    case 'pass': break;
    case 'buy': {
      const cell = S.mkt[m.line][m.pos]; const c = cell.c;
      a.fed = a.fed || {};
      for (let q = 0; q < m.pos; q++) {
        // E1: si el espacio está vacío, el florín va a la carta de esa columna en la otra línea del mercado
        let ln = m.line;
        if (S.mkt[ln][q].c == null) { const o = ln === 'E' ? 'W' : 'E'; if (S.mkt[o][q].c != null) ln = o; }
        S.mkt[ln][q].f++; a.fed[ln + q] = 1;
      }
      pl.coins -= m.pos; pl.coins += cell.f; cell.f = 0; cell.c = null;
      a.buy++;
      log(S, p, `Compra ${CBY[c].name} por ${m.pos} florín(es)`, [{ k: 'mkt', line: m.line, pos: m.pos }]);
      if (CBY[c].kind === 'comet') {
        log(S, p, `¡${CBY[c].name}! Se descarta y se activa una carta de Victoria`, []);
        const inact = S.vict.filter(v => !v.on);
        if (inact.length === 1) activateVictory(S, p, inact[0].k); else if (inact.length > 1) S.pend.push({ k: 'activate', who: p });
      } else pl.hand.push(c);
      break;
    }
    case 'sell': doSell(S, p, m, false); a.sell++; if (!m.bomb && PR.hasAbility(S, p, 'alum2')) S.pend.push({ k: 'sell2', who: p }); break;
    case 'counter': {
      const b = CBY[m.u].bomb; log(S, p, `Contrarreforma: activa la apostasía de ${CBY[m.u].name}`, [{ k: 'card', u: m.u }]);
      PR.doApostasy(S, p, b.rel, CBY[m.u].name); break;
    }
    case 'play': doPlay(S, p, m); a.play++; break;
    case 'ops': {
      const both = PR.hasAbility(S, p, 'twoops') && a.opsE < 1 && a.opsW < 1;
      const other = m.side === 'E' ? 'W' : 'E';
      if (both) { S.pend.push({ k: 'ops', side: other, used: [], cip: 0 }); a.opsE++; a.opsW++; }
      else {
        a['ops' + m.side]++;
        if (PR.hasAbility(S, p, m.side === 'E' ? 'fortE' : 'fortW')) { S.freeAct = true; log(S, p, `Fortificaciones: las Ops ${m.side === 'E' ? 'orientales' : 'occidentales'} no gastan acción`, []); }
      }
      S.pend.push({ k: 'ops', side: m.side, used: [], cip: 0 });
      break;
    }
    case 'fair': a['fair' + m.line]++; if (PR.hasAbility(S, p, 'galleys') && !a.gal) { a.gal = 1; S.freeAct = true; log(S, p, 'Comandante de las galeras: la feria no gasta acción', []); } doFair(S, p, m.line); break;
    case 'victory': a.vic++; S.over = { winner: p, type: m.k }; log(S, p, `¡${S.pl[p].name} declara ${PR.VNAME[m.k]} y gana la partida!`, []); break;
  }
}

function doSell(S, p, m, second) {
  const pl = S.pl[p];
  const u = m.u; const nm = cname(u);
  const val = m.bomb ? 0 : PR.sellValue(S, p, u);
  const hi = pl.hand.indexOf(u);
  const mi = pl.maids.indexOf(u);
  if (hi >= 0) pl.hand.splice(hi, 1); else if (mi >= 0) pl.maids.splice(mi, 1); else PR.discardCard(S, u);
  if (val) PR.gain(S, p, val);
  if (!m.bomb) { log(S, p, `Vende ${nm} por ${val} florines${second ? ' (segunda venta gratuita, Monopolio del Alumbre)' : ''}`, []); return; }
  const b = CBY[u].bomb;
  log(S, p, `Tratos Maquiavélicos: vende ${nm} y realiza su ahora-o-nunca`, []);
  if (b.type === 'apostasy') PR.doApostasy(S, p, b.rel, nm);
  else PR.startBattle(S, p, bombCtx(S, u, m.tgt));
}
// ¿cambiaría algo una apostasía de estas dos religiones? (algún jugador con ambas)
PR.apoCards = (S, q, rels) => {
  const by = {}; rels.forEach(r => by[r] = []);
  PR.eachCard(S, (u, pp) => { if (pp !== q) return; for (const t of PR.uidPrestige(S, u)) if (by[t]) by[t].push(u); });
  return by;
};
PR.apoAffects = (S, rels) => {
  for (let q = 0; q < S.np; q++) { if (PR.hasAbility(S, q, 'apoImm')) continue; const by = PR.apoCards(S, q, rels); if (rels.every(r => by[r].length)) return true; }
  return false;
};
PR.doApostasy = (S, p, rels, nm) => {
  const names = { catholic: 'Católica', reform: 'Reformista', islamic: 'Islámica' };
  log(S, p, `Apostasía (${nm}): ${names[rels[0]]} y ${names[rels[1]]} son incompatibles`, []);
  for (let q = 0; q < S.np; q++) {
    if (PR.hasAbility(S, q, 'apoImm')) { log(S, q, `${S.pl[q].name} es inmune a la apostasía`, []); continue; }
    const by = PR.apoCards(S, q, rels);
    if (!rels.every(r => by[r].length)) continue;
    const all = [].concat(...rels.map(r => by[r]));
    for (const u of all) { const n = cname(u); if (PR.discardCard(S, u)) log(S, q, `${S.pl[q].name} descarta ${n} por apostasía`, [{ k: 'cardGone', u }]); }
  }
};

function doPlay(S, p, m) {
  const pl = S.pl[p]; const c = m.c; const cd = CBY[c];
  pl.hand.splice(pl.hand.indexOf(c), 1);
  if (cd.kind === 'queen') {
    if (m.mode === 'revolt') { log(S, p, `Represalias populares: descarta a ${cd.name} y lanza una revuelta de campesinos`, []); PR.startBattle(S, p, { type: 'peasant', target: m.tgt, card: c }); return; }
    if (m.mode === 'maid') { pl.maids.push(c); log(S, p, `Juega a ${cd.name} como dama soltera`, []); return; }
    // coronación
    const e = m.e;
    S.emp[e].loc = 'tab'; S.emp[e].face = 'K'; S.emp[e].owner = p; S.emp[e].lord = null;
    const side = PR.tabSide(e);
    pl[side].push({ c: [uidE(e), c], b: null }); S.queenOf[c] = e;
    log(S, p, `Coronación: ${cd.name} se casa con el Rey de ${MAP_EMPIRES[e].name}`, [{ k: 'emp', i: e }]);
    S.pend.push({ k: 'conc', who: p, i: e });
    return;
  }
  pl[cd.deck === 'W' ? 'W' : 'E'].push({ c: [c], b: null });
  log(S, p, `Juega ${cd.name}`, [{ k: 'card', u: c }]);
  if (m.bomb) {
    const b = cd.bomb;
    if (b.type === 'trade_shift') {
      doTradeShift(S, p, b);
      pushAgents(S, p, c, 'all');
    } else if (b.type === 'apostasy') {
      PR.doApostasy(S, p, b.rel, cd.name);
      if (PR.findCard(S, c)) pushAgents(S, p, c, 'all');
    } else {
      pushAgents(S, p, c, 'nonfight');
      const ctx = bombCtx(S, c, m.tgt);
      PR.startBattle(S, p, ctx);
    }
  } else pushAgents(S, p, c, 'all');
}
function pushAgents(S, p, c, mode) {
  const units = agentUnitsAfter(S, c, mode);
  if (units.length) S.pend.push({ k: 'agents', who: p, card: c, units });
}

/* ---------- ferias comerciales ---------- */
function doFair(S, p, line) {
  const cell = S.mkt[line][0]; const card = cell.c;
  const add = S.np <= 2 ? 1 : 2;
  let ben = cell.f + add; cell.f = 0; cell.c = null; cell.down = false;
  S.china -= add;
  const east = line === 'E';
  const em = PR.emporia(S); const key = east ? em.b : em.w;
  const route = (east ? MAP_ROUTES.east : MAP_ROUTES.west)[key];
  log(S, p, `Feria comercial ${east ? 'oriental' : 'occidental'} desde ${PR.EMP_NAME[key]} (${ben} beneficios)`, [{ k: 'route', key }]);
  // beneficio de emporio
  if (!S.opts.bankrupt) S.pl[p].coins += 1; else S.china += 1; // G6 (bancarrota): el que convoca no recibe el florín del emporio; vuelve a China
  ben -= 1;
  const entered = [];
  if (ben > 0) {
    entered.push(route.path[0]);
    const spice = key === 'spice';
    for (let n = 1; n < route.path.length; n += 2) {
      const bk = route.path[n], nxt = route.path[n + 1];
      const b = S.borders[bk];
      if (b && b.k === 'c') {
        const mult = 1 + (spice && PR.hasAbility(S, b.o, 'spice2x') ? 1 : 0) + (PR.hasAbility(S, b.o, 'renown') ? 1 : 0);
        const take = Math.min(mult, ben); ben -= take; S.pl[b.o].coins += take;
        log(S, b.o, `Su concesión en ${PR.keyName(bk)} recibe ${take} florín(es)`, [{ k: 'border', key: bk }]);
        if (ben <= 0) break;
      } else if (b && b.k === 'p') {
        ben -= 1; S.china += 1;
        log(S, -1, `Un Pirata en ${PR.keyName(bk)} se lleva 1 florín`, [{ k: 'border', key: bk }]);
        if (ben <= 0) break;
      }
      entered.push(nxt);
    }
  }
  cell.f = Math.max(0, ben);
  if (ben < 0) cell.f = 0;
  log(S, p, `El viaje reclutará levas en ${entered.length} cartas de mapa; sobran ${cell.f} florines`, []);
  S.pend.push({ k: 'levas', who: p, list: entered.slice() });
}

/* ============ aplicar movimiento ============ */
PR.apply = function (S, m) {
  if (S.over) return S;
  const f = S.pend[S.pend.length - 1];
  if (f) applyFrame(S, f, m); else applyTop(S, m);
  settle(S);
  return S;
};

function settle(S) {
  for (let guard = 0; guard < 400; guard++) {
    if (S.over) return;
    const f = S.pend[S.pend.length - 1];
    if (!f) {
      // Tamaño de Mano: si algún jugador supera su límite (p. ej. perdió Gutenberg/Höchstetter) debe descartar de inmediato
      const order = S.pl.map((_, i) => (S.cur + i) % S.pl.length); const q = order.find(i => S.pl[i].hand.length > PR.handLimit(S, i));
      if (q != null) { S.pend.push({ k: 'hdis', who: q }); continue; }
      break;
    }
    const p = f.who != null ? f.who : S.cur;
    let auto = null;
    switch (f.k) {
      case 'agents': if (!f.units.length) auto = 'pop'; break;
      case 'ops': if (!opMoves(S, S.cur, f.side, f.used, cipherOK(S, S.cur, f.side, f.cip)).length) auto = 'pop'; break;
      case 'loss': { if (!f.opts.length) { S.pend.pop(); f.ctx.dead = f.dead; PR.battleDefense(S, f.ctx); continue; } const mv = PR.lossMoves(S, f); if (mv.length === 1) { PR.applyLoss(S, f, mv[0]); continue; } break; }
      case 'place': { if (!PR.placeAuto(S, f)) { S.pend.pop(); continue; } break; }
      case 'kill': { const mv = PR.killMoves(S, f); if (!mv.length) { S.pend.pop(); continue; } break; }
      case 'conc': if (!PR.concOptions(S, p, f.i).length || S.pl[p].pawns + PR.pawnsRecoverable(S, p) <= 0) auto = 'pop'; break;
      case 'emanc': if (!S.emp[f.i].subj.length || S.emp[f.i].loc !== 'tab') auto = 'pop'; break;
      case 'levas': {
        while (f.list.length && !PR.freeCities(S, f.list[0]).length) f.list.shift();
        if (!f.list.length) auto = 'pop';
        else { const fc = PR.freeCities(S, f.list[0]); if (fc.length === 1) { const c = f.list.shift(); placeLeva(S, p, c, fc[0]); continue; } }
        break;
      }
      case 'taxpay': break;
      case 'activate': break;
    }
    if (auto === 'pop') { S.pend.pop(); continue; }
    break;
  }
  if (!S.pend.length && S.inAct) finishAction(S);
}
PR.pawnsRecoverable = (S, p) => 0;

function finishAction(S) {
  S.inAct = false;
  if (S.freeAct) { S.freeAct = false; return; } // Fortificaciones: acción gratuita
  S.acts.n++;
  if (S.over) return;
  if (S.acts.n >= 2) endTurn(S);
}
PR.endTurnNow = function (S) { endTurn(S); };

// G6 variante de bancarrota: sin florines, sin cartas y sin concesiones => eliminado
function checkBankrupt(S) {
  if (!S.opts.bankrupt) return;
  for (let p = 0; p < S.np; p++) {
    const pl = S.pl[p]; if (pl.out) continue;
    if (pl.coins <= 0 && !pl.hand.length && !pl.W.length && !pl.E.length && !pl.maids.length && !PR.concessions(S, p)) { pl.out = true; log(S, p, `${pl.name} quiebra y queda eliminado de la partida`, []); }
  }
  const alive = S.pl.map((q, i) => i).filter(i => !S.pl[i].out);
  if (alive.length === 1) { S.over = { winner: alive[0], type: 'bankruptcy' }; log(S, alive[0], `${S.pl[alive[0]].name} gana: los demás bancos han quebrado`, []); }
}
function endTurn(S) {
  refreshMarket(S);
  checkBankrupt(S);
  if (S.over) return;
  do { S.cur = (S.cur + 1) % S.np; } while (S.pl[S.cur].out);
  S.acts = PR.newActs(); S.tn++;
  log(S, S.cur, `Turno de ${S.pl[S.cur].name}`, []);
}

/* ---------- refrescar el mercado (D2) ---------- */
function refreshMarket(S) {
  let short = false;
  for (const line of ['E', 'W']) {
    const m = S.mkt[line];
    for (let h = 0; h < 6; h++) {
      if (m[h].c != null) continue;
      let j = h + 1; while (j < 6 && m[j].c == null) j++;
      if (j < 6) { m[h].c = m[j].c; m[h].down = m[j].down; m[h].f += m[j].f; m[j].c = null; m[j].f = 0; m[j].down = false; }
    }
    for (let h = 0; h < 6; h++) {
      if (m[h].c != null) continue;
      let c = S.deck[line].pop(); if (c == null) c = S.deck[line === 'E' ? 'W' : 'E'].pop();
      if (c == null) { short = true; continue; }
      m[h].c = c; m[h].down = false;
    }
    if (m[0].c != null) m[0].down = true;
    for (let h = 1; h < 6; h++) if (m[h].c != null) m[h].down = false;
  }
  if (short) {
    // Victoria de Patronazgo (L2)
    let best = -1, bw = -1, bc = -1;
    for (let p = 0; p < S.np; p++) { const pr = PR.prestigeEnd(S, p, 'patronage'), co = S.pl[p].coins; if (pr > best || (pr === best && co > bc)) { best = pr; bc = co; bw = p; } }
    S.over = { winner: bw, type: 'patronage' };
    log(S, bw, `Se agotan los mazos: Victoria de Patronazgo para ${S.pl[bw].name}`, []);
  }
}

PR.initSettle = S => settle(S);
})(typeof window !== 'undefined' ? window : globalThis);
