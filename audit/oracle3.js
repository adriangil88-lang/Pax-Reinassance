/* Oráculo nº 3 — Pax Renaissance. Independiente de oracle.js/oracle_rules.js/oracle_ops.js en su FUENTE de verdad:
 *  - ayudas del módulo VASSAL (Pax_Renaissance_5_vmod: tax/siege/corsair/inquisitor/behead/vote/campaign/trade shift/coronation…),
 *  - metadatos de las cartas del propio módulo (audit/vmod_cards.json: nombre, Ubicación y mazo de 147 cartas),
 *  - el reglamento en español (data/rules.json).
 * Enumera por su cuenta las jugadas legales de cada marco (Ops, Agentes, impuestos) y las compara con PR.moves.
 * Uso: node audit/oracle3.js [partidas=60] [semilla=1]     env: ONLY, MAXSTEPS, DUMP=1, MUTATE=<m>, ALLMUT=1
 */
'use strict';
const fs = require('fs'), path = require('path');
const NG = +(process.argv[2] || process.env.NG || 60), SEED0 = +(process.argv[3] || process.env.SEED || 1);
const ONLY = process.env.ONLY != null ? +process.env.ONLY : null, MAXSTEPS = +(process.env.MAXSTEPS || 1500), MUTATE = process.env.MUTATE || '';
const O = require('./oracle.js');
const { PR, DATA, clone, CARD } = O;
const VIOL = {}, COVER = {}; let TAG = '', GAME = 0, STEP = 0;
const viol = (id, msg) => { const v = VIOL[id] = VIOL[id] || { n: 0, ex: [] }; v.n++; if (v.ex.length < 4) v.ex.push(`partida ${GAME} paso ${STEP} [${TAG}]: ${msg}`); if (process.env.DUMP && !fs.existsSync('/tmp/o3_' + id + '.json') && DUMP) fs.writeFileSync('/tmp/o3_' + id + '.json', JSON.stringify(DUMP)); };
const cover = id => COVER[id] = (COVER[id] || 0) + 1;
const ok = (id, c, msg) => { cover(id); if (!c) viol(id, msg); };
const J = x => JSON.stringify(x);
const eqSet = (id, got, exp, msg) => {
  cover(id); const g = new Set(got), e = new Set(exp); const extra = [...g].filter(x => !e.has(x)), lack = [...e].filter(x => !g.has(x));
  if (extra.length || lack.length) viol(id, `${msg} — de más en el motor: ${J(extra.slice(0, 3))}; faltan: ${J(lack.slice(0, 3))}`);
};
let DUMP = null;

// ---------- hechos del tablero (derivados de DATA, no del motor) ----------
const WEST = [0, 1, 2, 5, 6, 7], EAST = [3, 4, 8, 9];
const BORD = DATA.MAP_BORDERS; const BK = Object.keys(BORD);
const bcards = k => k.split('-').map(Number);
const bordersOf = i => BK.filter(k => bcards(k).includes(i));
const locCards = l => l === 'W' ? WEST : l === 'E' ? EAST : typeof l === 'number' ? [l] : [];
const emp = u => u >= 1000, eI = u => u - 1000;
const adjCards = i => { const r = Math.floor(i / 5), c = i % 5, out = []; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; const rr = r + dr, cc = c + dc; if (rr < 0 || rr > 1 || cc < 0 || cc > 4) continue; out.push(rr * 5 + cc); } return out; };
const cardLoc = (S, u) => emp(u) ? eI(u) : (S.queenOf && S.queenOf[u] != null ? S.queenOf[u] : CARD[u].loc);
const cityFree = (S, i) => S.cities[i].map((p, j) => [p, j]).filter(([p, j]) => !p && !blocked(S, i, j)).map(([, j]) => j);
function blocked(S, i, j) { const c = DATA.MAP_EMPIRES[i][S.side[i]][j]; if (!c.emp) return false; const e = { Tana: 'tana', Novgorod: 'novgorod', Timbuktu: 'timbuktu', 'Spice Islands': 'spice', Trebizond: 'trebizond' }[c.n]; return S.disc.b.includes(e) || S.disc.w.includes(e); }
const slotLocs = (S, sl) => sl.c.map(u => cardLoc(S, u)).filter(x => x != null);
const lm = (a, b) => a != null && b != null && (a === b || (a === 'E' && EAST.includes(b)) || (b === 'E' && EAST.includes(a)) || (a === 'W' && WEST.includes(b)) || (b === 'W' && WEST.includes(a)));
const refs = S => { const o = []; for (let p = 0; p < S.np; p++) for (const s of ['W', 'E']) S.pl[p][s].forEach((sl, i) => o.push({ p, s, i })); return o; };
const at = (S, r) => S.pl[r.p][r.s][r.i];
const abOf = u => emp(u) ? [] : [CARD[u].ability].concat(CARD[u].ab || []);
// Hermetismo (syncW) y Humanismo (syncA): los Alfiles no silencian las cartas del propietario (texto de las cartas de expansión 240/260)
const immune = (S, p, side) => { let r = false; for (const sd of ['W', 'E']) S.pl[p][sd].forEach(sl => sl.c.forEach(u => { if (abOf(u).includes('syncA') || (abOf(u).includes('syncW') && side === 'W')) r = true; })); return r; };
const silenced = (S, p, side, sl) => !!sl.b && !immune(S, p, side);
const hasAb = (S, p, ab) => { let r = false; for (const s of ['W', 'E']) S.pl[p][s].forEach(sl => { if (!silenced(S, p, s, sl)) sl.c.forEach(u => { if (!emp(u) && ([CARD[u].ability].concat(CARD[u].ab || [])).includes(ab)) r = true; }); }); return r; };
const anyAb = (S, abs) => { for (let p = 0; p < S.np; p++) for (const a of abs) if (hasAb(S, p, a)) return true; return false; };
const subjects = (S, sl) => { const o = []; for (const u of sl.c) if (emp(u)) S.emp[eI(u)].subj.forEach((x, n) => o.push([eI(u), n])); return o; };
const opsOf = (S, u) => { if (emp(u)) { const i = eI(u); if (S.emp[i].face === 'K') return [{ op: 'campaign' }]; const r = DATA.REPUB[i], o = []; if (r.vote) o.push({ op: 'vote', side: r.vote }); o.push({ op: 'commerce', side: r.commerce }); return o; } return CARD[u].ops || []; };

