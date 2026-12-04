// ============================================================================
//  Boot
// ============================================================================
'use strict';
// Offline support and "Add to Home Screen" when served from a web host (not inside a sandboxed preview).
let framed = true; try { framed = window.top !== window; } catch (e) {}
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !framed) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
window.addEventListener('pagehide', () => { if (typeof saveGame === 'function') saveGame(true); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && typeof saveGame === 'function') saveGame(true); });
(async function boot() {
  const msg = t => { document.getElementById('loadmsg').textContent = t; };
  try {
    await buildWorld(LAND_TOPO, msg);
    { const t = performance.now(); initHistory((Date.now() % 100000) + 1); mark('history', t); }
    initRenderer();
    rebuildOverlay();
    initUI();
    renderHUD();
    showStartList();
    document.getElementById('loading').classList.add('gone');
    if (WORLD.cacheSnapshot) { const snap = WORLD.cacheSnapshot; WORLD.cacheSnapshot = null; setTimeout(() => saveWorldCache(snap), 1500); }
    window.TIMING = TIMING;
    setTimeout(() => document.getElementById('loading').remove(), 900);
  } catch (e) {
    console.error(e); msg('Error: ' + e.message);
  }
})();
