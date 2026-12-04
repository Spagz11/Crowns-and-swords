// ============================================================================
//  Simulation: characters, dynasties, titles, succession, war, schemes, AI
// ============================================================================
'use strict';

const G = {
  t: 0, chars: [], dyns: [], wars: [], truce: new Map(), player: -1, playerDyn: -1,
  log: [], reps: [], dirty: true, realm: null, realms: new Map(), nextWar: 1, over: false, started: false,
  eventCooldown: 3, pendingEvents: [],
};
const P = () => WORLD.provinces;
const C = id => G.chars[id];
const now = () => G.t;
const yearOf = t => GAME.START_YEAR + Math.floor(t / 12);
const monthOf = t => ((t % 12) + 12) % 12;
const dateStr = t => `${GAME.MONTHS[monthOf(t)]} ${yearOf(t)}`;

// ---------------------------------------------------------------- dynasties
function newDynasty(culture, fixed) {
  const used = new Set(G.dyns.map(d => d.base));
  let base = fixed, g = 0; if (!base) do { base = placeName(culture); } while (used.has(base) && g++ < 40);
  const d = { id: G.dyns.length, base, culture, name: fixed || (DYN_PREFIX[culture] ?? '') + base, prestige: 0, coa: makeCoa() };
  G.dyns.push(d); return d.id;
}
function makeCoa() {
  const tinct = ['#a8322d', '#2d4f8a', '#2f6b3a', '#1c1c1c', '#6b2f6e', '#b8862b', '#e8e0c8', '#8a5a2b'];
  const metals = ['#e0b84a', '#ece6d6'];
  let field = pick(tinct), metal = pick(metals);
  if (field === '#e8e0c8' || field === '#b8862b') metal = pick(['#a8322d', '#2d4f8a', '#1c1c1c']);
  return { field, metal, ordinary: pick(['none', 'pale', 'fess', 'bend', 'chevron', 'cross', 'saltire', 'quarterly', 'chief', 'bordure']), charge: pick(['none', 'none', 'star', 'roundel', 'crescent', 'lozenge', 'tower', 'cross']), field2: pick(tinct) };
}

// ---------------------------------------------------------------- characters
function newChar(o) {
  const cul = o.culture;
  const female = o.female ?? chance(0.5);
  const N = NAMES[cul] || NAMES.frankish;
  let name = o.name || pick(female ? N.f : N.m);
  if (!o.name && o.father != null && !female && chance(0.18)) name = C(o.father).name;
  const c = {
    id: G.chars.length, name, female, dyn: o.dyn ?? -1, culture: cul, faith: o.faith ?? CULTURES[cul].faith,
    born: o.born ?? (now() - (o.age ?? 20) * 12 - rint(0, 11)), died: null, deathCause: null,
    father: o.father ?? null, mother: o.mother ?? null, spouse: null, children: [],
    traits: [], cong: [], edu: null, eduFocus: null,
    base: { dip: rint(2, 8), mar: rint(2, 8), stw: rint(2, 8), int: rint(2, 8), lrn: rint(2, 8) },
    gold: 0, prestige: 0, piety: 0, health: 5, ill: 0,
    liege: -1, host: o.host ?? -1, holdings: [], tier: -1, title: null, color: null, capital: -1,
    claims: [], opm: [], scheme: null, claimJob: null, levy: 0, adultDone: false, seed: rint(0, 1e6),
  };
  G.chars.push(c);
  // congenital
  if (o.father != null || o.mother != null) {
    for (const par of [o.father, o.mother]) { if (par == null) continue; for (const t of C(par).cong) if (chance(0.3) && !c.cong.includes(t)) c.cong.push(t); }
  }
  if (chance(0.015)) c.cong.push('genius'); else if (chance(0.04)) c.cong.push('quick'); else if (chance(0.03)) c.cong.push('dull');
  if (chance(0.05)) c.cong.push(chance(0.6) ? 'strong' : 'frail');
  if (chance(0.05)) c.cong.push('comely');
  c.cong = [...new Set(c.cong)].filter((t, i, a) => !(t === 'genius' && a.includes('dull')));
  if (o.father != null) C(o.father).children.push(c.id);
  if (o.mother != null) C(o.mother).children.push(c.id);
  if (age(c) >= 16) comeOfAge(c, true);
  return c;
}
function age(c) { return Math.floor(((c.died ?? now()) - c.born) / 12); }
function alive(c) { return c && c.died == null; }
function fullName(c) {
  const d = c.dyn >= 0 ? G.dyns[c.dyn] : null;
  return d ? `${c.name} ${d.name}` : `${c.name}`;
}
function titleOf(c) {
  if (c.tier < 0 || !c.title) return c.female ? 'Lady' : 'Lord';
  if (c.rank) return c.rank[c.female ? 1 : 0];
  const fr = FAITH_RANKS[FAITHS[c.faith].family]; if (fr) return fr[c.tier][c.female ? 1 : 0];
  return TIERS[c.tier].ruler[c.female ? 1 : 0];
}
function styledName(c) { return c.tier >= 0 ? `${titleOf(c)} ${c.name}` : c.name; }
function styleRealm(tier, title) { return /[^u]s$/.test(title) && !/(ss|is|os)$|States$/.test(title) ? `${title.slice(0, -1)} ${TIERS[tier].name}` : `${TIERS[tier].name} of ${title}`; }
function realmTitle(c) { return c.tier >= 0 ? (c.realmName || styleRealm(c.tier, c.title)) : 'Unlanded'; }
const FAITH_RANKS = { islam: [['Emir', 'Emira'], ['Emir', 'Emira'], ['Sultan', 'Sultana'], ['Sultan', 'Sultana']], dharmic: [['Raja', 'Rani'], ['Raja', 'Rani'], ['Maharaja', 'Maharani'], ['Maharajadhiraja', 'Maharani']], pagan: [['Chieftain', 'Chieftess'], ['Prince', 'Princess'], ['Khan', 'Khatun'], ['Khagan', 'Khatun']] };

function comeOfAge(c, init) {
  if (c.adultDone) return; c.adultDone = true;
  const n = rint(2, 3);
  const pool = shuffle(PERSONALITY.slice());
  for (const t of pool) { if (c.traits.length >= n) break; if (c.traits.some(x => TRAITS[x].opp === t || TRAITS[t].opp === x)) continue; c.traits.push(t); }
  const focus = c.eduFocus || pick(['dip', 'mar', 'stw', 'int', 'lrn']);
  const r = rand() + (c.cong.includes('genius') ? 0.4 : c.cong.includes('quick') ? 0.2 : c.cong.includes('dull') ? -0.3 : 0) + (c.eduBonus || 0);
  c.edu = { stat: focus, lvl: r < 0.25 ? 0 : r < 0.65 ? 1 : r < 0.92 ? 2 : 3 };
  if (!init && c.host === G.player) addLog(`${c.name} has come of age as ${aOrAn(EDUCATIONS[focus][c.edu.lvl])}.`, [c.id], 'family');
}
// Death causes read after "has died …": phrases like "murdered at Zamora" stand alone, others take "of".
const deathText = cause => /^(of|in|at|on|by|murdered|killed|executed|poisoned|drowned|trampled|betrayed|fighting|while|after|from|struck|stabbed)\b/.test(cause) ? cause : 'of ' + cause;
const aOrAn = w => (/^[AEIOU]/i.test(w) ? 'an ' : 'a ') + w;
function stat(c, k) {
  let v = c.base[k];
  for (const t of c.traits) v += TRAITS[t][k] || 0;
  for (const t of c.cong) v += (CONGENITAL[t][k] || 0) + (CONGENITAL[t].all || 0);
  if (c.edu) v += c.edu.stat === k ? 2 + c.edu.lvl * 2 : 0;
  if (!c.adultDone) v = Math.round(v * clamp(age(c) / 16, 0.2, 1));
  if (c.ill > 0) v -= 1;
  return Math.max(0, v);
}
const has = (c, t) => c.traits.includes(t) || c.cong.includes(t);

// family helpers
const parents = c => [c.father, c.mother].filter(x => x != null).map(C);
function siblings(c) { const s = new Set(); for (const p of parents(c)) for (const k of p.children) if (k !== c.id) s.add(k); return [...s].map(C); }
const kids = c => c.children.map(C);
function closeFamily(c) { const s = [...parents(c), ...siblings(c), ...kids(c)]; if (c.spouse != null) s.push(C(c.spouse)); return s.filter(alive); }
function isClose(a, b) { if (a.spouse === b.id) return true; if (a.father === b.id || a.mother === b.id || b.father === a.id || b.mother === a.id) return true; return parents(a).some(p => p.children.includes(b.id)); }

// ---------------------------------------------------------------- titles & realms
function topOf(c) { let g = 0; while (c.liege >= 0 && g++ < 10) c = C(c.liege); return c; }
function setHolder(pid, cid) {
  const p = P()[pid];
  const prev = p.holder >= 0 ? C(p.holder) : null;
  if (prev) { prev.holdings = prev.holdings.filter(x => x !== pid); if (prev.capital === pid) prev.capital = prev.holdings[0] ?? -1; }
  p.holder = cid; p.occupier = -1; p.siege = 0;
  if (cid >= 0) { const c = C(cid); c.holdings.push(pid); if (c.capital < 0) c.capital = pid; c.claims = c.claims.filter(x => x !== pid); if (c.tier < 0) { c.tier = 0; c.title = c.title || P()[c.capital].name; } }
  G.dirty = true;
  if (prev && prev.id !== cid && prev.holdings.length === 0 && alive(prev)) {
    // whoever takes the last county inherits the realm's place in history
    if (cid >= 0 && prev.hkeys && prev.hkeys.length) { const t = topOf(C(cid)); t.hkeys = [...new Set([...(t.hkeys || []), ...prev.hkeys])]; prev.hkeys = []; }
    onLandless(prev);
  }
}
function onLandless(o) {
  const vs = G.chars.filter(x => alive(x) && x.liege === o.id && x.holdings.length);
  if (vs.length && o.liege < 0) { // reclaim a county from the strongest vassal
    const v = vs.sort((a, b) => b.holdings.length - a.holdings.length)[0];
    setHolder(v.holdings[v.holdings.length - 1], o.id);
    if (o.id === G.player) addLog(`Having lost your own lands, you reclaim ${P()[o.capital].name} from ${fullName(v)}.`, [v.id], 'bad', true);
    return;
  }
  for (const v of vs) v.liege = o.liege;
  if (o.liege >= 0) o.host = o.liege;
  o.tier = -1; o.liege = -1; o.capital = -1; o.title = null; o.realmName = null; o.rank = null; o.hkeys = [];
  if (o.id === G.player) {
    const kin = G.playerDyn >= 0 && G.chars.filter(x => alive(x) && isRuler(x) && x.dyn === G.playerDyn && x.id !== o.id).sort((a, b) => topOf(b).tier - topOf(a).tier || b.holdings.length - a.holdings.length)[0];
    if (kin) { G.player = kin.id; addLog(`${fullName(o)} has lost every county. House ${G.dyns[o.dyn].name} endures through ${fullName(kin)}, whom you now play.`, [kin.id], 'bad', true); }
    else endGame(`${fullName(o)} has lost every last county. Landless, ${o.dyn >= 0 ? 'House ' + G.dyns[o.dyn].name : 'your line'} fades from the chronicles.`);
  }
}
function makeRuler(c, provs, tier, liege) {
  for (const p of provs) setHolder(p, c.id);
  c.capital = provs[0]; c.tier = tier; c.title = P()[provs[0]].name; c.liege = liege ?? -1; c.host = c.id;
  if (c.liege < 0 && !c.color) c.color = freshColor();
}
function freshColor() {
  const used = new Map(); for (const [id] of G.realms) { const c = C(id); if (c.color) used.set(c.color, (used.get(c.color) || 0) + 1); }
  let best = REALM_COLORS[0], bv = 1e9; for (const col of shuffle(REALM_COLORS.slice())) { const v = used.get(col) || 0; if (v < bv) { bv = v; best = col; } }
  return best;
}
const isRuler = c => alive(c) && c.holdings.length > 0;
const isHolySee = c => c.rep != null && G.reps[c.rep] && G.reps[c.rep].kind === 'conclave';
const independent = c => isRuler(c) && c.liege < 0;

