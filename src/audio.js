// ===================== AUDIO (procedural synth) =====================
const AU = {
  ctx: null, master: null, sfx: null, mus: null, rev: null, noiseBuf: null, on: false,
  vol: { sfx: 0.7, mus: 0.45 }, musicMode: null, seqT: 0, step: 0, last: {},
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C();
    } catch (e) { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0.9;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.gain.value = this.vol.sfx; this.sfx.connect(this.master);
    this.mus = c.createGain(); this.mus.gain.value = this.vol.mus; this.mus.connect(this.master);
    // simple reverb
    this.rev = c.createConvolver();
    const len = c.sampleRate * 2.2, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.28; this.rev.connect(rg); rg.connect(this.master);
    this.noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const nd = this.noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.on = true;
    this.musTick = this.musTick.bind(this);
    setInterval(this.musTick, 50);
  },
  setVol() { if (!this.ctx) return; this.sfx.gain.value = this.vol.sfx; this.mus.gain.value = this.vol.mus; },
  tone(o) {
    // o: {f, f2, t(dur), type, v, at, dest, rev, delay, q, filt}
    if (!this.on) return; const c = this.ctx, t0 = c.currentTime + (o.delay || 0);
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t0 + (o.t || 0.2));
    if (o.det) osc.detune.value = o.det;
    const v = (o.v || 0.3);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + (o.at || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (o.t || 0.2));
    let node = osc;
    if (o.filt) { const f = c.createBiquadFilter(); f.type = o.filt; f.frequency.value = o.ff || 1200; f.Q.value = o.q || 1; osc.connect(f); node = f; }
    node.connect(g); g.connect(o.dest || this.sfx); if (o.rev) g.connect(this.rev);
    osc.start(t0); osc.stop(t0 + (o.t || 0.2) + 0.05);
  },
  noise(o) {
    if (!this.on) return; const c = this.ctx, t0 = c.currentTime + (o.delay || 0);
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = o.filt || 'bandpass'; f.frequency.setValueAtTime(o.f || 1000, t0);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t0 + (o.t || 0.2)); f.Q.value = o.q || 1;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(o.v || 0.3, t0 + (o.at || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (o.t || 0.2));
    s.connect(f); f.connect(g); g.connect(o.dest || this.sfx); if (o.rev) g.connect(this.rev);
    s.start(t0, Math.random()); s.stop(t0 + (o.t || 0.2) + 0.05);
  },
  // throttle identical sounds
  can(k, ms) { const n = performance.now(); if (this.last[k] && n - this.last[k] < ms) return false; this.last[k] = n; return true; },
  play(k, p = 1, vol = 1) {
    if (!this.on) return; vol = Math.max(0.05, Math.min(1, vol));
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
      case 'hit': if (!this.can('hit', 35)) return; this.tone({ f: R(500, 700) * p, f2: 150, t: 0.07, type: 'square', v: 0.09 * vol, filt: 'lowpass', ff: 2200 }); this.noise({ f: 2000, t: 0.05, v: 0.12 * vol }); break;
      case 'hurt': if (!this.can('hurt', 80)) return; this.tone({ f: 220, f2: 80, t: 0.15, type: 'sawtooth', v: 0.16, filt: 'lowpass', ff: 900 }); break;
      case 'explode': if (!this.can('ex', 50)) return; this.noise({ f: 1200, f2: 80, t: 0.6 * p, v: 0.5 * vol, filt: 'lowpass', q: 0.7, rev: 1 }); this.tone({ f: 110, f2: 30, t: 0.5 * p, v: 0.5 * vol }); break;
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
      case 'step': break;
      case 'crate': this.noise({ f: 900, f2: 200, t: 0.3, v: 0.3, rev: 1 }); this.tone({ f: 300, f2: 80, t: 0.2, type: 'square', v: 0.1 }); break;
      case 'deny': this.tone({ f: 200, t: 0.12, type: 'square', v: 0.08 }); this.tone({ f: 150, t: 0.15, type: 'square', v: 0.08, delay: 0.1 }); break;
    }
  },
  // ---------- music: lookahead step sequencer ----------
  music(mode) { this.musicMode = mode; if (this.ctx) { this.seqT = this.ctx.currentTime + 0.1; this.step = 0; } },
  musTick() {
    if (!this.on || !this.musicMode || this.ctx.state !== 'running') return;
    const c = this.ctx; const battle = this.musicMode === 'battle';
    const bpm = battle ? 124 : 100, sd = 60 / bpm / 4;
    if (this.seqT < c.currentTime) this.seqT = c.currentTime + 0.05;
    while (this.seqT < c.currentTime + 0.25) {
      this.schedStep(this.step, this.seqT, battle, sd); this.seqT += sd; this.step++;
    }
  },
  schedStep(s, t, battle, sd) {
    const c = this.ctx, d = this.mus, bar = Math.floor(s / 16) % 4, st = s % 16;
    // chord progression (minor, spacey): i - VI - III - VII
    const roots = [45, 41, 48, 43]; // A, F, C, G (midi)
    const r = roots[bar]; const mf = m => 440 * Math.pow(2, (m - 69) / 12);
    const env = (node, a, dur, v) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); node.connect(g); return g; };
    // bass
    if (battle ? st % 2 === 0 : (st % 4 === 0 || st === 10)) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mf(r - 12 + (st === 14 ? 12 : 0));
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(battle ? 900 : 500, t); f.frequency.exponentialRampToValueAtTime(150, t + sd * 1.8); f.Q.value = 6;
      o.connect(f); env(f, 0.005, sd * 1.9, battle ? 0.22 : 0.16).connect(d); o.start(t); o.stop(t + sd * 2);
    }
    // arp
    const arp = [0, 7, 12, 15, 19, 15, 12, 7];
    if (battle || st % 2 === 0) {
      const n = r + 12 + arp[(st) % 8] + (bar === 1 || bar === 3 ? -2 + 2 : 0);
      const o = c.createOscillator(); o.type = 'square'; o.frequency.value = mf(n);
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = battle ? 2600 : 1800;
      o.connect(f); const g = env(f, 0.003, sd * 0.9, battle ? 0.035 : 0.03); g.connect(d); g.connect(this.rev); o.start(t); o.stop(t + sd);
    }
    // pad on bar start
    if (st === 0) {
      [0, 3, 7, 10].forEach((iv, i) => {
        const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mf(r + 12 + iv + (iv === 3 && bar === 2 ? 1 : 0)); o.detune.value = (i - 1.5) * 9;
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
        o.connect(f); const g = env(f, 0.6, sd * 16, 0.022); g.connect(d); g.connect(this.rev); o.start(t); o.stop(t + sd * 16 + 0.1);
      });
    }
    // drums
    if (battle || s >= 64) {
      if (st % 4 === 0) { const o = c.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15); env(o, 0.002, 0.22, battle ? 0.5 : 0.3).connect(d); o.start(t); o.stop(t + 0.25); }
      if (st % 8 === 4) { const s2 = c.createBufferSource(); s2.buffer = this.noiseBuf; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; s2.connect(f); const g = env(f, 0.002, 0.18, battle ? 0.2 : 0.1); g.connect(d); g.connect(this.rev); s2.start(t, Math.random()); s2.stop(t + 0.2); }
      if (st % 2 === 1 || battle) { const s3 = c.createBufferSource(); s3.buffer = this.noiseBuf; const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000; s3.connect(f); env(f, 0.001, 0.04, st % 4 === 2 ? 0.06 : 0.03).connect(d); s3.start(t, Math.random()); s3.stop(t + 0.05); }
    }
  },
};
