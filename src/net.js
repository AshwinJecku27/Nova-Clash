// ===================== ONLINE MULTIPLAYER (room presence) =====================
// Each client is authoritative for its own pilot. The lowest-labelled peer in an arena
// hosts: it runs the bots, the objective, the clock and team assignment, all shared via presence.
const NET = {
  room: null, status: 'connecting', lobbyPeers: [], arena: null, arenaName: '', myPeer: null,
  seq: 0, shots: [], botShots: [], lastSeen: {}, remotes: new Map(), hostCache: null, epoch: 0, pubT: 0, joinedAt: 0,
  async init() {
    try {
      if (!window.claude || typeof window.claude.use !== 'function') { this.status = 'offline'; UI.netChanged(); return; }
      const room = await window.claude.use('room');
      if (!room) { this.status = 'offline'; UI.netChanged(); return; }
      this.room = room; this.status = 'online';
      room.onPeers(ch => { this.lobbyPeers = ch.peers; UI.netChanged(); }, () => { this.status = 'offline'; UI.netChanged(); });
      this.lobbyPresence();
      UI.netChanged();
    } catch (e) { this.status = 'offline'; UI.netChanged(); }
  },
  lobbyPresence() { if (!this.room) return; const s = SAVE.d; this.room.presence({ nm: s.name.slice(0, 16), b: BY_ID[s.sel].idx, a: this.arenaName || '', g: s.glory | 0 }).catch(() => { }); },
  arenaCounts() { const c = {}; for (const p of this.lobbyPeers) { const a = p.presence && p.presence.a; if (typeof a === 'string' && a) c[a] = (c[a] || 0) + 1; } return c; },
  pickArena(mode) {
    const c = this.arenaCounts(); let best = null, bn = -1;
    for (let i = 1; i <= 3; i++) { const n = `arena-${mode}-${i}`, k = c[n] || 0; if (k < 6 && k > bn) { bn = k; best = n; } }
    return best || `arena-${mode}-1`;
  },
  async join(mode, name) {
    if (!this.room) return false;
    try { this.arena = await this.room.join(name); } catch (e) { return false; }
    this.arenaName = name; this.mode = mode; this.remotes = new Map(); this.lastSeen = {}; this.shots = []; this.botShots = []; this.hostCache = null; this.joinedAt = performance.now();
    this.waiting = true; this.lobbyPresence();
    this.arena.onPeers(() => { }, () => { if (G.on && G.net) { UI.toast('Connection to arena lost'); } });
    return true;
  },
  async leave() {
    const a = this.arena; this.arena = null; this.arenaName = ''; this.lobbyPresence();
    if (a) try { await a.leave(); } catch (e) { }
  },
  peers() { return this.arena ? this.arena.peers().filter(p => p.kind === 'viewer' && p.presence && p.presence.v === 1) : []; },
  meP() { return this.arena ? this.arena.peers().find(p => p.isMe && p.sameTab) : null; },
  hostPeer() {
    const ps = this.peers(); if (!ps.length) return null;
    // a host that is already publishing state keeps it; else lowest label
    const withH = ps.filter(p => p.presence.H && p.presence.H.ep != null).sort((a, b) => a.peer < b.peer ? -1 : 1);
    if (withH.length) return withH[0];
    return ps.slice().sort((a, b) => a.peer < b.peer ? -1 : 1)[0];
  },
  // ---------- match setup ----------
  setupMatch(sp) {
    this.sp = sp; const cfg = G.cfg; const mp = this.meP(); this.myPeer = mp ? mp.peer : 'me' + Math.random();
    G.me = mkBrawler(cfg.def, { id: 'p:' + this.myPeer, team: 0, lvl: cfg.lvl, lo: cfg.lo, skin: cfg.skin, x: sp[0][1].x, y: sp[0][1].y, name: cfg.name, local: true });
    G.ents.push(G.me); G.me.pending = true; G.me.alive = false; G.me.rsp = 0;
    this.botSeq = {}; this.bots = []; this.tm = {}; this.slot = {};
    G.host = false;
  },
  decideHost(first) {
    const hp = this.hostPeer(); const meP = this.meP();
    const amHost = !hp || (meP && hp.peer === meP.peer);
    if (amHost && !G.host) {
      G.host = true;
      const H = this.hostCache;
      if (H && H.ph === 'play') { G.time = H.tl; G.score = H.sc || [0, 0]; G.prog = H.pr || [0, 0]; this.tm = Object.assign({}, H.tm); this.slot = Object.assign({}, H.sl); this.epoch = H.ep; }
      else { this.epoch = (H ? H.ep : 0) + 1; G.time = MODES[G.mode].t; G.score = [0, 0]; G.prog = [0, 0]; this.tm = {}; this.slot = {}; G.over = false; }
      // remove remote bot ghosts and spawn real bots
      G.ents = G.ents.filter(e => !e.netBot); this.bots = [];
      this.assignTeams(); this.fillBots();
      if (G.mode === 'rush' && H && H.co) G.picks = H.co.map(c => ({ k: 'core', x: c[1], y: c[2], vx: 0, vy: 0, t: 1, id: c[0] }));
      this.applyMyTeam();
    }
  },
  assignTeams() {
    const ps = this.peers(); const meP = this.meP(); const ids = ps.map(p => p.peer); if (meP && !ids.includes(meP.peer)) ids.push(meP.peer);
    for (const k of Object.keys(this.tm)) if (!ids.includes(k)) { delete this.tm[k]; delete this.slot[k]; }
    for (const id of ids.sort()) if (this.tm[id] == null) {
      const n0 = Object.values(this.tm).filter(t => t === 0).length, n1 = Object.values(this.tm).filter(t => t === 1).length;
      const t = n0 <= n1 ? 0 : 1; this.tm[id] = t;
      const used = Object.keys(this.slot).filter(k => this.tm[k] === t).map(k => this.slot[k]); let s = 1; for (const c of [1, 0, 2, 3, 4, 5]) if (!used.includes(c)) { s = c; break; } this.slot[id] = s;
    }
  },
  fillBots() {
    const cnt = [0, 0]; for (const k of Object.keys(this.tm)) cnt[this.tm[k]]++;
    for (const t of [0, 1]) {
      let mine = this.bots.filter(b => b.team === t);
      while (mine.length + cnt[t] > 3 && mine.length) { const b = mine.pop(); b.alive = false; G.ents = G.ents.filter(e => e !== b); this.bots = this.bots.filter(x => x !== b); }
      const usedSlots = Object.keys(this.slot).filter(k => this.tm[k] === t).map(k => this.slot[k]).concat(mine.map(b => b.slotN));
      while (mine.length + cnt[t] < 3) {
        let s = 0; for (const c of [0, 2, 1]) if (!usedSlots.includes(c)) { s = c; break; } usedSlots.push(s);
        const pool = BRAWLERS; const d = pool[(Math.random() * pool.length) | 0]; const lvl = clamp(botLevelFor(SAVE.d.glory) + 1, 1, 11);
        const pt = this.sp[t][s % 3]; const nm = BOT_NAMES[(Math.random() * BOT_NAMES.length) | 0] + ' [BOT]';
        const b = mkBrawler(d, { id: 'b:' + this.epoch + ':' + (G.uid++), team: t, lvl, x: pt.x, y: pt.y, name: nm, lo: { tech: d.tech[0], trait: d.tr[0], mods: ['plating'], od: 1 } });
        b.bot = mkAI(b, botSkill(SAVE.d.glory, 0.5)); b.slotN = s; b.hostBot = true; b.st.spawnProt = 2;
        G.ents.push(b); this.bots.push(b); mine.push(b);
      }
    }
  },
  applyMyTeam() {
    const me = G.me; const H = G.host ? { tm: this.tm, sl: this.slot } : this.hostCache; if (!H || !H.tm) return;
    const t = H.tm[this.myPeer], s = H.sl[this.myPeer]; if (t == null) return;
    const pt = this.sp[t][(s == null ? 1 : s) % 3];
    if (me.pending || me.team !== t) { me.team = t; me.spawn = { x: pt.x, y: pt.y }; me.pending = false; respawn(me); me.st.spawnProt = 3; CAM.x = me.x; CAM.y = me.y; this.waiting = false; }
    for (const e of G.ents) if (e.remote && H.tm[e.peer] != null) e.team = H.tm[e.peer];
  },
  // ---------- outgoing ----------
  shot(e, ang, dist, seed, kind) {
    const rec = [0, Math.round(ang * 1000), Math.round(dist || 0), seed | 0, kind];
    if (e.local) { rec[0] = ++this.seq; this.shots.push({ r: rec, t: G.t }); }
    else if (G.host && e.hostBot) { this.botSeq[e.id] = (this.botSeq[e.id] || 0) + 1; rec[0] = this.botSeq[e.id]; this.botShots.push({ id: e.id, r: rec, t: G.t }); }
  },
  matchOver(win) { this.endWin = win; this.publish(true); },
  publish(force) {
    if (!this.arena) return;
    const me = G.me, s = SAVE.d;
    this.shots = this.shots.filter(x => G.t - x.t < 1.2).slice(-8);
    const st = (me.st.shield > 0 ? 1 : 0) | (me.st.cloak > 0 ? 2 : 0) | (me.st.stun > 0 ? 4 : 0) | (me.st.slow > 0 ? 8 : 0) | (me.st.bubble > 0 ? 16 : 0) | (me.st.buff > 0 ? 32 : 0) | (me.odT > 0 ? 64 : 0) | (me.st.spawnProt > 0 ? 128 : 0);
    const P = {
      v: 1, nm: s.name.slice(0, 16), b: me.def.idx, lv: me.lvl, sk: me.skin, tc: me.tech || '', od: me.hasOD ? 1 : 0,
      p: [Math.round(me.x), Math.round(me.y), Math.round(me.aim * 100), Math.ceil(me.hp), me.maxHp, me.alive && !me.pending ? 1 : 0, Math.round(me.vx), Math.round(me.vy), Math.round(me.z || 0)],
      f: st, sh: this.shots.map(x => x.r), dn: G.netDeath || 0, kb: G.killedBy || '', bo: me.bounty, k: me.kills, ch: me.chat ? [me.chat.i, me.chat.n] : 0,
    };
    if (G.host) {
      this.botShots = this.botShots.filter(x => G.t - x.t < 1.2).slice(-16);
      P.H = {
        ep: this.epoch, m: G.mode, tl: Math.round(G.time * 10) / 10, sc: G.score, pr: G.prog.map(v => Math.round(v * 10) / 10), ph: G.over ? 'end' : 'play', w: G.over ? this.endWin : null,
        ho: G.hold ? [G.hold.team, Math.round(G.hold.t * 10) / 10] : null, zs: G.zoneState, tm: this.tm, sl: this.slot,
        bt: this.bots.map(b => [b.id, b.def.idx, Math.round(b.x), Math.round(b.y), Math.round(b.aim * 100), Math.ceil(b.hp), b.maxHp, b.alive ? 1 : 0, b.team, b.lvl, b.skin, b.cores, b.bounty, b.name, b.lastKiller || '', Math.round(b.vx), Math.round(b.vy), Math.round(b.z || 0)]),
        bs: this.botShots.map(x => [x.id].concat(x.r)),
        co: G.mode === 'rush' ? G.picks.filter(p => p.k === 'core').slice(0, 30).map(p => [p.id, Math.round(p.x), Math.round(p.y)]) : null,
        pc: G.mode === 'rush' ? Object.fromEntries(G.ents.filter(e => e.remote).map(e => [e.peer, e.cores])) : null,
      };
      if (G.mode === 'rush') P.H.pc[this.myPeer] = me.cores;
    }
    this.arena.presence(P).catch(() => { });
  },
  // ---------- incoming ----------
  tick(dt) {
    if (!this.arena) return;
    this.pubT -= dt; if (this.pubT <= 0) { this.pubT = 1 / 15; this.publish(); }
    if (!G.host) { if (performance.now() - this.joinedAt > 1600) this.decideHost(); } else if (Math.random() < dt * 2) { this.assignTeams(); this.fillBots(); }
    const ps = this.peers(); const meP = this.meP(); const seen = new Set();
    const hp = this.hostPeer();
    if (hp && (!meP || hp.peer !== meP.peer) && hp.presence.H) {
      const H = hp.presence.H; this.hostCache = H;
      if (G.host) { G.host = false; G.ents = G.ents.filter(e => !e.hostBot); this.bots = []; } // another host already established
      this.applyHost(H, dt);
    }
    for (const p of ps) {
      if (meP && p.peer === meP.peer) continue; seen.add(p.peer);
      this.applyRemote(p, dt);
    }
    for (const [peer, e] of this.remotes) if (!seen.has(peer)) { e.alive = false; G.ents = G.ents.filter(x => x !== e); this.remotes.delete(peer); pushFeed(null, { name: e.name + ' left', team: -1 }); }
    if (G.me.pending) { if (G.host) { this.assignTeams(); this.applyMyTeam(); } else this.applyMyTeam(); }
  },
  applyRemote(p, dt) {
    const P = p.presence; if (!Array.isArray(P.p)) return;
    let e = this.remotes.get(p.peer);
    const def = BRAWLERS[P.b | 0] || BRAWLERS[0];
    if (!e || e.def !== def) {
      if (e) G.ents = G.ents.filter(x => x !== e);
      e = mkBrawler(def, { id: 'p:' + p.peer, team: 1, lvl: clamp(P.lv | 0, 1, 11), skin: clamp(P.sk | 0, 0, SKINS.length - 1), name: String(P.nm || 'Pilot').slice(0, 16), x: P.p[0], y: P.p[1], auth: false, remote: true, peer: p.peer, lo: { tech: TECH[P.tc] ? P.tc : null, od: P.od } });
      e.lastDn = P.dn | 0; this.remotes.set(p.peer, e); G.ents.push(e); this.lastSeen[p.peer] = Math.max(0, ...(P.sh || []).map(r => r[0] | 0), 0);
      const H = G.host ? { tm: this.tm } : this.hostCache; if (H && H.tm && H.tm[p.peer] != null) e.team = H.tm[p.peer];
    }
    const H = G.host ? { tm: this.tm } : this.hostCache; if (H && H.tm && H.tm[p.peer] != null) e.team = H.tm[p.peer];
    this.syncEnt(e, P.p, dt);
    const f = P.f | 0; e.st.shield = f & 1 ? 0.2 : 0; e.st.cloak = f & 2 ? 0.2 : 0; e.st.stun = f & 4 ? 0.2 : 0; e.st.slow = f & 8 ? 0.2 : 0; e.st.bubble = f & 16 ? 1 : 0; e.st.bubbleT = f & 16 ? 0.2 : 0; e.st.buff = f & 32 ? 0.2 : 0; e.odT = f & 64 ? 0.2 : 0; e.st.spawnProt = f & 128 ? 0.2 : 0;
    e.bounty = clamp(P.bo | 0, 0, 9); e.kills = P.k | 0;
    if (Array.isArray(P.ch) && (P.ch[1] | 0) !== (e.chatN | 0)) { e.chatN = P.ch[1] | 0; if (e.chatN) e.chat = { i: clamp(P.ch[0] | 0, 0, QC.length - 1), t: G.t, n: e.chatN }; }
    // shots
    const last = this.lastSeen[p.peer] || 0; let mx = last;
    for (const r of (Array.isArray(P.sh) ? P.sh : [])) { if (!Array.isArray(r)) continue; const sq = r[0] | 0; if (sq <= last) continue; mx = Math.max(mx, sq); this.replay(e, r); }
    this.lastSeen[p.peer] = mx;
    // deaths
    const dn = P.dn | 0;
    if (dn > (e.lastDn || 0)) {
      e.lastDn = dn; const kid = String(P.kb || '');
      explosion(e.x, e.y - 20, palOf(e.def, e.skin).c1, 70); AU.play('explode', 0.8, 0.5 * soundFalloff(e));
      const killer = G.ents.find(x => x.id === kid);
      if (killer === G.me) { G.me.kills++; G.me.bounty = Math.min(7, G.me.bounty + 1); AU.play('kill'); koPopup(); }
      pushFeed(killer || null, e);
      if (G.host) this.hostRemoteDied(e, killer);
    }
    if (G.mode === 'rush' && !G.host && this.hostCache && this.hostCache.pc) e.cores = this.hostCache.pc[p.peer] | 0;
  },
  syncEnt(e, a, dt) {
    const alive = !!a[5];
    if (alive && !e.alive) { e.alive = true; e.x = a[0]; e.y = a[1]; flash(e.x, e.y - 30, '#7dffef', 100, 0.4); }
    e.alive = alive;
    e.tx = a[0]; e.ty = a[1]; e.vx = a[6] || 0; e.vy = a[7] || 0; e.z = a[8] || 0;
    const d = Math.hypot(e.tx - e.x, e.ty - e.y);
    if (d > 260) { e.x = e.tx; e.y = e.ty; } else { const k = Math.min(1, dt * 14); e.x += (e.tx - e.x) * k + e.vx * dt * 0.5; e.y += (e.ty - e.y) * k + e.vy * dt * 0.5; }
    e.aim = (a[2] | 0) / 100; e.hp = Math.max(0, a[3] | 0); e.maxHp = Math.max(1, a[4] | 0); e.mv = Math.min(1, Math.hypot(e.vx, e.vy) / 120);
  },
  replay(e, r) {
    const a = (r[1] | 0) / 1000, d = r[2] | 0, seed = r[3] | 0, k = r[4] | 0;
    if (!e.alive) return;
    if (k === 0) { e.fire = 1; e.lastAtk = G.t; e.revealT = 1; fireAtk(e, a, d, seed); }
    else if (k === 1) { castSuper(e, a, d, seed, e.odT > 0); e.dash = null; e.leap = null; }
    else if (k === 2 && e.tech) { if (['blink', 'heal', 'reload', 'surge', 'haste', 'shield'].includes(e.tech)) { ring(e.x, e.y - 20, palOf(e.def, e.skin).c2, 70, 0.35, 4); } else applyTech(e, a); }
    else if (k === 3) { ring(e.x, e.y, '#ffffff', 200, 0.6, 12); AU.play('od'); }
  },
  applyHost(H, dt) {
    if (H.ep !== this.epoch) {
      // new match epoch from host: reset scores
      if (this.epoch && H.ph === 'play' && G.over) return;
      this.epoch = H.ep;
    }
    if (H.ph === 'end' && !G.over) { if (this.waiting) return; G.score = H.sc || G.score; endMatch(H.w == null ? -1 : H.w); return; }
    G.time = typeof H.tl === 'number' ? H.tl : G.time; G.score = Array.isArray(H.sc) ? H.sc : G.score; G.prog = Array.isArray(H.pr) ? H.pr : G.prog;
    G.hold = Array.isArray(H.ho) ? { team: H.ho[0], t: H.ho[1] } : null; G.zoneState = H.zs;
    this.applyMyTeam();
    // bots
    const ids = new Set();
    for (const b of (Array.isArray(H.bt) ? H.bt : [])) {
      if (!Array.isArray(b)) continue; const id = String(b[0]); ids.add(id);
      let e = G.ents.find(x => x.id === id);
      const def = BRAWLERS[b[1] | 0] || BRAWLERS[0];
      if (!e) { e = mkBrawler(def, { id, team: b[8] | 0, lvl: clamp(b[9] | 0, 1, 11), skin: clamp(b[10] | 0, 0, SKINS.length - 1), name: String(b[13] || 'Bot').slice(0, 22), x: b[2], y: b[3], auth: false }); e.netBot = true; e.alive = !!b[7]; G.ents.push(e); }
      const wasAlive = e.alive;
      this.syncEnt(e, [b[2], b[3], b[4], b[5], b[6], b[7], b[15], b[16], b[17]], dt);
      e.cores = b[11] | 0; e.bounty = b[12] | 0;
      if (wasAlive && !e.alive) { explosion(e.x, e.y - 20, palOf(e.def, e.skin).c1, 70); AU.play('explode', 0.8, 0.5 * soundFalloff(e)); const killer = G.ents.find(x => x.id === String(b[14])); if (killer === G.me) { G.me.kills++; G.me.bounty = Math.min(7, G.me.bounty + 1); AU.play('kill'); } pushFeed(killer || null, e); }
    }
    for (const e of G.ents.filter(x => x.netBot && !ids.has(x.id))) G.ents.splice(G.ents.indexOf(e), 1);
    // bot shots
    for (const r of (Array.isArray(H.bs) ? H.bs : [])) {
      if (!Array.isArray(r)) continue; const id = String(r[0]); const sq = r[1] | 0; const k = 'bot' + id;
      if (sq <= (this.lastSeen[k] || 0)) continue; this.lastSeen[k] = sq;
      const e = G.ents.find(x => x.id === id); if (e) this.replay(e, r.slice(1));
    }
    // cores
    if (G.mode === 'rush' && Array.isArray(H.co)) {
      const cur = new Map(G.picks.map(p => [p.id, p]));
      G.picks = H.co.filter(Array.isArray).map(c => { const p = cur.get(c[0]) || { k: 'core', x: c[1], y: c[2], vx: 0, vy: 0, t: 1, id: c[0] }; p.x = lerp(p.x, c[1], 0.3); p.y = lerp(p.y, c[2], 0.3); return p; });
      if (H.pc && H.pc[this.myPeer] != null) { const n = H.pc[this.myPeer] | 0; if (n > G.me.cores) AU.play('pickup'); G.me.cores = n; }
    }
  },
  hostRemoteDied(e, killer) {
    if (G.mode === 'hunt' && killer) G.score[killer.team] += e.bounty || 2;
    if (G.mode === 'rush' && e.cores > 0) { for (let i = 0; i < e.cores; i++) { const a = Math.random() * TAU; G.picks.push({ k: 'core', x: e.x, y: e.y, vx: Math.cos(a) * rnd(100, 260), vy: Math.sin(a) * rnd(100, 260), t: 0, id: G.uid++ }); } e.cores = 0; }
  },
};
