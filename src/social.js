// ===================== SOCIAL: parties, friends, chat and invites =====================
// Everything rides on lobby presence (the same channel that lists who's online), so it works on
// both transports: the public relay and the claude.ai room. A party is a shared code. The earliest
// joiner leads: they pick the mode and launch, everyone follows into the same arena, and the arena
// host seats the whole party on one team. Chat and invites are short rolling lists inside each
// player's presence, de-duplicated on arrival.
const PARTY_MAX = 3;
const BADW = /\b(f+u+c+k+\w*|s+h+i+t+\w*|bitch\w*|cunt\w*|dick\w*|asshole\w*|bastard\w*|nigg\w*|fag+\w*|retard\w*|whore\w*|slut\w*|kys)\b/gi;
const cleanMsg = s => String(s || '').replace(/[\u0000-\u001f​-‏‪-‮⁦-⁩]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80).replace(BADW, m => m[0] + '*'.repeat(m.length - 1));
const rid = n => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < n; i++) s += a[Math.random() * a.length | 0]; return s; };
const QUICK = ['GG!', 'Ready?', 'One more?', 'Nice one!', 'Join up!', 'brb'];
const CROWN = '<svg viewBox="0 0 24 24" class="crown"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="#ffd23a" stroke="#0b0420" stroke-width="2" stroke-linejoin="round"/></svg>';

