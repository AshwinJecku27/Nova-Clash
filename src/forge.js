// ===================== ARENA FORGE: build, save, share and play your own arenas =====================
// Players paint tiles on a 21x31 team arena. Every stroke is mirrored four ways (like the generated maps), so both
// teams always get the same lanes. The spawn pads and the objective circle in the middle stay clear. An arena packs
// into a short share code (only one quadrant is stored, run-length encoded). Forge matches are friendly: no Glory.
const FW = 21, FH = 31, FQW = Math.ceil(FW / 2), FQH = Math.ceil(FH / 2), FORGE_MODES = ['hunt', 'skirmish', 'rush', 'uplink'], FORGE_KEY = 'nc-forge';
const FTILES = [{ v: 0, n: 'Floor', k: 'Erase' }, { v: 1, n: 'Wall', k: 'Cover' }, { v: 2, n: 'Bush', k: 'Hide' }, { v: 4, n: 'Crystal', k: 'Breakable' }, { v: 3, n: 'Void', k: 'Pit' }];
const FORGE = { t: null, tile: 1, mode: 'hunt', name: 'My Arena', paint: false, hover: -1, lastCfg: null, store: null };
function forgeStore() {
  if (FORGE.store) return FORGE.store; let s = null; try { s = JSON.parse(localStorage.getItem(FORGE_KEY) || 'null'); } catch (e) { }
  if (!s || !Array.isArray(s.maps)) s = { maps: [], cur: '' }; s.maps = s.maps.filter(m => m && typeof m.c === 'string').slice(0, 8); return (FORGE.store = s);
}
function forgeSave() { try { localStorage.setItem(FORGE_KEY, JSON.stringify(forgeStore())); } catch (e) { } }
function forgeProt(x, y, mode) {
  if (x >= 6 && x <= 14 && (y <= 3 || y >= FH - 4)) return true; // spawn pads
  return Math.hypot(x - (FW - 1) / 2, y - (FH - 1) / 2) <= ((mode || FORGE.mode) === 'uplink' ? 3.2 : 2.3); // objective circle
}
function forgeSet(x, y, v) {
  let n = 0; for (const [a, b] of [[x, y], [FW - 1 - x, y], [x, FH - 1 - y], [FW - 1 - x, FH - 1 - y]]) { if (a < 0 || b < 0 || a >= FW || b >= FH || forgeProt(a, b)) continue; if (FORGE.t[b * FW + a] !== v) { FORGE.t[b * FW + a] = v; n++; } }
  return n;
}
function forgeCode(t, name) {
  let s = '', prev = -1, run = 0; const flush = () => { if (run) s += 'abcde'[prev] + (run > 1 ? run : ''); };
  for (let y = 0; y < FQH; y++) for (let x = 0; x < FQW; x++) { const v = t[y * FW + x]; if (v === prev) run++; else { flush(); prev = v; run = 1; } } flush();
  return 'NC1|' + encodeURIComponent(String(name || 'Arena').slice(0, 20)) + '|' + s;
}
function forgeDecode(code) {
  const parts = String(code || '').trim().split('|'); if (parts.length !== 3 || parts[0] !== 'NC1') return null;
  let name = 'Arena'; try { name = decodeURIComponent(parts[1]).slice(0, 20) || 'Arena'; } catch (e) { }
  const q = []; const re = /([a-e])(\d*)/g; let m, used = 0;
  while ((m = re.exec(parts[2]))) { used += m[0].length; const v = 'abcde'.indexOf(m[1]), n = m[2] ? Math.min(+m[2], FQW * FQH) : 1; for (let i = 0; i < n && q.length < FQW * FQH; i++) q.push(v); }
  if (used !== parts[2].length || q.length !== FQW * FQH) return null;
  const t = new Uint8Array(FW * FH); for (let y = 0; y < FQH; y++) for (let x = 0; x < FQW; x++) { const v = q[y * FQW + x]; for (const [a, b] of [[x, y], [FW - 1 - x, y], [x, FH - 1 - y], [FW - 1 - x, FH - 1 - y]]) t[b * FW + a] = v; }
  return { n: name, t };
}
// the arena as a match would see it: clear zones applied, every walkable tile reachable from the spawn
function forgeFinal(t, mode) { const o = Uint8Array.from(t); for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) if (forgeProt(x, y, mode)) o[y * FW + x] = 0; return o; }
function forgeUnreached(t) {
  const pass = i => !SOLID[t[i]], start = (FH - 1) * FW + 10, seen = new Uint8Array(FW * FH), st = [start]; seen[start] = 1; let cnt = 0, total = 0;
  while (st.length) { const i = st.pop(); cnt++; const x = i % FW, y = i / FW | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= FW || ny >= FH) continue; const j = ny * FW + nx; if (!seen[j] && pass(j)) { seen[j] = 1; st.push(j); } } }
  for (let i = 0; i < FW * FH; i++) if (pass(i)) total++; return total - cnt;
}
function forgeMap(mode, t) { const tl = forgeFinal(t, mode), seed = 9001 + (t.reduce((a, v, i) => (a * 31 + v * (i + 7)) % 100003, 7)); return { W: FW, H: FH, t: tl, seed, pads: findPads(FW, FH, tl, seed, mode), custom: 1 }; }
// hand-built showcase arenas: painted in the top-left quadrant with the same four-way mirror the editor uses
const FORGE_FEAT = [
  { n: 'Labyrinth', d: 'Tight corridors and sudden corners', f: R => { R(1, 5, 4, 1, 1); R(4, 5, 1, 3, 1); R(7, 4, 1, 4, 1); R(1, 9, 3, 1, 1); R(6, 9, 4, 1, 1); R(9, 6, 1, 3, 1); R(3, 12, 1, 3, 1); R(6, 12, 3, 1, 1); R(1, 7, 2, 1, 2); R(5, 11, 1, 1, 4); R(9, 10, 1, 1, 4); } },
  { n: 'Crystal Garden', d: 'Shatter the crystals to carve your own lanes', f: R => { for (let y = 5; y < 15; y += 3) for (let x = 1 + (y % 2); x < 10; x += 3) R(x, y, 2, 1, 4); R(0, 7, 2, 2, 2); R(8, 12, 2, 2, 2); R(4, 9, 1, 1, 1); } },
  { n: 'Void Rift', d: 'A chasm splits the arena: fight over the bridges', f: R => { R(0, 13, 4, 2, 3); R(6, 13, 3, 2, 3); R(2, 6, 2, 2, 3); R(7, 8, 1, 3, 1); R(3, 10, 3, 1, 1); R(0, 9, 2, 1, 2); R(9, 5, 2, 2, 2); } },
  { n: 'Bush Jungle', d: 'Tall grass everywhere: ambushes guaranteed', f: R => { R(0, 5, 4, 3, 2); R(5, 7, 4, 3, 2); R(1, 10, 3, 4, 2); R(6, 12, 3, 3, 2); R(5, 4, 2, 2, 2); R(4, 8, 1, 1, 1); R(9, 10, 1, 2, 1); R(4, 14, 1, 1, 1); } },
  { n: 'Twin Forts', d: 'Walled bases with crystal gates', f: R => { R(2, 4, 1, 4, 1); R(2, 7, 4, 1, 1); R(8, 4, 1, 4, 1); R(6, 7, 2, 1, 4); R(0, 11, 3, 1, 1); R(5, 11, 1, 3, 1); R(8, 12, 3, 1, 4); R(2, 13, 1, 1, 2); } },
  { n: 'Open Skies', d: 'Barely any cover: pure aim duels', f: R => { R(3, 7, 1, 1, 1); R(8, 9, 1, 1, 1); R(1, 12, 2, 1, 2); R(6, 5, 1, 1, 4); R(9, 13, 1, 1, 2); } },
];
function forgeFeat(i) { const F = FORGE_FEAT[i]; if (!F) return null; const t = new Uint8Array(FW * FH), keep = FORGE.t; FORGE.t = t;
  F.f((x, y, w, h, v) => { for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) if (x + k < FQW && y + j < FQH) forgeSet(x + k, y + j, v); }); FORGE.t = keep; return t; }