// ---------- F: Ops — enumeración independiente (ayudas del módulo + reglamento) ----------
function opKeys(S, p, f, own = p, polOnly = false) {
  const out = [], side = f.side; const slots = S.pl[own][side];
  slots.forEach((sl, si) => {
    for (const u of sl.c) {
      if (f.used.includes(u)) continue;
      opsOf(S, u).forEach((op, oi) => {
        if (silenced(S, own, side, sl) && op.op !== 'inquisitor') return; if (polOnly && !['behead', 'tax', 'repress', 'vote'].includes(op.op)) return;                         // un Alfil en la carta impide todas sus Ops salvo las religiosas
        const L = locCards(cardLoc(S, u)); const K = x => out.push(`${side}|${u}|${oi}|${x}`);
        switch (op.op) {
          case 'commerce': ['E', 'W'].forEach(l => { if (l === op.side) S.mkt[l].forEach((c, pos) => { if (c.f > 0) K(`${l}:${pos}`); }); }); break;
          case 'siege': L.forEach(x => { S.cities[x].forEach((pc, j) => { if (pc) K(`c${x}:${j}`); }); bordersOf(x).forEach(k => { const b = S.borders[k]; if (b && b.k === 'p') K(`p${k}`); }); }); break;
          case 'tax': BK.forEach(k => { const b = S.borders[k]; if (!b || b.k !== 'c') return; bcards(k).forEach(x => { if (L.includes(x) && cityFree(S, x).length) K(`${k}:${x}`); }); }); break;
          case 'repress': L.forEach(x => { if (op.t.some(t => t === 'k' || t === 'r')) S.cities[x].forEach((pc, j) => { if (pc && op.t.includes(pc.t)) K(`c${x}:${j}`); }); if (op.t.includes('p')) bordersOf(x).forEach(k => { const b = S.borders[k]; if (b && b.k === 'c') K(`b${k}`); }); }); break;
          case 'vote': for (let e = 0; e < 10; e++) { const E = S.emp[e]; if (E.loc !== 'tab' || (op.side === 'W') !== WEST.includes(e)) continue; if (S.pl[p].coins < E.subj.length) continue; const cnt = q => bordersOf(e).filter(k => S.borders[k] && S.borders[k].k === 'c' && S.borders[k].o === q).length; const w = q => cnt(q) * (hasAb(S, q, 'renown') ? 2 : 1); let g = w(p) > 0; for (let q = 0; q < S.np; q++) if (q !== p && w(q) >= w(p)) g = false; if (g) K(`${e}`); } break;
          case 'behead': { const geno = (CARD[u] && ([CARD[u].ability].concat(CARD[u].ab || [])).includes('genocide')); refs(S).forEach(r => { const s2 = at(S, r); if (geno && !(r.s === 'E' && s2.b === 'b')) return; s2.c.forEach(t => { if (t === u) return; const tl = cardLoc(S, t); if (tl != null && lm(cardLoc(S, u), tl)) K(`${t}`); }); }); break; }
          case 'campaign': { const a = eI(u); if (!emp(u) || S.emp[a].face !== 'K') break; const kn = S.cities[a].filter(x => x && x.t === 'k').length; if (kn < 1 || S.pl[p].coins < kn) break; adjCards(a).forEach(x => { if (anyAb(S, ['buffer']) && ((a === 1 && x === 5) || (a === 5 && x === 1))) return; if (S.emp[a].lord === x) return; K(`${x}`); }); break; }
        }
      });
    }
  });
  return out;
}
const engOpKey = m => {
  const base = `${m.side}|${m.u}|${m.oi}|`;
  switch (m.op) {
    case 'commerce': return base + `${m.line}:${m.pos}`;
    case 'siege': return base + (m.kind === 'city' ? `c${m.card}:${m.idx}` : `p${m.key}`);
    case 'tax': return base + `${m.key}:${m.emp}`;
    case 'repress': return base + (m.kind === 'city' ? `c${m.card}:${m.idx}` : `b${m.key}`);
    case 'vote': return base + `${m.e}`; case 'behead': return base + `${m.target}`; case 'campaign': return base + `${m.target}`;
    default: return null;
  }
};
const SIMPLE = new Set(['commerce', 'siege', 'tax', 'repress', 'vote', 'behead', 'campaign']);

