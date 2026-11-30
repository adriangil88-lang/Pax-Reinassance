/* Pax Renaissance — interfaz */
(function () {
'use strict';
const PR = window.PR, D = window.DATA, ES = PR.ES;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const BCOL = ['#e8892b', '#f2cf2b', '#4d8be0', '#4cb06a'];
const BNAME = ['fugger', 'medici', 'coeur', 'marchionni'];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let G = null; // {S, mode, level, me, rec, shown, hl, focus, hov}
let worker = null, workerBusy = false, pending = {}, reqId = 1;
let view = { x: 0, y: 0, k: 1, fit: 1 };

/* ================= Worker IA ================= */
function startWorker() {
  try { worker = new Worker('js/ai-worker.js'); } catch (e) { worker = null; return; }
  worker.onmessage = e => { const m = e.data; if (pending[m.id]) { pending[m.id](m); delete pending[m.id]; } };
  worker.onerror = () => { worker = null; };
  loadNet().then(net => { if (worker) worker.postMessage({ cmd: 'net', net }); PR.AI.net = net; });
}
function callWorker(msg) { return new Promise(res => { const id = reqId++; pending[id] = res; worker.postMessage(Object.assign({ id }, msg)); }); }
async function loadNet() {
  let base = null;
  try { const r = await fetch('models/best.json'); base = await r.json(); } catch (e) { }
  try { const s = localStorage.getItem('pr_net_v1'); if (s) { const n = JSON.parse(s); if (n && n.W1 && n.W1.length === PR.AI.NH) return n; } } catch (e) { }
  return base || PR.AI.newNet(1);
}
function getProfile() { try { return JSON.parse(localStorage.getItem('pr_profile') || 'null'); } catch (e) { return null; } }
async function aiChoose() {
  const S = G.S;
  const lv = G.level;
  if (worker) { const r = await callWorker({ cmd: 'move', state: S, level: lv, profile: getProfile() }); return r.move; }
  await new Promise(r => setTimeout(r, 30));
  return PR.AI.choose(S, lv, { profile: getProfile() });
}

/* ================= Inicio ================= */
function initHome() {
  const banks = $('#banks'); banks.innerHTML = '';
  D.BANKS.forEach((b, i) => { const d = document.createElement('div'); d.className = 'bank' + (i === 0 ? ' on' : ''); d.dataset.i = i; d.innerHTML = `<i style="background:${b.color}"></i>${b.name}`; d.onclick = () => { $$('.bank').forEach(x => x.classList.remove('on')); d.classList.add('on'); }; banks.appendChild(d); });
  $$('input[name=mode]').forEach(r => r.onchange = () => { $('#fsLevel').style.display = $('input[name=mode]:checked').value === 'ai' ? '' : 'none'; const nn = $('input[name=mode]:checked').value === 'net'; $$('input[name=np]').forEach(x => { if (x.value !== '2') x.closest('label').style.display = nn ? 'none' : ''; else if (nn) x.checked = true; }); });
  $('#setup').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); if (f.get('mode') === 'net') { netStart({ bank: +($('.bank.on').dataset.i), expansion: !!f.get('exp'), promos: !!f.get('promo'), bankrupt: !!f.get('bk'), hc: +f.get('hc') || 0, fb: !!f.get('fb') }); return; } newGame({ mode: f.get('mode'), level: f.get('level'), np: +f.get('np'), bank: +($('.bank.on').dataset.i), expansion: !!f.get('exp'), promos: !!f.get('promo'), bankrupt: !!f.get('bk'), hc: +f.get('hc') || 0, fb: !!f.get('fb') }); };
  $('#btnRules').onclick = () => showRules(); $('#btnBrain').onclick = showBrain; $('#btnTut').onclick = showTutorial;
  const sv = loadSave();
  if (sv) { const r = $('#resume'); r.hidden = false; r.innerHTML = `<span>Partida en curso · turno ${sv.S.tn} · ${sv.mode === 'net' ? 'online con otro dispositivo' : sv.mode === 'ai' ? 'vs IA ' + ({ easy: 'fácil', medium: 'media', hard: 'difícil' }[sv.level]) : 'dos humanos'}</span><button class="btn primary" type="button" id="btnResume">Continuar</button>`; $('#btnResume').onclick = () => resumeGame(sv); }
  let dp = null; window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); dp = e; $('#btnInstall').hidden = false; });
  $('#btnInstall').onclick = async () => { if (dp) { dp.prompt(); dp = null; $('#btnInstall').hidden = true; } };
}
function loadSave() { try { const s = JSON.parse(localStorage.getItem('pr_save')); return s && s.S && !s.S.over ? s : null; } catch (e) { return null; } }
function save() { try { localStorage.setItem('pr_save', JSON.stringify({ S: G.S, mode: G.mode, level: G.level, me: G.me, rec: G.rec, role: G.role })); } catch (e) { } }

/* ================= Partida ================= */
// Handicap opcional (no es del libro): hc>0 florines extra para el jugador 1 (tú/anfitrión); hc<0 florines extra para cada rival; fb: +1 al que sale primero
function handicapOf(o, np) {
  const hc = +o.hc || 0; const h = Array(np).fill(0);
  if (hc > 0) h[0] = hc; else if (hc < 0) for (let i = 1; i < np; i++) h[i] = -hc;
  return { h, fb: o.fb ? 1 : 0 };
}
function newGame(o) {
  const seed = (Math.random() * 2 ** 31) | 0;
  const np = o.np; const banks = [o.bank]; const rest = [0, 1, 2, 3].filter(b => b !== o.bank).sort(() => Math.random() - .5);
  while (banks.length < np) banks.push(rest.shift());
  const names = banks.map((b, i) => o.mode === 'ai' ? (i === 0 ? 'Tú' : 'IA ' + D.BANKS[b].name) : 'Jugador ' + (i + 1) + ' · ' + D.BANKS[b].name);
  // el primer jugador (orden de la mesa) lo decide el motor; el humano ocupa el asiento 0
  const hcap = handicapOf(o, np);
  const S = PR.newGame({ players: np, seed, banks, names, expansion: !!o.expansion, promos: !!o.promos, bankrupt: !!o.bankrupt, handicap: hcap.h, firstBonus: hcap.fb });
  G = { S, mode: o.mode, level: o.level, me: 0, rec: { seed, players: np, banks, names, moves: [], level: o.level, mode: o.mode, expansion: !!o.expansion, promos: !!o.promos, bankrupt: !!o.bankrupt, handicap: hcap.h, firstBonus: hcap.fb }, shown: null, hl: true, focus: null, hov: null, banner: null };
  startGame();
}
function showTutorial() { PRTutor.show({ showModal, startGuided }); }
const cheapestBuy = (S, m) => { const b = MV(S).filter(x => x.t === 'buy'); return b.length ? m.pos === Math.min(...b.map(x => x.pos)) : true; };
const MISSIONS = [
  { t: 'buy', ok: cheapestBuy, txt: 'compra la carta resaltada del Mercado (la más barata). Tócala y elige Comprar.', why: 'Compra la carta resaltada.' },
  { t: 'play', ok: (S, m) => !m.bomb, txt: 'juega la carta que compraste: pulsa «Ver opciones» o tu Mano y elige Jugar (sin la opción de bomba).', why: 'Juega la carta sin activar la bomba.' },
  { t: 'ag', ok: (S, m) => JSON.stringify(MV(S).filter(x => x.t === 'ag' && x.kind === 'city')[0]) === JSON.stringify(m), txt: 'coloca el Agente en la Ciudad resaltada del mapa (somete a la pieza que haya si está ocupada).', why: 'Elige la Ciudad resaltada.' },
  { t: 'fair', txt: 'convoca una Feria: descarta la carta bocabajo («Feria») resaltada del Mercado.', why: 'Convoca la Feria resaltada.' },
  { t: 'ops', txt: 'activa las Ops de tu Muestrario.', why: 'Toca activar Ops.' },
  { t: 'opsel', ok: (S, m) => { const o = MV(S).filter(x => x.op != null); const pref = ['commerce', 'repress'].find(k => o.some(x => x.op === k)); return pref ? m.op === pref : true; }, txt: 'elige la Op resaltada (Comercio: coges 1 florín de una carta del Mercado; Someter: quitas una pieza del mapa y ganas 1 florín).', why: 'Elige la Op resaltada.' },
  { t: 'sell', txt: 'vende una carta por 2 florines.', why: 'Toca vender una carta.' }];
const stepNow = () => G && G.mission && G.mission.steps[G.mission.i];
function mAllow(m) {
  const st = stepNow(); if (!st || G.S.over) return true; const S = G.S;
  if (S.pend.length) { if (st.t === 'ag' && m.t === 'ag') return m.kind === 'city' && st.ok(S, m); if (st.t === 'opsel' && m.op != null) return st.ok(S, m); return true; }
  if (!['buy', 'play', 'sell', 'ops', 'fair', 'victory', 'pass'].includes(m.t)) return true;
  return m.t === st.t && (!st.ok || st.ok(S, m));
}
function missionDone(m, pend) {
  const st = stepNow(); if (!st) return false;
  return st.t === 'ag' ? (pend && m.t === 'ag' && m.kind === 'city') : st.t === 'opsel' ? (pend && m.op != null) : (!pend && m.t === st.t);
}
function missionSkip() {
  const S = G.S; const mv = MV(S);
  for (;;) {
    const st = stepNow(); if (!st) break; let un = false;
    if (st.t === 'ag') un = !S.pend.length || !mv.some(x => x.t === 'ag' && x.kind === 'city');
    else if (st.t === 'opsel') un = !S.pend.length || !mv.some(x => x.op != null);
    else if (['ops', 'fair', 'sell'].includes(st.t)) un = !S.pend.length && !mv.some(x => x.t === st.t);
    if (!un) break; G.mission.i++;
  }
  if (G.mission && G.mission.i >= G.mission.steps.length) { G.mission = null; toast('🎯 ¡Misiones completadas! Sigue jugando libremente.'); }
}
function refPos(r) {
  const S = G.S;
  if (r.k === 'city') { const c = D.MAP_EMPIRES[r.card][S.side[r.card]][r.idx]; const o = mcPos(r.card); return { x: o.x + c.x, y: o.y + c.y }; }
  if (r.k === 'border') { const bd = D.MAP_BORDERS[r.key]; return { x: bd.x, y: bd.y }; }
  return null;
}
function guideHL() {
  document.querySelectorAll('.tgt').forEach(x => x.classList.remove('tgt', 'dim'));
  const svg = $('#ov'); svg.querySelectorAll('.gd').forEach(x => x.remove());
  const st = stepNow(); if (!st || G.S.over || isAI(PR.who(G.S))) return;
  const S = G.S, mv = MV(S), ok = mv.filter(mAllow);
  ok.forEach(m => {
    if (m.t === 'buy' || m.t === 'fair') { const pos = m.t === 'fair' ? 0 : m.pos; const el = document.querySelector(`.mcell[data-l="${m.line}"][data-p="${pos}"]`); if (el) el.classList.add('tgt'); }
    if (!S.pend.length) {
      if (m.t === 'play') { const h = document.querySelector(`.hcard[data-c="${m.c}"]`); if (h) h.classList.add('tgt'); }
      const da = m.t === 'sell' ? 'sell' : m.t === 'ops' ? 'ops' + m.side.replace('E', 'E').replace('W', 'W') : m.t === 'fair' ? 'fair' + m.line : null;
      if (da) document.querySelectorAll(`[data-a="${da}"]`).forEach(x => x.classList.add('tgt'));
    }
    if (S.pend.length && st.t === 'ag') { const r = PR.describe(S, m).refs.find(x => x.k === 'city'); const q = r && refPos(r); if (q) svg.insertAdjacentHTML('beforeend', `<circle class="gd" cx="${q.x}" cy="${q.y}" r="52"/>`); }
  });
  const bo = $('#btnOpen'); if (bo) bo.classList.add('tgt');
  const lb = $('#lsBtn'); if (lb && $('#lsMenu').hidden && ok.length) lb.classList.add('tgt');
  const sh = $('#sheet'); if (!sh.hidden && G._items) sh.querySelectorAll('.mv').forEach(b => { const it = G._items[+b.dataset.n]; if (it && it.m) b.classList.add(mAllow(it.m) ? 'tgt' : 'dim'); });
}
function startGuided(o) { o = o || {}; newGame({ mode: 'ai', level: o.level || 'easy', np: o.np || 2, bank: 0 }); G.guided = true; if (o.mission) G.mission = { i: 0, steps: MISSIONS.slice() }; render(); }
function coachOn() { try { return localStorage.getItem('pr_coach') === '1'; } catch (e) { return false; } }
function renderCoach() {
  const c = $('#coach'); if (!c) return;
  const S = G.S, who = PR.who(S);
  if (!(G.guided || coachOn()) || S.over || isAI(who) || G.mode === 'human') { c.hidden = true; return; }
  if (G.mission) missionSkip();
  let h = ''; try { h = PRTutor.tip(PR, S, G.me); } catch (e) { h = ''; }
  if (G.mission && stepNow()) { const st = stepNow(); h = `🎯 <b>Misión ${G.mission.i + 1}/${G.mission.steps.length}:</b> ${st.txt}<br><br>` + h; }
  if (!h) { c.hidden = true; return; }
  if (G.coachMin === undefined) G.coachMin = matchMedia('(orientation:landscape) and (max-height:520px)').matches;
  c.hidden = false; c.classList.toggle('min', !!G.coachMin);
  c.innerHTML = `<div class="ch"><b>🎓 Entrenador</b><button class="btn sm" id="coMin">${G.coachMin ? 'Mostrar' : 'Ocultar'}</button></div>${G.coachMin ? '' : `<div class="cb">${h}</div>`}`;
  $('#coMin').onclick = () => { G.coachMin = !G.coachMin; renderCoach(); };
}
/* ===== Partidas guardadas (varias ranuras + exportar/importar) ===== */
function slotsGet() { try { return JSON.parse(localStorage.getItem('pr_slots') || '[]'); } catch (e) { return []; } }
function slotsSet(a) { try { localStorage.setItem('pr_slots', JSON.stringify(a)); return true; } catch (e) { return false; } }
function slotLabel(x) { const d = new Date(x.ts); return `${d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })} ${d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })} · Turno ${x.S.tn} · ${x.S.np} jug. · ${x.mode === 'ai' ? 'vs IA' : x.mode === 'net' ? 'online' : 'local'}`; }
function saveSlot() {
  if (!G) return; save();
  let a = slotsGet(); a.unshift({ id: Date.now(), ts: Date.now(), S: G.S, mode: G.mode, level: G.level, me: G.me, rec: G.rec, role: G.role }); a = a.slice(0, 6);
  while (a.length && !slotsSet(a)) a.pop();
  toast(a.length ? '💾 Partida guardada' : 'No se pudo guardar: sin espacio en el dispositivo');
}
function showSlots() {
  const a = slotsGet();
  const m = showModal(`<h3>Partidas guardadas</h3>${a.length ? a.map((x, i) => `<div class="mv" style="margin:6px 0"><div style="flex:1"><b>${esc(slotLabel(x))}</b></div><button class="btn primary" data-l="${i}">Cargar</button><button class="btn" data-d="${i}">🗑</button></div>`).join('') : '<p>Todavía no hay partidas guardadas. Usa «Guardar partida» en el menú.</p>'}<p><button class="btn" id="slExp">⬇ Exportar a archivo</button> <button class="btn" id="slImp">⬆ Importar archivo</button> <input type="file" id="slFile" accept=".json,application/json" hidden></p><p><small style="color:var(--mute)">El juego también se guarda solo después de cada jugada.</small></p><p><button class="btn" data-close>Cerrar</button></p>`);
  m.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { const x = slotsGet()[+b.dataset.l]; if (!x) return; if (x.mode === 'net') { toast('Las partidas online no se pueden cargar'); return; } m.hidden = true; resumeGame(x); toast('Partida cargada'); });
  m.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const a2 = slotsGet(); a2.splice(+b.dataset.d, 1); slotsSet(a2); showSlots(); });
  $('#slExp').onclick = () => { if (!G) return; try { const blob = new Blob([JSON.stringify({ S: G.S, mode: G.mode, level: G.level, me: G.me, rec: G.rec, role: G.role })], { type: 'application/json' }); const u = URL.createObjectURL(blob); const l = document.createElement('a'); l.href = u; l.download = `pax-renaissance-turno-${G.S.tn}.json`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); } catch (e) { toast('No se pudo exportar'); } };
  $('#slImp').onclick = () => $('#slFile').click();
  $('#slFile').onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { const x = JSON.parse(r.result); if (!x.S || !x.S.pl || !x.S.cities) throw 0; m.hidden = true; resumeGame(x); toast('Partida importada'); } catch (er) { toast('Archivo no válido'); } }; r.readAsText(f); };
}
/* ===== Repetición de las jugadas del rival ===== */
let REP = null;
function rivalSteps(scope) {
  const L = G.S.log, me = viewer(); const real = e => e.p >= 0 && e.p !== me && !/^(Turno de|Comienza)/.test(e.t);
  if (scope === 'last') { // todo lo que han hecho los rivales desde tu turno anterior (ignora lo que ya llevas hecho en el turno actual)
    let i = L.length - 1; while (i >= 0 && (L[i].p === me || L[i].p < 0)) i--; const out = [];
    for (; i >= 0; i--) { if (L[i].p === me && !/^(Turno de|Comienza)/.test(L[i].t)) break; if (real(L[i])) out.unshift(L[i]); }
    return out;
  }
  if (scope === 'since') { let i0 = 0; for (let i = L.length - 1; i >= 0; i--) { if (L[i].p === me && !/^(Turno de|Comienza)/.test(L[i].t)) { i0 = i + 1; break; } } return L.slice(i0).filter(real); }
  const all = L.filter(real); if (scope === 'all') return all;
  const tns = [...new Set(all.map(e => e.tn))].slice(-3); return all.filter(e => tns.includes(e.tn));
}
function startReplay(scope) {
  if (!G) return; stopReplay(true);
  scope = scope || 'last'; let steps = rivalSteps(scope); if (!steps.length && (scope === 'since' || scope === 'last')) { scope = '3'; steps = rivalSteps(scope); }
  if (!steps.length) { toast('Todavía no hay jugadas del rival que repetir'); return; }
  REP = { steps, i: 0, playing: true, scope, timer: null, hl: G.hl };
  G.hl = false; G.banner = null; setDrawer(''); closeSheet(); replayShow(0); replayTick();
}
function stopReplay(silent) { if (!REP) return; clearTimeout(REP.timer); if (G) { G.hl = REP.hl; G.focus = null; } REP = null; const r = $('#replay'); if (r) r.hidden = true; if (!silent && G) render(); }
function replayTick() { if (!REP) return; clearTimeout(REP.timer); if (!REP.playing) return; REP.timer = setTimeout(() => { if (!REP) return; if (REP.i < REP.steps.length - 1) { replayShow(REP.i + 1); replayTick(); } else { REP.playing = false; replayShow(REP.i); } }, 2000 * vmult()); }
function replayShow(i) {
  if (!REP || !G) return; REP.i = Math.max(0, Math.min(REP.steps.length - 1, i)); const e = REP.steps[REP.i];
  G.focus = e.r && e.r.length ? e : null; render();
  if (camOn() && e.r && e.r.length) UX.focusRefs(e.r, 120);
  const el = $('#replay'); el.hidden = false; const n = REP.steps.length; const col = pcol(e.p);
  el.innerHTML = `<div class="rpt"><span class="rpn">${REP.i + 1}/${n}</span> <b style="color:${col}">${esc(G.S.pl[e.p].name)}</b> · turno ${e.tn}<div class="rpx">${esc(e.t)}</div></div><div class="rpc"><button class="btn" data-r="first" title="Al principio">⏮</button><button class="btn" data-r="prev" title="Anterior">◀</button><button class="btn primary" data-r="play">${REP.playing ? '⏸' : '▶'}</button><button class="btn" data-r="next" title="Siguiente">▶▶</button><button class="btn spd" data-r="spd" title="Velocidad de la repetición">×${vspeed() === .5 ? '½' : '1'}</button><select data-r="scope"><option value="last">Último turno del rival</option><option value="since">Desde tu última jugada</option><option value="3">Últimos 3 turnos</option><option value="all">Todo el registro</option></select><button class="btn" data-r="x" title="Cerrar">✕</button></div>`;
  el.querySelector('[data-r=scope]').value = REP.scope;
  el.querySelectorAll('[data-r]').forEach(b => b.onclick = ev => {
    const k = b.dataset.r; if (k === 'scope') return;
    if (k === 'x') return stopReplay();
    if (k === 'spd') { setVspeed(vspeed() === .5 ? 1 : .5); b.textContent = '×' + (vspeed() === .5 ? '½' : '1'); return; }
    if (k === 'play') { REP.playing = !REP.playing; if (REP.playing && REP.i >= REP.steps.length - 1) REP.i = 0; replayShow(REP.i); return replayTick(); }
    REP.playing = false; clearTimeout(REP.timer); replayShow(k === 'first' ? 0 : k === 'prev' ? REP.i - 1 : REP.i + 1);
  });
  el.querySelector('[data-r=scope]').onchange = ev => startReplay(ev.target.value);
}
function resumeGame(sv) { stopReplay(true); G = { S: sv.S, mode: sv.mode, level: sv.level, me: sv.me, rec: sv.rec, role: sv.role, shown: null, hl: true, focus: null, hov: null, banner: null }; startGame(); if (G.mode === 'net') netDialog(G.role, null, true); }
function startGame() {
  $('#home').hidden = true; $('#game').hidden = false;
  buildBoard(); fitView();
  render(); loop();
}
function fixedView() { return G.mode === 'ai' || G.mode === 'net'; }
function isAI(p) { return fixedView() && p !== G.me; }
function viewer() { return fixedView() ? G.me : (G.shown != null ? G.shown : PR.who(G.S)); }