function refreshRealms() {
  G.realms = new Map(); G.levyMax = new Map();
  const prov = P();
  G.realmOf = new Int32Array(prov.length).fill(-1);
  for (const p of prov) {
    if (p.holder < 0) continue;
    const t = topOf(C(p.holder));
    G.realmOf[p.id] = t.id;
    if (!G.realms.has(t.id)) G.realms.set(t.id, { id: t.id, provs: [], levyMax: 0, income: 0 });
    const R = G.realms.get(t.id); R.provs.push(p.id);
    const lm = levyMult(p);
    let h = C(p.holder), g = 0; G.levyMax.set(h.id, (G.levyMax.get(h.id) || 0) + p.dev * 55 * lm * (h.gov === 'republic' ? 1.8 : 1)); // republics hire mercenaries
    while (h.liege >= 0 && g++ < 10) { h = C(h.liege); G.levyMax.set(h.id, (G.levyMax.get(h.id) || 0) + p.dev * 33 * lm); }
  }
  G.vassalsOf = new Map(); G.keyHolder = new Map();
  for (const c of G.chars) {
    if (!isRuler(c)) continue;
    if (c.liege >= 0 && !isRuler(C(c.liege))) { c.liege = -1; if (!c.color) c.color = freshColor(); G.dirty = true; }
    if (c.liege >= 0) { if (!G.vassalsOf.has(c.liege)) G.vassalsOf.set(c.liege, []); G.vassalsOf.get(c.liege).push(c.id); }
    if (c.bonusLevy) { G.levyMax.set(c.id, (G.levyMax.get(c.id) || 0) + c.bonusLevy); const t = topOf(c); if (t.id !== c.id) G.levyMax.set(t.id, (G.levyMax.get(t.id) || 0) + c.bonusLevy * 0.6); }
    for (const k of c.hkeys || []) { const cur = G.keyHolder.get(k); if (cur == null || (C(cur).liege >= 0 && c.liege < 0)) G.keyHolder.set(k, c.id); }
  }
  for (const [id, R] of G.realms) { G.levyMax.set(id, (G.levyMax.get(id) || 0) * (1 + councilSkill(C(id), 'marshal') * 0.015)); R.levyMax = Math.round(G.levyMax.get(id) || 0); }
  for (const [id, R] of G.realms) {
    let la = 0, lo = 0; for (const p of R.provs) { la += prov[p].lat; lo += prov[p].lon; }
    la /= R.provs.length; lo /= R.provs.length;
    let best = R.provs[0], bd = 1e9; for (const p of R.provs) { const d = (prov[p].lat - la) ** 2 + (prov[p].lon - lo) ** 2; if (d < bd) { bd = d; best = p; } }
    // label on the realm's own land: the most 'interior' province near the centroid
    let bestI = best, bs = -1e9;
    for (const p of R.provs) { const inner = prov[p].neighbors.filter(n => G.realmOf[n] === id).length; const d = Math.hypot(prov[p].lat - la, (prov[p].lon - lo) * Math.cos(la * Math.PI / 180)); const sc = inner * 1.5 - d; if (sc > bs) { bs = sc; bestI = p; } }
    R.labelLat = prov[bestI].lat; R.labelLon = prov[bestI].lon;
    const c = C(id); if (!c.color) c.color = freshColor();
    c.levy = Math.min(c.levy, R.levyMax);
  }
  G.dirty = false;
  if (typeof onRealmsChanged === 'function') onRealmsChanged();
}
const vassalsOf = c => (G.vassalsOf.get(c.id) || []).map(C);
const realmOfChar = c => G.realms.get(topOf(c).id);
const levyMaxOf = c => Math.round(G.levyMax.get(c.id) || 0);
function demesneLimit(c) { return 2 + Math.floor(stat(c, 'stw') / 4) + (c.tier >= 2 ? 1 : 0); }
function realmAdjacent(aTop, bTop) {
  const A = G.realms.get(aTop), set = new Set(); if (!A) return false;
  for (const p of A.provs) for (const n of P()[p].neighbors) if (G.realmOf[n] === bTop) return true; return false;
}
function borderProvs(aTop, bTop) { // provinces of b's realm adjacent to a's realm
  const A = G.realms.get(aTop), out = new Set(); if (!A) return [];
  for (const p of A.provs) for (const n of P()[p].neighbors) if (G.realmOf[n] === bTop) out.add(n); return [...out];
}
function neighborsOfRealm(aTop) {
  const A = G.realms.get(aTop), out = new Set(); if (!A) return [];
  for (const p of A.provs) for (const n of P()[p].neighbors) { const r = G.realmOf[n]; if (r >= 0 && r !== aTop) out.add(r); } return [...out];
}
function freeNeighbors(aTop) {
  const A = G.realms.get(aTop), out = new Set(); if (!A) return [];
  for (const p of A.provs) for (const n of P()[p].neighbors) if (P()[n].holder < 0) out.add(n); return [...out];
}
const settleCost = p => Math.round(60 + P()[p].dev * 14);
const developCost = p => Math.round(70 + P()[p].dev * 18);

// ---------------------------------------------------------------- opinion
function opinion(a, b) {
  if (a.id === b.id) return 100;
  let v = 0; const why = [];
  const add = (x, l) => { if (x) { v += x; why.push([l, x]); } };
  for (const t of a.traits) { if (b.traits.includes(t)) add(8, `Both ${TRAITS[t].name}`); if (b.traits.includes(TRAITS[t].opp)) add(-8, `${TRAITS[t].name} vs ${TRAITS[TRAITS[t].opp].name}`); }
  if (a.spouse === b.id) add(25, 'Spouse');
  else if (isClose(a, b)) add(20, 'Close family');
  else if (a.dyn >= 0 && a.dyn === b.dyn) add(10, 'Same dynasty');
  if (a.faith === b.faith) add(5, 'Same faith'); else if (FAITHS[a.faith].family === FAITHS[b.faith].family) add(-10, 'Schismatic'); else add(-25, 'Heathen');
  if (a.culture === b.culture) add(5, 'Same culture');
  if (a.liege === b.id) {
    if (has(b, 'just')) add(10, 'Just liege'); if (has(b, 'arbitrary')) add(-10, 'Arbitrary liege');
    if (has(a, 'ambitious')) add(-15, 'Ambitious vassal'); if (has(a, 'content')) add(10, 'Content vassal');
    add(Math.round(clamp(b.prestige / 150, 0, 15)), 'Liege prestige');
    const size = G.realms.get(b.id)?.provs.length || 0; if (size > 25) add(-Math.floor((size - 25) / 5), 'Realm too vast to govern');
    const over = b.holdings.length - demesneLimit(b); if (over > 0) add(-5 * over, 'Liege hoards land');
  }
  add(Math.round(stat(b, 'dip') / 2), 'Diplomacy');
  if (a.liege === b.id) add(Math.floor(councilSkill(b, 'chancellor') / 3), "Liege's chancellor");
  if (b.council && a.host === b.id || a.liege === b.id) { for (const k in b.council || {}) if (b.council[k] === a.id) { add(10, 'Sits on the council'); break; } }
  if (has(b, 'cruel')) add(-5, 'Cruel');
  if (G.wars.some(w => sideOf(w, topOf(a).id) && sideOf(w, topOf(b).id) && sideOf(w, topOf(a).id) !== sideOf(w, topOf(b).id))) add(-40, 'At war');
  for (const m of a.opm) if (m.t === b.id && m.until > now()) add(m.v, m.lbl);
  return { v: clamp(v, -100, 100), why };
}
const op = (a, b) => opinion(a, b).v;
function addOpm(a, b, v, lbl, months) { a.opm.push({ t: b.id, v, lbl, until: now() + months }); }

// ---------------------------------------------------------------- logging
function addLog(text, chars = [], kind = 'info', toast = false) {
  G.log.unshift({ t: now(), text, chars, kind });
  if (G.log.length > 200) G.log.pop();
  if (toast && typeof showToast === 'function') showToast(text, kind);
  if (typeof onLog === 'function') onLog();
}
const playerChar = () => C(G.player);
const playerTop = () => topOf(playerChar());
const involvesPlayer = ids => G.player >= 0 && ids.some(id => { const c = C(id); return c && (topOf(c).id === playerTop().id || c.host === G.player || (G.playerDyn >= 0 && c.dyn === G.playerDyn)); });

// ---------------------------------------------------------------- setup
function initGame(seed) {
  srand(seed);
  const prov = P();
  const N = prov.length;
  // pick capitals
  const caps = [];
  const order = shuffle(prov.map(p => p.id));
  for (const id of order) {
    const p = prov[id];
    if (['desert', 'tundra'].includes(p.terrain) && chance(0.8)) continue;
    if (caps.every(c => Math.hypot(prov[c].lat - p.lat, (prov[c].lon - p.lon) * Math.cos(p.lat * Math.PI / 180)) > 3.6)) caps.push(id);
    if (caps.length >= 95) break;
  }
  const realms = caps.map(c => {
    const r = rand();
    const size = r < 0.12 ? rint(14, 34) : r < 0.42 ? rint(4, 11) : rint(1, 3);
    return { cap: c, size, provs: [c], frontier: [c] };
  });
  const owner = new Int32Array(N).fill(-1);
  realms.forEach((R, i) => owner[R.cap] = i);
  let claimed = realms.length; const limit = Math.floor(N * 0.8);
  for (let round = 0; round < 60 && claimed < limit; round++) {
    for (let i = 0; i < realms.length; i++) {
      const R = realms[i]; if (R.provs.length >= R.size) continue;
      const cand = [];
      for (const p of R.provs) for (const n of prov[p].neighbors) if (owner[n] < 0) cand.push(n);
      if (!cand.length) continue;
      const c = weighted(cand, n => (prov[n].culture === prov[R.cap].culture ? 3 : 1) * (['desert', 'tundra'].includes(prov[n].terrain) ? 0.15 : 1) / (1 + Math.hypot(prov[n].lat - prov[R.cap].lat, prov[n].lon - prov[R.cap].lon) * 0.3));
      owner[c] = i; R.provs.push(c); claimed++;
    }
  }
  // create rulers
  for (const R of realms) {
    const cap = prov[R.cap];
    const dyn = newDynasty(cap.culture);
    const ruler = newChar({ culture: cap.culture, female: chance(0.08), age: rint(19, 58), dyn });
    ruler.host = ruler.id;
    const tier = R.provs.length >= 32 ? 3 : R.provs.length >= 12 ? 2 : R.provs.length >= 4 ? 1 : 0;
    makeRuler(ruler, [R.cap, ...R.provs.filter(p => p !== R.cap)], tier, -1);
    ruler.gold = rint(40, 120) + R.provs.length * 12; ruler.prestige = rint(50, 200) + tier * 250; ruler.piety = rint(20, 200);
    makeFamily(ruler);
    if (!heirsOf(ruler).length) { // guarantee an heir: a younger brother at court
      if (ruler.father == null) { const fa = newChar({ culture: ruler.culture, female: false, age: age(ruler) + 28, dyn }); fa.died = now() - rint(1, 40); fa.deathCause = 'old age'; ruler.father = fa.id; fa.children.push(ruler.id); }
      newChar({ culture: ruler.culture, female: false, age: clamp(age(ruler) - rint(2, 10), 8, 60), dyn, father: ruler.father, host: ruler.id });
    }
    // vassals for larger realms
    if (R.provs.length > demesneLimit(ruler)) {
      let spare = ruler.holdings.filter(p => p !== ruler.capital);
      // keep a contiguous core near capital
      spare.sort((a, b) => dist(prov[b], cap) - dist(prov[a], cap));
      const keep = demesneLimit(ruler) - 1;
      const toGrant = spare.slice(0, spare.length - keep);
      const pool = new Set(toGrant);
      while (pool.size) {
        const start = [...pool][0]; const grp = [start]; pool.delete(start);
        const want = tier >= 2 && chance(0.4) ? rint(3, 6) : rint(1, 3);
        for (let k = 0; k < grp.length && grp.length < want; k++) for (const n of prov[grp[k]].neighbors) if (pool.has(n) && grp.length < want) { grp.push(n); pool.delete(n); }
        const pc = prov[grp[0]];
        const vd = newDynasty(pc.culture);
        const v = newChar({ culture: pc.culture, female: chance(0.06), age: rint(18, 60), dyn: vd });
        makeRuler(v, grp, grp.length >= 4 ? 1 : 0, ruler.id);
        v.gold = rint(10, 60); v.prestige = rint(20, 150); v.piety = rint(10, 100);
        makeFamily(v);
      }
    }
  }
  refreshRealms();
  for (const [id, R] of G.realms) C(id).levy = R.levyMax;
  // a few initial claims
  for (const [id] of G.realms) if (chance(0.3)) { const nb = neighborsOfRealm(id); if (nb.length) { const b = borderProvs(id, pick(nb)); if (b.length) C(id).claims.push(pick(b)); } }
}
function dist(a, b) { return Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180)); }

