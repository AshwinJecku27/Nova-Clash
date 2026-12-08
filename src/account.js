// ===================== ACCOUNTS (username + password) =====================
// Saves are encrypted on the device with a key derived from the password (PBKDF2 → AES-GCM).
// Only the salt, a password verifier and the ciphertext leave the device; the password never does.
const ACCT = {
  user: null, id: null, raw: null, key: null, salt: null, ver: null,
  db: null, cloud: 'pending', busy: false, dirty: false, timer: null, lastSync: 0, lastBoard: '',
  enc: new TextEncoder(), dec: new TextDecoder(),
  b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); },
  unb64(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; },
  ok() { return !!(window.crypto && crypto.subtle); },
  idOf(u) { return String(u || '').trim().toLowerCase(); },
  validName(u) { return /^[A-Za-z0-9_]{3,16}$/.test(String(u || '').trim()); },
  timeout(p, ms) { return Promise.race([p, new Promise((_, rj) => setTimeout(() => rj(new Error('timeout')), ms))]); },
  async init() {
    try {
      const sess = JSON.parse(localStorage.getItem('novaclash.session') || 'null');
      if (sess && sess.id && sess.k && this.ok()) {
        const doc = this.localDoc(sess.id), raw = this.unb64(sess.k);
        if (this.validDoc(doc) && doc.ver === sess.ver) { const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']); const d = await this.open(doc, key).catch(() => null); if (d) { await this.adopt(sess.u, sess.salt, sess.ver, raw); SAVE.adopt(d); } }
        if (!this.user) localStorage.removeItem('novaclash.session');
      }
    } catch (e) { }
    this.initCloud();
  },
  async initCloud() {
    try {
      if (!window.claude || typeof window.claude.use !== 'function') { this.cloud = 'off'; return this.changed(); }
      const p = window.claude.use('db');
      const db = await Promise.race([p, new Promise(r => setTimeout(() => r('wait'), 15000))]);
      if (db === 'wait') { this.cloud = 'off'; this.changed(); p.then(d => { if (d) { this.db = d; this.cloud = 'on'; this.changed(); if (this.user) this.pull(); } }).catch(() => { }); return; }
      this.db = db || null; this.cloud = db ? 'on' : 'off';
    } catch (e) { this.cloud = 'off'; }
    this.changed(); if (this.db && this.user) this.pull();
  },
  changed() { if (UI.acctChanged) UI.acctChanged(); },
  async derive(pw, saltB64) {
    const base = await crypto.subtle.importKey('raw', this.enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: this.unb64(saltB64), iterations: 150000, hash: 'SHA-256' }, base, 512));
    const ver = this.b64(new Uint8Array(await crypto.subtle.digest('SHA-256', bits.slice(0, 32))));
    return { ver, raw: bits.slice(32) };
  },
  async adopt(u, salt, ver, raw) { this.user = u; this.id = this.idOf(u); this.salt = salt; this.ver = ver; this.raw = raw; this.key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']); },
  async seal(obj) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, this.enc.encode(JSON.stringify(obj)))); return { iv: this.b64(iv), ct: this.b64(ct) }; },
  async open(doc, key) { const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: this.unb64(doc.iv) }, key || this.key, this.unb64(doc.ct)); return JSON.parse(this.dec.decode(pt)); },
  localDoc(id) { try { return JSON.parse(localStorage.getItem('novaclash.acct.' + id) || 'null'); } catch (e) { return null; } },
  async cloudDoc(id) { if (!this.db) return null; const s = await this.timeout(this.db.doc('accounts/' + id).get(), 10000); return s.exists ? s.data() : null; },
  validDoc(d) { return d && typeof d.salt === 'string' && typeof d.ver === 'string' && typeof d.iv === 'string' && typeof d.ct === 'string'; },
  remember(on) { if (on) localStorage.setItem('novaclash.session', JSON.stringify({ u: this.user, id: this.id, salt: this.salt, ver: this.ver, k: this.b64(this.raw) })); else localStorage.removeItem('novaclash.session'); },
  async register(u, pw, keep, rem) {
    if (!this.ok()) throw new Error('This browser cannot create secure accounts');
    u = String(u || '').trim(); if (!this.validName(u)) throw new Error('Username: 3–16 letters, numbers or _'); if (String(pw).length < 6) throw new Error('Password: at least 6 characters');
    const id = this.idOf(u);
    if (this.localDoc(id)) throw new Error('That username is taken on this device');
    if (this.cloud === 'on') { let c; try { c = await this.cloudDoc(id); } catch (e) { throw new Error('Cloud is not answering, try again'); } if (c) throw new Error('That username is taken'); }
    const salt = this.b64(crypto.getRandomValues(new Uint8Array(16))); const { ver, raw } = await this.derive(pw, salt);
    await this.adopt(u, salt, ver, raw);
    const data = keep ? JSON.parse(JSON.stringify(SAVE.d)) : SAVE.fresh(); data.name = u; SAVE.adopt(data);
    await this.push(true); this.remember(rem); this.changed();
  },
  async login(u, pw, rem) {
    if (!this.ok()) throw new Error('This browser cannot open secure accounts');
    u = String(u || '').trim(); const id = this.idOf(u); if (!id) throw new Error('Enter your username');
    let cd = null, cloudErr = false; if (this.cloud === 'on') { try { cd = await this.cloudDoc(id); } catch (e) { cloudErr = true; } }
    const ld = this.localDoc(id); const cands = [cd, ld].filter(d => this.validDoc(d));
    if (!cands.length) throw new Error(cloudErr ? 'Cloud is not answering, try again' : 'No pilot account with that name');
    let best = null;
    for (const d of cands) { try { const k = await this.derive(pw, d.salt); if (k.ver !== d.ver) continue; const key = await crypto.subtle.importKey('raw', k.raw, 'AES-GCM', false, ['decrypt']); const data = await this.open(d, key); if (!best || (d.t || 0) > (best.d.t || 0)) best = { d, data, k }; } catch (e) { } }
    if (!best) throw new Error('Wrong password');
    await this.adopt(best.d.u || u, best.d.salt, best.k.ver, best.k.raw); SAVE.adopt(best.data);
    this.remember(rem); if (best.d !== cd) this.push(true); this.changed();
  },
  logout() { this.flush(); this.user = this.id = this.key = this.raw = null; this.remember(false); SAVE.loadGuest(); this.changed(); },
  queue() { if (!this.user) return; this.dirty = true; clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 1500); },
  flush() { if (this.user && this.dirty) { clearTimeout(this.timer); this.push(); } },
  async push(force) {
    if (!this.user || !this.key) return; if (this.busy) { this.dirty = true; return; }
    this.busy = true; this.dirty = false;
    const user = this.user, id = this.id, salt = this.salt, ver = this.ver, s = SAVE.d, gl = SAVE.glory(), sel = BY_ID[s.sel];
    const row = { n: user, g: gl, b: sel ? sel.idx : 0, s: (s.p[s.sel] || {}).skin || 0, w: s.wins || 0, k: s.kos || 0, t: Date.now() };
    try {
      const sealed = await this.seal(s);
      const doc = { v: 1, u: user, salt, ver, iv: sealed.iv, ct: sealed.ct, g: gl, t: Date.now() };
      try { localStorage.setItem('novaclash.acct.' + id, JSON.stringify(doc)); } catch (e) { }
      if (this.db) {
        await this.timeout(this.db.doc('accounts/' + id).set(doc), 12000); this.lastSync = Date.now();
        const sig = [row.g, row.b, row.s, row.w].join(',');
        if (sig !== this.lastBoard) { await this.timeout(this.db.doc('board/' + id).set(row), 12000); this.lastBoard = sig; }
      }
    } catch (e) { this.dirty = true; this.err = 1; }
    this.busy = false; if (this.dirty && this.user) { clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 4000); }
    if (UI.syncChanged) UI.syncChanged();
  },
  async pull() {
    // a newer save from another device wins
    try { const d = await this.cloudDoc(this.id); if (!this.validDoc(d) || d.ver !== this.ver) return; const ld = this.localDoc(this.id);
      if (!ld || (d.t || 0) > (ld.t || 0) + 1000) { const data = await this.open(d); SAVE.adopt(data); try { localStorage.setItem('novaclash.acct.' + this.id, JSON.stringify(d)); } catch (e) { } if (UI.scr === 'home') UI.home(); UI.toast('Progress synced from the cloud'); }
      else if ((ld.t || 0) > (d.t || 0) + 1000) this.push(true);
    } catch (e) { }
  },
  async board() {
    const n = v => Math.max(0, Math.min(1e7, +v || 0)) | 0;
    let rows = [];
    if (this.db) { const q = await this.timeout(this.db.collection('board').orderBy('g', 'desc').limit(50).get(), 10000); rows = q.docs.map(d => d.data()); }
    else { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('novaclash.acct.')) { const d = this.localDoc(k.slice(15)); if (d) rows.push({ n: d.u, g: d.g, b: 0, w: 0 }); } } if (!this.user) rows.push({ n: SAVE.d.name, g: SAVE.glory(), b: BY_ID[SAVE.d.sel].idx, w: SAVE.d.wins, me: 1 }); }
    return rows.filter(r => r && r.n).map(r => ({ n: String(r.n).slice(0, 16), g: n(r.g), b: n(r.b) % BRAWLERS.length, s: n(r.s) % SKINS.length, w: n(r.w), k: n(r.k), me: r.me || (this.user && this.idOf(r.n) === this.id) })).sort((a, b) => b.g - a.g).slice(0, 50);
  },
};
