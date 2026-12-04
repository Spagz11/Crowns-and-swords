// ============================================================================
//  The history engine: keeps computer-run countries on their historical paths
// ============================================================================
'use strict';

let PLACE_COORDS = null, histWhy = '';
function placeProv(name) {
  if (!PLACE_COORDS) {
    PLACE_COORDS = new Map();
    for (const line of REAL_PLACES.split('|')) { const parts = line.trim().split(' '); if (parts.length < 3) continue; const lon = +parts.pop(), lat = +parts.pop(); PLACE_COORDS.set(parts.join(' '), [lat, lon]); }
  }
  const c = PLACE_COORDS.get(name); if (!c) return -1;
  let pid = provAtLatLon(c[0], c[1]);
  if (pid < 0) { let bd = 1.6; for (const p of P()) { const d = dist(p, { lat: c[0], lon: c[1] }); if (d < bd) { bd = d; pid = p.id; } } }
  return pid;
}
// The current ruler of a historical realm key (follows inheritance, elections and usurpations).
function hr(key) {
  const id = G.keyHolder && G.keyHolder.get(key);
  if (id != null && isRuler(C(id)) && (C(id).hkeys || []).includes(key)) return C(id);
  let best = null; for (const c of G.chars) if (c.hkeys && c.hkeys.includes(key) && isRuler(c) && (!best || (best.liege >= 0 && c.liege < 0))) best = c;
  return best;
}
// The player controls their own ruler and that ruler's vassals, not their liege's whole kingdom.
const isPlayerRealm = c => G.started && G.player >= 0 && !!c && underAny(c, new Set([G.player]));
const holderTop = pid => P()[pid].holder >= 0 ? topOf(C(P()[pid].holder)) : null;
function histLog(text, ids = [], forceToast = false) { addLog(text, ids, 'hist', forceToast || ids.some(id => isPlayerRealm(C(id)))); }

// ---------------------------------------------------------------- per-month driver
function histTick() {
  G.hist = G.hist || { st: {} };
  const t = now();
  // historical deaths (never the player's own house)
  if (G.fated && G.fated.length) {
    for (const id of G.fated) {
      const c = C(id); if (!alive(c) || !c.fate) continue;
      const due = (c.fate.y - GAME.START_YEAR) * 12 + c.fate.m;
      if (t >= due && c.id !== G.player && !(G.playerDyn >= 0 && c.dyn === G.playerDyn)) die(c, c.fate.cause);
    }
    G.fated = G.fated.filter(id => alive(C(id)));
  }
  // plague
  if (G.plague && yearOf(t) <= G.plague.until) {
    for (const c of G.chars) if (alive(c) && chance(c.id === G.player ? 0.0012 : 0.0028)) die(c, 'the Black Death');
    for (const p of P()) if (p.lat > 8 && chance(0.02)) p.dev = Math.max(1, p.dev - 1);
  } else if (G.plague) { G.plague = null; histLog('The Black Death has run its course. A third of the known world lies dead.', []); }
  // timeline entries
  for (const e of TIMELINE) {
    const at = (e.y - GAME.START_YEAR) * 12 + (e.m - 1);
    if (at > t) break;
    const st = G.hist.st[e.id || (e.type + e.y + (e.key || e.att || ''))] || (G.hist.st[e.id || (e.type + e.y + (e.key || e.att || ''))] = { s: 'pending', next: 0 });
    if (st.s === 'done' || st.s === 'lapsed' || st.s === 'asked') continue;
    if (e.until && yearOf(t) > e.until) { st.s = 'lapsed'; continue; }
    if (st.s === 'active') { if (!G.wars.some(w => w.hist === e.id)) { st.s = 'pending'; st.next = t + 18; } continue; }
    if (t < st.next) continue;
    let r = 'lapse'; histWhy = '';
    try { r = HIST_RUN[e.type](e, st); } catch (err) { console.error('history', e.id, err); r = 'lapse'; }
    if (r === 'done') st.s = 'done'; else if (r === 'lapse') st.s = e.until && e.type === 'war' ? 'pending' : 'lapsed'; else if (r === 'active') st.s = 'active'; else if (r === 'asked') st.s = 'asked';
    if (r === 'lapse' && st.s === 'pending') st.next = t + 12;
    if (r === 'wait') st.next = t + 3;
    if (histWhy) st.why = histWhy;
  }
}

