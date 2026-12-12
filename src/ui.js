// ===================== SAVE / PROGRESSION =====================
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => n >= 10000 ? (n / 1000).toFixed(1) + 'K' : String(Math.floor(n));
const COMP_FN = {}; // extra claim actions for compensation entries (filled by the systems that need them)
const SAVE = {
  key: 'novaclash.save.v1', d: null,
  fresh() {
    const p = {}; p.nova = { lvl: 1, g: 0, own: 1, skins: [0], skin: 0, tech: null, trait: null, mods: [], techs: [], traits: [], modsOwn: [], od: 0 };
    return { name: 'Pilot-' + (1000 + Math.random() * 9000 | 0), flux: 600, cores: 100, signal: 150, prisms: 80, sel: 'nova', p, xp: 0, tier: 0, prem: 0, claimF: [], claimP: [], road: [], pods: [2, 1, 1], podQ: [], streak: 0, streakDay: '', lastDrop: 0, kos: 0, dmgT: 0, best: 0, winStreak: 0, firstWinDay: '', wins: 0, games: 0, mode: 'hunt', mapI: {}, day: '', daily: 0, shopBought: [], first: 1, vol: { sfx: 0.8, mus: 0.6 }, volV: 2 };
  },
  load() { try { const s = localStorage.getItem(this.key); this.d = s ? Object.assign(this.fresh(), JSON.parse(s)) : this.fresh(); } catch (e) { this.d = this.fresh(); } if (!this.d.p[this.d.sel]) this.d.sel = 'nova'; this.fixup(); },
  // one-time migrations. Retired cosmetics (trails, takedown effects) are refunded in full, in the currency they cost
  fixup() { const s = this.d; if (!s) return;
    if (!s.pathV) { s.pathV = 1; s.premB = s.premB || []; if (s.prem && !s.premB.includes(0)) s.premB.push(0); const over = Math.max(0, (s.xp || 0) - pathSum(29)), n = Math.max(0, pathTiers(s.xp || 0) - 30);
      if (over > 0 && n > 0) (s.comp = s.comp || []).push({ id: 'path1', t: 'Starpath is now endless', d: over + ' XP you earned after the old tier-30 cap was kept. It unlocks ' + n + ' new tier' + (n > 1 ? 's' : '') + ' ready to claim on the Starpath.', tiers: n }); }
    if (s.rfTrail) return; s.rfTrail = 1; const back = { flux: 0, prisms: 0 };
    for (const k of s.trails || []) { const t = TRAILS[k]; if (t) back[t.cur] += t.cost; }
    for (const k of s.kfxs || []) { const t = KOFX[k]; if (t) back[t.cur] += t.cost; }
    s.trails = []; s.kfxs = []; s.trail = null; s.kfx = null;
    if (back.flux || back.prisms) (s.comp = s.comp || []).push({ id: 'cos1', t: 'Trails & takedown effects retired', d: 'Every one you bought is refunded in full, in the currency you paid.', flux: back.flux, prisms: back.prisms }); },
  save() { if (typeof ACCT !== 'undefined' && ACCT.user) { ACCT.queue(); return; } try { localStorage.setItem(this.key, JSON.stringify(this.d)); } catch (e) { } },
  adopt(d) { const f = this.fresh(); this.d = Object.assign(f, d && typeof d === 'object' ? d : {}); if (!this.d.p || typeof this.d.p !== 'object') this.d.p = f.p; if (!this.d.p.nova) this.d.p.nova = f.p.nova; if (!this.d.p[this.d.sel]) this.d.sel = 'nova'; this.fixup(); if (this.d.comp && this.d.comp.length && typeof UI !== 'undefined' && UI.scr && UI.scr !== 'title' && !G.on) setTimeout(() => UI.compModal(), 800); if (!this.d.vol) this.d.vol = f.vol; if (this.d.volV !== 2) { this.d.volV = 2; const v = this.d.vol; if (v.sfx === 0.7) v.sfx = 0.8; if (v.mus === 0.45) v.mus = 0.6; } },
  loadGuest() { this.load(); },
  pilot(id) { return this.d.p[id]; },
  own(id) { return !!(this.d.p[id] && this.d.p[id].own); },
  unlock(id) { if (!this.d.p[id]) this.d.p[id] = { lvl: 1, g: 0, own: 1, skins: [0], skin: 0, tech: null, trait: null, mods: [], techs: [], traits: [], modsOwn: [], od: 0 }; else this.d.p[id].own = 1; },
  glory() { let g = 0; for (const k in this.d.p) g += this.d.p[k].g || 0; return g; },
  today() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; },
};
const RANKS = [[0, 'Cadet', '#9db4ff'], [100, 'Ensign', '#4dff9a'], [250, 'Pilot', '#3ad7ff'], [400, 'Ace', '#c04dff'], [600, 'Commander', '#ff3d6e'], [800, 'Starlord', '#ffd23a'], [1000, 'Celestial', '#ffffff']];
const rankOf = g => { let r = RANKS[0]; for (const x of RANKS) if (g >= x[0]) r = x; return r; };