function makeFamily(r) {
  const a = age(r);
  let sp = null;
  if (a > 18 && chance(0.82)) {
    const sd = chance(0.7) ? newDynasty(r.culture) : -1;
    sp = newChar({ culture: r.culture, female: !r.female, age: clamp(a + rint(-12, 4), 16, 60), dyn: sd, host: r.id });
    marry(r, sp, true);
    const n = a < 22 ? rint(0, 1) : rint(0, 5);
    const ma = r.female ? r : sp, fa = r.female ? sp : r;
    for (let i = 0; i < n; i++) {
      const ka = rint(0, Math.max(0, Math.min(age(ma) - 17, 28)));
      if (age(ma) - ka < 16) continue;
      newChar({ culture: r.culture, age: ka, dyn: fa.dyn, father: fa.id, mother: ma.id, host: r.id });
    }
  }
  // a sibling or two at court
  if (chance(0.5)) {
    const pd = r.dyn;
    const fa = newChar({ culture: r.culture, female: false, age: a + rint(22, 35), dyn: pd });
    fa.died = now() - rint(1, 60); fa.deathCause = 'old age';
    r.father = fa.id; fa.children.push(r.id);
    const ns = rint(1, 2);
    for (let i = 0; i < ns; i++) newChar({ culture: r.culture, age: clamp(a + rint(-8, 8), 2, 70), dyn: pd, father: fa.id, host: r.id });
  }
}

// ---------------------------------------------------------------- marriage
function marry(a, b, silent) {
  a.spouse = b.id; b.spouse = a.id;
  const husband = a.female ? b : a, wife = a.female ? a : b;
  // move into the court of whoever rules
  if (isRuler(husband)) wife.host = husband.id; else if (isRuler(wife)) husband.host = wife.id; else wife.host = husband.host;
  if (!silent && (involvesPlayer([a.id, b.id]))) addLog(`${fullName(a)} has married ${fullName(b)}.`, [a.id, b.id], 'family', true);
}
function canMarry(a, b) {
  return !a.celibate && !b.celibate && alive(a) && alive(b) && a.spouse == null && b.spouse == null && a.female !== b.female && age(a) >= 16 && age(b) >= 16 && !isClose(a, b) && a.id !== b.id && !(a.dyn >= 0 && a.dyn === b.dyn && (a.father === b.father && a.father != null));
}
function hostOf(c) { return c.host >= 0 && alive(C(c.host)) ? C(c.host) : c; }
function marriageAcceptance(proposer, mine, theirs) {
  const host = hostOf(theirs);
  if (host.id === proposer.id) return { v: 100, why: [['Your own court', 100]] };
  const why = [];
  let v = 0; const add = (x, l) => { x = Math.round(x); if (x) { v += x; why.push([l, x]); } };
  add(op(host, proposer) * 0.6, 'Opinion of you');
  add((topOf(proposer).tier - topOf(host).tier) * 15, 'Rank difference');
  add(clamp(proposer.prestige / 100, 0, 20), 'Your prestige');
  if (FAITHS[proposer.faith].family !== FAITHS[host.faith].family) add(-40, 'Different faith');
  if (isRuler(mine) && mine.id === proposer.id) add(15, 'Marrying a ruler');
  if (theirs.id === host.id && isRuler(theirs)) add(-15, 'Ruler marrying away');
  if (age(theirs) > 45 || age(mine) > 50) add(-10, 'Age');
  add(10, 'Base willingness');
  return { v, why };
}

// ---------------------------------------------------------------- alliances
function alliesOf(t) {
  const out = new Set();
  const fam = [t, ...closeFamily(t)];
  for (const m of fam) {
    if (m.spouse == null) continue; const s = C(m.spouse); if (!alive(s)) continue;
    for (const x of [s, ...parents(s), ...siblings(s), ...kids(s)]) if (alive(x) && independent(x) && x.id !== t.id) out.add(x.id);
  }
  return [...out].map(C);
}

// ---------------------------------------------------------------- monthly tick
function tick() {
  if (G.over) return;
  G.t++;
  if (G.dirty) refreshRealms();
  const alives = G.chars.filter(alive);
  // economy
  for (const c of alives) if (isRuler(c)) economy(c);
  // births, aging, death
  for (const c of alives) lifeTick(c);
  if (G.dirty) refreshRealms();
  // claims & schemes
  for (const c of G.chars) if (alive(c) && isRuler(c)) { claimTick(c); schemeTick(c); }
  // wars
  for (const w of G.wars.slice()) warTick(w);
  if (G.dirty) refreshRealms();
  // AI
  for (const [id] of G.realms) { const c = C(id); if ((id + G.t) % 3 === 0 && c.id !== G.player) aiRuler(c); }
  for (const c of alives) if (alive(c) && isRuler(c) && c.liege >= 0 && (c.id + G.t) % 6 === 0 && c.id !== G.player) aiVassal(c);
  for (const rep of G.reps) if (rep.next != null && now() >= rep.next && alive(C(rep.holder))) holdElection(rep, 'term');
  if (G.t % 12 === 0) { aiMarriages(); fadeObscure(); aiCampaigns(); }
  if (G.t % 24 === 0) for (const c of G.chars) if (c.opm.length) c.opm = c.opm.filter(m => m.until > now());
  if (G.dirty) refreshRealms();
  // levy regen
  for (const [id, mx] of G.levyMax) { const c = C(id); if (!alive(c)) continue; c.levy = Math.min(mx, c.levy + mx * (atWar(id) ? 0.012 : 0.05)); }
  histTick();
  buildingTick();
  if (G.t % 12 === 6) for (const [id] of G.realms) { const r = C(id); if (r.id !== G.player || !r.council) autoCouncil(r); }
  if (G.t % 12 === 0) for (const c of G.chars) if (c.bonusLevy && alive(c)) { c.bonusLevy = Math.round(c.bonusLevy * 0.96); if (c.bonusLevy < 200) c.bonusLevy = 0; }
  if (G.dirty) refreshRealms();
  playerEvents();
  if (yearOf(G.t) >= 1454) endGame('The year 1453 has passed: Constantinople has fallen or endured, and the Middle Ages draw to a close.');
}

function income(c) {
  let g = 0; const over = Math.max(0, c.holdings.length - demesneLimit(c));
  const sorted = c.holdings.map(p => P()[p].dev * (1 + 0.15 * bld(P()[p], 'market'))).sort((a, b) => b - a);
  sorted.forEach((d, i) => g += d * 0.1 * (i >= sorted.length - over ? 0.4 : 1));
  g *= 1 + stat(c, 'stw') * 0.035 + councilSkill(c, 'steward') * 0.015;
  if (has(c, 'greedy')) g *= 1.15; if (has(c, 'generous')) g *= 0.9;
  if (c.gov === 'republic') g *= 1.6; // trade
  return g;
}
function economy(c) {
  let g = income(c);
  if (c.liege >= 0) { const tax = g * 0.2; g -= tax; C(c.liege).gold += tax; }
  if (c.liege < 0 && atWar(c.id)) g -= c.levy * 0.0012;
  if (c.mercs) g -= c.mercs * 0.003;
  c.gold += g;
  c.prestige += (c.tier >= 0 ? TIERS[c.tier].prestige : 0) * (c.liege < 0 ? 1 : 0.5) + stat(c, 'dip') * 0.03;
  c.piety += 0.25 + stat(c, 'lrn') * 0.03 + (has(c, 'zealous') ? 0.5 : 0) - (has(c, 'cynical') ? 0.2 : 0) + councilSkill(c, 'chaplain') * 0.03;
  for (const pid of c.holdings) c.piety += 0.15 * bld(P()[pid], 'temple');
  if (c.gold < -50 && c.id !== G.player) { c.levy *= 0.97; }
}

function deathChance(c) {
  const a = age(c);
  let p = a < 3 ? 0.006 : a < 16 ? 0.0006 : 0.0004 + 0.00022 * Math.exp((a - 30) / 9.5);
  if (has(c, 'frail')) p *= 1.6; if (has(c, 'strong')) p *= 0.7;
  if (c.ill > 0) p *= 5;
  if (c.id === G.player) p *= 0.85;
  return p;
}
function lifeTick(c) {
  const a = age(c);
  if (!c.adultDone && a >= 16) comeOfAge(c);
  if (c.ill > 0) { c.ill--; if (c.ill === 0 && c.id === G.player) addLog(`${c.name} has recovered from illness.`, [c.id], 'good', true); }
  else if (chance(0.003 + (a > 55 ? 0.004 : 0))) { c.ill = rint(3, 9); if (c.id === G.player || c.host === G.player) addLog(`${c.name} has fallen ill.`, [c.id], 'bad', c.id === G.player); }
  if (chance(deathChance(c))) { die(c, c.ill > 0 ? 'illness' : a > 50 ? 'old age' : a < 5 ? 'a childhood fever' : 'an accident'); return; }
  // births
  if (c.female && c.spouse != null && a >= 16 && a <= 45) {
    const h = C(c.spouse);
    if (alive(h) && c.children.length < 6) {
      const f = (a < 30 ? 0.016 : a < 36 ? 0.011 : a < 41 ? 0.005 : 0.0015) * (has(c, 'frail') ? 0.7 : 1) * ((isRuler(h) || isRuler(c) || h.host >= 0 && G.chars[h.host] && G.chars[h.host].dyn === h.dyn) ? 1 : 0.5);
      if (chance(f)) {
        const matri = isRuler(c) && !isRuler(h);
        const kid = newChar({ culture: matri ? c.culture : h.culture, age: 0, born: now(), dyn: matri ? c.dyn : h.dyn, father: h.id, mother: c.id, host: isRuler(h) ? h.id : isRuler(c) ? c.id : h.host, faith: h.faith });
        if (involvesPlayer([h.id, c.id])) addLog(`A ${kid.female ? 'daughter' : 'son'}, ${kid.name}, was born to ${h.name} and ${c.name}.`, [kid.id], 'family', h.id === G.player || c.id === G.player);
      }
    }
  }
}

