// ============================================================================
//  Saving and loading (IndexedDB, with a localStorage fallback)
// ============================================================================
'use strict';

const SAVE_KEY = 'chronicle-1';
function idbOpen() {
  return new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error('no indexedDB'));
    const r = indexedDB.open('crowns-and-swords', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('saves');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function storeSet(k, v) {
  try { const db = await idbOpen(); await new Promise((res, rej) => { const tx = db.transaction('saves', 'readwrite'); tx.objectStore('saves').put(v, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); return true; }
  catch (e) { try { localStorage.setItem('cas-' + k, v); return true; } catch (e2) { return false; } }
}
async function storeGet(k) {
  try { const db = await idbOpen(); return await new Promise((res, rej) => { const tx = db.transaction('saves', 'readonly'); const r = tx.objectStore('saves').get(k); r.onsuccess = () => res(r.result ?? null); r.onerror = () => rej(r.error); }); }
  catch (e) { try { return localStorage.getItem('cas-' + k); } catch (e2) { return null; } }
}

// The dead keep only what genealogy and the chronicle need.
const DEAD_DROP = ['opm', 'claims', 'scheme', 'claimJob', 'titleClaims', 'hkeys', 'levy', 'mercs', 'bonusLevy', 'gold', 'prestige', 'piety', 'health', 'ill', 'eduFocus', 'eduAsked', 'eduBonus', 'holdings', 'host', 'liege', 'capital', 'color', 'adultDone'];
function packChar(c) {
  if (c.died == null) return { ...c, gold: Math.round(c.gold * 10) / 10, prestige: Math.round(c.prestige), piety: Math.round(c.piety), levy: Math.round(c.levy || 0), mercs: Math.round(c.mercs || 0) };
  const o = {}; for (const k in c) if (!DEAD_DROP.includes(k) && c[k] != null && !(Array.isArray(c[k]) && !c[k].length && k !== 'children')) o[k] = c[k];
  o.d = 1; return o;
}
function unpackChar(c) {
  if (!c.d) return c;
  delete c.d;
  return Object.assign({ father: null, mother: null, spouse: null, children: [], traits: [], cong: [], edu: null, gold: 0, prestige: 0, piety: 0, health: 5, ill: 0, liege: -1, host: -1, holdings: [], tier: -1, title: null, color: null, capital: -1, claims: [], opm: [], scheme: null, claimJob: null, levy: 0, adultDone: true }, c);
}
function serializeGame() {
  return JSON.stringify({
    v: 3, t: G.t, player: G.player, playerDyn: G.playerDyn, chars: G.chars.map(packChar), dyns: G.dyns, wars: G.wars, truce: [...G.truce],
    reps: G.reps.map(r => ({ ...r, tamper: [...r.tamper] })), provs: P().map(p => [p.holder, p.occupier, p.siege, p.dev, p.name, p.faith, p.bld || null, p.build || null]),
    log: G.log.slice(0, 120), nextWar: G.nextWar, papal: G.papal, byKey: G.byKey, hist: G.hist, favors: G.favors, plague: G.plague, fated: G.fated,
    seed: _seed, eventCooldown: G.eventCooldown, cooldowns: G.cooldowns || {}, over: G.over, savedAt: Date.now(),
    summary: { year: yearOf(G.t), name: fullName(playerChar()), realm: realmTitle(playerTop()) },
  });
}
function restoreGame(json) {
  const d = JSON.parse(json);
  Object.assign(G, { t: d.t, player: d.player, playerDyn: d.playerDyn, chars: d.chars.map(unpackChar), dyns: d.dyns, wars: d.wars, truce: new Map(d.truce), log: d.log, nextWar: d.nextWar,
    papal: d.papal, byKey: d.byKey, hist: d.hist, favors: d.favors || [], plague: d.plague, fated: d.fated || [], eventCooldown: d.eventCooldown, cooldowns: d.cooldowns || {}, over: d.over, pendingEvents: [], started: true });
  G.reps = d.reps.map(r => ({ ...r, tamper: new Set(r.tamper) }));
  d.provs.forEach(([holder, occupier, siege, dev, name, faith, bldg, build], i) => Object.assign(P()[i], { holder, occupier, siege, dev, name, faith, bld: bldg || undefined, build: build || null }));
  dynByName.clear(); for (const dy of G.dyns) dynByName.set(dy.name, dy.id);
  srand(d.seed);
  refreshRealms();
}
let saving = false;
async function saveGame(quiet) {
  if (!G.started || G.over || saving) return false;
  saving = true;
  try { const ok = await storeSet(SAVE_KEY, serializeGame()); if (!quiet && typeof showToast === 'function') showToast(ok ? 'Chronicle saved.' : 'Could not save on this device.', ok ? 'good' : 'bad'); return ok; }
  catch (e) { console.error(e); if (!quiet) showToast('Could not save: ' + e.message, 'bad'); return false; }
  finally { saving = false; }
}
async function savedSummary() { try { const s = await storeGet(SAVE_KEY); if (!s) return null; const d = JSON.parse(s); return d.summary ? { ...d.summary, savedAt: d.savedAt, raw: s } : null; } catch (e) { return null; } }