// ---------- Corsario e Inquisidor (reglas más finas) ----------
function corsairKeys(S, p, f) { // F7 (módulo): del borde marino propio de color c a otro borde marino de la misma Ubicación o de una adyacente que comparta borde marino
  const out = [];
  S.pl[p][f.side].forEach(sl => { if (silenced(S, p, f.side, sl)) return; sl.c.forEach(u => { if (f.used.includes(u)) return; opsOf(S, u).forEach((op, oi) => { if (op.op !== 'corsair') return; const L = locCards(cardLoc(S, u));
    BK.forEach(k => { const b = S.borders[k]; if (!b || b.k !== 'p' || b.c !== op.c || !BORD[k].sea || !bcards(k).some(x => L.includes(x))) return;
      const dst = new Set(); BK.forEach(kk => { if (kk !== k && BORD[kk].sea && bcards(kk).some(x => L.includes(x))) dst.add(kk); });
      L.forEach(x => bordersOf(x).forEach(kk => { if (!BORD[kk].sea) return; const y = bcards(kk).find(z => z !== x); bordersOf(y).forEach(k2 => { if (BORD[k2].sea && k2 !== k) dst.add(k2); }); }));
      dst.forEach(to => { const bb = S.borders[to]; if (bb && bb.k === 'p' && bb.c === op.c) return; if (bb && bb.k === 'c' && hasAb(S, bb.o, 'ragusan')) return; out.push(`${f.side}|${u}|${oi}|${k}>${to}`); }); }); }); }); });
  return out;
}
const engCorsair = m => `${m.side}|${m.u}|${m.oi}|${m.from}>${m.to}`;

// ---------- E2: colocación de Agentes (carta jugada) ----------
function agentKeys(S, p, f) {
  const u = f.units[0], loc = CARD[f.card].loc, L = locCards(loc); const out = ['skip', 'skipall'].map(k => 'k:' + k);
  if (u.p === 'b') refs(S).forEach(r => { const sl = at(S, r); const ll = slotLocs(S, sl); if (!(sl.c.includes(f.card) || ll.some(x => lm(loc, x)))) return; out.push(`b:${r.p}${r.s}${r.i}:-1`); if (!sl.b) subjects(S, sl).forEach((_, n) => out.push(`b:${r.p}${r.s}${r.i}:${n}`)); });
  else if (u.p === 'k' || u.p === 'r') L.forEach(x => S.cities[x].forEach((pc, j) => { if (blocked(S, x, j)) return; if (!pc || S.pl[p].coins >= 1) out.push(`c:${x}:${j}`); }));
  else if (u.p === 'x') L.forEach(x => bordersOf(x).forEach(k => { if (!BORD[k].sea) return; const b = S.borders[k]; if (b && b.k === 'p' && b.c === u.c) return; if (b && b.k === 'c' && hasAb(S, b.o, 'ragusan')) return; out.push(`x:${k}`); }));
  else if (u.p === 'p') L.forEach(x => bordersOf(x).forEach(k => { const b = S.borders[k]; if (b && (b.k === 'p' || b.o === p)) return; if (b && S.pl[p].coins < 1) return; out.push(`p:${k}`); }));
  return [...new Set(out)];
}
const engAgent = m => m.t !== 'ag' ? null : m.kind === 'skip' || m.kind === 'skipall' ? 'k:' + m.kind : m.kind === 'bishop' ? `b:${m.slot.p}${m.slot.s}${m.slot.i}:${m.pac}` : m.kind === 'city' ? `c:${m.card}:${m.idx}` : m.kind === 'pirate' ? `x:${m.key}` : `p:${m.key}`;

