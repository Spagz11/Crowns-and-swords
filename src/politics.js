// ============================================================================
//  Historical setup (1066) and republican / papal elections
// ============================================================================
'use strict';

const bornMonth = y => Math.min(-1, (y - GAME.START_YEAR) * 12 + rint(0, 11));
const dynByName = new Map();
function getDyn(name, culture) {
  if (!name) return -1;
  if (!dynByName.has(name)) dynByName.set(name, newDynasty(culture, name));
  return dynByName.get(name);
}
function roman(n) { const m = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let s = ''; for (const [v, r] of m) while (n >= v) { s += r; n -= v; } return s; }

// ---------------------------------------------------------------- place names
function applyPlaceNames() {
  const prov = P(); const named = new Set();
  for (const line of REAL_PLACES.split('|')) {
    const parts = line.trim().split(' '); if (parts.length < 3) continue;
    const lon = +parts.pop(), lat = +parts.pop(), name = parts.join(' ');
    let pid = provAtLatLon(lat, lon);
    if (pid < 0) { let bd = 1.6; for (const p of prov) { const d = dist(p, { lat, lon }); if (d < bd) { bd = d; pid = p.id; } } }
    if (pid >= 0 && !named.has(pid)) { prov[pid].name = name; named.add(pid); }
  }
}