async function loop() {
  if (G.looping) return; G.looping = true;
  try {
    while (!G.S.over) {
      const who = PR.who(G.S);
      if (G.mode === 'net' && isAI(who)) {
        $('#prompt').innerHTML = `<span class="thinking">Esperando la jugada de ${esc(G.S.pl[who].name)}</span>${G.net && G.net.open ? '' : ' · <b style="color:var(--red)">sin conexión</b> (menú ☰ → Reconectar)'}`; render(); break;
      }
      if (isAI(who)) {
        $('#prompt').innerHTML = `<span class="thinking">${esc(G.S.pl[who].name)} está pensando</span>`;
        const t0 = Date.now(); let m;
        try { m = await aiChoose(); } catch (e) { m = null; }
        const legal = MV(G.S);
        if (!m || !legal.some(x => JSON.stringify(x) === JSON.stringify(m))) m = legal[Math.floor(Math.random() * legal.length)];
        // la cámara te lleva a donde actúa la IA (velocidad ×1 o ×½ a elegir con el botón ⏱)
        G.camHold = true; let refs = []; try { refs = PR.describe(G.S, m).refs || []; } catch (e) { }
        if (refs.length) { G.focus = { p: who, r: refs }; render(); if (camOn()) UX.focusRefs(refs, UX.inset() || 60); }
        const wait = Math.max(0, 700 * vmult() - (Date.now() - t0)); if (wait) await new Promise(r => setTimeout(r, wait));
        const prevCur = G.S.cur;
        applyMove(m, true); UX.say();
        await new Promise(r => setTimeout(r, 500 * vmult()));
        if (G.S.cur !== prevCur && !isAI(G.S.cur)) setBanner();
      } else {
        if (G.mode === 'human' && G.shown !== who) { showCover(who); }
        G.camHold = false; render(); break;
      }
    }
  } finally { G.looping = false; }
  if (G.S.over) { render(); gameOver(); }
}
function twoTap() { try { const v = localStorage.getItem('pr_twotap'); if (v != null) return v === '1'; } catch (e) { } return isPortraitPhone() || matchMedia('(pointer:coarse)').matches; }
function confirmOn() { try { return localStorage.getItem('pr_confirm') === '1'; } catch (e) { return false; } }
// Confirmación opcional de las acciones del jugador humano (también en dos jugadores)

/* ===== FAQ / reglas aplicables a una acción ===== */
function ruleKeysFor(m) {
  const OP = { inquisitor: 'F1', commerce: 'F2', behead: 'F3', tax: 'F4', repress: 'F5', vote: 'F6', corsair: 'F7', siege: 'F8', campaign: 'F9' };
  const T = { buy: ['E1'], play: ['E2'], sell: ['E3'], ops: ['E4'], endops: ['E4'], fair: ['E5', 'G1', 'G2', 'G3', 'G5'], victory: ['E6', 'L2'], pass: ['D1'], skip: ['D1'], counter: ['M2'], conc: ['H1'], emanc: ['H1'], mapflip: ['B5', 'H1'], leva: ['G4'], taxpay: ['F4'], activate: ['B6', 'L2'], kill: ['F8', 'F9'], ag: ['E2'] };
  let k = m.t === 'op' ? [OP[m.op] || 'E4'] : (T[m.t] || ['D1']);
  if (m.t === 'play') { if (m.bomb) k = k.concat(['M2', 'M3']); }
  if (m.t === 'sell' && m.bomb) k = k.concat(['M2']);
  if (m.t === 'fair' && G.S.opts && G.S.opts.bankrupt) k.push('G6');
  return k;
}
async function showRuleHelp(m) {
  if (!RULES) { try { RULES = await (await fetch('data/rules.json')).json(); } catch (e) { toast && toast('Reglamento no disponible sin conexión todavía'); return; } }
  const keys = ruleKeysFor(m); const d = PR.describe(G.S, m);
  const secs = RULES.sections.filter(x => keys.some(k => x.title.startsWith(k + '.')));
  const e = t => esc(t);
  const box = document.createElement('div'); box.id = 'faq'; box.className = 'faqp';
  box.innerHTML = `<div class="faqb"><h3>📖 Reglas aplicables</h3><p><b>${e(d.t)}</b></p>` +
    (secs.length ? secs.map(x => `<h4>${e(x.title)} <small>(pág. ${x.page})</small></h4>` + x.text.split(/\n+/).filter(l => l.trim() && !/^\d{1,2}$|^Pax Renaissance$/.test(l.trim())).map(l => `<p>${e(l)}</p>`).join('')).join('') : '<p>No hay una sección específica; consulta el Reglamento completo.</p>') +
    `<p><button class="btn" id="faqAll">Abrir reglamento completo</button> <button class="btn primary" id="faqX">Volver</button></p></div>`;
  document.body.appendChild(box);
  const close = () => box.remove();
  box.onclick = ev => { if (ev.target === box) close(); };
  box.querySelector('#faqX').onclick = close;
  box.querySelector('#faqAll').onclick = () => { close(); showRules(secs[0] && secs[0].id); };
}
function askConfirm(m) {
  const d = PR.describe(G.S, m);
  G.hov = d.refs || []; renderBoardHover();
  const box = showModal(`<h3>Confirmar acción</h3><p style="font-size:18px"><span>${UX.ic(d.ic || '')}</span> <b>${esc(d.t)}</b></p>${d.s ? `<p>${esc(d.s)}</p>` : ''}<p><button class="btn primary" id="cfOk">Confirmar</button> <button class="btn" id="cfNo">Cancelar</button> <button class="btn" id="cfFaq">📖 Reglas</button></p>`);
  $('#cfFaq').onclick = () => showRuleHelp(m);
  const close = () => { box.hidden = true; G.hov = null; renderBoardHover(); };
  $('#cfOk').onclick = () => { close(); applyMove(m, false, true); };
  $('#cfNo').onclick = close;
  box.onclick = e => { if (e.target === box) close(); };
}
function applyMove(m, fromAI, confirmed) {
  if (!fromAI && G.mission && !mAllow(m)) { const st = stepNow(); toast('Misión: ' + (st.why || st.txt)); return; }
  if (!fromAI && !confirmed && confirmOn()) { askConfirm(m); return; }
  const n = G.rec.moves.length;
  const done = !fromAI && G.mission && missionDone(m, G.S.pend.length > 0);
  const fx = UX.prep(m, fromAI); if (!fromAI) snd('ok');
  const upre = fromAI ? null : undoPrep(m);
  PR.apply(G.S, m); G.rec.moves.push(m); G.focus = null; G.hov = null; G.pickSel = null; closeSheet();
  if (fromAI) { G.undo = []; G.undoWhy = ''; } else undoPost(upre);
  if (done) { G.mission.i++; toast('✔ Misión cumplida'); }
  if (G.mode === 'net' && !fromAI && G.net) G.net.send({ t: 'mv', m, n });
  save(); render(); fx();
  if (!fromAI) loop();
}
function applyRemote(m, n) {
  if (!G || G.mode !== 'net') return;
  if (n < G.rec.moves.length) return; // duplicado
  const who = PR.who(G.S);
  const legal = who !== G.me && n === G.rec.moves.length && MV(G.S).some(x => JSON.stringify(x) === JSON.stringify(m));
  if (!legal) { toast('Jugada del rival fuera de sincronía; reconecta (menú ☰)'); try { G.net.send({ t: 'resync' }); } catch (e) { } return; }
  const prev = G.S.cur;
  const fx = UX.prep(m, true); G.undo = []; G.undoWhy = '';
  PR.apply(G.S, m); G.rec.moves.push(m); G.focus = null; G.hov = null; G.pickSel = null; closeSheet();
  if (G.S.cur !== prev && PR.who(G.S) === G.me) setBanner();
  save(); render(); fx(); UX.say(); loop();
}
function setBanner() {
  const S = G.S, me = viewer();
  const ents = lastOppEntries(me);
  const sm = oppSummary(me); if (!sm.length) return; G.hlOnly = null; G.banner = { name: sm.map(x => S.pl[x.p].name).join(', '), n: sm.reduce((a, x) => a + x.n, 0), sm };
  render();
}