function forgeRemix() { const m = genMap(FORGE.mode, 1 + Math.floor(Math.random() * 90000)); if (m.W === FW && m.H === FH) FORGE.t = Uint8Array.from(m.t); }

// ---------- the editor screen ----------
Object.assign(UI, {
  forge(keep) {
    const fs = forgeStore();
    if (!FORGE.t) { const d = fs.cur && forgeDecode(fs.cur); if (d) { FORGE.t = d.t; FORGE.name = d.n; } else forgeRemix(); }
    const pal = FTILES.map(f => `<button class="ftile ${FORGE.tile === f.v ? 'on' : ''}" data-a="f:tile" data-v="${f.v}"><i class="sw t${f.v}"></i><b>${f.n}</b><small>${f.k}</small></button>`).join('');
    const slots = fs.maps.length ? fs.maps.map((m, i) => `<div class="fslot"><button class="btn ghost sm" data-a="f:load" data-v="${i}">${esc(m.n || 'Arena')}</button><button class="fx" data-a="f:del" data-v="${i}" aria-label="Delete">✕</button></div>`).join('') : '<p class="mut small">Saved arenas appear here.</p>';
    this.set(`${this.bar()}<div class="page forge"><div class="phead"><button class="btn ghost sm" data-a="modes">← Back</button><h1>Arena Forge</h1><span class="mut fsub">Every stroke is mirrored four ways, so both teams get the same arena</span></div>
      <div class="fwrap">
        <div class="fpal pan">${pal}<div class="fsep"></div><button class="btn ghost sm" data-a="f:remix">Remix</button><button class="btn ghost sm" data-a="f:clear">Clear</button></div>
        <div class="fcan pan"><canvas id="forgeC"></canvas><div class="fwarn" id="fwarn"></div></div>
        <div class="fside pan">
          <label class="fname">Arena name<input id="fName" maxlength="20" value="${esc(FORGE.name)}"></label>
          <div class="fmodes">${FORGE_MODES.map(k => `<button class="fmode ${FORGE.mode === k ? 'on' : ''}" data-a="f:mode" data-v="${k}" style="--c:${MODES[k].c}">${MODES[k].n}</button>`).join('')}</div>
          <button class="btn play" data-a="f:play">Play vs bots</button>
          <div class="frow"><button class="btn ghost sm" data-a="f:save">Save</button><button class="btn ghost sm" data-a="f:share">Copy code</button><button class="btn ghost sm" data-a="f:import">Paste code</button></div>
          <div class="fslots">${slots}</div>
          <h4 class="fh">Featured arenas</h4><div class="ffeat">${FORGE_FEAT.map((f, i) => `<button class="ffb" data-a="f:feat" data-v="${i}" title="${esc(f.d)}"><b>${esc(f.n)}</b><small>${esc(f.d)}</small></button>`).join('')}</div>
          <p class="mut small">Friendly match: no Glory won or lost.</p>
        </div>
      </div></div>`, 'forge');
    const nm = document.getElementById('fName'); if (nm) nm.addEventListener('input', () => { FORGE.name = nm.value.slice(0, 20); forgeStore().cur = forgeCode(FORGE.t, FORGE.name); forgeSave(); });
    forgeBind(); AU.music('menu');
  },
  forgeAct(a, v) {
    const fs = forgeStore();
    switch (a) {
      case 'open': this.forge(); break;
      case 'tile': FORGE.tile = +v | 0; AU.play('click'); document.querySelectorAll('.ftile').forEach(b => b.classList.toggle('on', +b.dataset.v === FORGE.tile)); break;
      case 'mode': FORGE.mode = FORGE_MODES.includes(v) ? v : 'hunt'; AU.play('click'); document.querySelectorAll('.fmode').forEach(b => b.classList.toggle('on', b.dataset.v === FORGE.mode)); forgeDraw(); break;
      case 'remix': forgeRemix(); AU.play('whoosh'); forgeChanged(); break;
      case 'clear': FORGE.t = new Uint8Array(FW * FH); AU.play('click'); forgeChanged(); break;
      case 'save': { const c = forgeCode(FORGE.t, FORGE.name), i = fs.maps.findIndex(m => m.n === FORGE.name); if (i >= 0) fs.maps[i] = { n: FORGE.name, c }; else { fs.maps.unshift({ n: FORGE.name, c }); fs.maps.length = Math.min(fs.maps.length, 8); } forgeSave(); AU.play('upgrade'); this.toast('Arena saved'); this.forge(); break; }
      case 'load': { const m = fs.maps[+v | 0], d = m && forgeDecode(m.c); if (!d) return this.toast('That arena is damaged', true); FORGE.t = d.t; FORGE.name = d.n; AU.play('whoosh'); forgeChanged(); this.forge(); break; }
      case 'feat': { const t = forgeFeat(+v | 0); if (!t) return; FORGE.t = t; FORGE.name = FORGE_FEAT[+v | 0].n; AU.play('whoosh'); forgeChanged(); this.forge(); break; }
      case 'del': fs.maps.splice(+v | 0, 1); forgeSave(); AU.play('click'); this.forge(); break;
      case 'share': { const c = forgeCode(FORGE.t, FORGE.name); const done = () => this.toast('Code copied: send it to a friend'); try { navigator.clipboard.writeText(c).then(done, () => window.prompt('Copy this arena code', c)); } catch (e) { window.prompt('Copy this arena code', c); } break; }
      case 'import': { const c = window.prompt('Paste an arena code (it starts with NC1|)'); if (!c) return; const d = forgeDecode(c); if (!d) return this.toast('That code is not a valid arena', true); FORGE.t = d.t; FORGE.name = d.n; AU.play('reveal'); forgeChanged(); this.forge(); break; }
      case 'play': {
        const fin = forgeFinal(FORGE.t, FORGE.mode), lost = forgeUnreached(fin); if (lost > 0) { forgeDraw(); return this.toast(`${lost} open tile${lost > 1 ? 's are' : ' is'} walled off: open a path first`, true); }
        let open = 0; for (const v of fin) if (!SOLID[v]) open++; if (open < 120) return this.toast('Too cramped: clear some more floor', true);
        fs.cur = forgeCode(FORGE.t, FORGE.name); forgeSave();
        const cfg = Object.assign(this.cfgFor(), { mode: FORGE.mode, mapIdx: 0, seed: -1, mut: null, custom: { n: FORGE.name || 'Custom Arena', t: Array.from(FORGE.t) } }); FORGE.lastCfg = Object.assign({}, cfg);
        this.launch(cfg); break;
      }
    }
  },
});
function forgeChanged() { const fs = forgeStore(); fs.cur = forgeCode(FORGE.t, FORGE.name); forgeSave(); forgeDraw(); }
function forgeBind() {
  const c = document.getElementById('forgeC'); if (!c) return; const box = c.parentElement;
  const fit = () => { const r = box.getBoundingClientRect(), cs = Math.max(6, Math.floor(Math.min((r.width - 16) / FW, (r.height - 16) / FH))); c.width = FW * cs * DPR; c.height = FH * cs * DPR; c.style.width = FW * cs + 'px'; c.style.height = FH * cs + 'px'; FORGE.cs = cs; forgeDraw(); };
  const cell = ev => { const r = c.getBoundingClientRect(), x = Math.floor((ev.clientX - r.left) / FORGE.cs), y = Math.floor((ev.clientY - r.top) / FORGE.cs); return x >= 0 && y >= 0 && x < FW && y < FH ? [x, y] : null; };
  const paint = ev => { const p = cell(ev); FORGE.hover = p ? p[1] * FW + p[0] : -1; if (FORGE.paint && p) { if (forgeSet(p[0], p[1], FORGE.tile)) { AU.play('step', 1.6 + Math.random() * 0.3, 0.6); forgeDraw(); clearTimeout(FORGE.svT); FORGE.svT = setTimeout(forgeChanged, 400); return; } } forgeDraw(); };
  c.addEventListener('pointerdown', ev => { ev.preventDefault(); FORGE.paint = true; try { c.setPointerCapture(ev.pointerId); } catch (e) { } paint(ev); });
  c.addEventListener('pointermove', paint); const up = () => { FORGE.paint = false; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('pointerleave', () => { FORGE.hover = -1; forgeDraw(); });
  requestAnimationFrame(fit); if (!FORGE.rs) { FORGE.rs = 1; addEventListener('resize', () => { if (UI.scr === 'forge') { const cc = document.getElementById('forgeC'); if (cc) forgeBind(); } }); }
}
function forgeDraw() {
  const c = document.getElementById('forgeC'); if (!c || !FORGE.t || !FORGE.cs) return; const g = c.getContext('2d'), cs = FORGE.cs, th = THEMES[FORGE.mode] || THEMES.hunt, t = FORGE.t;
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, FW * cs, FH * cs);
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
    const X = x * cs, Y = y * cs, prot = forgeProt(x, y), v = prot ? 0 : t[y * FW + x];
    if (v === 3) { g.fillStyle = '#0b0420'; g.fillRect(X, Y, cs, cs); g.fillStyle = 'rgba(160,140,255,0.25)'; if ((x * 7 + y * 13) % 5 === 0) g.fillRect(X + cs * 0.4, Y + cs * 0.4, 1.5, 1.5); continue; }
    g.fillStyle = ((x >> 1) + (y >> 1)) & 1 ? th.a : th.b; g.fillRect(X, Y, cs, cs);
    if (v === 1) { g.fillStyle = th.side; g.fillRect(X + 1, Y + cs * 0.3, cs - 2, cs * 0.7 - 1); g.fillStyle = th.top; g.fillRect(X + 1, Y + 1, cs - 2, cs * 0.66); }
    else if (v === 2) { g.fillStyle = th.bush[1]; g.beginPath(); g.arc(X + cs / 2, Y + cs / 2 + 1, cs * 0.46, 0, TAU); g.fill(); g.fillStyle = th.bush[0]; g.beginPath(); g.arc(X + cs / 2, Y + cs / 2 - 1, cs * 0.4, 0, TAU); g.fill(); }
    else if (v === 4) { g.fillStyle = th.crys; g.beginPath(); g.moveTo(X + cs / 2, Y + 1); g.lineTo(X + cs - 2, Y + cs / 2); g.lineTo(X + cs / 2, Y + cs - 1); g.lineTo(X + 2, Y + cs / 2); g.fill(); }
    if (prot) { g.fillStyle = 'rgba(255,255,255,0.13)'; g.fillRect(X, Y, cs, cs); }
  }
  // grid, the mirror axes, spawn pads and the objective circle
  g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 1; g.beginPath(); for (let x = 1; x < FW; x++) { g.moveTo(x * cs + 0.5, 0); g.lineTo(x * cs + 0.5, FH * cs); } for (let y = 1; y < FH; y++) { g.moveTo(0, y * cs + 0.5); g.lineTo(FW * cs, y * cs + 0.5); } g.stroke();
  g.setLineDash([4, 4]); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.moveTo(FW * cs / 2, 0); g.lineTo(FW * cs / 2, FH * cs); g.moveTo(0, FH * cs / 2); g.lineTo(FW * cs, FH * cs / 2); g.stroke(); g.setLineDash([]);
  for (const [y, col] of [[0, '#ff3d6e'], [FH - 4, '#3aa0ff']]) { g.fillStyle = hexA(col, 0.22); g.fillRect(6 * cs, y * cs, 9 * cs, 4 * cs); g.strokeStyle = col; g.lineWidth = 2; g.strokeRect(6 * cs + 1, y * cs + 1, 9 * cs - 2, 4 * cs - 2); }
  const R = (FORGE.mode === 'uplink' ? 3.2 : 2.3) + 0.5; g.strokeStyle = hexA(MODES[FORGE.mode].c, 0.9); g.lineWidth = 2; g.beginPath(); g.arc(FW * cs / 2, FH * cs / 2, R * cs, 0, TAU); g.stroke();
  // jump pads (with where they land) and warp gates the finished arena will get
  { const fm = forgeMap(FORGE.mode, t), q = v => v / T * cs; fm.warps = findWarps(fm, FORGE.mode);
    for (const pd of fm.pads || []) { g.strokeStyle = '#7dffef'; g.lineWidth = 2; g.beginPath(); g.arc(q(pd.x), q(pd.y), cs * 0.34, 0, TAU); g.stroke(); g.setLineDash([2, 3]); g.beginPath(); g.moveTo(q(pd.x), q(pd.y)); g.lineTo(q(pd.tx), q(pd.ty)); g.stroke(); g.setLineDash([]); g.fillStyle = '#7dffef'; g.beginPath(); g.arc(q(pd.tx), q(pd.ty), 2.5, 0, TAU); g.fill(); }
    if (fm.warps.length === 2) { const [a, b2] = fm.warps; g.strokeStyle = 'rgba(192,77,255,0.7)'; g.lineWidth = 1.5; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(q(a.x), q(a.y)); g.lineTo(q(b2.x), q(b2.y)); g.stroke(); g.setLineDash([]); for (const w2 of fm.warps) { g.fillStyle = '#c04dff'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(q(w2.x), q(w2.y), cs * 0.3, cs * 0.4, 0, 0, TAU); g.fill(); g.stroke(); } } }
  // hover: the four mirrored cells this stroke will paint
  if (FORGE.hover >= 0) { const hx = FORGE.hover % FW, hy = FORGE.hover / FW | 0; g.strokeStyle = '#ffffff'; g.lineWidth = 2; for (const [a, b] of [[hx, hy], [FW - 1 - hx, hy], [hx, FH - 1 - hy], [FW - 1 - hx, FH - 1 - hy]]) { g.globalAlpha = a === hx && b === hy ? 1 : 0.45; g.strokeRect(a * cs + 1, b * cs + 1, cs - 2, cs - 2); } g.globalAlpha = 1; }
  const w = document.getElementById('fwarn'); if (w) { const lost = forgeUnreached(forgeFinal(t, FORGE.mode)); w.textContent = lost ? `${lost} tile${lost > 1 ? 's' : ''} can't be reached` : ''; w.classList.toggle('on', lost > 0); }
}
