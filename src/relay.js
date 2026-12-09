// ===================== PUBLIC RELAY (multiplayer anywhere) =====================
// A tiny MQTT 3.1.1-over-WebSocket client that exposes the same "room" shape the game already
// uses (presence / peers / onPeers / join / leave / onConnection). It talks to several free public
// brokers at once, publishes to the ones that are up and merges what it hears, so players on
// GitHub Pages, phones and claude.ai can all meet in the same arenas without a server of our own.
const RELAY_BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const RELAY_NS = 'novaclash/v4/';
const RELAY = (() => {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const me = 'p' + Math.random().toString(36).slice(2, 10) + (Date.now() % 1e4).toString(36);
  const str = s => { const b = enc.encode(s); const o = new Uint8Array(b.length + 2); o[0] = b.length >> 8; o[1] = b.length & 255; o.set(b, 2); return o; };
  const cat = (...a) => { let n = 0; for (const x of a) n += x.length; const o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
  const pkt = (h, body) => { const len = []; let n = body.length; do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; len.push(d); } while (n); return cat(new Uint8Array([h]), new Uint8Array(len), body); };
  const safe = s => String(s || 'lobby').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 48) || 'lobby';

  // ---------- one broker link ----------
  class Link {
    constructor(url, hub) { this.url = url; this.hub = hub; this.up = false; this.pid = 1; this.buf = new Uint8Array(0); this.wait = 1; this.dead = false; this.open(); }
    open() {
      if (this.dead) return;
      let ws; try { ws = new WebSocket(this.url, 'mqtt'); } catch (e) { return this.retry(); }
      ws.binaryType = 'arraybuffer'; this.ws = ws;
      const to = setTimeout(() => { if (!this.up) try { ws.close(); } catch (e) { } }, 6000);
      ws.onopen = () => {
        const id = ('nc' + me + this.hub.links.indexOf(this)).slice(0, 23);
        const vh = cat(str('MQTT'), new Uint8Array([4, 2, 0, 20])); // level 4, clean session, keepalive 20s
        ws.send(pkt(0x10, cat(vh, str(id))));
      };
      ws.onmessage = ev => { this.buf = cat(this.buf, new Uint8Array(ev.data)); this.parse(); };
      ws.onclose = ws.onerror = () => { clearTimeout(to); if (this.ws !== ws) return; this.ws = null; const was = this.up; if (!was) this.failed = true; this.up = false; clearInterval(this.ping); if (was) this.hub.linkChanged(); this.retry(); };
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
        else if (type === 3) { const tl = (body[0] << 8) | body[1]; const topic = dec.decode(body.subarray(2, 2 + tl)); let off = 2 + tl; if ((b[0] >> 1) & 3) off += 2; this.hub.recv(topic, body.subarray(off)); }
      }
    }
    send(u8) { if (this.ws && this.ws.readyState === 1) { try { this.ws.send(u8); return true; } catch (e) { } } return false; }
    sub(topic) { if (!this.up) return; const id = (this.pid = (this.pid % 65000) + 1); this.send(pkt(0x82, cat(new Uint8Array([id >> 8, id & 255]), str(topic), new Uint8Array([0])))); }
    unsub(topic) { if (!this.up) return; const id = (this.pid = (this.pid % 65000) + 1); this.send(pkt(0xa2, cat(new Uint8Array([id >> 8, id & 255]), str(topic)))); }
    pub(topic, payload) { if (!this.up) return false; if (this.ws.bufferedAmount > 256e3) return false; return this.send(pkt(0x30, cat(str(topic), payload))); }
  }

  // ---------- hub: all links + all rooms ----------
  const hub = {
    links: [], rooms: new Map(), conSubs: [],
    up() { return this.links.some(l => l.up); },
    // publish on the first two healthy brokers in a fixed order so every client overlaps on the same ones
    pubLinks() { return this.links.filter(l => l.up).slice(0, 2); },
    linkUp(l) { for (const r of this.rooms.values()) { l.sub(r.topic + '+'); r.flush(true); } this.linkChanged(); },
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
      if (now - this.lastSent < 48) return;
      if (!this.dirty && now - this.lastSent < 1000) return;
      this.flush(false);
    }
    flush(force) {
      const body = JSON.stringify(this.mine); this.dirty = false; this.lastSent = performance.now();
      const u8 = enc.encode('{"s":' + (++this.seq) + ',"p":' + body + '}');
      if (u8.length > 12000) return;
      for (const l of hub.pubLinks()) l.pub(this.topic + me, u8);
    }
    got(peer, m) {
      if (m.bye) { if (this.peersM.delete(peer)) this.notify(); return; }
      const s = m.s | 0, p = m.p; if (!p || typeof p !== 'object') return;
      const cur = this.peersM.get(peer);
      if (cur && s <= cur.s && s > cur.s - 1000) return; // duplicate from a second broker, or out of order
      const fresh = !cur || JSON.stringify(cur.p) !== JSON.stringify(p);
      this.peersM.set(peer, { s, p, at: Date.now() });
      this.snapC = null;
      if (!cur || this.subs.length && fresh && this.key === 'lobby') this.notify();
    }
  }
  const room = name => hub.rooms.get(safe(name)) || new Room(name);

  let started = false;
  return {
    me,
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