/* ================= Online (WebRTC directo) ================= */
function netStart(o) {
  if (!PRNet.supported) { showModal('<h3>Online</h3><p>Este navegador no admite WebRTC.</p><p><button class="btn" data-close>Cerrar</button></p>'); return; }
  const m = showModal(`<h3>Partida online (conexión directa)</h3><p>Los dos dispositivos intercambian un código una sola vez y luego juegan en tiempo real, sin servidor de partida. Ambos deben tener la app abierta.</p>
  <p><button class="btn primary" id="nHost">Crear partida (anfitrión)</button></p><p><button class="btn" id="nJoin">Unirme a una partida</button></p><p><button class="btn" data-close>Cancelar</button></p>`);
  $('#nHost').onclick = () => netDialog('host', o, false); $('#nJoin').onclick = () => netDialog('guest', o, false);
}
function netDialog(role, o, resume) {
  const peer = PRNet.Peer(role); let started = false;
  const box = showModal(`<h3>Online · ${role === 'host' ? 'Anfitrión' : 'Invitado'}${resume ? ' (reconectar)' : ''}</h3><div id="nBody"><p>Generando código…</p></div><p id="nSt" style="color:var(--mute)"></p><p><button class="btn" id="nCancel">Cancelar</button></p>`);
  box.onclick = null; const body = $('#nBody'), st = $('#nSt');
  const cancel = () => { peer.close(); box.hidden = true; if (!started && !resume) { } else if (!started && resume) { } };
  $('#nCancel').onclick = () => { cancel(); if (resume && G) { G.net = null; render(); } };
  const copyBtn = (id, getter) => { $(id).onclick = async () => { const t = getter(); try { await navigator.clipboard.writeText(t); toast('Código copiado'); } catch (e) { $(id.replace('Copy', 'Code')).select(); toast('Selecciónalo y cópialo'); } }; };
  const shareBtn = (id, getter) => { const b = $(id); if (!navigator.share) { b.style.display = 'none'; return; } b.onclick = () => navigator.share({ text: getter() }).catch(() => { }); };
  const attach = () => {
    peer.onclose = () => { if (G && G.net === peer) { toast('Conexión perdida'); render(); loop(); } };
    peer.onmsg = msg => {
      if (msg.t === 'mv') applyRemote(msg.m, msg.n);
      else if (msg.t === 'init' && role === 'guest') {
        G = { S: msg.S, mode: 'net', level: 'medium', me: 1, rec: msg.rec, role: 'guest', shown: null, hl: true, focus: null, hov: null, banner: null, net: peer };
        started = true; box.hidden = true; save(); startGame();
      } else if (msg.t === 'resync' && role === 'host') { peer.send({ t: 'init', S: G.S, rec: G.rec }); }
    };
    peer.onopen = () => {
      if (role === 'host') {
        if (!G || !G.S || !resume) startHostGame(o);
        G.net = peer; started = true; box.hidden = true;
        peer.send({ t: 'init', S: G.S, rec: G.rec }); save(); startGame();
      } else { st.textContent = 'Conectado. Esperando al anfitrión…'; if (resume && G) { G.net = peer; } }
    };
  };
  const startHostGame = o => {
    const bk = [0, 1, 2, 3].filter(b => b !== o.bank)[Math.floor(Math.random() * 3)];
    const banks = [o.bank, bk]; const seed = (Math.random() * 2 ** 31) | 0;
    const names = ['Anfitrión · ' + D.BANKS[o.bank].name, 'Invitado · ' + D.BANKS[bk].name];
    const hcap = handicapOf(o, 2);
    const S = PR.newGame({ players: 2, seed, banks, names, expansion: !!o.expansion, promos: !!o.promos, bankrupt: !!o.bankrupt, handicap: hcap.h, firstBonus: hcap.fb });
    G = { S, mode: 'net', level: 'medium', me: 0, role: 'host', rec: { seed, players: 2, banks, names, moves: [], level: 'medium', mode: 'net', expansion: !!o.expansion, promos: !!o.promos, bankrupt: !!o.bankrupt, handicap: hcap.h, firstBonus: hcap.fb }, shown: null, hl: true, focus: null, hov: null, banner: null };
  };
  if (role === 'host') {
    attach();
    peer.createOffer().then(code => {
      body.innerHTML = `<p><b>1.</b> Envía este código a tu rival (mensaje, correo…):</p><textarea id="nCode" readonly rows="4" style="width:100%"></textarea><p><button class="btn" id="nCopy">Copiar</button> <button class="btn" id="nShare">Compartir</button></p>
      <p><b>2.</b> Pega aquí el código que te devuelva:</p><textarea id="nIn" rows="4" style="width:100%" placeholder="PR1:…"></textarea><p><button class="btn primary" id="nGo">Conectar</button></p>`;
      $('#nCode').value = code; copyBtn('#nCopy', () => code); shareBtn('#nShare', () => code);
      $('#nGo').onclick = async () => { try { st.textContent = 'Conectando…'; await peer.acceptAnswer($('#nIn').value); } catch (e) { st.textContent = 'Código no válido, revisa que esté completo.'; } };
    }).catch(e => { body.innerHTML = '<p>No se pudo crear la conexión.</p>'; });
  } else {
    attach();
    body.innerHTML = `<p><b>1.</b> Pega el código del anfitrión:</p><textarea id="nIn" rows="4" style="width:100%" placeholder="PR1:…"></textarea><p><button class="btn primary" id="nGo">Generar mi respuesta</button></p><div id="nOut"></div>`;
    $('#nGo').onclick = async () => {
      try {
        st.textContent = 'Generando respuesta…'; const code = await peer.acceptOffer($('#nIn').value);
        $('#nOut').innerHTML = `<p><b>2.</b> Envía este código al anfitrión y espera a que conecte:</p><textarea id="nCode" readonly rows="4" style="width:100%"></textarea><p><button class="btn" id="nCopy">Copiar</button> <button class="btn" id="nShare">Compartir</button></p>`;
        $('#nCode').value = code; copyBtn('#nCopy', () => code); shareBtn('#nShare', () => code); st.textContent = 'Esperando conexión…';
      } catch (e) { st.textContent = 'Código no válido, revisa que esté completo.'; }
    };
  }
  if (resume && G) G.net = peer;
}

/* ================= Resaltado del rival ================= */
function lastOppEntries(me) {
  // todas las jugadas con efecto de los demás jugadores (varias IAs incluidas) desde tu última jugada
  const L = G.S.log; let i0 = 0;
  for (let i = L.length - 1; i >= 0; i--) { if (L[i].p === me && !/^(Turno de|Comienza)/.test(L[i].t)) { i0 = i + 1; break; } }
  let out = L.slice(i0).filter(e => e.p >= 0 && e.p !== me && e.r.length);
  if (G.hlOnly != null) out = out.filter(e => e.p === G.hlOnly);
  return out;
}
function oppSummary(me) {
  const L = G.S.log; let i0 = 0; const cnt = {};
  for (let i = L.length - 1; i >= 0; i--) { if (L[i].p === me && !/^(Turno de|Comienza)/.test(L[i].t)) { i0 = i + 1; break; } }
  L.slice(i0).forEach(e => { if (e.p >= 0 && e.p !== me && e.r.length) cnt[e.p] = (cnt[e.p] || 0) + 1; });
  return Object.keys(cnt).map(k => ({ p: +k, n: cnt[k] }));
}
function highlightSet() {
  const S = G.S, out = [];
  if (G.focus) { const c = pcol2(G.focus.p); G.focus.r.forEach(r => out.push({ r, c, n: 0, f: 1, p: G.focus.p })); return out; }
  if (!G.hl) return out;
  const ents = lastOppEntries(viewer());
  ents.forEach((e, i) => e.r.forEach(r => out.push({ r, c: pcol2(e.p), n: i + 1, p: e.p })));
  return out;
}
function pcol2(p) { return p >= 0 && G.S.pl[p] ? BCOL[G.S.pl[p].bank] : '#ff5252'; }
function pcol(p) { return BCOL[G.S.pl[p].bank]; }