function die(c, cause) {
  if (!alive(c)) return;
  const wasRuler = isRuler(c), prevHost = c.host;
  const important = c.id === G.player || involvesPlayer([c.id]) || (independent(c) && c.tier >= 2);
  c.died = now(); c.deathCause = cause;
  if (c.spouse != null) { const s = C(c.spouse); if (s.spouse === c.id) s.spouse = null; }
  if (important) addLog(`${styledName(c)}${c.dyn >= 0 ? ' ' + G.dyns[c.dyn].name : ''} has died ${deathText(cause)}, aged ${age(c)}.`, [c.id], 'death', c.id === G.player || c.host === G.player);
  if (c.scheme) c.scheme = null;
  if (wasRuler) succession(c);
  // orphaned courtiers move to the heir or a living parent
  const fallback = wasRuler ? G.succHeir : prevHost;
  for (const x of G.chars) if (alive(x) && x.host === c.id) { const h = parents(x).find(p => alive(p) && isRuler(p)); x.host = h ? h.id : (fallback !== c.id ? fallback : -1); }
}

function heirsOf(c) {
  const ch = kids(c).filter(alive);
  const sons = ch.filter(k => !k.female).sort((a, b) => a.born - b.born);
  const daus = ch.filter(k => k.female).sort((a, b) => a.born - b.born);
  if (sons.length || daus.length) return [...sons, ...daus];
  const sib = siblings(c).filter(alive).sort((a, b) => (a.female - b.female) || (a.born - b.born));
  if (sib.length) return sib;
  // grandchildren via dead kids
  for (const k of kids(c)) { const g = kids(k).filter(alive); if (g.length) return g.sort((a, b) => (a.female - b.female) || (a.born - b.born)); }
  const dynMembers = G.chars.filter(x => alive(x) && x.dyn === c.dyn && x.dyn >= 0 && x.id !== c.id && age(x) >= 14);
  if (dynMembers.length) return [dynMembers.sort((a, b) => a.born - b.born)[0]];
  return [];
}
function succession(c) {
  if (c.rep != null && G.reps[c.rep]) { const w = holdElection(G.reps[c.rep], 'death'); if (w) { G.succHeir = w.id; return; } }
  const heirs = heirsOf(c);
  let primary = heirs[0];
  const wasPlayer = c.id === G.player;
  if (!primary) { // a local noble seizes power
    const cp = P()[c.capital];
    primary = newChar({ culture: cp.culture, age: rint(20, 45), dyn: newDynasty(cp.culture), female: false });
    makeFamily(primary);
  }
  G.succHeir = primary.id;
  const lands = c.holdings.slice();
  const cap = c.capital;
  const vass = G.chars.filter(v => alive(v) && v.liege === c.id && v.holdings.length);
  // partition: younger sons receive counties as vassals of the primary heir
  const others = heirs.slice(1).filter(h => h.dyn === primary.dyn && h.id !== primary.id && !h.female && h.liege < 0 && !independent(h)).slice(0, 3);
  const primaryShare = others.length && c.tier >= 1 ? Math.ceil(lands.length / 2) : lands.length;
  const ordered = [cap, ...lands.filter(p => p !== cap).sort((a, b) => dist(P()[a], P()[cap]) - dist(P()[b], P()[cap]))];
  const keep = ordered.slice(0, primaryShare), rest = ordered.slice(primaryShare);
  const wasIndependentHeir = independent(primary);
  const oldTier = c.tier, oldTitle = c.title, oldColor = c.color;
  for (const p of keep) setHolder(p, primary.id);
  if (!wasIndependentHeir || primary.tier < oldTier) {
    if (primary.tier <= oldTier) { primary.title = oldTitle; primary.capital = cap; primary.realmName = c.realmName; primary.rank = c.rank; primary.gov = c.gov; }
    primary.tier = Math.max(primary.tier, oldTier);
    if (!wasIndependentHeir) primary.liege = c.liege === primary.id ? -1 : c.liege;
  }
  if (c.liege < 0 && primary.liege < 0) primary.color = primary.color && wasIndependentHeir ? primary.color : oldColor;
  primary.host = primary.id;
  primary.gold += Math.max(0, c.gold); primary.prestige += c.prestige * 0.5; primary.piety += c.piety * 0.3;
  primary.levy = Math.max(primary.levy, c.levy);
  primary.claims.push(...c.claims.filter(p => !primary.claims.includes(p)));
  primary.titleClaims = [...new Set([...(primary.titleClaims || []), ...(c.titleClaims || [])])].filter(t => t !== primary.title);
  primary.hkeys = [...new Set([...(primary.hkeys || []), ...(c.hkeys || [])])]; if (c.bonusLevy) primary.bonusLevy = Math.round(c.bonusLevy * 0.8);
  rest.forEach((p, i) => { const h = others[i % others.length]; setHolder(p, h.id); h.liege = primary.id; h.host = h.id; if (h.tier < 0) h.tier = 0; h.title = P()[h.capital].name; });
  for (const o of others) if (o.holdings.length >= 4) o.tier = 1; else o.tier = Math.max(0, Math.min(o.tier, 0));
  for (const v of vass) if (alive(v) && v.id !== primary.id) v.liege = primary.id;
  if (c.rep != null && G.reps[c.rep]) { primary.rep = c.rep; G.reps[c.rep].holder = primary.id; c.rep = null; } // no electors left: the office simply passes on
  // wars pass to heir
  replaceInWars(c.id, primary.id);
  // independence wars: if heir is the liege now, fine
  if (others.length && (wasPlayer || involvesPlayer([primary.id]))) addLog(`The realm of ${c.name} was partitioned among ${others.length + 1} heirs.`, [primary.id, ...others.map(o => o.id)], 'bad', wasPlayer);
  if (wasPlayer) {
    if (primary.dyn === G.playerDyn) {
      G.player = primary.id;
      addLog(`Long live ${styledName(primary)}! You now play as ${fullName(primary)}.`, [primary.id], 'good', true);
      if (typeof onPlayerSucceeded === 'function') onPlayerSucceeded(c, primary);
    } else if (heirs.length) {
      G.player = primary.id; G.playerDyn = primary.dyn;
      addLog(`The line passes to ${fullName(primary)} — your legacy continues through House ${G.dyns[primary.dyn]?.name || primary.name}.`, [primary.id], 'good', true);
      if (typeof onPlayerSucceeded === 'function') onPlayerSucceeded(c, primary);
    } else {
      endGame(`${fullName(c)} died without any heir. A stranger now sits on the throne, and your chronicle ends.`);
    }
  }
  G.dirty = true;
}

function replaceInWars(oldId, newId) {
  for (const w of G.wars) { if (w.att === oldId) w.att = newId; if (w.def === oldId) w.def = newId; w.attAllies = w.attAllies.map(x => x === oldId ? newId : x); w.defAllies = w.defAllies.map(x => x === oldId ? newId : x); }
  for (const w of G.wars.slice()) if (w.att === w.def || sideOf(w, w.att) === sideOf(w, w.def) && w.attAllies.includes(w.def)) endWar(w, 'white', 'The war ended with the death of its leader.');
}
function endGame(msg) { G.over = true; if (typeof onGameOver === 'function') onGameOver(msg); }

// ---------------------------------------------------------------- claims & schemes
function claimTick(c) {
  if (!c.claimJob) return;
  const j = c.claimJob; j.left--;
  if (j.left > 0) return;
  c.claimJob = null;
  const p = P()[j.prov];
  if (chance(0.82)) { if (!c.claims.includes(j.prov)) c.claims.push(j.prov); if (c.id === G.player) addLog(`Your chancellor has fabricated a claim on ${p.name}.`, [], 'good', true); }
  else if (c.id === G.player) addLog(`Your chancellor's forgeries on ${p.name} were exposed. The claim failed.`, [], 'bad', true);
}
function claimMonths(c) { return Math.max(3, 14 - Math.round((stat(c, 'dip') + stat(c, 'lrn')) / 4) - Math.floor(councilSkill(c, 'chancellor') / 4)); }
function startClaim(c, pid) { const cost = 35; if (c.gold < cost) return false; c.gold -= cost; c.claimJob = { prov: pid, left: claimMonths(c), total: claimMonths(c) }; return true; }

function schemePower(c, t, type) {
  const base = type === 'murder' ? 3 : 5;
  return Math.max(1, base + stat(c, type === 'murder' ? 'int' : 'dip') * 0.7 - stat(t, 'int') * 0.3 + councilSkill(c, 'spymaster') * 0.15 - councilSkill(t, 'spymaster') * 0.1);
}
function startScheme(c, t, type) { c.scheme = { type, target: t.id, progress: 0 }; }
function schemeSuccess(c, t) { return clamp(0.4 + (stat(c, 'int') - stat(t, 'int')) * 0.03, 0.1, 0.9); }
function schemeTick(c) {
  const s = c.scheme; if (!s) return;
  const t = C(s.target);
  if (!alive(t)) { c.scheme = null; return; }
  s.progress += schemePower(c, t, s.type);
  if (s.type === 'murder' && chance(clamp(0.025 - stat(c, 'int') * 0.001 + stat(t, 'int') * 0.0008 + councilSkill(t, 'spymaster') * 0.0009, 0.004, 0.06))) {
    c.scheme = null; c.prestige -= 80;
    addOpm(t, c, -60, 'Plotted my murder', 240);
    for (const f of closeFamily(t)) addOpm(f, c, -30, 'Plotted against family', 120);
    if (c.id === G.player || t.id === G.player) addLog(`A murder plot by ${fullName(c)} against ${fullName(t)} was discovered!`, [c.id, t.id], 'bad', true);
    return;
  }
  if (s.progress >= 100) {
    c.scheme = null;
    if (s.type === 'murder') {
      if (chance(schemeSuccess(c, t))) {
        if (c.id === G.player || t.id === G.player || involvesPlayer([t.id])) addLog(`${fullName(t)} has been found dead in mysterious circumstances.`, [t.id], c.id === G.player ? 'good' : 'death', true);
        die(t, 'a mysterious poisoning');
      } else if (c.id === G.player) addLog(`Your agents failed to kill ${fullName(t)}, but escaped unseen.`, [t.id], 'bad', true);
    } else if (s.type === 'sway') {
      addOpm(t, c, 25, 'Swayed', 240);
      if (c.id === G.player) addLog(`You have won the favour of ${fullName(t)} (+25 opinion).`, [t.id], 'good', true);
    }
  }
}

// ---------------------------------------------------------------- war
function atWar(id) { return G.wars.some(w => sideOf(w, id)); }
function sideOf(w, id) { if (w.att === id || w.attAllies.includes(id)) return 'att'; if (w.def === id || w.defAllies.includes(id)) return 'def'; return null; }
const truceKey = (a, b) => a < b ? `${a}-${b}` : `${b}-${a}`;
const hasTruce = (a, b) => (G.truce.get(truceKey(a, b)) || -1) > now();