// ---------------------------------------------------------------- scenario
function initHistory(seed) {
  srand(seed);
  applyPlaceNames();
  const prov = P();
  const assign = new Int32Array(prov.length).fill(-1);
  const H = HIST_REALMS;
  const claim = (lat, lon, ri, radius) => {
    let pid = provAtLatLon(lat, lon);
    if (pid >= 0 && assign[pid] < 0) { assign[pid] = ri; return pid; }
    if (radius) { let best = -1, bd = radius; for (const p of prov) if (assign[p.id] < 0) { const d = dist(p, { lat, lon }); if (d < bd) { bd = d; best = p.id; } } if (best >= 0) { assign[best] = ri; return best; } }
    return -1;
  };
  H.forEach((R, ri) => { R._cap = claim(R.cap[0], R.cap[1], ri, 2.6); });
  H.forEach((R, ri) => { for (const q of R.pts) claim(q[0], q[1], ri, 0); });
  const seeds = []; H.forEach((R, ri) => { if (R._cap >= 0) for (const q of [R.cap, ...R.pts]) seeds.push({ lat: q[0], lon: q[1], ri }); });
  for (const p of prov) {
    if (assign[p.id] >= 0) continue;
    let best = -1, bd = 3.0; for (const s of seeds) { const d = dist(p, s); if (d < bd) { bd = d; best = s.ri; } }
    if (best >= 0) assign[p.id] = best;
  }
  // rulers
  const byId = {};
  H.forEach((R, ri) => {
    if (R._cap < 0) return;
    const provs = [R._cap, ...prov.filter(p => assign[p.id] === ri && p.id !== R._cap).map(p => p.id)];
    const [nm, by, dn, fem] = R.r;
    const dyn = dn ? getDyn(dn, R.cul) : (R.gov === 'theocracy' ? -1 : newDynasty(R.cul));
    const ruler = newChar({ culture: R.cul, faith: R.faith, female: !!fem, born: bornMonth(by || 1030), dyn, name: nm || undefined });
    if (R.tr) ruler.traits = R.tr.filter(t => TRAITS[t]);
    if (R.st) Object.assign(ruler.base, R.st);
    ruler.historical = !!nm;
    const liege = R.liege && byId[R.liege] ? byId[R.liege].id : -1;
    makeRuler(ruler, provs, R.tier, liege);
    Object.assign(ruler, { title: R.short, realmName: R.name, rank: R.rank, gov: R.gov || 'monarchy', titleClaims: (R.claims || []).slice() });
    if (R.col && liege < 0) ruler.color = R.col;
    ruler.gold = rint(60, 140) + provs.length * 14; ruler.prestige = rint(80, 200) + R.tier * 220; ruler.piety = rint(40, 220);
    if (R.family && byId[R.family]) {
      const sib = byId[R.family];
      if (sib.father == null) { const fa = newChar({ culture: sib.culture, faith: sib.faith, female: false, born: sib.born - rint(22, 35) * 12, dyn: sib.dyn }); fa.died = -rint(1, 120); fa.deathCause = 'old age'; sib.father = fa.id; fa.children.push(sib.id); }
      ruler.father = sib.father; C(sib.father).children.push(ruler.id);
    }
    byId[R.id] = ruler;
    if (R.gov === 'theocracy') ruler.celibate = true;
    const explicit = 'sp' in R || 'kids' in R;
    if (R.sp) {
      const sp = newChar({ culture: R.cul, faith: R.faith, female: !fem, born: bornMonth(R.sp[1]), dyn: R.sp[2] ? getDyn(R.sp[2], R.cul) : -1, name: R.sp[0], host: ruler.id });
      marry(ruler, sp, true);
    }
    for (const [kn, kb, kf] of R.kids || []) {
      const sp = ruler.spouse != null ? C(ruler.spouse) : null;
      newChar({ culture: R.cul, faith: R.faith, female: !!kf, name: kn, born: bornMonth(kb), dyn: ruler.dyn, father: fem ? (sp ? sp.id : null) : ruler.id, mother: fem ? ruler.id : (sp ? sp.id : null), host: ruler.id });
    }
    if (R.sibs) {
      if (ruler.father == null) { const fa = newChar({ culture: R.cul, faith: R.faith, female: false, born: ruler.born - rint(22, 35) * 12, dyn: ruler.dyn }); fa.died = -rint(1, 120); fa.deathCause = 'old age'; ruler.father = fa.id; fa.children.push(ruler.id); }
      for (const [sn, sb, sf] of R.sibs) newChar({ culture: R.cul, faith: R.faith, female: !!sf, name: sn, born: bornMonth(sb), dyn: ruler.dyn, father: ruler.father, host: ruler.id });
    }
    if (!explicit && R.gov !== 'theocracy' && !R.sibs) makeFamily(ruler);
    if (R.gov !== 'theocracy' && R.gov !== 'republic' && !heirsOf(ruler).length) {
      if (ruler.father == null) { const fa = newChar({ culture: R.cul, faith: R.faith, female: false, age: age(ruler) + 28, dyn: ruler.dyn }); fa.died = -rint(1, 40); fa.deathCause = 'old age'; ruler.father = fa.id; fa.children.push(ruler.id); }
      newChar({ culture: R.cul, faith: R.faith, female: false, age: clamp(age(ruler) - rint(2, 10), 8, 60), dyn: ruler.dyn, father: ruler.father, host: ruler.id });
    }
    if (R.rep) makeRepublic(R, ruler);
  });
  refreshRealms();
  for (const [id, mx] of G.levyMax) C(id).levy = mx;
  G.byKey = Object.fromEntries(Object.entries(byId).map(([k, v]) => [k, v.id]));
}

