// ===================== ACCOUNTS (username + password, any device) =====================
// Saves are encrypted on the device with a key derived from the password (PBKDF2 → AES-GCM).
// Only the salt and the ciphertext leave the device; the password never does.
// Cloud copies live in two places, whichever this page can reach:
//  · the account cloud: retained messages on the same public relays multiplayer uses, so the
//    same account opens on GitHub Pages, phones, any browser and claude.ai;
//  · inside claude.ai, the artifact's own database as well.
// Every device that signs in also keeps a copy and re-uploads it if a cloud copy goes missing.
const ACCT = {
  user: null, id: null, raw: null, key: null, salt: null, ver: null,
  db: null, cloud: 'pending', dbWait: true, rlWait: true, busy: false, dirty: false, timer: null, lastSync: 0, lastBoard: '',
  ok2: false, dbOk: false, clash: false, unwatch: null, healT: 0, pend: null,
  enc: new TextEncoder(), dec: new TextDecoder(),
  b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); },
  unb64(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; },
  ok() { return !!(window.crypto && crypto.subtle); },
  idOf(u) { return String(u || '').trim().toLowerCase(); },
  validName(u) { return /^[A-Za-z0-9_]{3,16}$/.test(String(u || '').trim()); },
  timeout(p, ms) { return Promise.race([p, new Promise((_, rj) => setTimeout(() => rj(new Error('timeout')), ms))]); },
  T(kind, id) { return RELAY.NS + kind + '/' + id; },
  async init() {
    try {
      const sess = JSON.parse(localStorage.getItem('novaclash.session') || 'null');
      if (sess && sess.id && sess.k && this.ok()) {
        const doc = this.localDoc(sess.id), raw = this.unb64(sess.k);
        if (this.validDoc(doc) && doc.ver === sess.ver) { const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']); const d = await this.open(doc, key).catch(() => null); if (d) { await this.adopt(sess.u, sess.salt, sess.ver, raw); SAVE.adopt(d); this.watch(); } }
        if (!this.user) localStorage.removeItem('novaclash.session');
      }
    } catch (e) { }
    this.initRelay(); this.initCloud();
  },
  // ---------- connections ----------
  initRelay() {
    if (typeof WebSocket === 'undefined' || typeof RELAY === 'undefined') { this.rlWait = false; return this.updCloud(); }
    RELAY.start(RELAY.urls());
    RELAY.onConnection(u => { this.updCloud(); if (u && this.user) this.pull(); });
    RELAY.kv.ready(12000).then(() => { this.rlWait = false; this.updCloud(); });
  },
  async initCloud() {
    try {
      if (!window.claude || typeof window.claude.use !== 'function') { this.dbWait = false; return this.updCloud(); }
      const p = window.claude.use('db');
      const db = await Promise.race([p, new Promise(r => setTimeout(() => r('wait'), 15000))]);
      if (db === 'wait') { this.dbWait = false; this.updCloud(); p.then(d => { if (d) { this.db = d; this.updCloud(); if (this.user) this.pull(); } }).catch(() => { }); return; }
      this.db = db || null;
    } catch (e) { }
    this.dbWait = false; this.updCloud(); if (this.db && this.user) this.pull();
  },
  relayUp() { return typeof RELAY !== 'undefined' && RELAY.kv.up(); },
  updCloud() { const c = this.relayUp() || this.db ? 'on' : this.rlWait || this.dbWait ? 'pending' : 'off'; if (c !== this.cloud) { this.cloud = c; this.changed(); } },
  changed() { if (UI.acctChanged) UI.acctChanged(); },
  // ---------- crypto ----------
  async derive(pw, saltB64) {
    const base = await crypto.subtle.importKey('raw', this.enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: this.unb64(saltB64), iterations: 150000, hash: 'SHA-256' }, base, 512));
    const ver = this.b64(new Uint8Array(await crypto.subtle.digest('SHA-256', bits.slice(0, 32))));
    return { ver, raw: bits.slice(32) };
  },
  async adopt(u, salt, ver, raw) { this.user = u; this.id = this.idOf(u); this.salt = salt; this.ver = ver; this.raw = raw; this.key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']); },
  // saves are gzipped before sealing where the browser can (z: 1)
  async zip(str) { try { if (typeof CompressionStream === 'undefined') return null; return new Uint8Array(await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); } catch (e) { return null; } },
  async unzip(u8) { return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); },
  async seal(obj) {
    const js = JSON.stringify(obj), z = await this.zip(js), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, z || this.enc.encode(js)));
    return { iv: this.b64(iv), ct: this.b64(ct), z: z ? 1 : 0 };
  },
  async open(doc, key) { const pt = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: this.unb64(doc.iv) }, key || this.key, this.unb64(doc.ct))); return JSON.parse(doc.z ? await this.unzip(pt) : this.dec.decode(pt)); },
  // ---------- stores ----------
  setLocal(doc) { try { localStorage.setItem('novaclash.acct.' + this.id, JSON.stringify(doc)); } catch (e) { } },
  localDoc(id) { try { return JSON.parse(localStorage.getItem('novaclash.acct.' + id) || 'null'); } catch (e) { return null; } },
  async cloudDoc(id) { if (!this.db) return null; const s = await this.timeout(this.db.doc('accounts/' + id).get(), 10000); return s.exists ? s.data() : null; },
  validDoc(d) { return !!d && typeof d.salt === 'string' && typeof d.ver === 'string' && typeof d.iv === 'string' && typeof d.ct === 'string'; },
  sealedDoc(d) { return !!d && typeof d.salt === 'string' && d.salt.length < 64 && typeof d.iv === 'string' && typeof d.ct === 'string'; },
  parse(u8) { try { const o = JSON.parse(this.dec.decode(u8)); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } },
  // everything the account cloud holds for a name: { reached, saves: [doc], salts: Set, claim }
  async relayFetch(id) {
    if (typeof RELAY === 'undefined') return null;
    const m = await RELAY.kv.get(RELAY.NS + '+/' + id).catch(() => null); if (!m) return null;
    const out = { reached: true, saves: [], salts: new Set(), claim: false, copies: 0 };
    for (const x of m.get(this.T('save', id)) || []) { const d = this.parse(x.u8); if (this.sealedDoc(d)) { out.saves.push(d); out.salts.add(d.salt); out.copies++; } }
    for (const x of m.get(this.T('id', id)) || []) { const d = this.parse(x.u8); if (d && typeof d.salt === 'string') { out.claim = true; out.salts.add(d.salt); } }
    return out;
  },
  remember(on) { if (on) localStorage.setItem('novaclash.session', JSON.stringify({ u: this.user, id: this.id, salt: this.salt, ver: this.ver, k: this.b64(this.raw) })); else localStorage.removeItem('novaclash.session'); },
  // ---------- sign up / in / out ----------
  async register(u, pw, keep, rem) {
    if (!this.ok()) throw new Error('This browser cannot create secure accounts');
    u = String(u || '').trim(); if (!this.validName(u)) throw new Error('Username: 3–16 letters, numbers or _'); if (String(pw).length < 6) throw new Error('Password: at least 6 characters');
    const id = this.idOf(u);
    if (this.localDoc(id)) throw new Error('That username is taken on this device');
    const r = await this.relayFetch(id);
    if (r && (r.saves.length || r.claim)) throw new Error('That username is taken');
    let dbOk = false;
    if (this.db) { let c; try { c = await this.cloudDoc(id); dbOk = true; } catch (e) { } if (c) throw new Error('That username is taken'); }
    if (!(r && r.reached) && !dbOk) throw new Error('Can\'t reach the account cloud to reserve that name. Check your connection and try again.');
    const salt = this.b64(crypto.getRandomValues(new Uint8Array(16))); const { ver, raw } = await this.derive(pw, salt);
    await this.adopt(u, salt, ver, raw); this.ok2 = !!(r && r.reached); this.dbOk = dbOk; this.clash = false;
    const data = keep ? JSON.parse(JSON.stringify(SAVE.d)) : SAVE.fresh(); data.name = u; SAVE.adopt(data);
    await this.push(true); this.remember(rem); this.watch(); this.changed();
  },
  async login(u, pw, rem) {
    if (!this.ok()) throw new Error('This browser cannot open secure accounts');
    u = String(u || '').trim(); const id = this.idOf(u); if (!id) throw new Error('Enter your username');
    let cd = null, dbErr = false;
    const [r] = await Promise.all([this.relayFetch(id), (async () => { if (this.db) { try { cd = await this.cloudDoc(id); } catch (e) { dbErr = true; } } })()]);
    const ld = this.localDoc(id);
    const cands = [];
    if (this.validDoc(cd)) cands.push({ d: cd, src: 'db' });
    if (this.validDoc(ld)) cands.push({ d: ld, src: 'local' });
    if (r) for (const d of r.saves) cands.push({ d, src: 'relay' });
    if (!cands.length) {
      if (r && r.claim) throw new Error('That account\'s save can\'t be reached right now, try again in a moment');
      if (!(r && r.reached) && !(this.db && !dbErr)) throw new Error('Can\'t reach the account cloud. Check your connection and try again.');
      throw new Error('No pilot account with that name');
    }
    // one key per salt (the slow step), then the newest copy that opens wins
    const keys = new Map(); let best = null;
    for (const c of cands) {
      try {
        let k = keys.get(c.d.salt); if (!k) { const dk = await this.derive(pw, c.d.salt); k = { ver: dk.ver, raw: dk.raw, key: await crypto.subtle.importKey('raw', dk.raw, 'AES-GCM', false, ['decrypt']) }; keys.set(c.d.salt, k); }
        if (c.d.ver && c.d.ver !== k.ver) continue;
        const data = await this.open(c.d, k.key); if (!best || (c.d.t || 0) > (best.c.d.t || 0)) best = { c, data, k };
      } catch (e) { }
    }
    if (!best) throw new Error('Wrong password');
    await this.adopt(best.c.d.u || u, best.c.d.salt, best.k.ver, best.k.raw); SAVE.adopt(best.data);
    const ld0 = this.localDoc(this.id), base = best.c.src === 'local' ? (best.c.d.b || 0) : Math.max(best.c.d.t || 0, (ld0 && ld0.b) || 0);
    this.setLocal(Object.assign({}, best.c.d, { ver: this.ver, b: base }));
    this.dbOk = !!this.db && !dbErr; this.judge(r); this.remember(rem); this.watch(); this.changed();
    this.push(true);
  },
  logout() { this.flush(); if (this.unwatch) this.unwatch(); this.unwatch = null; this.user = this.id = this.key = this.raw = null; this.ok2 = this.dbOk = this.clash = false; this.pend = null; this.remember(false); SAVE.loadGuest(); this.changed(); },
  // Is the cloud copy under this name ours? Only then may this device write to it.
  judge(r) {
    if (!r || !r.reached) return;
    if (!r.salts.size || r.salts.has(this.salt)) { this.ok2 = true; this.clash = false; return; }
    this.ok2 = false; if (!this.clash) { this.clash = true; UI.toast(`Another pilot already uses the name ${this.user} online. Your progress stays on this device.`); }
  },
  // ---------- saving ----------
  queue() { if (!this.user) return; this.dirty = true; clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 1500); },
  flush() { if (this.user && this.dirty) { clearTimeout(this.timer); this.push(); } },
  async push(force) {
    if (!this.user || !this.key) return; if (this.busy) { this.dirty = true; return; }
    // a newer save from another device arrived mid-match: settle that before writing over it
    if (this.pend && !(typeof G !== 'undefined' && G.on)) { const d = this.pend; this.pend = null; if (await this.adoptNewer(d, 'live')) return; }
    this.busy = true; this.dirty = false;
    const user = this.user, id = this.id, salt = this.salt, ver = this.ver, s = SAVE.d, gl = SAVE.glory(), sel = BY_ID[s.sel];
    const row = { n: user, g: gl, b: sel ? sel.idx : 0, s: (s.p[s.sel] || {}).skin || 0, w: s.wins || 0, k: s.kos || 0, rg: s.gBest || 0, t: Date.now() };
    let synced = false;
    try {
      const sealed = await this.seal(s), t = Date.now();
      const ld = this.localDoc(id), base = (ld && ld.b) || 0, gm = s.games || 0;
      const doc = { v: 2, u: user, salt, ver, iv: sealed.iv, ct: sealed.ct, z: sealed.z, g: gl, n: gm, t, b: base };
      this.setLocal(doc);
      const sig = [row.g, row.b, row.s, row.w, row.rg].join(','), boardNew = sig !== this.lastBoard || force;
      const jobs = [];
      if (this.db && this.dbOk) jobs.push((async () => {
        await this.timeout(this.db.doc('accounts/' + id).set(doc), 12000); synced = true;
        if (boardNew) await this.timeout(this.db.doc('board/' + id).set(row), 12000);
      })().catch(() => { this.err = 1; }));
      if (this.ok2 && !this.clash && this.relayUp()) jobs.push((async () => {
        const rd = { v: 2, u: user, salt, iv: sealed.iv, ct: sealed.ct, z: sealed.z, g: gl, n: gm, t };
        const [n] = await Promise.all([RELAY.kv.put(this.T('save', id), this.enc.encode(JSON.stringify(rd))), RELAY.kv.put(this.T('id', id), this.enc.encode(JSON.stringify({ u: user, salt, t }))),
          boardNew ? RELAY.kv.put(this.T('board', id), this.enc.encode(JSON.stringify(row))) : 0]);
        if (!n) throw new Error('relay');
        synced = true;
      })().catch(() => { this.dirty = true; }));
      await Promise.all(jobs);
      if (synced) { this.lastSync = Date.now(); this.lastBoard = sig; const cur = this.localDoc(id); if (cur && cur.t === t && this.id === id) { cur.b = t; this.setLocal(cur); } }
      else if (jobs.length) this.dirty = true;
    } catch (e) { this.dirty = true; this.err = 1; }
    this.busy = false; if (this.dirty && this.user) { clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 4000); }
    if (UI.syncChanged) UI.syncChanged();
  },
  // a newer save from another device wins; an older or missing cloud copy is refreshed from here
  // base (b) is the cloud save this device last matched; anything newer was written elsewhere since.
  // If this device has unsynced progress too, the copy with more matches played wins.
  async adoptNewer(d, from) {
    const ld = this.localDoc(this.id), lt = (ld && ld.t) || 0, base = (ld && ld.b) || 0, dt = d.t || 0;
    if (dt <= base + 500 || Math.abs(dt - lt) < 500) return false;
    const mine = lt > base + 500;
    if (mine && ((d.n || 0) < (SAVE.d.games || 0) || ((d.n || 0) === (SAVE.d.games || 0) && dt < lt))) return false;
    if (!mine && dt <= lt) return false;
    if (typeof G !== 'undefined' && G.on) { this.pend = d; return false; } // never swap the save mid-match
    let data; try { data = await this.open(d); } catch (e) { return false; }
    if (this.localDoc(this.id) !== null && (this.localDoc(this.id).t || 0) !== lt) return false; // saved meanwhile: next round decides
    SAVE.adopt(data); this.setLocal(Object.assign({}, d, { ver: this.ver, b: dt }));
    if (UI.scr === 'home') UI.home(); else if (UI.scr === 'title') UI.title();
    UI.toast(from === 'live' ? 'Progress synced from your other device' : 'Progress synced from the cloud'); return true;
  },
  async pull() {
    if (!this.user) return; const id = this.id;
    try {
      const d = this.db ? await this.cloudDoc(id) : null;
      if (this.db) { if (this.validDoc(d) && d.ver === this.ver) { await this.adoptNewer(d); } this.dbOk = true; const ld = this.localDoc(id); if (!d || (ld && (ld.t || 0) > (d.t || 0) + 1000)) this.queue(); }
    } catch (e) { }
    try {
      const r = await this.relayFetch(id); if (!r || this.id !== id) return;
      const mine = r.saves.filter(d => d.salt === this.salt).sort((a, b) => (b.t || 0) - (a.t || 0));
      if (mine.length) await this.adoptNewer(mine[0]);
      this.judge(r); if (!this.ok2) return;
      const ld = this.localDoc(id), lt = (ld && ld.t) || 0;
      // re-upload when any broker is missing the save or holds an older one
      const live = RELAY.kv.up() ? RELAY.stats().filter(x => x.up).length : 0;
      if (!mine.length || mine.length < live || (mine[0].t || 0) + 1000 < lt) this.queue();
    } catch (e) { }
  },
  // live sync: a save published by another device signed in to this account
  watch() {
    if (this.unwatch) this.unwatch(); this.unwatch = null; if (typeof RELAY === 'undefined' || !this.id) return;
    const id = this.id;
    this.unwatch = RELAY.kv.watch(this.T('save', id), (topic, u8) => {
      if (this.id !== id || !this.ok2) return; const d = this.parse(u8);
      if (!this.sealedDoc(d)) { if (Date.now() - this.healT > 30000) { this.healT = Date.now(); this.queue(); } return; } // wiped or garbled: put ours back
      if (d.salt !== this.salt) return;
      this.adoptNewer(d, 'live').then(ok => {
        // the cloud holds something other than what this device decided to keep: put ours back (both
        // devices apply the same rule, so they settle on one copy)
        const ld = this.localDoc(id); if (ok || this.pend === d || !ld || Math.abs((d.t || 0) - (ld.t || 0)) < 500) return;
        if (Date.now() - this.healT > 5000) { this.healT = Date.now(); this.queue(); }
      });
    });
  },
  // ---------- leaderboard ----------
  async board() {
    const n = v => Math.max(0, Math.min(1e7, +v || 0)) | 0;
    const rows = new Map(); const add = r => { if (!r || !r.n) return; const k = this.idOf(r.n); const o = rows.get(k); if (!o || (+r.t || 0) > (+o.t || 0)) rows.set(k, r); };
    const jobs = [];
    if (this.db) jobs.push(this.timeout(this.db.collection('board').orderBy('g', 'desc').limit(50).get(), 10000).then(q => q.docs.forEach(d => add(d.data()))).catch(() => { }));
    if (this.relayUp()) jobs.push(RELAY.kv.get(RELAY.NS + 'board/+', 400, 5000).then(m => { if (m) for (const [tp, xs] of m) { const id = tp.slice(tp.lastIndexOf('/') + 1); for (const x of xs) { const r = this.parse(x.u8); if (r && this.idOf(r.n) === id) add(r); } } }).catch(() => { }));
    await Promise.all(jobs);
    if (!jobs.length) { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('novaclash.acct.')) { const d = this.localDoc(k.slice(15)); if (d) add({ n: d.u, g: d.g, b: 0, w: 0 }); } } if (!this.user) add({ n: SAVE.d.name, g: SAVE.glory(), b: BY_ID[SAVE.d.sel].idx, w: SAVE.d.wins, k: SAVE.d.kos || 0, rg: SAVE.d.gBest || 0, me: 1 }); }
    return [...rows.values()].filter(r => r && r.n).map(r => ({ n: String(r.n).slice(0, 16), g: n(r.g), b: n(r.b) % BRAWLERS.length, s: n(r.s) % SKINS.length, w: n(r.w), k: n(r.k), rg: n(r.rg), me: r.me || (this.user && this.idOf(r.n) === this.id) })).sort((a, b) => b.g - a.g).slice(0, 50);
  },
};
