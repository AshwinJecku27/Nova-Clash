// ===================== BOOT =====================
SAVE.load();
CV = document.getElementById('cv'); CX = CV.getContext('2d');
R3.init();
resize(); addEventListener('resize', () => { resize(); R3.resize(); });
setupInput();
SOC.mount();
UI.init();
ACCT.init().then(() => UI.acctChanged());
AU.vol = SAVE.d.vol;
NET.init();
requestAnimationFrame(frame);
document.addEventListener('visibilitychange', () => { if (document.hidden) ACCT.flush(); if (document.hidden && AU.ctx) AU.ctx.suspend(); else if (AU.ctx) AU.ctx.resume(); });
window.NC = { ACCT, G, SAVE, UI, NET, SOC, BRAWLERS, startMatch, R3, INP, SIG, AU, dbg: { doAttack, doSuper, mkBrawler, breakCrystal } };
addEventListener('pagehide', () => ACCT.flush());