/* ================= Tablero ================= */
function setH(el, html) { if (el._h === html) return false; el._h = html; el.innerHTML = html; return true; }
function mcPos(i) { return { x: (i % 5) * 394, y: Math.floor(i / 5) * 602 }; }
function buildBoard() {
  const b = $('#board'); b.innerHTML = '';
  for (let i = 0; i < 10; i++) {
    const d = document.createElement('div'); d.className = 'mc'; d.id = 'mc' + i; const p = mcPos(i); d.style.left = p.x + 'px'; d.style.top = p.y + 'px';
    d.innerHTML = `<img alt="" draggable="false"><div class="tag"></div><div class="sub"></div>`; b.appendChild(d);
  }
  const ns = 'http://www.w3.org/2000/svg'; const svg = document.createElementNS(ns, 'svg'); svg.id = 'ov'; svg.setAttribute('viewBox', '0 0 1970 1204'); b.appendChild(svg);
  setupPanZoom();
}
function renderBoard() {
  const S = G.S; const hs = highlightSet();
  const pickMap = pickTargets(); const PB = G._pb, NB = {};
  for (let i = 0; i < 10; i++) {
    const mc = $('#mc' + i); const img = mc.querySelector('img'); const src = `img/m/${i}${S.side[i]}.webp`;
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);
    const e = S.emp[i]; const th = PR.theo(S, i);
    const tag = mc.querySelector('.tag');
    let st = 'En el mazo'; tag.className = 'tag'; tag.style.removeProperty('--c');
    if (e.loc === 'tab') { st = e.lord != null ? `Vasallo de ${ES.emp[e.lord]}` : (e.face === 'K' ? 'Reino' : 'República'); tag.className = 'tag in'; tag.style.setProperty('--c', pcol(e.owner)); st += ` · ${S.pl[e.owner].name}`; }
    const th_ic = th ? ({ w: '✝', b: '☪', r: '✚' }[th]) : '';
    setH(tag, `${ES.emp[i]} ${th_ic ? `<span title="Teocracia ${ES.rel[th]}">${th_ic}</span>` : ''}<small>${esc(st)}</small>`);
    const sub = mc.querySelector('.sub'); const nk = e.subj.filter(x => x.t === 'k').length, nr = e.subj.filter(x => x.t === 'r').length, np = e.subj.filter(x => x.t === 'p').length;
    sub.style.display = e.loc === 'tab' && e.subj.length ? '' : 'none'; sub.textContent = `Sometidas: ${nk ? nk + '♞ ' : ''}${nr ? nr + '♜ ' : ''}${np ? np + '▪' : ''}`;
    mc.classList.toggle('sat', PR.saturated(S, i));
  }
  // veils
  const vsig = JSON.stringify(hs.map(h => [h.r, h.c]));
  if (G._vsig !== vsig) { G._vsig = vsig; $$('.mapveil').forEach(x => x.remove());
  hs.forEach(h => { const r = h.r; let idx = null; if (r.k === 'map') idx = r.i; else if (r.k === 'emp') idx = r.i; else if (r.k === 'city') idx = r.card; if (idx == null) return; const v = document.createElement('div'); v.className = 'mapveil' + (r.k === 'map' || r.k === 'emp' ? ' stroke' : ''); v.style.setProperty('--hc', h.c); const p = mcPos(idx); v.style.left = p.x + 'px'; v.style.top = p.y + 'px'; $('#board').insertBefore(v, $('#ov')); }); }
  const svg = $('#ov'); let h = '';
  // casillas de ciudad
  for (let i = 0; i < 10; i++) {
    const cs = D.MAP_EMPIRES[i][S.side[i]]; const o = mcPos(i);
    cs.forEach((c, j) => {
      const x = o.x + c.x, y = o.y + c.y; const pc = S.cities[i][j]; const blocked = PR.cityBlocked(S, i, j);
      const pk0 = 'c' + i + '.' + j, sg = blocked ? 'X' : pc ? pc.c + pc.t : ''; NB[pk0] = sg; const pop = PB && PB[pk0] !== sg && sg ? ' pop' : '';
      if (blocked) {
        const col = c.emp === 'b' ? '#111' : '#f4f4f4';
        h += `<g class="city blocked${pop}"><circle cx="${x}" cy="${y}" r="36" fill="${col}" stroke="${c.emp === 'b' ? '#888' : '#999'}" stroke-width="4"/><text x="${x}" y="${y + 6}" style="font-size:20px">${c.emp === 'b' ? '✕' : '✕'}</text></g>`;
      } else if (pc) {
        h += `<g class="city${pop}"><circle class="back" cx="${x}" cy="${y}" r="34"/><image href="img/s/${pc.c}${pc.t}.webp" x="${x - 34}" y="${y - 38}" width="68" height="68"/></g>`;
      } else {
        h += `<g class="city free"><circle class="back" cx="${x}" cy="${y}" r="30" opacity=".35"/><circle class="ring" cx="${x}" cy="${y}" r="32"/></g>`;
      }
    });
  }
  // fronteras
  for (const k of PR.BKEYS) {
    const bd = D.MAP_BORDERS[k]; const b = S.borders[k];
    const sgb = b ? b.k + (b.o != null ? b.o : '') + (b.c || '') : ''; NB['b' + k] = sgb; const popb = PB && PB['b' + k] !== sgb && sgb ? ' class="pop"' : '';
    if (b && b.k === 'c') h += `<g${popb}><circle cx="${bd.x}" cy="${bd.y}" r="30" fill="#000a" stroke="${pcol(b.o)}" stroke-width="4"/><image href="img/s/cube_${BNAME[S.pl[b.o].bank]}.webp" x="${bd.x - 26}" y="${bd.y - 26}" width="52" height="52"/></g>`;
    else if (b && b.k === 'p') h += `<g${popb}><circle cx="${bd.x}" cy="${bd.y}" r="32" fill="#000c" stroke="#ff3b3b" stroke-width="4"/><image href="img/s/${b.c}r.webp" x="${bd.x - 28}" y="${bd.y - 32}" width="56" height="56"/><text x="${bd.x + 22}" y="${bd.y + 22}" style="font-size:24px">☠</text></g>`;
    else h += `<circle class="sp" cx="${bd.x}" cy="${bd.y}" r="20" fill="#0006" stroke="${bd.sea ? '#79c3ff' : '#ffffff88'}" stroke-width="3" stroke-dasharray="${bd.sea ? '0' : '5 4'}"/>`;
  }
  // resaltados rival
  hs.forEach(hh => {
    const r = hh.r; let x = null, y = null;
    if (r.k === 'city') { const c = D.MAP_EMPIRES[r.card][S.side[r.card]][r.idx]; if (!c) return; const o = mcPos(r.card); x = o.x + c.x; y = o.y + c.y; }
    else if (r.k === 'border') { const bd = D.MAP_BORDERS[r.key]; x = bd.x; y = bd.y; }
    if (x == null) return;
    h += `<g style="--hc:${hh.c}"><circle class="hlfill" cx="${x}" cy="${y}" r="50"/><circle class="hl" cx="${x}" cy="${y}" r="46" stroke-dasharray="${UX.dash(hh.p)}"/>${hh.n ? `<g>${UX.shape(hh.p, x + 38, y - 38, 17, hh.c)}<text x="${x + 38}" y="${y - 32}" style="font-size:18px">${hh.n}</text></g>` : ''}</g>`;
  });
  // objetivos clicables
  const pk = pickMap;
  if (pk) {
    pk.items.forEach(t => {
      const sel = G.pickSel === t.key;
      h += `<circle class="mtg${sel ? ' selt' : ''}" cx="${t.x}" cy="${t.y}" r="${t.r || 44}"/>`;
      h += `<circle class="tgh" data-t="${esc(t.key)}" data-r="${t.r || 44}" cx="${t.x}" cy="${t.y}" r="${Math.max(t.r || 44, t.r > 100 ? 0 : hitR())}"/>`;
    });
  }
  if (setH(svg, h)) {
    if (pk) $$('#ov .tgh').forEach(el => el.onclick = ev => { ev.stopPropagation(); pickTap(el.dataset.t, pk); });
  }
  G._pb = NB; UX.afterBoard(pk);
}
function hitR() { return Math.min(80, Math.max(44, 24 / Math.max(.05, view.k))); }
function pickTap(k, pk) {
  const mv = pk.map[k];
  if (twoTap() && G.pickSel !== k) { G.pickSel = k; snd('sel'); UX.focusItems(pk.items.filter(i => i.key === k)); renderBoard(); UX.cfbar(pk); return; }
  G.pickSel = null; UX.cfbar(null);
  if (mv.length === 1) applyMove(mv[0]); else openSheet('Elige', mv.map(m => mvItem(m)), true);
}
// objetivos del mapa en la decisión actual
function pickTargets() {
  const k = UX.ver() + '|' + G.shown + '|' + G.mode; if (G._ptk === k) return G._pt; const r = pickTargets0(); G._ptk = k; G._pt = r; return r;
}
function pickTargets0() {
  const S = G.S; const f = S.pend[S.pend.length - 1]; if (!f || isAI(PR.who(S)) || (G.mode === 'human' && G.shown !== PR.who(S))) return null;
  const mv = MV(S); const map = {}, items = []; let any = false;
  mv.forEach(m => {
    const d = PR.describe(S, m); const r = d.refs.find(x => x.k === 'city' || x.k === 'border' || x.k === 'map' && (f.k === 'ops' || f.k === 'kill'));
    if (!r) return;
    let key, x, y, rad = 44;
    if (r.k === 'city') { const c = D.MAP_EMPIRES[r.card][S.side[r.card]][r.idx]; const o = mcPos(r.card); x = o.x + c.x; y = o.y + c.y; key = 'c' + r.card + '.' + r.idx; }
    else if (r.k === 'border') { const bd = D.MAP_BORDERS[r.key]; x = bd.x; y = bd.y; key = 'b' + r.key; }
    else { const o = mcPos(r.i); x = o.x + 197; y = o.y + 301; rad = 120; key = 'm' + r.i; }
    if (!map[key]) { map[key] = []; items.push({ key, x, y, r: rad }); } map[key].push(m); any = true;
  });
  return any ? { map, items } : null;
}
/* pan / zoom */
function fitView() {
  const w = $('#boardWrap'); const W = w.clientWidth, H = w.clientHeight; if (!W) return;
  view.fit = Math.min(W / 1970, H / 1204); view.k = view.fit; view.x = (W - 1970 * view.k) / 2; view.y = (H - 1204 * view.k) / 2; if (isPortraitPhone()) view.y = Math.min(view.y, 8); applyView();
}
function applyView() { $('#board').style.transform = `translate(${view.x}px,${view.y}px) scale(${view.k})`; if (typeof UX !== 'undefined') UX.hitUpdate(); }
function zoomAt(px, py, f) {
  const nk = Math.max(view.fit * 0.9, Math.min(view.fit * 5, view.k * f)); const r = nk / view.k;
  view.x = px - (px - view.x) * r; view.y = py - (py - view.y) * r; view.k = nk; clampView(); applyView();
}
function clampView() {
  const w = $('#boardWrap'); const W = w.clientWidth, H = w.clientHeight; const bw = 1970 * view.k, bh = 1204 * view.k;
  view.x = bw <= W ? (W - bw) / 2 : Math.min(40, Math.max(W - bw - 40, view.x)); view.y = bh <= H ? (isPortraitPhone() ? Math.min((H - bh) / 2, 8) : (H - bh) / 2) : Math.min(40, Math.max(H - bh - 40, view.y));
}
let panSetup = false;
function setupPanZoom() {
  if (panSetup) return; panSetup = true;
  const w = $('#boardWrap'); const ptrs = new Map(); let last = null, moved = false;
  w.addEventListener('pointerdown', e => { if (e.target.closest('#boardTools,#banner')) return; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); last = null; moved = false; });
  w.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return; const prev = ptrs.get(e.pointerId); const cur = { x: e.clientX, y: e.clientY };
    if (ptrs.size === 1) { const dx = cur.x - prev.x, dy = cur.y - prev.y; if (Math.abs(dx) + Math.abs(dy) > 1) moved = true; view.x += dx; view.y += dy; clampView(); applyView(); }
    else if (ptrs.size === 2) { const o = [...ptrs.entries()].find(([id]) => id !== e.pointerId)[1]; const d0 = Math.hypot(prev.x - o.x, prev.y - o.y), d1 = Math.hypot(cur.x - o.x, cur.y - o.y); const rc = w.getBoundingClientRect(); if (d0 > 0) zoomAt((cur.x + o.x) / 2 - rc.left, (cur.y + o.y) / 2 - rc.top, d1 / d0); moved = true; }
    ptrs.set(e.pointerId, cur);
  });
  const up = e => { ptrs.delete(e.pointerId); };
  w.addEventListener('pointerup', up); w.addEventListener('pointercancel', up); w.addEventListener('pointerleave', up);
  w.addEventListener('wheel', e => { e.preventDefault(); const rc = w.getBoundingClientRect(); zoomAt(e.clientX - rc.left, e.clientY - rc.top, e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
  $$('#boardTools [data-z]').forEach(b => b.onclick = () => { const rc = w.getBoundingClientRect(); const z = b.dataset.z; if (z === '0') fitView(); else zoomAt(rc.width / 2, rc.height / 2, z === '+' ? 1.3 : 1 / 1.3); });
  $('#btnHL').onclick = () => { G.hl = !G.hl; render(); toast(G.hl ? 'Jugadas del rival resaltadas' : 'Resaltado desactivado'); };
  window.addEventListener('resize', () => { if (G) fitView(); });
}

/* ================= Paneles ================= */
// los archivos e#k/e#r siguen el orden de numeración de las cartas (Inglaterra, Francia, Aragón, Est. Pontificios, Portugal, S. Imperio, Hungría, Otomanos, Bizancio, Mamelucos)
const EIMG = [0, 1, 5, 6, 8, 4, 2, 3, 7, 9];
function cardImg(u, thumb) {
  if (PR.isEmp(u)) { const i = PR.eIdx(u); const k = G.S.emp[i].face === 'K' ? 'k' : 'r'; return `img/${thumb ? 't' : 'c'}/e${EIMG[i]}${k}.webp`; }
  return `img/${thumb ? 't' : 'c'}/${u}.webp`;
}
function renderMarket() {
  const S = G.S; const me = viewer(); const mv = (!S.pend.length && PR.who(S) === me && !isAI(me)) ? MV(S) : [];
  let h = '';
  const sel = (S.pend.length && pickMarket()) || null;
  for (const line of ['E', 'W']) {
    h += `<div class="mline"><h4><span>${line === 'E' ? 'Mercado del Este' : 'Mercado del Oeste'}</span><small>mazo: ${S.deck[line].length}</small></h4><div class="mrow">`;
    S.mkt[line].forEach((c, pos) => {
      const can = mv.some(m => m.t === 'buy' && m.line === line && m.pos === pos);
      const hl = highlightSet().some(x => x.r.k === 'mkt' && x.r.line === line && x.r.pos === pos);
      const pk = sel && sel.some(m => m.line === line && m.pos === pos);
      if (!c.c) { h += `<div class="mcell empty ${pk ? 'pick' : ''}" data-l="${line}" data-p="${pos}"><span class="cost">${pos}</span>${c.f ? `<span class="fl">${c.f}</span>` : ''}</div>`; return; }
      const down = c.down; const cd = PR.CBY[c.c];
      const img = down ? `img/t/${cd.deck === 'W' ? 'westback' : 'eastback'}.webp` : `img/t/${c.c}.webp`;
      h += `<div class="mcell ${can ? 'buy' : (mv.length && !down ? 'cant' : '')} ${down ? 'down' : ''} ${hl ? 'hl2' : ''} ${pk ? 'pick' : ''}" style="--hc:${hlColor('mkt', line, pos)}" data-l="${line}" data-p="${pos}" data-c="${down ? '' : c.c}"><span class="cost">${down ? 'Feria' : pos}</span><img src="${img}" alt="" loading="lazy">${c.f ? `<span class="fl">${c.f}</span>` : ''}</div>`;
    });
    h += '</div></div>';
  }
  h += `<div class="tmaids"><span class="pill">China (banco): ∞</span> &nbsp; Cartas bocabajo = ferias comerciales (no se pueden comprar)</div>`;
  const el = $('#pMarket'); if (setH(el, h)) el.querySelectorAll('.mcell').forEach(c => c.onclick = () => marketClick(c.dataset.l, +c.dataset.p, c.dataset.c));
}
function hlColor(kind, a, b) { const x = highlightSet().find(h => h.r.k === kind && h.r.line === a && h.r.pos === b); return x ? x.c : '#ff5252'; }
function pickMarket() {
  const S = G.S; const f = S.pend[S.pend.length - 1]; if (!f || isAI(PR.who(S))) return null;
  const mv = MV(S).filter(m => m.t === 'op' && m.op === 'commerce'); return mv.length ? mv : null;
}
function marketClick(line, pos, c) {
  const S = G.S; const me = viewer();
  if (!S.pend.length && PR.who(S) === me && !isAI(me)) {
    const m = MV(S).find(m => m.t === 'buy' && m.line === line && m.pos === pos);
    if (m) { if (c) { showCard(+c, { buy: m }); return; } }
  }
  const f = S.pend[S.pend.length - 1];
  if (f && f.k === 'ops' && !isAI(PR.who(S))) { const mv = MV(S).filter(m => m.op === 'commerce' && m.line === line && m.pos === pos); if (mv.length === 1) { applyMove(mv[0]); return; } if (mv.length > 1) { openSheet('Elige la carta que hace Comercio', mv.map(mvItem), true); return; } }
  if (c) showCard(+c, {});
}
function renderTableaus() {
  const S = G.S; let h = '';
  const hs = highlightSet();
  const f = S.pend[S.pend.length - 1];
  const pickSlots = (f && !isAI(PR.who(S))) ? MV(S).flatMap(m => PR.describe(S, m).refs.filter(r => r.k === 'slot')) : [];
  const order = [...Array(S.np).keys()].sort((a, b) => (a === viewer() ? -1 : 0) - (b === viewer() ? -1 : 0));
  for (const p of order) {
    const pl = S.pl[p];
    h += `<div class="tbl"><h4>${UX.sym(p)}${esc(pl.name)} <span class="pill">${ic('🪙')} ${pl.coins}</span> <span class="pill">${ic('🃏')} ${pl.hand.length}</span> <span class="pill">${ic('▪')} ${pl.pawns}</span> <span class="pill">${ic('👑')} ${PR.countKings(S, p)}</span> <span class="pill">${ic('🏛')} ${PR.countRepubs(S, p)}</span> <span class="pill">${ic('🧊')} ${PR.concessions(S, p)}</span></h4><div class="tstrip">`;
    h += `<div class="tside">${slotsHTML(p, 'W', pl.W.slice().reverse(), hs, pickSlots, true)}</div>`;
    h += `<div class="tpc" style="background:none;border:0;padding:0"><img src="img/t/p${pl.bank + 1}.webp" style="width:58px;border-radius:6px;border:2px solid ${pcol(p)}" alt=""></div>`;
    h += `<div class="tside">${slotsHTML(p, 'E', pl.E, hs, pickSlots, false)}</div>`;
    h += '</div>';
    const pr = ['catholic', 'reform', 'islamic', 'law', 'discovery', 'patronage'].map(t => { const n = PR.prestige(S, p, t); return n ? `${ES.prestIc[t]}${n}` : ''; }).filter(Boolean).join(' ');
    h += `<div class="tmaids">Prestigio: ${pr || '—'}${pl.maids.length ? ' · Damas solteras: ' + pl.maids.map(u => PR.CBY[u].name).join(', ') : ''}</div></div>`;
  }
  const el = $('#pTab'); if (setH(el, h)) el.querySelectorAll('.slot').forEach(s => s.onclick = () => { const u = +s.dataset.u; const pk = s.classList.contains('pick'); if (pk) { slotPick(s.dataset.p, s.dataset.s, +s.dataset.i); return; } showCard(u, {}); });
}
function slotsHTML(p, side, arr, hs, pickSlots, rev) {
  const S = G.S; const n = S.pl[p][side].length;
  return arr.map((sl, k) => {
    const i = rev ? n - 1 - k : k;
    const imgs = sl.c.map(u => `<img class="cimg ${PR.isEmp(u) ? 'emp' : ''}" src="${cardImg(u, true)}" alt="" loading="lazy">`).join('');
    const hl = hs.find(x => (x.r.k === 'slot' && x.r.p === p && x.r.s === side && x.r.i === i) || (x.r.k === 'card' && sl.c.includes(x.r.u)) || (x.r.k === 'emp' && sl.c.includes(PR.uidE(x.r.i))));
    const pk = pickSlots.some(r => r.p === p && r.s === side && r.i === i);
    const sub = [];
    sl.c.forEach(u => { if (PR.isEmp(u)) S.emp[PR.eIdx(u)].subj.forEach(pc => sub.push(`<b style="background:${pc.t === 'p' ? pcol(pc.c) : (pc.c === 'w' ? '#ddd;color:#000' : pc.c === 'b' ? '#222' : '#c33')}">${pc.t === 'k' ? '♞' : pc.t === 'r' ? '♜' : ''}</b>`)); });
    const vs = sl.c.length > 1 ? `<span class="vs">${sl.c.length === 2 && !PR.isEmp(sl.c[1]) ? 'pareja' : 'vasallo'}</span>` : '';
    return `<div class="slot ${sl.b ? 'sil' : ''} ${hl ? 'hl2' : ''} ${pk ? 'pick' : ''}" style="--hc:${hl ? hl.c : '#f55'}" data-u="${sl.c[0]}" data-p="${p}" data-s="${side}" data-i="${i}"><div class="st">${imgs}</div>${sl.b ? `<img class="bish" src="img/s/${sl.b}b.webp" alt="Alfil">` : ''}<div class="subj">${sub.join('')}</div>${vs}</div>`;
  }).join('') || '<span style="color:var(--mute);font-size:12px;align-self:center">vacío</span>';
}
function slotPick(p, s, i) {
  const S = G.S; const mv = MV(S).filter(m => PR.describe(S, m).refs.some(r => r.k === 'slot' && r.p == p && r.s === s && r.i === i));
  if (mv.length === 1) applyMove(mv[0]); else if (mv.length) openSheet('Elige', mv.map(mvItem), true);
}
function renderLog() {
  const S = G.S; let h = ''; const hsT = lastOppEntries(viewer());
  const L = S.log.slice().reverse(); let lastTn = null;
  L.forEach((e, idx) => {
    const isNew = hsT.includes(e);
    const col = e.p >= 0 ? pcol(e.p) : '#777';
    const turn = e.t.startsWith('Turno de') || e.t.startsWith('Comienza');
    h += `<div class="lg ${turn ? 'turn' : ''} ${isNew && G.hl ? 'new' : ''}" style="--c:${col}" data-i="${S.log.length - 1 - idx}"><div>${esc(e.t)}</div></div>`;
  });
  const el = $('#pLog'); if (setH(el, h || '<p>Sin jugadas</p>')) el.querySelectorAll('.lg').forEach(d => d.onclick = () => { const e = S.log[+d.dataset.i]; if (e && e.r.length) { G.focus = e; render(); setTimeout(() => { if (G && G.focus === e) { G.focus = null; render(); } }, 5000); } });
}
function renderTop() {
  const S = G.S; const cur = S.cur;
  setH($('#turnInfo'), `<b>${esc(S.pl[cur].name)}</b>Turno ${S.tn} <span class="pips" title="Acciones que te quedan">${[0, 1].map(i => `<i class="${i >= S.acts.n ? 'on' : ''}"></i>`).join('')}</span>`);
  setH($('#players'), S.pl.map((p, i) => `<div class="pchip ${i === cur ? 'cur' : ''}">${UX.sym(i)}${esc(p.name)} <em>${ic('🪙')}${p.coins}</em><small>${ic('🃏')}${p.hand.length}</small></div>`).join(''));
  const me = viewer();
  if (setH($('#victs'), S.vict.map((v, i) => `<button class="vict ${v.on ? 'on' : ''} ${v.on && PR.canWin(S, me, v.k) ? 'can' : ''}" data-k="${v.k}" title="${ES.vict[v.k]}"><img src="img/s/vic${i + 1}${v.on ? 'b' : 'a'}.webp" alt=""></button>`).join(''))) $$('.vict').forEach(b => b.onclick = () => showVictory(b.dataset.k));
}
function renderDock() {
  const S = G.S; const me = viewer(); const who = PR.who(S); const myTurn = who === me && !isAI(who) && !S.over;
  const pl = S.pl[me];
  const mv = myTurn ? MV(S) : [];
  // prompt
  let pr = '';
  if (S.over) pr = 'Partida terminada';
  else if (isAI(who)) pr = `<span class="thinking">${esc(S.pl[who].name)} está pensando</span>`;
  else if (!myTurn) pr = `Turno de ${esc(S.pl[who].name)}`;
  else if (S.pend.length) { pr = esc(PR.promptFor(S)) + ` <button class="btn" id="btnOpen" style="padding:3px 10px">Ver opciones</button>`; }
  else pr = `<b>Tu turno</b> · acción ${Math.min(2, S.acts.n + 1)} de 2. Compra en el <u>Mercado</u>, juega una carta de tu mano o elige una acción.`;
  if (G.banner && myTurn) pr = `<span style="color:var(--red)">◐ ${esc(G.banner.name)}: ${G.banner.n} jugadas resaltadas en el mapa.</span> ` + pr;
  if (setH($('#prompt'), pr)) { const bo = $('#btnOpen'); if (bo) bo.onclick = () => openDecision(); }
  // mano
  const hand = $('#hand');
  const hh = pl.hand.map(c => { const can = myTurn && !S.pend.length && mv.some(m => m.t === 'play' && m.c === c); return `<div class="hcard ${can ? 'can' : ''}" data-c="${c}"><img src="img/t/${c}.webp" alt="${esc(PR.CBY[c].name)}"></div>`; }).join('') || '';
  if (setH(hand, hh)) hand.querySelectorAll('.hcard').forEach(d => d.onclick = () => handClick(+d.dataset.c, myTurn));
  // acciones
  const a = $('#actions'); let b = '';
  if (myTurn && !S.pend.length) {
    const has = t => mv.filter(m => t(m));
    const sell = has(m => m.t === 'sell').length, opsE = has(m => m.t === 'ops' && m.side === 'E').length, opsW = has(m => m.t === 'ops' && m.side === 'W').length;
    const fE = has(m => m.t === 'fair' && m.line === 'E').length, fW = has(m => m.t === 'fair' && m.line === 'W').length, vic = has(m => m.t === 'victory'), pass = has(m => m.t === 'pass').length;
    const B = (a, on, ic, lb, cls) => `<button class="btn abtn ${on ? 'act' : ''} ${cls || ''}" data-a="${a}" ${on ? '' : 'disabled'}><span class="ai">${UX.ic(ic)}</span><span class="al">${lb}</span></button>`;
    b += B('sell', sell, '💱', 'Vender') + B('opsW', opsW, '⚙️', 'Ops Oeste') + B('opsE', opsE, '⚙️', 'Ops Este') + B('fairW', fW, '⛵', 'Feria Oeste') + B('fairE', fE, '⛵', 'Feria Este');
    if (vic.length) b += B('vic', 1, '🏆', 'Victoria', 'primary');
    if (pass) b += B('pass', 1, '⏭', 'Pasar', 'ghost');
  }
  if (setH(a, b)) a.querySelectorAll('button').forEach(x => x.onclick = () => actionClick(x.dataset.a));
  renderLs(myTurn, mv, pl);
}

/* ===== Móvil en horizontal: mapa a pantalla completa + desplegable de acciones ===== */
function drawer(tab) {
  const side = $('#side'); const open = tab && !(side.classList.contains('open') && side.dataset.tab === tab);
  side.classList.toggle('open', !!open); side.dataset.tab = tab || '';
  if (open) { const b = $(`#tabs button[data-tab="${tab}"]`); if (b) b.click(); }
}
function renderLs(myTurn, mv, pl) {
  const bar = $('#lsBar'), menu = $('#lsMenu'); if (!bar || !bar.offsetParent) return; const S = G.S;
  $('#lsPrompt').innerHTML = $('#prompt').innerHTML.replace(/<button[^>]*>.*?<\/button>/g, '');
  const it = (ic, t, f, cls) => ({ ic, t, f, cls });
  const L = [];
  if (S.over) { } else if (myTurn && S.pend.length) L.push(it('❔', 'Ver opciones de la decisión pendiente', () => openDecision(), 'act'));
  else if (myTurn) {
    pl.hand.forEach(c => { const can = mv.some(m => m.t === 'play' && m.c === c); L.push(it('🃏', `Jugar carta: ${PR.cname(c)}`, () => handClick(c, true), can ? 'act' : '')); });
    L.push(it('🛒', 'Comprar del mercado…', () => drawer('market'), 'act'));
    $$('#actions button').forEach(b => L.push(it(b.querySelector('.ai').textContent || '•', b.querySelector('.al').textContent, () => actionClick(b.dataset.a), b.disabled ? 'off' : 'act', b.disabled)));
  }
  L.push(it('🏪', 'Mercado', () => drawer('market'))); L.push(it('📜', 'Muestrarios', () => drawer('tab'))); L.push(it('🗒️', 'Registro', () => drawer('log')));
  menu.innerHTML = L.map((x, i) => `<button class="lsi ${x.cls || ''}" data-i="${i}" ${x.cls === 'off' ? 'disabled' : ''}><span>${x.ic}</span>${esc(x.t)}</button>`).join('');
  menu.querySelectorAll('.lsi').forEach(b => b.onclick = () => { menu.hidden = true; $('#lsBtn').classList.remove('on'); L[+b.dataset.i].f(); });
}

function actionClick(a) {
  const S = G.S; const mv = MV(S);
  if (a === 'sell') openSheet('Vender una carta (+2 florines)', mv.filter(m => m.t === 'sell').map(mvItem), true);
  else if (a === 'opsW') applyMove(mv.find(m => m.t === 'ops' && m.side === 'W'));
  else if (a === 'opsE') applyMove(mv.find(m => m.t === 'ops' && m.side === 'E'));
  else if (a === 'fairW') applyMove(mv.find(m => m.t === 'fair' && m.line === 'W'));
  else if (a === 'fairE') applyMove(mv.find(m => m.t === 'fair' && m.line === 'E'));
  else if (a === 'vic') openSheet('Declarar victoria', mv.filter(m => m.t === 'victory').map(mvItem), true);
  else if (a === 'pass') applyMove(mv.find(m => m.t === 'pass'));
}
function handClick(c, myTurn) {
  const S = G.S;
  if (!myTurn || S.pend.length) { showCard(c, {}); return; }
  const mv = MV(S).filter(m => m.t === 'play' && m.c === c);
  showCard(c, { play: mv, sell: MV(S).find(m => m.t === 'sell' && m.u === c) });
}
function mvItem(m) { const d = PR.describe(G.S, m); return { ic: d.ic, t: d.t, s: d.s, g: d.g, refs: d.refs, m, onClick: () => applyMove(m) }; }

/* ============== Hoja de decisión ============== */
function openDecision() {
  const S = G.S; const mv = MV(S); const f = S.pend[S.pend.length - 1];
  const items = mv.map(mvItem);
  openSheet(PR.promptFor(S) || 'Elige', items, false);
}
function openSheet(title, items, closable) {
  const sh = $('#sheet'); sh.hidden = false; sh.classList.remove('hasSel');
  let groups = []; const gm = {};
  items.forEach(it => { const g = it.g || ''; if (!gm[g]) { gm[g] = []; groups.push(g); } gm[g].push(it); });
  let h = `<div class="sh"><span>${esc(title)}</span><button class="icon" id="shX" title="Ocultar">▾</button></div><div class="sb">`;
  let n = 0;
  groups.forEach(g => { if (g && groups.length > 1) h += `<div class="grp">${esc(g)}</div>`; gm[g].forEach(it => { h += `<button class="mv" data-n="${n}"><span class="ic">${UX.ic(it.ic)}</span><span class="mt"><b>${esc(it.t)}</b>${it.s ? `<small>${esc(it.s)}</small>` : ''}<em class="cfh">Toca de nuevo para confirmar</em></span>${it.m ? '<span class="qh" role="button" title="Reglas aplicables">?</span>' : ''}</button>`; it.n = n++; }); });
  h += '</div>';
  sh.innerHTML = h;
  const flat = groups.flatMap(g => gm[g]); G._items = flat;
  sh.querySelectorAll('.mv').forEach(b => { const it = flat[+b.dataset.n]; const q = b.querySelector('.qh'); if (q) q.onclick = ev => { ev.stopPropagation(); showRuleHelp(it.m); }; b.onclick = () => {
    if (!twoTap() || !it.m || flat.length < 2) { snd('ok'); return it.onClick(); }
    if (b.classList.contains('sel')) { snd('ok'); return it.onClick(); }
    snd('sel'); sh.querySelectorAll('.mv.sel').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); sh.classList.add('hasSel');
    hover(it.refs); b.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    if (it.refs && it.refs.length) UX.focusRefs(it.refs, sh.offsetHeight);
  }; b.onmouseenter = () => { if (!twoTap()) hover(it.refs); }; b.onmouseleave = () => { if (!twoTap()) hover(null); }; });
  $('#shX').onclick = () => { closeSheet(); }; guideHL();
}
function hover(refs) { G.hov = refs; const hs = (refs || []).map(r => ({ r, c: '#6fe177', n: 0, f: 1 })); G.hovSet = hs; renderBoardHover(); }
function renderBoardHover() { const svg = $('#ov'); svg.querySelectorAll('.hv').forEach(x => x.remove()); if (!(G.hov && G.hov.length)) return; const S = G.S; let h = ''; (G.hov || []).forEach(r => { let x, y; if (r.k === 'city') { const c = D.MAP_EMPIRES[r.card][S.side[r.card]][r.idx]; const o = mcPos(r.card); x = o.x + c.x; y = o.y + c.y; } else if (r.k === 'border') { const bd = D.MAP_BORDERS[r.key]; x = bd.x; y = bd.y; } else if (r.k === 'map') { const o = mcPos(r.i); h += `<rect class="hv" x="${o.x + 6}" y="${o.y + 6}" width="382" height="590" rx="14" fill="none" stroke="#6fe177" stroke-width="8" style="pointer-events:none"/>`; return; } if (x != null) h += `<circle class="hv hl" style="--hc:#6fe177;pointer-events:none" cx="${x}" cy="${y}" r="48"/>`; }); svg.insertAdjacentHTML('beforeend', h); }
function closeSheet() { const sh = $('#sheet'); sh.hidden = true; sh.classList.remove('hasSel'); sh.style.transform = ''; if (G) { G.hov = null; if ($('#ov')) renderBoardHover(); } }

/* ============== Modales ============== */
function showModal(html) { const m = $('#modal'); m.hidden = false; m.innerHTML = `<div class="box">${html}</div>`; m.onclick = e => { if (e.target === m) m.hidden = true; }; $$('#modal [data-close]').forEach(b => b.onclick = () => m.hidden = true); return m; }
function cardInfo(u) {
  const S = G.S; const row = (ic, k, v) => `<div class="ci"><span class="cik">${ic} ${k}</span><span class="civ">${v}</span></div>`;
  if (PR.isEmp(u)) { const i = PR.eIdx(u); const e = S.emp[i]; return row(ic('👑'), 'Imperio', `<b>${ES.empFull[i]}</b> — ${e.face === 'K' ? 'Reino' : 'República'}${e.lord != null ? ' (Vasallo)' : ''}`) + row(ic('⚙️'), 'Operaciones', PR.uidOps(S, u).map(o => `${ic(ES.opIc[o.op] || '')} ${ES.op[o.op]}${o.side ? ' (' + (o.side === 'E' ? 'Este' : 'Oeste') + ')' : ''}`).join(' · ')); }
  const cd = PR.CBY[u]; let t = '';
  t += row('🏷', 'Carta', `<b>${esc(PR.cname(u))}</b> · ${ES.loc(cd.loc)}`);
  if (cd.kind === 'scholar') t += row('🎓', 'Tipo', 'Erudito (sin Agentes)');
  if (cd.agents.length) t += row('🧑‍🤝‍🧑', 'Agentes', cd.agents.map(a => `${a.n || 1}× ${ES.piece[a.p]}${a.c ? ' ' + ES.col[a.c] : ''}`).join(', '));
  if (cd.prestige) t += row('⭐', 'Prestigio', ES.prest[cd.prestige]);
  if (cd.bomb) t += row('💥', 'Ahora o nunca', ES.bomb[cd.bomb.type] + (cd.bomb.rel ? ' (' + cd.bomb.rel.map(r => ES.rel2[r]).join(' / ') + ')' : ''));
  if (cd.ops.length) t += row('⚙️', 'Operaciones', cd.ops.map(o => `${ES.opIc[o.op] || ''} ${ES.op[o.op]}`).join(' · '));
  const ab = (cd.ab || []).map(a => ES.abil[a]).filter(Boolean); if (cd.ability && ES.abil[cd.ability]) ab.push(ES.abil[cd.ability]);
  if (cd.torch) ab.push('🔥 ' + ES.torch[cd.torch]);
  if (ab.length) t += row('✨', 'Habilidad', ab.join(' '));
  return t;
}
function showCard(u, o) {
  let b = ''; if (o.buy) b += `<button class="btn primary" id="mBuy">Comprar (${o.buy.pos} florines)</button> `;
  if (o.play && o.play.length) o.play.forEach((m, i) => { const d = PR.describe(G.S, m); b += `<button class="btn primary" data-pm="${i}" style="margin:3px 3px 3px 0">${d.ic} ${esc(d.t)}${d.s ? ' — ' + esc(d.s) : ''}</button><br>`; });
  if (o.sell) b += `<button class="btn" id="mSell">💱 Vender (+${PR.sellValue(G.S, viewer(), u)})</button> `;
  const m = showModal(`<div class="cv"><img class="big" src="${cardImg(u, false)}" alt=""><div class="cinfo">${cardInfo(u)}</div></div><div class="cacts">${b}</div><p><button class="btn" data-close>Cerrar</button></p>`);
  const act = mm => { m.hidden = true; applyMove(mm); };
  if (o.buy) $('#mBuy').onclick = () => act(o.buy);
  if (o.sell) $('#mSell').onclick = () => act(o.sell);
  if (o.play) $$('#modal [data-pm]').forEach(x => x.onclick = () => act(o.play[+x.dataset.pm]));
}
function showVictory(k) {
  const S = G.S; const v = S.vict.find(x => x.k === k); const me = viewer();
  showModal(`<h3>${ES.vict[k]}</h3><p>${ES.victDesc[k]}</p><p>Estado: <b>${v.on ? 'ACTIVA' : 'inactiva'}</b> (se activa al comprar un Cometa). ${v.on && PR.canWin(S, me, k) ? '<br><b style="color:var(--green)">¡Cumples las condiciones ahora! Puedes declararla como acción.</b>' : ''}</p><p><button class="btn" data-close>Cerrar</button></p>`);
}
let RULES = null;
async function showRules(openId) { if (!openId) return showDocs(); return showRulesText(openId); }
async function showRulesText(openId) {
  const m = $('#modal'); m.hidden = false;
  m.innerHTML = `<div class="box rv"><div class="rvh"><h3>Reglamento</h3><button class="btn" data-close>✕</button></div><p>Cargando…</p></div>`;
  m.onclick = e => { if (e.target === m) m.hidden = true; };
  $$('#modal [data-close]').forEach(b => b.onclick = () => m.hidden = true);
  if (!RULES) { try { RULES = await (await fetch('data/rules.json')).json(); } catch (e) { m.querySelector('.box').innerHTML += '<p>No se pudo cargar el reglamento (sin conexión y aún no guardado).</p>'; return; } }
  const esc = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const hl = (t, q) => { t = esc(t); if (!q) return t; const r = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'); return t.replace(r, '<mark>$1</mark>'); };
  const paras = t => t.split(/\n+/).map(l => l.trim()).filter(l => l && !/^\d{1,2}$|^Pax Renaissance$/.test(l));
  m.innerHTML = `<div class="box rv"><div class="rvh"><h3>Reglamento</h3><div class="rvt"><button class="btn sm" id="rvText">Texto</button><button class="btn sm" id="rvPages">PDF</button><button class="btn sm" data-close>✕</button></div></div>
   <input id="rvQ" type="search" placeholder="Buscar en las reglas…" autocomplete="off">
   <div class="rvb"><nav id="rvNav"></nav><div id="rvMain"></div></div></div>`;
  $$('#modal [data-close]').forEach(b => b.onclick = () => m.hidden = true);
  const nav = $('#rvNav'), main = $('#rvMain'); let mode = 'text', zoom = 1, curSec = openId || RULES.sections[2].id, curPage = 1;
  nav.innerHTML = RULES.sections.filter(s => s.id !== 's0').map(s => `<button data-s="${s.id}" class="${/^[A-M]\. |^GLOS|^TABLA|^PREPARACI/.test(s.title) ? 'top' : ''}">${esc(s.title)}</button>`).join('');
  const mark = () => { $('#rvText').classList.toggle('on', mode === 'text'); $('#rvPages').classList.toggle('on', mode === 'pages'); $$('#rvNav button').forEach(b => b.classList.toggle('cur', b.dataset.s === curSec)); };
  function showSec(id) {
    const s = RULES.sections.find(x => x.id === id); if (!s) return; curSec = id; curPage = s.page; mode = 'text';
    main.innerHTML = `<h4>${esc(s.title)}</h4><p class="pg">Página ${s.page} del PDF · <a href="#" id="rvGo">ver página original</a></p>` + paras(s.text).map(l => `<p>${esc(l)}</p>`).join('');
    main.scrollTop = 0; $('#rvGo').onclick = e => { e.preventDefault(); showPage(s.page); }; mark();
  }
  function showPage(n) {
    nav.classList.add('shut'); mode = 'pages'; curPage = Math.max(1, Math.min(21, n));
    main.innerHTML = `<div class="rvz"><button class="btn sm" id="pPrev">◀</button> <span>Pág. ${curPage}/21</span> <button class="btn sm" id="pNext">▶</button> <button class="btn sm" id="zOut">−</button><button class="btn sm" id="zIn">+</button></div><div class="rvimg"><img id="pImg" src="img/rules/p${curPage}.webp" alt="Página ${curPage}" style="width:${zoom * 100}%"></div>`;
    $('#pPrev').onclick = () => showPage(curPage - 1); $('#pNext').onclick = () => showPage(curPage + 1);
    $('#zIn').onclick = () => { zoom = Math.min(3, zoom + .25); $('#pImg').style.width = zoom * 100 + '%'; }; $('#zOut').onclick = () => { zoom = Math.max(.5, zoom - .25); $('#pImg').style.width = zoom * 100 + '%'; };
    mark();
  }
  function search(q) {
    q = q.trim(); if (q.length < 2) { showSec(curSec); return; }
    const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); const out = [];
    RULES.sections.forEach(s => { const ls = paras(s.title + '\n' + s.text); ls.forEach(l => { if (re.test(l)) out.push({ s, l }); }); });
    mode = 'text'; nav.classList.add('shut');
    main.innerHTML = `<h4>${out.length} resultado${out.length === 1 ? '' : 's'}</h4>` + out.slice(0, 60).map(o => `<div class="hit" data-s="${o.s.id}"><b>${esc(o.s.title)}</b> · pág. ${o.s.page}<br>${hl(o.l.length > 260 ? o.l.slice(0, 260) + '…' : o.l, q)}</div>`).join('');
    $$('#rvMain .hit').forEach(h => h.onclick = () => { $('#rvQ').value = ''; showSec(h.dataset.s); });
  }
  nav.onclick = e => { const b = e.target.closest('button[data-s]'); if (b) { $('#rvQ').value = ''; showSec(b.dataset.s); nav.classList.add('shut'); } };
  $('#rvText').onclick = () => { nav.classList.toggle('shut'); showSec(curSec); };
  $('#rvPages').onclick = () => showDocs('rules', curPage);
  $('#rvQ').oninput = e => search(e.target.value);
  showSec(curSec);
}
/* --- visor de PDFs del proyecto: desplegable de documento + buscador de palabras con resaltado sobre la página --- */
let DOCS = null;
const docImg = (d, n) => d.id === 'rules' ? `img/rules/p${n}.webp` : `img/docs/${d.id}_${n}.webp`;
async function showDocs(docId, page) {
  const m = $('#modal'); m.hidden = false;
  m.innerHTML = `<div class="box rv"><div class="rvh"><h3>Documentos</h3><button class="btn" data-close>✕</button></div><p>Cargando…</p></div>`;
  m.onclick = e => { if (e.target === m) m.hidden = true; };
  $$('#modal [data-close]').forEach(b => b.onclick = () => m.hidden = true);
  if (!DOCS) { try { DOCS = await (await fetch('data/docs.json')).json(); } catch (e) { m.querySelector('.box').innerHTML += '<p>No se pudieron cargar los documentos (sin conexión y aún no guardados).</p><p><button class="btn" id="rvRetry">Reintentar</button></p>'; $('#rvRetry').onclick = () => showDocs(docId, page); return; } }
  const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  m.innerHTML = `<div class="box rv"><div class="rvh"><select id="dSel" aria-label="Documento">${DOCS.map(d => `<option value="${d.id}">${esc(d.title)} · ${d.n} pág.</option>`).join('')}<option value="*">Buscar en todos los documentos</option></select><button class="btn sm" data-close aria-label="Cerrar">✕</button></div>
   <div class="dq"><input id="rvQ" type="search" placeholder="Buscar palabra o frase…" autocomplete="off"><button class="btn sm" id="dPrev" aria-label="Anterior">▲</button><button class="btn sm" id="dNext" aria-label="Siguiente">▼</button><button class="btn sm" id="dList">Lista</button></div>
   <div class="dinfo" id="dInfo" aria-live="polite"></div>
   <div class="rvb"><div id="rvMain"></div></div></div>`;
  $$('#modal [data-close]').forEach(b => b.onclick = () => m.hidden = true);
  const sel = $('#dSel'), main = $('#rvMain'), info = $('#dInfo');
  let cur = DOCS.find(d => d.id === docId) || DOCS[0], pg = Math.max(1, page || 1), Z0 = innerWidth < 700 ? 1.75 : 1, zoom = Z0, hits = [], hi = -1, q = '', listMode = false;
  sel.value = docId === '*' ? '*' : cur.id;
  const docOf = id => DOCS.find(d => d.id === id);
  function find(qq) {
    const toks = norm(qq).split(/\s+/).filter(Boolean); const out = [];
    if (!toks.length) return out;
    (sel.value === '*' ? DOCS : [cur]).forEach(d => d.pages.forEach((ws, pi) => {
      const nw = ws.map(w => norm(w[4]).replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ''));
      for (let i = 0; i < ws.length; i++) {
        let ok = true;
        for (let k = 0; k < toks.length; k++) { const w = nw[i + k]; if (w === undefined || !(k === toks.length - 1 ? w.includes(toks[k]) : (k === 0 ? w.endsWith(toks[k]) || w === toks[k] : w === toks[k]))) { ok = false; break; } }
        if (ok) out.push({ d, p: pi + 1, i, n: toks.length });
      }
    }));
    return out;
  }
  function snippet(h) { const ws = h.d.pages[h.p - 1]; const a = Math.max(0, h.i - 8), b = Math.min(ws.length, h.i + h.n + 10); return (a ? '… ' : '') + ws.slice(a, b).map((w, k) => (a + k >= h.i && a + k < h.i + h.n) ? `<mark>${esc(w[4])}</mark>` : esc(w[4])).join(' ') + (b < ws.length ? ' …' : ''); }
  function head() {
    info.textContent = q.trim() ? (hits.length ? `${hits.length} coincidencia${hits.length === 1 ? '' : 's'}${hi >= 0 ? ' · ' + (hi + 1) + '/' + hits.length : ''}` : 'Sin coincidencias') : '';
    $('#dList').classList.toggle('on', listMode);
  }
  function showList() {
    listMode = true; head();
    if (!hits.length) { main.innerHTML = '<p>Sin coincidencias.</p>'; return; }
    main.innerHTML = hits.slice(0, 200).map((h, k) => `<div class="hit" data-k="${k}"><b>${sel.value === '*' ? esc(h.d.title) + ' · ' : ''}pág. ${h.p}</b><br>${snippet(h)}</div>`).join('') + (hits.length > 200 ? `<p>Se muestran las 200 primeras. Concreta la búsqueda.</p>` : '');
    $$('#rvMain .hit').forEach(e => e.onclick = () => { hi = +e.dataset.k; goHit(); });
  }
  function showPageView() {
    listMode = false; const nPg = cur.n; pg = Math.max(1, Math.min(nPg, pg));
    const mine = hits.map((h, k) => ({ h, k })).filter(x => x.h.d === cur && x.h.p === pg);
    const rects = mine.map(({ h, k }) => { const ws = cur.pages[pg - 1].slice(h.i, h.i + h.n); return ws.map(w => `<i class="${k === hi ? 'cur' : ''}" style="left:${w[0] * 100}%;top:${w[1] * 100}%;width:${w[2] * 100}%;height:${w[3] * 100}%"></i>`).join(''); }).join('');
    main.innerHTML = `<div class="rvz"><button class="btn sm" id="pPrev" aria-label="Página anterior">◀</button><span>Pág. ${pg}/${nPg}</span><button class="btn sm" id="pNext" aria-label="Página siguiente">▶</button><button class="btn sm" id="zOut" aria-label="Alejar">−</button><button class="btn sm" id="zIn" aria-label="Acercar">+</button></div><div class="rvimg"><div class="dpg" style="width:${zoom * 100}%"><img src="${docImg(cur, pg)}" alt="${esc(cur.title)}, página ${pg}">${rects}</div></div>`;
    $('#pPrev').onclick = () => { pg--; showPageView(); }; $('#pNext').onclick = () => { pg++; showPageView(); };
    $('#zIn').onclick = () => { zoom = Math.min(3, zoom + .25); showPageView(); }; $('#zOut').onclick = () => { zoom = Math.max(.5, zoom - .25); showPageView(); };
    head();
    const c = main.querySelector('i.cur'); if (c) c.scrollIntoView({ block: 'center', inline: 'center' }); else main.scrollTop = 0;
  }
  function goHit() { const h = hits[hi]; if (!h) return; cur = h.d; if (sel.value !== '*') sel.value = cur.id; pg = h.p; showPageView(); }
  const run = () => { q = $('#rvQ').value; hits = find(q); hi = -1; if (!q.trim()) { showPageView(); return; } if (hits.length) { hi = 0; if (sel.value === '*' || listMode) { showList(); } else goHit(); } else { showPageView(); } };
  let tm; $('#rvQ').oninput = () => { clearTimeout(tm); tm = setTimeout(run, 200); };
  $('#rvQ').onkeydown = e => { if (e.key === 'Enter') { clearTimeout(tm); if (hits.length && q === $('#rvQ').value) step(1); else run(); } };
  const step = d => { if (!hits.length) return; hi = (hi + d + hits.length) % hits.length; goHit(); };
  $('#dNext').onclick = () => step(1); $('#dPrev').onclick = () => step(-1);
  $('#dList').onclick = () => { if (listMode) { showPageView(); } else { hits = hits.length ? hits : find($('#rvQ').value); showList(); } };
  sel.onchange = () => { if (sel.value === '*') { cur = DOCS[0]; } else { cur = docOf(sel.value); pg = 1; zoom = Z0; } hits = find($('#rvQ').value); q = $('#rvQ').value; hi = hits.length ? 0 : -1; if (sel.value === '*' && q.trim()) showList(); else showPageView(); };
  if (sel.value === '*') showList(); else showPageView();
}
async function showBrain() {
  let n = null; try { n = JSON.parse(localStorage.getItem('pr_net_v1')); } catch (e) { }
  const gl = +(localStorage.getItem('pr_games_learned') || 0);
  const m = showModal(`<h3>Cerebro de la IA</h3><p>La IA es una red neuronal que aprendió jugando miles de partidas contra sí misma. Sigue aprendiendo en tu dispositivo: de las partidas que juegas contra ella y entrenando por su cuenta.</p>
  <p>Partidas aprendidas en este dispositivo: <b>${gl}</b> · estado: <b>${n ? 'personalizado' : 'base'}</b></p>
  <p><button class="btn primary" id="bTrain">Entrenar 100 partidas ahora</button> <button class="btn" id="bReset">Restablecer cerebro base</button></p><p id="bProg"></p><p><button class="btn" data-close>Cerrar</button></p>`);
  $('#bReset').onclick = () => { localStorage.removeItem('pr_net_v1'); localStorage.removeItem('pr_games_learned'); loadNet().then(n => { PR.AI.net = n; if (worker) worker.postMessage({ cmd: 'net', net: n }); toast('Cerebro restablecido'); m.hidden = true; }); };
  $('#bTrain').onclick = async () => {
    if (!worker) { $('#bProg').textContent = 'El entrenamiento necesita Web Workers (abre la app desde un servidor o instálala).'; return; }
    $('#bTrain').disabled = true; $('#bProg').textContent = 'Entrenando…';
    const r = await callWorker({ cmd: 'train', games: 100 });
    localStorage.setItem('pr_net_v1', JSON.stringify(r.net)); localStorage.setItem('pr_games_learned', String(gl + r.games));
    worker.postMessage({ cmd: 'net', net: r.net }); PR.AI.net = r.net; $('#bProg').textContent = `Listo: ${r.games} partidas de entrenamiento.`; $('#bTrain').disabled = false;
  };
}
function showCover(who) {
  const c = $('#cover'); c.hidden = false; const S = G.S;
  c.innerHTML = `<div><h2>Turno de ${esc(S.pl[who].name)}</h2><p>Pasa el dispositivo a ${esc(S.pl[who].name)}. Su mano está oculta hasta que pulse el botón.</p><button class="btn primary big" id="cvGo">Soy ${esc(S.pl[who].name)}</button></div>`;
  $('#cvGo').onclick = () => { c.hidden = true; G.shown = who; G.banner = null; setBanner(); render(); };
}
function toast(t) { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 2200); }
async function gameOver() {
  const S = G.S; const w = S.over.winner; const why = { bankruptcy: 'Bancarrota: los demás bancos han quebrado', patronage: 'Victoria de Patrocinio (se agotaron los mazos)', holy: ES.vict.holy, imperial: ES.vict.imperial, globe: ES.vict.globe, renaissance: ES.vict.renaissance }[S.over.type];
  try { localStorage.removeItem('pr_save'); } catch (e) { }
  const humanWon = fixedView() ? w === G.me : null;
  const msg = fixedView() ? (humanWon ? '¡Has ganado!' : `Ha ganado ${esc(S.pl[w].name)}`) : `¡Gana ${esc(S.pl[w].name)}!`;
  showModal(`<h3>${msg}</h3><p>${why}</p><p>${S.pl.map(p => `${esc(p.name)}: 🪙${p.coins}`).join(' · ')}</p><p id="learnMsg"></p><p><button class="btn primary" id="again">Nueva partida</button> <button class="btn" data-close>Ver el tablero</button></p>`);
  $('#again').onclick = () => location.reload();
  if (G.mode === 'ai' && fixedView()) { try { localStorage.setItem('pr_profile', JSON.stringify(PR.AI.profileUpdate(getProfile(), S, G.me))); } catch (e) { } }
  if (G.mode === 'ai' && worker && G.rec.moves.length > 20) {
    $('#learnMsg').textContent = 'La IA está aprendiendo de esta partida…';
    const r = await callWorker({ cmd: 'learn', rec: G.rec });
    if (r.net) { localStorage.setItem('pr_net_v1', JSON.stringify(r.net)); localStorage.setItem('pr_games_learned', String(+(localStorage.getItem('pr_games_learned') || 0) + 1)); worker.postMessage({ cmd: 'net', net: r.net }); PR.AI.net = r.net; const e = $('#learnMsg'); if (e) e.textContent = 'La IA ha aprendido de esta partida y mejora para la siguiente.'; }
  }
}