// History leans on the scales: the attacker gets the historical army plus a share of the defender's strength,
// so the real outcome is likely but never certain. The player's realm is not given that handicap.
function histBoost(e, def) { return Math.round((e.boost || 0) + (e.weak || def.id === G.player ? 0 : 0.6 * (def.levy + allyStrength(def)))); }

// ---------------------------------------------------------------- spawning historical people
function spawnRuler(spec, e) {
  const born = (spec.b - GAME.START_YEAR) * 12 + rint(0, 11);
  const dyn = spec.dyn ? getDyn(spec.dyn, spec.cul) : (e && (e.gov === 'theocracy') ? -1 : newDynasty(spec.cul));
  const c = newChar({ culture: spec.cul, faith: spec.faith, female: !!spec.f, name: spec.n || undefined, born: Math.min(born, now() - 1), dyn });
  if (!c.adultDone && age(c) >= 16) comeOfAge(c, true);
  if (spec.tr) c.traits = spec.tr.filter(t => TRAITS[t]);
  if (spec.st) Object.assign(c.base, spec.st);
  c.historical = !!spec.n;
  c.gold = 150; c.prestige = 300; c.piety = 150;
  return c;
}
function setupRealm(c, e, provs, liegeId) {
  makeRuler(c, provs, e.tier ?? 1, liegeId);
  Object.assign(c, { title: e.short, realmName: e.name, rank: e.rank || null, gov: e.gov || 'monarchy', hkeys: [e.key], titleClaims: [] });
  if (liegeId < 0) c.color = e.col || freshColor();
  if (e.army) c.bonusLevy = e.army;
  if (e.fate) { c.fate = { y: e.fate, m: rint(0, 11), cause: 'old age' }; (G.fated = G.fated || []).push(c.id); }
  for (const [kn, kb, kf] of e.kids || []) newChar({ culture: c.culture, faith: c.faith, female: !!kf, name: kn, born: Math.min(now() - 1, (kb - GAME.START_YEAR) * 12 + rint(0, 11)), dyn: c.dyn, father: c.female ? null : c.id, mother: c.female ? c.id : null, host: c.id });
  if (e.gov !== 'theocracy' && !(e.kids || []).length) makeFamily(c);
  if (e.rep) makeRepublic({ id: e.key, name: e.name, cul: c.culture, faith: c.faith, rep: e.rep }, c);
  for (const [from, to] of Object.entries(e.rename || {})) { const p = placeProv(from); if (p >= 0) P()[p].name = to; }
  G.dirty = true;
}
function eligibleProvs(e) {
  const pt = G.started ? playerTop() : null;
  const from = e.onlyFrom ? hr(e.onlyFrom) : null;
  if (e.onlyFrom && !from) return [];
  return [...new Set(e.places.map(placeProv).filter(p => p >= 0))].filter(p => {
    const t = holderTop(p); if (!t) return true;
    if (isPlayerRealm(C(P()[p].holder))) return false;
    if (from && topOf(from).id !== t.id) return false;
    if (e.onlyFaith && FAITHS[C(P()[p].holder).faith].family !== e.onlyFaith) return false;
    return true;
  });
}
function offer(title, icon, text, yes, no, run) {
  G.pendingEvents.push({ title, icon, text, options: [{ label: yes, fx: '', run }, { label: no, fx: '', run: () => '' }] });
}