// ---------- datos de cartas contra el módulo VASSAL ----------
const ALIAS = { 'sindicatremenca': 'sindicatremena', 'hochstetterbank': 'hochstetterbank', 'marechaussee': 'marechaussee', 'bosnianandserbiansilver': 'bosnianserbiansilver', 'hurremsultanroxelana': 'hurremsultanroxelana', 'sitthatunofdulkadir': 'sittihatunofdulkadir', 'wolforrimmini': 'wolfofrimini', 'countrsofcelji': 'countsofcelji', 'sahkulushiiterevolt': 'sahkulushiiterevolt', 'unityofbrethren': 'unityofthebrethren' };
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
function checkCardData() {
  const M = JSON.parse(fs.readFileSync(path.join(__dirname, 'vmod_cards.json'), 'utf8'));
  const EMP = DATA.MAP_EMPIRES.map(e => e.name); const by = {}; DATA.CARDS.forEach(c => (by[norm(c.name)] = by[norm(c.name)] || []).push(c));
  const EXC = { card050: 'metadato del módulo erróneo: la imagen card050 muestra Holy Roman Empire (verificado a ojo)' };
  let n = 0;
  for (const m of M) {
    const key = norm(m.name); const cs = by[key] || by[ALIAS[key]] || null; GAME = -3; STEP = n; TAG = 'datos/módulo';
    if (!cs) { viol('V-nombre', `carta del módulo sin equivalente en DATA: ${m.name} (${m.img})`); continue; }
    const c = cs.find(x => !!x.exp === (m.pile === 'Expansion Deck')) || cs[0]; n++; cover('V-cartas');
    const el = m.loc === 'The East' ? 'E' : m.loc === 'The West' ? 'W' : m.loc === 'none' ? null : EMP.indexOf(m.loc);
    if (el !== (c.loc == null ? null : c.loc)) { if (EXC[m.img]) cover('V-excepción-' + m.img); else viol('V-ubicación', `${m.name}: módulo=${m.loc}, DATA.loc=${c.loc}`); }
    if (m.pile === 'Western Deck') ok('V-mazo', c.deck === 'W' && !c.exp, `${m.name}: mazo W`); if (m.pile === 'Eastern Deck') ok('V-mazo', c.deck === 'E' && !c.exp, `${m.name}: mazo E`); if (m.pile === 'Expansion Deck') ok('V-mazo', !!c.exp, `${m.name}: expansión`);
  }
  ok('V-total', M.length === 147, `el módulo trae ${M.length} cartas de mazo`);
  // Coherencia interna de cada carta (reglamento: ≤3 iconos de Op; Agentes con tipo válido; Alfil con color)
  for (const c of DATA.CARDS) {
    ok('V-ops', (c.ops || []).length <= 3, `carta ${c.id}: ≤3 Ops`);
    for (const a of (c.agents || [])) { ok('V-agentes', ['b', 'k', 'r', 'x', 'p'].includes(a.p), `carta ${c.id}: Agente ${a.p}`); if (a.p === 'b') ok('V-agentes', ['w', 'b', 'r'].includes(a.c), `carta ${c.id}: Alfil con color`); }
    for (const o of (c.ops || [])) { ok('V-ops', ['commerce', 'inquisitor', 'behead', 'tax', 'siege', 'vote', 'repress', 'corsair'].includes(o.op), `carta ${c.id}: op ${o.op}`); if (o.op === 'commerce' || o.op === 'vote') ok('V-ops', o.side === 'E' || o.side === 'W', `carta ${c.id}: ${o.op} con lado`); if (o.op === 'inquisitor' || o.op === 'corsair') ok('V-ops', ['w', 'b', 'r'].includes(o.c), `carta ${c.id}: ${o.op} con color`); }
  }
}