/* ================= Render ================= */
function render() {
  if (!G) return;
  renderTop(); renderBoard(); renderMarket(); renderTableaus(); renderLog(); renderDock(); renderCoach(); guideHL();
  const S = G.S; const who = PR.who(S);
  const need = !S.over && !isAI(who) && S.pend.length && (fixedView() || G.shown === who);
  // banner
  const bn = $('#banner');
  if (G.banner && G.hl) {
    const sm = oppSummary(viewer()); const chips = sm.map(x => `<button class="chip ${G.hlOnly === x.p ? 'on' : ''}" data-p="${x.p}" style="--c:${pcol(x.p)}">${UX.sym(x.p)}${esc(S.pl[x.p].name)} · ${x.n}</button>`).join('');
    bn.hidden = false; bn.innerHTML = `<span>◐ Jugadas de ${sm.length > 1 ? 'los rivales' : 'tu rival'} (${sm.reduce((a, x) => a + x.n, 0)}), resaltadas en el mapa con el color de cada jugador${sm.length > 1 ? ' — toca uno para ver solo el suyo' : ''}:</span><span class="chips">${chips}</span><button class="btn" id="bnR">▶ Repetir</button><button class="btn" id="bnX">Entendido</button>`;
    bn.querySelectorAll('.chip').forEach(c => c.onclick = () => { const q = +c.dataset.p; G.hlOnly = G.hlOnly === q ? null : q; render(); });
    $('#bnR').onclick = () => startReplay();
    $('#bnX').onclick = () => { G.banner = null; G.hl = true; bn.hidden = true; G.hlOff = true; G.hlOnly = null; render(); };
  }
  else bn.hidden = true;
  if (isPortraitPhone()) {
    const myT = !S.over && !isAI(who) && (fixedView() || G.shown === who);
    if (!myT) { if ($('#side').classList.contains('open')) setDrawer(''); G.mkAuto = false; }
    else if (S.pend.length && pickMarket()) { if (!G.mkAuto) { G.mkAuto = true; setDrawer('market'); } }
    else if (G.mkAuto) { G.mkAuto = false; setDrawer(''); }
  }
  syncNav(); UX.afterRender();
  if (need && $('#sheet').hidden) { const f = S.pend[S.pend.length - 1]; if (!(f.k === 'ops' && !G.autoOps) && !pickTargets()) openDecision(); else if (f.k !== 'ops' && pickTargets()) { } }
}
// pestañas
function isPortraitPhone() { return window.matchMedia('(max-width:700px) and (orientation:portrait)').matches; }
function setDrawer(tab) { const side = $('#side'); if (!tab) { side.classList.remove('open'); side.dataset.tab = ''; syncNav(); return; } if (!side.dataset.snap) side.dataset.snap = 'half'; if (!side.classList.contains('open')) UX.applySnap(); side.classList.add('open'); side.dataset.tab = tab; const b = $(`#tabs button[data-tab="${tab}"]`); if (b) b.click(); syncNav(); }
function syncNav() { const side = $('#side'); const t = side.classList.contains('open') ? side.dataset.tab : ''; $$('#navBar .navb').forEach(b => { const on = b.dataset.nav === t; b.classList.toggle('on', on); const a = b.querySelector('b'); if (a) a.textContent = on ? '▼' : '▲'; }); }
function initTabs() {
  $$('#navBar .navb').forEach(b => b.onclick = () => { const side = $('#side'); const same = side.classList.contains('open') && side.dataset.tab === b.dataset.nav; setDrawer(same ? '' : b.dataset.nav); snd('tap'); });
  $('#boardWrap').addEventListener('pointerdown', e => { if (isPortraitPhone() && $('#side').classList.contains('open') && !e.target.closest('#boardTools,#banner')) setDrawer(''); });
  $('#lsBtn').onclick = () => { const m = $('#lsMenu'); m.hidden = !m.hidden; $('#lsBtn').classList.toggle('on', !m.hidden); $('#side').classList.remove('open'); };
  $('#lsClose').onclick = () => setDrawer('');
  $$('#tabs button').forEach(b => b.onclick = () => { $('#side').dataset.tab = b.dataset.tab; syncNav(); $$('#tabs button').forEach(x => x.classList.toggle('on', x === b)); $$('.pane').forEach(p => p.classList.remove('on')); $('#p' + { market: 'Market', tab: 'Tab', log: 'Log' }[b.dataset.tab]).classList.add('on'); });
  $('#btnMenu').onclick = () => {
    const m = showModal(`<h3>Menú</h3><p><button class="btn" id="mConf"></button><br><small style="color:var(--mute)">Si está activada, antes de ejecutar cada acción se muestra un resumen con Confirmar y Cancelar.</small></p><p><button class="btn" id="mTwo"></button> <button class="btn" id="mSnd"></button></p><p><button class="btn" id="mCam"></button> <button class="btn" id="mSpd"></button></p><p><button class="btn" id="mUndoAll">↶ Deshacer todo lo posible de este turno</button></p><p><button class="btn primary" id="mSave">💾 Guardar partida</button> <button class="btn" id="mLoad">📂 Partidas guardadas</button></p><p><button class="btn" id="mRep">▶ Repetición de las jugadas del rival</button></p><p><button class="btn" id="mNew">Abandonar y volver al inicio</button></p>${G.mode === 'net' ? '<p><button class="btn" id="mNet">Reconectar con el rival</button></p>' : ''}<p><button class="btn" id="mCoach"></button> <button class="btn" id="mTut">Tutorial</button></p><p><button class="btn" id="mRules">Reglamento</button> <button class="btn" id="mBrain">Cerebro de la IA</button></p><p><button class="btn" data-close>Cerrar</button></p>`);
    const lab = () => { $('#mConf').textContent = 'Confirmar mis acciones: ' + (confirmOn() ? 'ACTIVADO' : 'desactivado'); };
    lab(); const cl = () => { $('#mCoach').textContent = 'Entrenador: ' + (G.guided || coachOn() ? 'ACTIVADO' : 'desactivado'); }; cl();
    $('#mCoach').onclick = () => { const on = !(G.guided || coachOn()); G.guided = false; try { localStorage.setItem('pr_coach', on ? '1' : '0'); } catch (e) { } cl(); renderCoach(); };
    const l2 = () => { $('#mTwo').textContent = 'Confirmar con 2º toque: ' + (twoTap() ? 'SÍ' : 'no'); $('#mSnd').textContent = 'Sonidos: ' + (sndOn() ? 'SÍ' : 'no'); $('#mCam').textContent = 'Cámara guiada: ' + (camOn() ? 'SÍ' : 'no'); $('#mSpd').textContent = 'Velocidad de vídeo y cámara: ' + (vspeed() === .5 ? '×½' : '×1'); }; l2();
    $('#mCam').onclick = () => { try { localStorage.setItem('pr_cam', camOn() ? '0' : '1'); } catch (e) { } l2(); };
    $('#mSpd').onclick = () => { setVspeed(vspeed() === .5 ? 1 : .5); l2(); };
    $('#mUndoAll').onclick = () => { $('#modal').hidden = true; undoTurn(true); };
    $('#mTwo').onclick = () => { try { localStorage.setItem('pr_twotap', twoTap() ? '0' : '1'); } catch (e) { } l2(); };
    $('#mSnd').onclick = () => { try { localStorage.setItem('pr_snd', sndOn() ? '0' : '1'); } catch (e) { } l2(); snd('ok'); };
    $('#mTut').onclick = showTutorial;
    $('#mConf').onclick = () => { try { localStorage.setItem('pr_confirm', confirmOn() ? '0' : '1'); } catch (e) { } lab(); };
    $('#mSave').onclick = () => { m.hidden = true; saveSlot(); };
    $('#mLoad').onclick = () => showSlots();
    $('#mRep').onclick = () => { m.hidden = true; startReplay(); };
    $('#mNew').onclick = () => { save(); location.reload(); }; if ($('#mNet')) $('#mNet').onclick = () => { m.hidden = true; netDialog(G.role, null, true); }; $('#mRules').onclick = () => showRules(); $('#mBrain').onclick = showBrain;
  };
}
document.addEventListener('DOMContentLoaded', () => {
  initHome(); initTabs(); startWorker();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    const st = $('#offState'); const show = m => {
      const ok = m.t === 'ready'; try { if (ok) localStorage.setItem('pr_offline_ok', String(Date.now())); } catch (e) { }
      if (st) { st.className = ok ? 'off ok' : 'off'; st.innerHTML = ok ? '<b>✔ Todo descargado</b> · ya puedes jugar sin conexión' : `Descargando el juego para jugar sin conexión… ${Math.round(100 * m.done / m.n)}% <i><u style="width:${Math.round(100 * m.done / m.n)}%"></u></i>`; }
      const mo = $('#mOff'); if (mo) mo.textContent = ok ? '✔ Sin conexión: listo' : 'Descargando… ' + Math.round(100 * m.done / m.n) + '%';
    };
    try { if (localStorage.getItem('pr_offline_ok') && st) { st.className = 'off ok'; st.innerHTML = '<b>✔ Todo descargado</b> · ya puedes jugar sin conexión'; } } catch (e) { }
    navigator.serviceWorker.addEventListener('message', e => e.data && show(e.data));
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(r => { (r.active || navigator.serviceWorker.controller).postMessage('status'); }).catch(() => { });
  }
});
/* ===== UX móvil: iconos propios, símbolos por jugador, sonidos, animaciones, gestos y caché de jugadas ===== */
const RMq = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