function availableCBs(a, b) { // a,b: top lieges (or a vassal for independence / throne claims)
  const out = [];
  if (a.id === b.id) return out;
  if ((a.titleClaims || []).includes(b.title) && independent(b) && topOf(a).id !== b.id && !hasTruce(topOf(a).id, b.id))
    out.push({ type: 'throne', name: `Claim the Throne of ${b.title}`, targets: [b.capital, ...b.holdings.filter(p => p !== b.capital).sort((x, y) => P()[y].dev - P()[x].dev).slice(0, 2)], cost: {} });
  if (a.liege >= 0) { // vassal: independence vs own liege (plus throne claims above)
    if (topOf(a).id === b.id) out.push({ type: 'independence', name: 'Independence War', targets: a.holdings.slice(), cost: {} });
    return out;
  }
  if (b.liege >= 0) return out;
  if (hasTruce(a.id, b.id)) return out;
  if (isHolySee(b) && FAITHS[a.faith].family === FAITHS[b.faith].family) return out; // none dare attack the Holy See
  const R = G.realms.get(b.id); if (!R) return out;
  const claims = a.claims.filter(p => G.realmOf[p] === b.id);
  if (claims.length) out.push({ type: 'claim', name: `Press Claim on ${P()[claims[0]].name}${claims.length > 1 ? ` (+${claims.length - 1})` : ''}`, targets: claims.slice(0, 3), cost: {} });
  const border = borderProvs(a.id, b.id);
  if (border.length) {
    const tg = border.sort((x, y) => P()[y].dev - P()[x].dev).slice(0, 3);
    if (FAITHS[a.faith].family !== FAITHS[b.faith].family) out.push({ type: 'holy', name: 'Holy War', targets: tg, cost: { piety: 150 } });
    out.push({ type: 'conquest', name: 'Conquest', targets: tg.slice(0, a.tier >= 2 ? 3 : 2), cost: { prestige: a.tier >= 2 ? 200 : 300 } });
  }
  return out;
}
function canAffordCB(a, cb) { return (a.prestige >= (cb.cost.prestige || 0)) && (a.piety >= (cb.cost.piety || 0)); }

function declareWar(a, b, cb) {
  if (!canAffordCB(a, cb)) return null;
  a.prestige -= cb.cost.prestige || 0; a.piety -= cb.cost.piety || 0;
  const defTop = cb.type === 'independence' ? topOf(a) : b;
  const w = { id: G.nextWar++, att: a.id, def: defTop.id, cb: cb.type, name: cb.name, targets: cb.targets.slice(), score: 0, battle: 0, start: now(), attAllies: [], defAllies: [], events: [] };
  if (cb.type === 'independence') {
    // other unhappy vassals may join
    for (const v of vassalsOf(defTop)) if (v.id !== a.id && op(v, defTop) < -20 && chance(0.6)) w.attAllies.push(v.id);
  } else {
    for (const al of alliesOf(a)) if (!atWar(al.id) && al.id !== defTop.id && op(al, a) > -10 && chance(0.75)) w.attAllies.push(al.id);
    for (const al of alliesOf(defTop)) if (!atWar(al.id) && al.id !== a.id && !w.attAllies.includes(al.id) && op(al, defTop) > -10 && chance(0.8)) w.defAllies.push(al.id);
  }
  G.wars.push(w);
  for (const [id, share] of [[w.def, 0.7], [w.att, 0.35]]) { const c = C(id); if (c.id !== G.player && c.gold > 80) hireMercs(c, c.gold * share * (c.gov === 'republic' ? 1.2 : 1)); }
  const msg = `${fullName(a)} has declared war on ${fullName(defTop)}: ${cb.name}.`;
  const pl = [w.att, w.def, ...w.attAllies, ...w.defAllies].includes(playerTop().id);
  const near = pl || realmAdjacent(playerTop().id, a.id) || realmAdjacent(playerTop().id, defTop.id);
  if (near) addLog(msg + (w.attAllies.length + w.defAllies.length ? ` Allies: ${[...w.attAllies, ...w.defAllies].map(x => C(x).name).join(', ')}.` : ''), [a.id, defTop.id], 'war', pl);
  for (const al of w.attAllies) addOpm(C(al), a, 10, 'Answered call to arms', 120);
  if (defTop.id === G.player || w.defAllies.includes(G.player) || w.attAllies.includes(G.player)) { if (typeof onPlayerWar === 'function') onPlayerWar(w); }
  G.dirty = true;
  return w;
}
function sideStrength(w, side) {
  const ids = side === 'att' ? [w.att, ...w.attAllies] : [w.def, ...w.defAllies];
  let s = 0; for (const id of ids) { const c = C(id); if (!alive(c)) continue; s += (c.levy + (c.mercs || 0)) * (id === (side === 'att' ? w.att : w.def) ? 1 : 0.5); }
  if (w.cb === 'throne' && side === 'att') s *= 1.5; // adventurers flock to a claimant's banner
  return s;
}
function underAny(h, ids) { let g = 0; while (h && g++ < 12) { if (ids.has(h.id)) return true; h = h.liege >= 0 ? C(h.liege) : null; } return false; }
function sideProvs(w, side) { return P().filter(p => provSide(w, p.id) === side).map(p => p.id); }
function attSideIds(w) { return [w.att, ...w.attAllies]; }
function provSide(w, pid) {
  const p = P()[pid]; if (p.holder < 0) return null;
  const h = C(p.holder);
  if (underAny(h, new Set([w.att, ...w.attAllies]))) return 'att';
  if (underAny(h, new Set([w.def, ...w.defAllies]))) return 'def';
  return null;
}
function warTick(w) {
  const A = C(w.att), D = C(w.def);
  if (!isRuler(A) || !isRuler(D)) { endWar(w, 'white', 'The war fizzled out.'); return; }
  const sa = sideStrength(w, 'att'), sd = sideStrength(w, 'def');
  const lead = side => side === 'att' ? A : D;
  // battle
  if (sa > 80 && sd > 80 && chance(0.33)) {
    const pa = sa * (1 + stat(A, 'mar') * 0.04 + councilSkill(A, 'marshal') * 0.01) * (0.7 + rand() * 0.6);
    const pd = sd * (1 + stat(D, 'mar') * 0.04 + councilSkill(D, 'marshal') * 0.01) * (0.7 + rand() * 0.6) * 1.08;
    const win = pa > pd ? 'att' : 'def', lose = win === 'att' ? 'def' : 'att';
    const ratio = Math.max(pa, pd) / Math.max(1, Math.min(pa, pd));
    const lossL = clamp(0.22 + 0.12 * ratio, 0.2, 0.6), lossW = 0.06 + rand() * 0.08;
    const killed = { att: 0, def: 0 };
    for (const id of win === 'att' ? attSideIds(w) : [w.def, ...w.defAllies]) { const c = C(id); killed[win] += (c.levy + (c.mercs || 0)) * lossW; c.levy *= 1 - lossW; c.mercs = (c.mercs || 0) * (1 - lossW); }
    for (const id of lose === 'att' ? attSideIds(w) : [w.def, ...w.defAllies]) { const c = C(id); killed[lose] += (c.levy + (c.mercs || 0)) * lossL; c.levy *= 1 - lossL; c.mercs = (c.mercs || 0) * (1 - lossL); }
    const pts = clamp(Math.round(10 + 8 * ratio), 10, 35);
    w.battle = clamp(w.battle + (win === 'att' ? pts : -pts), -60, 60);
    const fronts = sideProvs(w, lose);
    const wpid = fronts.length ? pick(fronts) : -1;
    const where = wpid >= 0 ? P()[wpid].name : 'the border';
    if (wpid >= 0) w.lastBattle = { pid: wpid, t: now(), win };
    const bname = `Battle of ${where}`;
    w.events.unshift(`${dateStr(now())}: ${bname} — ${lead(win).name} victorious (${Math.round(killed[lose])} enemy fell).`);
    lead(win).prestige += 15;
    if (chance(0.03) && has(lead(lose), 'brave')) die(lead(lose), `wounds suffered at the ${bname}`);
    if (sideOf(w, playerTop().id)) addLog(`${bname}: ${lead(win).name}'s host defeated ${lead(lose).name}'s.`, [lead(win).id], sideOf(w, playerTop().id) === win ? 'good' : 'bad', true);
    if (!alive(A) || !alive(D)) return;
  }
  // sieges
  for (const side of ['att', 'def']) {
    const mine = side === 'att' ? sa : sd, theirs = side === 'att' ? sd : sa;
    if (mine < 100 || mine < theirs * 1.05) continue;
    const enemy = side === 'att' ? 'def' : 'att';
    let cands;
    if (side === 'att') cands = w.cb === 'independence' ? [] : w.targets.filter(p => P()[p].occupier !== w.att && provSide(w, p) === 'def');
    else cands = [];
    if (!cands.length) {
      const enemyProvs = sideProvs(w, enemy).filter(p => P()[p].occupier < 0);
      const mineProvs = new Set(sideProvs(w, side).concat(P().filter(p => p.occupier === lead(side).id).map(p => p.id)));
      cands = enemyProvs.filter(p => P()[p].neighbors.some(n => mineProvs.has(n)));
      if (!cands.length) cands = enemyProvs.slice(0, 3);
    }
    if (!cands.length) continue;
    const target = P()[cands[0]];
    (w.front = w.front || {})[side] = target.id;
    const hd = target.holder >= 0 ? C(target.holder) : null;
    const months = (2 + target.dev / 3) * TERRAIN[target.terrain].def * siegeMult(target) * (hd && hd.capital === target.id && (hd.gov === 'republic' || hd.gov === 'theocracy') ? 2 : 1);
    target.siege += clamp(mine / Math.max(1, theirs + 200), 0.3, 2) / months;
    if (target.siege >= 1) {
      target.siege = 0; target.occupier = lead(side).id;
      w.events.unshift(`${dateStr(now())}: ${target.name} fell to ${lead(side).name}.`);
      G.dirty = true;
    }
  }
  // warscore
  const attOcc = P().filter(p => p.occupier === w.att || w.attAllies.includes(p.occupier));
  const defOcc = P().filter(p => p.occupier === w.def || w.defAllies.includes(p.occupier));
  let occ = 0;
  if (w.cb === 'independence') {
    const loyal = P().filter(p => provSide(w, p.id) === 'def').length || 1;
    occ += Math.min(50, attOcc.length / loyal * 300);
  } else {
    const tg = w.targets.filter(p => P()[p].occupier === w.att).length;
    occ += w.targets.length ? (tg / w.targets.length) * 55 : 0;
    occ += Math.min(25, (attOcc.length - tg) * 6);
  }
  const attProvs = sideProvs(w, 'att').length || 1;
  occ -= Math.min(80, defOcc.length / attProvs * 140);
  w.ticking = (w.ticking || 0) + (w.cb !== 'independence' && w.targets.length && w.targets.every(p => P()[p].occupier === w.att) ? 1 : w.cb === 'independence' && defOcc.length === 0 && sa > sd * 0.8 ? 0.6 : 0);
  if (sd > sa * 1.2 && defOcc.length) w.ticking -= 0.3;
  w.score = clamp(Math.round(w.battle + occ + w.ticking), -100, 100);
  // resolution
  const dur = now() - w.start;
  if (w.score >= 100) return endWar(w, 'att');
  if (w.score <= -100) return endWar(w, 'def');
  const playerSide = sideOf(w, playerTop().id) && (w.att === playerTop().id || w.def === playerTop().id);
  if (!playerSide) {
    if (w.score >= 70 && chance(0.3)) return endWar(w, 'att');
    if (w.score <= -60 && chance(0.3)) return endWar(w, 'def');
    if (dur > 30 && Math.abs(w.score) < 15 && chance(0.06)) return endWar(w, 'white');
  } else {
    // AI opponent of the player surrenders when crushed
    const aiSide = w.att === playerTop().id ? 'def' : 'att';
    if (aiSide === 'def' && w.score >= 85 && chance(0.25)) return endWar(w, 'att');
    if (aiSide === 'att' && w.score <= -80 && chance(0.25)) return endWar(w, 'def');
  }
  if (dur > 72) endWar(w, 'white', 'Exhausted, both sides agreed to a white peace.');
}
function usurp(a, b) {
  const keep = { title: b.title, realmName: b.realmName, rank: b.rank, tier: b.tier, color: b.color, gov: b.gov, cap: b.capital };
  for (const v of G.chars) if (alive(v) && v.liege === b.id && v.id !== a.id) v.liege = a.id;
  const wasPlayerB = b.id === G.player;
  if (a.liege >= 0) a.liege = -1;
  if (wasPlayerB && b.dyn !== a.dyn) { /* onLandless decides the player's fate */ }
  for (const p of b.holdings.slice()) setHolder(p, a.id);
  Object.assign(a, { title: keep.title, realmName: keep.realmName, rank: keep.rank, tier: Math.max(a.tier, keep.tier), color: keep.color, gov: keep.gov || 'monarchy', capital: keep.cap });
  a.titleClaims = (a.titleClaims || []).filter(t => t !== keep.title);
  a.hkeys = [...new Set([...(a.hkeys || []), ...(b.hkeys || [])])]; b.hkeys = [];
  if (alive(b)) b.titleClaims = [...new Set([...(b.titleClaims || []), keep.title])];
  for (const x of G.chars) if (alive(x) && x.liege < 0 && x.id !== a.id && (x.titleClaims || []).includes(keep.title)) { /* rival claimants keep their claims */ }
  G.dirty = true;
}
function mercRate(c) { return c.gov === 'republic' ? 9 : 5; } // men per gold
function hireMercs(c, gold) { gold = Math.max(0, Math.min(gold, c.gold)); c.gold -= gold; c.mercs = (c.mercs || 0) + gold * mercRate(c); return Math.round(gold * mercRate(c)); }
function endWar(w, result, note) {
  G.wars = G.wars.filter(x => x !== w);
  for (const id of [w.att, w.def, ...w.attAllies, ...w.defAllies]) { const c = C(id); if (c && !atWar(id)) c.mercs = 0; }
  const A = C(w.att), D = C(w.def);
  for (const p of P()) if (p.occupier >= 0 && [w.att, w.def, ...w.attAllies, ...w.defAllies].includes(p.occupier)) { p.occupier = -1; p.siege = 0; }
  for (const p of P()) p.siege = 0;
  let text;
  if (result === 'att') {
    if (w.cb === 'throne') { usurp(A, D); text = `${fullName(A)} has seized the throne of ${A.title}!`; }
    else if (w.cb === 'independence') { A.liege = -1; A.color = freshColor(); for (const al of w.attAllies) if (alive(C(al))) { C(al).liege = -1; C(al).color = freshColor(); } text = `${fullName(A)} has won independence from ${fullName(D)}!`; }
    else { for (const p of w.targets) if (alive(A) && provSide(w, p) === 'def') setHolder(p, A.id); text = `${fullName(A)} won the ${w.name} against ${fullName(D)}.`; }
    A.prestige += 100; D.prestige -= 50; addOpm(D, A, -30, 'Defeated me in war', 120);
  } else if (result === 'def') {
    const rep = Math.max(0, A.gold * 0.3); A.gold -= rep; D.gold += rep; A.prestige -= 100; D.prestige += 60;
    if (w.cb === 'independence' && A.holdings.length > 1) { const p = A.holdings[A.holdings.length - 1]; setHolder(p, D.id); }
    text = `${fullName(D)} repelled the ${w.name} of ${fullName(A)}.`;
  } else text = note || `${fullName(A)} and ${fullName(D)} have made a white peace.`;
  if (alive(A) && alive(D)) G.truce.set(truceKey(topOf(A).id, topOf(D).id), now() + 60);
  if (w.crusade || w.onWin || w.onLose) runWarHooks(w, result);
  if (G.started && [w.att, w.def, ...w.attAllies, ...w.defAllies].includes(playerTop().id) && typeof onWarEnded === 'function') onWarEnded(w, result, sideOf(w, playerTop().id));
  const pl = [w.att, w.def, ...w.attAllies, ...w.defAllies].includes(playerTop().id);
  if (pl || realmAdjacent(playerTop().id, w.att) || realmAdjacent(playerTop().id, w.def)) addLog(text, [w.att, w.def], result === 'white' ? 'info' : (pl ? ((result === 'att') === (sideOf(w, playerTop().id) === 'att') ? 'good' : 'bad') : 'war'), pl);
  G.dirty = true;
}

