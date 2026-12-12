// ===================== AUDIO (procedural synth) =====================
// battle music styles: each mode (and the Golden Hour / Neon Night variants) gets its own progression, groove and arp
// q: chord quality per bar ('M' major, 'm' minor); arp/pad thirds and sevenths follow it
const MSTY = [
  // 0 Pulse: the original driving minor four-on-the-floor (A F C G)
  { roots: [45, 41, 48, 43], q: 'mMMM', arp: [0, 7, 12, 15, 19, 15, 12, 7], bpm: 0, af: 2600, pf: 900, bass: st => st % 2 === 0, arpOn: () => true, kick: st => st % 4 === 0, snare: st => st % 8 === 4 },
  // 1 Breakbeat: Andalusian cadence (Am G F E), broken kick pattern, syncopated bass
  { roots: [45, 43, 41, 40], q: 'mMMM', arp: [0, 12, 7, 12, 15, 12, 7, 3], bpm: 6, af: 3000, pf: 1100, wave: 'sawtooth', arpV: 0.8, bass: st => [0, 3, 6, 8, 10, 14].includes(st), arpOn: st => st % 2 === 0 || st % 8 === 3, kick: (st, bar) => st === 0 || st === 6 || st === 10 || (bar === 3 && st === 14), snare: st => st === 4 || st === 12 },
  // 2 Anthem: heroic VI-VII-i rise (F G Am Am), driving eighth bass, open fifths in the arp
  { roots: [41, 43, 45, 45], q: 'MMmm', arp: [0, 7, 12, 19, 12, 7, 12, 7], bpm: -2, af: 2200, pf: 1300, wave: 'triangle', arpV: 1.6, arpLen: 1.6, lead: 0, bass: st => st % 2 === 0, arpOn: () => true, kick: (st, bar) => st % 4 === 0 || (bar % 2 === 1 && st === 14), snare: st => st % 8 === 4 },
  // 3 Golden Hour: warm major I-V-vi-IV (A E F#m D) with lush sevenths and a lilting shuffle
  { roots: [45, 40, 42, 38], q: 'MMmM', lush: 1, arp: [0, 3, 7, 10, 12, 10, 7, 3], bpm: -6, af: 2000, pf: 1500, wave: 'triangle', arpV: 1.7, arpLen: 1.3, lead: -3, bass: st => st % 4 === 0 || st === 7 || st === 11, arpOn: st => st % 2 === 0 || st === 15, kick: st => st === 0 || st === 7 || st === 8, snare: st => st % 8 === 4 },
  // 4 Neon Night: moody synthwave, half-time snare, rolling octave bass, wet gated arps (Am F Dm E)
  { roots: [45, 41, 38, 40], q: 'mMmM', arp: [0, 12, 3, 12, 7, 12, 10, 12], bpm: 0, af: 1500, pf: 700, wave: 'sawtooth', arpV: 0.9, arpLen: 0.6, wet: 1, lead: 0, bass: () => true, arpOn: () => true, kick: st => st === 0 || st === 10, snare: st => st === 8 },
];
const AU = {
  ctx: null, master: null, sfx: null, mus: null, rev: null, noiseBuf: null, on: false,
  vol: { sfx: 0.8, mus: 0.6 }, SFXK: 2.6, MUSK: 7.5, musicMode: null, seqT: 0, step: 0, last: {},
  init() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); this.unlockIOS(); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C();
    } catch (e) { return; }
    const c = this.ctx;
    // mix bus: glue compressor -> makeup gain -> brickwall limiter, so everything sits loud without clipping
    this.master = c.createGain(); this.master.gain.value = 1;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 8; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.18;
    const make = c.createGain(); make.gain.value = 2.4;
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
    this.master.connect(comp); comp.connect(make); make.connect(lim); lim.connect(c.destination); this.out = lim;
    if (navigator.audioSession) try { navigator.audioSession.type = 'playback'; } catch (e) { } // iOS: play even with the ringer switch on silent
    this.sfx = c.createGain(); this.sfx.gain.value = this.vol.sfx * this.SFXK; this.sfx.connect(this.master);
    // music: volume -> duck (dips under big hits) -> low-pass (muffles while you're knocked out) -> master
    this.mus = c.createGain(); this.mus.gain.value = this.vol.mus * this.MUSK;
    this.duck = c.createGain(); this.musF = c.createBiquadFilter(); this.musF.type = 'lowpass'; this.musF.frequency.value = 20000; this.musF.Q.value = 0.8;
    this.mus.connect(this.duck); this.duck.connect(this.musF); this.musF.connect(this.master);
    // reverb: stereo, decorrelated, with a short pre-delay, a few early reflections and a darker tail
    this.rev = c.createConvolver();
    const sr = c.sampleRate, len = sr * 2.4 | 0, ir = c.createBuffer(2, len, sr), pre = sr * 0.018 | 0;
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch); let lp = 0;
      for (let i = pre; i < len; i++) { const k = (i - pre) / (len - pre), damp = 0.25 + 0.7 * k; lp += ((Math.random() * 2 - 1) - lp) * (1 - damp); d[i] = lp * Math.pow(1 - k, 2.6) * 1.6; }
      for (let r = 0; r < 6; r++) { const at = pre + (sr * (0.011 + r * 0.013 + (ch ? 0.004 : 0)) | 0); if (at < len) d[at] += (r % 2 ? -1 : 1) * 0.5 / (r + 1); }
    }
    this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.3; this.rev.connect(rg); rg.connect(this.master);
    this.canPan = !!c.createStereoPanner;
    this.noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const nd = this.noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.on = true; this.unlockIOS();
    this.musTick = this.musTick.bind(this);
    setInterval(this.musTick, 50);
  },
  // iOS routes Web Audio through the ringer channel until a media element plays: loop a silent clip once to flip it
  unlockIOS() { if (this.ios || !/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) || !('ontouchend' in document)) return; this.ios = 1;
    try { const n = 4410, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
      w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 44100, true); v.setUint32(28, 88200, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
      const a = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); a.loop = true; a.setAttribute('playsinline', ''); a.play().catch(() => { this.ios = 0; }); this.iosEl = a; } catch (e) { } },
  setVol() { if (!this.ctx) return; this.sfx.gain.value = this.vol.sfx * this.SFXK; this.mus.gain.value = this.vol.mus * this.MUSK; },
  tone(o) {
    // o: {f, f2, t(dur), type, v, at, dest, rev, delay, q, filt}
    if (!this.on) return; this._n++; const c = this.ctx, t0 = c.currentTime + (o.delay || 0);
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t0 + (o.t || 0.2));
    if (o.det) osc.detune.value = o.det;
    const v = (o.v || 0.3);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + (o.at || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (o.t || 0.2));
    let node = osc;
    if (o.filt) { const f = c.createBiquadFilter(); f.type = o.filt; f.frequency.value = o.ff || 1200; f.Q.value = o.q || 1; osc.connect(f); node = f; }
    node.connect(g); g.connect(o.dest || this._dst || this.sfx); if (o.rev) g.connect(this.rev);
    osc.start(t0); osc.stop(t0 + (o.t || 0.2) + 0.05);
  },
  noise(o) {
    if (!this.on) return; this._n++; const c = this.ctx, t0 = c.currentTime + (o.delay || 0);
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = o.filt || 'bandpass'; f.frequency.setValueAtTime(o.f || 1000, t0);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t0 + (o.t || 0.2)); f.Q.value = o.q || 1;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(o.v || 0.3, t0 + (o.at || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (o.t || 0.2));
    s.connect(f); f.connect(g); g.connect(o.dest || this._dst || this.sfx); if (o.rev) g.connect(this.rev);
    s.start(t0, Math.random()); s.stop(t0 + (o.t || 0.2) + 0.05);
  },
  // throttle identical sounds
  can(k, ms) { const n = performance.now(); if (this.last[k] && n - this.last[k] < ms) return false; this.last[k] = n; return true; },
  // A sound made somewhere in the arena: soundFalloff() stores where, and play() pans it left/right
  // and rolls off its highs with distance, so off-screen fights sound off to the side and far away.
  spatial() {
    const px = this._px; this._px = null; this._dst = null;
    if (px == null || !this.canPan || typeof G === 'undefined' || !G.me) return;
    const c = this.ctx, dx = px - G.me.x, d = this._pd || 0; let pan = clamp(dx / 760, -1, 1) * 0.85; if (G.flip) pan = -pan;
    if (Math.abs(pan) < 0.04 && d < 260) return;
    const pn = c.createStereoPanner(); pn.pan.value = pan; let head = pn;
    if (d > 380) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(900, 16000 - d * 13); f.connect(pn); head = f; }
    pn.connect(this.sfx); this._dst = head; setTimeout(() => { try { pn.disconnect(); head.disconnect(); } catch (e) { } }, 2600);
  },
  // briefly dip the music under heavy hits so impacts punch through
  duckIt(amt, t) { if (!this.duck) return; const g = this.duck.gain, n = this.ctx.currentTime; g.cancelScheduledValues(n); g.setValueAtTime(Math.min(1, g.value), n); g.linearRampToValueAtTime(1 - amt, n + 0.03); g.linearRampToValueAtTime(1, n + t); },
  muffle(on) { if (!this.musF || this.muffled === !!on) return; this.muffled = !!on; const f = this.musF.frequency, n = this.ctx.currentTime; f.cancelScheduledValues(n); f.setValueAtTime(f.value, n); f.exponentialRampToValueAtTime(on ? 650 : 20000, n + (on ? 0.35 : 0.8)); },
  play(k, p = 1, vol = 1) {
    if (!this.on) { this._px = null; return; } vol = Math.max(0.05, Math.min(1, vol));
    this.spatial(); this._n = 0; this.sw(k, p, vol); if (this._n) this.punch(k, p, vol); this._dst = null;
  },
  // weight under the synth voices: a sub thump and a crisp transient so shots, hits and blasts land in the chest
  punch(k, p, vol) {
    const SHOT = { spread: 1, bolt: 1, burst: 0.8, lob: 1, beam: 1.1, boom: 1, cone: 1.2, chain: 0.9, homing: 0.8, mine: 0.6, wave: 1.2, flame: 0.4 }, R = (a, b) => a + Math.random() * (b - a);
    if (SHOT[k]) { const m = SHOT[k] * vol; this.tone({ f: R(140, 170), f2: 52, t: 0.1, type: 'sine', v: 0.16 * m }); this.noise({ f: 7000, t: 0.018, v: 0.1 * m, q: 0.7, filt: 'highpass' }); return; }
    switch (k) {
      case 'hit': this.tone({ f: 130 * p, f2: 48, t: 0.08, type: 'sine', v: 0.14 * vol }); this.noise({ f: 5000, t: 0.02, v: 0.08 * vol, filt: 'highpass' }); break;
      case 'kill': this.tone({ f: 95, f2: 38, t: 0.4, type: 'sine', v: 0.32 }); this.noise({ f: 4200, f2: 700, t: 0.22, v: 0.16, q: 0.8 }); [2637, 3520].forEach((f, i) => this.tone({ f, t: 0.35, type: 'triangle', v: 0.045, delay: 0.05 + i * 0.06, rev: 1 })); break;
      case 'explode': case 'meteor': case 'crack': this.tone({ f: 62, f2: 28, t: 0.7, type: 'sine', v: 0.36 * vol }); this.noise({ f: 2500, f2: 300, t: 0.5, v: 0.14 * vol, q: 0.6, rev: 1 }); break;
      case 'super': case 'od': this.tone({ f: 120, f2: 34, t: 0.55, type: 'sine', v: 0.3 }); this.noise({ f: 300, f2: 7000, t: 0.45, v: 0.09, q: 0.9, rev: 1 }); break;
      case 'hurt': this.tone({ f: 110, f2: 45, t: 0.14, type: 'sine', v: 0.22 }); break;
      case 'kick': case 'land': case 'goal': this.tone({ f: 100, f2: 40, t: 0.2, type: 'sine', v: 0.24 * vol }); break;
      case 'go': case 'win': this.tone({ f: 80, f2: 40, t: 0.5, type: 'sine', v: 0.25 }); this.noise({ f: 6000, t: 0.6, v: 0.05, q: 2, rev: 1 }); break;
    }
  },
  sw(k, p, vol) {
    const R = (a, b) => a + Math.random() * (b - a);
    switch (k) {
      case 'click': this.tone({ f: 900, f2: 1400, t: 0.06, type: 'square', v: 0.08, filt: 'lowpass', ff: 3000 }); this.tone({ f: 1800, t: 0.05, v: 0.05 }); break;
      case 'hover': if (this.can('hv', 60)) this.tone({ f: 1400, t: 0.04, v: 0.03, type: 'triangle' }); break;
      case 'back': this.tone({ f: 700, f2: 400, t: 0.1, type: 'triangle', v: 0.1 }); break;
      case 'spread': if (!this.can('sp', 40)) return; this.noise({ f: 2500, f2: 600, t: 0.16, v: 0.35 * vol, q: 0.8 }); this.tone({ f: 320 * p, f2: 90, t: 0.14, type: 'square', v: 0.12 * vol, filt: 'lowpass', ff: 1400 }); break;
      case 'bolt': if (!this.can('bo', 40)) return; this.tone({ f: 1800 * p, f2: 200, t: 0.22, type: 'sawtooth', v: 0.14 * vol, filt: 'lowpass', ff: 4000, rev: 1 }); this.noise({ f: 4000, t: 0.08, v: 0.15 * vol }); break;
      case 'burst': if (!this.can('bu', 30)) return; this.tone({ f: 1100 * p, f2: 300, t: 0.08, type: 'square', v: 0.09 * vol, filt: 'lowpass', ff: 3000 }); this.noise({ f: 3000, t: 0.05, v: 0.12 * vol }); break;
      case 'lob': this.tone({ f: 200, f2: 600, t: 0.25, type: 'triangle', v: 0.18 * vol }); this.noise({ f: 800, t: 0.12, v: 0.12 * vol }); break;
      case 'beam': this.tone({ f: 2400 * p, f2: 600, t: 0.3, type: 'sawtooth', v: 0.12 * vol, filt: 'bandpass', ff: 2000, q: 2, rev: 1 }); this.tone({ f: 120, f2: 60, t: 0.3, type: 'sine', v: 0.25 * vol }); break;
      case 'boom': this.tone({ f: 600, f2: 1200, t: 0.25, type: 'triangle', v: 0.12 * vol }); this.noise({ f: 1500, f2: 3000, t: 0.25, v: 0.1 * vol, q: 3 }); break;
      case 'cone': this.noise({ f: 600, f2: 2400, t: 0.16, v: 0.35 * vol, q: 1.5 }); this.tone({ f: 160, f2: 60, t: 0.15, v: 0.3 * vol }); break;
      case 'flame': if (!this.can('fl', 70)) return; this.noise({ f: 900, f2: 400, t: 0.18, v: 0.22 * vol, q: 0.6, filt: 'lowpass' }); break;
      case 'chain': this.noise({ f: 5000, t: 0.2, v: 0.2 * vol, q: 4 }); this.tone({ f: 80, f2: 40, t: 0.2, type: 'sawtooth', v: 0.15 * vol }); break;
      case 'homing': this.tone({ f: 500 * p, f2: 1500, t: 0.18, type: 'sine', v: 0.14 * vol, rev: 1 }); break;
      case 'mine': this.tone({ f: 1200, t: 0.05, type: 'square', v: 0.08 * vol }); this.tone({ f: 1200, t: 0.05, type: 'square', v: 0.08 * vol, delay: 0.1 }); break;
      case 'wave': this.tone({ f: 300, f2: 120, t: 0.35, type: 'sawtooth', v: 0.14 * vol, filt: 'lowpass', ff: 900, rev: 1 }); this.noise({ f: 400, t: 0.3, v: 0.12 * vol }); break;
      case 'hit': { if (!this.can('hit', 35)) return; const hk = this.hk; this.hk = null;
        // each weapon family confirms differently: pellets tick, heavy rounds thunk, flames sizzle, arcs buzz, waves thump
        if (hk === 'shot') { this.tone({ f: R(900, 1100) * p, f2: 400, t: 0.04, type: 'square', v: 0.06 * vol, filt: 'lowpass', ff: 3000 }); this.noise({ f: 4000, t: 0.03, v: 0.1 * vol, q: 2 }); }
        else if (hk === 'bolt' || hk === 'lance') { this.tone({ f: 180 * p, f2: 60, t: 0.14, type: 'sine', v: 0.2 * vol }); this.noise({ f: 3000, f2: 800, t: 0.08, v: 0.14 * vol }); this.tone({ f: 1400 * p, t: 0.05, type: 'triangle', v: 0.05 * vol, delay: 0.01 }); }
        else if (hk === 'flame') { this.noise({ f: 5000, f2: 2500, t: 0.12, v: 0.08 * vol, q: 1.2 }); }
        else if (hk === 'chain') { this.tone({ f: 120 * p, t: 0.09, type: 'sawtooth', v: 0.07 * vol, filt: 'bandpass', ff: 1800, q: 4 }); this.noise({ f: 6000, t: 0.04, v: 0.08 * vol, q: 6 }); }
        else if (hk === 'wave') { this.tone({ f: 300 * p, f2: 140, t: 0.12, type: 'sine', v: 0.14 * vol }); }
        else if (hk === 'homing' || hk === 'missile' || hk === 'drone' || hk === 'split') { this.tone({ f: 700 * p, f2: 1300, t: 0.06, type: 'triangle', v: 0.08 * vol }); this.noise({ f: 2600, t: 0.05, v: 0.1 * vol }); }
        else { this.tone({ f: R(500, 700) * p, f2: 150, t: 0.07, type: 'square', v: 0.09 * vol, filt: 'lowpass', ff: 2200 }); this.noise({ f: 2000, t: 0.05, v: 0.12 * vol }); }
        break; }
      case 'supk': { // a signature motif per super kind, layered over the shared cast sweep
        const k = this.sk, v = vol * 0.9; this.sk = null;
        switch (k) {
          case 'laser': this.tone({ f: 110, f2: 1760, t: 0.6, type: 'sawtooth', v: 0.09 * v, filt: 'lowpass', ff: 5000, rev: 1 }); break;
          case 'blackhole': this.tone({ f: 600, f2: 40, t: 0.8, type: 'sine', v: 0.22 * v, rev: 1 }); this.noise({ f: 400, f2: 60, t: 0.7, v: 0.12 * v, rev: 1 }); break;
          case 'heal': [0, 4, 7, 12].forEach((s, i) => this.tone({ f: 523 * Math.pow(2, s / 12), t: 0.5, type: 'sine', v: 0.07 * v, delay: i * 0.05, rev: 1 })); break;
          case 'freeze': [0, 7, 14, 19].forEach((s, i) => this.tone({ f: 1320 * Math.pow(2, s / 12), t: 0.25, type: 'triangle', v: 0.05 * v, delay: i * 0.04, rev: 1 })); this.noise({ f: 9000, t: 0.3, v: 0.05 * v, q: 8, rev: 1 }); break;
          case 'dash': case 'blink': case 'rift': case 'leap': case 'hook': this.noise({ f: 600, f2: 5000, t: 0.3, v: 0.2 * v, q: 1.5, rev: 1 }); this.tone({ f: 300, f2: 900, t: 0.2, type: 'triangle', v: 0.08 * v }); break;
          case 'shield': case 'bubble': case 'wall': this.tone({ f: 330, t: 0.5, type: 'triangle', v: 0.1 * v, rev: 1 }); this.tone({ f: 495, t: 0.5, type: 'triangle', v: 0.08 * v, rev: 1 }); this.noise({ f: 7000, t: 0.12, v: 0.06 * v, q: 5 }); break;
          case 'turret': case 'drones': [0, 0.07, 0.14].forEach((d, i) => this.tone({ f: 880 + i * 220, t: 0.06, type: 'square', v: 0.05 * v, delay: d, filt: 'lowpass', ff: 3000 })); break;
          case 'stun': case 'nova': this.tone({ f: 80, f2: 40, t: 0.4, type: 'sine', v: 0.25 * v }); this.noise({ f: 2500, f2: 300, t: 0.35, v: 0.18 * v, rev: 1 }); break;
          case 'cloak': case 'decoy': this.tone({ f: 1200, f2: 300, t: 0.4, type: 'sine', v: 0.08 * v, rev: 1 }); this.tone({ f: 1800, f2: 450, t: 0.4, type: 'sine', v: 0.05 * v, delay: 0.05, rev: 1 }); break;
          case 'buff': [0, 5, 9, 12].forEach((s, i) => this.tone({ f: 392 * Math.pow(2, s / 12), t: 0.16, type: 'square', v: 0.05 * v, delay: i * 0.06, filt: 'lowpass', ff: 3500, rev: 1 })); break;
          case 'orbital': case 'missile': case 'storm': this.tone({ f: 1600, f2: 400, t: 0.5, type: 'triangle', v: 0.07 * v, rev: 1 }); this.tone({ f: 1610, f2: 405, t: 0.5, type: 'triangle', v: 0.05 * v, rev: 1 }); break;
          case 'barrage': for (let i = 0; i < 5; i++) this.noise({ f: 1800, f2: 500, t: 0.06, v: 0.1 * v, delay: i * 0.05 }); break;
        }
        break; }
      case 'hurt': if (!this.can('hurt', 80)) return; this.tone({ f: 220, f2: 80, t: 0.15, type: 'sawtooth', v: 0.16, filt: 'lowpass', ff: 900 }); break;
      case 'thunder': { // p: 0 = sharp nearby crack, 1 = distant rumble
        if (!this.can('th', 120)) return; const far = p >= 1;
        if (!far) { this.noise({ f: 2500, f2: 600, t: 0.18, v: 0.35 * vol, filt: 'highpass', q: 0.5 }); this.noise({ f: 900, f2: 120, t: 0.5, v: 0.4 * vol, filt: 'lowpass', q: 0.8, rev: 1 }); }
        this.noise({ f: 260, f2: 45, t: 2.6, at: 0.12, v: 0.45 * vol, filt: 'lowpass', q: 0.9, rev: 1, delay: far ? 0 : 0.08 });
        this.noise({ f: 140, f2: 60, t: 1.4, at: 0.3, v: 0.3 * vol, filt: 'lowpass', q: 1.4, delay: 0.5 });
        this.tone({ f: 48, f2: 30, t: 2.2, at: 0.2, v: 0.22 * vol }); if (vol > 0.3) this.duckIt(0.2, 0.9); break; }
      case 'explode': if (!this.can('ex', 50)) return; if (vol > 0.6) this.duckIt(0.35, 0.45); this.noise({ f: 1200, f2: 80, t: 0.6 * p, v: 0.5 * vol, filt: 'lowpass', q: 0.7, rev: 1 }); this.tone({ f: 110, f2: 30, t: 0.5 * p, v: 0.5 * vol }); break;
      case 'super': this.tone({ f: 220, f2: 880, t: 0.35, type: 'sawtooth', v: 0.16, filt: 'lowpass', ff: 3000, rev: 1 }); this.tone({ f: 330, f2: 1320, t: 0.35, type: 'square', v: 0.07, rev: 1 }); this.noise({ f: 3000, f2: 600, t: 0.5, v: 0.2, rev: 1 }); break;
      case 'superReady': this.tone({ f: 660, t: 0.12, type: 'triangle', v: 0.12, rev: 1 }); this.tone({ f: 990, t: 0.18, type: 'triangle', v: 0.12, delay: 0.08, rev: 1 }); this.tone({ f: 1320, t: 0.3, type: 'triangle', v: 0.1, delay: 0.16, rev: 1 }); break;
      case 'tech': this.tone({ f: 1500, f2: 400, t: 0.2, type: 'square', v: 0.08, filt: 'bandpass', ff: 1500, q: 3, rev: 1 }); this.tone({ f: 2500, t: 0.1, v: 0.06, delay: 0.05 }); break;
      case 'od': for (let i = 0; i < 5; i++) this.tone({ f: 200 * Math.pow(1.5, i), t: 0.4, type: 'sawtooth', v: 0.06, delay: i * 0.05, filt: 'lowpass', ff: 4000, rev: 1 }); this.noise({ f: 200, f2: 6000, t: 0.8, v: 0.2, rev: 1 }); break;
      case 'pickup': if (!this.can('pk', 50)) return; this.tone({ f: 1046, t: 0.08, type: 'triangle', v: 0.12 }); this.tone({ f: 1568, t: 0.14, type: 'triangle', v: 0.1, delay: 0.05, rev: 1 }); break;
      case 'kill': this.tone({ f: 880, t: 0.1, type: 'square', v: 0.08 }); this.tone({ f: 1320, t: 0.2, type: 'square', v: 0.08, delay: 0.08, rev: 1 }); break;
      case 'die': this.tone({ f: 600, f2: 60, t: 0.7, type: 'sawtooth', v: 0.18, filt: 'lowpass', ff: 1500, rev: 1 }); this.noise({ f: 800, f2: 100, t: 0.7, v: 0.3, rev: 1 }); break;
      case 'beep': this.tone({ f: 880 * p, t: 0.12, type: 'square', v: 0.08, filt: 'lowpass', ff: 2500 }); break;
      case 'go': this.tone({ f: 1320, t: 0.4, type: 'square', v: 0.1, filt: 'lowpass', ff: 3000, rev: 1 }); this.tone({ f: 660, t: 0.4, type: 'sawtooth', v: 0.08, rev: 1 }); break;
      case 'win': [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone({ f, t: 0.5, type: 'triangle', v: 0.13, delay: i * 0.09, rev: 1 })); this.tone({ f: 261, t: 1.2, type: 'sawtooth', v: 0.08, delay: 0.4, filt: 'lowpass', ff: 1500, rev: 1 }); break;
      case 'lose': [440, 392, 349, 262].forEach((f, i) => this.tone({ f, t: 0.5, type: 'triangle', v: 0.12, delay: i * 0.15, rev: 1 })); break;
      case 'coin': if (!this.can('coin', 40)) return; this.tone({ f: 1975 * p, t: 0.08, type: 'square', v: 0.05 }); this.tone({ f: 2637 * p, t: 0.12, type: 'square', v: 0.05, delay: 0.05 }); break;
      case 'charge': this.tone({ f: 200 * p, f2: 400 * p, t: 0.15, type: 'sawtooth', v: 0.06, filt: 'lowpass', ff: 2000 }); break;
      case 'crack': this.noise({ f: 3000, f2: 500, t: 0.4, v: 0.3, rev: 1 }); this.tone({ f: 150, f2: 50, t: 0.4, v: 0.4 }); break;
      case 'reveal': [0, 4, 7, 12, 16].forEach((s, i) => this.tone({ f: 440 * Math.pow(2, (s + (p - 1) * 2) / 12), t: 0.6, type: 'triangle', v: 0.11, delay: i * 0.06, rev: 1 })); this.noise({ f: 6000, t: 1, v: 0.08, rev: 1 }); break;
      case 'upgrade': [0, 7, 12, 19].forEach((s, i) => this.tone({ f: 523 * Math.pow(2, s / 12), t: 0.35, type: 'square', v: 0.07, delay: i * 0.07, filt: 'lowpass', ff: 3000, rev: 1 })); break;
      case 'crate': this.noise({ f: 900, f2: 200, t: 0.3, v: 0.3, rev: 1 }); this.tone({ f: 300, f2: 80, t: 0.2, type: 'square', v: 0.1 }); break;
      case 'alarm': for (let i = 0; i < 3; i++) { this.tone({ f: 740, f2: 990, t: 0.16, type: 'square', v: 0.06, delay: i * 0.2, filt: 'lowpass', ff: 2600, rev: 1 }); } this.tone({ f: 2400, f2: 300, t: 1.2, type: 'sine', v: 0.05, delay: 0.6, rev: 1 }); break;
      case 'meteor': if (!this.can('met', 60)) return; this.noise({ f: 900, f2: 60, t: 0.9, v: 0.55 * vol, filt: 'lowpass', q: 0.8, rev: 1 }); this.tone({ f: 90, f2: 28, t: 0.7, v: 0.6 * vol }); this.noise({ f: 5000, f2: 1500, t: 0.18, v: 0.2 * vol, q: 1.5 }); if (vol > 0.5) this.duckIt(0.45, 0.5); break;
      case 'kick': this.tone({ f: 160, f2: 60, t: 0.14, type: 'sine', v: 0.32 * vol }); this.noise({ f: 1800, f2: 400, t: 0.1, v: 0.16 * vol, q: 1.2 }); this.tone({ f: 880, f2: 1320, t: 0.12, type: 'triangle', v: 0.05 * vol, delay: 0.02, rev: 1 }); break;
      case 'goal': { const up = p >= 1; this.noise({ f: 700, f2: 2400, t: 1.4, at: 0.25, v: 0.13, q: 0.6, rev: 1 }); // crowd swell + horn stab
        (up ? [0, 4, 7, 12] : [0, 3, 6]).forEach((s2, i) => { const f = 330 * Math.pow(2, s2 / 12); this.tone({ f, t: 0.9, at: 0.02, type: 'sawtooth', v: 0.05, delay: i * 0.03, filt: 'lowpass', ff: 2400, rev: 1 }); this.tone({ f: f * 2, t: 0.5, type: 'square', v: 0.025, delay: 0.12 + i * 0.07, filt: 'lowpass', ff: 3000 }); });
        this.tone({ f: 90, f2: 45, t: 0.5, v: 0.4 }); break; }
      case 'warp': this.tone({ f: 220, f2: 1760, t: 0.34, type: 'sine', v: 0.16 * vol, rev: 1 }); this.tone({ f: 330, f2: 2640, t: 0.3, type: 'triangle', v: 0.06 * vol, delay: 0.04, rev: 1 }); this.noise({ f: 3000, f2: 600, t: 0.4, v: 0.1 * vol, q: 3, rev: 1 }); this.tone({ f: 1320, f2: 1980, t: 0.18, type: 'sine', v: 0.05 * vol, delay: 0.16, rev: 1 }); break;
      case 'pad': this.tone({ f: 180, f2: 720, t: 0.28, type: 'triangle', v: 0.2 * vol, rev: 1 }); this.tone({ f: 360, f2: 1440, t: 0.22, type: 'sine', v: 0.08 * vol, delay: 0.03 }); this.noise({ f: 1200, f2: 4000, t: 0.3, v: 0.12 * vol, q: 2 }); break;
      case 'land': if (!this.can('land', 80)) return; this.noise({ f: 500, f2: 120, t: 0.22, v: 0.3 * vol, filt: 'lowpass' }); this.tone({ f: 120, f2: 50, t: 0.16, v: 0.3 * vol }); break;
      case 'heal': if (!this.can('heal', 120)) return; [0, 4, 7, 12].forEach((s2, i) => this.tone({ f: 660 * Math.pow(2, s2 / 12), t: 0.3, type: 'sine', v: 0.08 * vol, delay: i * 0.045, rev: 1 })); break;
      case 'bloom': this.tone({ f: 520, f2: 780, t: 0.3, type: 'triangle', v: 0.07 * vol, rev: 1 }); this.noise({ f: 6000, t: 0.25, v: 0.04 * vol, q: 3, rev: 1 }); break;
      case 'emote': { const n = [0, 4, 7, 9, 12, 16][p | 0] || 0; this.tone({ f: 523 * Math.pow(2, n / 12), f2: 523 * Math.pow(2, (n + 5) / 12), t: 0.18, type: 'triangle', v: 0.09 * vol, rev: 1 }); this.tone({ f: 1046 * Math.pow(2, n / 12), t: 0.12, type: 'sine', v: 0.05 * vol, delay: 0.09, rev: 1 }); break; }
      case 'whoosh': if (!this.can('wh', 90)) return; this.noise({ f: 400, f2: 2600, t: 0.22, v: 0.08, q: 1.2 }); break;
      case 'cheer': { const v = Math.min(1.5, vol * p); this.noise({ f: 900, f2: 1800, t: 1.3, at: 0.18, v: 0.11 * v, q: 0.5, rev: 1 }); this.noise({ f: 2600, f2: 3400, t: 0.9, at: 0.1, v: 0.05 * v, q: 1.2, rev: 1 }); [0, 0.22, 0.5].forEach((d, i) => this.tone({ f: 1900 + i * 260, f2: 2500 + i * 200, t: 0.18, type: 'sine', v: 0.03 * v, delay: d + 0.1 })); this.tone({ f: 110, f2: 55, t: 0.35, v: 0.22 * v }); break; }
      case 'heart': this.tone({ f: 70, f2: 45, t: 0.14, type: 'sine', v: 0.35 }); this.tone({ f: 65, f2: 40, t: 0.16, type: 'sine', v: 0.28, delay: 0.17 }); break;
      case 'step': { if (!this.can('st', 120)) return; const sf = this.surf || 0; // the arena floor decides the footstep
        if (sf === 1) { this.noise({ f: R(1800, 2600) * p, f2: 900, t: 0.09, v: 0.05 * vol, q: 2.5 }); this.noise({ f: R(3000, 4200), t: 0.05, v: 0.025 * vol, q: 3, delay: 0.025 }); } // snow crunch
        else if (sf === 2) { this.noise({ f: R(2600, 3400) * p, f2: 1500, t: 0.12, v: 0.03 * vol, q: 0.8 }); this.noise({ f: 300, f2: 120, t: 0.06, v: 0.035 * vol, filt: 'lowpass' }); } // sand
        else if (sf === 3) { this.tone({ f: R(170, 220) * p, f2: 130, t: 0.08, type: 'triangle', v: 0.05 * vol }); this.noise({ f: R(2200, 2800), t: 0.04, v: 0.03 * vol, q: 6 }); } // metal deck
        else this.noise({ f: R(260, 420) * p, f2: 120, t: 0.07, v: 0.06 * vol, filt: 'lowpass', q: 0.7 }); break; }
      case 'rustle': if (!this.can('ru', 180)) return; this.noise({ f: R(2500, 4000), f2: 1200, t: 0.28, v: 0.07 * vol, q: 0.9 }); break;
      case 'tick': this.tone({ f: 1320 * p, t: 0.06, type: 'square', v: 0.06, filt: 'lowpass', ff: 3200 }); this.tone({ f: 660 * p, t: 0.12, type: 'triangle', v: 0.06 }); break;
      case 'crit': if (!this.can('cr', 60)) return; this.tone({ f: 1760, f2: 2640, t: 0.09, type: 'square', v: 0.06, filt: 'lowpass', ff: 5000 }); this.tone({ f: 3520, t: 0.12, v: 0.05, delay: 0.04, rev: 1 }); break;
      case 'shield': if (!this.can('sh', 60)) return; this.tone({ f: 2200, f2: 1400, t: 0.14, type: 'triangle', v: 0.07 * vol, rev: 1 }); this.noise({ f: 7000, t: 0.08, v: 0.06 * vol, q: 4 }); break;
      case 'streak': [0, 4, 7, 12, 16, 19].forEach((s2, i) => this.tone({ f: 440 * Math.pow(2, (s2 + p * 2) / 12), t: 0.22, type: 'square', v: 0.05, delay: i * 0.04, filt: 'lowpass', ff: 3600, rev: 1 })); break;
      case 'voice': { const n = p | 0, ty = ['sine', 'triangle', 'square', 'sawtooth'][n % 4], f = 220 * Math.pow(2, ((n * 5) % 24) / 12); this.tone({ f, f2: f * (n % 3 === 0 ? 0.5 : n % 3 === 1 ? 1.5 : 0.8), t: 0.09, type: ty, v: (ty === 'sine' || ty === 'triangle' ? 0.07 : 0.035) * vol, filt: 'lowpass', ff: 2400 + (n % 5) * 600 }); break; }
      case 'emp': this.tone({ f: 1320, f2: 1980, t: 0.12, type: 'triangle', v: 0.06, rev: 1 }); this.noise({ f: 6000, f2: 2000, t: 0.14, v: 0.06, q: 2 }); break;
      case 'deny': this.tone({ f: 200, t: 0.12, type: 'square', v: 0.08 }); this.tone({ f: 150, t: 0.15, type: 'square', v: 0.08, delay: 0.1 }); break;
    }
  },
  // ---------- ambience: a quiet procedural bed per biome (wind, embers, night insects, forge hum) ----------
  ambient(mode) {
    this.surf = { uplink: 1, orbit: 2, raid: 3 }[mode] || 0;
    if (!this.on) return; const c = this.ctx;
    if (this.amb) { const A = this.amb; A.g.gain.setTargetAtTime(0.0001, c.currentTime, 0.3); setTimeout(() => { for (const n of A.nodes) try { n.stop ? n.stop() : 0; n.disconnect(); } catch (e) { } }, 1500); this.amb = null; }
    if (!mode) return;
    const g = c.createGain(); g.gain.value = 0.0001; g.connect(this.sfx); g.gain.setTargetAtTime(1, c.currentTime + 0.5, 1.2);
    const nodes = [g], src = () => { const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; s.start(c.currentTime, Math.random()); nodes.push(s); return s; };
    const lfo = (f, amt, target) => { const o = c.createOscillator(), k = c.createGain(); o.frequency.value = f; k.gain.value = amt; o.connect(k); k.connect(target); o.start(); nodes.push(o, k); };
    const bed = (type, f, q, v, lf, la) => { const s = src(), fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const vg = c.createGain(); vg.gain.value = v; s.connect(fl); fl.connect(vg); vg.connect(g); nodes.push(fl, vg); if (lf) lfo(lf, la, fl.frequency); return vg; };
    const k = { uplink: 'wind', orbit: 'ember', raid: 'forge', hunt: 'night', practice: 'night', skirmish: 'cosmic', duel: 'night', swarm: 'wind', rush: 'cosmic' }[mode] || 'night';
    if (k === 'wind') { const v = bed('bandpass', 500, 0.7, 0.05, 0.11, 260); lfo(0.07, 0.03, v.gain); bed('highpass', 5000, 0.5, 0.008); }
    if (k === 'ember') { bed('lowpass', 300, 0.5, 0.03, 0.05, 80); }
    if (k === 'forge') { bed('lowpass', 140, 1, 0.06, 0.08, 30); const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = 55; const og = c.createGain(); og.gain.value = 0.02; o.connect(og); og.connect(g); o.start(); nodes.push(o, og); }
    if (k === 'night') bed('lowpass', 700, 0.5, 0.015);
    if (k === 'cosmic') { const v = bed('bandpass', 1200, 2, 0.02, 0.05, 700); lfo(0.13, 0.012, v.gain); }
    const tod = typeof G !== 'undefined' && G.on !== undefined ? G.tod || 0 : 0;
    if (tod === 2) { bed('highpass', 4200, 0.4, 0.014); const r = bed('bandpass', 1100, 0.6, 0.01); lfo(0.09, 0.004, r.gain); } // soft rain hiss for the night storms
    if (tod === 1) bed('bandpass', 380, 0.6, 0.02, 0.06, 120); // warm evening breeze
    this.amb = { g, nodes, k, t: 0, tod, t2: 1 };
  },
  // sparse one-shots layered on the bed: crackles, chirps, distant twinkles
  ambTick(dt) {
    const A = this.amb; if (!A || !this.on) return; const R = (a, b) => a + Math.random() * (b - a), v = 0.6;
    if (A.tod) { A.t2 -= dt; if (A.t2 <= 0) { // golden hour: little birdsong; neon night: a chorus of crickets
      if (A.tod === 1) { A.t2 = R(2.5, 6); const f = R(2400, 3400), n = 2 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) this.tone({ f: f * (1 + (i % 2) * 0.12), f2: f * R(1.2, 1.45), t: 0.09, type: 'sine', v: 0.014 * v, delay: i * R(0.1, 0.16), dest: A.g, rev: 1 }); }
      else { A.t2 = R(0.35, 1.1); const f = R(4200, 5200); for (let i = 0; i < 2 + (Math.random() * 3 | 0); i++) this.tone({ f, t: 0.025, type: 'triangle', v: 0.009 * v, delay: i * 0.05, dest: A.g }); } } }
    // warp gates: a soft shimmering hum when you stand near one
    if (typeof G !== 'undefined' && G.on && G.me && G.map && G.map.warps && G.map.warps.length) { A.t3 = (A.t3 || 0) - dt; if (A.t3 <= 0) { A.t3 = R(0.9, 1.4); let d = 1e9; for (const w of G.map.warps) d = Math.min(d, Math.hypot(w.x - G.me.x, w.y - G.me.y)); if (d < 260) { const k = 1 - d / 260; this.tone({ f: 220, f2: 233, t: 1.2, at: 0.4, type: 'sine', v: 0.03 * k, dest: A.g }); this.tone({ f: R(1300, 1700), f2: R(1700, 2100), t: 0.5, at: 0.2, type: 'sine', v: 0.012 * k, dest: A.g, rev: 1 }); } } }
    A.t -= dt; if (A.t > 0) return;
    if (A.k === 'ember' || A.k === 'forge') { A.t = R(0.05, 0.4); this.noise({ f: R(2000, 6000), t: R(0.01, 0.03), v: R(0.01, 0.04) * v, q: 3, dest: A.g }); }
    else if (A.k === 'night') { A.t = R(0.6, 2.2); const f = R(3800, 4800); for (let i = 0; i < 3 + (Math.random() * 3 | 0); i++) this.tone({ f, t: 0.03, type: 'sine', v: 0.012 * v, delay: i * 0.07, dest: A.g }); }
    else if (A.k === 'cosmic') { A.t = R(1.2, 3.5); this.tone({ f: R(1500, 3200), t: 0.8, type: 'sine', v: 0.012 * v, rev: 1, dest: A.g }); }
    else A.t = 1;
  },
  // ---------- music: lookahead step sequencer ----------
  // key: semitone shift so each mode's battle theme sits in its own key; int (0..1): intensity, raised by the match
  music(mode, key, sty) { if (this.musicMode === mode && (key || 0) === this.key && (sty || 0) === this.styI) return; this.musicMode = mode; this.key = key || 0; this.styI = sty || 0; this.sty = MSTY[this.styI] || MSTY[0]; this.int = 0; if (this.musF) this.muffle(false); if (this.ctx) { this.seqT = this.ctx.currentTime + 0.1; this.step = 0; } },
  // 0..1 envelope that spikes on each kick drum, so visuals can pulse with the music
  beat() { if (!this.ctx || !this.on || !this.kicks || this.ctx.state !== 'running') return 0; const now = this.ctx.currentTime - (this.ctx.outputLatency || this.ctx.baseLatency || 0); let k = -1; for (const t of this.kicks) if (t <= now) k = t; return k < 0 ? 0 : Math.exp(-(now - k) * 7); },
  musTick() {
    if (!this.on || !this.musicMode || this.ctx.state !== 'running') return;
    const c = this.ctx; const battle = this.musicMode === 'battle';
    const bpm = battle ? 124 + (this.sty ? this.sty.bpm : 0) + (this.int > 0.5 ? 8 : 0) : 100, sd = 60 / bpm / 4;
    if (this.seqT < c.currentTime) this.seqT = c.currentTime + 0.05;
    while (this.seqT < c.currentTime + 0.25) {
      this.schedStep(this.step, this.seqT, battle, sd); this.seqT += sd; this.step++;
    }
  },
  schedStep(s, t, battle, sd) {
    const c = this.ctx, d = this.mus, bar = Math.floor(s / 16) % 4, st = s % 16;
    // chord progression (minor, spacey): i - VI - III - VII
    const S = battle && this.sty || MSTY[0], roots = S.roots, maj = S.q[bar] === 'M';
    const r = roots[bar] + (this.key || 0), hot = battle && this.int > 0.5;
    const third = n => { const m = ((n % 12) + 12) % 12; return maj && m === 3 ? n + 1 : maj && m === 10 && !S.lush ? n + 2 : maj && m === 10 ? n + 1 : n; }; const mf = m => 440 * Math.pow(2, (m - 69) / 12);
    const env = (node, a, dur, v) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); node.connect(g); return g; };
    // bass
    if (battle ? S.bass(st) : (st % 4 === 0 || st === 10)) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mf(r - 12 + (st === 14 ? 12 : 0));
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(battle ? 900 : 500, t); f.frequency.exponentialRampToValueAtTime(150, t + sd * 1.8); f.Q.value = 6;
      o.connect(f); env(f, 0.005, sd * 1.9, battle ? 0.22 : 0.16).connect(d); o.start(t); o.stop(t + sd * 2);
    }
    // arp
    const arp = S.arp;
    if (battle ? S.arpOn(st) : st % 2 === 0) {
      const n = r + 12 + third(arp[st % arp.length]);
      const o = c.createOscillator(); o.type = S.wave || 'square'; o.frequency.value = mf(n);
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = battle ? S.af : 1800;
      o.connect(f); const g = env(f, 0.003, sd * (S.arpLen || 0.9), battle ? 0.035 * (S.arpV || 1) : 0.03); g.connect(d); g.connect(this.rev); if (S.wet) g.connect(this.rev); o.start(t); o.stop(t + sd * Math.max(1, S.arpLen || 0.9));
    }
    // pad on bar start
    if (st === 0) {
      [0, 3, 7, 10].forEach((iv, i) => {
        const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mf(r + 12 + (battle ? third(iv) : iv + (iv === 3 && bar === 2 ? 1 : 0))); o.detune.value = (i - 1.5) * 9;
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = battle ? S.pf : 900;
        o.connect(f); const g = env(f, 0.6, sd * 16, 0.022); g.connect(d); g.connect(this.rev); o.start(t); o.stop(t + sd * 16 + 0.1);
      });
    }
    // lead: a pentatonic hook that comes in when the match heats up (last 30s, close score, Titan low)
    if (hot && st % 2 === 0) {
      const ph = [[12, 15, 17, 19, 22, 19, 17, 15], [24, 22, 19, 17, 19, 17, 15, 12], [12, 12, 15, 17, 19, 19, 22, 24], [22, 19, 17, 15, 17, 15, 12, 10]][bar], n = ph[(st / 2) | 0];
      if (st % 4 === 0 || (s * 7 + bar) % 3) { const o = c.createOscillator(); const lr = S.lead == null ? r : roots[0] + (this.key || 0) + S.lead; o.type = 'square'; o.frequency.value = mf(lr + 12 + n); const o2 = c.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = mf(lr + 12 + n); o2.detune.value = 12;
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(3400, t); f.frequency.exponentialRampToValueAtTime(900, t + sd * 1.8);
        o.connect(f); o2.connect(f); const g = env(f, 0.004, sd * 1.9, 0.03); g.connect(d); g.connect(this.rev); o.start(t); o2.start(t); o.stop(t + sd * 2); o2.stop(t + sd * 2); }
    }
    // menu: a soft bell melody over the pads once the groove is in
    if (!battle && s >= 32 && (st === 0 || st === 6 || st === 10 || (st === 14 && bar % 2))) {
      const n = [19, 15, 17, 12][(st / 4 | 0) % 4] + (bar === 2 ? 2 : 0), o = c.createOscillator(); o.type = 'sine'; o.frequency.value = mf(r + 24 + n);
      const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.value = mf(r + 24 + n) * 2.76; const g2 = c.createGain(); g2.gain.value = 0.25; o2.connect(g2);
      const g = env(o, 0.004, sd * 6, 0.028); g2.connect(g); g.connect(d); g.connect(this.rev); o.start(t); o2.start(t); o.stop(t + sd * 6); o2.stop(t + sd * 6);
    }
    // drums
    if (battle || s >= 64) {
      if (battle ? S.kick(st, bar) : st % 4 === 0) { (this.kicks || (this.kicks = [])).push(t); if (this.kicks.length > 8) this.kicks.shift(); const o = c.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15); env(o, 0.002, 0.22, battle ? 0.5 : 0.3).connect(d); o.start(t); o.stop(t + 0.25); }
      if (battle ? S.snare(st, bar) : st % 8 === 4) { const s2 = c.createBufferSource(); s2.buffer = this.noiseBuf; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; s2.connect(f); const g = env(f, 0.002, 0.18, battle ? 0.2 : 0.1); g.connect(d); g.connect(this.rev); s2.start(t, Math.random()); s2.stop(t + 0.2); }
      if (hot && st % 4 === 2) { const s4 = c.createBufferSource(); s4.buffer = this.noiseBuf; const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 5500; s4.connect(f); env(f, 0.002, 0.16, 0.05).connect(d); s4.start(t, Math.random()); s4.stop(t + 0.18); }
      if (hot && st === 15 && bar === 3) { const s5 = c.createBufferSource(); s5.buffer = this.noiseBuf; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(600, t - sd * 6); f.frequency.exponentialRampToValueAtTime(7000, t); s5.connect(f); const g = c.createGain(); g.gain.setValueAtTime(0.0001, t - sd * 6); g.gain.exponentialRampToValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); f.connect(g); g.connect(d); s5.start(Math.max(c.currentTime, t - sd * 6), Math.random()); s5.stop(t + 0.1); }
      if (st % 2 === 1 || battle) { const s3 = c.createBufferSource(); s3.buffer = this.noiseBuf; const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000; s3.connect(f); env(f, 0.001, 0.04, st % 4 === 2 ? 0.06 : 0.03).connect(d); s3.start(t, Math.random()); s3.stop(t + 0.05); }
    }
  },
};