// ---------------------------------------------------------------- entry handlers
const HIST_RUN = {
  war(e) {
    const a = [].concat(e.att).map(hr).find(Boolean); if (!a) { histWhy = 'no attacker'; return 'lapse'; }
    if (isPlayerRealm(a)) {
      histWhy = 'player realm'; if (!G.hist.hinted?.[e.id]) { (G.hist.hinted = G.hist.hinted || {})[e.id] = 1; histLog(`History stirs: around now, the ${realmTitle(a)} would have launched the ${e.name}. The choice is yours.`, [a.id]); } return 'lapse'; }
    const top = topOf(a);
    if (e.cb === 'throne') {
      const d = hr(e.def); if (!d) return 'lapse';
      const dt = topOf(d); if (dt.id === top.id) return 'done';
      if (G.wars.some(w => w.hist === e.id)) return 'active';
      if (atWar(a.id)) return 'wait';
      if (!(a.titleClaims || []).includes(dt.title)) a.titleClaims = [...(a.titleClaims || []), dt.title];
      const cb = availableCBs(a, dt).find(x => x.type === 'throne') || { type: 'throne', targets: [dt.capital], cost: {} };
      const w = declareWar(a, dt, { ...cb, name: e.name }); if (!w) return 'wait';
      w.hist = e.id; w.onWin = e.onWin; w.onLose = e.onLose; a.mercs = (a.mercs || 0) + histBoost(e, dt);
      if (e.msg) histLog(e.msg, [a.id, dt.id]);
      return 'active';
    }
    const tg = [...new Set(e.targets.map(placeProv).filter(p => p >= 0))];
    const remaining = tg.filter(p => { const t = holderTop(p); return !t || t.id !== top.id; });
    if (!remaining.length) return 'done';
    if (G.wars.some(w => w.hist === e.id)) return 'active';
    if (atWar(a.id)) { histWhy = 'attacker busy'; return 'wait'; }
    const held = remaining.filter(p => P()[p].holder >= 0);
    if (!held.length) { for (const p of remaining) setHolder(p, a.id); return 'done'; }
    let defTop = e.def && hr(e.def) ? topOf(hr(e.def)) : null;
    if (!defTop || !held.some(p => holderTop(p).id === defTop.id)) defTop = holderTop(held[0]);
    if (defTop.id === top.id) return 'done';
    const targets = held.filter(p => holderTop(p).id === defTop.id);
    let cb = e.cb === 'throne' ? availableCBs(a, defTop).find(x => x.type === 'throne') : null;
    if (!cb) cb = { type: 'conquest', name: e.name, targets, cost: {} };
    cb = { ...cb, name: e.name };
    const w = declareWar(a, defTop, cb);
    if (!w) { histWhy = 'declare failed'; return 'wait'; }
    w.hist = e.id; w.onWin = e.onWin; w.onLose = e.onLose;
    a.mercs = (a.mercs || 0) + histBoost(e, defTop);
    if (e.msg) histLog(e.msg, [a.id, defTop.id]);
    return 'active';
  },
  found(e) {
    if (hr(e.key)) return 'done';
    const provs = eligibleProvs(e); if (!provs.length) return 'lapse';
    let liege = -1; if (e.liege) { const l = hr(e.liege); if (l && !isPlayerRealm(l)) liege = topOf(l).id; }
    const c = spawnRuler(e.ruler, e);
    setupRealm(c, e, provs, liege);
    histLog(e.msg || `${fullName(c)} establishes the ${e.name}.`, [c.id], provs.some(p => G.started && realmAdjacent(playerTop().id, holderTop(p)?.id ?? -1)));
    return 'done';
  },
  replace(e) {
    let b = e.target.key ? hr(e.target.key) : holderTop(placeProv(e.target.place));
    if (!b) return 'lapse'; b = topOf(b);
    if (isPlayerRealm(b)) return 'lapse';
    if (e.onlyFaith && FAITHS[b.faith].family !== e.onlyFaith) return 'lapse';
    const a = spawnRuler(e.ruler, e);
    const oldName = realmTitle(b);
    usurp(a, b);
    Object.assign(a, { title: e.short, realmName: e.name, rank: e.rank, tier: e.tier, color: e.col || a.color, hkeys: [e.key] });
    if (e.army) a.bonusLevy = e.army;
    if (e.fate) { a.fate = { y: e.fate, m: rint(0, 11), cause: 'old age' }; (G.fated = G.fated || []).push(a.id); }
    makeFamily(a);
    histLog(e.msg || `${fullName(a)} overthrows the ${oldName} and founds the ${e.name}.`, [a.id]);
    return 'done';
  },
  title(e) {
    const r = hr(e.key); if (!r) return 'lapse';
    const t = r;
    if (e.needs && !e.needs.every(n => { const p = placeProv(n); return p >= 0 && holderTop(p)?.id === topOf(t).id; })) return 'lapse';
    const apply = () => { if (e.tier != null) t.tier = Math.max(t.tier, e.tier); if (e.rank) t.rank = e.rank; t.realmName = e.name; if (e.short) t.title = e.short; t.prestige += 200; G.dirty = true; return `You are now ${titleOf(t)} of ${t.title}.`; };
    if (t.id === G.player) { offer(e.name, '♛', `${e.msg || ''} The time has come, your advisors say, to take the style of the ${e.name}.`, `Proclaim the ${e.name}`, 'Not yet', apply); return 'asked'; }
    if (isPlayerRealm(t)) return 'lapse';
    apply(); histLog(e.msg || `${fullName(t)} proclaims the ${e.name}.`, [t.id]);
    return 'done';
  },
  indep(e) {
    const r = hr(e.key); if (!r || r.liege < 0) return 'lapse';
    const lg = topOf(r);
    if (r.id === G.player) { offer('Independence', '⚑', `${e.msg || ''} Your liege's grip is weak. Will you rule in your own name?`, 'Declare independence', 'Remain loyal', () => { const cb = availableCBs(r, lg).find(x => x.type === 'independence'); if (cb) declareWar(r, lg, cb); return 'You defy your liege!'; }); return 'asked'; }
    if (lg.id === G.player) { const cb = availableCBs(r, lg).find(x => x.type === 'independence'); if (cb && !atWar(r.id)) { declareWar(r, lg, cb); r.mercs = (r.mercs || 0) + 3000; } return 'done'; }
    r.liege = -1; r.color = r.color || freshColor(); G.dirty = true;
    histLog(e.msg || `${fullName(r)} breaks free of ${fullName(lg)}.`, [r.id]);
    return 'done';
  },
  vassalize(e) {
    const r = hr(e.key), l = hr(e.liege); if (!r || !l) return 'lapse';
    const rt = topOf(r), lt = topOf(l); if (rt.id === lt.id) return 'done';
    const doIt = () => { rt.liege = lt.id; G.dirty = true; return `${realmTitle(rt)} is now a vassal of ${realmTitle(lt)}.`; };
    if (rt.id === G.player) { offer('An Oath of Fealty', '⚜', `${e.msg || ''} Will you swear fealty to ${fullName(lt)}?`, 'Swear fealty', 'Refuse', doIt); return 'asked'; }
    if (lt.id === G.player) { offer('An Offer of Fealty', '⚜', `${fullName(rt)} offers to become your vassal. ${e.msg || ''}`, 'Accept their homage', 'Decline', doIt); return 'asked'; }
    if (isPlayerRealm(rt) || atWar(rt.id)) return 'lapse';
    doIt(); histLog(e.msg || `${realmTitle(rt)} submits to ${fullName(lt)}.`, [rt.id, lt.id]);
    return 'done';
  },
  annex(e) {
    const r = hr(e.key), into = hr(e.into); if (!r || !into || r.liege < 0 || topOf(r).id !== topOf(into).id || r.id === G.player) return 'lapse';
    const lt = topOf(into);
    const doIt = () => { for (const v of G.chars) if (alive(v) && v.liege === r.id) v.liege = lt.id; for (const p of r.holdings.slice()) setHolder(p, lt.id); G.dirty = true; return `${r.title} joins your demesne.`; };
    if (lt.id === G.player) { offer('Annexation', '⚖', `${e.msg || ''} The line of ${fullName(r)} can be absorbed into your own domain.`, 'Annex their lands', 'Leave them be', doIt); return 'asked'; }
    doIt(); histLog(e.msg || `${realmTitle(r)} is annexed by ${fullName(lt)}.`, [lt.id]);
    return 'done';
  },
  convert(e) {
    const r = hr(e.key); if (!r) return 'lapse'; const t = topOf(r);
    const doIt = () => { const R = G.realms.get(t.id); for (const x of G.chars) if (alive(x) && (x.id === t.id || x.host === t.id || x.liege === t.id)) x.faith = e.faith; if (R) for (const p of R.provs) P()[p].faith = e.faith; G.dirty = true; return `Your realm now follows the ${FAITHS[e.faith].name} faith.`; };
    if (t.id === G.player) { offer('A Change of Faith', '✝', `${e.msg || ''} Will you embrace the ${FAITHS[e.faith].name} faith?`, 'Convert', 'Keep the old ways', doIt); return 'asked'; }
    if (isPlayerRealm(t)) return 'lapse';
    doIt(); histLog(e.msg || `${realmTitle(t)} converts.`, [t.id]); return 'done';
  },
  plague(e) { G.plague = { until: e.until }; histLog('The Black Death arrives on Genoese galleys at Messina. It will spread across the whole world.', [], true); return 'done'; },
  favor(e) { (G.favors = G.favors || []).push({ rep: e.rep, holder: e.holder, bonus: e.bonus, until: e.until }); return 'done'; },
  crusade(e) {
    if (G.wars.some(w => w.hist === e.id)) return 'active';
    const held = [...new Set(e.targets.map(placeProv).filter(p => p >= 0))].filter(p => { const t = holderTop(p); return t && FAITHS[t.faith].family !== 'christian'; });
    if (!held.length) return 'done';
    const pope = hr('PAP'); if (!pope || pope.faith !== 'dawn') return 'lapse';
    if (pope.id === G.player) {
      offer(`The ${e.name}?`, '✠', `The Christians of the East cry out for aid, and ${P()[held[0]].name} lies in the hands of ${realmTitle(holderTop(held[0]))}. Will you preach a crusade?`, 'Deus vult! Call the crusade', 'Not now', () => { launchCrusade(e, held); return 'The crusade is proclaimed!'; });
      return 'asked';
    }
    return launchCrusade(e, held) ? 'active' : 'wait';
  },
};