// ===================== PORTRAITS =====================
// Portraits: each pilot is rendered in 3D once, at one high resolution (a "master"), and every card,
// avatar or reward of any size is a cheap scaled copy of it. Locked pilots reuse the same master as a silhouette.
const FIGM = new Map(), FIGH = 240;
function figKey(def, skin, locked) { return def.id + '|' + skin + '|' + (locked ? 1 : 0) + (R3.ok && R3.pr ? '3' : '2'); }
function figMaster(def, skin, locked) {
  const key = figKey(def, skin, locked); let c = FIGM.get(key);
  if (c) { FIGM.delete(key); FIGM.set(key, c); return c; } // keep recently used ones alive
  if (locked) { const src = figMaster(def, skin, false); c = mkCanvas(FIGH, FIGH); const q = c.getContext('2d'); q.drawImage(src, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(14,9,32,0.9)'; q.fillRect(0, 0, FIGH, FIGH); }
  else { c = mkCanvas(FIGH, FIGH); const q = c.getContext('2d'), s = FIGH / 105; q.translate(FIGH / 2, FIGH * 0.92); q.scale(s, s); try { drawFigure(q, def, palOf(def, skin), -0.4, 0.5, 0, {}); } catch (e) { } }
  FIGM.set(key, c); if (FIGM.size > 110) FIGM.delete(FIGM.keys().next().value);
  return c;
}
function portraitBg(g, w, h, pal) {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, mixHex(pal.c1, '#0a0420', 0.75)); gr.addColorStop(1, '#07021a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'lighter'; drawGlow(g, pal.c2, w / 2, h * 0.55, w * 0.6, 0.5); g.globalCompositeOperation = 'source-over';
}
function drawPortrait(cv, def, skin, opt = {}) {
  const g = cv.getContext('2d'), w = cv.width, h = cv.height; g.clearRect(0, 0, w, h);
  if (!opt.noBg) portraitBg(g, w, h, palOf(def, skin));
  if (opt.bgOnly) return;
  const M = figMaster(def, skin, opt.locked), k = h / FIGH; g.drawImage(M, w / 2 - FIGH / 2 * k, 0, FIGH * k, FIGH * k);
}
// paint a batch of portrait canvases: cached ones at once, new renders a few per frame so a screen never freezes
// home news ticker: what's on today, each item a shortcut
function newsTicker() {
  const mt = todayMut(), tp = trialPilot();
  const W = typeof WAR_EV !== 'undefined' ? WAR_EV : [], ev = W.length ? W[Math.floor(Date.now() / 3.6e6) % W.length] : null;
  const items = [`<button data-a="gauntR"><i style="--c:#c9a2ff"></i>NEW · TITAN RUSH <b>five Titans back to back</b> · draft between fights · tap to rush</button>`, `<button data-a="modes"><i style="--c:#b46aff"></i>NEW · THE VOID WRAITH <b>a neutral giant rises mid-match</b> in 3v3 modes · slay it for a team-wide blessing</button>`, `<button data-a="gaunt"><i style="--c:#ffd23a"></i>NEW MODE · RIFT GAUNTLET <b>a roguelike run of duels</b> · your best: ${SAVE.d.gBest || 0} rounds · tap to start a run</button>`, `<button data-a="gaunt"><i style="--c:#c9a2ff"></i>GAUNTLET · THE RIFT TITAN <b>a boss every 10th round</b> · evolve augments to tier II · spend Rift Shards at the Merchant</button>`, `<button data-a="trophies"><i style="--c:#ff7af0"></i>NEW · RIFT AUGMENTS <b>draft 3 upgrades every match</b> · ${AUGS.length} augments, ${AUG_FUS.length} fusions, ${AUGS.filter(a => a.r === 3).length} Legendaries, ${AUGS.filter(a => a.r === 4).length} Cursed</button>`, `<button data-a="trophies"><i style="--c:#b98aff"></i>RIFT CODEX <b>${typeof augCodex === 'function' ? Object.keys(augCodex().a).length : 0}/${AUGS.length} discovered</b> · find every fusion</button>`, `<button data-a="pilots"><i style="--c:#ff7a2e"></i>ELEMENTS <b>7 elements · 28 reactions</b> · stack two on a foe to set them off</button>`,
    `<button data-a="mut"><i style="--c:${mt.c}"></i>TODAY'S MUTATOR <b>${mt.n}</b> · ${mt.d}</button>`,
    tp ? `<button data-a="pilots"><i style="--c:#ffd23a"></i>PILOT OF THE DAY <b>${tp.name}</b> · try free</button>` : '',
    `<button data-a="modes"><i style="--c:#ff3d6e"></i>WAR ZONE <b>arena events mid-match</b> · ${ev ? `${ev[0][0] + ev[0].slice(1).toLowerCase()} and more` : 'storms, quakes, barrages'} · cover regrows</button>`,
    `<button data-a="pilots"><i style="--c:#c04dff"></i>PILOT KITS <b>every pilot has a quirk</b> · plus a rival and a signature reaction</button>`,
    `<button data-a="pilots"><i style="--c:#30f0ff"></i>RESONANCE <b>team up elements</b> · every 2–3 element mix gives a named team bonus</button>`,
    `<button data-a="modes"><i style="--c:#9dfcff"></i>ARENA CAM <b>wider, smarter framing</b> · leans toward the fight · swings on supers</button>`,
    `<button data-a="pods"><i style="--c:#c04dff"></i>NOVA PODS <b>new pilot guaranteed</b> · within 10 pods</button>`,
    `<button data-a="path"><i style="--c:#4dff9a"></i>ENDLESS STARPATH <b>keeps going past tier 30</b> · every block, new rewards</button>`,
    `<button data-a="mode" data-v="ball"><i style="--c:#ffb43a"></i>COMET BALL <b>grab the comet</b> · kick it into their goal</button>`,
    `<button data-a="modes"><i style="--c:#ffd23a"></i>ARENA FORGE <b>build &amp; share your own arenas</b></button>`].filter(Boolean).join('');
  return `<div class="news"><div class="ntrack">${items}${items}</div></div>`;
}
// Pilot of the Day: one locked pilot anyone can take into a bot match for free, rotating daily
const SEARCH_IC = '<svg class="ico" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="#30f0ff" stroke-width="3"/><path d="M15.5 15.5l5 5" stroke="#30f0ff" stroke-width="3.4" stroke-linecap="round"/></svg>';
const ROLES = ['Striker', 'Tank', 'Sniper', 'Assassin', 'Support', 'Controller', 'Artillery'];
const ROLE_IC = { Striker: '✦', Tank: '⛨', Sniper: '◎', Assassin: '⚔', Support: '✚', Controller: '❄', Artillery: '☄' };
// match loading: a deploy card with the arena, your pilot, its element and quirk, the objective and a tip
const LOAD_TIPS = ['Every pilot can Rift Dash (Shift or the » button): time it to dodge a Super.', 'Rift drafts arrive three times a match. Pair the right augments to unlock a Fusion!', 'The last Rift draft always holds a Legendary: Star Halo, Thunderhead or Phoenix Core.', 'Read a foe\'s build from the little icons under their name.', 'Land a second element on a foe to set off a reaction: 28 of them, each with its own effect.', 'Your team\'s elements form a Resonance with its own name and bonuses. Mix them up!', 'Broken cover grows back after about 25 seconds. Plan your routes around it.', 'Supers smash the cover where they land. Use them to open a path.', 'Battlefield events hit every match: watch for strike circles and rising walls.', 'Four hits of the same element trigger an Overload reaction.', 'Every pilot has a rival: you deal 6% more damage to them.', 'Your signature reaction hits 30% harder. Check it on your pilot page.', 'Bushes hide you until you shoot or an enemy steps close.', 'Hold a Supercharge event to fill your Super twice as fast.', 'Two-finger swipe or middle-drag to orbit the camera. Double-click the middle button to reset it.', 'Gravity Wells pull everyone to the center. Brace and fight it out.'];
function loadCard(cfg, pv) {
  const md = MODES[cfg.mode], d = cfg.def, K = d && typeof kitOf === 'function' ? kitOf(d) : null, E = K && EL[K.el], tip = (K && Math.random() < 0.4) ? K.tip : LOAD_TIPS[(Math.random() * LOAD_TIPS.length) | 0];
  const mapN = pv ? MAP_NAMES[cfg.mode][(cfg.mapIdx || 0) % MAP_NAMES[cfg.mode].length] : (cfg.net ? 'Online arena' : 'Random arena');
  return `<div class="loading ld2" style="--c:${md.c}">${pv ? `<div class="ldbg" style="background-image:url(${pv})"></div>` : ''}
    <div class="ldcard pop">
      ${d ? `<div class="ldl" style="--p:${d.c1};--p2:${d.c2}"><canvas data-p="${d.id}" data-s="${cfg.skin || 0}" width="220" height="220"></canvas><b>${d.name}</b>${E ? `<span class="elp" style="--c:${E.c}">${E.n}</span>` : ''}${K ? `<em><i>${esc(K.qn)}</i>${esc(K.qd)}</em>` : ''}</div>` : ''}
      <div class="ldr"><small>${cfg.net ? 'Online match' : 'Deploying to'}</small><b>${md.n}</b><span class="lmap">${esc(mapN)}</span>
        ${pv ? `<span class="lprev"><img src="${pv}" alt=""></span>` : '<div class="ring"></div>'}
        <p class="ldobj">${md.d}</p><p class="ldtip"><b>Tip</b> ${esc(tip)}</p>
        <div class="ldbar"><i></i></div><span class="ldst">${cfg.net ? 'Linking to arena…' : 'Warping to arena…'}</span></div>
    </div></div>`;
}
// pilot screen: this pilot's personal kit (quirk, signature reaction, rival, homeworld, tip, titles)
function kitPanel(d) {
  if (typeof kitOf !== 'function') return ''; const K = kitOf(d), E = EL[K.el], X = RX[rxKey(K.el, K.sx)], rv = BY_ID[K.rival];
  return `<div class="kitpan pan pop" style="--i:6;--c:${d.c1};--c2:${d.c2}">
    <div class="kq"><i>Quirk</i><b>${esc(K.qn)}</b><p>${esc(K.qd)}</p></div>
    <div class="kgrid">
      <div><i>Signature reaction</i><b style="color:${X ? X[2] : E.c}">${X ? X[0] : ''}</b><p>${E.n} + ${EL[K.sx].n} · 30% stronger</p></div>
      <div><i>Rival</i><b>${rv ? rv.name : ''}</b><p>+6% damage against them</p></div>
      <div><i>Homeworld</i><b>${esc(K.home)}</b><p>“${esc(K.kl)}”</p></div>
      <div><i>Mastery titles</i><b>${K.titles.map(esc).join(' · ')}</b><p>Earned at Silver I, Gold I and Nova Master</p></div>
    </div>
    <p class="ktip"><b>Tip</b> ${esc(K.tip)}</p></div>`;
}
// pilot screen: what this pilot's element does, its team bonus and every reaction it can set off
function elemPanel(d) {
  if (typeof EL === 'undefined') return ''; const k = elemOf(d), E = EL[k];
  const bonus = E.stat === 'tox' ? `+${E.v} poison per hit` : `+${Math.round(E.v * 100)}% ${E.sd}`;
  const rx = EL_K.map(o => { const X = RX[rxKey(k, o)]; return X ? `<li style="--a:${X[2]};--b:${X[3]}"><i class="rxo" style="--o:${EL[o].c}"></i><b>${X[0]}</b><span>${o === k ? `Overload · 4 ${E.n} hits` : `${E.n} + ${EL[o].n}`}</span><p>${X[4]}</p></li>` : ''; }).join('');
  return `<div class="elpan pan pop" style="--i:6;--c:${E.c};--c2:${E.c2}"><div class="elh"><i class="elorb"></i><div><b>${E.n} element</b><p>Hits leave <em>${E.st}</em> on foes. Land another element on top to set off a reaction. Team bonus: <em>${bonus}</em>, and every mix of 2 or 3 elements on a team forms its own named Resonance.</p></div></div><ul class="rxl">${rx}</ul></div>`;
}
const EL_N = { fire: 'Fire', ice: 'Frost', shock: 'Shock', void: 'Void', light: 'Light', toxic: 'Toxic', kin: 'Kinetic' };
function trialPilot() {
  if (BY_ID.corsair && !SAVE.own('corsair')) return BY_ID.corsair;
  if (BY_ID.tesser && !SAVE.own('tesser')) return BY_ID.tesser; // the newest pilot is free to try until you own it
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5), n = BRAWLERS.length;
  for (let i = 0; i < n; i++) { const b = BRAWLERS[(day * 37 + i * 11) % n]; if (!SAVE.own(b.id)) return b; }
  return null;
}
const PQ = [];
// skin tiers by price, so each pilot's wardrobe reads as a ladder
const SKIN_T = p => p <= 0 ? ['Default', '#9a8fc0'] : p < 55 ? ['Rare', '#30f0ff'] : p < 75 ? ['Epic', '#c04dff'] : ['Legendary', '#ffd23a'];
// portraits only get painted once they scroll into view (the skins view can hold hundreds)
let PIO = null;
function lazyPortraits(list) {
  if (!('IntersectionObserver' in window)) return queuePortraits(list);
  if (!PIO) PIO = new IntersectionObserver(es => { const v = []; for (const e of es) if (e.isIntersecting) { v.push(e.target); PIO.unobserve(e.target); } if (v.length) queuePortraits(v); }, { rootMargin: '300px' });
  for (const c of list) PIO.observe(c);
}
function queuePortraits(list) {
  for (const c of list) { const d = BY_ID[c.dataset.p]; if (!d) continue; const sk = +(c.dataset.s || 0), o = { locked: c.dataset.l === '1', noBg: c.dataset.nb === '1' };
    if (FIGM.has(figKey(d, sk, o.locked)) || (o.locked && FIGM.has(figKey(d, sk, false)))) drawPortrait(c, d, sk, o);
    else { drawPortrait(c, d, sk, Object.assign({ bgOnly: true }, o)); PQ.push([c, d, sk, o]); } }
  if (PQ.length && !PQ.on) { PQ.on = 1; requestAnimationFrame(pumpPortraits); }
}
function pumpPortraits() {
  const t0 = performance.now(); let n = 0;
  if (G.on && UI.scr === 'game') { PQ.length = 0; PQ.on = 0; return; }
  while (PQ.length && (n < 1 || performance.now() - t0 < 7)) { const [c, d, sk, o] = PQ.shift(); n++; if (!c.isConnected) continue; drawPortrait(c, d, sk, o); c.classList.add('pin'); }
  if (PQ.length) requestAnimationFrame(pumpPortraits); else PQ.on = 0;
}
// while the player idles on the home screen, render every pilot's master ahead of time
function warmPortraits() {
  if (warmPortraits.on || !R3.ok) return; warmPortraits.on = 1; const list = UNLOCK_ORDER.slice(); let i = 0;
  const step = dl => { const t0 = performance.now(); while (i < list.length && (performance.now() - t0 < 6) && (!dl || dl.timeRemaining() > 3)) { const b = list[i++]; if (UI.scr === 'game' || G.on) { i--; break; } const own = SAVE.own(b.id); figMaster(b, own ? SAVE.pilot(b.id).skin : 0, !own); }
    if (i < list.length) (window.requestIdleCallback || (f => setTimeout(f, 50)))(step, { timeout: 400 }); };
  (window.requestIdleCallback || (f => setTimeout(f, 300)))(step, { timeout: 1500 });
}
// graphics options (kept in the save so they follow the account)
function gfx() { const d = SAVE.d || {}; if (!d.gfx) d.gfx = {}; return Object.assign(d.gfx, Object.assign({ q: 'auto', shake: 1, dmg: 1, fps: 0, wx: 1, vib: 1 }, d.gfx)); }
function applyGfx() {
  const o = gfx(); document.body.classList.toggle('showfps', !!o.fps);
  if (!document.getElementById('fps')) { const f = document.createElement('div'); f.id = 'fps'; document.body.appendChild(f); }
  if (!R3.ok || R3.noAutoTest) return;
  if (o.q === 'auto') { if (R3.noAuto) { R3.noAuto = 0; R3.warm = 2; } }
  else { R3.noAuto = 1; R3.rs = 1; if (R3.q !== o.q) R3.quality(o.q); else R3.resize(); }
}

// ===================== UI =====================
const UI = {
  el: null, scr: 'title', showT: 0, sel: null, tab: 'stats', toastT: null,
  init() {
    this.el = document.getElementById('ui');
    this.el.addEventListener('pointermove', e => { const c = e.target.closest('.tilt'); if (this.tiltEl && this.tiltEl !== c) { this.tiltEl.style.transform = ''; this.tiltEl = null; } if (!c || c.disabled) return; const r = c.getBoundingClientRect(), dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5; c.style.transform = `perspective(700px) rotateX(${(-dy * 14).toFixed(1)}deg) rotateY(${(dx * 16).toFixed(1)}deg) scale(1.05)`; this.tiltEl = c; });
    this.el.addEventListener('pointerleave', () => { if (this.tiltEl) { this.tiltEl.style.transform = ''; this.tiltEl = null; } });
    this.el.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; AU.init(); this.act(b.dataset.a, b.dataset.v, b); });
    this.el.addEventListener('pointerover', e => { if (e.target.closest('button,[data-a]')) AU.play('hover'); });
    this.title();
  },
  act(a, v, b) {
    if (typeof a === 'string' && a.startsWith('f:')) return this.forgeAct(a.slice(2), v, b);
    if (a !== 'noop') AU.play(a === 'back' || a === 'home' ? 'back' : 'click');
    const s = SAVE.d;
    switch (a) {
      case 'start': applyGfx(); AU.init(); AU.vol = SAVE.d.vol; AU.setVol(); AU.music('menu'); this.home(); this.dailyCheck(); break;
      case 'home': this.home(); break;
      case 'pilots': this.pilots(); break;
      case 'pilot': this.pilot(v); break;
      case 'pnext': this.cyclePilot(+v); break;
      case 'pf': { const f = this.pf(), [k, x] = v.split(':'), val = k === 'rar' ? +x : x, none = k === 'own' ? 'all' : k === 'rar' ? -1 : ''; f[k] = f[k] === val ? none : val; SAVE.save(); AU.play('click'); this.el.querySelectorAll(`.fchip[data-v^="${k}:"]`).forEach(c => c.classList.toggle('on', c.dataset.v === k + ':' + f[k])); this.pilotGrid(); break; }
      case 'lbtab': this.lbTab = v; AU.play('click'); this.el.querySelectorAll('.lbtabs [data-a=lbtab]').forEach(x => x.classList.toggle('on', x.dataset.v === v)); this.lbDraw(); break;
      case 'lbref': AU.play('click'); this.lbRows = null; this.lbLoad(); break;
      case 'pview': { const f = this.pf(); f.view = v; SAVE.save(); AU.play('click'); this.el.querySelectorAll('.pview .btn').forEach(x => x.classList.toggle('on', x.dataset.v === v)); this.pilotGrid(); break; }
      case 'wskin': { const [id, si] = v.split(':'), i = +si, p = SAVE.own(id) && SAVE.pilot(id); this.sel = id;
        if (!p) { this.tab = 'stats'; this.pilot(id); break; }
        if (p.skins.includes(i)) { p.skin = i; SAVE.save(); AU.play('pickup'); hap(10); this.pilotGrid(); this.toast(`${SKINS[i].n} ${BY_ID[id].name} equipped`); }
        else { this.tab = 'skins'; this.skinPick = i; this.pilot(id); }
        break; }
      case 'pdir': { const f = this.pf(); f.dir = -f.dir; SAVE.save(); b.textContent = f.dir > 0 ? '↑' : '↓'; AU.play('click'); this.pilotGrid(); break; }
      case 'pqx': { this.pq = ''; const q = document.getElementById('pq'); if (q) { q.value = ''; q.focus(); } this.pilotGrid(); break; }
      case 'pfclear': SAVE.d.pf = null; this.pq = ''; SAVE.save(); this.pilots(); break;
      case 'fav': { const s2 = SAVE.d, fv = s2.fav || (s2.fav = []), i = fv.indexOf(v); if (i < 0) fv.push(v); else fv.splice(i, 1); SAVE.save(); AU.play(i < 0 ? 'pickup' : 'back'); hap(12); b.classList.toggle('on', i < 0); if (this.pf().own === 'fav') this.pilotGrid(); break; }
      case 'tab': this.tab = v; this.pilot(this.sel); break;
      case 'select': s.sel = v; SAVE.save(); NET.lobbyPresence(); this.home(); break;
      case 'unlockP': { const d = BY_ID[v], c = RARITIES[d.rar].cost; if (s.signal >= c) { s.signal -= c; SAVE.unlock(v); SAVE.save(); AU.play('reveal', 3); this.pilot(v); this.celebrate(v, 'New pilot!', `${d.name} joins your crew`); } else this.deny('Not enough Signal'); break; }
      case 'upgrade': { const p = SAVE.pilot(v), c = UPG[p.lvl - 1]; if (!c) return; if (s.cores >= c[0] && s.flux >= c[1]) { s.cores -= c[0]; s.flux -= c[1]; p.lvl++; SAVE.save(); AU.play('upgrade'); this.pilot(v); this.celebrate(v, `Power ${p.lvl}!`, p.lvl === TECH_LVL ? 'Tech gadgets unlocked' : p.lvl === MOD_LVL ? 'Mods unlocked' : p.lvl === TRAIT_LVL ? 'Traits unlocked' : p.lvl === OD_LVL ? 'Overdrive unlocked' : `${BY_ID[v].name} hits harder and lasts longer`); } else this.deny('Need more Cores or Flux'); break; }
      case 'buyTech': this.buyItem('tech', v, TECH_LVL, TECH_COST); break;
      case 'buyTrait': this.buyItem('trait', v, TRAIT_LVL, TRAIT_COST); break;
      case 'buyMod': this.buyItem('mod', v, MOD_LVL, MOD_COST); break;
      case 'buyOD': { const p = SAVE.pilot(this.sel); if (p.lvl < OD_LVL) return this.deny(`Reach Power ${OD_LVL} first`); if (s.flux < OD_COST) return this.deny('Not enough Flux'); s.flux -= OD_COST; p.od = 1; SAVE.save(); AU.play('od'); this.toast('Overdrive installed!'); this.pilot(this.sel); break; }
      case 'skin': { const p = SAVE.pilot(this.sel), i = +v; if (p.skins.includes(i)) { p.skin = i; SAVE.save(); this.pilot(this.sel); } else { const c = SKINS[i].p; if (s.prisms >= c) { s.prisms -= c; p.skins.push(i); p.skin = i; SAVE.save(); AU.play('reveal', 2); this.toast(`${SKINS[i].n} ${BY_ID[this.sel].name} unlocked`); this.pilot(this.sel); } else this.deny('Not enough Prisms'); } break; }
      case 'modes': this.modes(); break;
      case 'trial': { const d = BY_ID[v]; if (!d || SAVE.own(v)) break; if (SOC.members().length > 1) { this.deny('Leave the party to try a pilot'); break; }
        const cfg = Object.assign(this.cfgFor(), { def: d, lvl: 7, skin: 0, lo: { tech: d.tech[0], trait: d.tr[0], mods: ['plating', 'coolant'], od: 1 }, mode: s.mode, mapIdx: s.mapI[s.mode] || 0, trial: 1 });
        this.toast(`Trying ${d.name} at Power 7. Glory and mastery stay with your pilots.`); this.launch(cfg); break; }
      case 'mut': { s.mutOn = !s.mutOn; SAVE.save(); const mt = todayMut(); AU.play(s.mutOn ? 'reveal' : 'click', s.mutOn ? 2 : 1); this.toast(s.mutOn ? `Mutator ON: ${mt.n}. ${mt.d}` : 'Mutator off'); this.home(); break; }
      case 'mode': if (!SOC.isLeader()) { this.deny('The party leader picks the mode'); this.home(); break; } s.mode = v; SAVE.save(); NET.lobbyPresence(); this.home(); break;
      case 'play': this.play(); break;
      case 'gaunt': gauntPick(); break;
      case 'gHeat': this.closeModal(); gauntStart(+v); break;
      case 'riftOk': SAVE.d.seenRift = 1; SAVE.save(); this.closeModal(); break;
      case 'riftGo': SAVE.d.seenRift = 1; SAVE.save(); this.closeModal(); gauntPick(); break;
      case 'gauntD': gauntStartDaily(); break;
      case 'gauntR': gauntStartRush(); break;
      case 'gNext': gauntLaunch(v); break;
      case 'gBuy': gauntBuy(v); break;
      case 'gEnd': { const R = GNT; GNT = null; if (!R) { this.home(); break; } SAVE.d.gRuns = (SAVE.d.gRuns || 0) + 1; SAVE.save(); AU.play('reveal', 1.1);
        this.set(`<div class="results gaunt win" style="--c:#ffd23a"><div class="gtag">${R.daily ? 'DAILY RIFT RUN · ' + R.daily : 'RIFT GAUNTLET'}</div><h1 class="rt">Run banked</h1><p class="gsub">${R.cleared} ${R.cleared === 1 ? 'round' : 'rounds'} cleared · best ${SAVE.d.gBest || 0} · +${R.flux} Flux total</p><div class="grow">${gauntTrack(R)}</div>${gauntBuild(R.augs, R.evo)}${gauntRecap(R)}${gauntHall(R)}<div class="row"><button class="btn ghost" data-a="home">Base</button><button class="btn play sm2" data-a="${R.daily ? 'gauntD' : 'gaunt'}">${R.daily ? 'Retry daily' : 'New run'}</button></div></div>`, 'results'); break; }
      case 'online': this.online(); break;
      case 'joinArena': if (SOC.members().length > 1) SOC.launch(v); else this.joinOnline(v); break;
      // ----- social -----
      case 'pCreate': SOC.create(); break;
      case 'pJoin': { const i = document.getElementById('jcode'); if (i && SOC.join(i.value)) i.value = ''; break; }
      case 'pJoinU': this.closeModal(); SOC.joinOf(v); break;
      case 'pLeave': SOC.leave(); break;
      case 'joinMatch': this.closeModal(); if (SOC.members().length > 1) SOC.launch(v); else this.joinOnline(v); break;
      case 'inviteU': SOC.invite(v); break;
      case 'kick': this.closeModal(); SOC.kick(v); break;
      case 'ready': SOC.setReady(!SOC.ready); break;
      case 'readyHome': SOC.setReady(1); this.home(); break;
      case 'invOk': SOC.acceptInvite(v); break;
      case 'invNo': SOC.dropInvite(v); break;
      case 'prof': if (v && v !== SOC.uid()) this.profile(v); break;
      case 'friend': SOC.toggleFriend(v); this.profile(v); if (this.scr === 'online') this.online(true); break;
      case 'block': SOC.toggleBlock(v); this.profile(v); if (this.scr === 'online') this.online(true); break;
      case 'stab': SOC.stab = v; this.online(); break;
      case 'copyCode': { const c = SOC.code; const done = () => this.toast(`Code ${c} copied. Friends join from Online → Party.`); try { navigator.clipboard.writeText(c).then(done, () => this.toast(`Party code: ${c}`)); } catch (e) { this.toast(`Party code: ${c}`); } break; }
      case 'chatT': SOC.open ? SOC.closeChat() : SOC.openChat(); break;
      case 'chatX': SOC.closeChat(); break;
      case 'openChatP': SOC.openChat('p'); break;
      case 'ctab': SOC.tab = v; SOC.unread[v] = 0; SOC.renderChat(); SOC.badge(); break;
      case 'csend': { const i = document.getElementById('cin'); if (i && SOC.send(SOC.tab, i.value)) i.value = ''; break; }
      case 'cq': SOC.send(SOC.tab, QUICK[+v] || 'GG!'); break;
      case 'rejoin': if (NET.lastArena && NET.status === 'online') this.joinOnline(NET.lastArena); else this.online(); break;
      case 'shop': this.shop(); break;
      case 'buy': this.buyShop(+v); break;
      case 'claimComp': this.claimComp(); break;
      case 'path': this.path(); break;
      case 'claimF': case 'claimP': this.claimPath(a, +v); break;
      case 'claimAll': this.claimAllPath(); break;
      case 'unlockPrem': { const b = Math.max(0, +v || 0), c = PATH_COST(b); if (premOwn(b)) break; if (s.prisms >= c) { s.prisms -= c; (s.premB = s.premB || []).push(b); SAVE.save(); AU.play('reveal', 4); this.path(b); } else this.deny('Need ' + c + ' Prisms'); break; }
      case 'pathB': this.path(+v); break;
      case 'road': this.road(); break;
      case 'claimRoad': this.claimRoad(+v); break;
      case 'pods': this.openPods(); break;
      case 'podSkip': if (POD_FX.state === 'reveal') this.podSkipFlips(); else POD_FX.skip(); break;
      case 'settings': this.settings(); break;
      case 'setCode': { const inp = document.getElementById('pcode'); NET.code = (inp.value || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12); this.toast(NET.code ? 'Private squad code set' : 'Back to public arenas'); this.online(); break; }
      case 'saveName': { const inp = document.getElementById('nm'); const n = (inp.value || '').replace(/[^\w\- .]/g, '').trim().slice(0, 16); if (n) { s.name = n; SAVE.save(); NET.lobbyPresence(); this.toast('Callsign updated'); } break; }
      case 'reset': this.modal(`<h2>Reset all progress?</h2><p class="mut">This wipes pilots, currencies and ranks on this device.</p><div class="row"><button class="btn ghost" data-a="closeModal">Cancel</button><button class="btn red" data-a="doReset">Reset</button></div>`); break;
      case 'doReset': SAVE.d = SAVE.fresh(); SAVE.save(); this.closeModal(); this.home(); break;
      case 'closeModal': this.closeModal(); break;
      case 'exitMatch': this.closeModal(); this.leaveMatch(true); break;
      case 'again': if (G.cfg && G.cfg.custom && FORGE.lastCfg) this.launch(Object.assign({}, FORGE.lastCfg)); else this.play(); break;
      case 'tryP': { const d = BY_ID[v], p = SAVE.pilot(v); this.launch({ def: d, lvl: p ? p.lvl : 1, skin: p ? p.skin : 0, lo: p ? { tech: p.tech, trait: p.trait, mods: p.mods, od: p.od } : {}, name: s.name, glory: 0, mode: 'practice', mapIdx: 0 }); break; }
      case 'acctTab': this.atab = v; this.title(); break;
      case 'login': case 'register': this.doAcct(a); break;
      case 'logout': ACCT.logout(); this.atab = 'login'; AU.music(null); this.title(); break;
      case 'toAcct': this.atab = 'register'; this.title(); break;
      case 'board': this.board(); break;
      case 'trophies': this.trophies(); break;
      case 'claimRoadAll': this.claimRoadAll(); break;
      case 'claimAchAll': this.claimAchAll(); break;
      case 'claimAch': this.claimAch(v); break;
      case 'claimStreak': this.claimStreak(); break;
      case 'drop': this.claimDrop(); break;
      case 'celebOk': { const c = document.getElementById('celeb'); if (c) c.remove(); const cb = this.celebCb; this.celebCb = null; if (cb) cb(); break; }
      case 'noop': break;
    }
  },
  deny(m) { AU.play('deny'); this.toast(m, 1); },
  toast(m, bad) {
    let t = document.getElementById('toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
    t.textContent = m; t.className = 'show' + (bad ? ' bad' : ''); clearTimeout(this.toastT); this.toastT = setTimeout(() => t.className = '', 2200);
  },
  modal(html) { let m = document.getElementById('modal'); if (!m) { m = document.createElement('div'); m.id = 'modal'; this.el.appendChild(m); } m.innerHTML = `<div class="mbox pan">${html}</div>`; m.style.display = 'flex'; },
  riftSplash() {
    const F = [['#ff7af0', 'RIFT AUGMENTS', `Draft run-changing upgrades mid-match: ${AUGS.length} augments, ${AUG_FUS.length} fusions, 5 sets, Legendaries and Cursed cards.`],
      ['#ffd23a', 'RIFT GAUNTLET', 'New roguelike mode: chain duels, evolve your augments, shop with Rift Shards, topple Champions and the Rift Titan.'],
      ['#7dffef', 'RIFT DASH', 'Every pilot can dodge-hop through attacks. Shift on desktop, the » button on touch.'],
      ['#ff3d5a', 'ARENA EVENTS', 'Blood Moon, Hyperspeed, Meteor Showers and Rift Surges shake up every fight.']];
    this.modal(`<div class="rsplash"><div class="rsk">NEW SEASON</div><h2>THE RIFT IS OPEN</h2><p class="mut">Nova Clash just got a lot wilder.</p>
      <div class="rsf">${F.map(([c, t, d], i) => `<div class="rsi" style="--c:${c};--i:${i}"><b>${t}</b><span>${d}</span></div>`).join('')}</div>
      <div class="row"><button class="btn ghost" data-a="riftOk">Got it</button><button class="btn play sm2" data-a="riftGo">Try the Gauntlet</button></div></div>`);
    AU.play('reveal', 1.2);
  },
  closeModal() { const m = document.getElementById('modal'); if (m) m.style.display = 'none'; },
  set(html, scr) {
    if (this.scr === 'pod' && scr !== 'pod' && POD_FX.owed) { POD_FX.owed = 0; const rw = podRewards(POD_FX.r); this.toast('Pod rewards: ' + rw.map(x => x.t).join(' · ')); }
    if (scr !== this.scr && scr !== 'loading' && this.scr !== 'title') AU.play('whoosh');
    { const bf = document.getElementById('brief'); if (bf) bf.remove(); } if (scr !== 'game') for (const k of ['alabb', 'alab']) { const x = document.getElementById(k); if (x) x.remove(); } this.scr = scr; this.el.innerHTML = html; this.el.className = 'scr-' + scr; this.paintPortraits(); this.showT = 0; navI = 0; SOC.ui();
    const s = SAVE.d, prev = this.prevCur || {};
    for (const k of ['flux', 'cores', 'signal', 'prisms']) { if (prev[k] != null && prev[k] !== s[k]) { const el = document.getElementById('cur-' + k); if (el) { el.classList.add('bump'); AU.play('coin', 1 + Math.random() * 0.2); } } prev[k] = s[k]; }
    this.prevCur = prev;
    const big = this.el.querySelector('canvas.big'); if (big) big.addEventListener('pointerdown', () => { const d = BY_ID[big.dataset.p]; AU.play('super'); big.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15) rotate(-6deg) translateY(-20px)' }, { transform: 'scale(.95,1.05)' }, { transform: 'scale(1)' }], { duration: 500, easing: 'cubic-bezier(.2,1.6,.4,1)' }); this.say(LINES[d.role][Math.random() * 3 | 0], big); });
  },
  wipe() { let w = document.getElementById('wipe'); if (!w) { w = document.createElement('div'); w.id = 'wipe'; document.body.appendChild(w); } w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); AU.play('od'); },
  say(text, anchor) {
    const wrap = document.getElementById('bubwrap') || this.el; const b = document.createElement('div'); b.className = 'bubble'; b.textContent = text;
    if (anchor) { const r = anchor.getBoundingClientRect(); b.style.position = 'fixed'; b.style.left = (r.left + r.width / 2) + 'px'; b.style.top = Math.max(10, r.top - 30) + 'px'; }
    wrap.querySelectorAll('.bubble').forEach(x => x.remove()); wrap.appendChild(b); setTimeout(() => b.remove(), 2200);
  },
  placeMates(out) { for (let i = 0; i < 2; i++) { const el = document.getElementById('mate' + i); if (el && out[i]) el.style.transform = `translate(${out[i].x.toFixed(1)}px,${out[i].y.toFixed(1)}px)`; } },
  canvasTap(x, y) {
    if (this.scr === 'home' && this.sc && Math.abs(x - this.sc.cx) < 110 * this.sc.s && y < this.sc.cy + 30 && y > this.sc.cy - 260 * this.sc.s) {
      const d = BY_ID[SAVE.d.sel]; this.emo = { t0: performance.now() / 1000, d }; AU.play('super');
      const b = document.createElement('div'); this.say(homeLine(d));
      const bb = document.querySelector('.bubble'); if (bb) { bb.style.top = Math.max(110, this.sc.cy - 330 * this.sc.s) + 'px'; bb.style.left = this.sc.cx + 'px'; }
      return;
    }
    burst(x, y, ['#30f0ff', '#ff3df2', '#ffd23a'][Math.random() * 3 | 0], 14, 380, 0.6, 3); ring(x, y, '#ffffff', 50, 0.35, 3); AU.play('hover');
  },
  paintPortraits() { queuePortraits(this.el.querySelectorAll('canvas[data-p]')); if (document.getElementById('modal')) queuePortraits(document.getElementById('modal').querySelectorAll('canvas[data-p]')); },
  bar() {
    const s = SAVE.d, gl = SAVE.glory(), rk = rankOf(gl / 10);
    return `<div class="topbar">
      <div class="prof pan slideD" data-a="settings"><div class="avatar"><canvas data-p="${s.sel}" data-s="${SAVE.pilot(s.sel).skin}" width="56" height="56"></canvas></div><div><b>${esc(s.name)}</b><span class="glory">◆ ${fmt(gl)} Glory</span><div class="gbar" title="Progress to next Rank Road reward"><i style="width:${roadPct()}%"></i></div></div></div>
      <div class="cur slideD">
        <span class="c flux" id="cur-flux" title="Flux — upgrades and items">${ico('flux')}${fmt(s.flux)}</span>
        <span class="c cores" id="cur-cores" title="Power Cores — level up pilots">${ico('cores')}${fmt(s.cores)}</span>
        <span class="c signal" id="cur-signal" title="Signal — decode new pilots">${ico('signal')}${fmt(s.signal)}</span>
        <span class="c prisms" id="cur-prisms" title="Prisms — skins and the Prism track">${ico('prisms')}${fmt(s.prisms)}</span>
      </div></div>`;
  },
  // ---------- TITLE ----------
  title() {
    this.set(`<div class="title"><div class="logo"><span>NOVA</span><span>CLASH</span></div><p class="tag">Neon arena warfare among the stars</p><div class="acct pan pop" id="acct">${this.acctPanel()}</div></div>`, 'title');
    const f = this.el.querySelector('.aform'); if (f) f.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); this.doAcct(this.atab === 'register' ? 'register' : 'login'); } });
  },
  cloudLine() { const c = ACCT.cloud; return `<p class="cloud ${c}">${c === 'on' ? '<i></i>Cloud saves on: sign in on any device, phone or PC' : c === 'pending' ? '<i></i>Connecting to the account cloud…' : '<i></i>Can\'t reach the account cloud right now. Progress saves here and uploads when you\'re back online.'}</p>`; },
  acctPanel() {
    if (ACCT.user) { const d = BY_ID[SAVE.d.sel] || BRAWLERS[0];
      return `<div class="who"><canvas data-p="${d.id}" data-s="${(SAVE.pilot(d.id) || {}).skin || 0}" width="64" height="64"></canvas><div><small>Welcome back</small><b>${esc(ACCT.user)}</b><span class="glory">◆ ${fmt(SAVE.glory())} Glory</span></div></div>
      <button class="btn big play" data-a="start">LAUNCH</button><button class="btn ghost sm" data-a="logout">Switch account</button>${this.cloudLine()}`; }
    const reg = this.atab === 'register', guestProg = SAVE.d.games > 0 || SAVE.glory() > 0;
    return `<div class="atabs"><button class="${reg ? '' : 'on'}" data-a="acctTab" data-v="login">Log in</button><button class="${reg ? 'on' : ''}" data-a="acctTab" data-v="register">Create account</button></div>
      <form class="aform" onsubmit="return false"><input id="au" autocomplete="username" maxlength="16" placeholder="Username" spellcheck="false"><input id="ap" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" maxlength="64" placeholder="Password">
      <label class="chk"><input type="checkbox" id="arem" checked> Stay signed in</label>${reg && guestProg ? '<label class="chk"><input type="checkbox" id="akeep" checked> Bring my guest progress</label>' : ''}
      <p class="aerr" id="aerr"></p><button class="btn green big" data-a="${reg ? 'register' : 'login'}">${reg ? 'Create pilot' : 'Log in'}</button></form>
      ${reg ? '<p class="mut small">Pick a password you don\'t use anywhere else.</p>' : ''}<div class="or"><span>or</span></div><button class="btn ghost" data-a="start">Play as guest</button>${this.cloudLine()}`;
  },
  acctChanged() { if (this.scr === 'title' && !this.acctBusy) this.title(); else if (this.scr === 'settings') this.settings(); },
  syncChanged() { const el = document.getElementById('syncst'); if (el) el.textContent = this.syncText(); },
  syncText() { return !ACCT.user ? '' : ACCT.clash ? 'Saved on this device (name taken online)' : ACCT.cloud !== 'on' ? 'Saved on this device' : ACCT.lastSync ? 'Synced ' + new Date(ACCT.lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Waiting to sync'; },
  async doAcct(kind) {
    if (this.acctBusy) return; const u = document.getElementById('au').value, p = document.getElementById('ap').value, rem = document.getElementById('arem').checked, keep = document.getElementById('akeep');
    const err = document.getElementById('aerr'), btn = this.el.querySelector('.aform .btn'); this.acctBusy = true; err.textContent = ''; btn.disabled = true; btn.textContent = kind === 'login' ? 'Unlocking…' : 'Securing…';
    try { if (kind === 'login') await ACCT.login(u, p, rem); else await ACCT.register(u, p, keep ? keep.checked : false, rem);
      this.acctBusy = false; AU.init(); AU.play('reveal', 3); this.act('start'); this.toast(kind === 'login' ? `Welcome back, ${ACCT.user}!` : `Account created. Welcome, ${ACCT.user}!`);
    } catch (e) { this.acctBusy = false; AU.play('deny'); err.textContent = e.message || 'Something went wrong'; btn.disabled = false; btn.textContent = kind === 'login' ? 'Log in' : 'Create pilot'; const box = document.getElementById('acct'); box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); }
  },
  dailyCheck() {
    const s = SAVE.d, t = SAVE.today();
    if (s.day !== t) { s.day = t; s.daily = 0; s.shopBought = []; SAVE.save(); }
    // only pop over the home screen: never over a deploy card or a match if Play was pressed fast
    const atHome = f => () => { if (this.scr === 'home') f(); else this.dailyLater = 1; };
    if (s.comp && s.comp.length) setTimeout(atHome(() => this.compModal()), 450);
    else if (s.streakDay !== t) setTimeout(atHome(() => this.streakModal()), 500);
  },
  // compensation for changed or removed features: shown up front on load, claimed with one tap
  compModal() {
    const s = SAVE.d, L = s.comp || []; if (!L.length) return; const tot = {}; for (const c of L) for (const k of ['flux', 'cores', 'signal', 'prisms']) if (c[k]) tot[k] = (tot[k] || 0) + c[k];
    this.modal(`<div class="compm"><div class="comph"><span class="bigico">${ico('gift')}</span><div><h2>Compensation waiting</h2><p class="mut">Some things changed in this update. You get back 100% of what you put into them.</p></div></div>
      <div class="compl">${L.map(c => `<div class="compi"><b>${esc(c.t)}</b><small class="mut">${esc(c.d || '')}</small><span class="compv">${['flux', 'cores', 'signal', 'prisms'].filter(k => c[k]).map(k => `${ico(k)} ${fmt(c[k])}`).join(' ')}${c.tiers ? ` ${ico('path')} ${c.tiers} tiers` : ''}</span></div>`).join('')}</div>
      <div class="compt">${Object.entries(tot).map(([k, v]) => `<span>${ico(k)}<b>+${fmt(v)}</b></span>`).join('')}</div>
      <button class="btn big green" data-a="claimComp">Claim all</button></div>`);
  },
  claimComp() { const s = SAVE.d, L = s.comp || []; for (const c of L) { for (const k of ['flux', 'cores', 'signal', 'prisms']) if (c[k]) s[k] = (s[k] || 0) + c[k]; if (c.fn && COMP_FN[c.fn]) COMP_FN[c.fn](c); }
    s.comp = []; SAVE.save(); AU.play('coin'); AU.play('reveal', 3); this.closeModal(); this.toast('Compensation claimed'); if (this.scr === 'home') this.home(); const ds = s.streakDay !== SAVE.today(); if (ds) setTimeout(() => { if (this.scr === 'home') this.streakModal(); }, 700); },
  streakModal() {
    const s = SAVE.d, y = new Date(Date.now() - 864e5), yd = `${y.getFullYear()}-${y.getMonth() + 1}-${y.getDate()}`;
    const day = (s.streakDay === yd ? (s.streak || 0) : 0) % 7;
    this.modal(`<h2>Daily login</h2><p class="mut">Log in every day for bigger rewards. Day ${day + 1} of 7</p><div class="streakcal">${STREAK.map((r, i) => `<div class="sday ${i < day ? 'got' : i === day ? 'now' : ''}" style="--i:${i}"><small>Day ${i + 1}</small><span class="bigico">${rewIco(r)}</span><b>${rewTxt(r)}</b></div>`).join('')}</div><button class="btn big green" data-a="claimStreak">Claim</button>`);
  },
  claimStreak() {
    const s = SAVE.d, t = SAVE.today(); if (s.streakDay === t) return this.closeModal();
    const y = new Date(Date.now() - 864e5), yd = `${y.getFullYear()}-${y.getMonth() + 1}-${y.getDate()}`;
    s.streak = s.streakDay === yd ? (s.streak || 0) + 1 : 1; s.streakDay = t; const r = STREAK[(s.streak - 1) % 7];
    grant(r); SAVE.save(); this.closeModal(); if (this.scr === 'home') this.home();
  },
  claimDrop() {
    const s = SAVE.d; if (Date.now() - (s.lastDrop || 0) < DROP_MS) return this.deny('Supply drop is recharging');
    s.lastDrop = Date.now(); s.pods[0] = (s.pods[0] || 0) + 1; s.flux += 60; SAVE.save(); AU.play('reveal', 3); this.toast('Supply drop: Nova Pod + 60 Flux'); this.home();
  },
  celebrate(id, txt, sub, cb) {
    const d = BY_ID[id], old = document.getElementById('celeb'); if (old) old.remove(); this.celebCb = cb || null;
    const c = document.createElement('div'); c.id = 'celeb'; c.dataset.a = 'celebOk'; c.style.setProperty('--c', d.c1); c.style.setProperty('--c2', d.c2);
    c.innerHTML = `<div class="rays"></div><canvas data-p="${d.id}" data-s="${(SAVE.pilot(id) || {}).skin || 0}" data-nb="1" width="320" height="320"></canvas><h1>${esc(txt)}</h1><p>${esc(sub || '')}</p><small>Tap to continue</small>`;
    this.el.appendChild(c); this.paintPortraits(); AU.play('reveal', 5); this.confT = 2.5;
  },
  board() {
    const s = SAVE.d, ownN = BRAWLERS.filter(b => SAVE.own(b.id)).length, wr = s.games ? Math.round(s.wins / s.games * 100) : 0;
    const fav = Object.entries(s.p).sort((a, b) => (b[1].g || 0) - (a[1].g || 0))[0];
    this.set(`${this.bar()}<div class="page"><div class="phead"><button class="btn ghost sm" data-a="home">← Back</button><h1>Leaderboard</h1></div>
      <div class="lbwrap"><div class="mystats pan slideL"><h3>${esc(ACCT.user || s.name)}${ACCT.user ? '' : ' <span class="chip">guest</span>'}</h3>
        <div class="sgrid"><span><b>${s.games}</b>Matches</span><span><b>${s.wins}</b>Wins</span><span><b>${wr}%</b>Win rate</span><span><b>${fmt(s.kos || 0)}</b>Takedowns</span><span><b>${s.best || 0}</b>Best match KOs</span><span><b>${fmt(s.dmgT || 0)}</b>Damage</span><span><b>${ownN}/${BRAWLERS.length}</b>Pilots</span><span><b>${s.streak || 0}</b>Login streak</span></div>
        ${fav ? `<div class="fav"><canvas data-p="${fav[0]}" data-s="${fav[1].skin || 0}" width="90" height="90"></canvas><div><small>Top pilot</small><b>${esc(BY_ID[fav[0]].name)}</b><span class="glory">◆ ${fav[1].g || 0}</span></div></div>` : ''}
        ${ACCT.user ? '' : '<button class="btn green sm" data-a="toAcct">Create an account to save progress</button>'}</div>
      <div class="lb pan slideR" id="lb"><div class="lbtabs">${[['g', '◆ Glory'], ['w', 'Wins'], ['k', 'Takedowns'], ['r', '★ Gauntlet'], ['p', 'My pilots']].map(([k, n]) => `<button class="${(this.lbTab || 'g') === k ? 'on' : ''}" data-a="lbtab" data-v="${k}">${n}</button>`).join('')}<label class="psearch lbq">${SEARCH_IC}<input id="lbq" type="text" placeholder="Find a pilot…" value="${esc(this.lbQ || '')}" autocomplete="off" spellcheck="false"></label><button class="lbref" data-a="lbref" title="Refresh">⟳</button></div><div id="lbbody"><div class="lbload"><i></i><i></i><i></i></div></div></div></div></div>`, 'board');
    const q = document.getElementById('lbq'); q.addEventListener('input', () => { this.lbQ = q.value; this.lbDraw(); });
    if (this.lbRows && Date.now() - this.lbAt < 60000) this.lbDraw(); else this.lbLoad();
  },
  lbLoad() {
    const body = document.getElementById('lbbody'); if (body && !this.lbRows) body.innerHTML = '<div class="lbload"><i></i><i></i><i></i></div>';
    ACCT.board().then(rows => { this.lbRows = rows; this.lbAt = Date.now(); if (this.scr === 'board') this.lbDraw(); })
      .catch(() => { const el = document.getElementById('lbbody'); if (el) el.innerHTML = '<p class="mut lbmsg">Could not reach the leaderboard. Try again in a moment.</p>'; });
  },
  // podium for the top three, then rank rows with tier chips and a bar against the leader; your row stays pinned
  lbDraw() {
    const el = document.getElementById('lbbody'); if (!el) return; const tab = this.lbTab || 'g', s = SAVE.d, qq = (this.lbQ || '').trim().toLowerCase();
    const crown = c => `<svg viewBox="0 0 24 16" class="crown"><path d="M2 14L1 3l6 5 5-7 5 7 6-5-1 11z" fill="${c}" stroke="#0b0420" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="9" r="1.6" fill="#fff"/></svg>`;
    let L;
    if (tab === 'p') L = Object.entries(s.p).filter(([id]) => BY_ID[id] && SAVE.own(id)).map(([id, p]) => ({ n: BY_ID[id].name, id, sk: p.skin || 0, v: p.g || 0, sub: `Power ${p.lvl}`, rk: rankOf(p.g || 0), me: 0 }));
    else { const rows = this.lbRows || []; L = rows.map(r => ({ n: r.n, id: BRAWLERS[r.b].id, sk: r.s || 0, v: tab === 'w' ? r.w : tab === 'k' ? r.k : tab === 'r' ? (r.rg || 0) : r.g, sub: tab === 'g' ? `${fmt(r.w)} wins` : `◆ ${fmt(r.g)}`, rk: rankOf((r.g || 0) / 10), me: r.me })); }
    L.sort((a, b) => b.v - a.v); L.forEach((r, i) => r.pos = i + 1);
    const unit = tab === 'w' ? 'wins' : tab === 'k' ? 'KOs' : tab === 'r' ? 'rounds' : '◆', top = Math.max(1, L.length ? L[0].v : 1), val = r => tab === 'g' || tab === 'p' ? `◆ ${fmt(r.v)}` : `${fmt(r.v)} ${unit}`;
    const shown = qq ? L.filter(r => r.n.toLowerCase().includes(qq)) : L;
    if (!L.length) { el.innerHTML = `<div class="lbmsg"><b>No pilots here yet</b><span class="mut">${tab === 'p' ? 'Unlock pilots to rank them.' : 'Create an account and win a few matches to be the first!'}</span></div>`; return; }
    const chip = rk => `<i class="rkc" style="--c:${rk[2]}">${rk[1]}</i>`;
    let html = '';
    if (!qq && L.length >= 3) { const P3 = [L[1], L[0], L[2]], cols = ['#d8e4ff', '#ffd23a', '#ff9d5a'], idx = [1, 0, 2];
      html += `<div class="podium">${P3.map((r, k) => `<div class="pd p${idx[k]}${r.me ? ' me' : ''}" style="--c:${cols[k]};--i:${k}">${crown(cols[k])}<canvas data-p="${r.id}" data-s="${r.sk}" data-nb="1" width="140" height="140"></canvas><b>${esc(r.n)}</b>${chip(r.rk)}<span class="pv">${val(r)}</span><div class="ped"><em>${idx[k] + 1}</em></div></div>`).join('')}</div>`; }
    const rows = (qq ? shown : shown.slice(L.length >= 3 ? 3 : 0)).slice(0, 60);
    html += `<div class="lrows">${rows.map((r, i) => `<div class="lrow${r.me ? ' me' : ''}${r.pos <= 3 ? ' top' + (r.pos - 1) : ''}" style="--i:${Math.min(i, 16)}"><span class="lr">${r.pos}</span><canvas data-p="${r.id}" data-s="${r.sk}" width="44" height="44"></canvas><span class="ln"><b>${esc(r.n)}${r.me ? ' <i class="you">YOU</i>' : ''}</b><span class="lsub">${chip(r.rk)}<small class="mut">${r.sub}</small></span></span><span class="lbar"><i style="width:${Math.max(4, Math.round(r.v / top * 100))}%"></i></span><span class="glory lv2">${val(r)}</span></div>`).join('') || '<p class="mut lbmsg">No pilot by that name.</p>'}</div>`;
    const me = L.find(r => r.me); if (me && tab !== 'p' && !rows.includes(me) && !(!qq && L.length >= 3 && me.pos <= 3)) html += `<div class="lrow me pin"><span class="lr">${me.pos}</span><canvas data-p="${me.id}" data-s="${me.sk}" width="44" height="44"></canvas><span class="ln"><b>${esc(me.n)} <i class="you">YOU</i></b><span class="lsub">${chip(me.rk)}<small class="mut">${me.pos === 1 ? 'Top of the board!' : `${fmt(Math.max(0, L[me.pos - 2].v - me.v + 1))} ${unit === '◆' ? 'Glory' : unit} to pass #${me.pos - 1}`}</small></span></span><span class="lbar"><i style="width:${Math.max(4, Math.round(me.v / top * 100))}%"></i></span><span class="glory lv2">${val(me)}</span></div>`;
    el.innerHTML = html; this.paintPortraits();
  },
  // ---------- HOME ----------
  home() {
    if (!SAVE.d.seenRift && !this.riftQ) { this.riftQ = 1; const tryShow = (n) => setTimeout(() => { if (this.scr !== 'home' || SAVE.d.seenRift) return; const m = document.getElementById('modal'); if (m && m.style.display !== 'none' && n < 40) return tryShow(n + 1); this.riftSplash(); }, 900); tryShow(0); }
    if (this.dailyLater) { this.dailyLater = 0; setTimeout(() => { if (this.scr === 'home') this.dailyCheck(); }, 600); }
    const s = SAVE.d, d = BY_ID[s.sel], p = SAVE.pilot(s.sel), md = MODES[s.mode], nPods = podCount();
    const pathPend = pathClaimable(), roadPend = roadClaimable();
    this.set(`${this.bar()}
      <div class="side">
        ${navBtn('pilots', 'Pilots', 'pilots', 0)}${navBtn('shop', 'Shop', 'shop', s.shopBought.includes(0) ? 0 : 1)}${navBtn('path', 'Starpath', 'path', pathPend)}${navBtn('road', 'Rank Road', 'road', roadPend)}${navBtn('online', 'Online', 'online', 0)}${navBtn('trophies', 'Trophies', 'trophy', trophyPend())}${navBtn('board', 'Leaderboard', 'board', 0)}
      </div>
      <div class="showcase-info slideR">${showInfo()}</div>
      <div class="bottom">
        <button class="pods pan slideU ${nPods ? 'has' : ''}" data-a="pods">${ico('pod')}<span><b>${nPods}</b> Nova Pods${pityLeft() && pityLeft() <= 3 ? `<small class="pity">New pilot in ≤${pityLeft()}</small>` : ''}</span></button>
        <div class="playbox slideU" style="--i:2">${playBox()}</div>
      </div>
      <div class="netrow">${netRow()}</div><div id="mates">${matesHtml()}</div>${dropPill()}${questPanel()}<div class="taphint">Tap your pilot!</div>${newsTicker()}<div id="bubwrap"></div>`, 'home');
    this.hpSig = this.partySig(); NET.lobbyPresence();
    AU.music('menu'); AU.ambient(null);
    warmPortraits();
  },
  // flip through owned pilots right on the home stage (arrows, or ← → keys); the 3D stage follows SAVE.d.sel
  cyclePilot(dir) {
    const s = SAVE.d, own = BRAWLERS.filter(b => SAVE.own(b.id)); if (own.length < 2) { this.toast('Unlock more pilots from Nova Pods'); return; }
    const i = own.findIndex(b => b.id === s.sel); s.sel = own[(i + dir + own.length) % own.length].id; SAVE.save(); AU.play('hover', 1.2); AU.play('click');
    const box = document.querySelector('.showcase-info'); if (box) { box.innerHTML = showInfo(); box.classList.remove('flip'); void box.offsetWidth; box.classList.add('flip'); }
    const pb = document.querySelector('.playbox'); if (pb) pb.innerHTML = playBox(); NET.lobbyPresence && NET.lobbyPresence(); this.emo = { t0: performance.now() / 1000, d: BY_ID[s.sel] };
  },
  homeKey(e) { if (this.scr !== 'home' || document.getElementById('modal') || /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) return; if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { this.cyclePilot(e.key === 'ArrowLeft' ? -1 : 1); e.preventDefault(); } else if (e.key === 'Enter' && !e.repeat) { this.act('play'); e.preventDefault(); } },
  netChanged() { this.partyChanged(); },
  partySig() { return JSON.stringify([NET.status, NET.lobbyPeers.length, SOC.code, SOC.ready, SOC.mSig, SAVE.d.mode]); },
  // live party / presence refresh without re-running the screen's entrance animations
  partyChanged() {
    if (this.scr === 'home') {
      const sig = this.partySig();
      if (sig !== this.hpSig) { this.hpSig = sig; const r = document.querySelector('.netrow'); if (r) r.innerHTML = netRow(); const m = document.getElementById('mates'); if (m) m.innerHTML = matesHtml(); const p = document.querySelector('.playbox'); if (p) p.innerHTML = playBox(); }
    }
    if (this.scr === 'online') this.online(true);
    SOC.ui();
  },
  // ---------- PLAYER PROFILE ----------
  profile(u) {
    const P = SOC.info(u); if (!P) return;
    const b = BRAWLERS[clamp(P.b | 0, 0, BRAWLERS.length - 1)], on = P.on !== false, fr = SOC.isFriend(u), bl = SOC.blocked(u), M = SOC.members(), inMine = M.some(m => m.u === u), lead = SOC.isLeader(), rk = rankOf((P.g | 0) / 10);
    const canJoin = on && fr && P.pt && P.pt !== SOC.code && SOC.partyOf(P) < PARTY_MAX, jm = on && fr ? SOC.matchOf(P) : '';
    this.modal(`<div class="profc"><canvas data-p="${b.id}" data-s="${clamp(P.sk | 0, 0, SKINS.length - 1)}" width="120" height="120"></canvas><div class="pcol"><h2>${esc(String(P.nm).slice(0, 16))}</h2><span class="glory">◆ ${fmt(P.g | 0)} Glory · <span style="color:${rk[2]}">${rk[1]}</span></span><span class="mut">${P.w != null ? `${P.w | 0} wins · ` : ''}Playing ${esc(b.name)}</span><span class="pst ${on ? 'ok' : ''}"><i class="dot ${on ? 'on' : 'off'}"></i>${SOC.status(on ? P : null)}</span></div></div>
      ${on && !bl ? `<div class="row">${!inMine ? `<button class="btn sm" data-a="inviteU" data-v="${esc(u)}" ${lead ? '' : 'disabled'}>Invite to party</button>` : ''}${canJoin ? `<button class="btn green sm" data-a="pJoinU" data-v="${esc(u)}">Join their party</button>` : ''}${inMine && lead ? `<button class="btn red sm" data-a="kick" data-v="${esc(u)}">Remove from party</button>` : ''}${jm ? `<button class="btn gold sm" data-a="joinMatch" data-v="${esc(jm)}">Join their match</button>` : ''}</div>` : ''}
      <div class="row"><button class="btn ${fr ? 'ghost' : 'gold'} sm" data-a="friend" data-v="${esc(u)}">${fr ? 'Remove friend' : '★ Add friend'}</button><button class="btn ghost sm" data-a="block" data-v="${esc(u)}">${bl ? 'Unblock' : 'Block'}</button><button class="btn ghost sm" data-a="closeModal">Close</button></div>`);
    this.paintPortraits();
  },
  // ---------- PILOTS ----------
  // the roster: search, filter chips, sort and group-by; only the grid re-renders so typing keeps focus
  pilots() {
    const s = SAVE.d, owned = BRAWLERS.filter(b => SAVE.own(b.id)).length, tp = trialPilot(), f = this.pf();
    const chip = (k, v, label, c) => `<button class="fchip${f[k] === v ? ' on' : ''}" data-a="pf" data-v="${k}:${v}"${c ? ` style="--c:${c}"` : ''}>${label}</button>`;
    const opt = (cur, list) => list.map(([v, n]) => `<option value="${v}"${cur === v ? ' selected' : ''}>${n}</option>`).join('');
    this.set(`${this.bar()}<div class="page"><div class="phead"><button class="btn ghost sm" data-a="home">← Back</button><h1>Pilots <span class="mut">${owned}/${BRAWLERS.length}</span></h1><div class="seg pview">${[['grid', 'Pilots'], ['skins', 'Skins']].map(([k, n]) => `<button class="btn sm ${(f.view || 'grid') === k ? 'on' : ''}" data-a="pview" data-v="${k}">${n}</button>`).join('')}</div>${tp ? `<button class="trialbar pop" data-a="trial" data-v="${tp.id}" style="--c:${RARITIES[tp.rar].c}"><canvas data-p="${tp.id}" data-s="0" data-nb="1" width="64" height="64"></canvas><span><small>Pilot of the Day · free trial</small><b>${tp.name}</b></span><em>Play a bot match ▶</em></button>` : ''}</div>
      <div class="pfbar pan">
        <div class="pfrow"><label class="psearch">${SEARCH_IC}<input id="pq" type="text" placeholder="Search pilots, roles, attacks…" value="${esc(this.pq || '')}" autocomplete="off" spellcheck="false"><button class="pqx" data-a="pqx" aria-label="Clear search">×</button></label>
          <label class="psel"><small>Sort</small><select id="psort">${opt(f.sort, [['rar', 'Rarity'], ['name', 'Name'], ['lvl', 'Power level'], ['g', 'Glory'], ['diff', 'Difficulty'], ['hp', 'Health'], ['spd', 'Speed'], ['rng', 'Range']])}</select></label>
          <button class="pdir" data-a="pdir" title="Reverse order">${f.dir > 0 ? '↑' : '↓'}</button>
          <label class="psel"><small>Group</small><select id="pgrp">${opt(f.grp, [['none', 'None'], ['rar', 'Rarity'], ['role', 'Role'], ['el', 'Element'], ['diff', 'Difficulty'], ['own', 'Owned']])}</select></label></div>
        <div class="pfrow chips">${chip('own', 'all', 'All')}${chip('own', 'own', 'Owned')}${chip('own', 'lock', 'Locked')}${chip('own', 'up', '▲ Upgradable', '#4dff9a')}${chip('own', 'fav', '★ Favourites', '#ffd23a')}<i class="fsep"></i>${ROLES.map(r => chip('role', r, ROLE_IC[r] + ' ' + r)).join('')}</div>
        <div class="pfrow chips">${RARITIES.map((r, i) => chip('rar', i, `<b class="rd"></b>${r.n}`, r.c)).join('')}<i class="fsep"></i>${Object.keys(ELEM).map(e => chip('el', e, `<b class="rd"></b>${EL_N[e]}`, ELEM[e].c2)).join('')}</div>
      </div>
      <div class="pcount" id="pcount"></div><div class="grid" id="pgrid"></div></div>`, 'pilots');
    const q = document.getElementById('pq'); q.addEventListener('input', () => { this.pq = q.value; this.pilotGrid(); });
    q.addEventListener('keydown', e => { if (e.key === 'Escape') { q.value = this.pq = ''; this.pilotGrid(); } });
    document.getElementById('psort').addEventListener('change', e => { f.sort = e.target.value; f.dir = ['lvl', 'g', 'hp', 'spd', 'rng', 'rar'].includes(f.sort) ? -1 : 1; SAVE.save(); this.pilots(); });
    document.getElementById('pgrp').addEventListener('change', e => { f.grp = e.target.value; SAVE.save(); this.pilotGrid(); });
    this.pilotGrid();
  },
  pf() { const s = SAVE.d; return s.pf || (s.pf = { own: 'all', role: '', rar: -1, el: '', sort: 'rar', dir: 1, grp: 'none' }); },
  pilotList() {
    const s = SAVE.d, f = this.pf(), q = (this.pq || '').trim().toLowerCase(), fav = s.fav || [];
    const canUp = b => { const p = SAVE.own(b.id) && SAVE.pilot(b.id), c = p && UPG[p.lvl - 1]; return !!(c && s.cores >= c[0] && s.flux >= c[1]); };
    const L = BRAWLERS.filter(b => {
      const own = SAVE.own(b.id);
      if (f.own === 'own' && !own || f.own === 'lock' && own || f.own === 'up' && !canUp(b) || f.own === 'fav' && !fav.includes(b.id)) return false;
      if (f.role && b.role !== f.role || f.rar >= 0 && b.rar !== f.rar || f.el && elemOf(b) !== f.el) return false;
      if (q) { const sg = sigOf(b), hay = [b.name, b.role, RARITIES[b.rar].n, EL_N[elemOf(b)], atkName(b), sg.s || '', b.bio || '', DIFFS[b.diff]].join(' ').toLowerCase(); if (!q.split(/\s+/).every(w => hay.includes(w))) return false; }
      return true; });
    const P = b => SAVE.own(b.id) ? SAVE.pilot(b.id) : null, key = {
      rar: b => b.rar * 100 + b.diff, name: b => b.name, lvl: b => P(b) ? P(b).lvl * 1e5 + P(b).g : -1, g: b => P(b) ? P(b).g : -1, diff: b => b.diff * 10 + b.rar, hp: b => b.hp, spd: b => b.spd, rng: b => b.atk.rng || 0 }[f.sort] || (b => b.rar);
    L.sort((a, b) => { const x = key(a), y = key(b); return x === y ? (a.name < b.name ? -1 : 1) : (x < y ? -1 : 1) * f.dir; });
    return { L, canUp };
  },
  pilotGrid() {
    const g = document.getElementById('pgrid'); if (!g) return; const s = SAVE.d, f = this.pf(), tp = trialPilot(), { L, canUp } = this.pilotList(), fav = s.fav || [];
    const card = (b, i) => { const own = SAVE.own(b.id), p = SAVE.pilot(b.id), tr = tp === b, up = canUp(b), fv = fav.includes(b.id);
      return `<button class="card pop tilt ${own ? '' : 'locked'}${tr ? ' trialc' : ''} ${s.sel === b.id ? 'sel' : ''}" data-a="pilot" data-v="${b.id}" style="--c:${RARITIES[b.rar].c};--i:${Math.min(i, 14)}"><span class="rib">${tr ? 'FREE TODAY' : RARITIES[b.rar].n}</span>
        <canvas data-p="${b.id}" data-s="${own ? p.skin : 0}" data-l="${own || tr ? 0 : 1}" width="150" height="150"></canvas>
        <span class="fav${fv ? ' on' : ''}" data-a="fav" data-v="${b.id}" title="Favourite">★</span>${up ? '<span class="upb" title="Upgrade ready">▲</span>' : ''}<span class="rolei" title="${b.role}">${ROLE_IC[b.role]}</span>
        <div class="cn">${b.name}</div>
        <div class="cm">${own ? `<span class="lv">P${p.lvl}</span><span>◆ ${p.g}</span><span class="skc" title="Skins collected">✦${p.skins.length}</span>` : `<span>${ico('signal')}${RARITIES[b.rar].cost}</span>`}</div>
        <div class="dpip" style="--c:${DIFF_C[b.diff]}">${'●'.repeat(b.diff)}${'○'.repeat(4 - b.diff)}</div>
      </button>`; };
    const gk = { rar: b => b.rar, role: b => b.role, el: b => elemOf(b), diff: b => b.diff, own: b => SAVE.own(b.id) ? 0 : 1 }[f.grp];
    const gname = { rar: k => [RARITIES[k].n, RARITIES[k].c], role: k => [ROLE_IC[k] + ' ' + k, '#30f0ff'], el: k => [EL_N[k], ELEM[k].c2], diff: k => [DIFFS[k], DIFF_C[k]], own: k => [k ? 'Locked' : 'Owned', k ? '#9a8fc0' : '#4dff9a'] }[f.grp];
    if (f.view === 'skins') { // wardrobe: every pilot's skins in one row, collection progress up front
      const row = b => { const own = SAVE.own(b.id), p = SAVE.pilot(b.id), have = own ? p.skins.length : 0, rc = RARITIES[b.rar].c;
        const order = SKINS.map((sk, i) => i).sort((a, c) => SKINS[a].p - SKINS[c].p || a - c);
        return `<div class="srow pan${own ? '' : ' locked'}" style="--c:${rc}"><button class="shead" data-a="pilot" data-v="${b.id}"><canvas data-p="${b.id}" data-s="${own ? p.skin : 0}" data-l="${own ? 0 : 1}" width="84" height="84"></canvas>
          <span class="sinfo"><b>${b.name}</b><small>${RARITIES[b.rar].n} ${b.role}</small><span class="sprog"><i style="width:${Math.round(have / SKINS.length * 100)}%"></i></span><em>${own ? `${have}/${SKINS.length} skins` : 'Locked pilot'}</em></span></button>
          <div class="sstrip">${order.map(i => { const sk = SKINS[i], ho = own && p.skins.includes(i), eq = own && p.skin === i, [tn, tc] = SKIN_T(sk.p);
            return `<button class="sk${ho ? ' own' : ''}${eq ? ' eq' : ''}" data-a="wskin" data-v="${b.id}:${i}" style="--t:${tc}" title="${sk.n} ${b.name} · ${tn}"><i class="skt">${tn}</i><canvas data-p="${b.id}" data-s="${i}" data-nb="1" width="96" height="96"></canvas><b>${sk.n}</b><span>${eq ? 'Equipped' : ho ? 'Equip' : own ? `${ico('prisms')}${sk.p}` : '🔒'}</span></button>`; }).join('')}</div></div>`; };
      const html = L.length ? L.map(row).join('') : `<div class="pempty pan">${SEARCH_IC}<b>No pilots match</b><span class="mut">Try a different search or clear the filters.</span><button class="btn sm" data-a="pfclear">Clear filters</button></div>`;
      g.classList.add('wardrobe'); g.innerHTML = html; lazyPortraits(g.querySelectorAll('canvas[data-p]'));
      const tot = L.reduce((n, b) => n + (SAVE.own(b.id) ? SAVE.pilot(b.id).skins.length : 0), 0);
      document.getElementById('pcount').innerHTML = `<b>${tot}</b> of ${L.length * SKINS.length} skins collected across ${L.length} pilot${L.length === 1 ? '' : 's'}`;
      return;
    }
    g.classList.remove('wardrobe');
    let html = '';
    if (!L.length) html = `<div class="pempty pan">${SEARCH_IC}<b>No pilots match</b><span class="mut">Try a different search or clear the filters.</span><button class="btn sm" data-a="pfclear">Clear filters</button></div>`;
    else if (!gk) html = L.map(card).join('');
    else { const groups = new Map(); L.forEach(b => { const k = gk(b); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(b); });
      const keys = [...groups.keys()]; if (f.grp === 'role') keys.sort((a, b) => ROLES.indexOf(a) - ROLES.indexOf(b)); else if (f.grp !== 'el') keys.sort((a, b) => a - b); let i = 0;
      html = keys.map(k => { const [n, c] = gname(k), list = groups.get(k), ow = list.filter(b => SAVE.own(b.id)).length; return `<h3 class="ghead" style="--c:${c}"><span>${n}</span><small>${ow}/${list.length} owned</small></h3>` + list.map(b => card(b, i++)).join(''); }).join(''); }
    g.innerHTML = html; queuePortraits(g.querySelectorAll('canvas[data-p]'));
    const act = (f.own !== 'all') + !!f.role + (f.rar >= 0) + !!f.el + !!(this.pq || '').trim();
    document.getElementById('pcount').innerHTML = `Showing <b>${L.length}</b> of ${BRAWLERS.length}${act ? ` · <button class="lnk" data-a="pfclear">Clear ${act} filter${act > 1 ? 's' : ''}</button>` : ''}`;
  },
  pilot(id) {
    this.sel = id; const s = SAVE.d, d = BY_ID[id], own = SAVE.own(id), p = SAVE.pilot(id) || { lvl: 1, g: 0, skins: [0], skin: 0, techs: [], traits: [], modsOwn: [], mods: [] };
    const A = d.atk, lv = p.lvl, m = 1 + 0.1 * (lv - 1);
    const dmgTxt = A.k === 'spread' ? `${Math.round(A.dmg * m)} × ${A.n}` : A.k === 'burst' || A.k === 'homing' || A.k === 'flame' ? `${Math.round(A.dmg * m)} × ${A.n}` : `${Math.round(A.dmg * m)}`;
    const stats = [['Health', Math.round(d.hp * m), d.hp / 7200], ['Damage', dmgTxt, Math.min(1, A.dmg * A.n / 2000)], ['Range', A.rng.toFixed(1) + ' tiles', A.rng / 10.5], ['Speed', d.spd >= 1.15 ? 'Very fast' : d.spd > 1 ? 'Fast' : d.spd < 1 ? 'Slow' : 'Normal', d.spd / 1.25]];
    const cost = UPG[lv - 1];
    let tabC = '';
    if (this.tab === 'stats') {
      tabC = `<div class="stats">${stats.map(([n, v, f], i) => `<div class="st pan pop" style="--i:${i}"><span>${n}</span><b>${v}</b><i style="--w:${Math.round(clamp(f, 0.05, 1) * 100)}%"></i></div>`).join('')}</div>
        <div class="abil"><div class="ab pan pop" style="--i:4"><div class="abi atk">${ico('atk')}</div><div><b>${atkName(d)} · Attack</b><p>${atkDesc(d)}${SIG[d.id] ? ` <span class="sigt">✦ ${SIG[d.id].ad}</span>` : ''}</p></div></div>
        <div class="ab pan pop" style="--i:5"><div class="abi sup">${ico('star')}</div><div><b>${supName(d)} · Super</b><p>${SIG[d.id] ? SIG[d.id].sd + ` <span class="sigt">(${SUP_NAME[d.sup.k]})</span>` : SUP[d.sup.k]}</p></div></div></div>
        ${kitPanel(d)}${elemPanel(d)}
        <p class="bio">${esc(d.bio)}</p>`;
    } else if (this.tab === 'gear') {
      const itemRow = (kind, list, lvlReq, costV, owned, eq) => list.map(k => {
        const info = kind === 'tech' ? TECH[k] : kind === 'trait' ? TRAIT[k] : MODS[k]; const have = owned.includes(k); const on = kind === 'mod' ? eq.includes(k) : eq === k;
        const locked = lv < lvlReq;
        return `<button class="item pan pop ${on ? 'on' : ''} ${locked ? 'lock' : ''}" data-a="${kind === 'tech' ? 'buyTech' : kind === 'trait' ? 'buyTrait' : 'buyMod'}" data-v="${k}" ${own ? '' : 'disabled'}>
          <b>${info.n}</b><p>${info.d}</p><span class="ip">${locked ? `Power ${lvlReq}` : have ? (on ? 'Equipped' : 'Equip') : `${ico('flux')}${costV}`}</span></button>`;
      }).join('');
      tabC = `<h3>Tech <span class="mut">active · 3 uses · unlock at Power ${TECH_LVL}</span></h3><div class="items">${itemRow('tech', d.tech, TECH_LVL, TECH_COST, p.techs, p.tech)}</div>
        <h3>Traits <span class="mut">passive · Power ${TRAIT_LVL}</span></h3><div class="items">${itemRow('trait', d.tr, TRAIT_LVL, TRAIT_COST, p.traits, p.trait)}</div>
        <h3>Mods <span class="mut">2 slots · Power ${MOD_LVL}</span></h3><div class="items mods">${itemRow('mod', Object.keys(MODS), MOD_LVL, MOD_COST, p.modsOwn, p.mods)}</div>
        <h3>Overdrive <span class="mut">Power ${OD_LVL}</span></h3><div class="items"><button class="item pan od ${p.od ? 'on' : ''} ${lv < OD_LVL ? 'lock' : ''}" data-a="buyOD" ${own && !p.od ? '' : 'disabled'}><b>Overdrive Core</b><p>Charge it by dealing damage. When unleashed: +22% speed, +15% damage, 15% damage resistance, and your next Super is amplified.</p><span class="ip">${p.od ? 'Installed' : lv < OD_LVL ? `Power ${OD_LVL}` : `${ico('flux')}${OD_COST}`}</span></button></div>`;
    } else {
      const ord = SKINS.map((sk, i) => i).sort((a, c) => SKINS[a].p - SKINS[c].p || a - c), mine = ord.filter(i => own && p.skins.includes(i)), more = ord.filter(i => !(own && p.skins.includes(i))), pick = this.skinPick; this.skinPick = null;
      const sb = i => { const sk = SKINS[i], [tn, tc] = SKIN_T(sk.p), ho = own && p.skins.includes(i); return `<button class="skin pan pop tilt ${p.skin === i && ho ? 'on' : ''}${pick === i ? ' pick' : ''}" data-a="skin" data-v="${i}" style="--t:${tc}" ${own ? '' : 'disabled'}><i class="skt">${tn}</i><canvas data-p="${id}" data-s="${i}" width="120" height="120"></canvas><b>${sk.n}</b><span>${ho ? (p.skin === i ? 'Equipped' : 'Equip') : `${ico('prisms')}${sk.p}`}</span></button>`; };
      tabC = `<div class="skhead"><b>${d.name}'s wardrobe</b><span class="sprog"><i style="width:${Math.round(mine.length / SKINS.length * 100)}%"></i></span><em>${mine.length}/${SKINS.length} collected</em></div>
        <h3>Your skins <span class="mut">${mine.length}</span></h3><div class="skins">${mine.map(sb).join('') || '<p class="mut">Unlock this pilot to start a collection.</p>'}</div>
        ${more.length ? `<h3>Get more <span class="mut">${more.length} · Prisms ${ico('prisms')}${fmt(SAVE.d.prisms)}</span></h3><div class="skins">${more.map(sb).join('')}</div>` : '<p class="mut">Every skin collected. Nice.</p>'}`;
    }
    this.set(`${this.bar()}<div class="page detail">
      <div class="phead"><button class="btn ghost sm" data-a="pilots">← Pilots</button></div>
      <div class="dwrap">
        <div class="dleft pan pop" style="--c:${d.c1};--c2:${d.c2}">
          <canvas class="big" data-p="${id}" data-s="${p.skin}" data-l="${own ? 0 : 1}" width="320" height="320"></canvas>
          <h1 class="dname">${d.name}</h1>
          <div class="pmeta"><span class="rar" style="--c:${RARITIES[d.rar].c}">${RARITIES[d.rar].n}</span><span class="diff" style="--c:${DIFF_C[d.diff]}">${DIFFS[d.diff]}</span><span>${d.role}</span>${typeof EL !== 'undefined' ? `<span class="elp" style="--c:${EL[elemOf(d)].c}">${EL[elemOf(d)].n}</span>` : ''}</div>
          ${own ? `<div class="lvlbox"><div class="lvl">Power <b>${lv}</b>/11<div class="pips">${Array.from({ length: 11 }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div></div>
            ${cost ? `<button class="btn gold upg" data-a="upgrade" data-v="${id}">Upgrade <span>${ico('cores')}${cost[0]} ${ico('flux')}${cost[1]}</span></button>` : '<span class="mut">Max power</span>'}</div>
            ${mastBox(p, d)}
            <div class="row"><span class="mut">◆ ${p.g} · ${rankOf(p.g)[1]}</span>${s.sel === id ? '<span class="chip">Selected</span>' : `<button class="btn green" data-a="select" data-v="${id}">Select pilot</button>`}</div><button class="btn ghost sm" data-a="tryP" data-v="${id}">Test drive</button>`
          : `<button class="btn big" data-a="unlockP" data-v="${id}">Decode · ${ico('signal')}${RARITIES[d.rar].cost}</button><p class="mut small">Earn Signal from Nova Pods, the Starpath and Rank Road.</p>`}
        </div>
        <div class="dright">
          <div class="tabs">${[['stats', 'Overview'], ['gear', 'Tech & Mods'], ['skins', 'Skins']].map(([k, n]) => `<button class="${this.tab === k ? 'on' : ''}" data-a="tab" data-v="${k}">${n}</button>`).join('')}</div>
          <div class="tabc">${tabC}</div>
        </div>
      </div></div>`, 'pilot');
  },
  buyItem(kind, k, lvlReq, cost) {
    const s = SAVE.d, p = SAVE.pilot(this.sel); if (!p) return;
    if (p.lvl < lvlReq) return this.deny(`Reach Power ${lvlReq} first`);
    const own = kind === 'tech' ? p.techs : kind === 'trait' ? p.traits : p.modsOwn;
    if (!own.includes(k)) { if (s.flux < cost) return this.deny('Not enough Flux'); s.flux -= cost; own.push(k); AU.play('upgrade'); }
    if (kind === 'tech') p.tech = k; else if (kind === 'trait') p.trait = k;
    else { if (p.mods.includes(k)) p.mods = p.mods.filter(x => x !== k); else { p.mods.push(k); if (p.mods.length > 2) p.mods.shift(); } }
    SAVE.save(); this.pilot(this.sel);
  },
  // ---------- MODES ----------
  modes() {
    const s = SAVE.d;
    this.set(`${this.bar()}<div class="page"><div class="phead"><button class="btn ghost sm" data-a="home">← Back</button><h1>Choose a mode</h1></div>
      <div class="modes">${Object.entries(MODES).map(([k, m], mi) => `<button class="mode pan pop tilt ${s.mode === k ? 'on' : ''}" data-a="mode" data-v="${k}" style="--c:${m.c};--i:${mi}"><span class="mico big">${modeIco(k)}</span><span class="mprev"><img src="${mapPreview(k, s.mapI[k] || 0)}" alt=""></span><b>${m.n}</b><p>${m.d}</p><small>${k === 'orbit' ? 'Solo · 10 pilots' : k === 'practice' ? 'Training' : k === 'raid' ? `Co-op · Titan Mk.${(s.raidTier || 0) + 1}` : k === 'duel' ? '1 vs 1 · bots only' : k === 'swarm' ? `Co-op · ${SWARM_WAVES} waves` : k === 'ball' ? '3 vs 3 · bots only' : '3 vs 3'} · ${MAP_NAMES[k][(s.mapI[k] || 0) % MAP_NAMES[k].length]}</small></button>`).join('')}
      <button class="mode pan pop tilt forgecard" data-a="f:open" style="--c:#ffb43a;--i:${Object.keys(MODES).length}"><span class="mico big"><svg viewBox="0 0 24 24" class="svg"><path d="M3 21l8-8M13 3l8 8-3 3-8-8zM9 7l8 8"/></svg></span><b>Arena Forge</b><p>Paint your own arena (mirrored for fairness), save it, share the code, and battle bots on it.</p><small>Creative · Friendly</small></button>
      <button class="mode pan pop tilt gauntcard" data-a="gaunt" style="--c:#ff7af0;--i:${Object.keys(MODES).length + 1}"><span class="mico big"><svg viewBox="0 0 24 24" class="svg"><path d="M12 2l2.4 6.6L21 9l-5 4.6L17.5 21 12 17.3 6.5 21 8 13.6 3 9l6.6-.4z"/></svg></span><b>Rift Gauntlet</b><p>A roguelike run of duels. Keep every augment, draft a new one each win, topple Rift Champions. 3 lives.</p><small>Solo run · Best ${s.gBest || 0} rounds</small></button>
      ${(() => { const D = gauntDaily(), a = AUG[D.start], DB = s.gDay && s.gDay.d === D.day ? s.gDay : { b: 0, rw: 0 }; return `<button class="mode pan pop tilt gauntcard daily" data-a="gauntD" style="--c:#7dffef;--i:${Object.keys(MODES).length + 2}"><span class="mico big">${augIco(a, 30)}</span><b>Daily Rift Run</b><p>Today's seeded Gauntlet. Everyone starts with <b style="color:${a.c}">${a.n}</b>. Clear 3 rounds for a Super Pod.</p><small>Today's best ${DB.b} rounds${DB.rw ? ' · reward claimed ✔' : ''}</small></button>`; })()}<button class="mode pan pop tilt gauntcard rush" data-a="gauntR" style="--c:#c9a2ff;--i:${Object.keys(MODES).length + 3}"><span class="mico big">${modeIco('raid')}</span><b>Titan Rush</b><p>Five Titans back to back. Draft augments between fights with two Rift Echoes at your side. Clear all five for a Hyper Pod.</p><small>${s.gRushW ? 'Cleared ' + s.gRushW + '×' : 'Not cleared yet'}</small></button></div>
      <p class="mut center">Want real players? Open <a href="#" data-a="online">Online arenas</a> for live 3v3 with friends (bots fill empty seats).</p></div>`, 'modes');
  },
  // ---------- PLAY ----------
  cfgFor() {
    const s = SAVE.d, d = BY_ID[s.sel], p = SAVE.pilot(s.sel);
    return { def: d, lvl: p.lvl, skin: p.skin, lo: { tech: p.tech, trait: p.trait, mods: p.mods, od: p.od }, name: s.name, glory: p.g, tier: s.raidTier || 0, botDiff: BOT_DIFF[s.botD || 0].v, mut: s.mutOn ? todayMut().id : null, tip: s.games < 4 ? s.games : -1 };
  },
  play() {
    if (SOC.launch()) return;
    const s = SAVE.d; const mi = s.mapI[s.mode] || 0;
    const cfg = Object.assign(this.cfgFor(), { mode: s.mode, mapIdx: mi });
    this.launch(cfg);
  },
  launch(cfg) {
    this.wipe();
    const pv = cfg.seed == null ? mapPreview(cfg.mode, cfg.mapIdx || 0) : '';
    this.set(loadCard(cfg, pv), 'loading'); const stg = (w, t) => { const b = this.el.querySelector('.ldbar i'), s = this.el.querySelector('.ldst'); if (b) b.style.width = w + '%'; if (s) s.textContent = t; };
    requestAnimationFrame(() => stg(34, 'Building the arena…'));
    // build the arena behind the loading card and let the GPU compile its shaders in the background;
    // the card lifts once both the minimum show time has passed and the shaders are ready (capped, so it never hangs)
    const t0 = performance.now(), minShow = pv ? 650 : 380;
    setTimeout(() => {
      this.scr = 'game'; R3.warming = null; startMatch(cfg); try { warmFigs(); } catch (e) { } NET.lobbyPresence(); stg(72, 'Charging weapons…');
      const w = R3.warming || Promise.resolve(); R3.warming = null;
      let done = 0; const reveal = () => { if (done++) return; stg(100, 'Deploy!'); setTimeout(() => { this.el.innerHTML = ''; this.el.className = 'scr-game'; SOC.ui(); }, 160); };
      // the first arena frames (where any remaining shader work lands) are drawn underneath the card; dt is clamped so the countdown barely moves
      const later = () => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(reveal, Math.max(0, minShow - (performance.now() - t0)))));
      w.then(later); setTimeout(reveal, 4000);
    }, 200);
  },
  confirmExit() {
    if (!G.on || G.over) return;
    this.modal(`<h2>Leave the match?</h2><p class="mut">${G.mode === 'practice' ? 'Return to base.' : 'Leaving counts as a defeat.'}</p><div class="row"><button class="btn ghost" data-a="closeModal">Stay</button><button class="btn red" data-a="exitMatch">Leave</button></div>`);
  },
  leaveMatch(forfeit) {
    if (G.mode === 'practice' || !forfeit) { G.on = false; if (G.net) NET.leave(); this.home(); return; }
    G.result = { res: 'lose', place: 10 }; G.over = true; this.results();
  },
  // ---------- RESULTS ----------
  results() {
    if (this.scr === 'results') return;
    if (G.cfg && G.cfg.gaunt) return gauntRes(this);
    const s = SAVE.d, me = G.me, r = G.result || { res: 'lose' }, trial = !!(G.cfg && G.cfg.trial), p = (!trial && SAVE.pilot(me.def.id)) || { g: 0, m: 0, lvl: 1 }, mode = G.mode;
    G.on = false; if (G.net) NET.leave(); else NET.lobbyPresence();
    let dg = 0, flux = 0, xp = 0, pods = 0; this.mx = null;
    if (mode !== 'practice') {
      const g = p.g;
      if (mode === 'orbit') { const pl = r.place || 10; dg = [0, 12, 9, 7, 5, 2, 0, -2, -4, -6, -8][pl]; if (g < 40) dg = Math.max(dg, 0); }
      else if (mode === 'raid') dg = r.res === 'win' ? 8 : 0;
      else dg = r.res === 'win' ? 10 + (g < 300 ? 3 : 0) : r.res === 'lose' ? -(g < 100 ? 0 : g < 400 ? 2 : 4) : 1;
      if (G.cfg && G.cfg.custom) dg = 0; // Arena Forge: friendly
      const won = r.res === 'win' || (mode === 'orbit' && (r.place || 10) <= 4);
      const lost = r.res === 'lose' || (mode === 'orbit' && (r.place || 10) > 4); const cb = lost && (s.lossStreak || 0) >= 2; if (cb && dg < 0) dg = 0; s.lossStreak = lost ? (s.lossStreak || 0) + 1 : 0;
      s.winStreak = won ? (s.winStreak || 0) + 1 : 0; const stB = Math.min(5, Math.max(0, s.winStreak - 1)) * 2; if (won) dg += stB;
      flux = (won ? 80 : r.res === 'draw' ? 50 : 35) + me.kills * 8 + Math.round(me.dmgDone / 1500);
      xp = (won ? 160 : 90) + me.kills * 12;
      if (cb) flux += 40;
      if (mode === 'swarm') { flux += (G.wave || 0) * 12; xp += (G.wave || 0) * 15; }
      if (G.mut) { flux = Math.round(flux * 1.3); xp = Math.round(xp * 1.15); }
      if (!G.net && G.cfg && G.cfg.botDiff) flux = Math.round(flux * (BOT_DIFF.find(d => d.v === G.cfg.botDiff) || { f: 1 }).f);
      if (mode === 'raid') { const tier = s.raidTier || 0, pct = G.boss ? 1 - G.boss.hp / G.boss.maxHp : 0; flux += won ? 120 + tier * 25 : Math.round(pct * 80); if (won) { s.raidTier = tier + 1; s.raidWins = (s.raidWins || 0) + 1; } s.raidBest = Math.max(s.raidBest || 0, Math.round(pct * 100)); }
      pods = 0; if (won) { s.podMeter = (s.podMeter || 0) + 1; if (s.podMeter >= 2) { s.podMeter = 0; pods = 1; } } s.games++; if (won) s.wins++;
      let bonusPod = -1; if (won && s.firstWinDay !== SAVE.today()) { s.firstWinDay = SAVE.today(); bonusPod = 1; s.pods[1] = (s.pods[1] || 0) + 1; }
      if (s.first) { s.first = 0; pods++; }
      s.kos = (s.kos || 0) + me.kills; s.dmgT = (s.dmgT || 0) + me.dmgDone; s.best = Math.max(s.best || 0, me.kills);
      if (trial) dg = 0;
      s.orbsT = (s.orbsT || 0) + (me.orbs || 0);
      if (won) { if (mode === 'duel') s.duelW = (s.duelW || 0) + 1; if (G.mut) s.mutW = (s.mutW || 0) + 1; if (!G.net && G.cfg && G.cfg.botDiff === 4) s.brutalW = (s.brutalW || 0) + 1; }
      p.g = Math.max(0, p.g + dg); s.flux += flux; s.xp += xp; s.pods[0] = (s.pods[0] || 0) + pods;
      this.rx = { mut: G.mut, cb, stB, bonusPod, streak: s.winStreak, meter: s.podMeter || 0 };
      s.mapI[mode] = ((s.mapI[mode] || 0) + 1) % MAP_NAMES[mode].length;
      const ctx = { orbs: me.orbs || 0, mut: G.mut, win: won, ko: me.kills, dmg: me.dmgDone, sup: me.supN || 0, mode, role: me.def.role, top4: mode === 'orbit' && (r.place || 10) <= 4 };
      this.qm = questProgress(ctx);
      s.bestStreak = Math.max(s.bestStreak || 0, s.winStreak || 0); s.supT = (s.supT || 0) + (me.supN || 0);
      const mg = mastGain(ctx), m0 = p.m || 0, ups = addMastery(p, mg); this.mx = { mg, m0, ups, id: me.def.id };
      if (trial) this.mx = null;
      SAVE.save();
    }
    // star player
    const all = G.ents.filter(e => e.type === 'b' && !e.decoy && !e.dummy);
    const mvp = all.slice().sort((a, b) => (b.kills * 2 + b.dmgDone / 1500) - (a.kills * 2 + a.dmgDone / 1500))[0];
    const col = r.res === 'win' ? '#ffd23a' : r.res === 'lose' ? '#ff3d6e' : '#7dffef';
    const title = mode === 'orbit' ? `Rank #${r.place || 10}` : mode === 'practice' ? 'Session over' : mode === 'raid' ? (r.res === 'win' ? 'Titan Down!' : 'Titan Escaped') : r.res === 'win' ? 'Victory' : r.res === 'lose' ? 'Defeat' : 'Draw';
    const topD = Math.max(1, ...all.map(e => e.dmgDone));
    const teams = mode === 'orbit' || mode === 'practice' ? '' : (mode === 'raid' || mode === 'swarm' ? [me.team] : [me.team, 1 - me.team]).map(t => `<div class="tcol pan pop ${t === me.team ? 'mine' : 'foe'}">${all.filter(e => e.team === t).map(e => `<div class="trow ${e === me ? 'me' : ''}"><canvas data-p="${e.def.id}" data-s="${e.skin}" width="44" height="44"></canvas><b>${esc(e.name)}</b>${e === mvp ? '<span class="mvp">★ MVP</span>' : ''}<span>${e.kills} KO</span><em class="dbar" style="--w:${Math.round(100 * e.dmgDone / topD)}%;--d:${0.5 + all.indexOf(e) * 0.08}s"><i></i><small>${fmt(e.dmgDone)}</small></em></div>`).join('')}</div>`).join('');
    // highlights strip: who did the most of what this match
    const by = f => all.slice().sort((a, b) => f(b) - f(a))[0], hD = by(e => e.dmgDone), hK = by(e => e.kills), hS = by(e => e.supN || 0), hO = by(e => e.dodN || 0);
    const hl = mode === 'practice' ? '' : `<div class="hls">${[['💥', 'Most damage', hD, fmt(hD.dmgDone)], ['🎯', 'Most takedowns', hK, hK.kills + ' KO'], ['⚡', 'Most supers', hS, (hS.supN || 0) + ''], ['🌀', 'Most dodges', hO, (hO.dodN || 0) + ' dodged']].filter(x => x[2] && (x[3] !== '0' && x[3] !== '0 KO' && x[3] !== '0 dodged')).map((x, i) => `<span class="hl pop${x[2] === me ? ' me' : ''}" style="--i:${i}">${x[0]} <small>${x[1]}</small><b>${esc(x[2].name)}</b><em>${x[3]}</em></span>`).join('')}</div>`;
    this.set(`<div class="results ${r.res}" style="--c:${col}"><h1 class="rt">${title}</h1>
      <div class="rgrid"><div class="rme"><canvas data-p="${me.def.id}" data-s="${me.skin}" width="220" height="220"></canvas><b>${esc(me.name)}</b><span class="mut">${me.kills} takedowns · ${fmt(me.dmgDone)} damage</span>${r.res === 'win' && typeof kitOf === 'function' ? `<em class="rwl">“${esc(kitOf(me.def).wl)}”</em>` : ''}</div>
      <div class="rteams">${teams}</div></div>
      ${hl}
      ${me.augL && me.augL.length ? `<div class="rbuild pop"><small>YOUR BUILD</small>${me.augL.map((id, i) => { const a = AUG[id]; return `<span class="rbi r${a.r}" style="--c:${a.c};--i:${i}">${augIco(a, 18)}${a.n}</span>`; }).join('')}${Object.keys(me.fus || {}).map(f => { const F = AUG_FUS.find(x => x.id === f); return F ? `<span class="rbi fus" style="--c:${F.c}">⚡ ${F.n}</span>` : ''; }).join('')}${Object.keys(me.setB || {}).map(k => { const S = AUG_SETS[k]; return S ? `<span class="rbi fus" style="--c:${S.c}">${S.ico} ${S.n}</span>` : ''; }).join('')}</div>` : ''}
      ${mode !== 'practice' ? `<div class="rew"><span class="pan ${dg >= 0 ? 'up' : 'down'}" style="--i:0">◆ ${dg >= 0 ? '+' : '−'}<b data-n="${dg}">0</b>&nbsp;Glory</span><span class="pan" style="--i:1">${ico('flux')} +<b data-n="${flux}">0</b></span><span class="pan" style="--i:2">${ico('xp')} +<b data-n="${xp}">0</b> XP</span>${pods ? `<span class="pan podr" style="--i:3">${ico('pod')} +${pods} Nova Pod</span>` : ''}${this.rx && this.rx.bonusPod >= 0 ? `<span class="pan podr" style="--i:4">${ico('pod')} First win of the day!</span>` : ''}</div>
      <div class="rxtra">${this.rx && this.rx.mut ? `<span class="streak pop" style="--c:${(MUTATORS.find(m => m.id === this.rx.mut) || {}).c}">🌀 ${(MUTATORS.find(m => m.id === this.rx.mut) || {}).n} · +30% Flux</span>` : ''}${this.rx && this.rx.cb ? `<span class="streak pop" style="--c:#7dffef">🛡 Comeback shield · no Glory lost · +40 Flux</span>` : ''}${this.rx && this.rx.streak > 1 ? `<span class="streak pop">🔥 ${this.rx.streak} win streak${this.rx.stB ? ` · +${this.rx.stB} bonus Glory` : ''}</span>` : ''}${this.rx ? `<span class="meter pop" title="Win 2 matches to earn a Nova Pod">Pod meter <i class="${this.rx.meter >= 1 ? 'on' : ''}"></i><i></i></span>` : ''}</div>` : ''}
      ${mode !== 'practice' && this.mx ? mastResult(this.mx) : ''}
      ${(mode !== 'practice' && this.qm ? this.qm : []).map(t => `<div class="quest-done pop">Mission complete: ${esc(t)}!</div>`).join('')}
      <div class="row"><button class="btn ghost" data-a="home">Base</button>${G.cfg && G.cfg.net && SOC.members().length > 1 ? (SOC.isLeader() ? `<button class="btn ghost" data-a="online">Party</button><button class="btn play sm2" data-a="play">Play again</button>` : `<button class="btn green sm2" data-a="readyHome">Ready for another</button>`) : G.cfg && G.cfg.net ? `<button class="btn ghost" data-a="online">Arenas</button><button class="btn play sm2" data-a="rejoin">Play again</button>` : `<button class="btn play sm2" data-a="again">Play again</button>`}</div></div>`, 'results');
    AU.music('menu'); AU.ambient(null); this.confT = r.res === 'win' ? 4 : 0; if (r.res === 'win') hap([30, 50, 30, 50, 90]); this.countUp();
    if (this.mx && this.mx.ups.length) { const mx = this.mx; setTimeout(() => { if (this.scr === 'results') { AU.play('upgrade'); this.celebrate(mx.id, MASTERY[mastTier(SAVE.pilot(mx.id).m)][1], 'Mastery tier reached!'); } }, 1900); }
  },
  countUp() {
    this.el.querySelectorAll('b[data-n]').forEach((el, i) => { const n = +el.dataset.n, t0 = performance.now() + 500 + i * 250;
      const st = () => { const f = clamp((performance.now() - t0) / 900, 0, 1); el.textContent = Math.round(Math.abs(n) * (1 - Math.pow(1 - f, 3))); if (f > 0 && f < 1 && Math.random() < 0.3) AU.play('coin', 1 + f); if (f < 1) requestAnimationFrame(st); else el.parentNode.classList.add('done'); }; requestAnimationFrame(st); });
  },
  // ---------- ONLINE ----------
  online(quiet) {
    const st = NET.status, c = NET.arenaCounts(), M = SOC.members(), inP = M.length > 1, lead = !inP || M[0].me, d = SOC.lists(), on = st === 'online';
    const others = SOC.others().filter(p => !SOC.blocked(p.presence.u));
    // live refresh: only when something visible changed, and never while typing
    const sig = JSON.stringify([st, NET.code, c, SOC.stab, SOC.code, SOC.ready, SOC.mSig, others.map(p => { const P = p.presence; return [P.u, P.nm, P.b, P.sk, P.s, P.pt, P.a, P.g]; }), d.friends.length, d.blocked.length, d.recent.length]);
    if (quiet) { if (sig === this.onlSig) return; const ae = document.activeElement; if (ae && ae.tagName === 'INPUT' && this.el.contains(ae)) return; }
    this.onlSig = sig;
    const pg = this.el.querySelector('.page'), sy = quiet && pg ? pg.scrollTop : 0, lst = this.el.querySelector('.plist'), ly = quiet && lst ? lst.scrollTop : 0;
    const B = i => BRAWLERS[clamp(i | 0, 0, BRAWLERS.length - 1)];
    const msub = m => (m.s | 0) ? 'In a match' : m === M[0] ? 'Leader' : m.rd ? '✔ Ready' : 'Not ready';
    // ---- party card ----
    const party = !SOC.code ? `<div class="party pan slideL"><h3>${ico('party')}Party</h3><p class="mut small">Team up with up to 2 friends. You queue together and always play on the same team.</p>
        <div class="row"><button class="btn green" data-a="pCreate" ${on ? '' : 'disabled'}>Create party</button><span class="mut small">or</span><input id="jcode" maxlength="8" placeholder="Party code" aria-label="Party code" autocomplete="off"><button class="btn sm" data-a="pJoin" ${on ? '' : 'disabled'}>Join</button></div></div>`
      : `<div class="party pan on slideL"><div class="phd"><h3>${ico('party')}Party</h3><button class="codechip" data-a="copyCode" title="Copy the party code">${esc(SOC.code)}<small>copy</small></button></div>
        <div class="pmem">${[0, 1, 2].map(i => { const m = M[i]; if (!m) return `<button class="pm empty" data-a="stab" data-v="on"><span>+</span><small>Invite a pilot</small></button>`; return `<div class="pm${m.me ? ' me' : ''}"${m.me ? '' : ` data-a="prof" data-v="${esc(m.u)}"`}><canvas data-p="${B(m.b).id}" data-s="${clamp(m.sk | 0, 0, SKINS.length - 1)}" width="72" height="72"></canvas>${i === 0 ? CROWN : ''}<b>${esc(String(m.nm).slice(0, 16))}</b><span class="${i === 0 || m.rd ? 'ok' : ''}">${m.me && i ? (SOC.ready ? '✔ Ready' : 'Not ready') : msub(m)}</span>${M[0].me && !m.me ? `<button class="kick" data-a="kick" data-v="${esc(m.u)}" aria-label="Remove ${esc(m.nm)}">✕</button>` : ''}</div>`; }).join('')}</div>
        <div class="row prow2"><span class="pmode" style="--c:${MODES[SOC.mode()].c}"><span class="mico">${modeIco(SOC.mode())}</span><span><small>${lead ? 'Mode' : 'Leader picks'}</small><b>${MODES[SOC.mode()].n}</b></span></span>
          ${lead ? (inP ? `<button class="btn play sm2" data-a="play">Play</button>` : `<span class="mut small">Invite pilots from the list. They join you here.</span>`) : `<button class="btn ${SOC.ready ? 'ghost' : 'green'}" data-a="ready">${SOC.ready ? 'Cancel ready' : 'Ready'}</button>`}
          <span class="grow"></span><button class="btn ghost sm" data-a="openChatP">Chat</button><button class="btn red sm" data-a="pLeave">Leave</button></div></div>`;
    // ---- arenas ----
    const arenas = ONLINE_MODES.map((m, i) => `<div class="arena pan pop" style="--i:${i};--c:${MODES[m].c}"><span class="mico big">${modeIco(m)}</span><div><b>${MODES[m].n}</b><p>${MODES[m].d}</p>
      <div class="slots">${[1, 2, 3].map(i => { const n = NET.aname(m, i), k = c[n] || 0; const cap = NET.cap(m); return `<button class="btn sm ${k ? '' : 'ghost'}" data-a="joinArena" data-v="${n}" ${on && k + (inP ? M.length : 1) <= cap && lead ? '' : 'disabled'}>${m === 'raid' ? 'Squad' : 'Arena'} ${i} · ${k}/${cap}</button>`; }).join('')}</div></div></div>`).join('');
    // ---- people ----
    const row = (P, live) => {
      const fr = SOC.isFriend(P.u), inMine = M.some(m => m.u === P.u), canJoin = live && fr && P.pt && P.pt !== SOC.code && SOC.partyOf(P) < PARTY_MAX;
      let btn = '';
      const jm = live && fr && !inMine ? SOC.matchOf(P) : '';
      if (inMine) btn = '<span class="chip gold">Party</span>';
      else if (jm && lead) btn = `<button class="btn gold sm" data-a="joinMatch" data-v="${esc(jm)}">Join match</button>`;
      else if (live && on) btn = canJoin ? `<button class="btn green sm" data-a="pJoinU" data-v="${esc(P.u)}">Join</button>` : `<button class="btn sm" data-a="inviteU" data-v="${esc(P.u)}" ${lead && M.length < PARTY_MAX ? '' : 'disabled'}>Invite</button>`;
      return `<div class="prow${live ? '' : ' off'}" data-a="prof" data-v="${esc(P.u)}" data-n="${esc(String(P.nm).toLowerCase())}"><canvas data-p="${B(P.b).id}" data-s="${clamp(P.sk | 0, 0, SKINS.length - 1)}" width="44" height="44"></canvas><div class="pi"><b>${esc(String(P.nm).slice(0, 16))}${fr ? ' <i class="fstar">★</i>' : ''}</b><span class="${live && !(P.s | 0) ? 'ok' : ''}">${SOC.status(live ? P : null)}</span></div>${P.g != null ? `<span class="glory">◆ ${fmt(P.g | 0)}</span>` : ''}${btn}</div>`;
    };
    const live = u => SOC.byUid(u);
    let rows = '', empty = '';
    if (SOC.stab === 'fr') { const L = d.friends.map(f => { const p = live(f.u); return p ? Object.assign({ on: true }, p.presence) : { u: f.u, nm: f.n, b: f.b, sk: f.sk, g: f.g, on: false }; }).sort((a, b) => (b.on - a.on) || String(a.nm).localeCompare(String(b.nm))); rows = L.map(P => row(P, P.on)).join(''); empty = 'No friends yet. Tap any pilot and choose ★ Add friend.'; }
    else if (SOC.stab === 'rc') { rows = d.recent.filter(r => !SOC.blocked(r.u)).map(r => { const p = live(r.u); return p ? row(p.presence, true) : row({ u: r.u, nm: r.n, b: r.b, sk: r.sk }, false); }).join(''); empty = 'Pilots you meet in online matches show up here.'; }
    else { const L = others.slice().sort((a, b) => (SOC.isFriend(b.presence.u) - SOC.isFriend(a.presence.u)) || ((a.presence.s | 0) - (b.presence.s | 0)) || ((b.presence.g | 0) - (a.presence.g | 0))).slice(0, 80); rows = L.map(p => row(p.presence, true)).join(''); empty = on ? 'Nobody else is here right now. Share the game link or a party code with a friend.' : 'Connect to see who is online.'; }
    const fOn = d.friends.filter(f => live(f.u)).length, nIn = others.filter(p => !(p.presence.s | 0)).length;
    this.set(`${this.bar()}<div class="page"><div class="phead"><button class="btn ghost sm" data-a="home">← Back</button><h1>Online</h1><span class="netpill2">${netPill()}${on ? ` <span class="mut">· ${nIn} in base · ${others.length - nIn} playing</span>` : ''}</span></div>
      ${on ? '' : `<div class="warn">${st === 'connecting' ? 'Connecting to the multiplayer relay… (if this takes long, your network may block it; offline modes still work)' : 'Live play can\'t start in this view. Offline modes still work.'}</div>`}
      <div class="onl"><div class="lcol">${party}<h3 class="ah">Arenas</h3><div class="arenas">${arenas}</div>
        <p class="mut small">Live 3v3 arenas and 3-pilot Titan squads. Real pilots take seats first and bots fill the rest. With a party, the leader's Play button finds an arena with room for everyone.</p></div>
        <div class="people pan slideR"><div class="stabs"><button class="${SOC.stab === 'on' ? 'on' : ''}" data-a="stab" data-v="on">Online <i>${others.length}</i></button><button class="${SOC.stab === 'fr' ? 'on' : ''}" data-a="stab" data-v="fr">Friends <i>${fOn}/${d.friends.length}</i></button><button class="${SOC.stab === 'rc' ? 'on' : ''}" data-a="stab" data-v="rc">Recent</button></div>
          <input id="psearch" placeholder="Search pilots" aria-label="Search pilots" autocomplete="off">
          <div class="plist">${rows || `<p class="mut cempty">${empty}</p>`}</div>
          <details class="more"><summary>Callsign &amp; private arenas</summary>
            <div class="row"><input id="nm" maxlength="16" value="${esc(SAVE.d.name)}" aria-label="Callsign"><button class="btn sm" data-a="saveName">Save</button></div>
            <div class="row"><input id="pcode" maxlength="12" placeholder="Private arena code" value="${esc(NET.code)}" aria-label="Private arena code"><button class="btn sm" data-a="setCode">${NET.code ? 'Change' : 'Use'}</button></div>
            <p class="mut small">${NET.code ? `Private arenas for code <b>${esc(NET.code)}</b>. Clear it to go back to public arenas.` : 'Friends who enter the same code get their own private arenas, on any device.'}</p></details></div>
      </div></div>`, 'online');
    if (quiet) { this.el.querySelectorAll('.pop,.slideL,.slideR').forEach(e => e.classList.remove('pop', 'slideL', 'slideR')); const pg2 = this.el.querySelector('.page'); if (pg2) pg2.scrollTop = sy; const l2 = this.el.querySelector('.plist'); if (l2) l2.scrollTop = ly; }
    const si = document.getElementById('psearch'); if (si) { si.value = this.psq || ''; const f = () => { this.psq = si.value; const q = si.value.trim().toLowerCase(); this.el.querySelectorAll('.prow').forEach(r => r.style.display = !q || r.dataset.n.includes(q) ? '' : 'none'); }; si.addEventListener('input', f); f(); }
    const jc = document.getElementById('jcode'); if (jc) jc.addEventListener('keydown', e => { if (e.key === 'Enter') this.act('pJoin'); });
  },
  async joinOnline(name) {
    const mode = name.split('-')[1];
    this.set(`<div class="loading"><div class="ring"></div><b>${MODES[mode].n}</b><span class="mut">Linking to ${esc(NET.label(name))}…</span></div>`, 'loading');
    const ok = await NET.join(mode, name);
    if (!ok) { this.toast('Could not join the arena', 1); this.online(); return; }
    const cfg = Object.assign(this.cfgFor(), { mode, mapIdx: 0, seed: 101 + ONLINE_MODES.indexOf(mode), net: { name } });
    this.el.innerHTML = ''; this.el.className = 'scr-game'; this.scr = 'game'; SOC.ui(); startMatch(cfg); try { warmFigs(); } catch (e) { } NET.lobbyPresence();
  },
  // ---------- SHOP ----------
  shopItems() {
    const s = SAVE.d, R = mulberry(s.day.split('-').reduce((a, b) => a * 31 + +b, 7));
    const items = [{ k: 'gift', n: 'Daily supply drop', d: 'Free Flux and Cores', cost: 0, cur: 'free', give: { flux: 150, cores: 60 } }];
    items.push({ k: 'pod', n: 'Epic Nova Pod', d: 'Guaranteed Epic or better', cost: 40, cur: 'prisms', give: { pod: 2 } });
    items.push({ k: 'cores', n: 'Core cache', d: '+300 Power Cores', cost: 250, cur: 'flux', give: { cores: 300 } });
    items.push({ k: 'flux', n: 'Flux reserve', d: '+600 Flux', cost: 30, cur: 'prisms', give: { flux: 600 } });
    items.push({ k: 'signal', n: 'Signal booster', d: '+300 Signal', cost: 300, cur: 'flux', give: { signal: 300 } });
    const owned = BRAWLERS.filter(b => SAVE.own(b.id)); const b = owned[(R() * owned.length) | 0]; const sk = 1 + ((R() * (SKINS.length - 1)) | 0);
    items.push({ k: 'skin', n: `${SKINS[sk].n} ${b.name}`, d: 'Featured skin', cost: Math.round(SKINS[sk].p * 0.7), cur: 'prisms', give: { skin: [b.id, sk] }, b: b.id, sk });
    items.push({ k: 'pod', n: 'Mythic Nova Pod', d: 'Guaranteed Mythic or better', cost: 90, cur: 'prisms', give: { pod: 3 } });
    return items;
  },
  shop() {
    const s = SAVE.d, items = this.shopItems();
    this.set(`${this.bar()}<div class="page"><div class="phead"><button class="btn ghost sm" data-a="home">← Back</button><h1>Shop <span class="mut">${(() => { const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) - n, h = Math.floor(m / 3.6e6); return `new deals in ${h}h ${Math.floor(m / 6e4) % 60}m`; })()}</span></h1></div>
      ${''}<div class="shop">${items.map((it, i) => { const bought = s.shopBought.includes(i); const ownSkin = it.k === 'skin' && SAVE.pilot(it.b).skins.includes(it.sk);
        return `<button class="offer pan pop tilt ${bought || ownSkin ? 'sold' : ''} ${it.cur === 'free' ? 'free' : ''}" style="--i:${i}" data-a="buy" data-v="${i}" ${bought || ownSkin ? 'disabled' : ''}>
        <div class="oi">${it.k === 'skin' ? `<canvas data-p="${it.b}" data-s="${it.sk}" width="110" height="110"></canvas>` : `<span class="bigico">${ico(it.k === 'gift' ? 'gift' : it.k === 'pod' ? 'pod' : it.k)}</span>`}</div>
        <b>${esc(it.n)}</b><p>${it.d}</p><span class="price">${bought || ownSkin ? 'Claimed' : it.cur === 'free' ? 'Free' : ico(it.cur) + it.cost}</span></button>`; }).join('')}</div>
</div>`, 'shop');
  },
  buyShop(i) {
    const s = SAVE.d, it = this.shopItems()[i]; if (!it || s.shopBought.includes(i)) return;
    if (it.cur !== 'free') { if (s[it.cur] < it.cost) return this.deny('Not enough ' + (it.cur === 'prisms' ? 'Prisms' : 'Flux')); s[it.cur] -= it.cost; }
    const g = it.give; for (const k of ['flux', 'cores', 'signal', 'prisms']) if (g[k]) s[k] += g[k];
    if (g.pod != null) s.pods[g.pod] = (s.pods[g.pod] || 0) + 1;
    if (g.skin) { const p = SAVE.pilot(g.skin[0]); if (!p.skins.includes(g.skin[1])) p.skins.push(g.skin[1]); }
    s.shopBought.push(i); SAVE.save(); AU.play('coin'); AU.play('reveal', 2); this.toast(`${it.n} acquired`); this.shop();
  },
  // ---------- STARPATH (endless, one Prism track per 30-tier season) ----------
  path(view) {
    const s = SAVE.d, cur = pathTiers(s.xp), curB = Math.floor(Math.min(cur, cur) / PATH_N), B = view != null ? Math.max(0, view | 0) : (this.pathB != null ? this.pathB : curB); this.pathB = B;
    const i0 = B * PATH_N, own = premOwn(B);
    const cell = (r, kind, i, reached) => { const claimed = (kind === 'claimF' ? s.claimF : s.claimP).includes(i); const can = reached && !claimed && (kind === 'claimF' || premOwn(Math.floor(i / PATH_N)));
      return `<button class="pc pan ${kind === 'claimP' ? 'prem' : ''} ${claimed ? 'got' : ''} ${can ? 'can' : ''}" data-a="${can ? kind : 'noop'}" data-v="${i}">${rewIco(r)}<span>${rewTxt(r)}</span>${claimed ? '<i>✓</i>' : ''}</button>`; };
    const prevX = cur > 0 ? pathSum(cur - 1) : 0, nextX = pathSum(cur), f = (s.xp - prevX) / Math.max(1, nextX - prevX), pend = pathClaimable();
    const tiers = []; for (let i = i0; i < i0 + PATH_N; i++) tiers.push(i);
    this.set(`${this.bar()}<div class="page"><div class="phead"><button class="btn ghost sm" data-a="home">← Back</button><h1>Starpath <span class="mut">endless · Season ${B + 1}</span></h1></div>
      <div class="pathhead"><div class="tierbadge">${cur}</div><div class="xpbar"><i style="width:${Math.round(f * 100)}%"></i><span>${s.xp - prevX} / ${nextX - prevX} XP to tier ${cur + 1}</span></div>
      ${pend ? `<button class="btn green claimall" data-a="claimAll">Claim all <i class="badge">${pend}</i></button>` : ''}
      ${own ? `<span class="chip gold">Season ${B + 1} Prism track active</span>` : `<button class="btn gold" data-a="unlockPrem" data-v="${B}">Unlock Season ${B + 1} Prism track · ${ico('prisms')}${PATH_COST(B)}</button>`}</div>
      <div class="pseas"><button class="btn ghost sm" data-a="pathB" data-v="${B - 1}" ${B ? '' : 'disabled'}>◀</button><span><b>Tiers ${i0 + 1}–${i0 + PATH_N}</b> <small class="mut">${B < curB ? 'completed' : B === curB ? 'you are here' : 'up next'}</small></span><button class="btn ghost sm" data-a="pathB" data-v="${B + 1}" ${B <= curB ? '' : 'disabled'}>▶</button></div>
      <div class="pathrow scroll">${tiers.map(i => { const t = pathAt(i); return `<div class="pt ${i < cur ? 'done' : ''} ${i === cur ? 'now' : ''}"><div class="pn">${i + 1}</div>${cell(t.f, 'claimF', i, i < cur)}${cell(t.p, 'claimP', i, i < cur)}</div>`; }).join('')}</div>
      <p class="mut small">Earn XP from every match, more for wins and takedowns. The path never ends: each season of 30 tiers has its own Prism track.</p></div>`, 'path');
    const row = this.el.querySelector('.pathrow'); if (row) row.scrollLeft = B === curB ? Math.max(0, cur - i0 - 2) * 118 : 0;
  },
  claimAllPath() {
    const s = SAVE.d; let acc = 0; const got = [];
    const cur = pathTiers(s.xp); for (let i = 0; i < cur; i++) { const t = pathAt(i); if (!s.claimF.includes(i)) { s.claimF.push(i); got.push(t.f); } if (premOwn(Math.floor(i / PATH_N)) && !s.claimP.includes(i)) { s.claimP.push(i); got.push(t.p); } }
    if (!got.length) return this.toast('Nothing to claim yet', 1);
    const tot = {}; for (const r of got) { if (r.k === 'pod') s.pods[r.r] = (s.pods[r.r] || 0) + 1; else s[r.k] += r.v; const k = r.k === 'pod' ? 'pod' + r.r : r.k; tot[k] = (tot[k] || 0) + (r.k === 'pod' ? 1 : r.v); }
    SAVE.save(); AU.play('coin'); AU.play('reveal', 3); hap([20, 30, 40]); this.path();
    // every reward lands as its own card, staggered, then the totals count up
    const cards = Object.entries(tot).map(([k, v], i) => { const pod = k.startsWith('pod'), r = pod ? +k.slice(3) : -1;
      return `<div class="ca pan" style="--i:${i};--c:${pod ? POD[r].c : { flux: '#ffd23a', cores: '#4dff9a', signal: '#30f0ff', prisms: '#ff5ab4' }[k]}"><span class="bigico">${ico(pod ? 'pod' : k)}</span><b data-n="${v}">${pod ? '×' : '+'}0</b><span>${pod ? POD[r].n + ' Pod' + (v > 1 ? 's' : '') : { flux: 'Flux', cores: 'Power Cores', signal: 'Signal', prisms: 'Prisms' }[k]}</span></div>`; }).join('');
    this.modal(`<div class="cahead"><h2>Starpath rewards</h2><span class="mut">${got.length} reward${got.length > 1 ? 's' : ''} claimed</span></div><div class="carow">${cards}</div><div class="cabtns">${Object.keys(tot).some(k => k.startsWith('pod')) ? '<button class="btn gold" data-a="pods">Open pods</button>' : ''}<button class="btn" data-a="closeModal">Awesome!</button></div>`);
    const m = document.getElementById('modal'); if (m) { m.querySelector('.mbox').classList.add('camodal');
      m.querySelectorAll('.ca b').forEach((b, i) => { const n = +b.dataset.n, pre = b.textContent[0], t0 = performance.now() + 250 + i * 140; const step = () => { const f = clamp((performance.now() - t0) / 700, 0, 1); b.textContent = pre + Math.round(n * (1 - Math.pow(1 - f, 3))); if (f < 1 && document.body.contains(b)) requestAnimationFrame(step); else if (f >= 1) AU.play('coin', 1 + i * 0.1); }; requestAnimationFrame(step); });
      for (let i = 0; i < 40; i++) addP({ k: 'conf', x: Math.random() * VW, y: -20 - Math.random() * 200, vx: rnd(-60, 60), vy: rnd(120, 260), life: rnd(2.5, 4), c: ['#30f0ff', '#ff3df2', '#ffd23a', '#4dff9a', '#ffffff'][i % 5], s: rnd(6, 12), rot: rnd(0, 6), vr: rnd(-8, 8) }); }
  },
  claimPath(kind, i) { const s = SAVE.d, list = kind === 'claimF' ? s.claimF : s.claimP; if (list.includes(i)) return; list.push(i); grant(kind === 'claimF' ? pathAt(i).f : pathAt(i).p); SAVE.save(); this.path(); },
  road() {
    const s = SAVE.d, g = SAVE.glory();
    const can = ROAD.map((r, i) => i).filter(i => g >= ROAD[i].g && !s.road.includes(i)), nx = ROAD.findIndex(r => g < r.g), prev = nx > 0 ? ROAD[nx - 1].g : 0, rk = rankOf(g / 10);
    const head = `<div class="roadhd pan pop"><div class="rdh1"><small>Total Glory</small><b>◆ ${fmt(g)}</b><span class="rkc" style="--c:${rk[2]}">${rk[1]}</span></div>
      <div class="rdh2">${nx >= 0 ? `<small>Next reward at ◆ ${ROAD[nx].g} · ${rewTxt(ROAD[nx].r)}</small><div class="mbar"><i style="width:${Math.round((g - prev) / Math.max(1, ROAD[nx].g - prev) * 100)}%"></i></div><span class="mut">${ROAD[nx].g - g} Glory to go · win matches with any pilot</span>` : '<small>Road complete!</small><div class="mbar"><i style="width:100%"></i></div>'}</div>
      ${can.length ? `<button class="btn gold" data-a="claimRoadAll">Claim all (${can.length})</button>` : ''}</div>`;
    this.set(`${this.bar()}<div class="page"><div class="phead"><button class="btn ghost sm" data-a="home">← Back</button><h1>Rank Road <span class="mut">${s.road.length}/${ROAD.length} claimed</span></h1></div>${head}
      <div class="road">${ROAD.map((r, i) => { const reached = g >= r.g, got = s.road.includes(i); return `<div class="rn ${reached ? 'reach' : ''} ${i === nx ? 'next' : ''}"><div class="rg">◆ ${r.g}</div><button class="pc pan ${got ? 'got' : ''} ${reached && !got ? 'can' : ''}" data-a="${reached && !got ? 'claimRoad' : 'noop'}" data-v="${i}">${rewIco(r.r)}<span>${rewTxt(r.r)}</span>${got ? '<i>✓</i>' : ''}</button></div>`; }).join('')}</div>
      <p class="mut small">Glory is earned per pilot by winning. Total Glory unlocks rewards along the road.</p></div>`, 'road');
  },
  claimRoad(i) { const s = SAVE.d; if (s.road.includes(i)) return; s.road.push(i); grant(ROAD[i].r); SAVE.save(); this.road(); },
  claimRoadAll() { const s = SAVE.d, g = SAVE.glory(); let n = 0; ROAD.forEach((r, i) => { if (g >= r.g && !s.road.includes(i)) { s.road.push(i); grant(r.r); n++; } }); if (!n) return; SAVE.save(); AU.play('coin'); AU.play('reveal', 2); this.toast(`Claimed ${n} Rank Road rewards`); this.road(); },
  settings() {
    const s = SAVE.d;
    this.set(`${this.bar()}<div class="page setpg"><div class="phead"><button class="btn ghost sm" data-a="home">← Back</button><h1>Settings</h1><div class="statsum"><span class="pan">Matches <b>${s.games}</b></span><span class="pan">Wins <b>${s.wins}</b></span><span class="pan">Pilots <b>${BRAWLERS.filter(b => SAVE.own(b.id)).length}/${BRAWLERS.length}</b></span></div></div>
      <div class="setcols">
      <section class="scard pan pop" style="--i:0;--c:#7dffef"><h3>${ico('pilots')} Profile</h3>
        <label class="fl">Callsign<div class="row"><input id="nm" maxlength="16" value="${esc(s.name)}"><button class="btn sm" data-a="saveName">Save</button></div></label></section>
      <section class="scard pan pop" style="--i:1;--c:#ff5ab4"><h3>♪ Audio</h3>
        <label class="rng">Effects <input type="range" id="vs" min="0" max="1" step="0.05" value="${s.vol.sfx}"></label>
        <label class="rng">Music <input type="range" id="vm" min="0" max="1" step="0.05" value="${s.vol.mus}"></label></section>
      <section class="scard pan pop" style="--i:2;--c:#ffd23a"><h3>⚔ Bot matches</h3>
        <div class="fl">Bot difficulty<div class="seg" id="bd">${BOT_DIFF.map((d, i) => `<button class="btn sm ${(s.botD || 0) === i ? 'on' : ''}" data-d="${i}" title="${d.t}">${d.n}</button>`).join('')}</div><small class="mut" id="bdt">${BOT_DIFF[s.botD || 0].t}</small></div>
        <label class="chk"><input type="checkbox" id="gbrief" ${s.briefOff ? '' : 'checked'}> Pre-match briefing (line-ups, Resonance, reactions)</label>
        <label class="chk"><input type="checkbox" id="gaug" ${s.augOff ? '' : 'checked'}> Rift Augments (draft run-changing upgrades mid-match)</label></section>
      <section class="scard pan pop" style="--i:3;--c:#30f0ff"><h3>✦ Graphics</h3>
        <div class="fl">Quality<div class="seg" id="gq">${[['auto', 'Auto'], [0, 'Low'], [1, 'Medium'], [2, 'High']].map(([v, n]) => `<button class="btn sm ${String(gfx().q) === String(v) ? 'on' : ''}" data-q="${v}">${n}</button>`).join('')}</div></div>
        <label class="rng">Screen shake <input type="range" id="gsh" min="0" max="1" step="0.1" value="${gfx().shake}"></label>
        <label class="chk"><input type="checkbox" id="gdmg" ${gfx().dmg ? 'checked' : ''}> Damage numbers</label>
        <label class="chk"><input type="checkbox" id="gfps" ${gfx().fps ? 'checked' : ''}> Frame rate counter</label>
        <label class="chk"><input type="checkbox" id="gwx" ${gfx().wx ? 'checked' : ''}> Weather and ambient particles</label>
        <label class="chk"><input type="checkbox" id="gvib" ${gfx().vib ? 'checked' : ''}> Vibration on phones</label></section>
      <section class="scard pan pop" style="--i:4;--c:#9dfcff"><h3>◎ Camera</h3>
        <small class="mut">A steady arena cam: it stays on you, looks ahead when you aim far out and never turns on its own. Orbit with a sideways two-finger swipe, middle-drag or Z / X; V or a middle double-click resets. Scroll or pinch to zoom.</small>
        <label class="rng">Orbit sensitivity <input type="range" id="gsens" min="0.4" max="2" step="0.1" value="${s.camSens || 1}"><b id="gsensv">${(s.camSens || 1).toFixed(1)}×</b></label>
        <label class="chk"><input type="checkbox" id="ginv" ${s.camInv ? 'checked' : ''}> Invert orbit direction</label>
        <label class="chk"><input type="checkbox" id="gedge" ${s.camEdge === 1 ? 'checked' : ''}> Edge orbit (cursor at the screen edge turns the view)</label>
        <label class="chk"><input type="checkbox" id="gturn" ${s.camTurn === 1 ? 'checked' : ''}> Auto-turn toward off-screen attackers</label></section>
      <section class="scard pan pop" style="--i:5;--c:#c04dff"><h3>${ico('online')} Social</h3>
        <label class="chk"><input type="checkbox" id="chatg" ${s.chatG !== 0 ? 'checked' : ''}> Show global chat from other pilots</label></section>
      <section class="scard pan pop wide" style="--i:6;--c:#4dff9a"><h3>⌨ Controls</h3><p class="mut"><p class="mut">Desktop: WASD or arrows to move, mouse to aim, click to attack, Space to auto-aim, E or right-click to aim and release a Super, Q for Tech, F for Overdrive, G to ping a spot for your team (or click the minimap), Esc to leave. Touch: left stick moves; drag the right stick to aim and release to fire, or tap it to auto-aim; drag the star for Supers; tap the minimap to ping your team.</p></section>
      <section class="scard pan pop wide" style="--i:7;--c:#ffb43a"><h3>☁ Account</h3>${ACCT.user ? `<div class="acctrow pan"><b>${esc(ACCT.user)}</b><span class="mut" id="syncst">${this.syncText()}</span><button class="btn ghost sm" data-a="logout">Log out</button></div>` : `<div class="acctrow pan"><span>Playing as guest. Progress is saved in this browser only.</span><button class="btn green sm" data-a="toAcct">Create account</button></div>`}
        ${this.cloudLine()}
        <button class="btn red sm" data-a="reset">Reset progress</button></section>
      </div></div>`, 'settings');
    const bind = (id, k) => { const el = document.getElementById(id); el.addEventListener('input', () => { s.vol[k] = +el.value; AU.vol = s.vol; AU.setVol(); SAVE.save(); }); };
    bind('vs', 'sfx'); bind('vm', 'mus');
    document.getElementById('bd').addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b) return; s.botD = +b.dataset.d; SAVE.save(); AU.play('click'); this.el.querySelectorAll('#bd .btn').forEach(x => x.classList.toggle('on', x === b)); document.getElementById('bdt').textContent = BOT_DIFF[s.botD].t; });
    document.getElementById('gq').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b) return; const v = b.dataset.q; gfx().q = v === 'auto' ? 'auto' : +v; SAVE.save(); applyGfx(); this.el.querySelectorAll('#gq .btn').forEach(x => x.classList.toggle('on', x === b)); });
    const gb = (id, k) => { const el = document.getElementById(id); el.addEventListener('change', () => { gfx()[k] = el.checked ? 1 : 0; SAVE.save(); applyGfx(); }); };
    gb('gdmg', 'dmg'); gb('gfps', 'fps'); gb('gwx', 'wx'); gb('gvib', 'vib');
    document.getElementById('gedge').addEventListener('change', e => { s.camEdge = e.target.checked ? 1 : 0; SAVE.save(); AU.play('click'); });
    document.getElementById('gturn').addEventListener('change', e => { s.camTurn = e.target.checked ? 1 : 0; SAVE.save(); AU.play('click'); });
    document.getElementById('ginv').addEventListener('change', e => { s.camInv = e.target.checked ? 1 : 0; SAVE.save(); AU.play('click'); });
    document.getElementById('gsens').addEventListener('input', e => { s.camSens = +e.target.value; document.getElementById('gsensv').textContent = s.camSens.toFixed(1) + '×'; SAVE.save(); });
    const gs = document.getElementById('gsh'); gs.addEventListener('input', () => { gfx().shake = +gs.value; SAVE.save(); });
    document.getElementById('gbrief').addEventListener('change', e => { s.briefOff = e.target.checked ? 0 : 1; SAVE.save(); AU.play('click'); });
    document.getElementById('gaug').addEventListener('change', e => { s.augOff = e.target.checked ? 0 : 1; SAVE.save(); AU.play('click'); });
    const cg = document.getElementById('chatg'); cg.addEventListener('change', () => { s.chatG = cg.checked ? 1 : 0; if (!s.chatG) SOC.unread.g = 0; SAVE.save(); SOC.badge(); });
  },
  // ---------- NOVA PODS ----------
  openPods() {
    const s = SAVE.d, idx = s.pods.findIndex(n => n > 0); if (idx < 0) return this.toast('No Nova Pods — win matches to earn them', 1);
    s.pods[idx]--; SAVE.save(); if (this.podQ) clearTimeout(this.podQ.tm); this.podQ = null;
    // pods from wins (index 0) roll their starting rarity; bought or earned ones start at their tier
    const r = idx === 0 ? rollPod() : idx; POD_FX.start(r);
    this.set(`<div class="podscr"><div class="podtxt in"><b id="podr" style="color:${POD[r].c}">${POD[r].n} Pod</b><span class="mut" id="podh">Tap the pod to crack it open · it may evolve!</span></div><div class="podsp"></div><div id="podrew"></div><div class="podbtns" id="podbtns"></div><button class="btn ghost sm podskip" data-a="podSkip">Skip ››</button></div>`, 'pod');
    this.el.querySelector('.podscr').addEventListener('pointerdown', e => { if (e.target.closest('button')) return; POD_FX.tap(e.clientX, e.clientY); });
  },
  podReveal(r) {
    const rew = podRewards(r).reverse(), box = document.getElementById('podrew'); if (!box) return; // best reward flips last
    const h = document.getElementById('podh'); if (h) h.textContent = 'Tap to reveal faster';
    const CUR = { flux: ['#ffd23a', 'Flux'], cores: ['#4dff9a', 'Power Cores'], signal: ['#30f0ff', 'Signal'], prisms: ['#ff5fd2', 'Prisms'] };
    box.innerHTML = rew.map((x, i) => { const d = x.p && BY_ID[x.p], c = x.nw ? RARITIES[d.rar].c : x.p ? '#ff3df2' : CUR[x.k][0];
      const face = x.p ? `${x.nw ? '<em class="rnew">NEW!</em>' : '<em class="rnew sk">SKIN</em>'}<canvas data-p="${x.p}" data-s="${x.s || 0}" data-nb="1" width="180" height="180"></canvas><b>${esc(d.name)}</b><small>${esc(x.nw ? RARITIES[d.rar].n + ' pilot' : SKINS[x.s].n + ' skin')}</small>`
        : `<span class="bigico">${ico(x.k)}</span><b data-v="${x.v}">+0</b><small>${CUR[x.k][1]}</small>`;
      return `<div class="rw2${x.p ? ' big' : ''}" style="--c:${c};--i:${i}" data-i="${i}"><div class="rwtilt"><div class="rwptr"><div class="rwin">${'<i class="rwthk"></i>'.repeat(7)}<div class="rwf rwback"><span>${ico('pod')}</span><i>?</i></div><div class="rwf rwfront">${face}<i class="rwglare"></i></div></div></div></div></div>`; }).join('');
    const P = POD_FX.pos(); box.querySelectorAll('.rw2').forEach(el => { const b = el.getBoundingClientRect(); el.style.setProperty('--dx', (P.cx - b.left - b.width / 2) + 'px'); el.style.setProperty('--dy', (P.cy - b.top - b.height / 2) + 'px'); });
    this.paintPortraits(); AU.play('whoosh');
    // cards lean toward the pointer (or a dragging finger) with a moving glare and parallax
    const tilt = e => { for (const el of box.querySelectorAll('.rw2')) { const b = el.getBoundingClientRect(); if (!b.width) continue; const dx = e ? clamp((e.clientX - b.left - b.width / 2) / (b.width * 1.6), -1, 1) : 0, dy = e ? clamp((e.clientY - b.top - b.height / 2) / (b.height * 1.6), -1, 1) : 0;
      const st = el.style; st.setProperty('--ry', (dx * 24).toFixed(1) + 'deg'); st.setProperty('--rx', (-dy * 20).toFixed(1) + 'deg'); st.setProperty('--px', (-dx * 7).toFixed(1) + 'px'); st.setProperty('--py', (-dy * 7).toFixed(1) + 'px'); st.setProperty('--gx', (50 + dx * 45).toFixed(0) + '%'); st.setProperty('--gy', (40 + dy * 45).toFixed(0) + '%'); } };
    const scr = this.el.querySelector('.podscr'); if (scr) { scr.addEventListener('pointermove', tilt); scr.addEventListener('pointerleave', () => tilt(null)); }
    const q = this.podQ = { rew, i: 0, tm: 0 }; q.tm = setTimeout(() => POD_FX.skipRev ? this.podSkipFlips() : this.podFlip(), 520 + rew.length * 120);
  },
  // flip the next card: an orb flies from the core, the card turns over where it lands
  podFlip() {
    const q = this.podQ; if (!q || this.scr !== 'pod' || q.done) return; clearTimeout(q.tm);
    if (q.i >= q.rew.length) return this.podDone();
    const i = q.i++, x = q.rew[i], el = this.el.querySelector(`.rw2[data-i="${i}"]`); if (!el) return;
    const b = el.getBoundingClientRect(), tx = b.left + b.width / 2, ty = b.top + b.height / 2, col = el.style.getPropertyValue('--c');
    const go = () => { if (this.podQ !== q || q.done) return; this.podCard(i, false); q.tm = setTimeout(() => x.nw ? this.celebrate(x.p, 'NEW PILOT!', `${BY_ID[x.p].name} · ${RARITIES[BY_ID[x.p].rar].n}`, () => { q.cel = 0; this.podFlip(); }) : this.podFlip(), x.nw ? 650 : x.p ? 900 : 560); };
    // suspense before anything big: the card shakes and hums before the orb arrives
    if (x.p) { el.classList.add('tease'); AU.play('charge', 1.6); AU.play('charge', 2.4); hap(25); q.tm = setTimeout(() => POD_FX.orb(tx, ty, col, go), 900); }
    else POD_FX.orb(tx, ty, col, go);
  },
  podCard(i, fast) {
    const q = this.podQ, x = q.rew[i], el = this.el.querySelector(`.rw2[data-i="${i}"]`); if (!el || el.classList.contains('on')) return;
    const b = el.getBoundingClientRect(), col = el.style.getPropertyValue('--c');
    el.classList.remove('tease'); el.classList.add('on'); if (x.nw) q.cel = x.p;
    POD_FX.cardFx(b.left + b.width / 2, b.top + b.height / 2, col, x.nw ? 2 : x.p || x.k === 'prisms' ? 1.4 : 1);
    if (!fast || i === q.rew.length - 1) { AU.play(x.p ? 'reveal' : 'pickup', x.p ? 5 : 1); AU.play(x.p ? 'upgrade' : 'coin'); hap(x.p ? [30, 30, 70] : 14); }
    const v = el.querySelector('b[data-v]'); if (v) countTo(v, +v.dataset.v, fast ? 0.25 : 0.7);
  },
  podSkipFlips() {
    const q = this.podQ; if (!q || q.done) return; clearTimeout(q.tm); POD_FX.orbs.length = 0;
    q.rew.forEach((_, i) => this.podCard(i, true)); q.i = q.rew.length; this.podDone();
  },
  podDone() {
    const q = this.podQ; if (!q || q.done) return; q.done = 1; POD_FX.fin = 0.01;
    const n = podCount(), h = document.getElementById('podh'), btns = document.getElementById('podbtns'), sk = this.el.querySelector('.podskip'); if (sk) sk.remove();
    if (h) h.textContent = (n ? `${n} more pod${n > 1 ? 's' : ''} waiting` : 'All pods opened') + (pityLeft() ? ` · new pilot guaranteed within ${pityLeft()} pod${pityLeft() > 1 ? 's' : ''}` : '');
    if (btns) btns.innerHTML = (n ? `<button class="btn play" data-a="pods">Open next <i class="badge">${n}</i></button>` : '') + `<button class="btn ${n ? '' : 'play'}" data-a="home">Done</button>`;
    if (q.cel) { const id = q.cel; q.cel = 0; setTimeout(() => { if (this.scr === 'pod') this.celebrate(id, 'NEW PILOT!', `${BY_ID[id].name} · ${RARITIES[BY_ID[id].rar].n}`); }, 450); }
  },
  // ---------- menu background frame ----------
  menuFrame(dt, t) {
    // menus sit on the same 3D planetoid world as the matches (biome follows the selected mode)
    const g = CX; g.setTransform(DPR, 0, 0, DPR, 0, 0); const in3 = R3.ok, biome = (SAVE.d && SAVE.d.mode) || 'hunt';
    if (in3) { if (!R3.shown) { R3.show(true); R3.shown = true; } g.clearRect(0, 0, VW, VH); }
    else { if (R3.shown) { R3.show(false); R3.shown = false; } drawSpace(g, VW, VH, t * 20, t * 6, t); drawAmbient(g, dt, t); }
    if (this.scr === 'pod') { POD_FX.d3 = in3; POD_FX.draw(g, dt, t); if (in3) { const P = POD_FX.pos(); R3.menu({ t, d: null, pod: POD_FX.p3, cx: P.cx, cy: P.cy + 128 * P.s, h: 268 * P.s, biome }); } return; }
    if (this.scr !== 'home' && this.scr !== 'title') {
      // behind a sub-screen the world is dimmed and covered, so it only needs every other frame (the canvas keeps the last one)
      if (in3 && (this.bgF = (this.bgF | 0) + 1) % 2) R3.menu({ t, d: null, cx: VW * 0.5, cy: VH * 0.8, h: VH * 0.4, biome, half: 1 });
      g.fillStyle = in3 ? 'rgba(8,3,24,0.38)' : 'rgba(5,1,15,0.2)'; g.fillRect(0, 0, VW, VH);
      if (this.scr === 'results' && this.confT > 0) { this.confT -= dt; for (let i = 0; i < 4; i++) addP({ k: 'conf', x: Math.random() * VW, y: -20, vx: rnd(-60, 60), vy: rnd(80, 200), life: rnd(2.5, 4), c: ['#30f0ff', '#ff3df2', '#ffd23a', '#4dff9a', '#ffffff'][Math.random() * 5 | 0], s: rnd(6, 12), rot: rnd(0, 6), vr: rnd(-8, 8) }); }
      updParts(dt); drawParts(g, 1); return;
    }
    updParts(dt);
    if (this.scr === 'title' && VW > VH * 1.1 && !in3) {
      const k = Math.floor(t / 4), ph = (t % 4) / 4, s2 = Math.min(VW, VH) / 200;
      [[BRAWLERS[(k * 7) % BRAWLERS.length], VW * 0.17, -0.25], [BRAWLERS[(k * 7 + 19) % BRAWLERS.length], VW * 0.83, Math.PI + 0.25]].forEach(([d, x, aim], j) => {
        const pal = palOf(d, k % 5 === j ? 1 : 0), y = VH * 0.82, pop = ph < 0.08 ? ph / 0.08 : ph > 0.94 ? (1 - ph) / 0.06 : 1;
        if (ph < 0.02 && !this['tb' + j + k]) { this['tb' + j + k] = 1; burst(x, y - 60 * s2, pal.c2, 26, 500, 0.7, 4); ring(x, y, pal.c2, 120 * s2, 0.5, 8); }
        g.save(); g.translate(x, y); g.globalCompositeOperation = 'lighter'; drawGlow(g, pal.c2, 0, -50 * s2, 150 * s2, 0.4);
        for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + t * 0.3 * (j ? -1 : 1); g.fillStyle = hexA(pal.c2, 0.07); g.beginPath(); g.moveTo(0, -50 * s2); g.arc(0, -50 * s2, 260 * s2, a, a + 0.18); g.closePath(); g.fill(); }
        g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.ellipse(0, 4, 50 * s2, 14 * s2, 0, 0, TAU); g.fill();
        g.scale(s2 * 1.2 * pop * (j ? -1 : 1), s2 * 1.2 * pop); g.translate(0, -6 + Math.sin(t * 3 + j) * 3); drawFigure(g, d, pal, j ? Math.PI - aim : aim, t + j, 0, { fire: Math.max(0, Math.sin(t * 5 + j * 2)) > 0.97 ? 1 : 0 }); g.restore();
      });
      drawParts(g, 1); return;
    }
    const d = this.scr === 'home' ? BY_ID[SAVE.d.sel] : BRAWLERS[Math.floor(t / 3) % BRAWLERS.length];
    const skin = this.scr === 'home' ? SAVE.pilot(SAVE.d.sel).skin : 0, pal = palOf(d, skin);
    const portrait = VH > VW;
    const cx = this.scr === 'title' ? VW / 2 : portrait ? VW / 2 : VW * 0.5, cy = this.scr === 'title' ? VH * 0.82 : portrait ? VH * 0.56 : VH * 0.7;
    const sc = Math.min(VW, VH) / (this.scr === 'title' ? 260 : 200);
    // party mates stand beside you (and empty invite slots when online)
    const slots = this.scr === 'home' && NET.status === 'online';
    const mates = slots ? SOC.members().filter(m => !m.me).slice(0, 2).map(m => { const md = BRAWLERS[clamp(m.b | 0, 0, BRAWLERS.length - 1)]; return { d: md, pal: palOf(md, clamp(m.sk | 0, 0, SKINS.length - 1)) }; }) : null;
    if (in3) {
      const h = this.scr === 'title' ? VH * 0.3 : portrait ? Math.min(VH * 0.25, VW * (slots ? 0.42 : 0.55)) : VH * (slots ? 0.44 : 0.5), fy = this.scr === 'title' ? VH * 0.86 : portrait ? VH * 0.62 : VH * 0.8;
      this.sc = { cx, cy: fy, s: h / 125 };
      // tap emote: hop + spin, then a blaster volley
      let jump = 0, spin = 0, fire = 0; const E = this.emo;
      if (E && E.d === d) {
        const et = performance.now() / 1000 - E.t0;
        if (et < 0.6) { jump = Math.sin(et / 0.6 * Math.PI) * 0.9; spin = et / 0.6 * TAU; }
        else if (et < 1.4) { fire = 1 - ((et - 0.6) % 0.16) / 0.16; if (!E.f || et - E.f > 0.16) { E.f = et; burst(cx + h * 0.22, fy - h * 0.55, pal.c2, 4, 500, 0.4, 3); AU.play('burst', 1.2); } }
        else if (!E.land) { E.land = 1; ring(cx, fy, pal.c2, h * 0.6, 0.5, 8); burst(cx, fy - h * 0.4, pal.c1, 30, 500, 0.8, 4); AU.play('reveal', 3); }
        if (et > 2) this.emo = null;
        if (et < 0.6 && et + dt >= 0.6) { ring(cx, fy, '#ffffff', h * 0.5, 0.4, 6); AU.play('explode', 0.5, 0.4); }
      }
      // idle personality: every so often the pilot breaks into an emote
      let em = null, emt = 0; if (!E && this.scr === 'home') { const c = t % 9; if (c > 6.4) { em = Math.floor(t / 9) % 6; emt = c - 6.4; } }
      const o = { t, d, pal, cx, cy: fy, h, jump, spin, fire, biome, slots, mates, em, et: emt };
      R3.menu(o); if (slots && o.out) this.placeMates(o.out);
      drawParts(g, 1); return;
    }
    // pedestal
    g.save(); g.translate(cx, cy);
    g.globalCompositeOperation = 'lighter';
    drawGlow(g, pal.c2, 0, -40 * sc, 160 * sc, 0.35);
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + t * 0.25; g.fillStyle = hexA(i % 2 ? pal.c2 : pal.c1, 0.06); g.beginPath(); g.moveTo(0, -60 * sc); g.arc(0, -60 * sc, 330 * sc, a, a + 0.14); g.closePath(); g.fill(); }
    for (let i = 0; i < 3; i++) { g.strokeStyle = hexA(i === 1 ? pal.c1 : pal.c2, 0.6 - i * 0.15); g.lineWidth = 2 + (2 - i); g.beginPath(); g.ellipse(0, 0, (60 + i * 18) * sc, (18 + i * 5) * sc, 0, t * (i % 2 ? -0.6 : 0.4), t * (i % 2 ? -0.6 : 0.4) + Math.PI * 1.6); g.stroke(); }
    const bg = g.createLinearGradient(0, -260 * sc, 0, 0); bg.addColorStop(0, hexA(pal.c2, 0)); bg.addColorStop(1, hexA(pal.c2, 0.18));
    g.fillStyle = bg; g.beginPath(); g.moveTo(-58 * sc, 0); g.lineTo(-40 * sc, -260 * sc); g.lineTo(40 * sc, -260 * sc); g.lineTo(58 * sc, 0); g.closePath(); g.fill();
    for (let i = 0; i < 8; i++) { const yy = -((t * 40 + i * 33) % 260) * sc; g.fillStyle = hexA(pal.c2, 0.5 * (1 + yy / (260 * sc))); g.fillRect(-30 * sc + Math.sin(i * 7) * 20 * sc, yy, 2, 6 * sc); }
    g.globalCompositeOperation = 'source-over';
    const pg = g.createRadialGradient(0, 6 * sc, 4, 0, 6 * sc, 56 * sc); pg.addColorStop(0, mixHex(pal.c2, '#0c0624', 0.55)); pg.addColorStop(1, '#0c0624'); g.fillStyle = pg; g.beginPath(); g.ellipse(0, 6 * sc, 56 * sc, 16 * sc, 0, 0, TAU); g.fill(); g.strokeStyle = pal.c2; g.lineWidth = 2; g.stroke(); g.fillStyle = '#1a0f3a'; g.beginPath(); g.ellipse(0, 6 * sc, 56 * sc, 16 * sc, 0, 0, Math.PI); g.lineTo(-56 * sc, 22 * sc); g.ellipse(0, 22 * sc, 56 * sc, 16 * sc, 0, Math.PI, 0, true); g.closePath(); g.fill(); g.stroke();
    this.sc = { cx, cy, s: sc };
    // tap emote: jump, spin, blast
    let jy = 0, flipX = 1, fire = 0, aim = -0.35 + Math.sin(t * 0.7) * 0.25; const E = this.emo;
    if (E && E.d === d) {
      const et = performance.now() / 1000 - E.t0;
      if (et < 0.6) { jy = -Math.sin(et / 0.6 * Math.PI) * 70; flipX = Math.cos(et / 0.6 * TAU); }
      else if (et < 1.4) { aim = -0.1; fire = 1 - ((et - 0.6) % 0.16) / 0.16; if (!E.f || et - E.f > 0.16) { E.f = et; const ox = cx + 34 * sc * 1.25, oy = cy - 38 * sc * 1.25; for (let i = 0; i < 3; i++) addP({ k: 'spark', x: ox, y: oy, vx: rnd(900, 1300), vy: rnd(-200, 120), life: 0.5, c: pal.c2, s: 5, drag: 0.5 }); flash(ox, oy, pal.c2, 40, 0.1); AU.play('burst', 1.2); } }
      else if (!E.land) { E.land = 1; ring(cx, cy, pal.c2, 140 * sc, 0.5, 8); burst(cx, cy - 40 * sc, pal.c1, 30, 500, 0.8, 4); AU.play('reveal', 3); }
      if (et > 2) this.emo = null;
      if (et < 0.6 && et + dt >= 0.6) { ring(cx, cy, '#ffffff', 120 * sc, 0.4, 6); AU.play('explode', 0.5, 0.4); }
    }
    g.scale(sc * 1.25 * flipX, sc * 1.25); g.translate(0, -6 + jy);
    drawFigure(g, d, pal, aim, t, 0, { fire });
    g.restore();
    if (slots) {
      const ms = sc * 0.8, off = Math.min(VW * 0.26, 140 * sc);
      const out = [-1, 1].map((sx, i) => { const x = cx + sx * off, y = cy - 14 * sc, m = mates[i]; g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(x, y + 4, 40 * ms, 11 * ms, 0, 0, TAU); g.fill();
        if (m) { g.save(); g.translate(x, y); g.scale(ms * (sx < 0 ? 1 : -1), ms); drawFigure(g, m.d, m.pal, -0.3, t + i * 1.3, 0, {}); g.restore(); }
        return { x, y: m ? y - 108 * ms : y - 40 * ms }; });
      this.placeMates(out);
    }
    drawParts(g, 1);
  },
};
const LINES = {
  Striker: ['Lock and load!', 'Pew pew pew!', 'Who is next?'], Tank: ['Bring it on!', 'I am the wall.', 'Hit me harder!'],
  Sniper: ['Got you in my sights.', 'One shot, one star.', 'Too slow!'], Artillery: ['Incoming!', 'Boom goes the moon.', 'Mind the crater.'],
  Support: ['Stay together, team!', 'Patched you up!', 'Nobody falls today.'], Assassin: ['Blink and you miss me.', 'Silent... and fast.', 'Gotcha!'],
  Controller: ['Your move.', 'Everything bends to me.', 'Checkmate, cadet.'],
};
function roadPct() { const g = SAVE.glory(); const nx = ROAD.find(r => r.g > g); let a = 0; for (const r of ROAD) if (r.g <= g) a = r.g; const b = nx ? nx.g : a + 1; return Math.round(clamp((g - a) / (b - a), 0, 1) * 100); }
const AMB = { rocks: [], ships: [], t: 0 };
function drawAmbient(g, dt, t) {
  if (!AMB.rocks.length) for (let i = 0; i < 9; i++) AMB.rocks.push({ x: Math.random() * 1.2, y: Math.random(), r: rnd(10, 46), v: rnd(0.004, 0.02), rot: rnd(0, 6), vr: rnd(-0.4, 0.4), seed: Math.random() * 1000, z: rnd(0.4, 1) });
  for (const r of AMB.rocks) {
    r.x -= r.v * dt * r.z; r.rot += r.vr * dt; if (r.x < -0.1) { r.x = 1.1; r.y = Math.random(); }
    const x = r.x * VW, y = r.y * VH + Math.sin(t * 0.5 + r.seed) * 8, rad = r.r * r.z;
    g.save(); g.translate(x, y); g.rotate(r.rot); g.globalAlpha = 0.55 + r.z * 0.45;
    const R = mulberry(r.seed | 0); g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, rr2 = rad * (0.75 + R() * 0.3); i ? g.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2) : g.moveTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } g.closePath();
    const gr = g.createLinearGradient(-rad, -rad, rad, rad); gr.addColorStop(0, '#5a4a8a'); gr.addColorStop(1, '#140a2a'); g.fillStyle = gr; g.fill();
    g.strokeStyle = '#0b0420'; g.lineWidth = 3; g.stroke(); g.strokeStyle = 'rgba(48,240,255,0.5)'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, rad * 0.85, -2.4, -1.2); g.stroke();
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(rad * 0.25, rad * 0.1, rad * 0.22, 0, TAU); g.fill();
    g.restore();
  }
  g.globalAlpha = 1;
  AMB.t -= dt; if (AMB.t <= 0) { AMB.t = rnd(3, 7); const dir = Math.random() < 0.5 ? 1 : -1; AMB.ships.push({ x: dir > 0 ? -60 : VW + 60, y: rnd(0.1, 0.5) * VH, vx: dir * rnd(260, 520), c: ['#30f0ff', '#ff3df2', '#ffd23a'][Math.random() * 3 | 0], s: rnd(0.6, 1.2) }); }
  for (let i = AMB.ships.length - 1; i >= 0; i--) {
    const sh = AMB.ships[i]; sh.x += sh.vx * dt; if (sh.x < -100 || sh.x > VW + 100) { AMB.ships.splice(i, 1); continue; }
    const dir = Math.sign(sh.vx); g.save(); g.translate(sh.x, sh.y + Math.sin(t * 3 + i) * 4); g.scale(sh.s * dir, sh.s);
    g.globalCompositeOperation = 'lighter'; const tr = g.createLinearGradient(-90, 0, -10, 0); tr.addColorStop(0, hexA(sh.c, 0)); tr.addColorStop(1, hexA(sh.c, 0.8)); g.fillStyle = tr; g.fillRect(-90, -3, 80, 6); drawGlow(g, sh.c, -12, 0, 14, 1); g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#2a1a5a'; g.strokeStyle = '#0b0420'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(22, 0); g.lineTo(-10, -10); g.lineTo(-4, 0); g.lineTo(-10, 10); g.closePath(); g.stroke(); g.fill();
    g.fillStyle = sh.c; g.beginPath(); g.ellipse(6, -1, 6, 3, 0, 0, TAU); g.fill(); g.restore();
  }
}
const STREAK = [{ k: 'flux', v: 120 }, { k: 'cores', v: 80 }, { k: 'pod', r: 0 }, { k: 'signal', v: 200 }, { k: 'flux', v: 300 }, { k: 'cores', v: 200 }, { k: 'pod', r: 2 }];
const DROP_MS = 4 * 3600e3;
function dropPill() { const left = DROP_MS - (Date.now() - (SAVE.d.lastDrop || 0)); if (left <= 0) return `<button class="drop pan ready" data-a="drop">${ico('gift')}<span><b>Free supply drop!</b><small>Tap to claim</small></span></button>`;
  const h = Math.floor(left / 3600e3), m = Math.ceil(left % 3600e3 / 60e3); return `<div class="drop pan">${ico('gift')}<span><b>Supply drop</b><small>Ready in ${h ? h + 'h ' : ''}${m}m</small></span></div>`; }