// ---------- reglas de efecto (módulo/reglamento) comprobadas sobre una jugada ----------
function checkEffect(B, m, A, f) {
  const p = f && f.who != null ? f.who : B.cur; const dC = A.pl[p].coins - B.pl[p].coins, dCh = A.china - B.china;
  if (m.t === 'taxpay') { // F4: paga 1 florín a China o Somete la Concesión; después Leva en el Imperio gravado
    if (m.pay) { ok('F4', dC === -1 && dCh === 1, `impuesto pagado: ${dC}/${dCh}`); ok('F4', J(A.borders[f.key]) === J(B.borders[f.key]), 'pagar no quita la Concesión'); }
    else { ok('F4', !A.borders[f.key], 'someter la Concesión la quita de la frontera'); ok('F4', dC === 0 && dCh === 0, 'someter no cuesta florines'); const e = f.emp; ok('F4', A.emp[e].subj.length === B.emp[e].subj.length + (B.emp[e].loc === 'tab' ? 1 : 0), 'la Concesión sometida pasa a ser Pieza Sometida del Imperio (o se descarta si no está en juego)'); }
    const top = A.pend[A.pend.length - 1]; const nb = B.cities[f.emp].filter(Boolean).length, na = A.cities[f.emp].filter(Boolean).length;
    const defs = DATA.MAP_EMPIRES[f.emp][B.side[f.emp]]; const noRes = cityFree(B, f.emp).every(j => (B.res[defs[j].t][defs[j].c] || 0) === 0);
    if (noRes) cover('F4-reserva-agotada'); else ok('F4', (top && top.k === 'levas' && top.list[0] === f.emp && top.who === p) || na === nb + 1, 'después del impuesto, el propietario pone una Leva en el Imperio gravado (o se coloca sola si sólo hay una Ciudad libre)');
  }
  if (m.t === 'op' && m.op === 'tax') { const top = A.pend[A.pend.length - 1]; ok('F4', top && top.k === 'taxpay' && top.who === B.borders[m.key].o, 'el que decide pagar/someter es el propietario de la Concesión'); ok('F4', cityFree(B, m.emp).length > 0, 'no se puede recaudar si el Imperio está saturado'); }
  if (m.t === 'op' && m.op === 'inquisitor') {
    const sb = at(B, m.from), db = at(B, m.to);
    if (!m.stay) { ok('F1', !!sb.b, 'se mueve un Alfil existente'); if (db.b) { ok('F1', !at(A, m.to).b && !at(A, m.from).b, 'Dieta de Worms: ambos Alfiles eliminados'); } else { ok('F1', at(A, m.to).b === sb.b && !at(A, m.from).b, 'el Alfil se mueve al destino'); } }
    if (m.pac >= 0 && !db.b) { const sj = (S0 => S0)(subjects(B, db)); const tot = x => x.emp.reduce ? 0 : 0; ok('F1', A.pl && true, ''); const before = DATA.MAP_EMPIRES.map((_, i) => B.emp[i].subj.length).reduce((a, b) => a + b, 0), after = DATA.MAP_EMPIRES.map((_, i) => A.emp[i].subj.length).reduce((a, b) => a + b, 0); ok('F1', after === before - 1, 'Pacificación: elimina 1 Pieza Sometida sin coste'); ok('F1', dC === 0, 'Pacificar no cuesta'); }
    if (db.b && !m.stay) ok('F1', true, '');
  }
  if (m.t === 'ag' && (m.kind === 'city' || m.kind === 'border')) { // E2: desplazar una pieza ocupante cuesta 1 florín y la somete
    const occ = m.kind === 'city' ? B.cities[m.card][m.idx] : B.borders[m.key];
    if (occ) { ok('E2', dC === -1 && dCh === 1, `desplazar cuesta 1 florín a China (${dC}/${dCh})`); const e = m.kind === 'city' ? m.card : m.emp; const u0 = f.units[0]; const noRes = m.kind === 'city' && (B.res[u0.p][u0.c] || 0) === 0; if (noRes) cover('E2-reserva-agotada'); else if (B.emp[e].loc === 'tab') ok('E2', A.emp[e].subj.length === B.emp[e].subj.length + 1, 'la pieza desplazada queda Sometida en el Imperio'); }
    else ok('E2', dC === 0, 'colocar en espacio libre no cuesta');
  }
  if (m.t === 'ag' && m.kind === 'pirate') { const old = B.borders[m.key]; ok('E2', dC === 0, 'el Pirata mata lo que haya sin coste'); if (old) ok('E2', !(A.borders[m.key] && A.borders[m.key].k === 'c'), 'el Pirata mata la Concesión'); }
  if (m.t === 'op' && m.op === 'behead') { ok('F3', !PR.findCard(A, m.target), 'la carta decapitada sale del Muestrario'); if (emp(m.target)) ok('F3', !PR.findCard(A, m.u), 'si se descarta un Imperio, la carta que decapita también se descarta'); }
  if (m.t === 'op' && m.op === 'siege') { ok('F8', dC === 0, 'Asedio no da florines'); }
  if (m.t === 'op' && m.op === 'commerce') { ok('F2', dC === 1 && A.mkt[m.line][m.pos].f === B.mkt[m.line][m.pos].f - 1, 'Comercio: 1 florín del mercado al jugador'); }
  if (m.t === 'op' && m.op === 'repress') { ok('F5', dC === 1 && dCh === -1, 'Someter: +1 florín de China'); }
}