// ---------------------------------------------------------------- titles
function canProclaim(c) {
  const nt = c.tier + 1; if (nt >= TIERS.length || c.liege >= 0) return null;
  const T = TIERS[nt]; const R = G.realms.get(c.id); if (!R) return null;
  return { tier: nt, T, ok: R.provs.length >= T.min && c.gold >= T.cost.gold && c.prestige >= T.cost.prestige, need: T.min, have: R.provs.length };
}
function proclaim(c) {
  const p = canProclaim(c); if (!p || !p.ok) return false;
  c.gold -= p.T.cost.gold; c.prestige -= p.T.cost.prestige; c.tier = p.tier;
  c.realmName = null; c.rank = null;
  addLog(`${fullName(c)} has proclaimed the ${TIERS[c.tier].name} of ${c.title}!`, [c.id], 'good', c.id === G.player || realmAdjacent(playerTop().id, c.id));
  G.dirty = true; return true;
}
function grantCounty(liege, pid, to) {
  setHolder(pid, to.id); to.liege = liege.id; to.host = to.id; if (to.tier < 0) to.tier = 0; to.title = P()[to.capital].name;
  addOpm(to, liege, 30, 'Granted me land', 600);
}

// ---------------------------------------------------------------- AI
function aggression(c) {
  let a = 1;
  if (has(c, 'ambitious')) a += 0.8; if (has(c, 'wrathful')) a += 0.4; if (has(c, 'brave')) a += 0.3; if (has(c, 'zealous')) a += 0.2;
  if (has(c, 'content')) a -= 0.6; if (has(c, 'craven')) a -= 0.4; if (has(c, 'calm')) a -= 0.2;
  return Math.max(0.1, a);
}
function allyStrength(t) { return alliesOf(t).reduce((s, a) => s + a.levy * 0.5, 0); }
function aiThrone(c) {
  if (atWar(c.id) || !(c.titleClaims || []).length || !chance(0.05 * aggression(c))) return false;
  for (const t of c.titleClaims) {
    const b = [...G.realms.keys()].map(C).find(x => x.title === t && independent(x)); if (!b || b.id === topOf(c).id || b.id === G.player && G.t < 6) continue;
    const cb = availableCBs(c, b).find(x => x.type === 'throne'); if (!cb) continue;
    const mine = (c.levy + (c.liege < 0 ? allyStrength(c) : 0)) * 1.5, theirs = b.levy + allyStrength(b);
    if (mine > theirs * (has(c, 'ambitious') ? 0.7 : 1.0)) { declareWar(c, b, cb); return true; }
  }
  return false;
}
function aiRuler(c) {
  if (!alive(c) || !independent(c)) return;
  const R = G.realms.get(c.id); if (!R) return;
  if (aiThrone(c)) return;
  // titles
  const pr = canProclaim(c); if (pr && pr.ok && chance(0.5)) { proclaim(c); return; }
  // grant extra land to family/new nobles to respect demesne limit
  if (c.holdings.length > demesneLimit(c) + 1 && chance(0.3)) {
    const spare = c.holdings.filter(p => p !== c.capital).sort((a, b) => dist(P()[b], P()[c.capital]) - dist(P()[a], P()[c.capital]))[0];
    let to = G.chars.find(x => alive(x) && x.host === c.id && !isRuler(x) && !x.female && age(x) >= 16 && x.id !== c.id && x.dyn === c.dyn);
    if (!to) { const pc = P()[spare]; to = newChar({ culture: pc.culture, age: rint(18, 40), dyn: newDynasty(pc.culture), female: false }); makeFamily(to); }
    grantCounty(c, spare, to); return;
  }
  // war
  if (!atWar(c.id) && c.levy > R.levyMax * 0.7 && chance(0.012 * aggression(c) / (1 + R.provs.length / 20))) {
    const opts = [];
    for (const nid of neighborsOfRealm(c.id)) {
      const b = C(nid); if (!independent(b) || atWar(b.id) && b.id === G.player) continue;
      for (const cb of availableCBs(c, b)) {
        if (!canAffordCB(c, cb)) continue;
        const ratio = (c.levy + allyStrength(c)) / Math.max(50, b.levy + allyStrength(b));
        const need = b.id === G.player ? 1.8 : 1.6;
        if (ratio > need) opts.push({ b, cb, score: ratio * (cb.type === 'claim' ? 1.5 : cb.type === 'holy' ? (has(c, 'zealous') ? 1.6 : 1.1) : 1) });
      }
    }
    if (opts.length) { const o = opts.sort((x, y) => y.score - x.score)[0]; declareWar(c, o.b, o.cb); return; }
  }
  // fabricate claims
  if (!c.claimJob && chance(0.03 * aggression(c))) {
    const nb = neighborsOfRealm(c.id).filter(x => !(isHolySee(C(x)) && FAITHS[C(x).faith].family === FAITHS[c.faith].family)); if (nb.length) { const b = borderProvs(c.id, pick(nb)); if (b.length && c.gold > 60) startClaim(c, pick(b)); }
  }
  // settle free lands
  const free = freeNeighbors(c.id);
  if (free.length && chance(0.25)) {
    const p = free.sort((a, b) => P()[b].dev - P()[a].dev)[0];
    if (c.gold > settleCost(p) + 30) { c.gold -= settleCost(p); settle(c, p); return; }
  }
  // develop
  if (c.gold > 260 && !atWar(c.id) && chance(0.15)) { if (!aiBuild(c)) { const p = c.holdings.slice().sort((a, b) => P()[b].dev - P()[a].dev)[0]; if (P()[p].dev < 20 && c.gold > developCost(p) + 150) { c.gold -= developCost(p); P()[p].dev++; } } }
  // murder scheme (rare, deceitful/ambitious only)
  if (!c.scheme && (has(c, 'deceitful') || has(c, 'cruel')) && has(c, 'ambitious') && chance(0.01)) {
    const nb = neighborsOfRealm(c.id).map(C).filter(x => op(c, x) < -20);
    if (nb.length) startScheme(c, pick(nb), 'murder');
  }
}
function settle(c, p) {
  // free land joins the realm under the ruler
  setHolder(p, c.id);
  if (c.id === G.player) addLog(`Settlers have claimed ${P()[p].name} for your realm.`, [], 'good', true);
}
function aiVassal(v) {
  if (!alive(v) || v.liege < 0) return;
  if (aiThrone(v)) return;
  const l = C(v.liege);
  const t = topOf(v);
  if (atWar(v.id) || atWar(t.id) && chance(0.7)) return;
  const o = op(v, l);
  if (o < -30) {
    const R = G.realms.get(t.id);
    const my = v.levy || 0;
    if (my > (t.levy || 1) * 0.35 && chance(0.12 * aggression(v))) {
      const cb = availableCBs(v, t).find(x => x.type === 'independence');
      if (cb) {
        declareWar(v, t, cb);
        if (t.id === G.player) addLog(`${fullName(v)} has risen in revolt, demanding independence!`, [v.id], 'bad', true);
      }
    }
  }
}
function aiMarriages() {
  const singles = G.chars.filter(c => alive(c) && c.spouse == null && age(c) >= 16 && age(c) <= 45 && (c.host >= 0 || isRuler(c)) && c.id !== G.player);
  const byFam = { christian: [], islam: [], pagan: [], dharmic: [] };
  for (const s of singles) byFam[FAITHS[s.faith].family].push(s);
  shuffle(singles);
  for (const s of singles) {
    if (s.spouse != null || s.female) continue;
    const host = hostOf(s);
    const playerCourt = host.id === G.player || s.host === G.player;
    if (playerCourt && (s.id === G.player || age(s) < 22)) continue; // the player arranges their own matches first
    if (!chance(isRuler(s) ? 0.6 : 0.3)) continue;
    const pool = byFam[FAITHS[s.faith].family].filter(x => x.female && x.spouse == null && canMarry(s, x) && (x.host !== G.player || (age(x) >= 22 && x.id !== G.player)));
    let best = null, bs = -1e9;
    for (let k = 0; k < Math.min(12, pool.length); k++) {
      const x = pick(pool);
      const hx = hostOf(x);
      let sc = -Math.abs(age(x) - age(s) + 3) + (hx.tier - host.tier) * 4 + (x.culture === s.culture ? 3 : 0) + rand() * 5;
      if (P()[hx.capital] && P()[host.capital]) sc -= dist(P()[hx.capital], P()[host.capital]) * 0.3;
      if (sc > bs) { bs = sc; best = x; }
    }
    if (best) { marry(s, best); if (playerCourt) addLog(`Your steward arranged a match: ${fullName(s)} weds ${fullName(best)}.`, [s.id, best.id], 'family'); }
    else if ((isRuler(s) || parents(s).some(isRuler) || siblings(s).some(isRuler)) && chance(0.6)) { const w = newChar({ culture: s.culture, female: true, age: clamp(age(s) - rint(0, 8), 16, 40), dyn: -1, host: s.host }); marry(s, w, true); }
  }
}

