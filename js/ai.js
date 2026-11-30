/* Pax Renaissance — IA con autoaprendizaje (red neuronal de valor + búsqueda ligera) */
(function (root) {
'use strict';
const PR = root.PR, D = root.DATA;
const { MAP_EMPIRES } = D;
const AI = PR.AI = {};
const NF = 96, NH = 40;
AI.NF = NF; AI.NH = NH;

/* ---------- características del estado (desde la perspectiva de p) ---------- */
function maxOpp(S, p, f) { let m = -1e9; for (let q = 0; q < S.np; q++) if (q !== p) m = Math.max(m, f(q)); return m; }
function meanOpp(S, p, f) { let s = 0, n = 0; for (let q = 0; q < S.np; q++) if (q !== p) { s += f(q); n++; } return s / Math.max(1, n); }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
AI.features = function (S, p) {
  const f = new Array(NF).fill(0); let k = 0;
  const push = v => { if (k < NF) f[k++] = v; };
  const pl = S.pl[p];
  const opp = g => maxOpp(S, p, g);
  push(pl.coins / 10); push(opp(q => S.pl[q].coins) / 10); push((pl.coins - opp(q => S.pl[q].coins)) / 10);
  push(pl.hand.length / 2); push(opp(q => S.pl[q].hand.length) / 2);
  const tcount = q => S.pl[q].W.reduce((s, sl) => s + sl.c.length, 0) + S.pl[q].E.reduce((s, sl) => s + sl.c.length, 0);
  push(tcount(p) / 8); push(opp(tcount) / 8);
  push(PR.countKings(S, p) / 4); push(opp(q => PR.countKings(S, q)) / 4);
  push(PR.countRepubs(S, p) / 4); push(opp(q => PR.countRepubs(S, q)) / 4);
  push(PR.concessions(S, p) / 6); push(opp(q => PR.concessions(S, q)) / 6);
  const types = ['catholic', 'reform', 'islamic', 'law', 'discovery', 'patronage'];
  for (const t of types) { push(PR.prestige(S, p, t) / 3); push(opp(q => PR.prestige(S, q, t)) / 3); }
  // alfiles
  const bi = { w: [0, 0], b: [0, 0], r: [0, 0] };
  for (let q = 0; q < S.np; q++) for (const s of ['W', 'E']) for (const sl of S.pl[q][s]) if (sl.b) bi[sl.b][q === p ? 0 : 1]++;
  for (const c of ['w', 'b', 'r']) { push(bi[c][0] / 2); push(bi[c][1] / 3); }
  // teocracias y ejército
  const th = { w: 0, b: 0, r: 0 }, army = { w: 0, b: 0, r: 0 }, armyAll = { w: 0, b: 0, r: 0 };
  let ruling = 0;
  for (let i = 0; i < 10; i++) {
    const t = PR.theo(S, i); if (t) th[t]++;
    S.cities[i].forEach(pc => { if (pc) { ruling++; armyAll[pc.c]++; if (t && pc.c === t) army[t]++; } });
  }
  for (const c of ['w', 'b', 'r']) { push(th[c] / 3); push(army[c] / 6); push(armyAll[c] / 10); }
  const sup = PR.supremacy(S); for (const c of ['w', 'b', 'r']) push(sup === c ? 1 : 0);
  push(ruling / 25);
  let sub = [0, 0]; PR.eachCard(S, (u, q) => { if (PR.isEmp(u)) sub[q === p ? 0 : 1] += S.emp[PR.eIdx(u)].subj.length; });
  push(sub[0] / 6); push(sub[1] / 6);
  let pir = 0; for (const kk of PR.BKEYS) { const b = S.borders[kk]; if (b && b.k === 'p') pir++; } push(pir / 6);
  // victorias
  const need = S.np === 2 ? 3 : 2;
  const kd = (PR.countKings(S, p) - opp(q => PR.countKings(S, q))) / need;
  const cd = (PR.concessions(S, p) - opp(q => PR.concessions(S, q))) / 2;
  const dd = (PR.prestige(S, p, 'discovery') - opp(q => PR.prestige(S, q, 'discovery')));
  const rd = (PR.countRepubs(S, p) - opp(q => PR.countRepubs(S, q)));
  const ld = (PR.prestige(S, p, 'law') - opp(q => PR.prestige(S, q, 'law'))) / 2;
  let hd = -3; for (const [r, t] of [['w', 'catholic'], ['b', 'islamic'], ['r', 'reform']]) { const d = PR.prestige(S, p, t) - opp(q => PR.prestige(S, q, t)); hd = Math.max(hd, d); }
  const act = {}; S.vict.forEach(v => act[v.k] = v.on ? 1 : 0);
  const prog = { imperial: clamp(kd, -1.5, 1.5), globe: clamp((cd + clamp(dd, -2, 2)) / 2, -2, 2), renaissance: clamp((rd + ld) / 2, -2, 2), holy: clamp(hd / 3 + (sup ? 0.5 : 0), -1.5, 1.5) };
  for (const v of PR.VICT) {
    push(act[v]); push(prog[v]); push(act[v] * prog[v]);
    push(PR.canWin(S, p, v) ? 1 : 0); push(act[v] && PR.canWin(S, p, v) ? 1 : 0);
    push(opp(q => PR.canWin(S, q, v) ? 1 : 0));
  }
  // mercado y operaciones
  let aff = 0; for (const l of ['E', 'W']) for (let pos = 1; pos < 6; pos++) if (S.mkt[l][pos].c && pl.coins >= pos) aff++; push(aff / 10);
  let opsN = 0, sil = 0;
  for (const s of ['W', 'E']) for (const sl of pl[s]) { if (sl.b) sil++; else for (const u of sl.c) opsN += PR.uidOps(S, u).length; }
  push(opsN / 10); push(sil / 4);
  push((S.deck.E.length + S.deck.W.length) / 60);
  // monedas en mercado
  let mf = 0; for (const l of ['E', 'W']) for (let i = 0; i < 6; i++) mf += S.mkt[l][i].f; push(mf / 12);
  // propiedad de imperios en juego
  let inplay = 0; for (let i = 0; i < 10; i++) if (S.emp[i].loc === 'tab') inplay++; push(inplay / 10);
  // piezas mías sometidas / concesiones totales
  push(1);
  return f;
};

/* ---------- red neuronal ---------- */
function rndn(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
AI.newNet = function (seed) {
  const r = rndn(seed || 1);
  const W1 = [], b1 = new Array(NH).fill(0), W2 = [], b2 = 0;
  for (let h = 0; h < NH; h++) { const row = []; for (let i = 0; i < NF; i++) row.push((r() * 2 - 1) * 0.25); W1.push(row); W2.push((r() * 2 - 1) * 0.3); }
  return { W1, b1, W2, b2, n: 0 };
};
AI.net = null;
AI.forward = function (net, x) {
  const h = new Array(NH); let o = net.b2;
  for (let j = 0; j < NH; j++) { let s = net.b1[j]; const w = net.W1[j]; for (let i = 0; i < NF; i++) s += w[i] * x[i]; h[j] = Math.tanh(s); o += net.W2[j] * h[j]; }
  return { h, y: Math.tanh(o) };
};
AI.value = function (S, p, net) {
  if (S.over) return S.over.winner === p ? 1 : -1;
  return AI.forward(net || AI.net, AI.features(S, p)).y;
};
// un paso de descenso de gradiente (MSE)
AI.train = function (net, x, target, lr) {
  const { h, y } = AI.forward(net, x);
  const dy = (y - target) * (1 - y * y);
  for (let j = 0; j < NH; j++) {
    const dh = dy * net.W2[j] * (1 - h[j] * h[j]);
    net.W2[j] -= lr * dy * h[j];
    const w = net.W1[j];
    for (let i = 0; i < NF; i++) w[i] -= lr * dh * x[i];
    net.b1[j] -= lr * dh;
  }
  net.b2 -= lr * dy; net.n = (net.n || 0) + 1;
  return (y - target) * (y - target);
};

/* ---------- búsqueda ---------- */
function cloneLite(S) { const lg = S.log; S.log = []; const c = JSON.parse(JSON.stringify(S)); S.log = lg;
  // información oculta: la IA no conoce el orden de los mazos
  for (const k in c.deck) { const a = c.deck[k]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } }
  return c; }
AI.cloneLite = cloneLite;
function sample(a, n, rng) { if (a.length <= n) return a; const idx = a.map((_, i) => i); for (let i = 0; i < n; i++) { const j = i + Math.floor(rng() * (a.length - i)); [idx[i], idx[j]] = [idx[j], idx[i]]; } return idx.slice(0, n).map(i => a[i]); }
function moveKey(m) { return m.t === 'op' ? 'op' + m.op : m.t; }


/* ---------- Adaptación al rival (no altera la red ni el entrenamiento) ----------
   1) Cercanía a cada victoria de cada jugador (0..1) a partir del estado.
   2) Perfil del rival: qué victoria persigue cada uno (estado actual) y, entre partidas, la tendencia histórica del humano.
   3) La IA añade a su valoración un término "yo vs. el rival más amenazante" y bloquea con más fuerza la victoria
      que el rival tiene cerca (más si está activa). Niveles: fácil 0, medio 0.5, difícil 1. */
const clamp01 = x => Math.max(0, Math.min(1, x));
AI.closeness = function (S, q, k) {
  const others = [...Array(S.np).keys()].filter(x => x !== q); const maxO = f => Math.max(...others.map(f));
  if (k === 'imperial') { const need = S.np === 2 ? 3 : 2; return clamp01((PR.countKings(S, q) - maxO(a => PR.countKings(S, a)) + 1) / (need + 1)); }
  if (k === 'globe') { const dc = PR.vConc(S, q) - maxO(a => PR.vConc(S, a)); const dd = PR.prestige(S, q, 'discovery') - maxO(a => PR.prestige(S, a, 'discovery')); return Math.min(clamp01((dc + 1) / 3), dd > 0 ? 1 : 0.5); }
  if (k === 'renaissance') { const dr = PR.vRepubs(S, q) - maxO(a => PR.vRepubs(S, a)); const dl = PR.vLaw(S, q) - maxO(a => PR.vLaw(S, a)); return Math.min(clamp01((dr + 1) / 2), clamp01((dl + 1) / 3)); }
  if (k === 'holy') { const r = PR.supremacy(S); if (!r) return 0.15; const t = PR.RELPRES[r]; return PR.prestige(S, q, t) > maxO(a => PR.prestige(S, a, t)) ? 1 : 0.6; }
  return 0;
};
AI.DEFPROFILE = { holy: 0.25, imperial: 0.25, globe: 0.25, renaissance: 0.25 };
function profW(prof, k) { const pr = prof || AI.DEFPROFILE; const mx = Math.max(...Object.values(pr), 1e-6); return 0.75 + 0.5 * ((pr[k] || 0) / mx); }
// amenaza de q: mejor victoria (activa cuenta entera; inactiva, a medias porque un Cometa puede activarla)
AI.threat = function (S, q, prof) {
  let best = 0, bk = null;
  for (const v of S.vict) { const c = AI.closeness(S, q, v.k) * (v.on ? 1 : 0.5) * (S.vict.some(x => x.on) && !v.on ? 0.8 : 1) * profW(prof, v.k); if (c > best) { best = c; bk = v.k; } }
  return { c: best, k: bk };
};
AI.adjust = function (S, p, A, prof) {
  if (!A || S.over) return 0;
  const me = AI.threat(S, p, null).c; let opp = 0;
  for (let q = 0; q < S.np; q++) if (q !== p) { const t = AI.threat(S, q, prof); if (t.c > opp) opp = t.c; }
  let a = (AI.ADAPT_DIFF != null ? AI.ADAPT_DIFF : 0) * (me - opp);
  if (opp > (AI.ADAPT_TH != null ? AI.ADAPT_TH : 0.8)) a -= (AI.ADAPT_BLK != null ? AI.ADAPT_BLK : 0.35) * (opp - (AI.ADAPT_TH != null ? AI.ADAPT_TH : 0.8)) / 0.2;      // el rival está a punto de ganar: prioridad absoluta de frenarlo
  return A * a;
};
// actualiza el perfil histórico del humano al terminar una partida (media móvil)
AI.profileUpdate = function (prof, S, human) {
  const out = Object.assign({}, AI.DEFPROFILE, prof || {}); const ks = Object.keys(AI.DEFPROFILE);
  const cs = ks.map(k => AI.closeness(S, human, k)); if (S.over && S.over.winner === human && ks.includes(S.over.type)) cs[ks.indexOf(S.over.type)] += 1;
  const tot = cs.reduce((a, b) => a + b, 0) || 1;
  ks.forEach((k, i) => { out[k] = 0.7 * out[k] + 0.3 * (cs[i] / tot); });
  return out;
};

// valor tras aplicar m y completar la cadena de decisiones pendientes de p
function evalAfter(S, m, p, o) {
  const S2 = o.noClone ? S : cloneLite(S);
  PR.apply(S2, m);
  let depth = 0;
  while (!S2.over && S2.pend.length && depth < (o.chain != null ? o.chain : 4)) {
    const who = PR.who(S2); const mv = PR.moves(S2); if (!mv.length) break;
    const cand = sample(mv, o.sub || 8, o.rng);
    let best = null, bv = -2, nt = 0;
    for (const mm of cand) {
      const S3 = cloneLite(S2); PR.apply(S3, mm);
      let v = AI.value(S3, who, o.net) + (o.adapt ? AI.adjust(S3, who, o.adapt, who !== p ? null : o.prof) : 0);
      if (who !== p) v = -v; // el rival elige lo mejor para él
      if (v > bv + 1e-3) { bv = v; best = mm; nt = 1; }
      else if (o.tie && v > bv - 1e-3) { nt++; if (o.rng() * nt < 1) best = mm; } // (opcional) empate: al azar
    }
    PR.apply(S2, best); depth++;
  }
  return { v: AI.value(S2, p, o.net) + (o.adapt ? AI.adjust(S2, p, o.adapt, o.prof) : 0), S2 };
}
AI.evalAfter = evalAfter;

AI.LEVELS = {
  easy: { eps: 0.40, temp: 0.35, chain: 1, sub: 3, cap: 40, two: 0, adapt: 0, reply: 0 },
  medium: { eps: 0.07, temp: 0.08, chain: 3, sub: 6, cap: 70, two: 0, adapt: 0.5, reply: 2 },
  hard: { eps: 0.0, temp: 0, tieW: 0.003, chain: 4, sub: 8, cap: 120, two: 6, adapt: 1, reply: 4 }
};
// elección entre las mejores opciones según el valor aprendido: las equivalentes se reparten al azar (softmax con temperatura)
function pickTie(scored, w, rng) { // entre las opciones que la red valora igual (dentro de w) se elige al azar; el resto no compite
  const mx = scored[0].v; const c = scored.filter(x => x.v >= mx - w); return c[Math.floor(rng() * c.length)].m;
}
function pickSoft(scored, temp, rng) {
  const mx = scored[0].v; const ws = scored.map(s => Math.exp((s.v - mx) / temp));
  const tot = ws.reduce((a, b) => a + b, 0); let r = rng() * tot;
  for (let i = 0; i < scored.length; i++) { r -= ws[i]; if (r <= 0) return scored[i].m; }
  return scored[0].m;
}
// valor (para p) tras la mejor respuesta del rival a un estado en el que ya le toca a él
function replyValue(S2, p, o, rng) {
  const who = PR.who(S2); if (who === p) return null;
  const mv = PR.moves(S2); if (!mv.length) return null;
  const cand = sample(mv, 14, rng); let bestV = -9, bestS = null;
  for (const m of cand) { const r = evalAfter(S2, m, who, Object.assign({}, o, { chain: 2, sub: 4 })); // el rival elige lo mejor PARA ÉL (su propio valor)
    if (r.v > bestV) { bestV = r.v; bestS = r.S2; } }
  return bestS ? AI.value(bestS, p, o.net) : null;
}
// elige un movimiento para el jugador que debe decidir
AI.choose = function (S, level, opts) {
  opts = opts || {};
  const lv = typeof level === 'string' ? AI.LEVELS[level] : level;
  const rng = opts.rng || Math.random;
  const p = PR.who(S);
  let mv = PR.moves(S);
  if (mv.length === 1) return mv[0];
  if (rng() < lv.eps) return mv[Math.floor(rng() * mv.length)];
  const cand = sample(mv, lv.cap, rng);
  const o = { net: opts.net || AI.net, rng, chain: lv.chain, sub: lv.sub, adapt: opts.noAdapt ? 0 : (lv.adapt || 0), prof: opts.profile || null };
  const scored = cand.map(m => { const r = evalAfter(S, m, p, o); return { m, v: r.v, S2: r.S2 }; });
  scored.sort((a, b) => b.v - a.v);
  // respuesta del rival: las mejores candidatas se reevalúan suponiendo que el rival contesta lo mejor para él
  // (cubre forzar decisiones del rival, defender objetivos, no regalar jugadas). Todo con la misma red aprendida.
  if (lv.reply && S.np > 1) {
    const K = Math.min(lv.reply, scored.length);
    for (let i = 0; i < K; i++) { const t = scored[i]; const S2 = t.S2;
      if (S2.over || S2.pend.length || S2.cur === p) continue;
      const rv = replyValue(S2, p, o, rng); if (rv != null) t.v = 0.5 * t.v + 0.5 * rv; }
    scored.sort((a, b) => b.v - a.v);
  }
  // búsqueda de dos acciones propias (nivel difícil): en el menú principal
  if (lv.two && !S.pend.length && S.acts.n === 0 && scored.length > 1) {
    const top = scored.slice(0, lv.two);
    for (const t of top) {
      const r = evalAfter(S, t.m, p, o);
      const S2 = r.S2;
      if (S2.over || S2.cur !== p || S2.pend.length) { t.v2 = r.v; continue; }
      const mv2 = sample(PR.moves(S2), 60, rng); let bv = -2;
      for (const m2 of mv2) { const v = evalAfter(S2, m2, p, Object.assign({}, o, { chain: 3, sub: 5 })).v; if (v > bv) bv = v; }
      t.v2 = bv;
    }
    top.forEach(t => { t.w = t.v2 != null ? t.v2 : t.v; });
    top.sort((a, b) => b.w - a.w);
    return lv.temp > 0.05 ? pickSoft(top.map(t => ({ m: t.m, v: t.w })), lv.temp, rng) : pickTie(top.map(t => ({ m: t.m, v: t.w })), lv.tieW != null ? lv.tieW : 0.003, rng);
  }
  return lv.temp > 0.05 ? pickSoft(scored, lv.temp, rng) : pickTie(scored, lv.tieW != null ? lv.tieW : 0.003, rng);
};

/* ---------- serialización ---------- */
AI.exportNet = net => JSON.stringify({ W1: net.W1.map(r => r.map(x => +x.toFixed(5))), b1: net.b1.map(x => +x.toFixed(5)), W2: net.W2.map(x => +x.toFixed(5)), b2: +net.b2.toFixed(5), n: net.n || 0 });
AI.importNet = j => { const o = typeof j === 'string' ? JSON.parse(j) : j; return o; };
})(typeof window !== 'undefined' ? window : globalThis);
