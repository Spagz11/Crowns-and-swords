// ============================================================================
//  Council and buildings
// ============================================================================
'use strict';

// ---------------------------------------------------------------- the council
const COUNCIL = {
  chancellor: { name: 'Chancellor', icon: '☙', stat: 'dip', desc: 'Faster claim fabrication; vassals like you more.' },
  marshal:    { name: 'Marshal',    icon: '⚔', stat: 'mar', desc: 'More levies, and your armies fight harder.' },
  steward:    { name: 'Steward',    icon: '⚖', stat: 'stw', desc: 'More income from your lands.' },
  spymaster:  { name: 'Spymaster',  icon: '◐', stat: 'int', desc: 'Stronger schemes; plots against you are found sooner.' },
  chaplain:   { name: 'Court Chaplain', icon: '✝', stat: 'lrn', desc: 'More piety every month.' },
};
// Who may sit on a ruler's council: adults at their court, their spouse, their vassals.
function councilPool(r) {
  return G.chars.filter(x => alive(x) && x.id !== r.id && age(x) >= 16 && (x.host === r.id || x.liege === r.id || x.id === r.spouse) && !(isRuler(x) && x.liege !== r.id));
}
function councillor(r, seat) {
  const id = r.council && r.council[seat]; if (id == null) return null;
  const x = C(id); if (!alive(x) || age(x) < 16 || !(x.host === r.id || x.liege === r.id || x.id === r.spouse)) { r.council[seat] = null; return null; }
  return x;
}
// Council bonuses are read very often (opinions, income, battles): cached for the current month.
const CS_CACHE = { t: -1, m: new Map() };
function councilSkill(r, seat) {
  if (!r || !r.council) return 0;
  if (CS_CACHE.t !== G.t) { CS_CACHE.t = G.t; CS_CACHE.m.clear(); }
  const key = r.id + ':' + seat; let v = CS_CACHE.m.get(key);
  if (v === undefined) { const x = councillor(r, seat); v = x ? stat(x, COUNCIL[seat].stat) : 0; CS_CACHE.m.set(key, v); }
  return v;
}
function appoint(r, seat, x) {
  r.council = r.council || {};
  for (const s in r.council) if (r.council[s] === x.id) r.council[s] = null; // one seat each
  const prev = councillor(r, seat); if (prev && prev.id !== x.id) addOpm(prev, r, -10, 'Dismissed from the council', 60);
  r.council[seat] = x.id; addOpm(x, r, 15, 'Appointed to the council', 120); CS_CACHE.m.clear();
}
function autoCouncil(r) {
  r.council = r.council || {};
  const pool = councilPool(r);
  for (const seat of Object.keys(COUNCIL)) {
    if (councillor(r, seat)) continue;
    const used = new Set(Object.values(r.council).filter(v => v != null));
    const best = pool.filter(x => !used.has(x.id)).sort((a, b) => stat(b, COUNCIL[seat].stat) - stat(a, COUNCIL[seat].stat))[0];
    if (best) { r.council[seat] = best.id; CS_CACHE.m.clear(); }
  }
}

// ---------------------------------------------------------------- buildings
const BUILDINGS = {
  castle:   { name: 'Castle',   icon: '♜', desc: 'Sieges take 40% longer per level; +5% levies.', max: 3 },
  market:   { name: 'Market',   icon: '¤', desc: '+15% tax per level; the county slowly grows richer.', max: 3 },
  temple:   { name: 'Temple',   icon: '⛪', desc: '+0.15 piety a month per level for the holder.', max: 3 },
  barracks: { name: 'Barracks', icon: '⚔', desc: '+15% levies per level.', max: 3 },
};
const bld = (p, k) => (p.bld && p.bld[k]) || 0;
function buildCost(p, k) { return Math.round((90 + 70 * bld(p, k)) * (1 + p.dev / 20)); }
function buildMonths(p, k) { return 8 + 6 * bld(p, k); }
function canBuild(c, p, k) { return p.holder === c.id && !p.build && bld(p, k) < BUILDINGS[k].max && c.gold >= buildCost(p, k); }
function startBuild(c, p, k) { if (!canBuild(c, p, k)) return false; c.gold -= buildCost(p, k); p.build = { k, left: buildMonths(p, k) }; return true; }
function buildingTick() {
  for (const p of P()) {
    if (p.build) {
      if (p.holder < 0) { p.build = null; continue; }
      if (--p.build.left <= 0) {
        const k = p.build.k; p.bld = p.bld || {}; p.bld[k] = (p.bld[k] || 0) + 1; p.build = null;
        if (p.holder === G.player) addLog(`The ${BUILDINGS[k].name.toLowerCase()} of ${p.name} is complete (level ${p.bld[k]}).`, [], 'good', true);
        G.dirty = true;
      }
    }
    if (G.t % 12 === 0 && bld(p, 'market') && chance(0.08 * bld(p, 'market'))) p.dev++;
  }
}
const levyMult = p => 1 + 0.15 * bld(p, 'barracks') + 0.05 * bld(p, 'castle');
const siegeMult = p => 1 + 0.4 * bld(p, 'castle');
function aiBuild(c) {
  if (c.gold < 260 || atWar(c.id) || c.id === G.player) return false;
  const opts = [];
  for (const pid of c.holdings) { const p = P()[pid]; if (p.build) continue; for (const k of Object.keys(BUILDINGS)) if (bld(p, k) < BUILDINGS[k].max) opts.push([p, k]); }
  if (!opts.length) return false;
  const pref = { market: has(c, 'greedy') ? 3 : 2, castle: has(c, 'craven') ? 3 : 1.2, temple: has(c, 'zealous') ? 2.5 : 0.8, barracks: has(c, 'ambitious') || has(c, 'wrathful') ? 2.5 : 1.2 };
  const [p, k] = weighted(opts, ([pp, kk]) => pref[kk] * (1 + pp.dev / 8) / (1 + bld(pp, kk)));
  return startBuild(c, p, k);
}