// ---------------------------------------------------------------- republics
function makeRepublic(R, holder) {
  const rep = { id: G.reps.length, key: R.id, name: R.name, kind: R.rep.kind, term: R.rep.term || 0, fams: [], pool: [], support: {}, rigged: null, rigger: null,
    next: R.rep.term ? rint(4, R.rep.term) : null, last: null, holder: holder.id, tamper: new Set(), cul: R.cul, faith: R.faith };
  G.reps.push(rep); holder.rep = rep.id;
  if (rep.kind === 'patrician') {
    rep.fams.push(holder.dyn);
    for (const [dn, head, born] of R.rep.fams) {
      const d = getDyn(dn, R.cul); rep.fams.push(d);
      const h = newChar({ culture: R.cul, faith: R.faith, female: false, name: head, born: bornMonth(born), dyn: d, host: holder.id });
      if (age(h) > 22 && chance(0.85)) {
        const w = newChar({ culture: R.cul, faith: R.faith, female: true, age: clamp(age(h) - rint(2, 10), 18, 60), dyn: -1, host: holder.id }); marry(h, w, true);
        for (let i = 0, n = rint(0, 3); i < n; i++) { const ka = rint(0, Math.max(0, age(w) - 18)); newChar({ culture: R.cul, faith: R.faith, age: ka, dyn: d, father: h.id, mother: w.id, host: holder.id }); }
      }
    }
  } else {
    holder.celibate = true;
    for (const [n, born, tr, st] of R.rep.cands) {
      const c = newChar({ culture: R.cul, faith: R.faith, female: false, name: n, born: bornMonth(born), dyn: -1, host: holder.id });
      c.celibate = true; if (tr) c.traits = tr; if (st) Object.assign(c.base, st); c.historical = true; rep.pool.push(c.id);
    }
  }
  return rep;
}
const repOf = c => c && c.rep != null ? G.reps[c.rep] : null;
function repCandidates(rep) {
  if (rep.kind === 'conclave') return rep.pool.map(C).filter(c => alive(c) && c.id !== rep.holder && !isRuler(c) && age(c) >= 30);
  const out = [];
  for (const d of rep.fams) {
    const mem = G.chars.filter(x => alive(x) && x.dyn === d && !x.female && age(x) >= 25 && !x.celibate && (!isRuler(x) || x.id === rep.holder));
    if (!mem.length) continue;
    out.push(mem.find(x => x.id === rep.holder) || mem.sort((a, b) => a.born - b.born)[0]);
  }
  return out;
}
function ensureCandidates(rep) {
  if (rep.kind === 'conclave') {
    rep.pool = rep.pool.filter(id => alive(C(id)));
    const places = P().filter(p => p.faith === rep.faith).map(p => p.name);
    while (repCandidates(rep).length < 5) {
      const cul = pick(['italian', 'italian', 'frankish', 'german', 'iberian', 'anglo']);
      const c = newChar({ culture: cul, faith: rep.faith, female: false, age: rint(42, 66), dyn: -1, host: rep.holder, name: `${pick(NAMES[cul].m)} of ${pick(places)}` });
      c.celibate = true; c.base.lrn += 4; if (chance(0.5) && !c.traits.includes('cynical')) c.traits.push('zealous'); rep.pool.push(c.id);
    }
    return;
  }
  for (const d of rep.fams) {
    if (G.chars.some(x => alive(x) && x.dyn === d && !x.female && age(x) >= 25 && !x.celibate && (!isRuler(x) || x.id === rep.holder))) continue;
    newChar({ culture: rep.cul, faith: rep.faith, female: false, age: rint(28, 48), dyn: d, host: rep.holder });
  }
}
function voteScore(rep, x) {
  const h = C(rep.holder);
  let s = 10 + stat(x, 'dip') * 1.5 + stat(x, 'stw') + stat(x, 'int') * 0.5 + clamp(x.prestige / 60, 0, 20) + clamp((age(x) - 30) / 3, 0, 10);
  if (rep.kind === 'conclave') s += stat(x, 'lrn') * 1.5 + clamp(x.piety / 40, 0, 15) + (has(x, 'zealous') ? 5 : 0);
  else if (x.dyn === h.dyn) s += 8;
  if (x.id === rep.holder) s += 10;
  s += rep.support[x.id] || 0;
  return Math.max(1, s);
}
function voteShares(rep) {
  const cs = repCandidates(rep);
  const sc = cs.map(c => voteScore(rep, c) ** 1.6); const tot = sc.reduce((a, b) => a + b, 0) || 1;
  return cs.map((c, i) => ({ c, share: sc[i] / tot })).sort((a, b) => b.share - a.share);
}
function papalName() {
  G.papal = G.papal || { ...PAPAL_NAMES };
  const n = weighted(Object.keys(G.papal), k => ({ Gregory: 3, Urban: 2, Paschal: 2, Innocent: 2, Alexander: 2, Clement: 2, Celestine: 2, Lucius: 2 }[k] || 1));
  G.papal[n]++; return `${n} ${roman(G.papal[n])}`;
}