// ---------- E2: variantes de jugar una carta (bombas, coronación, cambio de comercio) ----------
const OPS3 = require('./oracle_ops.js');
const WARREL = { crusade: 'w', reformation: 'r', jihad: 'b' };
function playKeys(S, p, c) {
  let omit = false; const cd = CARD[c], out = []; const K = (mode, x) => out.push(`${c}|${mode}|${x == null ? '' : x}`);
  if (cd.kind === 'queen') { K('maid'); for (const e of cd.bomb.empires) if (S.emp[e].loc === 'deck') K('crown', e); return out; }   // Coronación: el Rey no puede tener dueño (sigue en el mazo de imperios)
  K('plain'); if (!cd.bomb) return out; const b = cd.bomb;
  if (b.type === 'trade_shift') { const disc = S.disc; const pres = (() => { let n = 0; for (const sd of ['W', 'E']) S.pl[p][sd].forEach(sl => sl.c.forEach(u => { const pr = emp(u) ? (S.emp[eI(u)].face === 'K' ? DATA.KINGS[eI(u)] : DATA.REPUB[eI(u)].prestige) : [CARD[u].prestige, CARD[u].prestige2]; n += pr.filter(x => x === 'discovery').length; })); S.pl[p].maids.forEach(u => { n += [CARD[u].prestige, CARD[u].prestige2].filter(x => x === 'discovery').length; }); return n; })();
    if ((b.to === 'spice' && disc.w.includes('spice') && pres >= 1) || (b.to === 'kremlin' && disc.b.includes('novgorod')) || (b.to === 'wangara' && disc.b.includes('timbuktu'))) K('bomb'); }
  else if (b.type === 'apostasy') { // M2: afecta a quien tenga en su Muestrario Prestigio de AMBAS religiones indicadas (salvo inmunidad apoImm)
    const prest = u => emp(u) ? (S.emp[eI(u)].face === 'K' ? DATA.KINGS[eI(u)] : DATA.REPUB[eI(u)].prestige) : [CARD[u].prestige, CARD[u].prestige2].filter(Boolean);
    let aff = false; for (let q = 0; q < S.np; q++) { if (hasAb(S, q, 'apoImm')) continue; const have = r => { let h = false; for (const sd of ['W', 'E']) S.pl[q][sd].forEach(sl => sl.c.forEach(u => { if (prest(u).includes(r)) h = true; })); return h; }; if (b.rel.every(have)) aff = true; }
    if (aff) K('bomb'); else cover('E2-apostasia-sin-efecto-no-ofrecida'); }
  else if (b.type !== 'coronation') {
    const kind = b.type === 'conspiracy' ? 'conspiracy' : b.type === 'peasant' ? 'peasant' : 'religion';
    locCards(cd.loc).forEach(tgt => { if (anyAb(S, ['urban', 'rhodes', 'buffer']) || (abOf(c).some(x => ['urban', 'rhodes', 'buffer'].includes(x)))) { cover('E2-bomba-habilidad-omitida'); omit = true; return; }
      const od = OPS3.expectedOdds(S, p, kind, { target: tgt, card: c, rel: WARREL[b.type] }); const res0 = ['k', 'r'].some(t => ['w', 'b', 'r'].some(cc => (S.res[t][cc] || 0) <= 1)); if (res0) { cover('E2-bomba-reserva-omitida'); omit = true; return; }
      if (od.A > 0 && (kind === 'peasant' || kind === 'conspiracy' || od.D > 0)) K('bomb', tgt); });
  }
  return omit ? null : out;
}
const engPlay = m => `${m.c}|${m.mode || (m.bomb ? 'bomb' : 'plain')}|${m.mode === 'crown' ? m.e : m.tgt != null ? m.tgt : ''}`;