const PITY_MAX = 10;
function pityLeft() { return BRAWLERS.some(b => !SAVE.own(b.id)) ? PITY_MAX - (SAVE.d.podPity || 0) : 0; }
function podCount() { return SAVE.d.pods.reduce((a, b) => a + (b || 0), 0); }
function rollPod() { let x = Math.random() * 100; for (let i = 0; i < POD.length; i++) { x -= POD[i].w; if (x <= 0) return i; } return 0; }
function podRewards(r) {
  const s = SAVE.d, out = [];
  const locked = BRAWLERS.filter(b => !SAVE.own(b.id) && b.rar <= r + 2);
  const pity = s.podPity || 0, pChance = pity >= PITY_MAX - 1 ? 1 : [0.1, 0.16, 0.28, 0.48, 0.75, 1][r] + pity * 0.05;
  if (locked.length && Math.random() < pChance) {
    s.podPity = 0;
    const pick = locked.sort((a, b) => b.rar - a.rar)[Math.floor(Math.random() * Math.min(3, locked.length))];
    SAVE.unlock(pick.id); out.push({ p: pick.id, nw: 1, t: `New pilot: ${pick.name}` }); AU.play('reveal', 4);
  } else {
    if (locked.length) s.podPity = pity + 1;
    const roll = Math.random();
    if (roll < 0.38) { const v = [90, 180, 340, 650, 1200, 2400][r]; s.cores += v; out.push({ k: 'cores', v, t: `+${v} Power Cores` }); }
    else if (roll < 0.66) { const v = [100, 200, 380, 700, 1300, 2600][r]; s.signal += v; out.push({ k: 'signal', v, t: `+${v} Signal` }); }
    else if (roll < 0.8 && r >= 1) { const v = [0, 10, 20, 40, 80, 150][r]; s.prisms += v; out.push({ k: 'prisms', v, t: `+${v} Prisms` }); }
    else { const owned = BRAWLERS.filter(b => SAVE.own(b.id)); const b = owned[(Math.random() * owned.length) | 0]; const p = SAVE.pilot(b.id); const free = SKINS.map((_, i) => i).slice(1).filter(i => !p.skins.includes(i));
      if (free.length && r >= 2) { const sk = free[(Math.random() * free.length) | 0]; p.skins.push(sk); out.push({ p: b.id, s: sk, t: `${SKINS[sk].n} ${b.name} skin` }); }
      else { const v = [120, 240, 480, 900, 1800, 3500][r]; s.flux += v; out.push({ k: 'flux', v, t: `+${v} Flux` }); } }
  }
  const bonus = [60, 100, 170, 280, 450, 800][r]; s.flux += bonus; out.push({ k: 'flux', v: bonus, t: `+${bonus} Flux` });
  SAVE.save(); return out;
}
// numbers roll up to their value with a coin tick, easing out
function countTo(el, v, d) { const t0 = performance.now(); const f = () => { const k = d ? Math.min(1, (performance.now() - t0) / (d * 1000)) : 1, e = 1 - Math.pow(1 - k, 3); el.textContent = '+' + Math.round(v * e); if (k < 1) { AU.play('coin', 1 + e * 0.6); requestAnimationFrame(f); } }; f(); }
function grant(r) {
  const s = SAVE.d;
  if (r.k === 'pod') { s.pods[r.r] = (s.pods[r.r] || 0) + 1; UI.toast(`${POD[r.r].n} Nova Pod added`); }
  else { s[r.k] += r.v; UI.toast(`+${r.v} ${{ flux: 'Flux', cores: 'Power Cores', signal: 'Signal', prisms: 'Prisms' }[r.k]}`); }
  AU.play('coin'); AU.play('reveal', 2);
}
function premOwn(b) { const s = SAVE.d; return !!((s.premB || []).includes(b)); }
function pathClaimable() { const s = SAVE.d, cur = pathTiers(s.xp), F = new Set(s.claimF), Pp = new Set(s.claimP); let n = 0; for (let i = 0; i < cur; i++) { if (!F.has(i)) n++; if (premOwn(Math.floor(i / PATH_N)) && !Pp.has(i)) n++; } return n; }
function roadClaimable() { const s = SAVE.d, g = SAVE.glory(); return ROAD.filter((r, i) => g >= r.g && !s.road.includes(i)).length; }
function rewTxt(r) { return r.k === 'pod' ? `${POD[r.r].n} Pod` : `${r.v} ${{ flux: 'Flux', cores: 'Cores', signal: 'Signal', prisms: 'Prisms' }[r.k]}`; }
function rewIco(r) { return `<span class="ri" style="--c:${r.k === 'pod' ? POD[r.r].c : ''}">${ico(r.k)}</span>`; }
let navI = 0; function navBtn(a, n, ic, badge) { return `<button class="nav pan slideL" style="--i:${navI++ % 5}" data-a="${a}"><span class="icw">${ico(ic)}</span><span>${n}</span>${badge ? `<i class="badge">${badge}</i>` : ''}</button>`; }
// home showcase text: name with prev/next arrows, rarity/difficulty/role, element + quirk, power and mastery title
function homeLine(d) { const K = typeof kitOf === 'function' && kitOf(d), L = LINES[d.role].slice(0, 3); if (K) L.push(K.home, K.home, K.wl, K.kl); return L[Math.random() * L.length | 0]; }
function showInfo() {
  const s = SAVE.d, d = BY_ID[s.sel], p = SAVE.pilot(s.sel), K = typeof kitOf === 'function' ? kitOf(d) : null, E = typeof EL !== 'undefined' && EL[elemOf(d)];
  const mt = typeof mastTier === 'function' ? mastTitle(d, mastTier(p.m || 0)) : '';
  return `<div class="pnrow"><button class="pnav" data-a="pnext" data-v="-1" aria-label="Previous pilot">‹</button><div class="pname" style="--c:${d.c1}">${esc(d.name)}</div><button class="pnav" data-a="pnext" data-v="1" aria-label="Next pilot">›</button></div>
        <div class="pmeta"><span class="rar" style="--c:${RARITIES[d.rar].c}">${RARITIES[d.rar].n}</span><span class="diff" style="--c:${DIFF_C[d.diff]}">${DIFFS[d.diff]}</span><span>${d.role}</span></div>
        ${E && K ? `<div class="hkit" style="--c:${E.c};--c2:${E.c2}"><span class="hel"><i></i>${E.n}</span><span class="hq" title="${esc(K.qd)}"><b>${esc(K.qn)}</b><small>${esc(K.qd)}</small></span></div>` : ''}
        <div class="pwr">Power ${p.lvl} · ◆ ${p.g} <span class="mut">${rankOf(p.g)[1]}</span>${mt ? ` · <em class="mtit">${esc(mt)}</em>` : ''}</div>
        <button class="btn ghost sm" data-a="pilot" data-v="${d.id}">Loadout &amp; upgrades</button>`;
}
function netRow() {
  const on = NET.status === 'online', n = SOC.code ? SOC.members().length : 0;
  return `<button class="netpill" data-a="online">${netPill()}</button>${on ? (SOC.code ? `<button class="ppill on" data-a="online">${ico('party')}<b>Party</b><span>${Math.min(n, PARTY_MAX)}/${PARTY_MAX}</span></button>` : `<button class="ppill" data-a="pCreate">${ico('party')}<b>Create party</b></button>`) : ''}`;
}
// party mates beside your pilot (positions are set every frame by the menu renderer)
function matesHtml() {
  if (NET.status !== 'online') return '';
  const M = SOC.members(), o = M.filter(m => !m.me);
  return [0, 1].map(i => { const m = o[i]; return `<div class="mate" id="mate${i}">${m ? `<button class="mtag${m.rd ? ' rd' : ''}${(m.s | 0) ? ' busy' : ''}" data-a="prof" data-v="${esc(m.u)}">${M[0] === m ? CROWN : ''}<b>${esc(String(m.nm).slice(0, 16))}</b><span>${(m.s | 0) ? 'In a match' : M[0] === m ? 'Leader' : m.rd ? '✔ Ready' : 'Not ready'}</span></button>` : `<button class="minv" data-a="online" aria-label="Invite a pilot"><span>+</span><small>Invite</small></button>`}</div>`; }).join('');
}
function playBox() {
  const s = SAVE.d, M = SOC.members(), inP = M.length > 1, lead = !inP || M[0].me, mode = inP ? SOC.mode() : s.mode, md = MODES[mode];
  let btn;
  if (!inP) btn = `<button class="btn play" data-a="play">PLAY</button>`;
  else if (lead) { const n = M.filter(m => !m.me && m.rd).length; btn = `<button class="btn play" data-a="play">PLAY<small>${n}/${M.length - 1} ready</small></button>`; }
  else btn = `<button class="btn play green${SOC.ready ? ' rdy' : ''}" data-a="play">${SOC.ready ? 'READY ✔' : 'READY'}<small>${SOC.ready ? 'Tap to cancel' : 'Leader starts'}</small></button>`;
  const mt = todayMut(), mOn = !!s.mutOn && mode !== 'practice' && mode !== 'raid';
  const mchip = inP ? '' : `<button class="mutchip${mOn ? ' on' : ''}" data-a="mut" style="--c:${mt.c}" title="${mt.d}"><i></i><span><small>Daily Mutator · ${mOn ? 'ON +30% Flux' : s.mutOn ? 'not in this mode' : 'tap to enable'}</small><b>${mt.n}</b></span></button>`;
  const gd = typeof gauntDaily === 'function' ? gauntDaily() : null, gDB = gd && s.gDay && s.gDay.d === gd.day ? s.gDay : { b: 0, rw: 0 };
  const rchip = inP ? '' : `<button class="riftchip${gDB.rw ? '' : ' hot'}" data-a="gaunt"><i></i><span><small>${gDB.rw ? 'Best run · ' + (s.gBest || 0) + ' rounds' : 'Daily Rift Run · ' + Math.min(3, gDB.b) + '/3'}</small><b>Rift Gauntlet</b></span></button>`;
  return rchip + mchip + `<button class="modebtn pan" data-a="modes" style="--c:${md.c}"><span class="mico">${modeIco(mode)}</span><span><small>${inP && !lead ? 'Leader picks' : 'Mode'}</small><b>${md.n}</b><em class="mmap">${MAP_NAMES[mode] ? MAP_NAMES[mode][(s.mapI[mode] || 0) % MAP_NAMES[mode].length] : ''}</em></span></button>${btn}${s.firstWinDay !== SAVE.today() && !inP ? '<span class="fwin" title="Your first win today drops a bonus Rare Pod">★ First win: bonus pod</span>' : ''}`;
}
function netPill() { const st = NET.status; const n = NET.lobbyPeers.length; return st === 'online' ? `<i class="dot on"></i>${n} online` : st === 'connecting' ? '<i class="dot"></i>Bots ready · linking online' : '<i class="dot off"></i>Offline play'; }
function atkDesc(d) {
  const A = d.atk; const m = {
    spread: `Fires ${A.n} photon pellets in a fan. Devastating up close.`, bolt: 'A single heavy bolt with long reach.', burst: `Rattles off ${A.n} quick shots in a line.`,
    lob: `Lobs ${A.n > 1 ? A.n + ' charges' : 'a charge'} over walls that ${A.n > 1 ? 'explode' : 'explodes'} on landing.`, beam: 'An instant beam that pierces every enemy in line.', boom: 'Throws a glaive that pierces foes and returns.',
    pierce: 'A lance that passes through every enemy it touches.', cone: 'A powerful close-range sweep.', flame: 'A short torrent of plasma that pierces.', chain: `Lightning that arcs to ${A.jumps} more enemies.`,
    homing: `Releases ${A.n} seekers that curve toward targets.`, ricochet: `Bolts that bounce off walls up to ${A.bounce || 2} times.`, split: 'A shard that bursts into 3 fragments on impact.', wave: 'A wide, slow shockwave that passes through enemies.', mine: 'Places a hidden mine that detonates on contact.'
  }; return m[A.k];
}
// tiny diorama of the arena a mode will load: painted top-down, tilted in CSS
const MPV = new Map();
function mapPreview(k, mi) {
  const key = k + mi; if (MPV.has(key)) return MPV.get(key);
  let url = '';
  try {
    const m = genMap(k, mi + 1 + Object.keys(MODES).indexOf(k) * 10), th = THEMES[k] || THEMES.hunt, px = 7, c = mkCanvas(m.W * px + 4, m.H * px + 8), g = c.getContext('2d');
    for (let pass = 0; pass < 2; pass++) for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
      const v = m.t[y * m.W + x], X = x * px + 2, Y = y * px + 2; if (v === 3) continue;
      if (pass === 0) { g.fillStyle = th.dirt[1]; g.fillRect(X, Y + 4, px, px); g.fillStyle = ((x >> 1) + (y >> 1)) & 1 ? th.a : th.b; g.fillRect(X, Y, px, px); continue; }
      if (v === 1 || v === 5) { g.fillStyle = th.side; g.fillRect(X, Y + 1, px, px); g.fillStyle = th.top; g.fillRect(X, Y - 2, px, px); }
      else if (v === 2) { g.fillStyle = th.bush[1]; g.beginPath(); g.arc(X + px / 2, Y + px / 2 + 1, px * 0.62, 0, TAU); g.fill(); g.fillStyle = th.bush[0]; g.beginPath(); g.arc(X + px / 2, Y + px / 2 - 0.5, px * 0.55, 0, TAU); g.fill(); }
      else if (v === 4) { g.fillStyle = th.crys; g.beginPath(); g.moveTo(X + px / 2, Y - 3); g.lineTo(X + px, Y + px / 2); g.lineTo(X + px / 2, Y + px); g.lineTo(X, Y + px / 2); g.fill(); }
    }
    g.globalCompositeOperation = 'lighter'; g.fillStyle = hexA(th.neon, 0.9); g.beginPath(); g.arc(m.W * px / 2 + 2, m.H * px / 2 + 2, px * 1.2, 0, TAU); g.fill();
    url = c.toDataURL();
  } catch (e) { url = ''; }
  MPV.set(key, url); return url;
}
function modeIco(k) {
  const c = { core: '<path d="M12 2l6 10-6 10-6-10z"/>', star: '<path d="M12 2l3 7 7 .6-5.4 4.6 1.7 7-6.3-3.9-6.3 3.9 1.7-7L2 9.6 9 9z"/>', beacon: '<path d="M12 3v4M5 8l3 2M19 8l-3 2"/><circle cx="12" cy="14" r="4"/><path d="M8 21h8"/>', titan: '<path d="M5 10a7 7 0 0114 0v6H5z"/><path d="M9 12h6M8 16v4M16 16v4M12 3V1"/>', ring: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>', meteor: '<circle cx="15" cy="15" r="5"/><path d="M11 11L3 3M14 9L8 2M9 14L2 8"/>', ball: '<circle cx="12" cy="12" r="8"/><path d="M12 4l3 5-3 4-3-4zM4.5 10l4.5 3M19.5 10l-4.5 3M8 19l1-6M16 19l-1-6"/>', duel: '<path d="M4 4l11 11M15 11l-4 4M13 17l4 4M20 4L9 15M9 11l4 4M11 17l-4 4"/>', swarm: '<circle cx="7" cy="8" r="2.5"/><circle cx="17" cy="8" r="2.5"/><circle cx="12" cy="15" r="3"/><path d="M4 20l4-3M20 20l-4-3"/>', target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>' }[MODES[k].ico];
  return `<svg viewBox="0 0 24 24" class="svg">${c}</svg>`;
}
function ico(k) {
  // neon line icons: thin round-capped strokes in each item's colour; at boot they are baked into PNGs with a
  // white-hot core and a soft glow (icoPrep). Until then the plain coloured strokes show.
  const kk = ICO_G[k] ? k : 'flux';
  if (ICO_IMG[kk]) return `<img class="ico" src="${ICO_IMG[kk]}" alt="" draggable="false">`;
  return `<svg viewBox="0 0 24 24" class="ico" data-k="${kk}">${icoSvg(kk, ICO_GLOW[kk], 1.9)}</svg>`;
}
const ICO_G = {
  flux: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6.2" opacity=".45"/><path d="M12 7.8v8.4M10 9.8h3a1.8 1.8 0 010 3.6h-3"/>',
  cores: '<path d="M12 2.6l8 4.6v9.6l-8 4.6-8-4.6V7.2z"/><path d="M4 7.2l8 4.6 8-4.6M12 11.8v9.6"/>',
  signal: '<path d="M2.8 9a13 13 0 0118.4 0M5.8 12.2a8.6 8.6 0 0112.4 0M8.8 15.4a4.2 4.2 0 016.4 0"/><circle cx="12" cy="19" r="1.2"/>',
  prisms: '<path d="M7 3.4h10l4 5.4-9 12.2L3 8.8z"/><path d="M3 8.8h18M9.4 3.4L8 8.8l4 12.2 4-12.2-1.4-5.4"/>',
  pod: '<path d="M12 3c4.6 0 7.6 3.8 7.6 8.6S16.6 21 12 21s-7.6-4.6-7.6-9.4S7.4 3 12 3z"/><path d="M4.6 11.6h14.8"/><circle cx="12" cy="11.6" r="2.2"/><path d="M9 6.4l1.4-1"/>',
  pilots: '<circle cx="12" cy="9" r="5.4"/><path d="M8.6 9.2h6.8M4 21c.8-4 3.8-6.2 8-6.2s7.2 2.2 8 6.2M12 3.6V1.8"/>',
  shop: '<path d="M4.6 8.4h14.8l-1.4 12.4H6z"/><path d="M8.6 10.6V7a3.4 3.4 0 016.8 0v3.6"/><path d="M12 13.2l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3z"/>',
  path: '<path d="M3.2 20.6c3.6-1.4 3-6 7.2-6.6s3.6-5.6 7-7" stroke-dasharray="2.2 2.4"/><path d="M18 2l1.3 2.7 3 .4-2.2 2 .6 3-2.7-1.5-2.7 1.5.6-3-2.2-2 3-.4z"/><circle cx="3.4" cy="20.6" r="1.2"/>',
  road: '<path d="M4.4 22c1.6-5 9.6-4 10.2-8.8S8 8.6 10.6 4"/><path d="M10.6 4V1.4l5 1.4-5 1.6" /><circle cx="4.4" cy="22" r=".4"/>',
  online: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3.4 9h17.2M3.4 15h17.2"/>',
  atk: '<path d="M4 20L18.4 5.6"/><path d="M11.6 4.6h7.8v7.8"/><path d="M4 15.4v4.6h4.6M7.4 12.4v4.2h4.2" opacity=".65"/>',
  star: '<path d="M12 2.4l2.9 6 6.6.8-4.8 4.6 1.2 6.6L12 17.2l-5.9 3.2 1.2-6.6-4.8-4.6 6.6-.8z"/>',
  xp: '<path d="M12 2.4l2.9 6 6.6.8-4.8 4.6 1.2 6.6L12 17.2l-5.9 3.2 1.2-6.6-4.8-4.6 6.6-.8z"/><path d="M12 8.6v5.4M9.3 11.3h5.4"/>',
  trophy: '<path d="M7 3h10v5.6a5 5 0 01-10 0z"/><path d="M7 5H3.6c0 3 1.4 4.8 3.8 5M17 5h3.4c0 3-1.4 4.8-3.8 5M12 13.6v3.6M8 21h8M9.4 17.2h5.2V21H9.4z"/>',
  board: '<path d="M9 21V5.6h6V21M3 21v-9.6h6M15 21v-7h6V21M2 21h20"/><path d="M12 8.2v3.2" opacity=".7"/>',
  party: '<circle cx="8" cy="8.4" r="3.2"/><circle cx="16.4" cy="8.4" r="3.2"/><path d="M2.6 19.6c.6-3.6 2.6-5.6 5.4-5.6 1.6 0 2.9.6 3.8 1.8M12.6 15.8c.9-1.2 2.2-1.8 3.8-1.8 2.8 0 4.8 2 5.4 5.6"/>',
  gift: '<path d="M4.6 11h14.8v10H4.6zM3.4 7.4h17.2V11H3.4zM12 7.4V21"/><path d="M12 7.4C10.6 3.8 6.6 3.6 7.2 6c.4 1.4 3 1.4 4.8 1.4zm0 0c1.4-3.6 5.4-3.8 4.8-1.4-.4 1.4-3 1.4-4.8 1.4z"/>',
};
function icoSvg(k, col, w) { return `<g fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${ICO_G[k]}</g>`; }
const ICO_IMG = {};
const ICO_GLOW = { flux: '#ffc23a', cores: '#3dffa0', signal: '#3ad7ff', prisms: '#ff5ad0', pod: '#b86aff', pilots: '#30f0ff', shop: '#ff5ad0', path: '#c76aff', road: '#ffd23a', online: '#4da6ff', atk: '#ff8a3a', star: '#ffd23a', xp: '#7dffef', trophy: '#ffd23a', board: '#ffd23a', party: '#30f0ff', gift: '#ff5ad0' };
// bake: a wide soft glow, a tight bright glow, the coloured stroke, then a thin white-hot core down the middle
function icoPrep(done) {
  const keys = Object.keys(ICO_G); let left = keys.length;
  const load = (svg, cb) => { const im = new Image(); im.onload = () => cb(im); im.onerror = () => cb(null); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="168" height="168">${svg}</svg>`); };
  for (const k of keys) { const col = ICO_GLOW[k], S = 192, o = 12;
    load(icoSvg(k, col, 1.9), body => load(icoSvg(k, mixHex(col, '#ffffff', 0.78), 0.7), core => { try {
      if (body) { const c = mkCanvas(S, S), g = c.getContext('2d');
        g.save(); g.shadowColor = hexA(col, 0.9); g.shadowBlur = 22; g.globalAlpha = 0.75; g.drawImage(body, o, o); g.restore();
        g.save(); g.shadowColor = col; g.shadowBlur = 7; g.drawImage(body, o, o); g.restore();
        g.drawImage(body, o, o); if (core) { g.globalAlpha = 0.95; g.drawImage(core, o, o); g.globalAlpha = 1; }
        ICO_IMG[k] = c.toDataURL('image/png'); }
    } catch (e) { } if (--left === 0 && done) done(); })); }
}

// ===================== POD OPENING FX =====================
// drop (warps in through a portal, slams down) → idle (hovers; every tap cracks it, may evolve a rarity) →
// charge (rises, drinks in light, beams leak through the cracks) → burst (the shell shatters) →
// reveal (reward orbs fly out to face-down cards that flip one by one, best last)
const POD_FX = {
  r: 0, state: 'drop', t: 0, maxTaps: 4, orbs: [],
  start(r) { Object.assign(this, { r, charge: 0, taps: 0, state: 'drop', t: 0, pt: 0, shake: 0, cracks: [], evo: null, wf: 0, skipRev: 0, sq: 0, tilt: 0, punch: 0, rip: [], shards: [], suck: [], orbs: [], bolts: [], beat: 0, fin: 0, pop: 0, owed: 1 }); PARTS.length = 0; AU.play('warp', 0.7, 0.9); },
  pos() { return { cx: VW / 2, cy: VH * 0.46, s: Math.min(VW * 1.25, VH * 1.1) / 560 }; },
  colNow() { const e = this.evo; return e && e.t < 0.55 ? mixHex(e.from, POD[this.r].c, e.t / 0.55) : POD[this.r].c; },
  tap(x, y) {
    if (this.state === 'reveal') return UI.podSkipFlips();
    if (this.state !== 'idle') return;
    const { cx, cy, s } = this.pos(), col = POD[this.r].c;
    this.taps++; this.charge = 1; this.shake = 10 + this.taps * 4; this.sq = 1; this.punch = 1; this.tilt = clamp(((x == null ? cx : x) - cx) / (120 * s), -1, 1) * 0.24;
    AU.play('charge', 1 + this.taps * 0.3); AU.play('crate'); hap(16 + this.taps * 8);
    if (x != null) this.rip.push({ x, y, t: 0 });
    burst(cx, cy, col, 16 + this.taps * 5, 560, 0.6, 3); burst(cx, cy, '#ffffff', 6 + this.taps * 2, 700, 0.35, 2); ring(cx, cy, col, (150 + this.taps * 22) * s, 0.4, 6);
    // a fresh crack runs in from the rim, with a side branch
    const a0 = Math.random() * TAU; let px = Math.cos(a0) * 78, py = Math.sin(a0) * 100; const pts = [[px, py]], ain = Math.atan2(-py, -px);
    for (let i = 0; i < 6; i++) { const a = ain + rnd(-0.7, 0.7); px += Math.cos(a) * 17; py += Math.sin(a) * 20; pts.push([px, py]); }
    const bi = 2 + (Math.random() * 2 | 0), br = [pts[bi].slice()]; let bx = pts[bi][0], by = pts[bi][1]; for (let i = 0; i < 3; i++) { const a = ain + (Math.random() < 0.5 ? 1 : -1) * rnd(0.8, 1.4); bx += Math.cos(a) * 14; by += Math.sin(a) * 16; br.push([bx, by]); }
    this.cracks.push({ pts, br, a: a0 });
    for (let i = 0; i < 8; i++) { const a = a0 + rnd(-0.5, 0.5), v = rnd(200, 420); addP({ k: 'spark', x: cx + Math.cos(a0) * 78 * s, y: cy + Math.sin(a0) * 100 * s, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.4, c: '#ffffff', s: 2.5, drag: 3 }); }
    if (this.r < 5 && Math.random() < [0.42, 0.32, 0.24, 0.16, 0.1][this.r]) this.evolve();
    if (this.taps >= this.maxTaps) { this.state = 'charge'; this.t = 0; AU.play('od'); }
  },
  evolve() {
    const { cx, cy, s } = this.pos(), from = POD[this.r].c; this.r++; const col = POD[this.r].c;
    this.evo = { t: 0, from, n: 'UPGRADE!' }; this.shake = 28; this.pop = 1; this.punch = 1.6;
    AU.play('upgrade'); AU.play('reveal', this.r); AU.play('thunder', 0); hap([40, 30, 90]);
    ring(cx, cy, '#ffffff', 300 * s, 0.6, 12); ring(cx, cy, col, 440 * s, 0.8, 8); flash(cx, cy, col, 380 * s, 0.5);
    for (let i = 0; i < 8; i++) this.bolt(cx, cy, i / 8 * TAU + rnd(-0.3, 0.3), rnd(220, 340) * s, col);
    for (let i = 0; i < 16; i++) { const a = Math.random() * TAU, v = rnd(260, 620); addP({ k: 'hstar', x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.5, 0.9), c: i % 2 ? col : '#ffffff', s: rnd(8, 15), drag: 4, rot: rnd(0, 6) }); }
    const el = document.getElementById('podr'); if (el) { el.textContent = POD[this.r].n + ' Pod'; el.style.color = col; el.classList.remove('slam'); void el.offsetWidth; el.classList.add('slam'); }
  },
  bolt(x, y, a, len, col) { const pts = [[x, y]], n = 8; for (let i = 1; i <= n; i++) { const d = len * i / n, j = i < n ? rnd(-1, 1) * len * 0.09 : 0; pts.push([x + Math.cos(a) * d - Math.sin(a) * j, y + Math.sin(a) * d + Math.cos(a) * j]); } this.bolts.push({ pts, t: 0, life: rnd(0.2, 0.32), col }); },
  skip() { this.skipRev = 1; if (this.state === 'drop' || this.state === 'idle') { this.state = 'charge'; this.t = 0.75; AU.play('od'); } else if (this.state === 'charge') this.t = 9; },
  boom() {
    const { cx, cy, s } = this.pos(), col = POD[this.r].c; this.state = 'burst'; this.t = 0; this.wf = 1; this.punch = 2.4; this.shake = 32; this.suck.length = 0;
    AU.play('crack'); AU.play('explode', 1.2, 0.85); AU.play('reveal', this.r + 1); hap([60, 40, 140]);
    burst(cx, cy, col, 54, 1050, 0.9, 5); burst(cx, cy, '#ffffff', 30, 1250, 0.6, 3);
    flash(cx, cy, '#ffffff', 600 * s, 0.6); for (let i = 0; i < 4; i++) ring(cx, cy, i % 2 ? col : '#ffffff', (220 + i * 140) * s, 0.5 + i * 0.15, 12 - i * 2);
    // the shell breaks into chunky outlined shards that tumble away under gravity
    for (let i = 0; i < 20; i++) { const a = i / 20 * TAU + rnd(-0.15, 0.15), v = rnd(420, 950) * s, n = 3 + (Math.random() * 3 | 0), R = rnd(14, 32), pts = []; for (let k = 0; k < n; k++) { const q = k / n * TAU + rnd(-0.4, 0.4); pts.push([Math.cos(q) * R * rnd(0.6, 1), Math.sin(q) * R * rnd(0.6, 1)]); }
      this.shards.push({ x: cx + Math.cos(a) * 50 * s, y: cy + Math.sin(a) * 70 * s, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 260 * s, r: rnd(0, 6), vr: rnd(-12, 12), pts, t: 0, life: rnd(1.1, 1.7), c: i % 4 ? col : '#2a1878' }); }
    for (let i = 0; i < 12; i++) { const a = Math.random() * TAU, v = rnd(300, 760); addP({ k: 'hstar', x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.6, 1), c: i % 2 ? col : '#ffffff', s: rnd(10, 18), drag: 3, rot: rnd(0, 6) }); }
    if (this.r >= 2) this.confetti(cx, cy, 40 + this.r * 20, col);
  },
  confetti(x, y, n, col) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = rnd(200, 720); addP({ k: 'conf', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 220, life: rnd(2, 3.4), c: [col, '#ffffff', '#ffd23a', '#30f0ff', '#ff3df2'][i % 5], s: rnd(7, 13), rot: rnd(0, 6), vr: rnd(-8, 8), drag: 1.6 }); } },
  // a reward orb arcs from the core to a card, which flips when it lands
  orb(x1, y1, col, cb) { const { cx, cy } = this.pos(); this.orbs.push({ x0: cx, y0: cy, x1, y1, t: 0, d: 0.34, col, cb }); AU.play('homing', 1.4); },
  cardFx(x, y, col, k) {
    burst(x, y, col, Math.round(18 * k), 460 * k, 0.6, 3); burst(x, y, '#ffffff', Math.round(8 * k), 560 * k, 0.4, 2); ring(x, y, col, 110 * k, 0.45, 7); ring(x, y, '#ffffff', 70 * k, 0.3, 3); flash(x, y, col, 150 * k, 0.35);
    for (let i = 0; i < 4 * k; i++) { const a = Math.random() * TAU, v = rnd(200, 420) * k; addP({ k: 'hstar', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.4, 0.7), c: i % 2 ? col : '#ffffff', s: rnd(7, 12), drag: 4, rot: rnd(0, 6) }); }
    if (k >= 2) { this.confetti(x, y, 70, col); this.wf = 0.5; this.punch = 1.4; }
  },
  body(g, col) {
    const shape = () => rr(g, -80, -104, 160, 208, 74);
    shape(); g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = '#0b0420'; g.stroke();
    const gr = g.createLinearGradient(-70, -100, 70, 104); gr.addColorStop(0, mixHex(col, '#ffffff', 0.55)); gr.addColorStop(0.45, col); gr.addColorStop(1, mixHex(col, '#1a0a40', 0.6)); g.fillStyle = gr; shape(); g.fill();
    g.save(); shape(); g.clip();
    // hex plating etched into the shell
    g.strokeStyle = 'rgba(11,4,32,0.16)'; g.lineWidth = 2; for (let yy = -110; yy < 120; yy += 26) for (let xx = -90 + ((yy / 26) & 1) * 15; xx < 100; xx += 30) { g.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + Math.PI / 6; k ? g.lineTo(xx + Math.cos(a) * 13, yy + Math.sin(a) * 13) : g.moveTo(xx + Math.cos(a) * 13, yy + Math.sin(a) * 13); } g.closePath(); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,0.34)'; g.beginPath(); g.ellipse(-38, -52, 16, 42, -0.35, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(-30, -84, 6, 0, TAU); g.fill();
    g.fillStyle = 'rgba(11,4,32,0.2)'; g.beginPath(); g.ellipse(44, 40, 60, 92, 0.3, 0, TAU); g.fill();
    // cracks leaking light from the core
    const n = this.cracks.length; if (n) { g.globalCompositeOperation = 'lighter'; drawGlow(g, col, 0, 0, 70 + n * 20 + this.charge * 40, 0.9); g.globalCompositeOperation = 'source-over';
      g.lineCap = 'round'; g.lineJoin = 'round'; const hot = mixHex(col, '#ffffff', 0.75);
      for (const c of this.cracks) for (const L of [c.pts, c.br]) { g.beginPath(); L.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = '#0b0420'; g.lineWidth = L === c.pts ? 9 : 6; g.stroke(); g.strokeStyle = hot; g.lineWidth = L === c.pts ? 4 : 2.5; g.stroke(); } }
    g.restore();
    // armour band with glowing studs and a cap gem
    g.fillStyle = '#2a1878'; g.beginPath(); g.rect(-86, -15, 172, 30); g.fill(); g.lineWidth = 6; g.strokeStyle = '#0b0420'; g.stroke(); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(-83, -12, 166, 5);
    for (const x of [-50, 0, 50]) { g.globalCompositeOperation = 'lighter'; drawGlow(g, col, x, 0, 24 + this.charge * 16, 0.9); g.globalCompositeOperation = 'source-over'; g.fillStyle = mixHex(col, '#ffffff', 0.35); g.beginPath(); g.arc(x, 0, 7, 0, TAU); g.fill(); g.lineWidth = 3; g.stroke(); }
    rr(g, -26, -122, 52, 20, 8); g.fillStyle = '#2a1878'; g.fill(); g.lineWidth = 5; g.stroke(); g.globalCompositeOperation = 'lighter'; drawGlow(g, col, 0, -128, 30 + this.charge * 14, 0.9); g.globalCompositeOperation = 'source-over';
    g.beginPath(); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU; g.lineTo(Math.cos(a) * 9, -128 + Math.sin(a) * 12); } g.closePath(); g.fillStyle = mixHex(col, '#ffffff', 0.5); g.fill(); g.lineWidth = 4; g.stroke();
    // feet thrusters
    for (const x of [-46, 46]) { rr(g, x - 14, 94, 28, 16, 6); g.fillStyle = '#2a1878'; g.fill(); g.lineWidth = 5; g.stroke(); }
  },
  // the rarity ladder: every tier the pod could still become, the current one lit
  ladder(g, t) {
    const n = POD.length, gap = Math.min(88, VW * 0.14), y = VH - Math.min(54, VH * 0.08), x0 = VW / 2 - gap * (n - 1) / 2, col = this.colNow();
    g.lineCap = 'round'; g.strokeStyle = '#0b0420'; g.lineWidth = 10; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + gap * (n - 1), y); g.stroke();
    g.strokeStyle = col; g.lineWidth = 4; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + gap * this.r, y); g.stroke();
    for (let i = 0; i < n; i++) { const x = x0 + i * gap, cur = i === this.r, on = i <= this.r, rad = cur ? 12 + this.pop * 10 + Math.sin(t * 5) * 1.5 : 7;
      if (cur) { g.globalCompositeOperation = 'lighter'; drawGlow(g, col, x, y, 46 + this.pop * 40, 0.8); g.globalCompositeOperation = 'source-over'; }
      g.beginPath(); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU; g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); } g.closePath();
      g.fillStyle = on ? (cur ? col : mixHex(POD[i].c, '#2a1a5a', 0.45)) : '#241650'; g.fill(); g.lineJoin = 'round'; g.lineWidth = 3.5; g.strokeStyle = '#0b0420'; g.stroke();
      if (!on) { g.fillStyle = hexA(POD[i].c, 0.5); g.beginPath(); g.arc(x, y, 2.5, 0, TAU); g.fill(); }
      if (cur) otext(g, POD[i].n.toUpperCase(), x, y - 26 - this.pop * 6, 13, col, 4); }
  },
  draw(g, dt, t) {
    this.t += dt; this.pt += dt; this.charge = Math.max(0, this.charge - dt * 3); this.shake = Math.max(0, this.shake - dt * 40);
    this.sq = Math.max(0, this.sq - dt * 2.6); this.tilt *= Math.exp(-dt * 5); this.punch = Math.max(0, this.punch - dt * 5); this.pop = Math.max(0, this.pop - dt * 2.5);
    updParts(dt);
    if (this.evo) { this.evo.t += dt; if (this.evo.t > 1.4) this.evo = null; }
    const col = this.colNow(), P = this.pos(), s = P.s, st = this.state, rev = st === 'reveal' || st === 'burst', fy = P.cy + 128 * s;
    // ----- stage logic -----
    const portY = Math.max(60, VH * 0.1); let py = P.cy, psc = 1, stretch = 1, lift = 0, shown = !rev;
    if (st === 'drop') { const f = clamp((this.t - 0.2) / 0.42, 0, 1); py = portY + (P.cy - portY) * f * f; psc = 0.3 + 0.7 * f; stretch = 1 + 0.35 * f; shown = this.t > 0.2;
      if (shown && f < 1) addP({ k: 'trail', x: P.cx + rnd(-30, 30) * s, y: py - 60 * s, life: 0.35, c: col, s: 26 * s * psc });
      if (f >= 1) { this.state = 'idle'; this.t = 0; this.shake = 26; this.sq = 1; this.punch = 1.4; AU.play('explode', 0.7, 0.6); AU.play('land', 1, 1); hap(50);
        ring(P.cx, fy, col, 320 * s, 0.7, 12); ring(P.cx, fy, '#ffffff', 190 * s, 0.4, 6); burst(P.cx, fy, '#ffffff', 34, 650, 0.7, 4); burst(P.cx, fy, col, 22, 440, 0.9, 5); flash(P.cx, P.cy, col, 360 * s, 0.4);
        for (const d of [-1, 1]) for (let i = 0; i < 5; i++) addP({ k: 'puff', x: P.cx + d * (60 + i * 18) * s, y: fy, vx: d * rnd(120, 300), vy: rnd(-60, -10), life: rnd(0.35, 0.6), c: col, s: rnd(10, 16) * s, drag: 4 }); } }
    else if (st === 'idle') py = P.cy + Math.sin(t * 2.2) * 6 * s - 6 * s;
    else if (st === 'charge') { const f = Math.min(1, this.t / 1.3), e = f * f * (3 - 2 * f); lift = -e * 46 * s; py = P.cy + lift; this.shake = Math.max(this.shake, 3 + f * 22);
      if (f > 0.85) psc = 1 - (f - 0.85) / 0.15 * 0.22; else psc = 1 + e * 0.12;
      const n = Math.random() < 0.5 + f ? 2 : 1; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, d = rnd(240, 400) * s; this.suck.push({ a, d, d0: d, c: Math.random() < 0.3 ? '#ffffff' : col }); }
      if ((this.beat -= dt) <= 0) { this.beat = 0.2 - f * 0.13; AU.play('charge', 1 + f * 3.5); hap(8 + f * 20 | 0); }
      if (f >= 1) this.boom(); }
    else if (st === 'burst' && this.t > 0.45) { this.state = 'reveal'; this.t = 0; this.owed = 0; UI.podReveal(this.r); }
    // ----- backdrop -----
    const dk = 0.5 + (st === 'charge' ? Math.min(1, this.t / 1.3) * 0.3 : 0);
    if (this.d3) { const vg = g.createRadialGradient(P.cx, P.cy, 150 * s, P.cx, P.cy, Math.max(VW, VH) * 0.7); vg.addColorStop(0, 'rgba(5,1,15,0)'); vg.addColorStop(0.5, `rgba(5,1,15,${dk * 0.55})`); vg.addColorStop(1, `rgba(5,1,15,${Math.min(0.92, dk + 0.3)})`); g.fillStyle = vg; } else g.fillStyle = `rgba(5,1,15,${dk})`; g.fillRect(0, 0, VW, VH);
    const sx = (Math.random() - 0.5) * this.shake, sy = (Math.random() - 0.5) * this.shake, z = 1 + this.punch * 0.03;
    g.save(); g.translate(P.cx + sx, P.cy + sy); g.scale(z, z); g.translate(-P.cx, -P.cy);
    g.globalCompositeOperation = 'lighter';
    const R = Math.hypot(VW, VH), rays = rev ? 20 : 14; for (let i = 0; i < rays; i++) { const a = i / rays * TAU + t * (rev ? 0.18 : 0.3); g.fillStyle = hexA(col, rev ? 0.08 : 0.045); g.beginPath(); g.moveTo(P.cx, P.cy); g.arc(P.cx, P.cy, R, a, a + (rev ? 0.11 : 0.13)); g.closePath(); g.fill(); }
    drawGlow(g, col, P.cx, P.cy, (220 + this.charge * 90 + Math.sin(t * 3) * 12) * s * (rev ? 1.7 : 1), this.d3 && !rev ? 0.22 + this.charge * 0.2 : 0.7);
    // portal the pod warps in through
    if (this.pt < 1.15) { const o = this.pt < 0.22 ? this.pt / 0.22 : this.pt > 0.8 ? Math.max(0, (1.15 - this.pt) / 0.35) : 1, w = 150 * s * o;
      drawGlow(g, col, P.cx, portY, w * 1.8, 0.8 * o); g.lineWidth = 6; for (let i = 0; i < 3; i++) { g.strokeStyle = hexA(i ? col : '#ffffff', 0.9 * o); g.beginPath(); g.ellipse(P.cx, portY, w * (1 - i * 0.18), w * 0.22 * (1 - i * 0.18), 0, t * (3 + i) , t * (3 + i) + Math.PI * 1.4); g.stroke(); } }
    // light leaking through the cracks
    const beamK = st === 'charge' ? Math.min(1, this.t / 1.3) : st === 'idle' ? this.cracks.length * 0.05 + this.charge * 0.12 : 0;
    if (beamK > 0 && shown) for (const c of this.cracks) { const a = c.a + this.tilt, L = (180 + beamK * 700) * s, wd = 0.05 + beamK * 0.07; const bg = g.createRadialGradient(P.cx, py, 0, P.cx, py, L); bg.addColorStop(0, hexA('#ffffff', 0.6 * beamK + 0.1)); bg.addColorStop(0.3, hexA(col, 0.4 * beamK + 0.08)); bg.addColorStop(1, hexA(col, 0));
      g.fillStyle = bg; g.beginPath(); g.moveTo(P.cx, py); g.arc(P.cx, py, L, a - wd, a + wd); g.closePath(); g.fill(); }
    // beam column + rising motes once it has burst
    if (rev) { const k = Math.min(1, this.t / 0.4) * (1 - this.fin * 0.5), bw = 150 * s * (1 + Math.sin(t * 4) * 0.05), bg = g.createLinearGradient(P.cx - bw, 0, P.cx + bw, 0); bg.addColorStop(0, hexA(col, 0)); bg.addColorStop(0.5, hexA(mixHex(col, '#ffffff', 0.5), 0.45 * k)); bg.addColorStop(1, hexA(col, 0)); g.fillStyle = bg; g.fillRect(P.cx - bw, 0, bw * 2, fy);
      for (let i = 0; i < 26; i++) { const yy = fy - ((t * 90 + i * 61) % fy), xx = P.cx + Math.sin(i * 7.3 + t) * bw * 0.8; drawGlow(g, i % 3 ? col : '#ffffff', xx, yy, 6 + (i % 4) * 2, 0.8 * (yy / fy) * k); } }
    g.globalCompositeOperation = 'source-over';
    // floor pad: one lit segment per tap (the 3D pod has its own pad and shadow)
    if (!this.d3) { g.fillStyle = 'rgba(11,4,32,0.6)'; g.beginPath(); g.ellipse(P.cx, fy, 160 * s, 36 * s, 0, 0, TAU); g.fill();
    if (!rev) { const segs = this.maxTaps, gp = 0.12; for (let i = 0; i < segs; i++) { const a0 = -Math.PI / 2 + i / segs * TAU + gp, a1 = a0 + TAU / segs - gp * 2, on = i < this.taps;
        g.lineCap = 'round'; g.strokeStyle = '#0b0420'; g.lineWidth = 11; g.beginPath(); g.ellipse(P.cx, fy, 146 * s, 32 * s, 0, a0, a1); g.stroke();
        g.strokeStyle = on ? col : 'rgba(120,100,200,0.35)'; g.lineWidth = 6; g.beginPath(); g.ellipse(P.cx, fy, 146 * s, 32 * s, 0, a0, a1); g.stroke();
        if (on) { g.globalCompositeOperation = 'lighter'; g.strokeStyle = hexA(col, 0.4); g.lineWidth = 16; g.stroke(); g.globalCompositeOperation = 'source-over'; } } }
    g.strokeStyle = hexA(col, 0.7); g.lineWidth = 2.5; g.beginPath(); g.ellipse(P.cx, fy, 112 * s, 25 * s, 0, -t * 1.2, -t * 1.2 + Math.PI); g.stroke();
    if (shown) { const hgt = Math.max(0, P.cy - py) / VH; g.fillStyle = `rgba(0,0,0,${0.38 * (1 - hgt * 2)})`; g.beginPath(); g.ellipse(P.cx, fy, 92 * s * (1 - hgt), 18 * s * (1 - hgt), 0, 0, TAU); g.fill(); } }
    // light being drawn into the pod as it charges
    g.globalCompositeOperation = 'lighter';
    for (let i = this.suck.length - 1; i >= 0; i--) { const m = this.suck[i]; m.d -= dt * (260 + (m.d0 - m.d) * 5) * s; if (m.d < 24 * s) { this.suck.splice(i, 1); continue; }
      const x = P.cx + Math.cos(m.a) * m.d, y = py + Math.sin(m.a) * m.d * 0.8, x2 = P.cx + Math.cos(m.a) * (m.d + 30 * s), y2 = py + Math.sin(m.a) * (m.d + 30 * s) * 0.8;
      g.strokeStyle = hexA(m.c, 0.8); g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); }
    g.globalCompositeOperation = 'source-over';
    // orbiting motes, split around the pod by depth
    const om = (front) => { if (!shown || this.d3) return; const w = 1.2 + this.taps * 0.8 + (st === 'charge' ? this.t * 6 : 0), rk = st === 'charge' ? 1 - Math.min(1, this.t / 1.3) * 0.5 : 1;
      g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const a = t * w + i / 9 * TAU, sn = Math.sin(a); if ((sn > 0) !== front) continue; const x = P.cx + Math.cos(a) * 130 * s * rk, y = py + sn * 34 * s * rk - Math.cos(a) * 12 * s; drawGlow(g, col, x, y, (12 + sn * 4) * s, 0.9); drawGlow(g, '#ffffff', x, y, 4 * s, 1); } g.globalCompositeOperation = 'source-over'; };
    om(false);
    if (!shown) this.p3 = { vis: 0, col, cracks: this.cracks };
    // the pod
    if (shown) { const sqk = this.sq * Math.cos((1 - this.sq) * 14), wob = st === 'charge' ? (Math.random() - 0.5) * 0.2 * Math.min(1, this.t) : Math.sin(t * 2) * 0.04 + this.tilt;
      let spin = 1; if (this.evo && this.evo.t < 0.55) spin = Math.cos(this.evo.t / 0.55 * TAU * 2);
      const kx = psc * (1 + sqk * 0.16) / stretch * (stretch > 1 ? 1.15 : 1), ky = psc * (1 - sqk * 0.14) * stretch;
      if (this.d3) { const ev = this.evo && this.evo.t < 0.55 ? this.evo.t / 0.55 : 0, chf = st === 'charge' ? Math.min(1, this.t / 1.3) : 0;
        this.p3 = { vis: 1, col, dy: py - P.cy, sx: sx * 0.6, ry: ev ? ev * TAU * 2 : 0, rz: -wob, kx, ky, charge: this.charge, hot: chf, cracks: this.cracks, taps: this.taps, meter: st !== 'drop', mw: 1.2 + this.taps * 0.8 + chf * 6, mr: 1 - chf * 0.5 };
        if (ev && Math.abs(spin) < 0.3) { g.globalCompositeOperation = 'lighter'; drawGlow(g, '#ffffff', P.cx, py, 160 * s, 0.6); g.globalCompositeOperation = 'source-over'; } }
      else { g.save(); g.translate(P.cx, py); g.rotate(wob); g.scale(s * kx * spin, s * ky);
        if (Math.abs(spin) < 0.3) { g.globalCompositeOperation = 'lighter'; drawGlow(g, '#ffffff', 0, 0, 160, 0.9); g.globalCompositeOperation = 'source-over'; }
        this.body(g, col); g.restore(); }
      if (st === 'idle') { g.save(); g.translate(P.cx, fy + 54 * s); const b = 1 + this.charge * 0.18 + Math.abs(Math.sin(t * 4)) * 0.06; g.scale(b, b); otext(g, this.taps ? `TAP ×${this.maxTaps - this.taps}` : 'TAP!', 0, 0, 22, '#ffffff', 6); g.restore(); } }
    om(true);
    // lightning from an evolve
    for (let i = this.bolts.length - 1; i >= 0; i--) { const b = this.bolts[i]; b.t += dt; if (b.t > b.life) { this.bolts.splice(i, 1); continue; } const a = 1 - b.t / b.life;
      g.lineJoin = 'round'; g.lineCap = 'round'; for (const [w, c, op] of [[7, '#0b0420', 'source-over'], [4, b.col, 'lighter'], [1.6, '#ffffff', 'lighter']]) { g.globalCompositeOperation = op; g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); b.pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    // shell shards
    for (let i = this.shards.length - 1; i >= 0; i--) { const h = this.shards[i]; h.t += dt; if (h.t > h.life) { this.shards.splice(i, 1); continue; }
      h.vy += 1500 * s * dt; h.vx *= Math.exp(-dt * 0.8); h.x += h.vx * dt; h.y += h.vy * dt; h.r += h.vr * dt;
      g.save(); g.translate(h.x, h.y); g.rotate(h.r); g.scale(s, s); g.globalAlpha = Math.min(1, (h.life - h.t) * 3); g.beginPath(); h.pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath();
      g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#0b0420'; g.stroke(); g.fillStyle = h.c; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(h.pts[0][0], h.pts[0][1]); g.lineTo(h.pts[1][0], h.pts[1][1]); g.stroke(); g.restore(); }
    g.globalAlpha = 1;
    // the reward core and the orbs it throws to each card
    if (rev) { const k = Math.min(1, this.t / 0.3) * (1 - this.fin), pr = (34 + Math.sin(t * 6) * 4) * s * k; if (k > 0.01) { g.globalCompositeOperation = 'lighter'; drawGlow(g, col, P.cx, P.cy, pr * 4, 0.9); drawGlow(g, '#ffffff', P.cx, P.cy, pr * 1.6, 1); g.globalCompositeOperation = 'source-over'; }
      if (this.fin) this.fin = Math.min(1, this.fin + dt * 1.5); }
    for (let i = this.orbs.length - 1; i >= 0; i--) { const o = this.orbs[i]; o.t += dt; const f = Math.min(1, o.t / o.d), e = f * f, x = o.x0 + (o.x1 - o.x0) * e, y = o.y0 + (o.y1 - o.y0) * e - Math.sin(f * Math.PI) * 90 * s;
      addP({ k: 'trail', x, y, life: 0.3, c: o.col, s: 18 }); g.globalCompositeOperation = 'lighter'; drawGlow(g, o.col, x, y, 34, 1); drawGlow(g, '#ffffff', x, y, 12, 1); g.globalCompositeOperation = 'source-over';
      if (f >= 1) { this.orbs.splice(i, 1); o.cb(); } }
    drawParts(g, 0); drawParts(g, 1);
    // tap ripples
    for (let i = this.rip.length - 1; i >= 0; i--) { const r = this.rip[i]; r.t += dt; if (r.t > 0.4) { this.rip.splice(i, 1); continue; } const f = r.t / 0.4; g.strokeStyle = hexA('#ffffff', 1 - f); g.lineWidth = 4 * (1 - f) + 1; g.beginPath(); g.arc(r.x, r.y, 10 + f * 60, 0, TAU); g.stroke(); }
    // upgrade callout
    if (this.evo) { const e = this.evo; g.save(); g.translate(P.cx, P.cy + 20 * s); g.rotate(-0.06); const k = e.t < 0.12 ? 1.8 - e.t / 0.12 * 0.8 : 1; g.scale(k, k); g.globalAlpha = Math.min(1, (1.4 - e.t) / 0.25); hype(g, e.n, Math.min(54, VW * 0.075), POD[this.r].c, e.t); g.restore(); }
    g.restore();
    if (!rev) this.ladder(g, t);
    if (this.wf > 0) { g.fillStyle = `rgba(255,255,255,${this.wf * 0.85})`; g.fillRect(0, 0, VW, VH); this.wf = Math.max(0, this.wf - dt * 3.2); }
  },
};

// ===================== MATCH BRIEFING =====================
// ~8 s before every bot match: both line-ups with each pilot's element, quirk and power, each team's Resonance
// and the reactions its elements can set off together. Click / Space / Enter skips to the countdown.
const BRIEF_T = 8;
function briefCard(e, side, i) {
  const d = e.def, K = typeof kitOf === 'function' ? kitOf(d) : null, E = EL[elemOf(d)], pal = palOf(d, e.skin), me = e === G.me;
  return `<div class="bcard ${me ? 'me' : ''}" style="--c:${E.c};--c2:${E.c2};--p:${pal.c1};--i:${i};--dx:${side ? 1 : -1}">
    <div class="bport"><canvas width="150" height="150" data-bp="${d.id}" data-bs="${e.skin || 0}"></canvas>${me ? '<span class="btag">YOU</span>' : ''}<span class="bpow">P${e.lvl}</span></div>
    <div class="binfo"><b class="bpn">${esc(d.name)}</b><small class="bplr">${esc(String(e.name).slice(0, 16))}</small>
      <div class="bchips"><span class="bel"><i></i>${E.n}</span><span class="brole">${d.role}</span></div>
      ${K ? `<div class="bq"><b>${esc(K.qn)}</b><span>${esc(K.qd)}</span></div>` : ''}${e.augL && e.augL.length && typeof AUG !== 'undefined' ? `<div class="baug">${e.augL.slice(0, 10).map(id => AUG[id] ? `<i class="r${AUG[id].r}" style="--c:${AUG[id].c}" title="${esc(AUG[id].n)}">${augIco(AUG[id], 13)}</i>` : '').join('')}${e.augL.length > 10 ? `<small>+${e.augL.length - 10}</small>` : ''}</div>` : ''}</div></div>`;
}
function briefCombos(team) {
  const els = team.map(e => elemOf(e.def)), u = [...new Set(els)], out = [];
  for (let a = 0; a < u.length; a++) for (let b = a + 1; b < u.length; b++) { const X = RX[rxKey(u[a], u[b])]; if (X) out.push([X, u[a], u[b]]); }
  for (const k of u) { const X = RX[rxKey(k, k)]; if (X && out.length < 3) out.push([X, k, k]); }
  return out.slice(0, 3).map(([X, a, b]) => `<li style="--a:${X[2]};--b:${X[3]}"><i style="--o:${EL[a].c}"></i>${a === b ? '' : `<i style="--o:${EL[b].c}"></i>`}<b>${X[0]}</b><span>${a === b ? `4 ${EL[a].n} hits` : `${EL[a].n} + ${EL[b].n}`} · ${X[4]}</span></li>`).join('');
}
function briefTeam(team, side, R) {
  const tc = side ? '#ff3d6e' : '#3aa0ff', label = side ? (G.mode === 'duel' ? 'RIVAL' : 'ENEMY TEAM') : (G.mode === 'duel' ? 'YOU' : 'YOUR TEAM');
  const res = R ? `<div class="bres" style="--r1:${EL[R.els[0]].c};--r2:${EL[R.els[R.els.length - 1]].c}"><small>TEAM RESONANCE</small><div class="bresn">${R.els.map(k => `<i style="--o:${EL[k].c};--o2:${EL[k].c2}"></i>`).join('')}<b>${esc(R.name)}</b></div><p>${R.lines.map(esc).join(' · ')}</p></div>`
    : `<div class="bres none"><small>${team.length < 2 ? 'SOLO' : 'NO RESONANCE'}</small><p>${team.length < 2 ? 'Overload your own element: 4 hits on one foe sets off its reaction.' : 'Mixed line-up.'}</p></div>`;
  const cmb = briefCombos(team);
  return `<div class="bteam s${side}" style="--tc:${tc}"><h3>${label}</h3><div class="bcards">${team.map((e, i) => briefCard(e, side, i)).join('')}</div>${res}${cmb ? `<ul class="bcmb"><small>REACTIONS THIS TEAM CAN SET OFF</small>${cmb}</ul>` : ''}</div>`;
}
function briefFoe() {
  const md = MODES[G.mode];
  if (G.mode === 'raid') { const B = G.boss, gt = G.cfg && G.cfg.gaunt, AT = { ring: 'Nova Ring', fan: 'Scatter Fan', slam: 'Ground Slam', laser: 'Sweep Laser', spiral: 'Spiral Storm', summon: 'Drone Swarm', rain: 'Meteor Rain' };
    const ph = ['Phase I · Awakened', 'Phase II · Overclocked (66%)', 'Phase III · Enraged (33%)'], atk = B ? [...new Set(RAID_PAT.flat())].map(k => `<span>${AT[k] || k}</span>`).join('') + (gt ? '<span class="rift">Rift Strikes</span>' : '') : '';
    return `<div class="bteam s1 bfoe" style="--tc:${gt ? '#b98aff' : '#ff8a2a'}"><h3>${gt ? 'RIFT TITAN' : 'TARGET'}</h3><div class="bbig titan" style="--b1:${B ? B.c1 : '#ff8a2a'};--b2:${B ? B.c2 : '#ffd23a'}">${modeIco('raid')}<b>${B ? esc(B.name.replace('RIFT TITAN · ', '')) : 'THE TITAN'}</b>
      <div class="bthp"><i></i><em>${B ? (B.maxHp / 1000).toFixed(1) + 'K' : ''} HP</em></div><div class="btph">${ph.map((t, i) => `<span style="--i:${i}">${t}</span>`).join('')}</div><div class="btatk">${atk}</div>
      <p>${gt ? 'The Rift itself fights for it. You and two augmented Rift Echoes have three minutes.' : 'A colossal war machine. Dodge its slams, shoot its glowing weak points, revive each other.'}</p></div></div>`; }
  if (G.mode === 'swarm') return `<div class="bteam s1 bfoe" style="--tc:#9dff3d"><h3>INCOMING</h3><div class="bbig">${modeIco('swarm')}<b>${typeof SWARM_WAVES !== 'undefined' ? SWARM_WAVES : 8} WAVES</b><p>Invaders pour in from the far side. Your team shares its lives: hold the line together.</p></div></div>`;
  return '';
}
// the line-ups as they stand (online, players keep arriving while you read); Resonance from the actual teams
function briefTeams() { const me = G.me, mt = me.team || 0; return [G.ents.filter(e => e.type === 'b' && e.team === mt && !e.minion && !e.decoy).sort((a, b) => (b === me) - (a === me)), G.ents.filter(e => e.type === 'b' && e.team !== mt && !e.minion && !e.decoy)]; }
function briefRes(team) { return G.mode === 'duel' || G.mode === 'orbit' || team.length < 2 || typeof resonanceOf !== 'function' ? null : resonanceOf(team.slice(0, 3).map(e => elemOf(e.def))); }
function briefBody() { const [T0, T1] = briefTeams(); return `${briefTeam(T0, 0, briefRes(T0))}<div class="bvs"><span>VS</span></div>${T1.length ? briefTeam(T1, 1, briefRes(T1)) : briefFoe()}`; }
function briefSig() { const [T0, T1] = briefTeams(); return T0.concat(T1).map(e => e.id + ':' + e.def.id).join(','); }
function briefShow() {
  const me = G.me; if (!me) return; const md = MODES[G.mode];
  const mu = G.mut && typeof MUTATORS !== 'undefined' ? MUTATORS.find(m => m.id === G.mut) : null;
  const el = document.createElement('div'); el.id = 'brief'; el.style.setProperty('--mc', md.c);
  el.innerHTML = `<div class="bbg"><i class="bl"></i><i class="br"></i><i class="bscan"></i></div>
    <div class="bhead"><span class="bmico">${modeIco(G.mode)}</span><div><b>${md.n}</b><small>${esc(G.mapName || '')}${G.tod === 1 ? ' · ☀ Golden hour' : G.tod === 2 ? ' · ☾ Neon night' : ''}</small></div><p>${G.cfg && G.cfg.gaunt ? (G.mode === 'raid' ? 'The Rift Titan has come for your run. Bring it down in three minutes!' : `Rift Gauntlet: first to 2 takedowns wins.${G.cfg.gaunt.path === 'elite' ? ' An Elite rival: tougher, with extra augments.' : ''}`) : md.d}</p>${mu ? `<span class="bmut" style="--c:${mu.c}">MUTATOR · <b>${mu.n}</b> · ${mu.d}</span>` : ''}</div>
    <div class="bbody">${briefBody()}</div>
    ${typeof augOn === 'function' && augOn() ? `<div class="brift"><b>RIFT DRAFTS</b> ${G.cfg && G.cfg.gaunt ? 'your run build carries over · a new draft opens as the fight begins' : G.mode === 'swarm' ? 'every wave from wave 2 · Legendary on waves 4 & 7' : G.mode === 'practice' ? 'arrive fast in Practice' : (G.mut === 'rift' ? 'every 25s · six drafts · Legendaries on the 3rd and 6th' : '20s, 52s and 88s into the fight · the last one holds a Legendary')} <span>· pick with 1 2 3</span></div>` : ''}
    <div class="bfoot"><div class="bbar"><i></i></div><span class="bcd">${G.net ? 'Deploying in' : 'Battle in'} <b>${Math.ceil(G.briefLen || BRIEF_T)}</b></span><button class="bskip">Skip ▸ <small>Space</small></button></div>`;
  document.body.appendChild(el); G.briefOn = 1; G.briefT0 = performance.now(); G.briefSig = briefSig();
  el.addEventListener('pointerdown', ev => { ev.stopPropagation(); briefSkip(); });
  el.querySelectorAll('canvas[data-bp]').forEach((cv, i) => setTimeout(() => { try { drawPortrait(cv, BY_ID[cv.dataset.bp], +cv.dataset.bs); } catch (e) { } }, i * 30));
  AU.play('reveal', 2); AU.play('dash', 0.7, 0.5);
}
function briefSkip() { if (G.vs && G.cd > 3.2) { G.cd = 3.2; AU.play('click'); } briefTick(); }
function briefTick() {
  const el = document.getElementById('brief'), live = G.on && G.vs && G.cd > 3.2 && !G.over;
  if (!live) { if (el && !el.classList.contains('out')) { el.classList.add('out'); setTimeout(() => el.remove(), 420); } return; }
  if (!el) { if (!G.briefOn && UI.el && UI.el.className === 'scr-game' && G.me) { G.bwT0 = G.bwT0 || performance.now(); if (!G.me.pending || performance.now() - G.bwT0 > 2500) briefShow(); } return; }
  if (G.net) { const sg = briefSig(); if (sg !== G.briefSig) { G.briefSig = sg; const bb = el.querySelector('.bbody'); if (bb) { bb.classList.add('live'); bb.innerHTML = briefBody(); bb.querySelectorAll('canvas[data-bp]').forEach(cv => { try { drawPortrait(cv, BY_ID[cv.dataset.bp], +cv.dataset.bs); } catch (e) { } }); } } }
  const left = G.cd - 3.2, f = 1 - left / (G.briefLen || BRIEF_T), b = el.querySelector('.bbar i'), c = el.querySelector('.bcd b');
  if (b) b.style.width = (clamp(f, 0, 1) * 100).toFixed(1) + '%'; if (c) { const n = Math.ceil(left); if (c.textContent !== String(n)) c.textContent = n; }
}
