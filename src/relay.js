// ===================== PUBLIC RELAY (multiplayer anywhere) =====================
// A tiny MQTT 3.1.1-over-WebSocket client that exposes the same "room" shape the game already
// uses (presence / peers / onPeers / join / leave / onConnection). It talks to several free public
// brokers at once, publishes to the ones that are up and merges what it hears, so players on
// GitHub Pages, phones and claude.ai can all meet in the same arenas without a server of our own.
const RELAY_BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const RELAY_NS = 'novaclash/v5/'; // v5: keyframe + delta presence
const KV_NS = 'novaclash/acct1/'; // retained messages: the account cloud (see account.js)
const RELAY = (() => {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const me = 'p' + Math.random().toString(36).slice(2, 10) + (Date.now() % 1e4).toString(36);
  const str = s => { const b = enc.encode(s); const o = new Uint8Array(b.length + 2); o[0] = b.length >> 8; o[1] = b.length & 255; o.set(b, 2); return o; };
  const cat = (...a) => { let n = 0; for (const x of a) n += x.length; const o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
  const pkt = (h, body) => { const len = []; let n = body.length; do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; len.push(d); } while (n); return cat(new Uint8Array([h]), new Uint8Array(len), body); };
  const safe = s => String(s || 'lobby').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 48) || 'lobby';

  // ---------- one broker link ----------
  class Link {
    constructor(url, hub) { this.url = url; this.hub = hub; this.up = false; this.pid = 1; this.buf = new Uint8Array(0); this.wait = 1; this.dead = false; this.acks = new Map(); this.subs = new Map(); this.open(); }
    open() {
      if (this.dead) return;
      let ws; try { ws = new WebSocket(this.url, 'mqtt'); } catch (e) { return this.retry(); }
      ws.binaryType = 'arraybuffer'; this.ws = ws;
      const to = setTimeout(() => { if (!this.up) try { ws.close(); } catch (e) { } }, 10000);
      ws.onopen = () => {
        const id = ('nc' + me + this.hub.links.indexOf(this)).slice(0, 23);
        const vh = cat(str('MQTT'), new Uint8Array([4, 2, 0, 20])); // level 4, clean session, keepalive 20s
        ws.send(pkt(0x10, cat(vh, str(id))));
      };
      ws.onmessage = ev => { this.buf = cat(this.buf, new Uint8Array(ev.data)); this.parse(); };
      ws.onclose = ws.onerror = () => { clearTimeout(to); if (this.ws !== ws) return; this.ws = null; const was = this.up; if (!was) this.failed = true; this.up = false; clearInterval(this.ping); for (const f of this.acks.values()) f(false); this.acks.clear(); for (const f of this.subs.values()) f(false); this.subs.clear(); if (was) this.hub.linkChanged(); this.retry(); };
    }
    retry() { if (this.dead) return; setTimeout(() => this.open(), this.wait * 1000 * (0.7 + Math.random() * 0.6)); this.wait = Math.min(20, this.wait * 2); }
    parse() {
      for (;;) {
        const b = this.buf; if (b.length < 2) return;
        let mul = 1, len = 0, i = 1, d;
        do { if (i >= b.length) return; d = b[i++]; len += (d & 127) * mul; mul *= 128; } while (d & 128);
        if (b.length < i + len) return;
        const type = b[0] >> 4, body = b.subarray(i, i + len); this.buf = b.slice(i + len);
        if (type === 2) { if (body[1] === 0) { this.up = true; this.wait = 1; this.ping = setInterval(() => this.send(new Uint8Array([0xc0, 0])), 15000); this.hub.linkUp(this); } else { try { this.ws.close(); } catch (e) { } } }
        else if (type === 3) { const tl = (body[0] << 8) | body[1]; const topic = dec.decode(body.subarray(2, 2 + tl)); let off = 2 + tl; if ((b[0] >> 1) & 3) off += 2; if (topic.startsWith(KV_NS)) this.hub.kvRecv(this, topic, body.slice(off)); else this.hub.recv(topic, body.subarray(off)); }
        else if (type === 4 || type === 9) { const id = (body[0] << 8) | body[1], m = type === 4 ? this.acks : this.subs, f = m.get(id); if (f) { m.delete(id); f(true); } }
      }
    }
    send(u8) { if (this.ws && this.ws.readyState === 1) { try { this.ws.send(u8); return true; } catch (e) { } } return false; }
    sub(topic, done) { if (!this.up) return; const id = (this.pid = (this.pid % 65000) + 1); if (done) this.subs.set(id, done); this.send(pkt(0x82, cat(new Uint8Array([id >> 8, id & 255]), str(topic), new Uint8Array([0])))); }
    // retained, QoS 1: resolves true once the broker has stored it
    keep(topic, payload, ms = 8000) {
      return new Promise(res => {
        if (!this.up) return res(false);
        const id = (this.pid = (this.pid % 65000) + 1); const t = setTimeout(() => { this.acks.delete(id); res(false); }, ms);
        this.acks.set(id, ok => { clearTimeout(t); res(ok); });
        if (!this.send(pkt(0x33, cat(str(topic), new Uint8Array([id >> 8, id & 255]), payload)))) { clearTimeout(t); this.acks.delete(id); res(false); }
      });
    }
    unsub(topic) { if (!this.up) return; const id = (this.pid = (this.pid % 65000) + 1); this.send(pkt(0xa2, cat(new Uint8Array([id >> 8, id & 255]), str(topic)))); }
    pub(topic, payload) { if (!this.up) return false; if (this.ws.bufferedAmount > 256e3) return false; return this.send(pkt(0x30, cat(str(topic), payload))); }
  }

  // ---------- hub: all links + all rooms ----------
  const hub = {
    links: [], rooms: new Map(), conSubs: [],
    up() { return this.links.some(l => l.up); },
    // publish on the first two healthy brokers in a fixed order so every client overlaps on the same ones
    pubLinks() { return this.links.filter(l => l.up).slice(0, 2); },
    linkUp(l) { for (const r of this.rooms.values()) { l.sub(r.topic + '+'); r.flush(true); } for (const f of this.watches.keys()) l.sub(f); this.linkChanged(); },
    // ----- key/value over retained messages -----
    watches: new Map(), reads: new Set(),
    kvRecv(link, topic, u8) {
      for (const [f, fns] of this.watches) if (topicMatch(f, topic)) for (const fn of fns) try { fn(topic, u8, link); } catch (e) { }
      for (const r of this.reads) if (topicMatch(r.f, topic)) r.got(link, topic, u8);
    },
    linkChanged() { const u = this.up(); for (const f of this.conSubs) f(u); for (const r of this.rooms.values()) r.conn(u); },
    recv(topic, payload) {
      if (!topic.startsWith(RELAY_NS)) return; const rest = topic.slice(RELAY_NS.length); const k = rest.lastIndexOf('/'); if (k < 0) return;
      const r = this.rooms.get(rest.slice(0, k)); const peer = rest.slice(k + 1); if (!r || peer === me) return;
      let m; try { m = JSON.parse(dec.decode(payload)); } catch (e) { return; } if (!m || typeof m !== 'object') return;
      r.got(peer, m);
    },
  };

  class Room {
    constructor(name) {
      this.name = name; this.key = safe(name); this.topic = RELAY_NS + this.key + '/';
      this.mine = {}; this.seq = 0; this.peersM = new Map(); this.subs = []; this.errs = []; this.cons = []; this.dirty = true; this.lastSent = 0; this.lastBody = ''; this.alive = true; this.snapC = null;
      hub.rooms.set(this.key, this);
      for (const l of hub.links) l.sub(this.topic + '+');
      this.iv = setInterval(() => this.pump(), 50);
    }
    // ----- room API -----
    presence(patch) {
      if (!this.alive) return Promise.reject({ code: 'not_permitted' });
      for (const k in patch) { if (patch[k] === null) delete this.mine[k]; else this.mine[k] = patch[k]; }
      this.dirty = true; this.snapC = null; this.pump(); return Promise.resolve();
    }
    peers() {
      if (this.snapC) return this.snapC;
      const out = [Object.freeze({ peer: me, isMe: true, sameTab: true, kind: 'viewer', guest: false, presence: this.mine, updatedAt: Date.now() })];
      for (const [k, v] of this.peersM) out.push(Object.freeze({ peer: k, isMe: false, sameTab: false, kind: 'viewer', guest: false, presence: v.p, updatedAt: v.at }));
      return (this.snapC = Object.freeze(out));
    }
    onPeers(fn, err) { this.subs.push(fn); if (err) this.errs.push(err); setTimeout(() => fn({ peers: this.peers(), joined: [], left: [], updated: [] }), 0); return () => { this.subs = this.subs.filter(f => f !== fn); }; }
    onConnection(fn) { this.cons.push(fn); setTimeout(() => fn(hub.up())); return () => { this.cons = this.cons.filter(f => f !== fn); }; }
    connected() { return hub.up(); }
    async join(name) { return room(name); }
    async leave() {
      if (!this.alive) return; this.alive = false; clearInterval(this.iv);
      const bye = enc.encode('{"bye":1}'); for (const l of hub.pubLinks()) l.pub(this.topic + me, bye);
      for (const l of hub.links) l.unsub(this.topic + '+');
      hub.rooms.delete(this.key);
    }
    emit() { return Promise.reject({ code: 'not_permitted' }); }
    on() { return () => { }; }
    // ----- internals -----
    conn(u) { for (const f of this.cons) f(u); }
    notify() { this.snapC = null; const p = this.peers(); for (const f of this.subs) try { f({ peers: p, joined: [], left: [], updated: [] }); } catch (e) { } }
    // send at most 20 times a second; resend unchanged presence once a second as a heartbeat
    pump() {
      const now = performance.now();
      let ch = false; for (const [k, v] of this.peersM) if (Date.now() - v.at > 4000) { this.peersM.delete(k); ch = true; }
      if (ch) this.notify();
      if (now - this.lastSent < 48) { if (this.dirty && !this.soonT) this.soonT = setTimeout(() => { this.soonT = 0; if (this.alive) this.pump(); }, 49 - (now - this.lastSent)); return; }
      if (!this.dirty && now - this.lastSent < 1000) return;
      this.flush(false);
    }
    // a full keyframe once a second (and at once when someone new shows up); in between only the keys
    // that differ from that keyframe, so names, loadouts, broken-wall lists and other slow fields ride along once
    flush(force) {
      const now = performance.now(); this.dirty = false; this.lastSent = now; let u8;
      if (force || this.wantKey || !this.kf || now - this.kf.at > 1000) {
        this.wantKey = false; const vals = {}; for (const k in this.mine) vals[k] = JSON.stringify(this.mine[k]);
        this.kf = { id: ((this.kf && this.kf.id) | 0) % 1e6 + 1, at: now, vals };
        u8 = enc.encode('{"s":' + (++this.seq) + ',"k":' + this.kf.id + ',"p":' + JSON.stringify(this.mine) + '}');
      } else {
        const V = this.kf.vals; let d = '', n = 0;
        for (const k in this.mine) { const j = JSON.stringify(this.mine[k]); if (j !== V[k]) { d += (n++ ? ',' : '') + JSON.stringify(k) + ':' + j; } }
        for (const k in V) if (!(k in this.mine)) d += (n++ ? ',' : '') + JSON.stringify(k) + ':null';
        u8 = enc.encode('{"s":' + (++this.seq) + ',"b":' + this.kf.id + ',"d":{' + d + '}}');
      }
      if (u8.length > 12000) return;
      for (const l of hub.pubLinks()) l.pub(this.topic + me, u8);
    }
    got(peer, m) {
      if (m.bye) { if (this.peersM.delete(peer)) this.notify(); return; }
      const s = m.s | 0, cur = this.peersM.get(peer);
      if (cur && s <= cur.s && s > cur.s - 1000) return; // duplicate from a second broker, or out of order
      let p = m.p, base = cur && cur.base;
      if (p && typeof p === 'object') base = { id: m.k | 0, p };
      else if (m.d && typeof m.d === 'object' && base && base.id === (m.b | 0)) { p = Object.assign({}, base.p); for (const k in m.d) { if (k === '__proto__') continue; if (m.d[k] === null) delete p[k]; else p[k] = m.d[k]; } }
      else return; // a delta against a keyframe we never got: the next keyframe (within a second) catches us up
      if (!cur) this.wantKey = true; // someone new: send them a full keyframe right away
      const fresh = !cur || JSON.stringify(cur.p) !== JSON.stringify(p);
      this.peersM.set(peer, { s, p, base, at: Date.now() });
      this.snapC = null;
      if (!cur || this.subs.length && fresh && this.key === 'lobby') this.notify();
    }
  }
  const room = name => hub.rooms.get(safe(name)) || new Room(name);
  const topicMatch = (f, t) => { const a = f.split('/'), b = t.split('/'); for (let i = 0; i < a.length; i++) { if (a[i] === '#') return true; if (i >= b.length || (a[i] !== '+' && a[i] !== b[i])) return false; } return a.length === b.length; };
  const ready = ms => new Promise(res => { if (hub.up()) return res(true); const t0 = Date.now(), iv = setInterval(() => { if (hub.up() || Date.now() - t0 > ms || (hub.links.length && hub.links.every(l => l.dead)) || navigator.onLine === false) { clearInterval(iv); res(hub.up()); } }, 100); });
  // Every healthy broker gets the write and is asked on a read, so the account survives any one of
  // them losing its data; readers see what each broker holds and pick the newest copy themselves.
  const kv = {
    up: () => hub.up(),
    ready,
    // retained values under a topic filter: Map(topic -> [{ u8, url }]), one entry per broker that had it
    async get(filter, grace = 500, max = 6000) {
      if (!(await ready(8000))) return null;
      const links = hub.links.filter(l => l.up); const out = new Map();
      return new Promise(res => {
        let left = links.length, fin = false; const st = new Map(); const tmr = setTimeout(() => end(), max);
        const r = { f: filter, got(l, topic, u8) { if (!st.has(l)) return; const s = st.get(l); s.last = Date.now(); if (!out.has(topic)) out.set(topic, []); out.get(topic).push({ u8, url: l.url }); } };
        const end = () => { if (fin) return; fin = true; clearTimeout(tmr); hub.reads.delete(r); for (const l of links) if (!hub.watches.has(filter)) l.unsub(filter); res(out); };
        hub.reads.add(r);
        for (const l of links) {
          const s = { last: 0, acked: false }; st.set(l, s);
          l.sub(filter, ok => { s.acked = true; s.last = Math.max(s.last, Date.now()); if (!ok) { if (--left <= 0) end(); return; }
            // brokers send retained messages straight after the SUBACK: wait until they go quiet
            const iv = setInterval(() => { if (fin) return clearInterval(iv); if (Date.now() - s.last >= grace) { clearInterval(iv); if (--left <= 0) end(); } }, 60); });
        }
        if (!links.length) end();
      });
    },
    // store on every healthy broker; resolves with how many confirmed
    async put(topic, u8) { const ls = hub.links.filter(l => l.up); const r = await Promise.all(ls.map(l => l.keep(topic, u8))); return r.filter(Boolean).length; },
    watch(filter, fn) { let s = hub.watches.get(filter); if (!s) { hub.watches.set(filter, s = new Set()); for (const l of hub.links) l.sub(filter); } s.add(fn);
      return () => { s.delete(fn); if (!s.size) { hub.watches.delete(filter); for (const l of hub.links) l.unsub(filter); } }; },
  };

  let started = false;
  return {
    me, kv, NS: KV_NS,
    // the brokers to use: ?relay=wss://a,wss://b overrides the public ones
    urls() { const q = new URLSearchParams(location.search).get('relay'); const u = q ? q.split(',').filter(x => /^wss?:\/\//.test(x)) : []; return u.length ? u : RELAY_BROKERS; },
    start(urls) { if (started) return; started = true; for (const u of urls) hub.links.push(new Link(u, hub)); },
    // resolves with the lobby once a broker answers, or null after the timeout
    open(urls, ms = 4500) {
      this.start(urls);
      return new Promise(res => {
        if (hub.up()) return res(room('lobby'));
        const f = u => { if (u) { clearTimeout(t); clearInterval(iv); hub.conSubs = hub.conSubs.filter(x => x !== f); res(room('lobby')); } };
        const done = () => { clearInterval(iv); hub.conSubs = hub.conSubs.filter(x => x !== f); res(null); };
        const t = setTimeout(done, ms);
        // give up early once every broker has refused at least once (offline, or blocked by the host page)
        const iv = setInterval(() => { if (hub.up()) return clearInterval(iv); if (hub.links.every(l => l.failed)) { clearTimeout(t); done(); } }, 150);
        hub.conSubs.push(f);
      });
    },
    stop() { for (const l of hub.links) { l.dead = true; try { l.ws && l.ws.close(); } catch (e) { } } },
    onConnection(fn) { hub.conSubs.push(fn); },
    bye() { for (const r of [...hub.rooms.values()]) r.leave(); },
    stats() { return hub.links.map(l => ({ url: l.url, up: l.up })); },
  };
})();