/* --- caché de PR.moves: se invalida con cada PR.apply --- */
let _mvVer = 0, _mvC = { S: null, v: -1, mv: null };
(function () {
  const ap = PR.apply;
  PR.apply = function () { _mvVer++; return ap.apply(this, arguments); };
})();
function MV(S) { if (_mvC.S === S && _mvC.v === _mvVer && _mvC.mv) return _mvC.mv; const mv = PR.moves(S); _mvC = { S, v: _mvVer, mv }; return mv; }

/* --- sonidos cortos (iOS no permite vibrar desde la web) --- */
let _ac = null;
function sndOn() { try { return localStorage.getItem('pr_snd') !== '0'; } catch (e) { return true; } }
function snd(kind) {
  if (!sndOn()) return;
  try {
    _ac = _ac || new (window.AudioContext || window.webkitAudioContext)(); if (_ac.state === 'suspended') _ac.resume();
    const T = { tap: [[540, .03]], sel: [[700, .035]], ok: [[520, .05], [780, .08]], coin: [[1180, .04], [1560, .08]], card: [[330, .05], [250, .06]], err: [[170, .14]] }[kind] || [];
    let t = _ac.currentTime;
    T.forEach(([f, d]) => { const o = _ac.createOscillator(), g = _ac.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.1, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(_ac.destination); o.start(t); o.stop(t + d + .02); t += d * .9; });
  } catch (e) { }
}
document.addEventListener('pointerdown', () => { try { if (_ac && _ac.state === 'suspended') _ac.resume(); } catch (e) { } }, { passive: true });

