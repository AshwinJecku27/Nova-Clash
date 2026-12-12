// ===================== MATCH DIRECTOR =====================
// the broadcast layer over a match: pilots drop in from orbit, your takedowns get a kill cam (focus pull, dutch roll,
// slow-mo) and an elimination card, the score gets called like a sportscast (lead changes, match point, comebacks)
// and the deciding moment freezes on a GAME! stamp before the victory sweep
const DIR = {
  roll: 0, rollA: 0, rollT: 0, fk: 0, fx: 0, fy: 0, fT: 0, cards: [], fin: null, ni: 0,
  reset() { Object.assign(this, { roll: 0, rollA: 0, rollT: 0, fk: 0, fT: 0, cards: [], calls: [], fin: null, ni: 0, fb: 0, t10: 0, last: null, lead: -1, mp: [0, 0], deficit: 0, evX: null, evY: null, evT: -9, flare: 0 }); },
  // real-time tick (runs outside slow-mo so the camera beats keep their rhythm)
  tick(rdt) {
    R3.rdt = rdt; if (!G.on) return;
    this.fT -= rdt; this.rollT -= rdt;
    this.fk += ((this.fT > 0 ? 1 : 0) - this.fk) * (1 - Math.exp(-rdt * (this.fT > 0 ? 9 : 3.5)));
    this.roll += ((this.rollT > 0 ? this.rollA : 0) - this.roll) * (1 - Math.exp(-rdt * (this.rollT > 0 ? 10 : 3)));
    this.flare = Math.max(0, this.flare - rdt * 2.2);
    if (this.fin) this.fin.t += rdt;
    for (const c of this.cards) c.t += rdt; this.cards = this.cards.filter(c => c.t < 2.4);
    this.busy = (G.pops || []).some(q => q.t < q.life * 0.75); if (this.calls && this.calls.length && !(this.busy && this.calls[0].t < 0.05)) { this.calls[0].t += rdt; if (this.calls[0].t > 2) this.calls.shift(); }
    if (G.cd <= 0 && !G.over && G.me) { this.momentum(); if (!this.t10 && G.time <= 10 && G.time > 9 && G.mode !== 'practice' && G.mode !== 'orbit' && G.mode !== 'raid' && G.mode !== 'swarm') { this.t10 = 1; this.call('FINAL 10 SECONDS', '#ff3d6e', 'Make it count!', true); AU.play('alarm'); } }
  },
  // camera hooks, called from R3.frame
  focus(fx, fy) { if (this.fk < 0.002 || this.evX == null) return [fx, fy]; const k = smooth01(clamp(this.fk, 0, 1)) * 0.3; return [lerp(fx, this.fx, k), lerp(fy, this.fy, k)]; },
  rollNow() { return this.roll * shakeK(); },
  ev(x, y) { this.evX = x; this.evY = y; this.evT = G.t; },
  call(txt, c, sub, big) { this.calls = (this.calls || []).filter(q => q.txt !== txt).slice(-2); this.calls.push({ txt, sub, c, t: 0, big }); },
  anyKill(t, k) { this.ev(t.x, t.y); if (this.fb || G.mode === 'practice' || G.mode === 'orbit' || !G.me || t.minion || t.decoy) return; this.fb = 1;
    const mine = k === G.me, ally = k.team === G.me.team; this.call('FIRST BLOOD', mine ? '#ffd23a' : ally ? '#3aa0ff' : '#ff3d6e', `${String(k.name).slice(0, 14)} draws first`, true); AU.play('cheer', 1); },
  // your takedown: the camera leans toward the fall, the world drops into slow-mo and a card slides in
  onKill(t, k) {
    const st = Math.min(5, G.streak || 1), big = st >= 2; this.ev(t.x, t.y);
    this.fx = t.x; this.fy = t.y; this.fT = 0.35 + st * 0.12;
    this.rollA = (Math.random() < 0.5 ? -1 : 1) * (0.035 + st * 0.016); this.rollT = 0.32 + st * 0.08;
    if (!G.net) G.slowT = Math.max(G.slowT || 0, 0.16 + st * 0.07);
    G.zoomP = Math.max(G.zoomP || 0, 0.08 + st * 0.035); this.flare = big ? 1 : 0.5;
    if (t.type === 'b' && t.def) { this.cards = this.cards.filter(c => c.t < 1.6); this.cards.push({ d: t.def, sk: t.skin || 0, n: String(t.name || t.def.name).slice(0, 16), st, t: 0, c: t.team === G.me.team ? '#3aa0ff' : '#ff3d6e', y: this.cards.length }); }
    if (big) { AU.play('cheer', 0.8 + st * 0.15); if (R3.wave) R3.wave(t.x, t.y, 0.3 + st * 0.06, 0.3, 0.6); }
    if (st >= 3 && !G.net) G.hitstop = Math.max(G.hitstop || 0, 0.12);
  },
  onGoal(x, y, mine) { this.ev(x, y); this.fx = x; this.fy = y; this.fT = 0.9; this.rollA = (mine ? -1 : 1) * 0.06; this.rollT = 0.7; this.flare = 1; AU.play('cheer', mine ? 1.2 : 0.8); },
  onSuper(e) { if (!e.local) return; this.rollA = (Math.random() < 0.5 ? -1 : 1) * 0.045; this.rollT = 0.45; },
  // sportscast calls on every score swing
  momentum() {
    const s = G.score; if (!s || !['hunt', 'skirmish', 'duel', 'ball'].includes(G.mode)) return;
    if (!this.last) { this.last = [s[0], s[1]]; return; }
    if (s[0] === this.last[0] && s[1] === this.last[1]) return;
    this.last = [s[0], s[1]]; const my = G.me.team, en = 1 - my, lead = s[0] > s[1] ? 0 : s[1] > s[0] ? 1 : -1, pop = (txt, c, sub, size) => { this.calls = (this.calls || []).filter(q => q.txt !== txt).slice(-2); this.calls.push({ txt, sub, c, t: 0, big: (size || 34) > 40 }); };
    if (lead !== this.lead) {
      if (lead === -1) { pop('TIED UP!', '#7dffef', `${s[my]} – ${s[en]}`); AU.play('superReady'); }
      else if (lead === my) { if (this.deficit >= 2) { pop('COMEBACK!', '#ffd23a', `from ${this.deficit} down`, 46); AU.play('cheer', 1.4); AU.play('win'); this.flare = 1; } else { pop('YOU TAKE THE LEAD', '#4dff9a'); AU.play('upgrade'); } this.deficit = 0; }
      else { pop('ENEMY TAKES THE LEAD', '#ff3d6e'); AU.play('lose'); }
      this.lead = lead;
    }
    this.deficit = Math.max(this.deficit, s[en] - s[my]);
    const goal = G.mode === 'skirmish' ? (typeof SKIRM_GOAL !== 'undefined' ? SKIRM_GOAL : 12) : G.mode === 'duel' || G.mode === 'ball' ? 3 : 0;
    if (goal) for (const tm of [my, en]) if (s[tm] === goal - 1 && !this.mp[tm]) { this.mp[tm] = 1; pop('MATCH POINT', tm === my ? '#ffd23a' : '#ff3d6e', tm === my ? 'One more to win it!' : 'Hold them off!', 44); AU.play('alarm'); }
  },
  // the deciding blow: freeze, impact frame, GAME! stamp, then the victory sweep takes over
  final() {
    const recent = G.t - this.evT < 0.8, x = recent ? this.evX : G.me ? G.me.x : 0, y = recent ? this.evY : G.me ? G.me.y : 0;
    G.pops = []; this.calls = []; this.cards = [];
    this.fin = { t: 0, txt: G.time <= 0.05 && !recent ? 'TIME!' : 'GAME!' };
    if (!G.net) G.hitstop = Math.max(G.hitstop || 0, 0.32); G.impact = 1; this.fx = x; this.fy = y; this.fT = 1.2; this.rollA = -0.07; this.rollT = 0.9;
    AU.play('explode', 1.4, 0.9); AU.play('cheer', 1.3); hap([60, 40, 120]);
    if (R3.wave) R3.wave(x, y, 0.8, 0.45, 0.8); ring(x, y, '#ffffff', 300, 0.6, 14); flash(x, y, '#ffffff', 400, 0.4);
  },
  finActive() { return this.fin && this.fin.t < 0.85; },
  // ---------- drawing (screen space, inside drawHUD) ----------
  draw(g, dt) {
    if (this.flare > 0.01) { const a = this.flare; g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.35, VW / 2, VH / 2, Math.max(VW, VH) * 0.75); gr.addColorStop(0, 'rgba(255,210,58,0)'); gr.addColorStop(1, `rgba(255,190,40,${0.28 * a})`); g.fillStyle = gr; g.fillRect(0, 0, VW, VH); g.restore(); }
    for (const c of this.cards) this.card(g, c);
    // broadcast lane under the scoreboard: one call at a time, queued
    const q = this.calls && this.calls[0]; if (q && !G.over && q.t > 0) { const t = q.t, sc = Math.min(1, VW / 760), inn = Math.min(1, t / 0.12), out = t > 1.7 ? (t - 1.7) / 0.3 : 0;
      g.save(); g.translate(VW / 2, 118 * sc - out * 20); const k = (t < 0.12 ? 1.5 - inn * 0.5 : 1) * sc * (q.big ? 1.15 : 1); g.scale(k, k); g.globalAlpha = 1 - out;
      hype(g, q.txt, 28, q.c, t); if (q.sub) { g.font = '800 13px "Russo One"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = '#0b0420'; g.strokeText(q.sub, 0, 30); g.fillStyle = '#fff'; g.fillText(q.sub, 0, 30); }
      g.restore(); }
  },
  card(g, c) {
    const sc = Math.min(1, VW / 760), w = 270 * sc, h = 76 * sc, inn = Math.min(1, c.t / 0.22), out = c.t > 2 ? (c.t - 2) / 0.4 : 0, e = 1 - Math.pow(1 - inn, 3);
    const x = 18 * sc - (1 - e) * (w + 40) - out * (w + 40), y = VH * 0.56 + c.y * (h + 10);
    g.save(); g.translate(x, y); g.transform(1, 0, -0.12, 1, 0, 0);
    g.fillStyle = 'rgba(8,3,24,0.86)'; rr(g, 0, 0, w, h, 12 * sc); g.fill(); g.lineWidth = 3; g.strokeStyle = '#ffd23a'; g.stroke();
    g.fillStyle = '#ffd23a'; g.fillRect(0, h - 5 * sc, w * Math.max(0, 1 - c.t / 2.2), 4 * sc);
    // portrait, greyed, with a red slash that rips across it
    const ps = h - 12 * sc; g.save(); rr(g, 6 * sc, 6 * sc, ps, ps, 9 * sc); g.clip(); const pg = g.createLinearGradient(0, 0, 0, h); pg.addColorStop(0, hexA(c.c, 0.55)); pg.addColorStop(1, '#0a0420'); g.fillStyle = pg; g.fillRect(0, 0, ps + 12, h);
    g.drawImage(figGrey(c.d, c.sk), 6 * sc - ps * 0.14, 6 * sc - ps * 0.06, ps * 1.28, ps * 1.28);
    const sl = clamp((c.t - 0.18) / 0.14, 0, 1); if (sl > 0) { g.lineCap = 'round'; g.strokeStyle = '#0b0420'; g.lineWidth = 11 * sc; g.beginPath(); g.moveTo(6 * sc, 6 * sc + ps); g.lineTo(6 * sc + ps * sl, 6 * sc + ps * (1 - sl)); g.stroke(); g.strokeStyle = '#ff3d6e'; g.lineWidth = 6 * sc; g.stroke(); }
    g.restore();
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `800 ${Math.round(11 * sc)}px "Russo One"`; g.fillStyle = '#ffd23a'; g.fillText(c.st >= 2 ? ['', '', 'DOUBLE TAKEDOWN', 'TRIPLE TAKEDOWN', 'RAMPAGE', 'UNSTOPPABLE'][c.st] : 'ELIMINATED', ps + 18 * sc, 20 * sc);
    g.font = `400 ${Math.round(20 * sc)}px Bungee`; g.fillStyle = '#fff'; g.fillText(c.n.toUpperCase(), ps + 18 * sc, 42 * sc);
    for (let i = 0; i < Math.min(5, c.st); i++) { const px = ps + 22 * sc + i * 15 * sc, py = 60 * sc, pop = clamp((c.t - 0.3 - i * 0.06) / 0.12, 0, 1); g.fillStyle = i < c.st ? '#ffd23a' : '#3a2a6a'; g.beginPath(); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU; g.lineTo(px + Math.cos(a) * 5 * sc * pop, py + Math.sin(a) * 5 * sc * pop); } g.closePath(); g.fill(); }
    g.restore();
  },
  // the GAME! stamp with anime speed lines; holds the victory banner until it clears
  drawFin(g) {
    const f = this.fin, t = f.t, col = G.result && G.result.res === 'lose' ? '#ff3d6e' : '#ffd23a', sl = Math.min(1, t / 0.08), out = t > 0.68 ? (t - 0.68) / 0.17 : 0;
    g.save(); g.fillStyle = `rgba(3,0,12,${0.45 * (1 - out)})`; g.fillRect(0, 0, VW, VH);
    g.translate(VW / 2, VH * 0.42); g.globalAlpha = 1 - out;
    const R1 = Math.hypot(VW, VH); for (let i = 0; i < 48; i++) { const h = Math.sin(i * 77.3) * 43758.5, fr = h - Math.floor(h), an = i / 48 * TAU + fr * 0.1, w = 0.004 + fr * 0.01, r0 = Math.min(VW, VH) * (0.2 + fr * 0.15 + t * 0.2);
      g.fillStyle = i % 3 ? 'rgba(255,255,255,0.8)' : hexA(col, 0.9); g.beginPath(); g.moveTo(Math.cos(an) * r0, Math.sin(an) * r0); g.lineTo(Math.cos(an - w) * R1, Math.sin(an - w) * R1); g.lineTo(Math.cos(an + w) * R1, Math.sin(an + w) * R1); g.closePath(); g.fill(); }
    const k = t < 0.1 ? 2.6 - sl * 1.6 : 1 + Math.sin(Math.min(1, (t - 0.1) / 0.15) * Math.PI) * 0.06; g.scale(k, k); g.rotate(-0.09);
    otext(g, f.txt, 0, 0, Math.min(150, VW * 0.16), col, 18); g.restore();
    if (t < 0.07) { g.fillStyle = `rgba(255,255,255,${0.9 * (1 - t / 0.07)})`; g.fillRect(0, 0, VW, VH); }
  },
  // ---------- drop-ins (render side, so they play for every client) ----------
  // returns the height (world units) a pilot view should be drawn above the ground, or -1 to hide it
  dropZ(e, v, dt) {
    if (e.type !== 'b') return 0;
    if (G.cd > 0 && G.on) { if (v.dropAt == null) v.dropAt = 3.35 - (this.ni++ % 8) * 0.17; if (G.cd > v.dropAt) return -1; if (v.dropF == null) v.dropF = 0; }
    if (v.dropF == null) return 0;
    v.dropF += dt / 0.42; const f = Math.min(1, v.dropF), z = (1 - f * f) * 16;
    if (f < 1) { const x = e.x / T, y = e.y / T; for (let i = 0; i < 3; i++) R3.sa.add(x, z + 0.8 + i * 1.3, y, 0.9 - i * 0.2, 2.6 + i * 0.6, 0, v.pal ? v.pal.c2 : '#7dffef', 1.4, 0.55 - i * 0.12, 6); R3.sa.add(x, 0.05, y, 1.6 + f * 1.4, 1.6 + f * 1.4, 0, v.pal ? v.pal.c2 : '#ffffff', 1.2, 0.35 + f * 0.4, 0); return z; }
    v.dropF = null; this.land(e, v); return 0;
  },
  land(e, v) {
    const c = v.pal ? v.pal.c2 : '#7dffef', near = G.me && Math.hypot(G.me.x - e.x, G.me.y - e.y) < 9 * T;
    { const th = MG.th || {}; R3.chunks(e.x, e.y, 0.1, [th.top || '#9a968c', th.side || '#6a665e', (th.dirt && th.dirt[0]) || '#6a5a48'], 12, 3.2, 0.12, 0); } R3.flash(e.x, e.y, c, 200, 1.6); ring(e.x, e.y, c, 150, 0.45, 9); ring(e.x, e.y, '#ffffff', 90, 0.3, 4); burst(e.x, e.y, c, 14, 380, 0.5, 3);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; addP({ k: 'puff', x: e.x + Math.cos(a) * 18, y: e.y + Math.sin(a) * 12, vx: Math.cos(a) * 160, vy: Math.sin(a) * 110, life: 0.4, c: '#ffffff', s: 11, drag: 5 }); }
    if (near || e.local) { AU.play('land', 1, e.local ? 1 : 0.6); if (R3.wave) R3.wave(e.x, e.y, 0.35, 0.2, 0.45); }
    if (e.local) { G.shake = Math.max(G.shake || 0, 9); hap(30); }
  },
};