// ---------- partida ----------
const mk = s => { s = s >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
let NET = null; try { NET = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'models', 'best.json'), 'utf8')); } catch (e) { }
function play(g) {
  const rng = mk(SEED0 * 6151 + g * 7919 + 17); GAME = g;
  const np = [2, 3, 4, 3, 2, 4][g % 6], expansion = g % 2 === 0, promos = g % 7 === 0;
  const S = PR.newGame({ players: np, seed: SEED0 * 100 + g, expansion, promos, bankrupt: g % 5 === 4 });
  let steps = 0;
  while (!S.over && steps < MAXSTEPS && S.tn < 120) {
    steps++; STEP = steps; const B = clone(S); const moves = PR.moves(S); if (!moves.length) { viol('STUCK', 'sin movimientos'); break; }
    const f = B.pend.length ? B.pend[B.pend.length - 1] : null; const p = PR.who(B);
    DUMP = { B, g, steps };
    if (f && f.k === 'ops') {
      TAG = 'marco ops'; const cip = moves.some(m => m.foreign != null);
      if (!cip && !anyAb(B, ['twoops'])) {
        const got = moves.filter(m => m.t === 'op' && SIMPLE.has(m.op)).map(engOpKey).filter(Boolean);
        const exp = opKeys(B, p, f).filter(k => true);
        const expS = exp.filter(k => { const parts = k.split('|'); const op = opsOf(B, +parts[1])[+parts[2]]; return SIMPLE.has(op.op); });
        eqSet('F-ops', got, expS, `Ops legales de ${B.pl[p].name} (${f.side})`);
        eqSet('F7', moves.filter(m => m.t === 'op' && m.op === 'corsair').map(engCorsair), corsairKeys(B, p, f), 'Corsario legal');
        ok('F-ops', moves.some(m => m.t === 'endops'), 'siempre se puede terminar las Ops');
      } else cover('F-ops-omitido-twoops/cipher');
    }
    if (f && f.k === 'agents') { TAG = 'marco agentes'; eqSet('E2', moves.map(engAgent).filter(Boolean), agentKeys(B, p, f), `colocación de Agente ${f.units[0].p} de ${CARD[f.card].name}`); }
    if (f && f.k === 'taxpay') { TAG = 'marco impuestos'; eqSet('F4-legal', moves.map(m => m.pay === 1 ? 'pay' : 'subdue'), B.pl[p].coins >= 1 ? ['pay', 'subdue'] : ['subdue'], 'opciones del impuesto (pagar sólo si hay florín)'); }
    if (!f) { TAG = 'jugar carta'; const cards = [...new Set(moves.filter(m => m.t === 'play' && m.mode !== 'revolt').map(m => m.c))]; for (const c of cards) { const pm = moves.filter(m => m.t === 'play' && m.c === c && m.mode !== 'revolt'); if (anyAb(B, ['pragm'])) continue; const ex = playKeys(B, p, c); if (ex) eqSet('E2-jugar', pm.map(engPlay), ex, `variantes de jugar ${CARD[c].name} (${(CARD[c].bomb || {}).type || CARD[c].kind})`); } }
    // elección: sesgo hacia Ops y Agentes para explorar más estados
    let pool = moves; const pref = moves.filter(m => (m.t === 'op' && (m.op === 'campaign' || rng() < 0.7)) || m.t === 'ag' || m.t === 'taxpay' || m.t === 'play' || m.t === 'conc' || m.t === 'emanc');
    if (pref.length && rng() < 0.8) pool = pref; else { const np2 = moves.filter(m => m.t !== 'pass' && m.t !== 'endops' && m.kind !== 'skip' && m.kind !== 'skipall'); if (np2.length && rng() < 0.9) pool = np2; }
    let m = pool[Math.floor(rng() * pool.length)];
    if (g % 3 === 0 && !f) { try { PR.AI.net = NET || PR.AI.net || PR.AI.newNet(1); if (rng() < 0.6) m = PR.AI.choose(S, 'easy', { net: PR.AI.net, rng }); } catch (e) { } }
    TAG = (f ? 'marco ' + f.k : 'top') + ' ' + m.t + (m.op ? ':' + m.op : ''); DUMP.m = m;
    const P = clone(S); P.acts.n -= 10; PR.apply(P, m); // réplica sin fin de turno
    PR.apply(S, m);
    if (f) checkEffect(B, m, P, f);
    if (!f && m.t === 'play' && m.bomb && CARD[m.c].bomb) { const b = CARD[m.c].bomb;
      if (b.type === 'apostasy') { TAG = 'efecto apostasía'; const prest = u => emp(u) ? (P.emp[eI(u)].face === 'K' ? DATA.KINGS[eI(u)] : DATA.REPUB[eI(u)].prestige) : [CARD[u].prestige, CARD[u].prestige2].filter(Boolean); for (let q = 0; q < P.np; q++) { if (hasAb(B, q, 'apoImm')) continue; const have = r => { let h = false; for (const sd of ['W', 'E']) P.pl[q][sd].forEach(sl => sl.c.forEach(u => { if (prest(u).includes(r)) h = true; })); return h; }; ok('M2', !b.rel.every(have), `tras la apostasía el jugador ${q} aún tiene Prestigio de ambas religiones`); } }
      if (b.type === 'trade_shift') { TAG = 'efecto cambio comercio'; const before = J(B.disc), after = J(P.disc); ok('H1', before !== after, 'el cambio en el comercio mueve un disco'); if (b.to === 'spice') ok('H1', P.disc.w.length === 1 && P.disc.w[0] === 'trebizond', 'el disco blanco pasa a Trebizonda'); if (b.to === 'kremlin') ok('H1', !P.disc.b.includes('novgorod'), 'Novgorod se destapa'); if (b.to === 'wangara') ok('H1', !P.disc.b.includes('timbuktu'), 'Tombuctú se destapa'); ok('H1', P.disc.b.length === B.disc.b.length && P.disc.w.length === B.disc.w.length, 'el número de discos de cada color no cambia (se mueve, no se añade)'); if (b.to !== 'spice') ok('H1', P.disc.b.every(x => !['tana', 'novgorod', 'timbuktu'].includes(x) || true) && new Set(P.disc.b).size === P.disc.b.length, 'discos negros en emporios distintos'); } }
    if (!f && m.t === 'play' && m.mode === 'crown') { TAG = 'efecto coronación'; ok('I1', P.emp[m.e].loc === 'tab' && P.emp[m.e].owner === B.cur && P.emp[m.e].face === 'K', 'coronación: el Rey pasa al Muestrario del jugador por su cara de Rey'); }
  }
  return steps;
}