/* --- iconos propios (trazo, un solo color; sustituyen a los emojis, que cambian según el dispositivo) --- */
const ICONS = {
  coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.5h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4"/>',
  card: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6"/>',
  sell: '<path d="M6 8h12l-3-3M18 16H6l3 3"/>',
  gear: '<circle cx="12" cy="12" r="3.5"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  ship: '<path d="M3 15h18l-3 5H6zM12 3v12M12 4l6 9h-6"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8"/>',
  skip: '<path d="M5 5l9 7-9 7zM18 5v14"/>',
  market: '<path d="M3 10l9-6 9 6M5 10v9M19 10v9M9 19v-6M15 19v-6M3 19h18"/>',
  scroll: '<path d="M6 4h12v14a2 2 0 0 1-2 2H8M6 4a2 2 0 0 0-2 2v1h2M9 9h6M9 13h6"/>',
  log: '<path d="M5 6h14M5 12h14M5 18h9"/>',
  crown: '<path d="M4 18h16l1-10-5 4-4-7-4 7-5-4z"/>',
  bishop: '<path d="M12 3v2M12 5c-3 3-4 5-4 8h8c0-3-1-5-4-8zM7 17h10M8 20h8"/>',
  sword: '<path d="M20 4l-9 9M16 4h4v4M9 11l4 4M6 18l-2 2M7 14l3 3"/>',
  bag: '<path d="M8 8h8l2 12H6zM9 8a3 3 0 0 1 6 0"/>',
  chain: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
  vote: '<path d="M4 15h16v5H4zM8 15V9h8v6M10 12l1.5 1.5L14 11"/>',
  skull: '<path d="M12 3a7 7 0 0 0-5 12v3h10v-3A7 7 0 0 0 12 3z"/><circle cx="9" cy="11" r="1.4"/><circle cx="15" cy="11" r="1.4"/><path d="M10 18v-2M14 18v-2"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 2v4M12 18v4"/>',
  swords: '<path d="M5 5l14 14M19 5L5 19M3 7l4-4M17 21l4-4"/>',
  bomb: '<circle cx="11" cy="14" r="7"/><path d="M15 8l3-3M18 3v2M20 5h-2"/>',
  bolt: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
  fire: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
  queen: '<circle cx="12" cy="7" r="3"/><path d="M6 21c0-5 2-8 6-8s6 3 6 8z"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  flag: '<path d="M5 21V4M5 5h12l-3 4 3 4H5"/>',
  flip: '<path d="M4 12a8 8 0 0 1 14-5M18 3v4h-4M20 12a8 8 0 0 1-14 5M6 21v-4h4"/>',
  helm: '<path d="M5 18v-7a7 7 0 0 1 14 0v7zM5 14h14M12 14v4"/>',
  pin: '<path d="M12 21s-6-6-6-11a6 6 0 0 1 12 0c0 5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/>',
  cube: '<path d="M12 3l8 4v10l-8 4-8-4V7zM4 7l8 4 8-4M12 11v10"/>',
  trash: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>',
  pawn: '<rect x="7" y="7" width="10" height="10" rx="1.5"/>',
  scales: '<path d="M12 4v16M7 20h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c2 0 2-2 1-3s0-3 2-3h3a3 3 0 0 0 3-3 9 9 0 0 0-9-9z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',
  undo: '<path d="M9 7H4V2M4 7a9 9 0 1 1-1 8"/>'
};
const EMO = { '🪙': 'coin', '🃏': 'card', '💱': 'sell', '⚙️': 'gear', '⚙': 'gear', '⛵': 'ship', '🏆': 'trophy', '⏭': 'skip', '⏭️': 'skip', '🛒': 'market', '🏛': 'market', '📜': 'scroll', '🗒': 'log', '🗒️': 'log', '👑': 'crown', '♝': 'bishop', '🗡️': 'sword', '💰': 'bag', '⛓️': 'chain', '🗳️': 'vote', '☠️': 'skull', '☠': 'skull', '🏹': 'target', '⚔️': 'swords', '💣': 'bomb', '⚡': 'bolt', '🔥': 'fire', '👸': 'queen', '✔️': 'check', '✖️': 'x', '🕊️': 'flag', '🔄': 'flip', '🪖': 'helm', '📍': 'pin', '🧊': 'cube', '💀': 'skull', '🗑️': 'trash', '▪': 'pawn', '⚖': 'scales', '🎨': 'palette', '❔': 'target', '•': null };
function ico(n) { return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${n}"/></svg>`; }
function ic(s) { const n = EMO[s]; return n ? ico(n) : (s == null ? '' : String(s)); }
(function () {
  const sp = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' + Object.keys(ICONS).map(k => `<symbol id="i-${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICONS[k]}</symbol>`).join('') + '</defs></svg>';
  const ins = () => document.body.insertAdjacentHTML('afterbegin', sp);
  if (document.body) ins(); else document.addEventListener('DOMContentLoaded', ins);
})();

/* --- símbolo por jugador (además del color) --- */
function shapeEl(b, x, y, r, fill, stroke) {
  const st = stroke ? ` stroke="${stroke}" stroke-width="2"` : '';
  switch ((b || 0) % 4) {
    case 0: return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${st}/>`;
    case 1: return `<polygon points="${x},${y - r} ${x + r * 1.05},${y + r * .85} ${x - r * 1.05},${y + r * .85}" fill="${fill}"${st}/>`;
    case 2: return `<rect x="${x - r * .88}" y="${y - r * .88}" width="${r * 1.76}" height="${r * 1.76}" rx="${r * .15}" fill="${fill}"${st}/>`;
    default: return `<polygon points="${x},${y - r * 1.1} ${x + r * 1.1},${y} ${x},${y + r * 1.1} ${x - r * 1.1},${y}" fill="${fill}"${st}/>`;
  }
}
const _bankOf = p => (G && G.S.pl[p]) ? G.S.pl[p].bank : 0;

/* --- velocidad (×1 / ×½) y cámara guiada --- */
function vspeed() { try { return localStorage.getItem('pr_vspeed') === '0.5' ? 0.5 : 1; } catch (e) { return 1; } }
function vmult() { return vspeed() === 0.5 ? 2 : 1; }
function setVspeed(v) { try { localStorage.setItem('pr_vspeed', String(v)); } catch (e) { } UX.tools(); toast('Velocidad ' + (v === 0.5 ? '×½ (la mitad)' : '×1 (normal)') + ': cámara de la IA y repetición'); if (REP && REP.playing) replayTick(); }
function camOn() { try { return localStorage.getItem('pr_cam') !== '0'; } catch (e) { return true; } }

/* --- deshacer dentro de tu turno ---
   Se puede volver atrás mientras nada aleatorio haya ocurrido: si una acción roba/revela una carta del mazo o el rival decide algo,
   el punto anterior deja de ser alcanzable (si no, podrías repetir la acción hasta que el azar te favoreciera). */
function undoPrep(m) {
  const S = G.S; if (G.mission || G.guided || G.mode === 'net') return null;
  let d = ''; try { d = PR.describe(S, m).t; } catch (e) { }
  return { s: JSON.stringify(S), n: G.rec.moves.length, owner: S.cur, tn: S.tn, mover: PR.who(S), deck: S.deck.E.length + S.deck.W.length, rng: S.rng, desc: d };
}
function undoPost(pre) {
  if (!pre) { G.undo = []; G.undoWhy = ''; return; }
  const S = G.S; G.undo = G.undo || [];
  if (G.undoOwner !== pre.owner || G.undoTn !== pre.tn) { G.undo = []; G.undoWhy = ''; }
  G.undoOwner = pre.owner; G.undoTn = pre.tn;
  if (pre.mover !== pre.owner) { G.undo = []; G.undoWhy = 'el rival tomó una decisión'; return; }
  if (S.cur !== pre.owner || S.tn !== pre.tn || S.over) { G.undo = []; G.undoWhy = ''; return; }
  G.undo.push({ s: pre.s, n: pre.n, desc: pre.desc });
  if (S.rng !== pre.rng || S.deck.E.length + S.deck.W.length !== pre.deck) { G.undo = []; G.undoWhy = 'esa acción reveló una carta nueva del mazo (resultado aleatorio)'; }
}
function undoValid() { const S = G.S; return !S.over && !isAI(S.cur) && viewer() === S.cur && G.undoOwner === S.cur && G.undoTn === S.tn; }
function undoTurn(all) {
  if (!G || G.S.over) return;
  const ok = undoValid();
  if (!ok || !(G.undo && G.undo.length)) { toast(ok && G.undoWhy ? 'No se puede deshacer más: ' + G.undoWhy : 'No hay nada que deshacer en este turno'); return; }
  let e; do { e = G.undo.pop(); } while (all && G.undo.length);
  stopReplay(true); G.S = JSON.parse(e.s); G.rec.moves.length = e.n; G.focus = null; G.hov = null; G.pickSel = null; G.pzSig = ''; closeSheet();
  snd('tap'); save(); render();
  toast('Deshecho: ' + (e.desc || 'última acción') + (G.undo.length ? ` · puedes deshacer ${G.undo.length} más` : G.undoWhy ? ' · no se puede ir más atrás: ' + G.undoWhy : ''));
}

const UX = {
  ver: () => _mvVer, ic,
  sym(p) { return `<svg class="sym" viewBox="0 0 16 16" style="color:${pcol(p)}" aria-hidden="true">${shapeEl(_bankOf(p), 8, 8, 6.5, 'currentColor')}</svg>`; },
  shape(p, x, y, r, c) { return shapeEl(_bankOf(p), x, y, r, c, '#000'); },
  dash(p) { return ['none', '18 9', '5 9', '26 7 5 7'][_bankOf(p) % 4]; },

  /* animación de la cámara */
  anim(fn) {     const b = $('#board'); if (RMq()) { fn(); return; } b.style.setProperty('--camdur', (.34 * vmult()) + 's'); b.classList.add('anim'); fn(); clearTimeout(UX._at); UX._at = setTimeout(() => b.classList.remove('anim'), 420 * vmult()); },
  focusBox(b, inset) {
    const w = $('#boardWrap'); const W = w.clientWidth, H = w.clientHeight - (inset || 0); if (!W || H < 60) return;
    const pad = 120, bw = b.x1 - b.x0 + 2 * pad, bh = b.y1 - b.y0 + 2 * pad;
    const k = Math.max(view.fit, Math.min(view.fit * 4.2, Math.min(W / bw, H / bh)));
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    UX.anim(() => { view.k = k; view.x = W / 2 - cx * k; view.y = H / 2 - cy * k; clampView(); applyView(); }); G.autoZ = true;
  },
  focusItems(items) {
    if (!items || !items.length) return;
    const b = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
    items.forEach(t => { const r = t.r > 100 ? 190 : 0; b.x0 = Math.min(b.x0, t.x - r); b.x1 = Math.max(b.x1, t.x + r); b.y0 = Math.min(b.y0, t.y - r * 1.5); b.y1 = Math.max(b.y1, t.y + r * 1.5); });
    UX.focusBox(b, UX.inset());
  },
  focusRefs(refs, inset) {
    const S = G.S; const b = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }; let any = false;
    const add = (x, y) => { b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); any = true; };
    (refs || []).forEach(r => {
      if (r.k === 'city') { const c = D.MAP_EMPIRES[r.card][S.side[r.card]][r.idx]; if (c) { const o = mcPos(r.card); add(o.x + c.x, o.y + c.y); } }
      else if (r.k === 'border') { const bd = D.MAP_BORDERS[r.key]; if (bd) add(bd.x, bd.y); }
      else if (r.k === 'map' || r.k === 'emp') { const o = mcPos(r.i); add(o.x + 6, o.y + 6); add(o.x + 388, o.y + 596); }
    });
    if (any) UX.focusBox(b, inset);
  },
  inset() { const sh = $('#sheet'); return (!sh.hidden && isPortraitPhone()) ? sh.offsetHeight : (isPortraitPhone() ? 70 : 0); },

  /* barra de confirmación para elecciones directas en el mapa */
  cfbar(pk) {
    const el = $('#cfbar'); if (!el) return;
    if (!pk || !G.pickSel || !pk.map[G.pickSel]) { el.hidden = true; el._h = ''; return; }
    const mv = pk.map[G.pickSel]; const d = PR.describe(G.S, mv[0]);
    const t = mv.length > 1 ? `${mv.length} opciones aquí` : d.t;
    const html = `<span class="cft">${ic(d.ic)}<span><b>${esc(t)}</b>${mv.length === 1 && d.s ? `<small>${esc(d.s)}</small>` : ''}</span></span><button class="btn primary" id="cfOk2">Confirmar</button><button class="btn" id="cfNo2" aria-label="Cancelar">${ico('x')}</button>`;
    if (setH(el, html)) {
      $('#cfOk2').onclick = () => { G.pickSel = null; el.hidden = true; el._h = ''; snd('ok'); if (mv.length === 1) applyMove(mv[0]); else openSheet('Elige', mv.map(m => mvItem(m)), true); };
      $('#cfNo2').onclick = () => { G.pickSel = null; el.hidden = true; el._h = ''; renderBoard(); };
    }
    el.hidden = false;
  },
  tools() {
    const bs = $('#btnSpd'); if (bs) { bs.textContent = vspeed() === 0.5 ? '×½' : '×1'; bs.classList.toggle('on', vspeed() === 0.5); }
    const bu = $('#btnUndo'); if (!bu || !G) return; const ok = undoValid() && ((G.undo && G.undo.length) || G.undoWhy);
    bu.hidden = !ok; if (ok) { const n = G.undo ? G.undo.length : 0; bu.classList.toggle('off', !n); $('#undoN').textContent = n || ''; bu.title = n ? 'Deshacer la última acción de tu turno' : 'No se puede deshacer más: ' + G.undoWhy; }
    const bv = $('#btnVid'); if (bv) bv.classList.toggle('on', !!REP);
  },
  afterBoard() { UX.hitUpdate(); },
  hitUpdate() { const r = hitR(); $$('#ov .tgh').forEach(c => { const b = +c.dataset.r; c.setAttribute('r', b > 100 ? b : Math.max(b, r)); }); },

  afterRender() {
    // auto-zoom a la zona de la elección y vuelta a la vista general al terminar
    const pt = pickTargets(); const sig = pt ? pt.items.map(i => i.key).join('|') : '';
    if (sig && sig !== G.pzSig) { G.pzSig = sig; G.pickSel = null; UX.focusItems(pt.items); }
    else if (!sig && G.pzSig) { G.pzSig = ''; G.pickSel = null; }
    if (!sig && G.autoZ && $('#sheet').hidden && !REP && !G.camHold) { G.autoZ = false; UX.anim(fitView); }
    UX.cfbar(pt && G.pickSel ? pt : null); UX.tools();
    // florines
    const co = G.S.pl.map(p => p.coins);
    if (G._co && G._co.length === co.length) {
      let ch = false;
      co.forEach((c, i) => { const d = c - G._co[i]; if (d) { ch = true; const el = document.querySelector(`#players .pchip:nth-child(${i + 1})`); if (el) UX.float(el, (d > 0 ? '+' : '') + d, d > 0); } });
      if (ch) snd('coin');
    }
    G._co = co;
  },
  float(el, text, good) {
    if (RMq()) return; const r = el.getBoundingClientRect(); if (!r.width) return;
    const f = document.createElement('div'); f.className = 'fx ' + (good ? 'up' : 'dn'); f.innerHTML = ico('coin') + text;
    f.style.left = (r.left + r.width / 2) + 'px'; f.style.top = (r.bottom - 4) + 'px'; document.body.appendChild(f); setTimeout(() => f.remove(), 1100);
  },
  fly(src, from, to) {
    if (RMq() || !src || !from || !to) return;
    const g = new Image(); g.src = src; g.className = 'flyg'; g.alt = '';
    Object.assign(g.style, { left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px' }); document.body.appendChild(g);
    requestAnimationFrame(() => requestAnimationFrame(() => { g.style.transform = `translate(${to.left - from.left}px,${to.top - from.top}px) scale(${Math.max(.2, to.width / from.width)})`; g.style.opacity = '.25'; }));
    setTimeout(() => g.remove(), 700);
  },
  rectOf(sel) { const e = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!e) return null; const r = e.getBoundingClientRect(); return (r.width > 2 && r.height > 2) ? r : null; },
  vis(e) { const r = e && e.getBoundingClientRect(); return (r && r.width > 4 && r.bottom > 0 && r.top < innerHeight - 10 && r.right > 0 && r.left < innerWidth) ? r : null; },
  /* captura lo necesario antes de aplicar la jugada y devuelve la función que anima después de pintar */
  prep(m, fromAI) {
    const noop = () => { };
    try {
      if (RMq()) return noop;
      const S = G.S; const who = PR.who(S); const mine = who === viewer() && !isAI(who);
      let job = null;
      if (m.t === 'buy') {
        const el = document.querySelector(`.mcell[data-l="${m.line}"][data-p="${m.pos}"] img`); const src = el && el.src;
        let from = UX.vis(el); if (!from) { const w = UX.rectOf('#boardWrap'); if (w) from = { left: w.left + w.width / 2 - 35, top: w.top + w.height / 2 - 49, width: 70, height: 98 }; }
        job = () => { let to; if (mine) { const h = UX.rectOf('#hand') || UX.rectOf('#dock'); to = h && { left: h.left + 4, top: h.top, width: 46, height: 64 }; } else { const c = UX.rectOf(`#players .pchip:nth-child(${who + 1})`); to = c && { left: c.left + c.width / 2 - 15, top: c.top, width: 30, height: 42 }; } UX.fly(src, from, to); snd('card'); };
      } else if ((m.t === 'play' || m.t === 'sell') && mine) {
        const el = document.querySelector(`.hcard[data-c="${m.c != null ? m.c : m.u}"] img`); const src = el && el.src; const from = UX.vis(el);
        job = () => { const t = m.t === 'sell' ? UX.rectOf(`#players .pchip:nth-child(${who + 1})`) : (UX.rectOf('#navBar [data-nav="tab"]') || UX.rectOf('#tabs [data-tab="tab"]')); const to = t && { left: t.left + t.width / 2 - 15, top: t.top, width: 30, height: 42 }; UX.fly(src, from, to); };
      }
      return () => { requestAnimationFrame(() => { if (job) job(); if (fromAI) { const el = document.querySelector(`#players .pchip:nth-child(${who + 1})`); if (el) { el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse'); } } }); };
    } catch (e) { return noop; }
  },
  /* texto breve de la última jugada de otro jugador */
  say() { try { const e = G.S.log[G.S.log.length - 1]; if (e && e.p >= 0 && e.p !== viewer() && !/^(Turno de|Comienza)/.test(e.t)) toast(`${G.S.pl[e.p].name}: ${e.t}`.slice(0, 140)); } catch (x) { } }
};

/* ===== Gestos ===== */
function initGestures() {
  const bv = $('#btnVid'), bs = $('#btnSpd'), bu = $('#btnUndo');
  if (bv) bv.onclick = () => { snd('tap'); if (REP) stopReplay(); else startReplay('last'); };
  if (bs) bs.onclick = () => { snd('tap'); setVspeed(vspeed() === 0.5 ? 1 : 0.5); };
  if (bu) bu.onclick = () => undoTurn(false);
  const side = $('#side'), grip = $('#grip');
  const mainH = () => $('#main').clientHeight;
  const snaps = () => { const m = mainH(); return { half: Math.round(m * .5), full: Math.round(m * .86) }; };
  UX.sideH = () => { const s = snaps(); return side.dataset.snap === 'full' ? s.full : s.half; };
  UX.applySnap = () => { if (isPortraitPhone()) side.style.height = UX.sideH() + 'px'; else side.style.height = ''; };
  // la hoja inferior sigue al dedo y se ajusta a cerrada / media / completa
  let st = null, swallow = false;
  const down = e => { if (!isPortraitPhone() || !side.classList.contains('open')) return; if (e.target.closest('#lsClose')) return; st = { y: e.clientY, h: side.offsetHeight, t: performance.now(), ly: e.clientY, lt: performance.now(), v: 0, moved: false, id: e.pointerId, el: e.currentTarget }; };
  const move = e => {
    if (!st || e.pointerId !== st.id) return; const dy = e.clientY - st.y;
    if (!st.moved) { if (Math.abs(dy) < 7) return; st.moved = true; side.style.transition = 'none'; try { st.el.setPointerCapture(e.pointerId); } catch (x) { } }
    const now = performance.now(); st.v = (e.clientY - st.ly) / Math.max(1, now - st.lt); st.ly = e.clientY; st.lt = now;
    const s = snaps(); side.style.height = Math.max(40, Math.min(s.full, st.h - dy)) + 'px';
  };
  const up = e => {
    if (!st || e.pointerId !== st.id) return; const o = st; st = null; if (!o.moved) return;
    side.style.transition = ''; swallow = true; setTimeout(() => swallow = false, 60);
    const s = snaps(); const h = side.offsetHeight - o.v * 160; // la inercia empuja hacia donde va el dedo
    const c = [[0, 'close'], [s.half, 'half'], [s.full, 'full']].sort((a, b) => Math.abs(a[0] - h) - Math.abs(b[0] - h))[0][1];
    if (c === 'close') { side.style.height = ''; setDrawer(''); } else { side.dataset.snap = c; side.style.height = UX.sideH() + 'px'; snd('tap'); }
  };
  [grip, $('#tabs')].forEach(el => { el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); });
  $('#tabs').addEventListener('click', e => { if (swallow) { e.stopPropagation(); e.preventDefault(); } }, true);
  grip.addEventListener('click', () => { if (swallow) return; side.dataset.snap = side.dataset.snap === 'full' ? 'half' : 'full'; UX.applySnap(); });
  // al abrir/cerrar mantiene la altura elegida
  window.addEventListener('resize', () => { if (G) { UX.applySnap(); render(); } });
  try { matchMedia('(orientation:portrait)').addEventListener('change', () => { if (G) { UX.applySnap(); render(); } }); } catch (e) { }

  // doble toque en el mapa: acerca / vuelve a la vista general
  const w = $('#boardWrap'); let d0 = null, lastTap = null;
  w.addEventListener('pointerdown', e => { if (e.target.closest('#boardTools,#banner,#cfbar,#replay,.tgh')) { d0 = null; return; } d0 = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; });
  w.addEventListener('pointermove', e => { if (d0 && Math.hypot(e.clientX - d0.x, e.clientY - d0.y) > 8) { d0 = null; if (G) G.autoZ = false; } });
  w.addEventListener('pointerup', e => {
    if (!d0 || e.pointerId !== d0.id) return; const tt = performance.now(); const quick = tt - d0.t < 300; d0 = null; if (!quick) return;
    if (lastTap && tt - lastTap.t < 340 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40) {
      lastTap = null; const rc = w.getBoundingClientRect();
      UX.anim(() => { if (view.k > view.fit * 1.5) fitView(); else zoomAt(e.clientX - rc.left, e.clientY - rc.top, 2.6); }); if (G) G.autoZ = false;
    } else lastTap = { t: tt, x: e.clientX, y: e.clientY };
  });
  w.addEventListener('wheel', () => { if (G) G.autoZ = false; }, { passive: true });

  // deslizar hacia abajo para cerrar la hoja de decisión y las ventanas
  const swipe = (root, pick, close) => {
    let s = null;
    root.addEventListener('pointerdown', e => { const t = pick(e); if (!t) return; s = { y: e.clientY, t, id: e.pointerId, v: 0, ly: e.clientY, lt: performance.now(), moved: false }; });
    root.addEventListener('pointermove', e => { if (!s || e.pointerId !== s.id) return; const dy = e.clientY - s.y; if (!s.moved) { if (dy < 8) return; s.moved = true; s.t.style.transition = 'none'; try { root.setPointerCapture(e.pointerId); } catch (x) { } } const n = performance.now(); s.v = (e.clientY - s.ly) / Math.max(1, n - s.lt); s.ly = e.clientY; s.lt = n; s.t.style.transform = `translateY(${Math.max(0, dy)}px)`; });
    const end = e => { if (!s || e.pointerId !== s.id) return; const o = s; s = null; if (!o.moved) return; o.t.style.transition = ''; const dy = e.clientY - o.y; if (dy > 80 || o.v > .6) { o.t.style.transform = ''; close(); } else o.t.style.transform = ''; };
    root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
  };
  swipe($('#sheet'), e => e.target.closest('.sh') && !e.target.closest('button') ? $('#sheet') : null, () => closeSheet());
  swipe($('#modal'), e => { const b = e.target.closest('.box'); if (!b) return null; const r = b.getBoundingClientRect(); return (e.clientY - r.top < 56) ? b : null; }, () => { $('#modal').hidden = true; });
}
document.addEventListener('DOMContentLoaded', initGestures);

window.__render = render;
window.__G = () => G;
window.__apply = m => applyMove(m);
window.__cardImg = cardImg; window.__showCard = showCard;
window.__allow = m => mAllow(m);
})();
