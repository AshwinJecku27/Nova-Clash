// ===================== ONLINE MULTIPLAYER (room presence) =====================
// Each client is authoritative for its own pilot. One peer hosts: it runs the bots, the objective,
// the clock, team seats and (in co-op raids) the Titan, all shared through presence.
// Remote motion uses timestamped snapshot interpolation, so other pilots glide smoothly even when
// packets arrive in uneven bursts. Arenas reconnect by themselves if the link drops.
const ONLINE_MODES = ['hunt', 'rush', 'uplink', 'skirmish', 'raid'];
const ARENA_CAP = { hunt: 6, rush: 6, uplink: 6, skirmish: 6, raid: 3 };
const fin = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
const NET = {
  room: null, status: 'connecting', lobbyPeers: [], arena: null, arenaName: '', lastArena: '', myPeer: null,
  seq: 0, shots: [], botShots: [], lastSeen: {}, remotes: new Map(), hostCache: null, epoch: 0, hn: 0, pubT: 0, joinedAt: 0,
  clk: {}, rx: {}, conn: true, rejoinT: 0, rejoinN: 0, bossSeq: 0, bossEvs: [], lastBossEv: 0, ping: 0,
  via: '',
  // Transport: the public relay first (works on any site, any device); inside claude.ai the built-in
  // room is the fallback when the relay can't be reached. ?net=room / ?net=relay force one, and
  // ?relay=wss://a,wss://b points at your own brokers.
  async init() {
    const q = new URLSearchParams(location.search), want = q.get('net');
    const urls = RELAY.urls();
    const hasClaude = !!(window.claude && typeof window.claude.use === 'function');
    let room = null;
    try {
      if (want !== 'room' && typeof WebSocket !== 'undefined') {
        room = await RELAY.open(urls, hasClaude ? 3500 : 6000);
        if (room) this.via = 'relay';
      }
      if (!room && hasClaude && want !== 'relay') { room = await window.claude.use('room'); if (room) this.via = 'claude'; }
    } catch (e) { room = null; }
    if (!room) {
      if (want === 'room' || typeof WebSocket === 'undefined') { this.status = 'offline'; UI.netChanged(); return; }
      // keep trying the relay quietly; attach as soon as any broker answers
      this.status = 'connecting'; UI.netChanged();
      RELAY.onConnection(u => { if (u && !this.room) { this.via = 'relay'; this.attach(RELAY.open(urls)); } });
      return;
    }
    this.attach(room);
  },
  async attach(room) {
    room = await room; if (!room || this.room) return;
    this.room = room; this.status = 'online';
    room.onPeers(ch => { this.lobbyPeers = ch.peers; SOC.sync(); UI.netChanged(); }, () => { this.status = 'offline'; UI.netChanged(); });
    if (typeof room.onConnection === 'function') room.onConnection(up => { this.status = up ? 'online' : 'connecting'; UI.netChanged(); });
    if (this.via === 'relay') addEventListener('pagehide', () => RELAY.bye());
    this.lobbyPresence();
    UI.netChanged();
  },
  lobbyPresence() { SOC.dirty(); if (!this.room) return; const s = SAVE.d; this.room.presence(Object.assign({ nm: s.name.slice(0, 16), b: BY_ID[s.sel].idx, sk: SAVE.pilot(s.sel).skin | 0, a: this.arenaName || '', g: SAVE.glory() | 0 }, SOC.pres())).catch(() => { }); },
  // 0 in base, 1 in an online match, 2 in a solo match
  myStatus() { return G.on && !G.over ? (G.net ? 1 : 2) : 0; },
  arenaCounts() { const c = {}; for (const p of this.lobbyPeers) { const a = p.presence && p.presence.a; if (typeof a === 'string' && a) c[a] = (c[a] || 0) + 1; } return c; },
  // private squads: friends who type the same code get their own set of arenas
  code: '',
  aname(mode, i) { return `arena-${mode}-${i}` + (this.code ? '-p-' + this.code : ''); },
  label(a) { a = String(a || ''); const pv = a.includes('-p-'); return a.replace(/-p-.*$/, '').replace('arena-', '').replace(/-/g, ' ') + (pv ? ' · private' : ''); },
  cap(mode) { return ARENA_CAP[mode] || 6; },
  pickArena(mode) {
    const c = this.arenaCounts(), cap = this.cap(mode); let best = null, bn = -1;
    for (let i = 1; i <= 3; i++) { const n = this.aname(mode, i), k = c[n] || 0; if (k < cap && k > bn) { bn = k; best = n; } }
    return best || this.aname(mode, 1);
  },
  // a whole party needs an arena where it can sit together on one team
  pickFor(mode, ps) {
    if (ps <= 1) return this.pickArena(mode);
    const c = this.arenaCounts(), cap = this.cap(mode), raid = mode === 'raid'; let best = null, bn = -1;
    for (let i = 1; i <= 6; i++) { const n = this.aname(mode, i), k = c[n] || 0; const ok = raid ? k + ps <= cap : ps >= 3 ? k === 0 : k <= 3; if (ok && k > bn) { bn = k; best = n; } }
    return best || this.aname(mode, 6);
  },
  async join(mode, name) {
    if (!this.room) return false;
    if (this.arena) await this.leave();
    try { this.arena = await this.room.join(name); } catch (e) { return false; }
    this.arenaName = name; this.lastArena = name; this.mode = mode; this.remotes = new Map(); this.lastSeen = {}; this.shots = []; this.botShots = []; this.hits = []; this.lastHit = {}; this.hk = {}; this.myTrail = []; this.hitStats = { sent: 0, got: 0, bad: 0 }; this.hostCache = null; this.joinedAt = performance.now();
    this.clk = {}; this.rx = {}; this.bossEvs = []; this.lastBossEv = 0; this.hn = 0; this.conn = true; this.rejoinN = 0; this.rejoinT = 0;
    this.waiting = true; this.lobbyPresence(); this.watch(this.arena);
    return true;
  },
  watch(a) {
    a.onPeers(() => { }, err => {
      if (a !== this.arena) return;
      const code = err && err.code;
      if (code === 'not_permitted') { this.conn = false; if (G.on && G.net) UI.toast('This arena is no longer available'); return; }
      this.conn = false; this.rejoinT = Math.min(8, 0.8 * Math.pow(1.7, this.rejoinN++));
    });
    if (typeof a.onConnection === 'function') a.onConnection(up => { if (a === this.arena) this.conn = !!up; });
  },
  async rejoin() {
    const name = this.arenaName; if (!this.room || !name) return;
    this.rejoinT = -1;
    try { const a = await this.room.join(name); if (this.arenaName !== name) { try { a.leave(); } catch (e) { } return; } this.arena = a; this.conn = true; this.rejoinT = 0; this.rejoinN = 0; this.watch(a); this.publish(true); UI.toast('Reconnected to the arena'); }
    catch (e) { this.rejoinT = Math.min(8, 0.8 * Math.pow(1.7, this.rejoinN++)); }
  },
  async leave() {
    if (this.remotes.size) { SOC.met([...this.remotes.values()].filter(e => e.uid).map(e => ({ u: e.uid, n: e.name, b: e.def.idx, sk: e.skin, m: this.mode }))); SAVE.save(); }
    const a = this.arena; this.arena = null; this.arenaName = ''; this.lobbyPresence();
    if (a) try { await a.leave(); } catch (e) { }
  },
  peers() { return this.arena ? this.arena.peers().filter(p => p.kind === 'viewer' && p.presence && p.presence.v === 1) : []; },
  meP() { return this.arena ? this.arena.peers().find(p => p.isMe && p.sameTab) : null; },
  // a peer is fresh while its timestamp keeps moving (a backgrounded or crashed tab goes stale)
  fresh(p) { if (p.isMe && p.sameTab) return true; const r = this.rx[p.peer]; return !r || performance.now() - r.at < 3500; },
  hostPeer() {
    const ps = this.peers(); if (!ps.length) return null;
    // the newest host term among live peers wins (ties: lowest label); else the lowest label hosts
    // a term claimed while cut off from everyone ('solo') never outranks a host that kept its players: a peer that
    // drops and reconnects hands the match back instead of yanking host away from the stable connection
    const withH = ps.filter(p => p.presence.H && p.presence.H.ep != null && this.fresh(p)).sort((a, b) => ((a.presence.H.so ? 1 : 0) - (b.presence.H.so ? 1 : 0)) || (a.presence.H.so ? fin(a.presence.H.hn) - fin(b.presence.H.hn) : fin(b.presence.H.hn) - fin(a.presence.H.hn)) || (a.peer < b.peer ? -1 : 1));
    if (withH.length) return withH[0];
    const live = ps.filter(p => this.fresh(p)); return (live.length ? live : ps).slice().sort((a, b) => a.peer < b.peer ? -1 : 1)[0];
  },
  // ---------- clocks & snapshot interpolation ----------
  // Every presence carries the sender's clock (t). Per sender we keep the smallest observed
  // (receive - send) gap as the clock offset and the spread above it as jitter, then render remote
  // things slightly in the past so there is always a pair of snapshots to blend between.
  noteClock(peer, t) {
    const now = performance.now(); let c = this.clk[peer];
    if (!c) c = this.clk[peer] = { lag: [], off: now - t, jit: 30, delay: 100, last: -1 };
    if (t === c.last) return false; c.last = t;
    const lag = now - t; c.lag.push(lag); if (c.lag.length > 40) c.lag.shift();
    c.off = Math.min(...c.lag);
    const mean = c.lag.reduce((a, b) => a + b, 0) / c.lag.length; c.jit = lerp(c.jit, mean - c.off, 0.2);
    c.delay = clamp(70 + c.jit * 1.6, 70, 240);
    this.rx[peer] = { at: now };
    return true;
  },
  pushSnap(e, peer, t, x, y, vx, vy, z, aim) {
    const c = this.clk[peer]; if (!c) return; const lt = t + c.off; const nb = e.nb || (e.nb = []);
    const last = nb[nb.length - 1];
    if (last && lt <= last.t) return;
    if (last && Math.hypot(x - last.x, y - last.y) > 300) nb.length = 0; // teleport / respawn: no blending across it
    nb.push({ t: lt, x, y, vx, vy, z, aim }); if (nb.length > 16) nb.shift();
    e.nbPeer = peer;
  },
  interp(e) {
    const nb = e.nb; if (!nb || !nb.length) return;
    const c = this.clk[e.nbPeer]; const rt = performance.now() - (c ? c.delay : 100);
    let x, y, aim = nb[nb.length - 1].aim, z = nb[nb.length - 1].z;
    if (rt <= nb[0].t) { x = nb[0].x; y = nb[0].y; }
    else {
      let i = nb.length - 1; while (i > 0 && nb[i - 1].t > rt) i--;
      const b = nb[i], a = nb[i - 1];
      if (a && rt <= b.t) { const f = clamp((rt - a.t) / Math.max(1, b.t - a.t), 0, 1); x = lerp(a.x, b.x, f); y = lerp(a.y, b.y, f); z = lerp(a.z, b.z, f); const da = Math.atan2(Math.sin(b.aim - a.aim), Math.cos(b.aim - a.aim)); aim = a.aim + da * f; }
      else { const ex = Math.min(0.2, (rt - b.t) / 1000); x = b.x + b.vx * ex; y = b.y + b.vy * ex; z = b.z; } // brief extrapolation when packets are late
    }
    if (Math.hypot(x - e.x, y - e.y) > 260) { e.x = x; e.y = y; } else { e.x = lerp(e.x, x, 0.6); e.y = lerp(e.y, y, 0.6); }
    if (!solidAt(e.x, e.y) || solidAt(x, y)) { /* keep */ }
    e.z = z; e.aim = aim; const s = nb[nb.length - 1]; e.vx = s.vx; e.vy = s.vy; e.mv = Math.min(1, Math.hypot(e.vx, e.vy) / 120);
  },
  // ---------- match setup ----------
  setupMatch(sp) {
    this.sp = sp; const cfg = G.cfg; const mp = this.meP(); this.myPeer = mp ? mp.peer : 'me' + Math.random();
    G.me = mkBrawler(cfg.def, { id: 'p:' + this.myPeer, team: 0, lvl: cfg.lvl, lo: cfg.lo, skin: cfg.skin, x: sp[0][1].x, y: sp[0][1].y, name: cfg.name, local: true });
    G.ents.push(G.me); G.me.pending = true; G.me.alive = false; G.me.rsp = 0;
    this.botSeq = {}; this.bots = []; this.tm = {}; this.slot = {}; this.tier = cfg.tier || 0;
    G.host = false;
  },
  raid() { return G.mode === 'raid'; },
  decideHost() {
    const hp = this.hostPeer(); const meP = this.meP();
    const amHost = !hp || (meP && hp.peer === meP.peer);
    if (amHost && !G.host) {
      G.host = true;
      const H = this.hostCache && this.hostCache.ep != null ? this.hostCache : null;
      this.hn = (H ? fin(H.hn) : 0) + 1; this.solo = !this.conn || !this.peers().some(p => p.peer !== (meP && meP.peer) && this.fresh(p));
      if (H && H.ph === 'play') { G.time = fin(H.tl, G.time); G.score = Array.isArray(H.sc) ? H.sc.slice(0, 2) : [0, 0]; G.prog = Array.isArray(H.pr) ? H.pr.slice(0, 2) : [0, 0]; this.tm = Object.assign({}, H.tm); this.slot = Object.assign({}, H.sl); this.epoch = H.ep; }
      else { this.epoch = (H ? fin(H.ep) : 0) + 1; G.time = MODES[G.mode].t; G.score = [0, 0]; G.prog = [0, 0]; this.tm = {}; this.slot = {}; G.over = false; if (G.boss) { G.ents = G.ents.filter(e => e !== G.boss); G.boss = null; } }
      // remote bot ghosts become real bots under this host
      G.ents = G.ents.filter(e => !e.netBot); this.bots = [];
      this.assignTeams(); this.fillBots();
      if (this.raid()) this.hostBoss(H && H.ph === 'play' ? H : null);
      if (G.mode === 'rush' && H && Array.isArray(H.co)) G.picks = H.co.filter(Array.isArray).map(c => ({ k: 'core', x: fin(c[1]), y: fin(c[2]), vx: 0, vy: 0, t: 1, id: c[0] }));
      this.applyMyTeam();
    }
  },
  hostBoss(H) {
    const m = G.map, bo = H && Array.isArray(H.bo) ? H.bo : null;
    if (bo && !bo[7]) return; // already beaten
    if (!G.boss) { const tier = bo ? clamp(fin(bo[6]) | 0, 0, 40) : this.tier; G.boss = mkTitan(m.W * T / 2, (m.H / 2 - 3) * T + 32, tier); G.ents.push(G.boss); G.mapName = TITANS[tier % TITANS.length].n + ' · ' + MAP_NAMES.raid[0]; }
    const b = G.boss; b.auth = true; b.nb = null;
    if (bo) { b.hp = clamp(fin(bo[2], b.hp), 1, b.maxHp); b.phase = clamp(fin(bo[4], 1) | 0, 1, 3); }
    b.atkT = Math.max(b.atkT, 1.5);
  },
  stepDown() {
    this.solo = false; this.compT = 0;
    G.host = false; G.ents = G.ents.filter(e => !e.hostBot && !(e.minion && !e.netBot)); this.bots = [];
    if (G.boss) { G.boss.auth = false; G.boss.tq.length = 0; }
  },
  assignTeams() {
    const ps = this.peers().filter(p => this.fresh(p)); const meP = this.meP(); const ids = ps.map(p => p.peer); if (meP && !ids.includes(meP.peer)) ids.push(meP.peer);
    for (const k of Object.keys(this.tm)) if (!ids.includes(k)) { delete this.tm[k]; delete this.slot[k]; }
    // party members share a team: the first one to arrive picks a side with room for the whole party
    const pres = id => { const p = ps.find(q => q.peer === id) || (meP && meP.peer === id ? meP : null); return (p && p.presence) || {}; };
    const humans = t => Object.values(this.tm).filter(x => x === t).length;
    for (const id of ids.sort()) if (this.tm[id] == null) {
      const P = pres(id), pt = typeof P.pt === 'string' && P.pt ? P.pt : '';
      let t;
      if (this.raid()) t = 0;
      else {
        const mate = pt ? Object.keys(this.tm).find(k => pres(k).pt === pt) : null;
        if (mate != null && humans(this.tm[mate]) < 3) t = this.tm[mate];
        else {
          const need = pt ? clamp(P.ps | 0, 1, 3) : 1, f0 = 3 - humans(0), f1 = 3 - humans(1);
          if (need > 1 && f0 >= need && f1 < need) t = 0; else if (need > 1 && f1 >= need && f0 < need) t = 1; else t = humans(0) <= humans(1) ? 0 : 1;
        }
      }
      this.tm[id] = t;
      const used = Object.keys(this.slot).filter(k => this.tm[k] === t).map(k => this.slot[k]); let s = 1; for (const c of [1, 0, 2, 3, 4, 5]) if (!used.includes(c)) { s = c; break; } this.slot[id] = s;
    }
  },
  fillBots() {
    const cnt = [0, 0]; for (const k of Object.keys(this.tm)) cnt[this.tm[k]]++;
    const raid = this.raid();
    for (const t of raid ? [0] : [0, 1]) {
      let mine = this.bots.filter(b => b.team === t);
      while (mine.length + cnt[t] > 3 && mine.length) { const b = mine.pop(); b.alive = false; G.ents = G.ents.filter(e => e !== b); this.bots = this.bots.filter(x => x !== b); }
      const usedSlots = Object.keys(this.slot).filter(k => this.tm[k] === t).map(k => this.slot[k]).concat(mine.map(b => b.slotN));
      while (mine.length + cnt[t] < 3) {
        let s = 0; for (const c of [0, 2, 1]) if (!usedSlots.includes(c)) { s = c; break; } usedSlots.push(s);
        const pool = raid ? BRAWLERS.filter(b => ['Support', 'Tank', 'Sniper', 'Striker'].includes(b.role)) : BRAWLERS; const d = pool[(Math.random() * pool.length) | 0];
        const lvl = raid ? clamp((G.cfg.lvl || 5) + 1, 1, 11) : clamp(botLevelFor(SAVE.glory()) + 1, 1, 11);
        const pt = this.sp[t][s % 3]; const used = new Set(G.ents.map(e => e.name)); let nm = ''; for (let k = 0; k < 12 && (!nm || used.has(nm)); k++) nm = BOT_NAMES[(Math.random() * BOT_NAMES.length) | 0] + ' [BOT]';
        const b = mkBrawler(d, { id: 'b:' + this.hn + ':' + (G.uid++), team: t, lvl, x: pt.x, y: pt.y, name: nm, lo: { tech: d.tech[0], trait: d.tr[0], mods: ['plating'], od: 1 } });
        b.bot = mkAI(b, raid ? 0.8 : botSkill(SAVE.glory(), 0.5)); b.slotN = s; b.hostBot = true; b.st.spawnProt = 2;
        G.ents.push(b); this.bots.push(b); mine.push(b);
      }
    }
  },
  applyMyTeam() {
    const me = G.me; const H = G.host ? { tm: this.tm, sl: this.slot } : this.hostCache; if (!H || !H.tm) return;
    const t = H.tm[this.myPeer], s = H.sl ? H.sl[this.myPeer] : null; if (t !== 0 && t !== 1) return;
    const pt = this.sp[t][(s == null ? 1 : clamp(s | 0, 0, 5)) % 3];
    if (me.pending || me.team !== t) { me.team = t; me.spawn = { x: pt.x, y: pt.y }; me.pending = false; respawn(me); me.st.spawnProt = 3; CAM.x = me.x; CAM.y = me.y; this.waiting = false; }
    for (const e of G.ents) if (e.remote && (H.tm[e.peer] === 0 || H.tm[e.peer] === 1)) e.team = H.tm[e.peer];
  },
  // ---------- outgoing ----------
  shot(e, ang, dist, seed, kind) {
    const rec = [0, Math.round(ang * 1000), Math.round(dist || 0), seed | 0, kind];
    if (e.local) { rec[0] = ++this.seq; this.shots.push({ r: rec, t: G.t }); this.soon(); }
    else if (G.host && (e.hostBot || e.minion)) { this.botSeq[e.id] = (this.botSeq[e.id] || 0) + 1; rec[0] = this.botSeq[e.id]; this.botShots.push({ id: e.id, r: rec, t: G.t }); }
  },
  // ---------- hit claims (the shooter's screen decides) ----------
  // [seq, target id, damage after the shooter's bonuses, effects, target x, target y]
  hits: [], hseq: 0, lastHit: {}, hk: {}, myTrail: [], lastPub: 0, hitStats: { sent: 0, got: 0, bad: 0 },
  hit(t, d, src, o) {
    if (!this.arena || !t || !t.id || d <= 0 && !o.stun && !o.kb) return;
    const fx = {};
    if (o.crit) fx.c = 1;
    if (o.burn || src.trait === 'burn') fx.b = 1;
    if (o.slow || src.trait === 'slow') fx.s = [Math.round((o.slow || 0.25) * 100), Math.round((o.slowT || 1) * 100)];
    if (o.stun) fx.st = Math.round(o.stun * 100);
    if (o.kb && t.type === 'b') fx.k = [Math.round(o.kb.x), Math.round(o.kb.y)];
    if (o.reflect) fx.r = 1;
    if (o.fx) { const f = {}; for (const k of ['burn', 'slow', 'slowT', 'mark', 'shock', 'reveal', 'pull', 'exec']) if (typeof o.fx[k] === 'number' && o.fx[k]) f[k] = Math.round(o.fx[k] * 1000) / 1000; if (Object.keys(f).length) fx.f = f; }
    // pellets that land together on one target travel as one claim
    const last = this.hits[this.hits.length - 1];
    if (last && last.tid === t.id && last.t === G.t && !last.sent && Object.keys(fx).length === 0 && Object.keys(last.fx).length === 0) { last.d += d; last.r[2] = last.d; }
    else { const r = [++this.hseq, t.id, d, fx, Math.round(t.x), Math.round(t.y)]; this.hits.push({ r, tid: t.id, d, fx, t: G.t, at: performance.now(), sent: false }); }
    // show the damage on the target's health bar now; the owner's next update confirms it
    if (t.alive) t.hp = Math.max(1, t.hp - d);
    this.hitStats.sent++; this.soon();
  },
  // publish on the next frame (at most ~30 times a second) so hits and shots leave right away
  soon() { this.pubT = Math.min(this.pubT, Math.max(0, 0.033 - (performance.now() - this.lastPub) / 1000)); },
  // the health a target shows here: its owner's latest figure, minus our hits it hasn't counted yet
  predHp(id, hp, ownerP) {
    const ack = this.ackFrom(ownerP); let d = 0;
    for (const h of this.hits) if (h.tid === id && h.r[0] > ack && performance.now() - h.at < 1500) d += h.d;
    return d ? Math.max(1, hp - d) : hp;
  },
  ackFrom(P) { if (!P || !Array.isArray(P.hk)) return 0; for (const r of P.hk) if (Array.isArray(r) && r[0] === this.myPeer) return r[1] | 0; return 0; },
  // claims from one remote shooter against things this machine owns
  applyHits(e, P, peer) {
    const list = Array.isArray(P.hc) ? P.hc.slice(-24) : []; const last = this.lastHit[peer];
    if (last == null) { this.lastHit[peer] = this.hk[peer] = Math.max(0, ...list.map(r => Array.isArray(r) ? r[0] | 0 : 0)); return; } // joined mid-fight: older claims aren't ours to replay
    let mx = last;
    for (const r of list) {
      if (!Array.isArray(r) || r.length < 6) continue; const sq = r[0] | 0; if (sq <= last) continue; mx = Math.max(mx, sq);
      const tid = String(r[1]); let t = null;
      if (tid === G.me.id) t = G.me;
      else if (G.host) t = G.ents.find(x => x.id === tid && x.auth && (x.hostBot || x.minion || x.type === 'boss'));
      if (!t || !t.alive || t.team === e.team) continue;
      // sanity: the target must have been near where the shooter saw it within the last second or so
      if (t === G.me) { const tx = fin(r[4]), ty = fin(r[5]), lim = (170 + t.r) ** 2; let ok = dist2(t.x, t.y, tx, ty) < lim; for (const q of this.myTrail) if (!ok && dist2(q[1], q[2], tx, ty) < lim) ok = true; if (!ok) { this.hitStats.bad++; continue; } }
      const fx = r[3] && typeof r[3] === 'object' ? r[3] : {}, o = { net: 1, noCrit: 1 };
      if (fx.c) o.crit = true; if (fx.b) o.burn = 1; if (fx.r) o.reflect = 1;
      if (Array.isArray(fx.s)) { o.slow = clamp(fin(fx.s[0]) / 100, 0, 0.9); o.slowT = clamp(fin(fx.s[1]) / 100, 0, 6); }
      if (fx.st) o.stun = clamp(fin(fx.st) / 100, 0, 3);
      if (Array.isArray(fx.k)) o.kb = { x: clamp(fin(fx.k[0]), -1500, 1500), y: clamp(fin(fx.k[1]), -1500, 1500) };
      if (fx.f && typeof fx.f === 'object') { const f = {}; for (const k of ['burn', 'slow', 'slowT', 'mark', 'shock', 'reveal', 'pull', 'exec']) if (typeof fx.f[k] === 'number' && isFinite(fx.f[k])) f[k] = clamp(fx.f[k], -800, 800); o.fx = f; }
      this.hitStats.got++;
      hurt(t, clamp(fin(r[2]), 0, 60000), e, o);
    }
    this.lastHit[peer] = this.hk[peer] = mx;
  },
  bossEv(ev) {
    const sp = (ev.sp || []).slice(0, 30);
    this.bossEvs.push({ r: [++this.bossSeq, BOSS_K.indexOf(ev.k), ev.ph, Math.round(ev.a * 1000), ev.d, ev.tid || '', sp], t: G.t });
  },
  matchOver(win) { this.endWin = win; this.publish(true); },
  hostedBots() { return this.raid() ? this.bots.concat(G.ents.filter(e => e.minion && !e.netBot)) : this.bots; },
  publish(force) {
    if (!this.arena) return;
    const me = G.me, s = SAVE.d;
    this.shots = this.shots.filter(x => G.t - x.t < 1.2).slice(-8);
    const now = performance.now(); this.lastPub = now;
    this.hits = this.hits.filter(h => now - h.at < 1500).slice(-40); for (const h of this.hits) h.sent = true;
    const st = (me.st.shield > 0 ? 1 : 0) | (me.st.cloak > 0 ? 2 : 0) | (me.st.stun > 0 ? 4 : 0) | (me.st.slow > 0 ? 8 : 0) | (me.st.bubble > 0 ? 16 : 0) | (me.st.buff > 0 ? 32 : 0) | (me.odT > 0 ? 64 : 0) | (me.st.spawnProt > 0 ? 128 : 0);
    const P = {
      v: 1, t: Math.round(performance.now()), nm: s.name.slice(0, 16), u: SOC.uid(), pt: SOC.code || 0, ps: SOC.size(), b: me.def.idx, lv: me.lvl, sk: me.skin, tc: me.tech || '', od: me.hasOD ? 1 : 0, au: augStr(me),
      p: [Math.round(me.x), Math.round(me.y), Math.round(me.aim * 100), Math.ceil(me.hp), me.maxHp, me.alive && !me.pending ? 1 : 0, Math.round(me.vx), Math.round(me.vy), Math.round(me.z || 0)],
      f: st, sh: this.shots.map(x => x.r), dn: G.netDeath || 0, kb: G.killedBy || '', bo: me.bounty, k: me.kills, dd: Math.round((me.dmgDone || 0) / 100), ch: me.chat ? [me.chat.i, me.chat.n] : 0, oq: G.ocReq || 0, pg: G.pingN || 0,
      hc: this.hits.filter(h => now - h.at < 900).slice(-20).map(h => h.r), hk: Object.keys(this.hk).filter(k => this.remotes.has(k)).map(k => [k, this.hk[k]]),
    };
    if (G.host) {
      this.botShots = this.botShots.filter(x => G.t - x.t < 1.2).slice(-16);
      this.bossEvs = this.bossEvs.filter(x => G.t - x.t < 1.5).slice(-4);
      const b = G.boss;
      P.H = {
        ep: this.epoch, hn: this.hn, so: this.solo ? 1 : 0, m: G.mode, tl: Math.round(G.time * 10) / 10, sc: G.score, pr: G.prog.map(v => Math.round(v * 10) / 10), ph: G.over ? 'end' : 'play', w: G.over ? this.endWin : null,
        ho: G.hold ? [G.hold.team, Math.round(G.hold.t * 10) / 10] : null, zs: G.zoneState, tm: Object.keys(this.tm).map(k => [k, this.tm[k], this.slot[k] == null ? -1 : this.slot[k]]),
        wb: G.broken && G.broken.length ? G.broken.slice(-160) : null,
        oc: G.oc ? [G.oc.id, Math.round(G.oc.x), Math.round(G.oc.y), G.oc.ph, Math.round(G.oc.t * 10) / 10, G.oc.tm, String(G.oc.n || '').slice(0, 16), String(G.oc.pr || '').slice(0, 64)] : null,
        // bots: the roster (who they are) only changes when bots come and go, so the delta relay sends it once; bt is the moving part
        bi: this.hostedBots().map(b => [b.id, b.def.idx, b.team, b.lvl, b.skin, b.name, b.minion ? 1 : 0, augStr(b)]),
        bt: this.hostedBots().map(b => [b.id, Math.round(b.x), Math.round(b.y), Math.round(b.aim * 100), Math.ceil(b.hp), b.maxHp, b.alive ? 1 : 0, b.cores, b.bounty, b.lastKiller || '', Math.round(b.vx), Math.round(b.vy), Math.round(b.z || 0)]),
        bs: this.botShots.map(x => [x.id].concat(x.r)),
        co: G.mode === 'rush' ? G.picks.filter(p => p.k === 'core').slice(0, 30).map(p => [p.id, Math.round(p.x), Math.round(p.y)]) : null,
        pc: G.mode === 'rush' ? G.ents.filter(e => e.remote).map(e => [e.peer, e.cores]).concat([[this.myPeer, me.cores]]) : null,
        bo: this.raid() && b ? [Math.round(b.x), Math.round(b.y), Math.ceil(b.hp), b.maxHp, b.phase, Math.round(b.aim * 100), b.tier, b.alive ? 1 : 0, Math.round(b.vx), Math.round(b.vy)] : null,
        ba: this.raid() ? this.bossEvs.map(x => x.r) : null,
      };
    }
    this.arena.presence(P).then(() => { this.pubFail = 0; }, err => { this.pubFail = (this.pubFail || 0) + 1; if (this.pubFail === 1 || this.pubFail % 100 === 0) console.warn('arena presence rejected', err && err.code, err && err.message); if (err && err.code === 'invalid_argument') { if (P.H) { P.H.bs = []; P.H.co = null; } P.sh = []; P.hc = P.hc.slice(-6); this.arena.presence(P).catch(() => { }); } });
  },
  // the host sends its peer-keyed tables as [peer, value] pairs; rebuild them as lookups (cached per presence object)
  unpackH(raw) {
    if (!raw || typeof raw !== 'object') return raw; if (raw === this._hRaw) return this._hView; this._hRaw = raw;
    const H = Object.assign({}, raw), tm = Object.create(null), sl = Object.create(null), pc = Object.create(null), ok = k => typeof k === 'string' && k !== '__proto__';
    if (Array.isArray(raw.tm)) { for (const r of raw.tm) if (Array.isArray(r) && ok(r[0])) { tm[r[0]] = r[1] === 1 ? 1 : 0; if (r[2] != null && r[2] >= 0) sl[r[0]] = r[2] | 0; } }
    else if (raw.tm && typeof raw.tm === 'object') { for (const k of Object.keys(raw.tm)) if (ok(k)) tm[k] = raw.tm[k]; if (raw.sl && typeof raw.sl === 'object') for (const k of Object.keys(raw.sl)) if (ok(k)) sl[k] = raw.sl[k]; }
    if (Array.isArray(raw.pc)) { for (const r of raw.pc) if (Array.isArray(r) && ok(r[0])) pc[r[0]] = r[1] | 0; }
    else if (raw.pc && typeof raw.pc === 'object') for (const k of Object.keys(raw.pc)) if (ok(k)) pc[k] = raw.pc[k];
    H.tm = tm; H.sl = sl; H.pc = raw.pc ? pc : null;
    return (this._hView = H);
  },
  // ---------- incoming ----------
  tick(dt) {
    if (!this.arena) return;
    if (this.rejoinT > 0) { this.rejoinT -= dt; if (this.rejoinT <= 0) this.rejoin(); }
    const me = G.me; if (me && me.alive) { const now = performance.now(); this.myTrail.push([now, me.x, me.y]); while (this.myTrail.length && now - this.myTrail[0][0] > 1300) this.myTrail.shift(); }
    this.pubT -= dt; if (this.pubT <= 0) { this.pubT = 1 / 20; this.publish(); }
    if (!G.host) { if (performance.now() - this.joinedAt > 1600) this.decideHost(); } else if (Math.random() < dt * 2) { this.assignTeams(); this.fillBots(); }
    const ps = this.peers(); const meP = this.meP(); const seen = new Set();
    for (const p of ps) if (!(meP && p.peer === meP.peer)) { const t = fin(p.presence.t, -1); if (t >= 0) this.noteClock(p.peer, t); }
    const hp = this.hostPeer();
    if (hp && (!meP || hp.peer !== meP.peer) && hp.presence.H) {
      const H = this.unpackH(hp.presence.H); this.hostCache = H; this.hostId = hp.peer;
      if (G.host) this.stepDown(); // another, newer host is established
      this.applyHost(H, dt, hp);
    } else if (G.host) this.hostId = meP ? meP.peer : '';
    // a solo term becomes a real one after hosting live company for a couple of seconds
    if (G.host && this.solo) { if (this.conn && ps.some(p => (!meP || p.peer !== meP.peer) && this.fresh(p))) { this.compT = (this.compT || 0) + dt; if (this.compT > 1.2) this.solo = false; } else this.compT = 0; }
    for (const p of ps) {
      if (meP && p.peer === meP.peer) continue; seen.add(p.peer);
      this.applyRemote(p, dt);
    }
    for (const [peer, e] of this.remotes) if (!seen.has(peer)) { e.alive = false; G.ents = G.ents.filter(x => x !== e); this.remotes.delete(peer); pushFeed(null, { name: e.name + ' left', team: -1 }); }
    for (const e of G.ents) if (e.nb && e.alive) this.interp(e);
    if (G.me.pending) { if (G.host) { this.assignTeams(); this.applyMyTeam(); } else this.applyMyTeam(); }
  },
  // HUD status: players in the arena, who hosts, and link health
  hud() {
    const n = this.peers().filter(p => this.fresh(p)).length || 1;
    let q = 'good';
    if (!this.conn || this.rejoinT !== 0) q = 'lost';
    else if (!G.host) { const r = this.hostId && this.rx[this.hostId]; const age = r ? performance.now() - r.at : 0; const c = this.hostId && this.clk[this.hostId]; q = age > 1500 ? 'lost' : age > 600 || (c && c.jit > 120) ? 'weak' : 'good'; }
    return { n, q, host: G.host, cap: this.cap(G.mode) };
  },
  applyRemote(p, dt) {
    const P = p.presence; if (!Array.isArray(P.p) || P.p.length < 9) return;
    const a = P.p.map(v => fin(v));
    let e = this.remotes.get(p.peer);
    const def = BRAWLERS[clamp(P.b | 0, 0, BRAWLERS.length - 1)];
    if (!e || e.def !== def) {
      if (e) G.ents = G.ents.filter(x => x !== e);
      e = mkBrawler(def, { id: 'p:' + p.peer, team: 1, lvl: clamp(P.lv | 0, 1, 11), skin: clamp(P.sk | 0, 0, SKINS.length - 1), name: String(P.nm || 'Pilot').slice(0, 16), x: a[0], y: a[1], auth: false, remote: true, peer: p.peer, lo: { tech: TECH[P.tc] ? P.tc : null, od: P.od } });
      e.lastDn = P.dn | 0; this.remotes.set(p.peer, e); G.ents.push(e); this.lastSeen[p.peer] = Math.max(0, ...(Array.isArray(P.sh) ? P.sh : []).map(r => Array.isArray(r) ? r[0] | 0 : 0));
    }
    e.mate = !!(SOC.code && P.pt === SOC.code); e.uid = typeof P.u === 'string' ? P.u.slice(0, 12) : '';
    const H = G.host ? { tm: this.tm } : this.hostCache; if (H && H.tm && (H.tm[p.peer] === 0 || H.tm[p.peer] === 1)) e.team = H.tm[p.peer];
    this.syncEnt(e, a, p.peer, P.t); if (e.alive) e.hp = this.predHp(e.id, e.hp, P);
    const f = P.f | 0; e.st.shield = f & 1 ? 0.2 : 0; e.st.cloak = f & 2 ? 0.2 : 0; e.st.stun = f & 4 ? 0.2 : 0; e.st.slow = f & 8 ? 0.2 : 0; e.st.bubble = f & 16 ? 1 : 0; e.st.bubbleT = f & 16 ? 0.2 : 0; e.st.buff = f & 32 ? 0.2 : 0; e.odT = f & 64 ? 0.2 : 0; e.st.spawnProt = f & 128 ? 0.2 : 0;
    if (typeof P.au === 'string') augSet(e, P.au);
    e.bounty = clamp(P.bo | 0, 0, 9); e.kills = Math.max(0, P.k | 0); if (P.dd != null) e.dmgDone = Math.max(0, (P.dd | 0) * 100);
    if (Array.isArray(P.pg) && P.pg.length >= 3) { const sq = P.pg[0] | 0; if (e.pgSeq != null && sq !== e.pgSeq && e.alive) doPing(fin(P.pg[1]), fin(P.pg[2]), e); e.pgSeq = sq; } else if (e.pgSeq == null) e.pgSeq = 0;
    if (G.host && G.oc && G.oc.ph === 1 && P.oq && P.oq === G.oc.id && e.alive && dist2(e.x, e.y, G.oc.x, G.oc.y) < (OC_R * 2.5) ** 2) ocClaim(G.oc, e, p.peer);
    if (Array.isArray(P.ch) && (P.ch[1] | 0) !== (e.chatN | 0)) { e.chatN = P.ch[1] | 0; if (e.chatN) e.chat = { i: clamp(P.ch[0] | 0, 0, QC.length - 1), t: G.t, n: e.chatN }; }
    // shots
    const last = this.lastSeen[p.peer] || 0; let mx = last;
    for (const r of (Array.isArray(P.sh) ? P.sh.slice(0, 12) : [])) { if (!Array.isArray(r)) continue; const sq = r[0] | 0; if (sq <= last) continue; mx = Math.max(mx, sq); this.replay(e, r); }
    this.lastSeen[p.peer] = mx;
    this.applyHits(e, P, p.peer);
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
  syncEnt(e, a, peer, t) {
    const alive = !!a[5];
    if (alive && !e.alive) { e.alive = true; e.x = a[0]; e.y = a[1]; e.nb = null; flash(e.x, e.y - 30, '#7dffef', 100, 0.4); }
    e.alive = alive;
    if (typeof t === 'number' && this.clk[peer]) this.pushSnap(e, peer, t, a[0], a[1], clamp(a[6], -2000, 2000), clamp(a[7], -2000, 2000), clamp(a[8], 0, 400), a[2] / 100);
    else { e.x = a[0]; e.y = a[1]; e.aim = a[2] / 100; }
    e.hp = clamp(a[3], 0, 1e6); e.maxHp = clamp(a[4], 1, 1e6);
  },
  replay(e, r) {
    const a = fin(r[1]) / 1000, d = clamp(fin(r[2]), 0, 4000), seed = r[3] | 0, k = r[4] | 0;
    if (!e.alive) return;
    if (k === 0) { e.fire = 1; e.lastAtk = G.t; e.revealT = 1; fireAtk(e, a, d, seed); }
    else if (k === 1) { castSuper(e, a, d, seed, e.odT > 0); e.dash = null; e.leap = null; }
    else if (k === 2 && e.tech) { if (['blink', 'heal', 'reload', 'surge', 'haste', 'shield'].includes(e.tech)) { ring(e.x, e.y - 20, palOf(e.def, e.skin).c2, 70, 0.35, 4); } else applyTech(e, a); }
    else if (k === 3) { ring(e.x, e.y, '#ffffff', 200, 0.6, 12); AU.play('od'); }
  },
  applyBoss(H, peer) {
    const bo = H.bo; if (!Array.isArray(bo) || bo.length < 10) return;
    const v = bo.map(x => fin(x));
    let b = G.boss;
    if (!b) { b = G.boss = mkTitan(v[0], v[1], clamp(v[6] | 0, 0, 40)); b.auth = false; b.atkT = 99; G.ents.push(b); G.mapName = TITANS[b.tier % TITANS.length].n + ' · ' + MAP_NAMES.raid[0]; }
    b.auth = false;
    if (!b.alive) return;
    const ph = clamp(v[4] | 0, 1, 3); if (ph > b.phase) bossRoar(b, ph);
    b.maxHp = Math.max(1, v[3]); b.hp = this.predHp(b.id, clamp(v[2], 0, b.maxHp), this.arena && this.arena.peers().find(q => q.peer === peer) ? this.arena.peers().find(q => q.peer === peer).presence : null);
    this.pushSnap(b, peer, fin(H._t, 0), v[0], v[1], v[8], v[9], 0, v[5] / 100);
    // attacks
    for (const r of (Array.isArray(H.ba) ? H.ba.slice(0, 6) : [])) {
      if (!Array.isArray(r)) continue; const sq = r[0] | 0; if (sq <= this.lastBossEv) continue; this.lastBossEv = sq;
      const k = BOSS_K[r[1] | 0]; if (!k) continue;
      const ev = { k, ph: clamp(r[2] | 0, 1, 3), a: fin(r[3]) / 1000, d: r[4] < 0 ? -1 : 1, tid: String(r[5] || ''), sp: Array.isArray(r[6]) ? r[6].slice(0, 30).map(x => fin(x)) : [] };
      if (k === 'summon') { AU.play('tech', 0.7); (G.pops = G.pops || []).push({ txt: 'SPAWNS INCOMING', c: b.c2, t: 0, life: 1.1, size: 24, small: 1 }); }
      else bossExec(b, ev);
    }
    if (!v[7]) { bossDown(b); }
  },
  applyHost(H, dt, hp) {
    if (H.ep !== this.epoch) {
      // new match epoch from host
      if (this.epoch && H.ph === 'play' && G.over) return;
      this.epoch = H.ep; this.lastBossEv = 0;
    }
    if (this.raid()) { H._t = fin(hp.presence.t, 0); if (!this.waiting) this.applyBoss(H, hp.peer); }
    if (H.ph === 'end' && !G.over) { if (this.waiting) return; G.score = Array.isArray(H.sc) ? H.sc : G.score; endMatch(H.w == null ? -1 : H.w); return; }
    G.time = fin(H.tl, G.time); G.score = Array.isArray(H.sc) ? H.sc.slice(0, 2).map(v => fin(v)) : G.score; G.prog = Array.isArray(H.pr) ? H.pr.slice(0, 2).map(v => fin(v)) : G.prog;
    if (Array.isArray(H.oc) && H.oc.length >= 8) { const o = H.oc; let c = G.oc; G.ocDone = 1;
      if (!c || c.id !== o[0]) c = G.oc = { id: o[0], x: fin(o[1]), y: fin(o[2]), ph: o[3] | 0, t: fin(o[4]), n: '', tm: -1, pr: '' };
      if ((o[3] | 0) !== c.ph) { c.ph = o[3] | 0; c.t = fin(o[4]); } c.n = String(o[6] || '').slice(0, 16); c.tm = o[5] | 0; c.pr = typeof o[7] === 'string' ? o[7] : '';
    } else if (G.oc && !H.oc) G.oc = null;
    if (Array.isArray(H.wb)) { const k = H.wb.length + ':' + H.wb[H.wb.length - 1]; if (k !== G.brokenK) { G.brokenK = k; applyBroken(H.wb.slice(0, 160)); } }
    G.hold = Array.isArray(H.ho) ? { team: H.ho[0] | 0, t: fin(H.ho[1]) } : null; G.zoneState = H.zs;
    this.applyMyTeam();
    // bots
    const ids = new Set();
    const roster = new Map(); for (const r of (Array.isArray(H.bi) ? H.bi.slice(0, 12) : [])) if (Array.isArray(r) && r.length >= 7) roster.set(String(r[0]), r);
    for (const b of (Array.isArray(H.bt) ? H.bt.slice(0, 12) : [])) {
      if (!Array.isArray(b) || b.length < 13) continue; const id = String(b[0]); if (id.startsWith('p:')) continue; ids.add(id);
      let e = G.ents.find(x => x.id === id && x.netBot);
      if (!e) { const r = roster.get(id); if (!r) continue; const def = BRAWLERS[clamp(r[1] | 0, 0, BRAWLERS.length - 1)];
        e = mkBrawler(def, { id, team: r[2] ? 1 : 0, lvl: clamp(r[3] | 0, 1, 11), skin: clamp(r[4] | 0, 0, SKINS.length - 1), name: String(r[5] || 'Bot').slice(0, 22), x: fin(b[1]), y: fin(b[2]), auth: false }); e.netBot = true; e.minion = !!r[6]; e.alive = !!b[6]; if (e.minion) { spawnBeam(e); } G.ents.push(e); }
      const wasAlive = e.alive;
      this.syncEnt(e, [b[1], b[2], b[3], b[4], b[5], b[6], b[10], b[11], b[12]].map(v => fin(v)), hp.peer, fin(hp.presence.t, undefined)); if (e.alive) e.hp = this.predHp(id, e.hp, hp.presence);
      e.cores = b[7] | 0; e.bounty = clamp(b[8] | 0, 0, 9); { const r = roster.get(id); if (r && typeof r[7] === 'string') augSet(e, r[7]); }
      if (wasAlive && !e.alive) this.botDied(e, String(b[9]));
    }
    for (const e of G.ents.filter(x => x.netBot && !ids.has(x.id))) { if (e.minion && e.alive) this.botDied(e, ''); G.ents.splice(G.ents.indexOf(e), 1); }
    // bot shots
    for (const r of (Array.isArray(H.bs) ? H.bs.slice(0, 20) : [])) {
      if (!Array.isArray(r)) continue; const id = String(r[0]); const sq = r[1] | 0; const k = 'bot' + id;
      if (sq <= (this.lastSeen[k] || 0)) continue; this.lastSeen[k] = sq;
      const e = G.ents.find(x => x.id === id && x.netBot); if (e) this.replay(e, r.slice(1));
    }
    // cores
    if (G.mode === 'rush' && Array.isArray(H.co)) {
      const cur = new Map(G.picks.map(p => [p.id, p]));
      G.picks = H.co.filter(Array.isArray).slice(0, 30).map(c => { const p = cur.get(c[0]) || { k: 'core', x: fin(c[1]), y: fin(c[2]), vx: 0, vy: 0, t: 1, id: c[0] }; p.x = lerp(p.x, fin(c[1]), 0.3); p.y = lerp(p.y, fin(c[2]), 0.3); return p; });
      if (H.pc && H.pc[this.myPeer] != null) { const n = H.pc[this.myPeer] | 0; if (n > G.me.cores) AU.play('pickup'); G.me.cores = n; }
    }
  },
  botDied(e, kid) {
    e.alive = false; explosion(e.x, e.y - 20, palOf(e.def, e.skin).c1, 70); AU.play('explode', 0.8, 0.5 * soundFalloff(e));
    const killer = kid ? G.ents.find(x => x.id === kid) : null;
    if (killer === G.me) { G.me.kills++; if (!this.raid()) G.me.bounty = Math.min(7, G.me.bounty + 1); AU.play('kill'); koPopup(); }
    pushFeed(killer || null, e);
  },
  hostRemoteDied(e, killer) {
    if (G.mode === 'hunt' && killer) G.score[killer.team] += e.bounty || 2;
    if (G.mode === 'skirmish' && killer && killer.team !== e.team) G.score[killer.team]++;
    if (G.mode === 'rush' && e.cores > 0) { for (let i = 0; i < e.cores; i++) { const a = Math.random() * TAU; G.picks.push({ k: 'core', x: e.x, y: e.y, vx: Math.cos(a) * rnd(100, 260), vy: Math.sin(a) * rnd(100, 260), t: 0, id: G.uid++ }); } e.cores = 0; }
  },
};