function holdElection(rep, reason) {
  ensureCandidates(rep);
  const old = C(rep.holder);
  let res = voteShares(rep);
  if (!res.length) return null;
  let winner = null, note = '';
  const playerTampered = rep.tamper.has(G.player);
  if (rep.rigged != null) {
    const rc = res.find(r => r.c.id === rep.rigged), rigger = C(rep.rigger);
    if (rc && rigger && chance(clamp(0.55 + stat(rigger, 'int') * 0.025, 0.3, 0.92))) { winner = rc.c; note = 'rigged'; }
    else if (rc && rigger) {
      note = 'exposed'; rigger.prestige -= 150;
      for (const r of res) if (r.c.id !== rc.c.id) addOpm(r.c, rigger, -30, 'Rigged the election', 240);
      rep.support[rc.c.id] = (rep.support[rc.c.id] || 0) - 30; res = voteShares(rep);
      if (rigger.id === G.player) addLog(`Your attempt to rig the ${rep.kind === 'conclave' ? 'conclave' : 'election'} in ${C(rep.holder).title} was exposed!`, [], 'bad', true);
    }
  }
  if (!winner) winner = weighted(res, r => r.share * r.share).c;
  rep.last = { t: now(), reason, results: res.map(r => ({ id: r.c.id, share: r.share })), winner: winner.id, note };
  rep.support = {}; rep.rigged = null; rep.rigger = null; rep.tamper = new Set();
  rep.next = rep.term ? now() + rep.term : null;
  const wasPlayer = old.id === G.player;
  const title = old.title, rank = old.rank;
  if (winner.id !== old.id) transferOffice(old, winner, rep);
  if (rep.kind === 'conclave') { winner.birthName = winner.birthName || winner.name; winner.name = papalName(); }
  winner.prestige += 60;
  const office = rank ? rank[0] : 'leader';
  const verb = rep.kind === 'conclave' ? `The cardinals have elected ${winner.birthName} as Pope ${winner.name}` : winner.id === old.id ? `${fullName(winner)} has been re-elected ${office} of ${title}` : `${fullName(winner)} has been elected ${office} of ${title}`;
  const nearby = G.started && (involvesPlayer([winner.id, old.id]) || realmAdjacent(playerTop().id, topOf(winner).id) || rep.kind === 'conclave');
  if (nearby || wasPlayer || playerTampered) addLog(`${verb}.`, [winner.id], 'info');
  if (G.started && (wasPlayer || playerTampered || winner.id === G.player)) G.pendingEvents.push(electionEvent(rep, verb, wasPlayer));
  G.dirty = true;
  return winner;
}
function electionEvent(rep, verb, wasPlayer) {
  const rows = rep.last.results.map(r => { const c = C(r.id); return `<div class="elr ${r.id === rep.last.winner ? 'win' : ''}"><span>${c.name}${c.dyn >= 0 && rep.kind !== 'conclave' ? ' ' + G.dyns[c.dyn].base : ''}</span><span class="elbar"><i style="width:${Math.round(r.share * 100)}%"></i></span><b>${Math.round(r.share * 100)}%</b></div>`; }).join('');
  const note = rep.last.note === 'rigged' ? '<p class="ev-text">The ballots were… carefully counted. No one suspects a thing.</p>' : rep.last.note === 'exposed' ? '<p class="ev-text">Your agents were caught stuffing the urns. The scandal is the talk of the city.</p>' : '';
  const cont = wasPlayer && rep.last.winner !== rep.holder ? '' : '';
  return { title: rep.kind === 'conclave' ? 'Habemus Papam' : 'The Votes Are Counted', icon: rep.kind === 'conclave' ? '⛪' : '⚖',
    text: `${verb}.${note}<div class="elres">${rows}</div>${wasPlayer && rep.last.winner !== G.player ? '' : ''}`,
    options: [{ label: wasPlayer ? 'You now guide the state as its new leader' : 'So it is decided', fx: '', run: () => '' }] };
}
function transferOffice(old, nw, rep) {
  for (const v of G.chars) if (alive(v) && v.liege === old.id && v.holdings.length && v.id !== nw.id) v.liege = nw.id;
  if (old.id === G.player) { G.player = nw.id; G.playerDyn = nw.dyn; }
  const keep = { title: old.title, tier: old.tier, realmName: old.realmName, rank: old.rank, color: old.color, gov: old.gov, liege: old.liege, cap: old.capital, gold: Math.max(0, old.gold), levy: old.levy, claims: old.claims.slice(), tc: (old.titleClaims || []).slice() };
  nw.liege = keep.liege; nw.host = nw.id;
  for (const p of old.holdings.slice()) setHolder(p, nw.id);
  Object.assign(nw, { title: keep.title, tier: keep.tier, realmName: keep.realmName, rank: keep.rank, color: keep.color, gov: keep.gov, capital: keep.cap, levy: keep.levy, claims: keep.claims, titleClaims: keep.tc });
  nw.gold += keep.gold; if (alive(old)) old.gold = 0;
  nw.rep = rep.id; old.rep = null; old.realmName = null; old.rank = null; old.gov = null;
  for (const x of G.chars) if (alive(x) && x.host === old.id && x.id !== nw.id) x.host = nw.id;
  if (alive(old)) { old.host = nw.id; old.tier = -1; old.liege = -1; }
  replaceInWars(old.id, nw.id);
  rep.holder = nw.id;
  G.succHeir = nw.id;
  G.dirty = true;
}
function aiCampaigns() {
  for (const rep of G.reps) {
    ensureCandidates(rep);
    const cands = repCandidates(rep), h = C(rep.holder);
    for (const c of cands) if (c.id !== G.player && chance(0.5)) rep.support[c.id] = (rep.support[c.id] || 0) + rint(1, 4) * (has(c, 'ambitious') ? 2 : 1);
    if (rep.kind === 'patrician' && alive(h) && h.id !== G.player) { const fam = cands.find(c => c.dyn === h.dyn); if (fam) rep.support[fam.id] = (rep.support[fam.id] || 0) + 3; }
  }
}