function launchCrusade(e, held) {
  const defTop = holderTop(held[0]);
  const targets = held.filter(p => holderTop(p).id === defTop.id);
  const joiners = [...G.realms.keys()].map(C).filter(c => c.faith === 'dawn' && independent(c) && !atWar(c.id) && c.id !== G.player && c.gov !== 'theocracy' && c.id !== defTop.id)
    .filter(c => chance(0.25 + (has(c, 'zealous') ? 0.4 : 0) + c.tier * 0.08 + (has(c, 'ambitious') ? 0.1 : 0))).sort((a, b) => b.levy - a.levy).slice(0, 8);
  if (!joiners.length) return false;
  const leader = joiners[0];
  const w = declareWar(leader, defTop, { type: 'crusade', name: e.name, targets, cost: {} });
  if (!w) return false;
  for (const j of joiners.slice(1)) if (!w.attAllies.includes(j.id)) w.attAllies.push(j.id);
  for (const j of joiners) j.piety += 100;
  w.hist = e.id; w.crusade = e.founds || 'restore';
  leader.mercs = (leader.mercs || 0) + (e.boost || 15000);
  const pope = hr('PAP');
  histLog(`${pope ? styledName(pope) : 'The Pope'} proclaims the ${e.name} against ${realmTitle(defTop)}! ${fullName(leader)} takes the cross, with ${joiners.length - 1} other princes.`, [leader.id, defTop.id], true);
  const pc = G.started ? playerChar() : null;
  if (pc && pc.faith === 'dawn' && independent(pc) && pc.id !== defTop.id && !sideOf(w, pc.id)) {
    offer('Take the Cross?', '✠', `The ${e.name} marches for ${targets.map(p => P()[p].name).join(', ')}. Will you join the host? Crusaders win piety and glory.`, 'Take the cross (+150 piety)', 'Stay at home', () => { if (G.wars.includes(w) && !sideOf(w, pc.id)) { w.attAllies.push(pc.id); pc.piety += 150; } return 'You have taken the cross!'; });
  }
  return true;
}