function fadeObscure() {
  const repDyns = new Set(G.reps.flatMap(r => r.fams));
  for (const c of G.chars) {
    if (!alive(c) || isRuler(c) || age(c) < 18 || c.celibate || (c.dyn >= 0 && (c.dyn === G.playerDyn || repDyns.has(c.dyn))) || c.host === G.player) continue;
    const near = [...parents(c), ...siblings(c), ...kids(c)]; if (c.spouse != null) near.push(C(c.spouse));
    if (near.some(x => isRuler(x))) continue;
    if (chance(0.3)) { c.died = now(); c.deathCause = 'obscurity'; if (c.spouse != null && C(c.spouse).spouse === c.id) C(c.spouse).spouse = null; }
  }
}

// ---------------------------------------------------------------- player events (CK3-style decisions)
function playerEvents() {
  const pc = playerChar();
  if (G.over || !isRuler(pc)) return;
  // education choice at age 6 for player's children
  for (const k of kids(pc)) if (alive(k) && age(k) === 6 && !k.eduFocus && !k.eduAsked) { k.eduAsked = true; G.pendingEvents.push(makeEducationEvent(k)); }
  if (G.eventCooldown > 0) { G.eventCooldown--; }
  else if (chance(0.2)) {
    const pool = EVENTS.filter(e => !e.cond || e.cond(pc));
    if (pool.length) { const e = pick(pool); G.pendingEvents.push(instantiateEvent(e, pc)); G.eventCooldown = rint(3, 7); }
  }
}
function instantiateEvent(e, pc) { const ctx = e.setup ? e.setup(pc) : {}; return { def: e, ctx, title: typeof e.title === 'function' ? e.title(pc, ctx) : e.title, text: e.text(pc, ctx), icon: e.icon, options: e.options(pc, ctx) }; }
function makeEducationEvent(k) {
  const tutor = s => () => { k.eduFocus = s; k.eduBonus = 0.1; return `${k.name} will be raised for ${STAT_NAMES[s]}.`; };
  return { title: `The Education of ${k.name}`, icon: '✎', text: `${k.name} is now six years old, and the court wonders who shall see to ${k.female ? 'her' : 'his'} upbringing. A child's tutor shapes the adult they become.`, options: [
    { label: 'The court chaplain — Learning', fx: 'Focus: Learning', run: tutor('lrn') },
    { label: 'Your marshal — Martial', fx: 'Focus: Martial', run: tutor('mar') },
    { label: 'Your steward — Stewardship', fx: 'Focus: Stewardship', run: tutor('stw') },
    { label: 'Your chancellor — Diplomacy', fx: 'Focus: Diplomacy', run: tutor('dip') },
    { label: 'Your spymaster — Intrigue', fx: 'Focus: Intrigue', run: tutor('int') },
  ] };
}
const g = (c, n) => { c.gold += n; return `${n >= 0 ? '+' : ''}${Math.round(n)} gold`; };
const pr = (c, n) => { c.prestige += n; return `${n >= 0 ? '+' : ''}${n} prestige`; };
const pi = (c, n) => { c.piety += n; return `${n >= 0 ? '+' : ''}${n} piety`; };
const EVENTS = [
  { title: 'A Bountiful Harvest', icon: '❦', text: pc => `The granaries of ${P()[pc.capital].name} overflow. The reeve asks what shall be done with the surplus.`,
    options: pc => [ { label: 'Sell it to the merchants', fx: '+40 gold', run: () => g(pc, 40) }, { label: 'Hold a great feast', fx: '−15 gold, +60 prestige', run: () => g(pc, -15) + ', ' + pr(pc, 60) }, { label: 'Give it to the poor', fx: '+50 piety', run: () => pi(pc, 50) } ] },
  { title: 'A Wandering Scholar', icon: '✎', text: pc => `A learned traveller from distant lands asks for a place at your court, offering knowledge of the stars and ancient texts.`,
    options: pc => [ { label: 'Take them in (−30 gold)', fx: '+1 Learning', run: () => { g(pc, -30); pc.base.lrn++; return '+1 Learning'; } }, { label: 'Send them on their way', fx: 'Nothing happens', run: () => 'The scholar departs.' } ] },
  { title: 'Pilgrims at the Gate', icon: '✝', text: pc => `A band of weary pilgrims bound for holy sites begs for shelter in ${P()[pc.capital].name}.`,
    options: pc => [ { label: 'Shelter and feed them', fx: '−20 gold, +60 piety', run: () => g(pc, -20) + ', ' + pi(pc, 60) }, { label: 'Charge a toll', fx: '+25 gold, −30 piety', run: () => g(pc, 25) + ', ' + pi(pc, -30) } ] },
  { title: 'Brigands on the Roads', icon: '⚔', text: pc => `Merchants complain of brigands preying upon the roads near ${P()[pick(pc.holdings)].name}.`,
    options: pc => [ { label: 'Ride out yourself', fx: `Martial check (${Math.round(clamp(stat(pc, 'mar') * 6 + 20, 10, 95))}%)`, run: () => chance(clamp(stat(pc, 'mar') * 6 + 20, 10, 95) / 100) ? pr(pc, 80) + ' — the brigands are hanged' : (chance(0.3) ? (pc.ill = 4, 'You are wounded in the skirmish.') : pr(pc, -30) + ' — they escaped') },
      { label: 'Pay them to leave', fx: '−40 gold', run: () => g(pc, -40) }, { label: 'Ignore it', fx: 'Lose some development', run: () => { const p = P()[pick(pc.holdings)]; p.dev = Math.max(1, p.dev - 1); return `${p.name} loses 1 development`; } } ] },
  { title: 'Whispers at Court', icon: '◐', text: pc => `Your servants overhear courtiers whispering in dark corners. Some say a plot is brewing.`,
    options: pc => [ { label: 'Investigate', fx: `Intrigue check (${Math.round(clamp(stat(pc, 'int') * 7 + 15, 10, 95))}%)`, run: () => chance(clamp(stat(pc, 'int') * 7 + 15, 10, 95) / 100) ? '+1 Intrigue — the plotters are unmasked. ' + pr(pc, 30) : 'Nothing was found… or was it?' + (chance(0.4) ? (pc.base.int++, ' (+1 Intrigue)') : '') },
      { label: 'Dismiss it as gossip', fx: 'Nothing happens', run: () => 'You put it out of mind.' } ] },
  { title: 'A Grand Tournament', icon: '♜', text: pc => `Your knights clamour for a tournament to prove their mettle before the court.`,
    options: pc => [ { label: 'Host it and joust yourself', fx: '−60 gold, chance of glory', run: () => { g(pc, -60); return chance(clamp(stat(pc, 'mar') * 5 + 10, 5, 85) / 100) ? 'You won the tournament! ' + pr(pc, 180) : (chance(0.25) ? (pc.ill = 5, 'You were unhorsed and wounded. ' + pr(pc, 20)) : 'A worthy showing. ' + pr(pc, 50)); } },
      { label: 'Host it as a spectator', fx: '−60 gold, +80 prestige', run: () => g(pc, -60) + ', ' + pr(pc, 80) }, { label: 'Refuse — too costly', fx: '−20 prestige', run: () => pr(pc, -20) } ] },
  { title: 'A Comet in the Sky', icon: '✦', text: pc => `A fiery comet streaks across the night sky. Your subjects look to you for its meaning.`,
    options: pc => [ { label: 'Declare it a sign of divine favour', fx: '+40 piety, +20 prestige', run: () => pi(pc, 40) + ', ' + pr(pc, 20) }, { label: 'Consult astrologers', fx: '−15 gold, +1 Learning', run: () => { g(pc, -15); pc.base.lrn++; return '+1 Learning'; } } ] },
  { title: 'A Merchant Caravan', icon: '¤', text: pc => `A great caravan laden with silks and spices passes through your lands.`,
    options: pc => [ { label: 'Tax them heavily', fx: '+70 gold, −1 dev in capital', run: () => { P()[pc.capital].dev = Math.max(1, P()[pc.capital].dev - 1); return g(pc, 70); } }, { label: 'Grant safe passage', fx: '+1 dev in capital, +15 gold', run: () => { P()[pc.capital].dev++; return g(pc, 15) + ', +1 development'; } } ] },
  { title: 'A Monastery Petitions', icon: '⛪', text: pc => `The abbot of a nearby monastery requests funds to copy manuscripts and expand the library.`,
    options: pc => [ { label: 'Fund it generously', fx: '−50 gold, +80 piety, +1 dev', run: () => { P()[pick(pc.holdings)].dev++; return g(pc, -50) + ', ' + pi(pc, 80); } }, { label: 'A token gift', fx: '−10 gold, +15 piety', run: () => g(pc, -10) + ', ' + pi(pc, 15) }, { label: 'Refuse', fx: '−20 piety', run: () => pi(pc, -20) } ] },
  { title: 'Plague!', icon: '☠', cond: pc => pc.holdings.length > 1, setup: pc => ({ p: pick(pc.holdings) }), text: (pc, x) => `Sickness has broken out in ${P()[x.p].name}. The people are dying in the streets.`,
    options: (pc, x) => [ { label: 'Quarantine the county', fx: '−40 gold, contained', run: () => g(pc, -40) }, { label: 'Let it run its course', fx: '−2 dev, risk to your health', run: () => { P()[x.p].dev = Math.max(1, P()[x.p].dev - 2); if (chance(0.25)) { pc.ill = 6; return 'The sickness reaches your court. You fall ill!'; } return 'The plague burns out, at great cost.'; } } ] },
  { title: 'A Restless Vassal', icon: '⚑', cond: pc => vassalsOf(pc).length > 0, setup: pc => ({ v: pick(vassalsOf(pc)) }), text: (pc, x) => `${fullName(x.v)} complains loudly at court that your rule is unjust.`,
    options: (pc, x) => [ { label: 'Placate them with gifts', fx: '−40 gold, +25 opinion', run: () => { addOpm(x.v, pc, 25, 'Placated', 120); return g(pc, -40); } },
      { label: 'Remind them of their place', fx: '+30 prestige, −20 opinion', run: () => { addOpm(x.v, pc, -20, 'Humiliated at court', 120); return pr(pc, 30); } }, { label: 'Ignore them', fx: '−10 opinion', run: () => { addOpm(x.v, pc, -10, 'Ignored', 60); return 'They leave sulking.'; } } ] },
  { title: 'Gift from a Neighbour', icon: '❁', cond: pc => neighborsOfRealm(topOf(pc).id).length > 0, setup: pc => ({ n: C(pick(neighborsOfRealm(topOf(pc).id))) }), text: (pc, x) => `An envoy of ${fullName(x.n)} arrives bearing a chest of silver and assurances of friendship.`,
    options: (pc, x) => [ { label: 'Accept graciously', fx: '+50 gold, +15 opinion both ways', run: () => { addOpm(pc, x.n, 15, 'Exchanged gifts', 120); addOpm(x.n, pc, 15, 'Exchanged gifts', 120); return g(pc, 50); } }, { label: 'Refuse — we will not be bought', fx: '+40 prestige, −15 opinion', run: () => { addOpm(x.n, pc, -15, 'Refused my gift', 120); return pr(pc, 40); } } ] },
  { title: 'Old Wounds Ache', icon: '⌛', cond: pc => age(pc) > 50, text: pc => `Your joints ache in the cold mornings, and the physician frowns at your pallor.`,
    options: pc => [ { label: 'Follow the physician\'s regimen', fx: '−30 gold, better health', run: () => { pc.ill = 0; pc.health += 1; return g(pc, -30); } }, { label: 'Pray for strength', fx: '+30 piety', run: () => pi(pc, 30) } ] },
  { title: 'A Fight in the Great Hall', icon: '☄', text: pc => `Two of your knights came to blows over a game of dice, and one now lies bleeding on the rushes.`,
    options: pc => [ { label: 'Punish the aggressor', fx: '+20 prestige', run: () => pr(pc, 20) }, { label: 'Let them settle it in a duel', fx: '+1 Martial', run: () => { pc.base.mar++; return '+1 Martial — the court approves of your boldness.'; } } ] },
  { title: 'Rich Ore Discovered', icon: '⛏', cond: pc => pc.holdings.some(h => ['hills', 'mountains'].includes(P()[h].terrain)), setup: pc => ({ p: pc.holdings.find(h => ['hills', 'mountains'].includes(P()[h].terrain)) }), text: (pc, x) => `Miners in ${P()[x.p].name} have struck a rich vein of silver.`,
    options: (pc, x) => [ { label: 'Open a mine', fx: '−40 gold, +2 dev', run: () => { P()[x.p].dev += 2; return g(pc, -40) + `, ${P()[x.p].name} +2 development`; } }, { label: 'Take what is easily dug', fx: '+60 gold', run: () => g(pc, 60) } ] },
  { title: 'A Child\'s Mischief', icon: '☺', cond: pc => kids(pc).some(k => alive(k) && age(k) >= 5 && age(k) < 14), setup: pc => ({ k: kids(pc).find(k => alive(k) && age(k) >= 5 && age(k) < 14) }), text: (pc, x) => `${x.k.name} has been caught releasing your prized falcons "so they can be free".`,
    options: (pc, x) => [ { label: 'Laugh it off', fx: '+10 opinion from child', run: () => { addOpm(x.k, pc, 10, 'Indulgent parent', 120); return 'Your child adores you.'; } }, { label: 'Discipline them', fx: 'Child gains a stat', run: () => { x.k.base[pick(['dip', 'mar', 'stw', 'int', 'lrn'])]++; return `${x.k.name} grows more disciplined.`; } } ] },
  { title: 'A Learned Physician', icon: '⚕', text: pc => `A physician trained in the medicine of Galen and Avicenna offers his services to your court.`,
    options: pc => [ { label: 'Employ him (−40 gold)', fx: 'Better health, illness cured', run: () => { g(pc, -40); pc.ill = 0; pc.health += 1; return 'Your new physician sets to work. You feel hale.'; } }, { label: 'We trust in prayer', fx: '+20 piety', run: () => pi(pc, 20) } ] },
  { title: 'Heresy in the Countryside', icon: '☩', cond: pc => pc.holdings.length > 1, setup: pc => ({ p: pick(pc.holdings) }), text: (pc, x) => `Preachers in ${P()[x.p].name} denounce the clergy and teach strange doctrines. The bishop demands action.`,
    options: (pc, x) => [ { label: 'Root out the heresy', fx: '+60 piety, −1 development', run: () => { P()[x.p].dev = Math.max(1, P()[x.p].dev - 1); return pi(pc, 60); } }, { label: 'Tolerate them', fx: '−40 piety, +1 development', run: () => { P()[x.p].dev++; return pi(pc, -40) + ', +1 development'; } } ] },
  { title: 'A Relic for Sale', icon: '✚', text: pc => `A travelling monk offers a fragment of the True Cross — or so he swears — for a modest sum.`,
    options: pc => [ { label: 'Buy it (−80 gold)', fx: '+100 piety, +30 prestige', run: () => g(pc, -80) + ', ' + pi(pc, 100) + ', ' + pr(pc, 30) }, { label: 'Expose the fraud', fx: `Learning check (${Math.round(clamp(stat(pc, 'lrn') * 6 + 20, 10, 95))}%)`, run: () => chance(clamp(stat(pc, 'lrn') * 6 + 20, 10, 95) / 100) ? 'The "relic" is pig bone. ' + pr(pc, 40) : 'You cannot prove a thing, and the people murmur. ' + pi(pc, -20) } ] },
  { title: 'A Quarrel Between Vassals', icon: '⚖', cond: pc => vassalsOf(pc).length >= 2, setup: pc => { const v = shuffle(vassalsOf(pc).slice()); return { a: v[0], b: v[1] }; }, text: (pc, x) => `${fullName(x.a)} and ${fullName(x.b)} both claim a mill and its fishing rights, and ask you to judge.`,
    options: (pc, x) => [ { label: `Side with ${x.a.name}`, fx: `+20 / −20 opinion`, run: () => { addOpm(x.a, pc, 20, 'Judged in my favour', 120); addOpm(x.b, pc, -20, 'Judged against me', 120); return 'Judgement is given.'; } }, { label: `Side with ${x.b.name}`, fx: `+20 / −20 opinion`, run: () => { addOpm(x.b, pc, 20, 'Judged in my favour', 120); addOpm(x.a, pc, -20, 'Judged against me', 120); return 'Judgement is given.'; } }, { label: 'Split it between them', fx: `Diplomacy check (${Math.round(clamp(stat(pc, 'dip') * 6 + 20, 10, 95))}%)`, run: () => { const ok = chance(clamp(stat(pc, 'dip') * 6 + 20, 10, 95) / 100); for (const v of [x.a, x.b]) addOpm(v, pc, ok ? 10 : -10, ok ? 'Wise judgement' : 'Clumsy judgement', 120); return ok ? 'Both leave satisfied.' : 'Both leave insulted.'; } } ] },
  { title: 'Raiders on the Coast', icon: '⚓', cond: pc => pc.holdings.some(h => P()[h].coastal), setup: pc => ({ p: pc.holdings.find(h => P()[h].coastal) }), text: (pc, x) => `Sails on the horizon: raiders are plundering the shore near ${P()[x.p].name}.`,
    options: (pc, x) => [ { label: 'Pay them to leave (−60 gold)', fx: 'Safe, but shameful (−20 prestige)', run: () => g(pc, -60) + ', ' + pr(pc, -20) }, { label: 'Call out the levies', fx: `Martial check (${Math.round(clamp(stat(pc, 'mar') * 6 + 25, 10, 95))}%)`, run: () => chance(clamp(stat(pc, 'mar') * 6 + 25, 10, 95) / 100) ? 'The raiders are driven into the sea! ' + pr(pc, 70) : (P()[x.p].dev = Math.max(1, P()[x.p].dev - 2), `${P()[x.p].name} is sacked (−2 development).`) } ] },
  { title: 'A Great Fair', icon: '⚑', text: pc => `Merchants from many lands ask leave to hold a great fair at ${P()[pc.capital].name}.`,
    options: pc => [ { label: 'Grant a charter (−30 gold)', fx: '+1 development, +40 gold later', run: () => { g(pc, -30); P()[pc.capital].dev++; pc.gold += 40; return 'The fair prospers. (+1 development)'; } }, { label: 'Tax the stalls', fx: '+35 gold', run: () => g(pc, 35) } ] },
  { title: 'An Illuminated Book', icon: '✎', text: pc => `The monks of your favourite abbey offer to make a richly illuminated gospel book in your name.`,
    options: pc => [ { label: 'Commission it (−70 gold)', fx: '+60 prestige, +30 piety', run: () => g(pc, -70) + ', ' + pr(pc, 60) + ', ' + pi(pc, 30) }, { label: 'A plain copy will do', fx: '+10 piety', run: () => pi(pc, 10) } ] },
  { title: 'The Bishop Demands Tithes', icon: '⛪', text: pc => `The bishop complains that your stewards have been keeping the Church's share of the harvest.`,
    options: pc => [ { label: 'Pay what is owed (−50 gold)', fx: '+50 piety', run: () => g(pc, -50) + ', ' + pi(pc, 50) }, { label: 'Refuse', fx: '−50 piety, +20 prestige', run: () => pi(pc, -50) + ', ' + pr(pc, 20) } ] },
  { title: 'Famine', icon: '☘', cond: pc => pc.holdings.length > 1, setup: pc => ({ p: pick(pc.holdings) }), text: (pc, x) => `The harvest has failed in ${P()[x.p].name}. Peasants are eating bark and grass.`,
    options: (pc, x) => [ { label: 'Open your granaries (−60 gold)', fx: '+40 piety, +20 prestige', run: () => g(pc, -60) + ', ' + pi(pc, 40) + ', ' + pr(pc, 20) }, { label: 'Let them fend for themselves', fx: '−2 development', run: () => { P()[x.p].dev = Math.max(1, P()[x.p].dev - 2); return `${P()[x.p].name} loses 2 development.`; } } ] },
  { title: 'Your Heir Disgraces Himself', icon: '☹', cond: pc => { const h = heirsOf(pc)[0]; return h && age(h) >= 16 && !h.female; }, setup: pc => ({ h: heirsOf(pc)[0] }), text: (pc, x) => `${x.h.name} was found drunk in a tavern, brawling with grooms. The whole court is talking.`,
    options: (pc, x) => [ { label: 'Punish him publicly', fx: '+20 prestige, heir −20 opinion', run: () => { addOpm(x.h, pc, -20, 'Humiliated me', 120); return pr(pc, 20); } }, { label: 'Forgive him quietly', fx: 'Heir +15 opinion, −15 prestige', run: () => { addOpm(x.h, pc, 15, 'Forgave me', 120); return pr(pc, -15); } } ] },
  { title: 'A Stranger of Royal Blood', icon: '♚', text: pc => `A ragged man arrives claiming to be a lost son of an old royal line, and asks for your protection.`,
    options: pc => [ { label: 'Welcome him (−20 gold)', fx: '+30 prestige', run: () => { g(pc, -20); const c = newChar({ culture: pc.culture, faith: pc.faith, female: false, age: rint(20, 35), dyn: newDynasty(pc.culture), host: pc.id }); return `${c.name} joins your court. ` + pr(pc, 30); } }, { label: 'Throw him out', fx: 'Nothing happens', run: () => 'He curses you and goes.' } ] },
  { title: 'An Eclipse', icon: '◐', text: pc => `At midday the sun turns black. Your people cower in the streets and look to their lord.`,
    options: pc => [ { label: 'Lead the people in prayer', fx: '+40 piety', run: () => pi(pc, 40) }, { label: 'Explain the motions of the heavens', fx: `Learning check: +1 Learning, +30 prestige`, run: () => chance(clamp(stat(pc, 'lrn') * 7 + 10, 10, 95) / 100) ? (pc.base.lrn++, 'You are hailed as a sage. +1 Learning, ' + pr(pc, 30)) : 'Nobody understands a word. ' + pr(pc, -10) } ] },
];
