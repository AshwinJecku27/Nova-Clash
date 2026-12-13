// ===================== BOOT =====================
performance.mark('b0'); SAVE.load();
try { icoPrep(() => document.querySelectorAll('svg.ico[data-k]').forEach(s => { const u = ICO_IMG[s.dataset.k]; if (!u) return; const im = document.createElement('img'); im.className = s.getAttribute('class'); im.src = u; im.alt = ''; im.draggable = false; s.replaceWith(im); })); } catch (e) { }
CV = document.getElementById('cv'); CX = CV.getContext('2d');
performance.mark('b1'); R3.init(); performance.mark('b2');
resize(); addEventListener('resize', () => { resize(); R3.resize(); });
setupInput();
SOC.mount();
performance.mark('b3'); UI.init(); performance.mark('b4');
ACCT.init().then(() => UI.acctChanged());
AU.vol = SAVE.d.vol;
NET.init();
requestAnimationFrame(frame); performance.mark('b5');
// the CSS splash covers shader warm-up; once the title has drawn a couple of real frames the bar fills, then the splash
// warps away (zooms past the camera) as the title screen animates in underneath
{ let n = 0, done = 0; const bt = document.getElementById('boot'); const f = () => { if (done) return; if (++n < 3) return requestAnimationFrame(f); done = 1; if (!bt) return; if (window.__bp) window.__bp(100, 'Ready!');
    setTimeout(() => { bt.classList.add('out'); document.body.classList.add('booted'); setTimeout(() => bt.remove(), 600); }, 320); };
  requestAnimationFrame(f); setTimeout(() => { n = 9; f(); }, 1500); }
document.addEventListener('visibilitychange', () => { if (document.hidden) ACCT.flush(); if (document.hidden && AU.ctx) AU.ctx.suspend(); else if (AU.ctx) AU.ctx.resume(); });
window.NC = { PROF, PARTS, ACCT, RELAY, G, SAVE, UI, NET, SOC, BRAWLERS, startMatch, R3, INP, SIG, AU, FORGE, DIR, dbg: { hurt, kill, explosion, doAttack, doSuper, mkBrawler, breakCrystal, forgeCode, forgeDecode, forgeFeat, forgeUnreached, forgeFinal } };
addEventListener('pagehide', () => ACCT.flush());