// ---------------------------------------------------------------- war outcome hooks
const CRUSADER_STATES = [
  { key: 'JER', places: ['Jerusalem', 'Acre', 'Ascalon', 'Tyre', 'Oultrejordain'], tier: 2, rank: KING, name: 'Kingdom of Jerusalem', short: 'Jerusalem', col: '#e6e0c8', first: { n: 'Godfrey', b: 1060, dyn: 'Boulogne' } },
  { key: 'ANT', places: ['Antioch'], tier: 1, rank: PRINCE, name: 'Principality of Antioch', short: 'Antioch', col: '#a0b0c8', first: { n: 'Bohemond', b: 1054, dyn: 'Hauteville' }, liege: 'JER' },
  { key: 'EDE', places: ['Edessa'], tier: 1, rank: COUNT, name: 'County of Edessa', short: 'Edessa', col: '#c8a0a0', first: { n: 'Baldwin', b: 1065, dyn: 'Boulogne' }, liege: 'JER' },
  { key: 'TRI', places: ['Tripoli'], tier: 1, rank: COUNT, name: 'County of Tripoli', short: 'Tripoli', col: '#a0c8a0', first: { n: 'Raymond of Saint-Gilles', b: 1041, dyn: 'Rouergue' }, liege: 'JER' },
];
function foundCrusaderStates(w, leader) {
  if (leader.id === G.player) return;
  for (const S of CRUSADER_STATES) {
    const got = S.places.map(placeProv).filter(p => p >= 0 && P()[p].holder === leader.id);
    if (!got.length) continue;
    const existing = hr(S.key);
    if (existing && !isPlayerRealm(existing)) { for (const p of got) setHolder(p, existing.id); continue; }
    let c = null;
    if (w.crusade === 'first') {
      c = G.chars.find(x => alive(x) && !isRuler(x) && x.name === S.first.n && x.dyn >= 0 && G.dyns[x.dyn].base === S.first.dyn);
      if (!c) c = spawnRuler({ ...S.first, cul: 'frankish', faith: 'dawn', tr: ['zealous', 'brave'] });
    } else c = spawnRuler({ n: null, b: yearOf(now()) - rint(25, 40), dyn: null, cul: 'frankish', faith: 'dawn', tr: ['zealous', 'brave'] });
    const lg = S.liege && hr(S.liege) ? hr(S.liege).id : -1;
    setupRealm(c, { ...S, gov: 'monarchy' }, got, lg);
    histLog(`${fullName(c)} becomes ${titleOf(c)} of ${S.short}.`, [c.id], true);
  }
}
const HIST_HOOKS = {
  killAttacker(w, cause) { const a = C(w.att); if (a && alive(a) && a.id !== G.player) die(a, cause); },
  killDefender(w, cause) { const d = C(w.def); if (d && alive(d) && d.id !== G.player) die(d, cause); },
  killCaliph() { const c = hr('ABB'); if (c && c.id !== G.player) die(c, 'trampled to death by Mongol horses'); },
  latin(w) {
    const A = C(w.att); if (!A || A.id === G.player) return;
    const take = names => names.map(placeProv).filter(p => p >= 0 && P()[p].holder === A.id);
    const le = take(['Constantinople', 'Adrianople', 'Nicomedia']);
    let latin = null;
    if (le.length) { latin = spawnRuler({ n: 'Baldwin', b: 1172, dyn: 'Flanders', cul: 'frankish', faith: 'dawn', tr: ['brave', 'zealous'] }); setupRealm(latin, { key: 'LAT', tier: 3, rank: EMPEROR, name: 'Latin Empire', short: 'Latin Empire', col: '#9aa0c8', gov: 'monarchy' }, le, -1); }
    const th = take(['Thessalonica']);
    if (th.length) { const c = spawnRuler({ n: 'Boniface', b: 1150, dyn: 'Aleramici', cul: 'italian', faith: 'dawn' }); setupRealm(c, { key: 'THS', tier: 2, rank: KING, name: 'Kingdom of Thessalonica', short: 'Thessalonica', col: '#b0a0c0' }, th, latin ? latin.id : -1); }
    const at = take(['Athens', 'Corinth']);
    if (at.length) { const c = spawnRuler({ n: 'Othon', b: 1170, dyn: 'La Roche', cul: 'frankish', faith: 'dawn' }); setupRealm(c, { key: 'ATH', tier: 1, rank: DUKE, name: 'Duchy of Athens', short: 'Athens', col: '#c0b0a0' }, at, latin ? latin.id : -1); }
    const byz = hr('BYZ'); if (byz && !isPlayerRealm(byz)) { byz.realmName = 'Empire of Nicaea'; byz.title = 'Nicaea'; }
    histLog('Constantinople is sacked. The crusaders crown a Latin emperor; the Greeks fight on from Nicaea.', [A.id], true);
  },
  restoreByz() { const b = hr('BYZ'), p = placeProv('Constantinople'); if (b && p >= 0 && holderTop(p)?.id === topOf(b).id) { b.realmName = 'Byzantine Empire'; b.title = 'Byzantium'; b.capital = p; histLog('Michael Palaiologos enters Constantinople. The Roman Empire is restored.', [b.id], true); } },
};
function runWarHooks(w, result) {
  const hook = result === 'att' ? w.onWin : result === 'def' ? w.onLose : null;
  if (w.crusade && result === 'att') foundCrusaderStates(w, C(w.att));
  if (!hook) return;
  const [name, arg] = hook.split(':');
  if (HIST_HOOKS[name]) HIST_HOOKS[name](w, arg);
}

// ---------------------------------------------------------------- setup helpers (called from initHistory)
function applyFates(byId) {
  G.fated = [];
  for (const [key, who, y, cause] of HIST_FATES) {
    const r = byId[key]; if (!r) continue;
    let c = null;
    if (who === 'r') c = r;
    else c = G.chars.find(x => alive(x) && (x.name === who || (x.dyn >= 0 && G.dyns[x.dyn].base === who && !x.female && x.host === r.id)) && (x.father === r.id || x.host === r.id || x.father === r.father));
    if (!c) continue;
    c.fate = { y, m: rint(0, 11), cause }; G.fated.push(c.id);
  }
  for (const c of G.chars) { const key = c.dyn >= 0 ? G.dyns[c.dyn].base : null; const hy = HIST_ELECT[c.name] || (key && HIST_ELECT[key]); if (hy && c.host >= 0) c.histElect = hy; }
}
