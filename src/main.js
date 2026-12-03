// ============================================================================
//  Boot
// ============================================================================
'use strict';
(async function boot() {
  const msg = t => { document.getElementById('loadmsg').textContent = t; };
  try {
    await buildWorld(LAND_TOPO, msg);
    initHistory((Date.now() % 100000) + 1);
    initRenderer();
    rebuildOverlay();
    initUI();
    renderHUD();
    showStartList();
    document.getElementById('loading').classList.add('gone');
    setTimeout(() => document.getElementById('loading').remove(), 900);
  } catch (e) {
    console.error(e); msg('Error: ' + e.message);
  }
})();
