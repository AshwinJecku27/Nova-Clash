// ===================== BOOT =====================
SAVE.load();
CV = document.getElementById('cv'); CX = CV.getContext('2d');
resize(); addEventListener('resize', resize);
setupInput();
UI.init();
ACCT.init().then(() => UI.acctChanged());
AU.vol = SAVE.d.vol;
NET.init();
requestAnimationFrame(frame);
document.addEventListener('visibilitychange', () => { if (document.hidden) ACCT.flush(); if (document.hidden && AU.ctx) AU.ctx.suspend(); else if (AU.ctx) AU.ctx.resume(); });
window.NC = { ACCT, G, SAVE, UI, NET, BRAWLERS, startMatch };
addEventListener('pagehide', () => ACCT.flush());