const SOC = {
  code: '', pj: 0, ready: 0, go: null, kk: [], seenGo: 0, goInit: false, lastLead: '',
  log: { g: [], p: [] }, unread: { g: 0, p: 0 }, out: { g: [], p: [] }, mid: Date.now() % 1e9, sendT: [],
  invOut: [], seenIv: new Set(), seen: new Set(), pend: new Map(), held: [], fon: null, t0: 0, primed: false,
  tab: 'p', open: false, stab: 'on', M: null, mSig: '', mU: null,

  // ---------- identity & lists ----------
  uid() { const d = SAVE.d; if (!d.uid || typeof d.uid !== 'string') { d.uid = rid(10); SAVE.save(); } return d.uid; },
  lists() { const d = SAVE.d; for (const k of ['friends', 'recent', 'blocked']) if (!Array.isArray(d[k])) d[k] = []; if (d.chatG == null) d.chatG = 1; return d; },
  isFriend(u) { return this.lists().friends.some(f => f.u === u); },
  blocked(u) { return this.lists().blocked.includes(u); },
  // ---------- who's around ----------
  all() { return NET.lobbyPeers.filter(p => p.presence && p.presence.nm); },
  others() { const me = this.uid(); return NET.lobbyPeers.filter(p => !p.isMe && p.presence && p.presence.nm && typeof p.presence.u === 'string' && p.presence.u !== me); },
  byUid(u) { return this.others().find(p => p.presence.u === u); },
  info(u) { const p = this.byUid(u); if (p) return Object.assign({ on: true }, p.presence); const d = this.lists(); const f = d.friends.find(x => x.u === u) || d.recent.find(x => x.u === u); return f ? { u, nm: f.n, b: f.b | 0, sk: f.sk | 0, g: f.g | 0, on: false } : null; },
  myP() { const s = SAVE.d; return { me: true, u: this.uid(), nm: s.name, pj: this.pj, rd: this.ready, b: BY_ID[s.sel].idx, sk: SAVE.pilot(s.sel).skin | 0, s: NET.myStatus(), g: s.glory | 0, pm: s.mode, go: this.go }; },
  members() {
    if (!this.code) return [];
    if (this.M) return this.M;
    const seen = new Set([this.uid()]), list = [this.myP()];
    for (const p of this.others()) if (p.presence.pt === this.code && !seen.has(p.presence.u)) { seen.add(p.presence.u); list.push(Object.assign({ peer: p.peer }, p.presence)); }
    list.sort((a, b) => (fin(a.pj) - fin(b.pj)) || (a.u < b.u ? -1 : 1));
    return (this.M = list);
  },
  dirty() { this.M = null; },
  leader() { return this.members()[0] || null; },
  isLeader() { const l = this.leader(); return !l || !!l.me; },
  size() { return this.code ? Math.min(PARTY_MAX, this.members().length) : 1; },
  partyOf(P) { if (!P || !P.pt) return 0; let n = 0; for (const p of this.others()) if (p.presence.pt === P.pt) n++; if (this.code === P.pt) n++; return n; },
  // mode the party plays: the leader's
  mode() { const L = this.leader(); return L && !L.me && ONLINE_MODES.includes(L.pm) ? L.pm : SAVE.d.mode; },
  status(P) {
    if (!P) return 'Offline';
    if (P.on === false) return 'Offline';
    if ((P.s | 0) === 1) { const m = String(P.a || '').split('-')[1]; return MODES[m] ? `In ${MODES[m].n}` : 'In a match'; }
    if ((P.s | 0) === 2) return 'In a solo match';
    const n = this.partyOf(P); if (n > 1) return `In a party · ${Math.min(n, PARTY_MAX)}/${PARTY_MAX}`;
    return 'In base';
  },

  // a friend's public online match you (and your party) could hop into
  matchOf(P) {
    const a = String(P && P.a || ''); if ((P.s | 0) !== 1 || !/^arena-(hunt|rush|uplink|raid)-\d+/.test(a)) return '';
    const mode = a.split('-')[1], k = NET.arenaCounts()[a] || 0; return k + this.size() <= NET.cap(mode) ? a : '';
  },
  // ---------- presence ----------
  pres() {
    const now = Date.now(); this.invOut = this.invOut.filter(v => now - v[3] < 25000);
    const c = this.code;
    return {
      u: this.uid(), w: SAVE.d.wins | 0, s: NET.myStatus(),
      pt: c || null, pj: c ? this.pj : null, rd: c ? this.ready : null, pm: c ? SAVE.d.mode : null,
      go: c && this.go ? this.go : null, kk: c && this.kk.length ? this.kk.slice(-6) : null,
      cg: this.out.g.length ? this.out.g : null, cp: c && this.out.p.length ? this.out.p : null,
      iv: this.invOut.length ? this.invOut.map(v => v.slice(0, 3)) : null,
    };
  },
  push() { this.dirty(); NET.lobbyPresence(); UI.partyChanged(); },

  // ---------- incoming ----------
  sync() {
    if (!NET.room) return;
    this.dirty();
    const now = Date.now(), me = this.uid(), others = this.others();
    if (!this.t0) this.t0 = now; if (!this.primed && now - this.t0 > 2500) this.primed = true;
    const d = this.lists();
    // chat
    for (const p of others) {
      const P = p.presence; if (this.blocked(P.u)) continue;
      for (const [k, arr] of [['g', d.chatG ? P.cg : null], ['p', this.code && P.pt === this.code ? P.cp : null]]) {
        if (!Array.isArray(arr)) continue;
        for (const m of arr.slice(-3)) {
          if (!Array.isArray(m)) continue; const id = k + p.peer + ':' + (m[0] | 0); if (this.seen.has(id)) continue; this.seen.add(id);
          const ts = fin(m[2]) * 1000; if (ts && Math.abs(now - ts) > 600000) continue;
          const txt = cleanMsg(m[1]); if (!txt) continue;
          this.addMsg(k, { n: String(P.nm).slice(0, 16), u: P.u, b: clamp(P.b | 0, 0, BRAWLERS.length - 1), t: txt, ts: ts || now });
        }
      }
    }
    // invites addressed to me
    for (const p of others) {
      const P = p.presence; if (!Array.isArray(P.iv)) continue;
      for (const v of P.iv) {
        if (!Array.isArray(v) || v[0] !== me) continue; const id = p.peer + ':' + (v[2] | 0); if (this.seenIv.has(id)) continue; this.seenIv.add(id);
        const code = String(v[1] || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
        if (!code || this.blocked(P.u) || this.code === code) continue;
        this.gotInvite({ id: id.replace(/[^a-zA-Z0-9]/g, ''), from: String(P.nm).slice(0, 16), u: P.u, b: clamp(P.b | 0, 0, BRAWLERS.length - 1), sk: P.sk | 0, code, at: now });
      }
    }
    // party upkeep: overflow, kicks, launches, leadership and roster changes
    if (this.code) {
      const M = this.members(), L = M[0], mi = M.findIndex(m => m.me);
      if (M.length > PARTY_MAX && mi >= PARTY_MAX) { this.leave(true); UI.toast('That party is full', 1); }
      else if (L && !L.me) {
        if (Array.isArray(L.kk) && L.kk.includes(me)) { this.leave(true); UI.toast('You were removed from the party', 1); }
        else {
          const g = Array.isArray(L.go) ? L.go : null;
          if (!this.goInit) { this.goInit = true; this.seenGo = g ? fin(g[0]) : 0; }
          else if (g && fin(g[0]) > this.seenGo) { this.seenGo = fin(g[0]); this.follow(String(g[1] || '')); }
        }
      }
      if (this.code) {
        const M2 = this.members(), lu = M2[0] ? M2[0].u : '';
        if (this.lastLead && lu !== this.lastLead && M2[0] && M2[0].me && M2.length > 1) UI.toast('You lead the party now');
        this.lastLead = lu;
        const us = new Set(M2.map(m => m.u));
        if (this.mU && this.primed && !G.on) { for (const m of M2) if (!this.mU.has(m.u)) { UI.toast(`${m.nm} joined the party`); AU.play('reveal', 2); } for (const u of this.mU) if (!us.has(u)) { const f = this.info(u); UI.toast(`${f ? f.nm : 'A pilot'} left the party`); } }
        this.mU = us;
      }
    } else this.mU = null;
    // friends coming online
    const fu = new Set(others.filter(p => this.isFriend(p.presence.u)).map(p => p.presence.u));
    if (this.fon && this.primed && !G.on) for (const u of fu) if (!this.fon.has(u)) { const p = this.byUid(u); if (p) UI.toast(`★ ${p.presence.nm} is online`); }
    this.fon = fu;
    const sig = JSON.stringify(this.members().map(m => [m.u, m.nm, m.rd, m.s, m.b, m.sk, m.pm]));
    if (sig !== this.mSig) { this.mSig = sig; UI.partyChanged(); }
  },
  follow(a) {
    if (!/^arena-(hunt|rush|uplink|raid)-\d+/.test(a)) return;
    if (G.on && !G.over) { if (G.net && NET.arenaName === a) return; UI.toast('Your party started a match. Finish this one to join them.'); return; }
    this.ready = 0; UI.closeModal(); this.closeChat(); AU.play('reveal', 3);
    UI.joinOnline(a);
  },

  // ---------- party actions ----------
  reset() { this.ready = 0; this.go = null; this.kk = []; this.seenGo = 0; this.goInit = false; this.lastLead = ''; this.out.p = []; this.log.p = []; this.unread.p = 0; this.mU = null; this.dirty(); },
  create(silent) {
    if (NET.status !== 'online') { UI.deny('Connect to play with a party'); return false; }
    this.reset(); this.code = rid(5); this.pj = Date.now(); this.push();
    if (!silent) { UI.toast(`Party ${this.code} created. Invite friends!`); AU.play('reveal', 2); }
    return true;
  },
  join(code, fromInvite) {
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (code.length < 4) { UI.deny('Party codes are 4 to 8 letters'); return false; }
    if (NET.status !== 'online') { UI.deny('Connect to play with a party'); return false; }
    if (code === this.code) return true;
    const n = this.others().filter(p => p.presence.pt === code).length;
    if (n >= PARTY_MAX) { UI.deny('That party is full'); return false; }
    this.reset(); this.code = code; this.pj = Date.now(); this.push();
    UI.toast(n ? 'Joined the party!' : `Party ${code} is open. Friends can join with this code.`); AU.play('reveal', 2);
    return true;
  },
  leave(silent) { if (!this.code) return; this.code = ''; this.pj = 0; this.reset(); this.push(); if (!silent) UI.toast('You left the party'); },
  kick(u) { if (!this.isLeader()) return; if (!this.kk.includes(u)) this.kk.push(u); this.push(); const f = this.info(u); UI.toast(`${f ? f.nm : 'Pilot'} was removed`); },
  setReady(v) { this.ready = v ? 1 : 0; this.push(); AU.play(v ? 'upgrade' : 'back'); },
  invite(u) {
    if (NET.status !== 'online') return UI.deny('Connect to invite pilots');
    const f = this.byUid(u); if (!f) return UI.deny('That pilot is offline');
    if (!this.code) this.create(true);
    if (this.members().some(m => m.u === u)) return UI.toast(`${f.presence.nm} is already in your party`);
    if (this.members().length >= PARTY_MAX) return UI.deny('Your party is full');
    const now = Date.now(); if (this.invOut.some(v => v[0] === u && now - v[3] < 8000)) return UI.toast('Invite already sent');
    this.invOut = this.invOut.filter(v => v[0] !== u).slice(-2); this.invOut.push([u, this.code, ++this.mid, now]);
    this.push(); UI.toast(`Invite sent to ${f.presence.nm}`); AU.play('click');
  },
  joinOf(u) { const f = this.byUid(u); if (!f || !f.presence.pt) return UI.deny('They are not in a party'); if (this.join(f.presence.pt)) UI.partyChanged(); },
  // leader: launch the whole party (optionally into a chosen arena). Members: toggle ready.
  launch(arena) {
    const M = this.members(); if (M.length < 2) return false;
    if (!M[0].me) { if (arena) { UI.deny('Only the party leader can start a match'); return true; } this.setReady(!this.ready); return true; }
    const mode = arena ? arena.split('-')[1] : SAVE.d.mode;
    if (!ONLINE_MODES.includes(mode)) { UI.deny('Parties play Star Hunt, Core Rush, Uplink or Titan Raid. Pick one of those modes.'); return true; }
    if (NET.status !== 'online') { UI.deny('Not connected'); return true; }
    const busy = M.filter(m => !m.me && (m.s | 0)); if (busy.length) { UI.deny(`${busy[0].nm} is still in a match`); return true; }
    const nr = M.filter(m => !m.me && !m.rd);
    if (nr.length) { UI.deny(`Waiting for ${nr.map(m => m.nm).join(' & ')} to ready up`); if (!this.nudgeT || Date.now() - this.nudgeT > 6000) { this.nudgeT = Date.now(); this.send('p', 'Ready up?'); } return true; }
    const a = arena || NET.pickFor(mode, M.length);
    this.go = [Date.now(), a]; this.ready = 0; this.push();
    UI.joinOnline(a);
    return true;
  },

  // ---------- invites ----------
  gotInvite(inv) {
    this.pend.set(inv.id, inv);
    if (G.on || UI.scr === 'game' || UI.scr === 'loading') { this.held.push(inv); return; }
    this.showInvite(inv);
  },
  showHeld() { const now = Date.now(); const h = this.held; this.held = []; for (const inv of h) if (now - inv.at < 60000) this.showInvite(inv); },
  showInvite(inv) {
    const box = document.getElementById('invs'); if (!box) return;
    const el = document.createElement('div'); el.className = 'inv pan'; el.id = 'inv-' + inv.id;
    el.innerHTML = `<canvas width="52" height="52"></canvas><div class="it"><b>${esc(inv.from)}</b><span>invited you to their party</span></div><button class="btn green sm" data-a="invOk" data-v="${inv.id}">Join</button><button class="btn ghost sm" data-a="invNo" data-v="${inv.id}" aria-label="Decline">✕</button><i class="tbar"></i>`;
    box.appendChild(el); drawPortrait(el.querySelector('canvas'), BRAWLERS[inv.b], inv.sk);
    AU.play('reveal', 2); setTimeout(() => this.dropInvite(inv.id), 20000);
  },
  dropInvite(id) { const el = document.getElementById('inv-' + id); if (el) { el.classList.add('out'); setTimeout(() => el.remove(), 300); } this.pend.delete(id); },
  acceptInvite(id) { const inv = this.pend.get(id); this.dropInvite(id); if (!inv) return; if (this.join(inv.code, true)) UI.partyChanged(); },

  // ---------- chat ----------
  send(k, txt) {
    txt = cleanMsg(txt); if (!txt) return false;
    if (NET.status !== 'online') { UI.deny('Not connected'); return false; }
    if (k === 'p' && !this.code) { UI.deny('Join a party to use party chat'); return false; }
    const now = Date.now(); this.sendT = this.sendT.filter(t => now - t < 6000);
    if (this.sendT.length >= 3) { UI.deny('Slow down a little'); return false; }
    this.sendT.push(now);
    this.out[k].push([++this.mid, txt, Math.round(now / 1000)]); if (this.out[k].length > 3) this.out[k].shift();
    this.addMsg(k, { me: true, n: SAVE.d.name, u: this.uid(), b: BY_ID[SAVE.d.sel].idx, t: txt, ts: now });
    NET.lobbyPresence(); return true;
  },
  addMsg(k, m) {
    const L = this.log[k]; L.push(m); if (L.length > 60) L.shift();
    if (!m.me && (!this.open || this.tab !== k)) { this.unread[k]++; if (this.primed) AU.play('hover'); }
    if (!m.me && !this.open && this.primed && k === 'p' && !G.on) this.peek(m);
    this.renderChat(); this.badge();
  },
  peek(m) { const fab = document.getElementById('chatfab'); if (!fab) return; let b = document.getElementById('cpeek'); if (!b) { b = document.createElement('div'); b.id = 'cpeek'; fab.parentNode.appendChild(b); } b.innerHTML = `<b>${esc(m.n)}</b> ${esc(m.t)}`; b.className = 'show'; clearTimeout(this.peekT); this.peekT = setTimeout(() => b.className = '', 3200); },
  badge() { const n = this.unread.p + (SAVE.d.chatG ? this.unread.g : 0); const el = document.querySelector('#chatfab .badge'); if (el) { el.textContent = n > 9 ? '9+' : n; el.style.display = n ? '' : 'none'; } },
  renderChat() {
    const log = document.getElementById('clog'); if (!log || !this.open) return;
    const k = this.tab, L = this.log[k];
    document.querySelectorAll('#chatd .ctabs [data-v]').forEach(b => { b.classList.toggle('on', b.dataset.v === k); const u = b.querySelector('i'); if (u) { const n = this.unread[b.dataset.v]; u.textContent = n; u.style.display = n ? '' : 'none'; } });
    if (k === 'p' && !this.code) { log.innerHTML = `<div class="cempty"><p>Start a party to chat with your squad, or join a friend's.</p><button class="btn green sm" data-a="pCreate">Create party</button></div>`; return; }
    if (k === 'g' && !SAVE.d.chatG) { log.innerHTML = `<div class="cempty"><p>Global chat is off. Turn it on in Settings.</p></div>`; return; }
    log.innerHTML = L.length ? L.map(m => `<div class="cm${m.me ? ' me' : ''}"><b data-a="prof" data-v="${esc(m.u)}" style="color:${m.me ? '#7dffef' : BRAWLERS[m.b] ? BRAWLERS[m.b].c2 : '#fff'}">${esc(m.n)}</b><span>${esc(m.t)}</span></div>`).join('') : `<p class="mut cempty">${k === 'p' ? 'Say hi to your party!' : 'No messages yet. Be nice out there.'}</p>`;
    log.scrollTop = log.scrollHeight;
  },
  openChat(k) { this.open = true; if (k) this.tab = k; else if (!this.code && SAVE.d.chatG) this.tab = 'g'; this.unread[this.tab] = 0; const d = document.getElementById('chatd'); if (d) d.classList.add('open'); this.renderChat(); this.badge(); setTimeout(() => { const i = document.getElementById('cin'); if (i && matchMedia('(pointer:fine)').matches) i.focus(); }, 50); },
  closeChat() { this.open = false; const d = document.getElementById('chatd'); if (d) d.classList.remove('open'); },

  // ---------- friends / recent / block ----------
  toggleFriend(u) {
    const d = this.lists(), i = d.friends.findIndex(f => f.u === u);
    if (i >= 0) { d.friends.splice(i, 1); UI.toast('Removed from friends'); }
    else { const f = this.info(u); if (!f) return; if (d.friends.length >= 60) return UI.deny('Friend list is full'); d.friends.push({ u, n: String(f.nm).slice(0, 16), b: f.b | 0, sk: f.sk | 0, g: f.g | 0 }); UI.toast(`★ ${f.nm} added to friends`); AU.play('reveal', 2); }
    SAVE.save();
  },
  toggleBlock(u) {
    const d = this.lists(), i = d.blocked.indexOf(u);
    if (i >= 0) { d.blocked.splice(i, 1); UI.toast('Unblocked'); }
    else { d.blocked.push(u); d.friends = d.friends.filter(f => f.u !== u); this.log.g = this.log.g.filter(m => m.u !== u); this.log.p = this.log.p.filter(m => m.u !== u); UI.toast('Blocked. You won\'t see their chat or invites.'); }
    SAVE.save(); this.renderChat();
  },
  // remember who we just played with
  met(list) {
    const d = this.lists(), now = Date.now();
    for (const x of list) { if (!x.u || x.u === this.uid()) continue; d.recent = d.recent.filter(r => r.u !== x.u); d.recent.unshift({ u: x.u, n: String(x.n).slice(0, 16), b: x.b | 0, sk: x.sk | 0, m: x.m || '', t: now }); }
    d.recent = d.recent.slice(0, 24);
    // keep friends' names and looks fresh
    for (const f of d.friends) { const p = this.byUid(f.u); if (p) { f.n = String(p.presence.nm).slice(0, 16); f.b = p.presence.b | 0; f.sk = p.presence.sk | 0; f.g = p.presence.g | 0; } }
  },

  // ---------- body-level widgets: chat button, drawer and invite cards ----------
  mount() {
    if (document.getElementById('socx')) return;
    const x = document.createElement('div'); x.id = 'socx';
    x.innerHTML = `<button id="chatfab" class="pan" data-a="chatT" aria-label="Chat"><svg viewBox="0 0 24 24" class="ico"><path d="M4 5h16v11H10l-5 4v-4H4z" fill="#30f0ff" stroke="#0b0420" stroke-width="2" stroke-linejoin="round"/><circle cx="9" cy="10.5" r="1.3" fill="#0b0420"/><circle cx="12.5" cy="10.5" r="1.3" fill="#0b0420"/><circle cx="16" cy="10.5" r="1.3" fill="#0b0420"/></svg><i class="badge" style="display:none">0</i></button>
      <div id="chatd" class="pan" role="dialog" aria-label="Chat"><div class="ctabs"><button data-a="ctab" data-v="p">Party <i></i></button><button data-a="ctab" data-v="g">Global <i></i></button><button class="cx" data-a="chatX" aria-label="Close chat">✕</button></div>
        <div id="clog"></div><div class="cq">${QUICK.map((q, i) => `<button data-a="cq" data-v="${i}">${esc(q)}</button>`).join('')}</div>
        <div class="crow"><input id="cin" maxlength="80" placeholder="Say something…" autocomplete="off" aria-label="Chat message"><button class="btn sm" data-a="csend">Send</button></div></div>
      <div id="invs"></div>`;
    document.body.appendChild(x);
    x.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; AU.init(); UI.act(b.dataset.a, b.dataset.v, b); });
    x.addEventListener('keydown', e => { if (e.target.id === 'cin') { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); UI.act('csend'); } if (e.key === 'Escape') this.closeChat(); } });
    // ?party=CODE joins a friend's party once the multiplayer link is up
    const q = new URLSearchParams(location.search).get('party'); if (q) this.autoJoin = q;
  },
  ui() {
    const x = document.getElementById('socx'); if (!x) return;
    const sc = UI.scr, show = NET.status === 'online' && !['game', 'loading', 'title', 'pod'].includes(sc);
    x.className = (show ? 'on' : '') + ' scr-' + sc;
    if (!show) this.closeChat();
    if (show && this.held.length) this.showHeld();
    if (this.autoJoin && NET.status === 'online' && sc === 'home' && this.primed) { const c = this.autoJoin; this.autoJoin = null; this.join(c); }
    this.badge();
  },
};