// ---------------------------------------------------------------- player tampering
const TAMPER = {
  fund:  { label: 'Fund campaign', cost: 50,  tip: '+8 support. The candidate is grateful (+10 opinion).' },
  bribe: { label: 'Bribe electors', cost: 150, tip: '+22 support. 15% risk of exposure (−60 prestige, support partly lost).' },
  smear: { label: 'Smear', cost: 25, tip: 'Spread rumours: −15 support if it works. Success depends on your Intrigue.' },
  rig:   { label: 'Rig the vote', cost: 400, tip: 'Only in a state you lead. Your candidate wins outright, unless your agents are caught.' },
};
function tamperCost(rep, kind) { const own = rep.holder === G.player || topOf(C(rep.holder)).id === playerTop().id; return Math.round(TAMPER[kind].cost * (own ? 1 : 1.5)); }
function canTamper(rep, kind) {
  const pc = playerChar(); if (!pc || pc.gold < tamperCost(rep, kind)) return false;
  if (kind === 'rig') return rep.holder === G.player && rep.rigged == null;
  return true;
}
function doTamper(rep, cand, kind) {
  const pc = playerChar(); const cost = tamperCost(rep, kind);
  if (pc.gold < cost) return 'Not enough gold.';
  pc.gold -= cost; rep.tamper.add(pc.id);
  const add = v => rep.support[cand.id] = (rep.support[cand.id] || 0) + v;
  if (kind === 'fund') { add(8); addOpm(cand, pc, 10, 'Funded my campaign', 120); return `You fund ${cand.name}'s campaign (+8 support).`; }
  if (kind === 'bribe') {
    add(22);
    if (chance(0.15)) { add(-12); pc.prestige -= 60; for (const r of repCandidates(rep)) if (r.id !== cand.id) addOpm(r, pc, -15, 'Bribed the electors', 120); return 'Your bribes were discovered! −60 prestige.'; }
    return `Purses change hands quietly (+22 support for ${cand.name}).`;
  }
  if (kind === 'smear') {
    if (chance(clamp(0.45 + stat(pc, 'int') * 0.03, 0.15, 0.9))) { add(-15); return `Ugly rumours about ${cand.name} spread through the city (−15 support).`; }
    pc.prestige -= 40; addOpm(cand, pc, -30, 'Smeared my name', 240); return `Your smear campaign was traced back to you. −40 prestige.`;
  }
  if (kind === 'rig') { rep.rigged = cand.id; rep.rigger = pc.id; return `Your agents will see to it that ${cand.name} wins the next vote.`; }
}