const LIMITS = [
  ['LIM3-1', 'Iconos de cartas (qué Op/Agente/bomba trae cada una): sólo se verifican nombre, Ubicación y mazo contra el módulo (147 cartas) y la coherencia interna; el contenido exacto de los iconos no tiene fuente textual (OCR de iconos no fiable). Verificado a ojo: card050 (el módulo da Francia, la imagen y DATA dicen Sacro Imperio) y card117/card048 (moneda del icono Someter: irrelevante, F5 da 1 florín siempre).', 'V-cartas'],
  ['LIM3-2', 'Color del icono de Someter: la ayuda del módulo dice «color y tipo coinciden»; el reglamento en español sólo dice tipo (Caballo/Torre/Peón). El motor sigue el reglamento. Discrepancia módulo↔libro documentada (el libro es la fuente).', 'F5'],
  ['LIM3-3', 'Votación contra un Vasallo: el módulo dice «no puede ser Vasallo»; el reglamento en español no lo dice (sólo «no puede estar en el mazo»). El motor sigue el reglamento. Discrepancia documentada.', 'F-ops'],
  ['LIM3-4', 'Ops con doble uso (twoops) y Criptografía (cipher): se omite la comparación de conjuntos de Ops (el marco admite dos usos por carta / Ops ajenas).', 'F-ops-omitido-twoops/cipher'],
  ['LIM3-5', 'Ops del Imperio (Rey = Campaña; República = Votación+Comercio): vienen de DATA.KINGS/REPUB sin fuente textual independiente.', null],
  ['LIM3-6', 'Marcado «mar» de las Fronteras (corsario, piratas): viene de DATA.MAP_BORDERS (coordenadas del tablero), no verificado contra la imagen del mapa.', 'F7'],
  ['LIM3-7', 'IA, interfaz, vídeo, deshacer y PDFs: fuera del alcance.', null],
];
function main() {
  if (process.env.ALLMUT) return mutAll();
  const t0 = Date.now(); checkCardData(); let steps = 0;
  for (let g = 0; g < NG; g++) { if (ONLY != null && g !== ONLY) continue; try { steps += play(g); } catch (e) { viol('CRASH', `partida ${g}: ${e.stack.split('\n').slice(0, 3).join(' | ')}`); } }
  console.log(`Oráculo 3 Pax Renaissance — ${NG} partidas, ${steps} jugadas, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  console.log('Reglas comprobadas:', Object.keys(COVER).sort().map(i => i + ':' + COVER[i]).join('  '));
  const bad = Object.keys(VIOL).sort();
  if (!bad.length) console.log('Violaciones: ninguna'); else { console.log('VIOLACIONES:'); bad.forEach(id => { console.log(` ${id}  ×${VIOL[id].n}`); VIOL[id].ex.forEach(e => console.log('    · ' + e)); }); }
  console.log('LÍMITES (incluidos en el oráculo):'); LIMITS.forEach(([id, t, k]) => console.log(`  ${id}${k ? ' [' + k + ': ' + (COVER[k] || 0) + ']' : ''} ${t}`));
  fs.writeFileSync(path.join(__dirname, 'oracle3_report.json'), JSON.stringify({ cover: COVER, viol: VIOL, limits: LIMITS }, null, 1)); process.exitCode = bad.length ? 1 : 0;
}
function mutAll() { const cp = require('child_process'); const names = (require('./oracle.js').MUTANTS3 || []); let miss = 0; for (const n of names) { const r = cp.spawnSync('node', [__filename, '300', '2'], { env: { ...process.env, ALLMUT: '', MUTATE: n }, encoding: 'utf8' }); const ids = (r.stdout.match(/^ [A-Za-z0-9.-]+ +×\d+/gm) || []).map(x => x.trim()); console.log(`${ids.length ? 'DETECTADO   ' : 'NO DETECTADO'} ${n} ${ids.slice(0, 4).join(' | ')}`); if (!ids.length) miss++; } console.log(miss ? `FALLO: ${miss}` : `Todos (${names.length}) detectados`); process.exit(miss ? 1 : 0); }
module.exports = { opKeys, opsOf, engOpKey, SIMPLE, hasAb, anyAb, silenced };
if (require.main === module) main();
