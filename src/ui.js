// ============================================================================
//  UI: HUD, character sheets, actions, wars, events, portraits & heraldry
// ============================================================================
'use strict';

const UI = { panel: null, speed: 0, acc: 0, last: 0, modal: false, chooseMode: true };
const $ = s => document.querySelector(s);
const fmt = n => Math.round(n).toLocaleString('en');
const sign = n => (n > 0 ? '+' : '') + Math.round(n);

// ---------------------------------------------------------------- portraits & heraldry
const SKIN = { light: ['#f1d2b6', '#e8c3a2', '#f3d8c0'], olive: ['#d9b08a', '#cfa47c', '#e0b893'], brown: ['#9a6a45', '#8a5a38', '#a87650'], dark: ['#6e4a30', '#5e3e28', '#7a5236'] };
const SKIN_OF = c => ({ nubian: 'dark', habesha: 'brown', sahel: 'dark', indic: 'brown', arabic: 'olive', berber: 'olive', persian: 'olive', turkic: 'olive', italian: 'olive', iberian: 'olive', greek: 'olive', caucasian: 'olive', sslavic: 'olive' }[c] || 'light');
function portrait(c, size = 96) {
  let s = c.seed; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const a = age(c), child = a < 16;
  const sk = SKIN[SKIN_OF(c.culture)]; const skin = sk[Math.floor(r() * sk.length)];
  const hairPal = SKIN_OF(c.culture) === 'light' ? ['#d8b060', '#8a5a2b', '#5a3a1c', '#a04a20', '#2a1c12', '#c89a50'] : ['#1e1410', '#2a1c12', '#3a2416', '#4a301c'];
  let hair = hairPal[Math.floor(r() * hairPal.length)];
  if (a > 64) hair = '#e8e4dc'; else if (a > 50) hair = '#a09a90';
  const T = c.tier;
  const topC = T >= 0 ? topOf(c) : (c.host >= 0 ? topOf(C(c.host)) : c);
  const cloth = (topC && topC.color) || (c.dyn >= 0 ? G.dyns[c.dyn].coa.field : '#6a5a4a');
  const beard = !c.female && !child && r() < 0.7, bl = r();
  const fs = child ? 0.82 : 1;
  const dead = !alive(c);
  const eyeY = 52, hy = child ? 6 : 0;
  let hairBack = '', hairFront = '';
  if (c.female) {
    hairBack = `<path d="M28 ${48 + hy} Q26 20 50 ${18 + hy} Q74 20 72 ${48 + hy} L76 ${92} Q50 ${100} 24 ${92} Z" fill="${hair}"/>`;
    hairFront = r() < 0.5 && !child ? `<path d="M30 ${44 + hy} Q32 ${18 + hy} 50 ${17 + hy} Q70 ${18 + hy} 70 ${44 + hy} Q64 ${30 + hy} 50 ${30 + hy} Q36 ${30 + hy} 30 ${44 + hy} Z" fill="${hair}"/>` :
      `<path d="M26 ${46 + hy} Q26 ${12 + hy} 50 ${13 + hy} Q74 ${12 + hy} 74 ${46 + hy} Q66 ${26 + hy} 50 ${27 + hy} Q34 ${26 + hy} 26 ${46 + hy} Z" fill="#efe6d2" opacity="0.92"/>`;
  } else {
    hairFront = a > 45 && r() < 0.5 ? `<path d="M31 ${46 + hy} Q30 ${28 + hy} 36 ${26 + hy} L36 ${40 + hy} Z M69 ${46 + hy} Q70 ${28 + hy} 64 ${26 + hy} L64 ${40 + hy} Z" fill="${hair}"/>` :
      `<path d="M30 ${46 + hy} Q28 ${18 + hy} 50 ${18 + hy} Q72 ${18 + hy} 70 ${46 + hy} Q66 ${30 + hy} 54 ${29 + hy} Q42 ${32 + hy} 34 ${32 + hy} Q31 ${38 + hy} 30 ${46 + hy} Z" fill="${hair}"/>`;
  }
  const beardSvg = beard ? `<path d="M33 ${56 + hy} Q34 ${bl < 0.4 ? 74 : 86} 50 ${bl < 0.4 ? 78 : 92} Q66 ${bl < 0.4 ? 74 : 86} 67 ${56 + hy} Q62 ${68} 50 ${68} Q38 ${68} 33 ${56 + hy} Z" fill="${hair}"/>` : '';
  const crown = T >= 2 && !child ? `<path d="M32 ${24 + hy} L32 ${10 + hy} L39 ${17 + hy} L44 ${6 + hy} L50 ${15 + hy} L56 ${6 + hy} L61 ${17 + hy} L68 ${10 + hy} L68 ${24 + hy} Z" fill="#e2b33c" stroke="#6a4a14" stroke-width="1.2"/><circle cx="50" cy="${20 + hy}" r="2.2" fill="#b0282a"/>` :
    T === 1 && !child ? `<path d="M31 ${27 + hy} Q50 ${20 + hy} 69 ${27 + hy} L69 ${31 + hy} Q50 ${24 + hy} 31 ${31 + hy} Z" fill="#d4a33c" stroke="#6a4a14" stroke-width="0.8"/>` : '';
  const wr = a > 45 ? `<path d="M38 ${46 + hy} q4 -2 8 0 M54 ${46 + hy} q4 -2 8 0" stroke="#6a4a3a" stroke-width="0.6" fill="none" opacity="0.6"/>` : '';
  const svg = `<svg viewBox="0 0 100 110" width="${size}" height="${size * 1.1}" style="${dead ? 'filter:grayscale(1) brightness(0.8)' : ''}">
    <defs><clipPath id="pc${c.id}"><ellipse cx="50" cy="55" rx="47" ry="53"/></clipPath></defs>
    <ellipse cx="50" cy="55" rx="47" ry="53" fill="#d9c49a"/>
    <g clip-path="url(#pc${c.id})"><g transform="translate(50 ${child ? 62 : 55}) scale(${fs}) translate(-50 -55)">
      ${hairBack}
      <path d="M8 110 Q12 78 50 76 Q88 78 92 110 Z" fill="${cloth}" stroke="#3a2a1a" stroke-width="1"/>
      <path d="M40 80 L50 92 L60 80" fill="none" stroke="#e8d6a0" stroke-width="2"/>
      <rect x="43" y="62" width="14" height="16" fill="${skin}"/>
      <ellipse cx="50" cy="${48 + hy}" rx="19" ry="${23 - hy * 0.3}" fill="${skin}" stroke="#7a5238" stroke-width="0.8"/>
      <ellipse cx="31" cy="${50 + hy}" rx="3" ry="5" fill="${skin}"/><ellipse cx="69" cy="${50 + hy}" rx="3" ry="5" fill="${skin}"/>
      ${beardSvg}
      <ellipse cx="42" cy="${eyeY - 2 + hy}" rx="2.4" ry="1.6" fill="#2a1a10"/><ellipse cx="58" cy="${eyeY - 2 + hy}" rx="2.4" ry="1.6" fill="#2a1a10"/>
      <path d="M37 ${eyeY - 7 + hy} q5 -3 9 0 M54 ${eyeY - 7 + hy} q5 -3 9 0" stroke="${a > 50 ? '#a09a90' : hair}" stroke-width="1.6" fill="none"/>
      <path d="M50 ${eyeY + hy} q-2 7 -1 9 q2 1 4 0" stroke="#7a5238" stroke-width="0.9" fill="none"/>
      <path d="M44 ${eyeY + 14 + hy} q6 ${has(c, 'cruel') || has(c, 'wrathful') ? -1 : 2} 12 0" stroke="#7a3a2a" stroke-width="1.3" fill="none"/>
      ${wr}${hairFront}${crown}
    </g></g>
    <ellipse cx="50" cy="55" rx="47" ry="53" fill="none" stroke="#b8893a" stroke-width="3"/>
    <ellipse cx="50" cy="55" rx="44" ry="50" fill="none" stroke="#6a4a1a" stroke-width="0.8"/>
  </svg>`;
  return svg;
}
function coa(dynId, size = 40) {
  if (dynId < 0) return `<svg viewBox="0 0 100 115" width="${size}" height="${size * 1.15}"><path d="M6 6 H94 V52 Q94 92 50 110 Q6 92 6 52 Z" fill="#8a7a62" stroke="#3a2a1a" stroke-width="3"/><text x="50" y="68" font-size="40" text-anchor="middle" fill="#d8c8a0">?</text></svg>`;
  const d = G.dyns[dynId].coa; const m = d.metal, f = d.field, f2 = d.field2;
  const ord = { none: '', pale: `<rect x="36" y="0" width="28" height="115" fill="${m}"/>`, fess: `<rect x="0" y="40" width="100" height="26" fill="${m}"/>`,
    bend: `<path d="M0 10 L20 0 L100 90 L100 115 Z" fill="${m}"/>`, chevron: `<path d="M0 85 L50 35 L100 85 L100 105 L50 55 L0 105 Z" fill="${m}"/>`,
    cross: `<rect x="40" y="0" width="20" height="115" fill="${m}"/><rect x="0" y="38" width="100" height="20" fill="${m}"/>`,
    saltire: `<path d="M0 0 L16 0 L100 100 L100 115 L84 115 L0 16 Z M100 0 L84 0 L0 100 L0 115 L16 115 L100 16 Z" fill="${m}"/>`,
    quarterly: `<rect x="50" y="0" width="50" height="50" fill="${f2 === f ? m : f2}"/><rect x="0" y="50" width="50" height="65" fill="${f2 === f ? m : f2}"/>`,
    chief: `<rect x="0" y="0" width="100" height="32" fill="${m}"/>`, bordure: `<path d="M6 6 H94 V52 Q94 92 50 110 Q6 92 6 52 Z" fill="none" stroke="${m}" stroke-width="14"/>` }[d.ordinary];
  const cc = d.ordinary === 'none' || d.ordinary === 'bordure' || d.ordinary === 'chief' ? m : (f2 === f ? '#e8e0c8' : f2);
  const cy = d.ordinary === 'chief' ? 68 : 54;
  const ch = { none: '', star: `<path transform="translate(50 ${cy}) scale(1.3)" d="M0 -14 L4 -4 L14 -4 L6 3 L9 13 L0 7 L-9 13 L-6 3 L-14 -4 L-4 -4 Z" fill="${cc}" stroke="#2a1a10" stroke-width="0.8"/>`,
    roundel: `<circle cx="50" cy="${cy}" r="14" fill="${cc}" stroke="#2a1a10" stroke-width="1"/>`, crescent: `<path transform="translate(50 ${cy})" d="M-14 -4 A15 15 0 0 0 14 -4 A12 12 0 0 1 -14 -4 Z" fill="${cc}" stroke="#2a1a10" stroke-width="1"/>`,
    lozenge: `<path d="M50 ${cy - 17} L62 ${cy} L50 ${cy + 17} L38 ${cy} Z" fill="${cc}" stroke="#2a1a10" stroke-width="1"/>`,
    tower: `<path transform="translate(50 ${cy})" d="M-11 14 L-11 -8 L-14 -8 L-14 -15 L-8 -15 L-8 -11 L-3 -11 L-3 -15 L3 -15 L3 -11 L8 -11 L8 -15 L14 -15 L14 -8 L11 -8 L11 14 Z" fill="${cc}" stroke="#2a1a10" stroke-width="1"/>`,
    cross: `<path transform="translate(50 ${cy})" d="M-4 -15 H4 V-4 H15 V4 H4 V15 H-4 V4 H-15 V-4 H-4 Z" fill="${cc}" stroke="#2a1a10" stroke-width="1"/>` }[d.charge];
  return `<svg viewBox="0 0 100 115" width="${size}" height="${size * 1.15}"><defs><clipPath id="sh${dynId}"><path d="M6 6 H94 V52 Q94 92 50 110 Q6 92 6 52 Z"/></clipPath></defs>
    <g clip-path="url(#sh${dynId})"><rect width="100" height="115" fill="${f}"/>${ord}${ch}<path d="M6 6 H50 V110 Q6 92 6 52 Z" fill="rgba(255,255,255,0.08)"/></g>
    <path d="M6 6 H94 V52 Q94 92 50 110 Q6 92 6 52 Z" fill="none" stroke="#2a1a10" stroke-width="3"/></svg>`;
}

// ---------------------------------------------------------------- small helpers
function charChip(id, extra = '') {
  if (id == null || id < 0) return '<span class="muted">—</span>';
  const c = C(id);
  return `<span class="chip ${alive(c) ? '' : 'dead'}" data-char="${id}" data-tip="${esc(tipChar(c))}"><span class="mini">${portrait(c, 26)}</span><span>${c.name}${c.dyn >= 0 ? ' <i>' + G.dyns[c.dyn].base + '</i>' : ''}${extra}</span></span>`;
}
function tipChar(c) { return `<b>${styledName(c)} ${c.dyn >= 0 ? G.dyns[c.dyn].name : ''}</b><br>${alive(c) ? 'Age ' + age(c) : (c.deathCause === 'obscurity' ? 'Faded from the chronicles' : 'Died ' + deathText(c.deathCause) + ', ' + yearOf(c.died))}${c.tier >= 0 ? '<br>' + realmTitle(c) : ''}${G.started && alive(c) && c.id !== G.player ? '<br>Opinion of you: ' + sign(op(c, playerChar())) : ''}`; }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function traitTag(t) { const T = TRAITS[t] || CONGENITAL[t]; return `<span class="trait" data-tip="<b>${T.name}</b><br>${esc(T.desc)}">${T.icon} ${T.name}</span>`; }
function eduTag(c) { if (!c.edu) return ''; const n = EDUCATIONS[c.edu.stat][c.edu.lvl]; return `<span class="trait edu" data-tip="<b>${n}</b><br>Education: ${STAT_NAMES[c.edu.stat]} +${2 + c.edu.lvl * 2}">✎ ${n}</span>`; }
function opTip(a, b) { const o = opinion(a, b); return `<b>${a.name}'s opinion of ${b.name}: ${sign(o.v)}</b><br>` + o.why.map(([l, v]) => `${l}: <span class="${v > 0 ? 'pos' : 'neg'}">${sign(v)}</span>`).join('<br>'); }
function latlonStr(lat, lon) { return `${Math.abs(Math.round(lat))}${lat >= 0 ? 'N' : 'S'} ${Math.abs(Math.round(lon))}${lon >= 0 ? 'E' : 'W'}`; }
function season(m) { return m < 2 || m === 11 ? ['Winter', '❄'] : m < 5 ? ['Spring', '✿'] : m < 8 ? ['Summer', '☀'] : ['Autumn', '❦']; }
function weather(t) { const m = monthOf(t), h = hash2(t, 7); const s = season(m)[0]; return { Winter: ['Snow', 'Frost', 'Bitter winds', 'Snow'], Spring: ['Rain', 'Fair', 'Mild', 'Showers'], Summer: ['Fair', 'Heat', 'Dry', 'Storms'], Autumn: ['Fog', 'Rain', 'Gales', 'Fair'] }[s][Math.floor(h * 4)]; }

// ---------------------------------------------------------------- HUD
function renderHUD() {
  const m = monthOf(G.t), [sn, si] = season(m);
  $('#date').innerHTML = `<div class="season">${si}</div><div><div class="d1">${GAME.MONTHS[m]} ${yearOf(G.t)}</div><div class="d2">${sn} · ${weather(G.t)}</div><div class="speedbar">${[0, 1, 2, 3, 4].map(s => `<span class="spd ${UI.speed === s ? 'on' : ''}" data-speed="${s}">${s === 0 ? '❚❚' : '▸'.repeat(s)}</span>`).join('')}</div></div>`;
  if (!G.started) { $('#player').innerHTML = ''; return; }
  const pc = playerChar(); const t = topOf(pc); const R = G.realms.get(t.id);
  const inc = income(pc) * (pc.liege >= 0 ? 0.8 : 1) - (atWar(pc.id) && pc.liege < 0 ? pc.levy * 0.0012 : 0);
  $('#player').innerHTML = `<div class="pp" data-char="${pc.id}">${portrait(pc, 64)}</div>
    <div class="pinfo"><div class="pname" data-char="${pc.id}">${styledName(pc)} <span class="coa-inline">${coa(pc.dyn, 18)}</span></div><div class="ptitle">${realmTitle(pc)}${pc.liege >= 0 ? ' · vassal of ' + C(pc.liege).name : ''}</div>
    <div class="res">
      <span data-tip="<b>Gold</b><br>Monthly: ${sign(inc * 10) / 10}">¤ ${fmt(pc.gold)} <small class="${inc >= 0 ? 'pos' : 'neg'}">${inc >= 0 ? '+' : ''}${inc.toFixed(1)}</small></span>
      <span data-tip="<b>Prestige</b><br>Needed for titles and conquest">♛ ${fmt(pc.prestige)}</span>
      <span data-tip="<b>Piety</b><br>Needed for holy wars">✝ ${fmt(pc.piety)}</span>
      <span data-tip="<b>Levies</b><br>${fmt(t.levy)} / ${fmt(R ? R.levyMax : 0)} men">⚔ ${fmt(t.levy)}</span>
      <span data-tip="<b>Counties</b><br>Realm: ${R ? R.provs.length : 0}, personal demesne ${pc.holdings.length}/${demesneLimit(pc)}">▦ ${R ? R.provs.length : 0}</span>
    </div></div>`;
}
function renderWars() {
  if (!G.started) { $('#wars').innerHTML = ''; return; }
  const pt = playerTop().id;
  const mine = G.wars.filter(w => sideOf(w, pt));
  $('#wars').innerHTML = mine.map(w => {
    const s = sideOf(w, pt), sc = s === 'att' ? w.score : -w.score;
    return `<div class="warcard" data-war="${w.id}"><div class="wt">⚔ ${w.name}</div><div class="ws">${C(w.att).name} vs ${C(w.def).name}</div>
      <div class="bar"><div class="fill ${sc >= 0 ? 'pos' : 'neg'}" style="width:${Math.abs(sc) / 2}%;${sc >= 0 ? 'left:50%' : 'right:50%'}"></div><div class="mid"></div></div><div class="wsc ${sc >= 0 ? 'pos' : 'neg'}">${sign(sc)}%</div></div>`;
  }).join('');
}
function renderLog() {
  const items = G.log.slice(0, 7);
  $('#log').innerHTML = items.map(l => `<div class="logi ${l.kind}"><span class="lt">${GAME.MONTHS[monthOf(l.t)].slice(0, 3)} ${yearOf(l.t)}</span> ${linkify(l.text, l.chars)}</div>`).join('');
}
function linkify(text, ids) {
  for (const id of ids || []) { const c = C(id); if (!c) continue; const n = c.name; text = text.replace(n, `<a data-char="${id}">${n}</a>`); }
  return text;
}
function onLog() { renderLog(); }
let toastN = 0;
function showToast(text, kind) {
  sfx(kind);
  const d = document.createElement('div'); d.className = 'toast ' + kind; d.innerHTML = text; $('#toasts').prepend(d);
  setTimeout(() => d.classList.add('fade'), 5200); setTimeout(() => d.remove(), 6000);
  while ($('#toasts').children.length > 4) $('#toasts').lastChild.remove();
}

// ---------------------------------------------------------------- panels
function openPanel(kind, id) { UI.panel = { kind, id }; renderPanel(); $('#panel').classList.remove('hidden'); }
function closePanel() { UI.panel = null; $('#panel').classList.add('hidden'); VIEW.selProv = -1; VIEW.selRealm = -1; VIEW.dirty = true; }
function renderPanel() {
  if (!UI.panel) return;
  const el = $('#panel .body'); const sc = el.scrollTop;
  const { kind, id } = UI.panel;
  el.innerHTML = kind === 'char' ? charPanel(C(id)) : kind === 'prov' ? provPanel(P()[id]) : kind === 'war' ? warPanel(G.wars.find(w => w.id === id)) : kind === 'ledger' ? ledgerPanel() : kind === 'decisions' ? decisionsPanel() : kind === 'council' ? councilPanel() : kind === 'tree' ? treePanel(C(id)) : '';
  el.scrollTop = sc;
}
function refreshUI() {
  renderHUD(); renderWars(); if (UI.panel && !UI.modal) renderPanel(); renderAlerts();
  if (G.started && G.stats) { const n = G.realms.get(playerTop().id)?.provs.length || 0; if (n > G.stats.peak) G.stats.peak = n; }
  $('#paused').classList.toggle('hidden', !(G.started && !G.over && UI.speed === 0 && !UI.modal));
}

function statRow(c) { return `<div class="stats">${Object.keys(STAT_NAMES).map(k => `<div class="stat" data-tip="<b>${STAT_NAMES[k]}</b>"><span>${STAT_NAMES[k].slice(0, 3).toUpperCase()}</span><b>${stat(c, k)}</b></div>`).join('')}</div>`; }

function charPanel(c) {
  if (!c) return '';
  const pc = G.started ? playerChar() : null;
  const isMe = pc && c.id === pc.id;
  const R = isRuler(c) ? G.realms.get(topOf(c).id) : null;
  const d = c.dyn >= 0 ? G.dyns[c.dyn] : null;
  let h = `<div class="ch-head"><div class="por">${portrait(c, 110)}</div><div class="ch-id">
    <div class="ch-name">${styledName(c)}</div>
    <div class="ch-dyn">${d ? `<span class="coa-inline">${coa(c.dyn, 22)}</span> House ${d.name}` : '<i>Lowborn</i>'}</div>
    <div class="ch-sub">${alive(c) ? `Age ${age(c)}${c.ill > 0 ? ' · <span class="neg">Ill</span>' : ''}` : (c.deathCause === 'obscurity' ? `<span class="muted">Faded from the chronicles, ${yearOf(c.died)}</span>` : `<span class="neg">Died ${deathText(c.deathCause)}, ${dateStr(c.died)}, aged ${age(c)}</span>`)}</div>
    <div class="ch-sub">${CULTURES[c.culture].name} · ${FAITHS[c.faith].name}</div>
    ${c.tier >= 0 && alive(c) ? `<div class="ch-title">${realmTitle(c)}</div>` : ''}
  </div></div>`;
  if (!G.started && isRuler(c)) h += `<div class="actions"><button class="big" data-act="play" data-id="${c.id}">▶ Play as ${styledName(c)}</button></div>`;
  h += statRow(c);
  h += `<div class="traits">${c.traits.map(traitTag).join('')}${c.cong.map(traitTag).join('')}${eduTag(c)}${!c.adultDone && alive(c) ? '<span class="trait">☘ Child</span>' : ''}</div>`;
  if (pc && !isMe && alive(c)) h += `<div class="opbox"><span data-tip="${esc(opTip(c, pc))}">Opinion of you: <b class="${op(c, pc) >= 0 ? 'pos' : 'neg'}">${sign(op(c, pc))}</b></span><span data-tip="${esc(opTip(pc, c))}">Your opinion: <b>${sign(op(pc, c))}</b></span></div>`;
  if (isRuler(c)) {
    h += `<div class="sec">Realm</div><div class="kv">
      ${c.liege >= 0 ? `<div><span>Liege</span>${charChip(c.liege)}</div>` : ''}
      <div><span>Gold</span><b>¤ ${fmt(c.gold)}</b></div><div><span>Prestige</span><b>♛ ${fmt(c.prestige)}</b></div><div><span>Piety</span><b>✝ ${fmt(c.piety)}</b></div>
      ${R && c.liege < 0 ? `<div><span>Levies</span><b>⚔ ${fmt(c.levy)} / ${fmt(R.levyMax)}</b></div><div><span>Realm size</span><b>${R.provs.length} counties</b></div>` : ''}
      <div><span>Demesne</span><b>${c.holdings.length} / ${demesneLimit(c)}</b></div>
    </div>`;
    h += `<div class="holdings">${c.holdings.map(p => `<span class="pchip" data-prov="${p}">${p === c.capital ? '♜ ' : ''}${P()[p].name}</span>`).join('')}</div>`;
    const vs = vassalsOf(c);
    if (vs.length) h += `<div class="sec">Vassals (${vs.length})</div><div class="list">${vs.map(v => `<div class="li">${charChip(v.id)}<span class="${op(v, c) >= 0 ? 'pos' : 'neg'}" data-tip="${esc(opTip(v, c))}">${sign(op(v, c))}</span></div>`).join('')}</div>`;
    if (c.liege < 0) { const al = alliesOf(c); if (al.length) h += `<div class="sec">Allies</div><div class="list">${al.map(a => `<div class="li">${charChip(a.id)}</div>`).join('')}</div>`; }
    const wars = G.wars.filter(w => sideOf(w, c.id)); if (wars.length) h += `<div class="sec">Wars</div>${wars.map(w => `<div class="li link" data-war="${w.id}">⚔ ${w.name} (${C(w.att).name} vs ${C(w.def).name})</div>`).join('')}`;
  }
  // family
  h += `<div class="sec">Family <span class="sec-link" data-act="tree" data-id="${c.id}">family tree ›</span></div><div class="fam">`;
  h += `<div><span>Spouse</span>${c.spouse != null ? charChip(c.spouse) : '<span class="muted">Unmarried</span>'}</div>`;
  h += `<div><span>Father</span>${charChip(c.father)}</div><div><span>Mother</span>${charChip(c.mother)}</div>`;
  const ch = kids(c); if (ch.length) h += `<div><span>Children</span><div class="chips">${ch.map(k => charChip(k.id, alive(k) ? ` (${age(k)})` : ' †')).join('')}</div></div>`;
  const sib = siblings(c); if (sib.length) h += `<div><span>Siblings</span><div class="chips">${sib.map(k => charChip(k.id)).join('')}</div></div>`;
  h += `</div>`;
  if (isRuler(c) && c.liege < 0 && G.started) {
    const heirs = (c.gov || 'monarchy') === 'monarchy' ? heirsOf(c).slice(0, 3) : []; if (heirs.length) h += `<div class="sec">Line of Succession</div><div class="chips">${heirs.map((x, i) => charChip(x.id, i === 0 ? ' ★' : '')).join('')}</div>`;
  }
  if (repOf(c)) h += electionHTML(repOf(c));
  if ((c.titleClaims || []).length) h += `<div class="sec">Claims on Thrones</div><div class="holdings">${c.titleClaims.map(t => `<span class="pchip" data-tip="A claim to rule ${t}. It can be pressed in a war, even as a vassal.">♛ ${t}</span>`).join('')}</div>`;
  if (c.claims.length) h += `<div class="sec">Claims</div><div class="holdings">${c.claims.map(p => `<span class="pchip" data-prov="${p}">${P()[p].name}</span>`).join('')}</div>`;
  if (c.scheme) h += `<div class="sec">Scheme</div><div class="li">${c.scheme.type === 'murder' ? '☠ Murder' : '❁ Sway'} ${C(c.scheme.target).name}: ${Math.round(c.scheme.progress)}%</div>`;
  if (c.claimJob) h += `<div class="sec">Chancellor</div><div class="li">Fabricating claim on ${P()[c.claimJob.prov].name}: ${c.claimJob.left} months left</div>`;
  // actions
  if (!G.started) {
    if (independent(c)) h += `<div class="actions"><button class="big" data-act="play" data-id="${c.id}">Play as ${styledName(c)}</button></div>`;
    else if (isRuler(c)) h += `<div class="actions"><button class="big" data-act="play" data-id="${c.id}">Play as this vassal</button></div>`;
  } else if (alive(c)) h += actionsFor(c);
  return h;
}

function actionsFor(c) {
  const pc = playerChar(); const pt = topOf(pc);
  const acts = [];
  const btn = (act, label, ok = true, tip = '') => `<button data-act="${act}" data-id="${c.id}" ${ok ? '' : 'disabled'} ${tip ? `data-tip="${esc(tip)}"` : ''}>${label}</button>`;
  if (c.id === pc.id) {
    const pr = canProclaim(pc);
    if (pr) acts.push(btn('proclaim', `Proclaim ${TIERS[pr.tier].name}`, pr.ok, `Requires ${pr.need} counties in your realm (have ${pr.have}), ${pr.T.cost.gold} gold and ${pr.T.cost.prestige} prestige.`));
    if (pc.spouse == null && age(pc) >= 16 && !pc.celibate) acts.push(btn('findspouse', 'Find a Spouse'));
    acts.push(btn('ledger', 'Realm Ledger'));
    acts.push(`<button data-act="decisions" data-id="${pc.id}">Decisions</button>`);
    if (isRuler(pc)) acts.push(`<button data-act="council" data-id="${pc.id}">Council</button>`);
  } else {
    const myCourt = c.host === pc.id && !isRuler(c);
    if (myCourt) {
      if (c.spouse == null && age(c) >= 16 && !c.celibate) acts.push(btn('findspouse', 'Find a Spouse'));
      if (age(c) >= 16 && pc.holdings.length > 1) acts.push(btn('grant', 'Grant a County', true, 'Make them your vassal. They will be grateful (+30 opinion).'));
    }
    if (c.spouse == null && age(c) >= 16 && !myCourt && !c.celibate) {
      const mine = eligibleKin(pc, c);
      acts.push(btn('marry', 'Propose Marriage', mine.length > 0, mine.length ? 'Marry them to someone of your house, forging an alliance.' : 'No unmarried adult of your court can marry them.'));
    }
    acts.push(btn('gift', 'Send Gift (50¤)', pc.gold >= 50, '+20 opinion for 10 years'));
    if (!pc.scheme) { acts.push(btn('sway', 'Sway', true, 'Scheme to win their favour (+25 opinion).')); acts.push(btn('murder', 'Murder…', true, `Success chance ≈ ${Math.round(schemeSuccess(pc, c) * 100)}% once the plot is ready. Risk of discovery.`)); }
    if (independent(c) && (pc.liege < 0 || (pc.titleClaims || []).includes(c.title))) {
      const cbs = availableCBs(pc, c);
      acts.push(btn('war', 'Declare War', cbs.length > 0, cbs.length ? cbs.map(x => x.name).join(', ') : (hasTruce(pt.id, c.id) ? 'You have a truce with this realm.' : 'No valid casus belli. Fabricate a claim on one of their counties or border them.')));
    }
    if (pc.liege >= 0 && c.id === topOf(pc).id) { const cb = availableCBs(pc, c).find(x => x.type === 'independence'); acts.push(btn('independence', 'Fight for Independence', !!cb && !atWar(pc.id))); }
    if (c.liege === pc.id && isRuler(c)) acts.push(btn('revoke', 'Revoke a County', c.holdings.length > 0, 'Tyranny: −40 opinion from this vassal, −10 from all others. They may revolt.'));
  }
  return `<div class="sec">Actions</div><div class="actions">${acts.join('')}</div>`;
}
function eligibleKin(pc, target) {
  return G.chars.filter(x => alive(x) && (x.id === pc.id || (x.host === pc.id && !isRuler(x)) || (x.dyn === pc.dyn && x.liege === pc.id)) && canMarry(x, target));
}

function provPanel(p) {
  const pc = G.started ? playerChar() : null;
  let h = `<div class="pv-head"><div class="pv-name">${p.name}</div><div class="ch-sub">${TERRAIN[p.terrain].name} · ${CULTURES[p.culture].name} · ${FAITHS[p.faith].name}</div><div class="ch-sub">${latlonStr(p.lat, p.lon)}</div></div>`;
  h += `<div class="kv"><div><span>Development</span><b>${p.dev}</b></div><div><span>Levies</span><b>${fmt(p.dev * 55)}</b></div><div><span>Tax</span><b>${(p.dev * 0.1).toFixed(1)}¤/mo</b></div><div><span>Defence</span><b>×${TERRAIN[p.terrain].def}</b></div>${p.coastal ? '<div><span>Coastal</span><b>Yes</b></div>' : ''}${p.occupier >= 0 ? `<div><span class="neg">Occupied by</span>${charChip(p.occupier)}</div>` : ''}${p.siege > 0 ? `<div><span class="neg">Under siege</span><b>${Math.round(p.siege * 100)}%</b></div>` : ''}</div>`;
  if (p.holder >= 0) {
    const hd = C(p.holder), t = topOf(hd);
    h += `<div class="sec">Holder</div><div class="li">${charChip(hd.id)}</div>`;
    if (t.id !== hd.id) h += `<div class="sec">Realm</div><div class="li">${charChip(t.id)} <span class="muted">${realmTitle(t)}</span></div>`;
    else h += `<div class="muted" style="margin:4px 0">${realmTitle(t)}</div>`;
  } else h += `<div class="sec">Free Lands</div><p class="muted">No lord rules here. Tribes and villages govern themselves. Any adjacent realm may settle it.</p>`;
  h += buildingsHTML(p, pc);
  if (pc) {
    const acts = [];
    const pt = topOf(pc);
    if (p.holder < 0 && pc.liege < 0) { const adj = p.neighbors.some(n => G.realmOf[n] === pt.id); acts.push(`<button data-act="settle" data-id="${p.id}" ${adj && pc.gold >= settleCost(p.id) ? '' : 'disabled'} data-tip="${adj ? '' : 'Must border your realm. '}Costs ${settleCost(p.id)} gold">Settle (${settleCost(p.id)}¤)</button>`); }
    if (p.holder === pc.id) {
      acts.push(`<button data-act="develop" data-id="${p.id}" ${pc.gold >= developCost(p.id) ? '' : 'disabled'} data-tip="+1 development: more tax and levies">Develop (${developCost(p.id)}¤)</button>`);
    }
    if (p.holder >= 0 && G.realmOf[p.id] !== pt.id && pc.liege < 0) {
      const adj = p.neighbors.some(n => G.realmOf[n] === pt.id) || true;
      acts.push(`<button data-act="claim" data-id="${p.id}" ${!pc.claimJob && pc.gold >= 35 && !pc.claims.includes(p.id) ? '' : 'disabled'} data-tip="Your chancellor forges documents (${claimMonths(pc)} months, 35 gold). A claim lets you declare war for this county.">Fabricate Claim</button>`);
    }
    if (acts.length) h += `<div class="sec">Actions</div><div class="actions">${acts.join('')}</div>`;
  }
  return h;
}

function warPanel(w) {
  if (!w) return '<p class="muted">This war has ended.</p>';
  const pt = playerTop().id; const s = sideOf(w, pt);
  const leader = w.att === pt || w.def === pt;
  const sc = w.score;
  let h = `<div class="pv-head"><div class="pv-name">⚔ ${w.name}</div><div class="ch-sub">Since ${dateStr(w.start)}</div></div>`;
  h += `<div class="warsides"><div><div class="ws-h">Attackers</div>${charChip(w.att)}${w.attAllies.map(a => charChip(a)).join('')}<div class="muted">⚔ ${fmt(sideStrength(w, 'att'))}</div></div>
       <div><div class="ws-h">Defenders</div>${charChip(w.def)}${w.defAllies.map(a => charChip(a)).join('')}<div class="muted">⚔ ${fmt(sideStrength(w, 'def'))}</div></div></div>`;
  h += `<div class="bar big"><div class="fill ${sc >= 0 ? 'pos' : 'neg'}" style="width:${Math.abs(sc) / 2}%;${sc >= 0 ? 'left:50%' : 'right:50%'}"></div><div class="mid"></div></div><div class="center">War score (attacker): <b>${sign(sc)}%</b></div>`;
  if (w.targets.length && w.cb !== 'independence') h += `<div class="sec">War goal</div><div class="holdings">${w.targets.map(p => `<span class="pchip" data-prov="${p}">${P()[p].name}${P()[p].occupier === w.att ? ' ⚑' : ''}</span>`).join('')}</div>`;
  if (leader) {
    const mySc = s === 'att' ? sc : -sc;
    h += `<div class="sec">Negotiate</div><div class="actions">
      <button data-act="enforce" data-id="${w.id}" ${mySc >= 75 ? '' : 'disabled'} data-tip="Requires 75% war score in your favour.">Enforce Demands</button>
      <button data-act="whitepeace" data-id="${w.id}" data-tip="The enemy accepts if they are not winning clearly.">Offer White Peace</button>
      <button data-act="surrender" data-id="${w.id}">Surrender</button>
      <button data-act="mercs" data-id="${w.id}" ${playerChar().gold >= 100 ? '' : 'disabled'} data-tip="Spend 200 gold (or what you have) on a mercenary company: ${mercRate(playerChar())} men per gold. Upkeep 3 gold per 1,000 men a month, until the war ends.">Hire Mercenaries</button></div>
      ${playerChar().mercs ? `<p class="muted small">Your mercenaries: ⚔ ${fmt(playerChar().mercs)}</p>` : ''}`;
  }
  h += `<div class="sec">Chronicle</div><div class="chron">${w.events.slice(0, 14).map(e => `<div>${e}</div>`).join('') || '<span class="muted">The armies are gathering…</span>'}</div>`;
  return h;
}

function decisionsPanel() {
  const pc = playerChar();
  let h = `<div class="pv-head"><div class="pv-name">Decisions</div><div class="ch-sub">Spend gold, prestige and piety on the affairs of your realm.</div></div>`;
  const pr = canProclaim(pc);
  if (pr) h += `<div class="dec ${pr.ok ? '' : 'off'}"><div class="dt">♛ Proclaim the ${TIERS[pr.tier].name}</div><div class="dd">Raise your realm to a ${TIERS[pr.tier].name.toLowerCase()}. Requires ${pr.need} counties (you have ${pr.have}), ${pr.T.cost.gold} gold and ${pr.T.cost.prestige} prestige.</div><button data-act="proclaim" data-id="${pc.id}" ${pr.ok ? '' : 'disabled'}>Proclaim</button></div>`;
  for (const d of DECISIONS) {
    const st = decisionState(d, pc); if (!st.show) continue;
    const cost = [d.gold ? `${d.gold}¤` : '', d.prestige ? `♛ ${d.prestige}` : '', d.piety ? `✝ ${d.piety}` : ''].filter(Boolean).join(' · ') || 'Free';
    h += `<div class="dec ${st.ok ? '' : 'off'}"><div class="dt">${d.icon} ${d.name}</div><div class="dd">${d.desc}</div><div class="dc">Cost: ${cost} · once every ${d.cd >= 24 ? Math.round(d.cd / 12) + ' years' : d.cd + ' months'}${st.why ? ` · <span class="neg">${st.why}</span>` : ''}</div><button data-dec="${d.id}" ${st.ok ? '' : 'disabled'}>${d.name}</button></div>`;
  }
  return h;
}
function showMenu() {
  const started = G.started;
  modal(`<h2>Crowns and Swords</h2><div class="menu">
    ${started ? '<button data-menu="resume">Resume</button><button data-menu="save">Save the chronicle</button>' : ''}
    <button data-menu="load">Load saved chronicle</button>
    ${started ? '<button data-menu="new">Start a new game</button>' : ''}
    <button data-menu="help">How to play</button>
    <div class="sh">Map</div><div class="modes">${[['realms', 'Realms'], ['culture', 'Cultures'], ['faith', 'Faiths'], ['dev', 'Development']].map(([k, n]) => `<button data-mode="${k}" class="${VIEW.mode === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="sh">Settings</div><button data-snd>${SND.on ? '🔊 Sound on' : '🔈 Sound off'}</button>
    <p class="muted small">Your chronicle saves itself each January and whenever you leave the app. Keys: Space pause · 1–4 speed · G your realm · Esc close · Enter confirm.</p></div>`);
}
async function menuAction(a) {
  if (a === 'resume') return closeModal();
  if (a === 'save') { closeModal(); await saveGame(false); return; }
  if (a === 'new') { modal(`<h2>Start anew?</h2><p>Your current chronicle stays saved; you can load it again later.</p><div class="actions"><button data-menu="newyes">Start a new game</button><button data-close>Cancel</button></div>`); return; }
  if (a === 'newyes') { await saveGame(true); location.reload(); return; }
  if (a === 'load') { const s = await savedSummary(); if (!s) { showToast('There is no saved chronicle on this device.', 'bad'); return; } closeModal(); loadFromSave(s.raw); return; }
  if (a === 'help') { modal(HELP_HTML + '<div class="actions"><button data-close>Close</button></div>'); return; }
}
const HELP_HTML = `<h2>How to Play</h2><div class="help">
  <p><b>Globe:</b> drag to turn, scroll or pinch to zoom, double-click or double-tap to travel. Tap a land to inspect it.</p>
  <p><b>Time:</b> Space pauses, keys 1–4 set speed. Events pause the game.</p>
  <p><b>History:</b> the game begins in January 1066. Countries you don't control try to follow their real paths (the Norman Conquest, the Reconquista, the Crusades, the Mongols, the Ottomans), unless you change history by conquering or protecting them.</p>
  <p><b>Dynasty:</b> kingdoms pass from parent to child, with younger sons receiving counties as vassals. When your ruler dies you continue as the heir.</p>
  <p><b>Elections:</b> the Holy Roman Emperor is chosen by the princes of the Empire and three archbishops; republics elect doges, consuls or lawspeakers; cardinals elect the Pope. Fund, bribe, smear or rig your way to the result you want.</p>
  <p><b>War:</b> you need a reason: a claim (fabricate one from a county's panel), a claim on a throne, a Conquest (costs prestige) or a Holy War (costs piety). Win battles and occupy the war goals. Hire mercenaries from the war panel.</p>
  <p><b>Vassals:</b> keep their opinion above −30 or they may revolt. Feasts and gifts help; revoking land is tyranny.</p>
  <p><b>Decisions:</b> feasts, pilgrimages, tournaments, cathedrals, crusades and more, from the ⚜ button.</p></div>`;
async function loadFromSave(raw) {
  try { restoreGame(raw); } catch (e) { console.error(e); showToast('That save could not be read.', 'bad'); return; }
  UI.chooseMode = false; $('#start').classList.add('hidden'); closeModal();
  rebuildOverlay(); setSpeed(0); refreshUI(); renderLog();
  const pc = playerChar(); const p = P()[pc.capital] || P()[0]; flyTo(p.lat, p.lon, 3);
  openPanel('char', pc.id);
  $('#bottombar .go').textContent = 'Return to my Realm';
  showToast(`Welcome back, ${styledName(pc)}. It is ${dateStr(G.t)}.`, 'good');
}
function ledgerPanel() {
  const pc = playerChar(); const t = topOf(pc); const R = G.realms.get(t.id);
  let h = `<div class="pv-head"><div class="pv-name">${realmTitle(t)}</div><div class="ch-sub">${pc.dyn >= 0 ? 'House ' + G.dyns[pc.dyn].name : 'Elected office'}</div></div>`;
  if (repOf(pc)) h += electionHTML(repOf(pc));
  h += `<div class="kv"><div><span>Counties in realm</span><b>${R ? R.provs.length : 0}</b></div><div><span>Your demesne</span><b>${pc.holdings.length} / ${demesneLimit(pc)}</b></div><div><span>Monthly income</span><b>${income(pc).toFixed(1)}¤</b></div><div><span>Levies</span><b>${fmt(t.levy)} / ${fmt(R ? R.levyMax : 0)}</b></div></div>`;
  if (pc.holdings.length > demesneLimit(pc)) h += `<p class="neg">You hold more counties than you can manage: the excess yields little tax and vassals resent it. Grant counties to courtiers.</p>`;
  const court = G.chars.filter(x => alive(x) && x.host === pc.id && x.id !== pc.id && !isRuler(x));
  h += `<div class="sec">Your Court (${court.length})</div><div class="list">${court.map(x => `<div class="li">${charChip(x.id, ` (${age(x)})`)}<span class="muted">${x.spouse != null ? 'married' : age(x) >= 16 ? 'unmarried' : 'child'}</span></div>`).join('') || '<span class="muted">Empty halls…</span>'}</div>`;
  const vs = vassalsOf(pc);
  h += `<div class="sec">Vassals (${vs.length})</div><div class="list">${vs.map(v => `<div class="li">${charChip(v.id)}<span class="${op(v, pc) >= 0 ? 'pos' : 'neg'}" data-tip="${esc(opTip(v, pc))}">${sign(op(v, pc))}</span></div>`).join('') || '<span class="muted">None</span>'}</div>`;
  const al = alliesOf(pc); h += `<div class="sec">Allies (by marriage)</div><div class="list">${al.map(a => `<div class="li">${charChip(a.id)}<span class="muted">${realmTitle(a)}</span></div>`).join('') || '<span class="muted">None — marry your kin into other houses.</span>'}</div>`;
  const nb = neighborsOfRealm(t.id).map(C).sort((a, b) => G.realms.get(b.id).provs.length - G.realms.get(a.id).provs.length);
  h += `<div class="sec">Neighbours</div><div class="list">${nb.map(n => `<div class="li">${charChip(n.id)}<span class="muted">⚔ ${fmt(n.levy)}</span></div>`).join('')}</div>`;
  if (pc.dyn >= 0) {
    const house = G.chars.filter(x => alive(x) && x.dyn === pc.dyn).sort((a, b) => (isRuler(b) - isRuler(a)) || (b.tier - a.tier) || (a.born - b.born));
    h += `<div class="sec">House ${G.dyns[pc.dyn].name} (${house.length} living)</div><div class="chips">${house.slice(0, 16).map(x => charChip(x.id, isRuler(x) ? ' ♜' : '')).join('')}${house.length > 16 ? `<span class="muted">and ${house.length - 16} more</span>` : ''}</div>`;
  }
  if (G.stats && G.stats.rulers.length) h += `<div class="sec">Your Rulers</div><div class="list">${G.stats.rulers.map((r, i) => { const x = C(r.id), end = G.stats.rulers[i + 1] ? G.stats.rulers[i + 1].from : null; return `<div class="li">${charChip(r.id)}<span class="muted">${yearOf(r.from)}–${end != null ? yearOf(end) : (alive(x) ? 'now' : yearOf(x.died))}</span></div>`; }).join('')}</div>`;
  const powers = [...G.realms.entries()].sort((a, b) => b[1].provs.length - a[1].provs.length).slice(0, 10);
  h += `<div class="sec">Great Powers</div><div class="list">${powers.map(([id, Rr], i) => `<div class="li"><span class="rank">${i + 1}.</span>${charChip(id)}<span class="muted">${Rr.provs.length} counties · ⚔ ${fmt(C(id).levy)}</span></div>`).join('')}</div>`;
  h += `<div class="sec">Chronicle</div><div class="chron">${G.log.slice(0, 40).map(l => `<div><span class="lt">${yearOf(l.t)}</span> ${linkify(l.text, l.chars)}</div>`).join('')}</div>`;
  return h;
}

function electionHTML(rep) {
  const hd = C(rep.holder), conclave = rep.kind === 'conclave' || rep.kind === 'order', imperial = rep.kind === 'imperial';
  const office = hd.rank ? hd.rank[0] : 'leader';
  const when = rep.term ? `Next election: <b>${dateStr(rep.next)}</b>, or sooner should the ${office} die.` : `The ${office} serves for life; ${conclave ? 'a conclave' : 'an election'} follows ${hd.name}'s death.`;
  const res = voteShares(rep);
  const pc = G.started ? playerChar() : null;
  const how = imperial ? `The dukes of the Empire (${imperialElectors(rep).length}) and the archbishops of Mainz, Cologne and Trier choose the successor. Each votes for the candidate they like best; the emperor's heir is favoured, but an unpopular heir can lose.`
    : rep.kind === 'order' ? 'The knights of the chapter favour martial skill and zeal.' : conclave ? 'The cardinals favour learning, piety and prestige.' : 'Each patrician house puts forward its eldest man; skill, prestige and age win votes.';
  let h = `<div class="sec">${imperial ? 'Imperial Election' : rep.kind === 'order' ? 'Election of the Grand Master' : conclave ? 'Papal Conclave' : 'Elections'}</div><p class="muted small">${imperial ? 'The emperor reigns for life.' : when} ${how}</p>`;
  h += `<div class="elist">${res.map(({ c, share }) => {
    const btns = pc ? ['fund', 'bribe', 'smear', 'rig'].filter(k => k !== 'rig' || rep.holder === G.player).filter(k => !(k === 'smear' && c.id === pc.id)).map(k => `<button class="mini-btn" data-tamper="${k}" data-rep="${rep.id}" data-cand="${c.id}" ${canTamper(rep, k) ? '' : 'disabled'} data-tip="<b>${TAMPER[k].label}</b> (${tamperCost(rep, k)}¤)<br>${esc(TAMPER[k].tip)}">${{ fund: '¤', bribe: '⚖', smear: '☠', rig: '⚑' }[k]}</button>`).join('') : '';
    return `<div class="elrow">${charChip(c.id, c.id === rep.holder ? ' ★' : '')}<span class="elbar"><i style="width:${Math.round(share * 100)}%"></i></span><b>${Math.round(share * 100)}%</b>${rep.rigged === c.id && rep.rigger === G.player ? '<span class="rigged" data-tip="You have rigged the vote for this candidate.">⚑</span>' : ''}<span class="tbtns">${btns}</span></div>`;
  }).join('')}</div>`;
  if (rep.last) h += `<p class="muted small">Last ${conclave ? 'conclave' : 'election'} (${yearOf(rep.last.t)}): ${C(rep.last.winner).name} won with ${Math.round((rep.last.results.find(r => r.id === rep.last.winner)?.share || 0) * 100)}%.</p>`;
  return h;
}

// ---------------------------------------------------------------- modals
function modal(html, cls = '') { UI.modal = true; const m = $('#modal'); m.className = 'show ' + cls; m.innerHTML = `<div class="mbox">${html}</div>`; }
function closeModal() { UI.modal = false; $('#modal').className = ''; $('#modal').innerHTML = ''; refreshUI(); }
function showEvent(ev) {
  UI.currentEvent = ev; sfx('event');
  modal(`<div class="ev-icon">${ev.icon || '✉'}</div><h2>${ev.title}</h2><p class="ev-text">${ev.text}</p>
    <div class="ev-opts">${ev.options.map((o, i) => `<button data-evopt="${i}"><span>${o.label}</span><small>${o.fx}</small></button>`).join('')}</div>`, 'event');
}
function pickMarriage(target) {
  const pc = playerChar();
  const kin = eligibleKin(pc, target);
  modal(`<h2>Propose Marriage</h2><p>Whom of your house shall wed ${fullName(target)}?</p><div class="mlist">${kin.map(k => {
    const a = marriageAcceptance(pc, k, target);
    return `<button data-marry="${k.id}" data-target="${target.id}" data-tip="${esc(a.why.map(([l, v]) => `${l}: ${sign(v)}`).join('<br>'))}"><span class="mini">${portrait(k, 30)}</span><span>${fullName(k)} (${age(k)})</span><b class="${a.v > 0 ? 'pos' : 'neg'}">${a.v > 0 ? 'Will accept' : 'Will refuse'} (${sign(a.v)})</b></button>`;
  }).join('')}</div><div class="actions"><button data-close>Cancel</button></div>`);
}
function findSpouse(forC) {
  const pc = playerChar();
  const fam = FAITHS[forC.faith].family;
  const cands = G.chars.filter(x => alive(x) && canMarry(forC, x) && x.host !== pc.id && hostOf(x).id !== pc.id && (x.host >= 0 || isRuler(x)) && FAITHS[x.faith].family === fam)
    .map(x => ({ x, a: marriageAcceptance(pc, forC, x), rank: topOf(hostOf(x)).tier * 100 + (G.realms.get(topOf(hostOf(x)).id)?.provs.length || 0) + (isRuler(x) ? 200 : 0) }))
    .sort((a, b) => b.rank - a.rank).slice(0, 14);
  modal(`<h2>A Match for ${forC.name}</h2><p>The most prestigious unmarried nobles of your faith. A marriage binds your houses in alliance.</p><div class="mlist">${cands.map(({ x, a }) =>
    `<button data-marry="${forC.id}" data-target="${x.id}" data-tip="${esc(a.why.map(([l, v]) => `${l}: ${sign(v)}`).join('<br>'))}"><span class="mini">${portrait(x, 30)}</span><span>${fullName(x)} (${age(x)})<br><small class="muted">${hostOf(x).id === x.id ? realmTitle(x) : 'at the court of ' + styledName(hostOf(x)) + ', ' + realmTitle(topOf(hostOf(x)))}</small></span><b class="${a.v > 0 ? 'pos' : 'neg'}">${a.v > 0 ? 'Accepts' : 'Refuses'} (${sign(a.v)})</b></button>`).join('') || '<p class="muted">No suitable matches.</p>'}</div><div class="actions"><button data-close>Cancel</button></div>`);
}
function pickWar(target) {
  const pc = playerChar(), pt = pc;
  const cbs = availableCBs(pt, target);
  const mine = pt.levy + (pt.liege < 0 ? allyStrength(pt) : 0), theirs = target.levy + allyStrength(target);
  modal(`<h2>Declare War on ${fullName(target)}</h2><p>Your forces (with allies): <b>⚔ ${fmt(mine)}</b> — theirs: <b>⚔ ${fmt(theirs)}</b>. Their allies: ${alliesOf(target).map(a => a.name).join(', ') || 'none'}.</p>
    <div class="mlist">${cbs.map((cb, i) => `<button data-cb="${i}" data-target="${target.id}" ${canAffordCB(pt, cb) ? '' : 'disabled'}><span><b>${cb.name}</b><br><small>Targets: ${cb.targets.map(p => P()[p].name).join(', ')}</small></span><b>${cb.cost.prestige ? `♛ ${cb.cost.prestige}` : cb.cost.piety ? `✝ ${cb.cost.piety}` : 'Free'}</b></button>`).join('')}</div>
    <div class="actions"><button data-close>Cancel</button></div>`);
}
function pickGrant(target) {
  const pc = playerChar();
  modal(`<h2>Grant a County to ${target.name}</h2><div class="mlist">${pc.holdings.filter(p => p !== pc.capital).map(p => `<button data-grant="${p}" data-target="${target.id}"><span>${P()[p].name}</span><b>Dev ${P()[p].dev}</b></button>`).join('')}</div><div class="actions"><button data-close>Cancel</button></div>`);
}

// ---------------------------------------------------------------- action dispatch
function doAction(act, id) {
  const pc = playerChar();
  switch (act) {
    case 'play': startAs(C(id)); return;
    case 'proclaim': proclaim(pc); break;
    case 'ledger': openPanel('ledger'); return;
    case 'decisions': openPanel('decisions'); return;
    case 'council': openPanel('council'); return;
    case 'tree': openPanel('tree', id); return;
    case 'build': { const [pid, k] = UI.buildArg; startBuild(pc, P()[pid], k); addLog(`Work begins on a ${BUILDINGS[k].name.toLowerCase()} in ${P()[pid].name}.`, [], 'info'); break; }
    case 'findspouse': findSpouse(C(id)); return;
    case 'marry': pickMarriage(C(id)); return;
    case 'grant': pickGrant(C(id)); return;
    case 'gift': { const c = C(id); pc.gold -= 50; addOpm(c, pc, 20, 'Received a gift', 120); addLog(`You sent a gift to ${fullName(c)}.`, [c.id], 'info'); break; }
    case 'sway': startScheme(pc, C(id), 'sway'); addLog(`You begin to sway ${fullName(C(id))}.`, [id], 'info'); break;
    case 'murder': startScheme(pc, C(id), 'murder'); addLog(`You have begun plotting the murder of ${fullName(C(id))}.`, [id], 'bad'); break;
    case 'war': pickWar(C(id)); return;
    case 'independence': { const cb = availableCBs(pc, C(id)).find(x => x.type === 'independence'); if (cb) declareWar(pc, C(id), cb); break; }
    case 'revoke': { const v = C(id); const p = v.holdings[v.holdings.length - 1]; setHolder(p, pc.id); addOpm(v, pc, -40, 'Revoked my lands', 240); for (const o of vassalsOf(pc)) if (o.id !== v.id) addOpm(o, pc, -10, 'Tyranny', 120);
      if (v.holdings.length && chance(0.5)) { G.dirty = true; refreshRealms(); const cb = availableCBs(v, pc).find(x => x.type === 'independence'); if (cb) declareWar(v, pc, cb); } else if (!v.holdings.length) { v.liege = -1; v.tier = -1; v.host = pc.id; } break; }
    case 'settle': pc.gold -= settleCost(id); settle(pc, id); break;
    case 'develop': pc.gold -= developCost(id); P()[id].dev++; addLog(`${P()[id].name} grows more prosperous.`, [], 'good'); break;
    case 'claim': startClaim(pc, id); addLog(`Your chancellor begins forging a claim on ${P()[id].name}.`, [], 'info'); break;
    case 'enforce': { const w = G.wars.find(x => x.id === id); endWar(w, sideOf(w, playerTop().id)); break; }
    case 'whitepeace': { const w = G.wars.find(x => x.id === id); const mySide = sideOf(w, playerTop().id); const their = mySide === 'att' ? -w.score : w.score;
      if (their < 20 || (their < 40 && chance(0.4))) endWar(w, 'white'); else showToast('The enemy refuses your offer of peace.', 'bad'); break; }
    case 'mercs': { const n = hireMercs(pc, Math.min(200, pc.gold)); showToast(`${fmt(n)} sellswords join your banner.`, 'good'); break; }
    case 'surrender': { const w = G.wars.find(x => x.id === id); endWar(w, sideOf(w, playerTop().id) === 'att' ? 'def' : 'att'); break; }
  }
  if (G.dirty) refreshRealms();
  refreshUI();
}

// ---------------------------------------------------------------- start / choose
function showStartList() {
  const row = c => { const R = G.realms.get(c.id); return `<div class="srow" data-pick="${c.id}"><span class="sw" style="background:${c.color}"></span>${coa(c.dyn, 22)}<div class="sinfo"><b>${realmTitle(c)}</b><br><small>${styledName(c)}${c.dyn >= 0 ? ' ' + G.dyns[c.dyn].name : ''}, age ${age(c)} · ${R ? R.provs.length : c.holdings.length} counties</small></div><button class="splay" data-act="play" data-id="${c.id}" aria-label="Play as ${esc(styledName(c))}">Play ▸</button></div>`; };
  const feat = FEATURED.map(k => G.byKey[k] != null ? C(G.byKey[k]) : null).filter(c => c && isRuler(c));
  const reps = G.reps.map(r => C(r.holder)).filter(c => c && isRuler(c));
  const flavour = { ENG: 'Harold has just been crowned — but William of Normandy and Harald Hardrada both claim his throne.', NRM: 'A vassal of France with a claim on England. Cross the Channel.', NOR: 'The last great Viking king, with a claim on England.', CAS: 'Ferdinand the Great has split his realm between three sons. Reunite it.', BYZ: 'An ageing emperor, and the Seljuks at the gates of Anatolia.', SEL: 'Alp Arslan, master of Persia, eyes Byzantium.', APU: 'Robert Guiscard and his Normans are carving out the south of Italy.', HUN: 'A boy king, and an ambitious cousin who claims the crown.' };
  savedSummary().then(s => { if (s && !G.started) { const el = document.createElement('div'); el.className = 'continue'; el.innerHTML = `<button class="big" data-menu="load">Continue your chronicle</button><small>${s.name}, ${s.realm} — ${s.year}</small>`; $('#start').prepend(el); } });
  $('#start').innerHTML = `<div class="stab" data-starttab>☰ Choose a ruler</div><div class="sclose" data-startmin aria-label="Hide the list" title="Hide the list">✕</div><h2>January 1066</h2><p>Harold Godwinson has just been crowned King of England. Tap any realm on the globe, or pick one below, then press <b>Play</b>.</p>
    <div class="sh">Notable realms</div>${feat.map(c => row(c) + (flavour[Object.keys(G.byKey).find(k => G.byKey[k] === c.id)] ? `<div class="sflav">${flavour[Object.keys(G.byKey).find(k => G.byKey[k] === c.id)]}</div>` : '')).join('')}
    <div class="sh">Republics &amp; the Papacy <small>(elected)</small></div>${reps.map(row).join('')}
    <div class="sh">How to play</div><p class="howto">Kingdoms pass from parent to child; when your ruler dies you continue as the heir. Republics and the Papacy elect their leaders instead — fund campaigns, bribe electors, smear rivals or rig the vote, at home or abroad. Marry your kin into other houses for alliances, press claims, keep your vassals loyal.</p>`;
  $('#start').classList.remove('hidden', 'min');
}
// ---- choosing a ruler before the game starts: a pinned confirm bar that is always visible
function selectStart(c) {
  if (!c) return;
  UI.pick = c.id;
  const R = G.realms.get(topOf(c).id), p = P()[c.capital];
  if (p) flyTo(p.lat, p.lon, Math.max(VIEW.R / VIEW.baseR, 2));
  VIEW.selRealm = topOf(c).id; VIEW.dirty = true;
  $('#pickbar').innerHTML = `<div class="pk-por">${portrait(c, 54)}</div><div class="pk-info"><b>${styledName(c)}${c.dyn >= 0 ? ' ' + G.dyns[c.dyn].name : ''}</b><small>${realmTitle(c)}${c.liege >= 0 ? ' · vassal of ' + C(c.liege).name : ''} · age ${age(c)} · ${R ? R.provs.length : c.holdings.length} counties</small></div>
    <div class="pk-btns"><button class="pk-play" data-act="play" data-id="${c.id}">▶ Play as ${esc(c.name)}</button><button data-pickinfo="${c.id}">Details</button><button class="pk-x" data-pickclose aria-label="Cancel">✕</button></div>`;
  $('#pickbar').classList.remove('hidden');
  if (window.innerWidth < 760) $('#start').classList.add('min');
}
function clearPick() { UI.pick = null; $('#pickbar').classList.add('hidden'); }
function startAs(c) {
  G.started = true; G.player = c.id; G.playerDyn = c.dyn; UI.chooseMode = false;
  autoCouncil(c);
  G.stats = { from: G.t, rulers: [{ id: c.id, from: G.t }], peak: G.realms.get(topOf(c).id)?.provs.length || 0, won: 0, lost: 0, white: 0 };
  clearPick(); $('#start').classList.add('hidden');
  setTimeout(showFirstSteps, 1200);
  addLog(`You take up the mantle of ${fullName(c)}, ${realmTitle(c)}.`, [c.id], 'good');
  const p = P()[c.capital]; flyTo(p.lat, p.lon, 3);
  setSpeed(0);
  openPanel('char', c.id);
  refreshUI(); renderLog();
  $('#bottombar .go').textContent = 'Return to my Realm';
}
function onPlayerSucceeded(old, heir) { if (G.stats) G.stats.rulers.push({ id: heir.id, from: G.t }); sfx('death'); setTimeout(() => { modal(`<div class="ev-icon">⚱</div><h2>The ${titleOf(old)} is Dead</h2><div class="succ">${portrait(old, 90)}<span>➜</span>${portrait(heir, 90)}</div><p class="ev-text">${fullName(old)} has died ${deathText(old.deathCause)}, at the age of ${age(old)}. The realm now passes to ${fullName(heir)}, aged ${age(heir)}.</p><div class="ev-opts"><button data-close><span>Long live the ${titleOf(heir)}!</span></button></div>`, 'event'); setSpeed(0); }, 10); }
function onGameOver(msg) {
  const s = G.stats || { from: 0, rulers: [], peak: 0, won: 0, lost: 0 };
  setTimeout(() => { modal(`<div class="ev-icon">⚰</div><h2>${yearOf(G.t) >= 1454 ? 'The End of an Age' : 'The End of a Dynasty'}</h2><p class="ev-text">${msg}</p>
    <div class="summary"><div><b>${yearOf(G.t) - yearOf(s.from)}</b><span>years ruled</span></div><div><b>${s.rulers.length}</b><span>rulers</span></div><div><b>${s.peak}</b><span>counties at its height</span></div><div><b>${s.won}–${s.lost}</b><span>wars won–lost</span></div></div>
    <div class="ev-opts"><button onclick="location.reload()"><span>Begin a new chronicle</span></button></div>`, 'event'); setSpeed(0); }, 10);
}
function onWarEnded(w, result, side) { if (!G.stats) return; if (result === 'white') G.stats.white++; else if (result === side) { G.stats.won++; sfx('good'); } else G.stats.lost++; }
function onPlayerWar(w) { if (w.def === playerTop().id) { setSpeed(0); showToast(`<b>War!</b> ${C(w.att).name} has declared ${w.name} on you.`, 'war'); } }

function setSpeed(s) { UI.speed = s; renderHUD(); $('#paused').classList.toggle('hidden', !(G.started && !G.over && s === 0 && !UI.modal)); }
function setSpeedQuiet(s) { if (UI.speed !== s) { UI.resumeSpeed = UI.speed; UI.speed = s; renderHUD(); } }

// ---------------------------------------------------------------- input glue
function hoverAt(x, y, dragging) {
  const tip = $('#tooltip');
  if (x < 0 || dragging) { tip.style.display = 'none'; if (VIEW.hoverProv !== -1) { VIEW.hoverProv = -1; VIEW.hoverRealm = -1; VIEW.dirty = true; } return; }
  const ll = screenToLatLon(x, y);
  let pid = -1, html = '';
  if (ll) {
    pid = provAtLatLon(ll.lat, ll.lon);
    if (pid >= 0) {
      const p = P()[pid];
      if (p.holder >= 0) { const t = C(G.realmOf[pid]); const h = C(p.holder); html = `<b>${p.name}</b><br>${realmTitle(t)}${h.id !== t.id ? `<br><small>held by ${styledName(h)}</small>` : ''}<br><small>${TERRAIN[p.terrain].name} · ${CULTURES[p.culture].name} · dev ${p.dev}</small>`; }
      else html = `<b>Free lands</b><br><small>${p.name} · ${TERRAIN[p.terrain].name}</small>`;
      if (p.occupier >= 0) html += `<br><span class="neg">Occupied by ${C(p.occupier).name}</span>`;
    } else if (pid === -2) html = `<b>Terra incognita</b>`;
    else html = `<b>${ll.lat > 60 ? 'Frozen sea' : 'Open sea'}</b>`;
    html += `<br><small class="muted">${latlonStr(ll.lat, ll.lon)}</small>`;
  }
  const realm = pid >= 0 ? G.realmOf[pid] : -1;
  if (pid !== VIEW.hoverProv || realm !== VIEW.hoverRealm) { VIEW.hoverProv = pid; VIEW.hoverRealm = realm; VIEW.dirty = true; }
  if (html) { tip.innerHTML = html; tip.style.display = 'block'; tip.style.left = Math.min(x + 18, VIEW.w - 240) + 'px'; tip.style.top = (y + 14) + 'px'; } else tip.style.display = 'none';
}
function clickAt(x, y) {
  const ll = screenToLatLon(x, y); if (!ll) { closePanel(); return; }
  const pid = provAtLatLon(ll.lat, ll.lon);
  if (pid < 0) { closePanel(); return; }
  VIEW.selProv = pid; VIEW.selRealm = G.realmOf[pid]; VIEW.dirty = true;
  const p = P()[pid];
  if (!G.started && p.holder >= 0) selectStart(C(G.realmOf[pid]));
  else if (!G.started) { closePanel(); showToast('No one rules here. Choose a coloured realm.', 'info'); }
  else openPanel('prov', pid);
}
function dblAt(x, y) { const ll = screenToLatLon(x, y); if (ll) flyTo(ll.lat, ll.lon, Math.max(VIEW.R / VIEW.baseR * 1.6, 2.5)); }

function initUI() {
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-tamper],[data-char],[data-prov],[data-war],[data-act],[data-speed],[data-evopt],[data-close],[data-marry],[data-cb],[data-grant],[data-mode],[data-fly],#btn-ledger,#btn-globe,#btn-help,#btn-dec,[data-dec],[data-menu],[data-pick],[data-pickinfo],[data-pickclose],[data-startmin],[data-starttab],[data-alert],[data-snd],[data-build],[data-appoint],[data-seat],.go,.closex');
    if (!t) return;
    if (t.dataset.speed != null) { setSpeed(+t.dataset.speed); return; }
    if (t.dataset.pick) { selectStart(C(+t.dataset.pick)); return; }
    if (t.dataset.pickinfo) { openPanel('char', +t.dataset.pickinfo); if (window.innerWidth < 760) $('#start').classList.add('min'); return; }
    if (t.dataset.pickclose != null) { clearPick(); closePanel(); return; }
    if (t.dataset.startmin != null) { $('#start').classList.add('min'); return; }
    if (t.dataset.starttab != null) { $('#start').classList.remove('min'); return; }
    if (t.dataset.alert) { runAlert(t.dataset.alert); return; }
    if (t.dataset.build) { const [pid, k] = t.dataset.build.split(':'); UI.buildArg = [+pid, k]; doAction('build', 0); return; }
    if (t.dataset.seat) { pickCouncillor(t.dataset.seat); return; }
    if (t.dataset.appoint) { const [seat, id] = t.dataset.appoint.split(':'); appoint(playerChar(), seat, C(+id)); closeModal(); G.dirty = true; refreshRealms(); refreshUI(); showToast(`${C(+id).name} is now your ${COUNCIL[seat].name}.`, 'good'); return; }
    if (t.dataset.snd != null) { setSound(!SND.on); showMenu(); return; }
    if (t.dataset.mode) { VIEW.mode = t.dataset.mode; document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === VIEW.mode)); rebuildOverlay(); return; }
    if (t.dataset.evopt != null) { const ev = UI.currentEvent; const res = ev.options[+t.dataset.evopt].run(); closeModal(); if (res) showToast(res, 'info'); if (G.dirty) refreshRealms(); refreshUI(); return; }
    if (t.dataset.close != null) { closeModal(); return; }
    if (t.dataset.marry) { const a = C(+t.dataset.marry), b = C(+t.dataset.target); const acc = marriageAcceptance(playerChar(), a, b); closeModal(); if (acc.v > 0) { marry(a, b); addLog(`${fullName(a)} and ${fullName(b)} are wed. The houses are now allied.`, [a.id, b.id], 'good', true); } else showToast(`${styledName(hostOf(b))} refuses the match.`, 'bad'); refreshUI(); return; }
    if (t.dataset.tamper) { const rp = G.reps[+t.dataset.rep]; const msg = doTamper(rp, C(+t.dataset.cand), t.dataset.tamper); showToast(msg, 'info'); refreshUI(); return; }
    if (t.dataset.cb != null) { const tg = C(+t.dataset.target); const cb = availableCBs(playerChar(), tg)[+t.dataset.cb]; closeModal(); if (cb) declareWar(playerChar(), tg, cb); if (G.dirty) refreshRealms(); refreshUI(); return; }
    if (t.dataset.grant) { const tg = C(+t.dataset.target); grantCounty(playerChar(), +t.dataset.grant, tg); closeModal(); addLog(`${fullName(tg)} is granted ${P()[+t.dataset.grant].name} and swears fealty to you.`, [tg.id], 'good'); refreshRealms(); refreshUI(); return; }
    if (t.dataset.act) { doAction(t.dataset.act, +t.dataset.id); return; }
    if (t.dataset.war) { openPanel('war', +t.dataset.war); return; }
    if (t.dataset.fly) { const c = C(+t.dataset.fly); const p = P()[c.capital]; flyTo(p.lat, p.lon, 2.2); VIEW.selRealm = c.id; VIEW.dirty = true; }
    if (t.dataset.char) { openPanel('char', +t.dataset.char); return; }
    if (t.dataset.prov) { const p = P()[+t.dataset.prov]; VIEW.selProv = p.id; VIEW.dirty = true; flyTo(p.lat, p.lon); openPanel('prov', p.id); return; }
    if (t.id === 'btn-ledger') { if (G.started) openPanel('ledger'); return; }
    if (t.id === 'btn-globe') { flyTo(VIEW.lat, VIEW.lon, 1.0); return; }
    if (t.id === 'btn-help') { showMenu(); return; }
    if (t.id === 'btn-dec') { if (G.started) openPanel('decisions'); return; }
    if (t.dataset.dec) { const msg = takeDecision(t.dataset.dec); showToast(msg, 'good'); if (G.dirty) refreshRealms(); refreshUI(); return; }
    if (t.dataset.menu) { menuAction(t.dataset.menu); return; }
    if (t.classList.contains('closex')) { closePanel(); return; }
    if (t.classList.contains('go')) { if (G.started) { const p = P()[playerChar().capital]; if (p) flyTo(p.lat, p.lon, 3); } else flyTo(44, 18, 1.9); return; }
  });
  document.addEventListener('mouseover', e => {
    const t = e.target.closest('[data-tip]'); const tip = $('#uitip');
    if (!t || !t.dataset.tip) { tip.style.display = 'none'; return; }
    tip.innerHTML = t.dataset.tip; tip.style.display = 'block';
    const r = t.getBoundingClientRect(); const tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = clamp(r.left, 4, window.innerWidth - tw - 4) + 'px'; tip.style.top = (r.bottom + 6 + th > window.innerHeight ? r.top - th - 6 : r.bottom + 6) + 'px';
  });
  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    if (e.code === 'Space') { e.preventDefault(); if (G.started) setSpeed(UI.speed ? 0 : (UI.lastSpeed || 2)); if (UI.speed) UI.lastSpeed = UI.speed; }
    else if (/^Digit[1-4]$/.test(e.code) && G.started) { setSpeed(+e.code.slice(5)); UI.lastSpeed = UI.speed; }
    else if (e.key === 'Escape') { if (UI.modal) { if (!$('#modal').classList.contains('event')) closeModal(); } else if (!G.started && UI.pick != null) clearPick(); else closePanel(); }
    else if (e.key === 'Enter' && !G.started && UI.pick != null && !UI.modal) startAs(C(UI.pick));
    else if (e.key === 'g' || e.key === 'G') $('.go').click();
  });
  initInput(hoverAt, clickAt, dblAt);
  requestAnimationFrame(gameLoop);
}

const SPEED_MS = [0, 1500, 700, 300, 90];
function gameLoop(ts) {
  const dt = Math.min(500, ts - (UI.last || ts)); UI.last = ts;
  if (G.started && !G.over && !UI.modal && UI.speed > 0) {
    UI.acc += dt;
    if (UI.acc >= SPEED_MS[UI.speed]) {
      UI.acc = 0;
      tick();
      VIEW.dirty = true;
      if (G.dirty) refreshRealms(); VIEW.overlayDirty = true;
      refreshUI();
      if (G.t % 12 === 0) saveGame(true);
    }
  }
  if (G.started && !UI.modal && G.pendingEvents.length) showEvent(G.pendingEvents.shift());
  requestAnimationFrame(gameLoop);
}

// ---------------------------------------------------------------- alerts: things that need the player's attention
function computeAlerts() {
  if (!G.started || G.over) return [];
  const pc = playerChar(); if (!isRuler(pc)) return [];
  const out = [], pt = topOf(pc);
  const heir = (pc.gov || 'monarchy') === 'monarchy' ? heirsOf(pc)[0] : null;
  if (pc.spouse == null && age(pc) >= 16 && !pc.celibate) out.push({ id: 'wed', icon: '💍', tip: 'You are unmarried. Without children your line may end.', act: () => findSpouse(pc) });
  if (heir && heir.host === pc.id && heir.spouse == null && age(heir) >= 16 && !heir.celibate) out.push({ id: 'heirwed', icon: '♥', tip: `Your heir ${heir.name} is unmarried. Find a match.`, act: () => findSpouse(heir) });
  if ((pc.gov || 'monarchy') === 'monarchy' && !heirsOf(pc).length) out.push({ id: 'noheir', icon: '⚠', tip: 'You have no heir! If you die now, your house loses everything.', act: () => openPanel('char', pc.id), bad: 1 });
  const angry = vassalsOf(pc).filter(v => op(v, pc) < -20);
  if (angry.length) out.push({ id: 'vassals', icon: '☹', tip: `${angry.length} unhappy vassal${angry.length > 1 ? 's' : ''}: ${angry.map(v => v.name).join(', ')}. They may revolt.`, act: () => openPanel('char', angry[0].id), bad: 1 });
  const pr = canProclaim(pc); if (pr && pr.ok) out.push({ id: 'proclaim', icon: '♛', tip: `You can proclaim the ${TIERS[pr.tier].name}!`, act: () => openPanel('decisions') });
  const ready = pc.liege < 0 && !atWar(pc.id) ? [...new Set(pc.claims.map(p => G.realmOf[p]).filter(r => r >= 0 && r !== pt.id))] : [];
  if (ready.length) out.push({ id: 'claims', icon: '⚔', tip: `You hold claims you can press against ${ready.map(r => C(r).title).join(', ')}.`, act: () => openPanel('char', ready[0]) });
  for (const w of G.wars) { const sd = sideOf(w, pt.id); if (!sd || (w.att !== pt.id && w.def !== pt.id)) continue; const sc = sd === 'att' ? w.score : -w.score; if (sc >= 75) out.push({ id: 'win' + w.id, icon: '⚑', tip: `You can enforce your demands in the ${w.name} (${sc}%).`, act: () => openPanel('war', w.id) }); else if (sc <= -60) out.push({ id: 'lose' + w.id, icon: '⚑', tip: `You are losing the ${w.name} (${sc}%). Consider peace or mercenaries.`, act: () => openPanel('war', w.id), bad: 1 }); }
  const vacant = pc.council ? Object.keys(COUNCIL).filter(k => !councillor(pc, k)) : [];
  if (vacant.length && councilPool(pc).length > 5 - vacant.length) out.push({ id: 'council', icon: '☙', tip: `Your council has ${vacant.length} empty seat${vacant.length > 1 ? 's' : ''}.`, act: () => openPanel('council') });
  if (pc.gold < 0) out.push({ id: 'debt', icon: '¤', tip: 'Your treasury is in debt.', act: () => openPanel('ledger'), bad: 1 });
  if (pc.holdings.length > demesneLimit(pc) + 1) out.push({ id: 'demesne', icon: '▦', tip: 'You hold too many counties yourself. Grant some to courtiers.', act: () => openPanel('ledger') });
  const rp = repOf(pc); if (rp && rp.next != null && rp.next - now() <= 12) out.push({ id: 'elect', icon: '⚖', tip: `An election is due in ${dateStr(rp.next)}.`, act: () => openPanel('ledger') });
  if (!pc.claimJob && !atWar(pc.id) && pc.liege < 0 && pc.gold > 120 && !ready.length) out.push({ id: 'idle', icon: '✎', tip: 'Your chancellor is idle. Open a neighbouring county and fabricate a claim.', act: () => { const nb = neighborsOfRealm(pt.id); if (nb.length) { const b = borderProvs(pt.id, nb[0]); if (b.length) { const p = P()[b[0]]; flyTo(p.lat, p.lon); openPanel('prov', b[0]); } } } });
  if (DECISIONS.some(d => decisionState(d, pc).ok) && pc.gold > 150) out.push({ id: 'dec', icon: '⚜', tip: 'You can afford a decision: feasts, pilgrimages, tournaments…', act: () => openPanel('decisions') });
  return out;
}
let ALERTS = [];
function renderAlerts() {
  ALERTS = computeAlerts();
  $('#alerts').innerHTML = ALERTS.map(a => `<button class="alert ${a.bad ? 'bad' : ''}" data-alert="${a.id}" data-tip="${esc(a.tip)}" aria-label="${esc(a.tip)}">${a.icon}</button>`).join('');
}
function runAlert(id) { const a = ALERTS.find(x => x.id === id); if (a) a.act(); }

// ---------------------------------------------------------------- first steps
function showFirstSteps() {
  let seen = false; try { seen = localStorage.getItem('cas-first-steps') === '1'; } catch (e) {}
  if (seen || UI.modal) return;
  try { localStorage.setItem('cas-first-steps', '1'); } catch (e) {}
  const pc = playerChar();
  modal(`<div class="ev-icon">✒</div><h2>Your First Steps</h2><div class="steps">
    <p><b>1. Time is paused.</b> Press ▶ at the top right (or Space) to let the months pass. ▶▶▶ runs faster.</p>
    <p><b>2. Secure your line.</b> ${pc.celibate ? 'As a churchman you have no heirs: your successor will be elected.' : 'Marry, have children, and marry them into strong houses: in-laws become allies who join your wars.'}</p>
    <p><b>3. Watch the icons</b> that appear at the top of the screen: they flag unhappy vassals, ready claims, wars you can win and more. Tap one to act.</p>
    <p><b>4. Grow.</b> Open a neighbouring county and <i>Fabricate a Claim</i>, then declare war from its ruler's panel. Decisions (⚜) and the Ledger (✉) hold the rest.</p>
    <p><b>5. History moves on without you.</b> Other realms follow their real paths, from the Norman Conquest to the Mongols, unless you change it.</p></div>
    <div class="ev-opts"><button data-close><span>Begin</span></button></div>`, 'event');
}

// ---------------------------------------------------------------- sound (small synthesised cues; off by default on first visit? no: on, quiet)
const SND = { on: true, ctx: null };
try { SND.on = localStorage.getItem('cas-sound') !== '0'; } catch (e) {}
function setSound(on) { SND.on = on; try { localStorage.setItem('cas-sound', on ? '1' : '0'); } catch (e) {} if (on) sfx('good'); }
function audio() {
  if (!SND.ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; try { SND.ctx = new A(); } catch (e) { return null; } }
  if (SND.ctx.state === 'suspended') SND.ctx.resume().catch(() => {});
  return SND.ctx;
}
document.addEventListener('pointerdown', () => { if (SND.on) audio(); }, { once: true });
function tone(ctx, freq, at, dur, type = 'sine', vol = 0.06) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, ctx.currentTime + at); g.gain.linearRampToValueAtTime(vol, ctx.currentTime + at + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
  o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + at); o.stop(ctx.currentTime + at + dur + 0.05);
}
function sfx(kind) {
  if (!SND.on) return; const ctx = SND.ctx && audio(); if (!ctx) return;
  const cue = { event: [[523, 0, 1.2, 'triangle'], [784, 0.02, 1.0, 'sine']], good: [[523, 0, 0.3, 'triangle'], [659, 0.12, 0.3, 'triangle'], [784, 0.24, 0.5, 'triangle']],
    bad: [[330, 0, 0.5, 'triangle'], [262, 0.18, 0.7, 'triangle']], war: [[110, 0, 0.5, 'sawtooth', 0.04], [110, 0.25, 0.5, 'sawtooth', 0.04], [147, 0.5, 0.9, 'sawtooth', 0.05]],
    death: [[196, 0, 2.2, 'sine', 0.07], [98, 0, 2.2, 'sine', 0.05]], family: [[880, 0, 0.6, 'sine', 0.04], [1175, 0.1, 0.7, 'sine', 0.04]], hist: [[392, 0, 0.8, 'triangle'], [587, 0.15, 0.9, 'triangle']] }[kind];
  if (cue) for (const [f, at, d, ty, v] of cue) tone(ctx, f, at, d, ty, v);
}

// ---------------------------------------------------------------- council, buildings, family tree
function councilPanel() {
  const pc = playerChar(); autoCouncilIfEmpty(pc);
  let h = `<div class="pv-head"><div class="pv-name">Your Council</div><div class="ch-sub">Each councillor's skill strengthens part of your realm. Courtiers, your spouse and your vassals can serve.</div></div>`;
  for (const [seat, S] of Object.entries(COUNCIL)) {
    const x = councillor(pc, seat), sk = x ? stat(x, S.stat) : 0;
    const eff = { chancellor: `Claims ${Math.floor(sk / 4)} months faster · vassals +${Math.floor(sk / 3)} opinion`, marshal: `+${(sk * 1.5).toFixed(0)}% levies · +${sk}% in battle`, steward: `+${(sk * 1.5).toFixed(0)}% income`, spymaster: `+${(sk * 0.15).toFixed(1)} scheme power · better at catching plots`, chaplain: `+${(sk * 0.03).toFixed(2)} piety a month` }[seat];
    h += `<div class="seat"><div class="seat-h">${S.icon} <b>${S.name}</b> <span class="muted">(${STAT_NAMES[S.stat]})</span></div>
      <div class="seat-b">${x ? charChip(x.id, ` · ${sk}`) : '<span class="neg">Vacant</span>'}<button data-seat="${seat}">${x ? 'Replace' : 'Appoint'}</button></div><div class="muted small">${S.desc} Now: ${eff}.</div></div>`;
  }
  return h;
}
function autoCouncilIfEmpty(pc) { if (!pc.council) autoCouncil(pc); }
function pickCouncillor(seat) {
  const pc = playerChar(), S = COUNCIL[seat];
  const pool = councilPool(pc).sort((a, b) => stat(b, S.stat) - stat(a, S.stat)).slice(0, 14);
  modal(`<h2>Appoint a ${S.name}</h2><p>${S.desc} Ranked by ${STAT_NAMES[S.stat]}.</p><div class="mlist">${pool.map(x => `<button data-appoint="${seat}:${x.id}"><span class="mini">${portrait(x, 30)}</span><span>${fullName(x)} (${age(x)})<br><small class="muted">${isRuler(x) ? realmTitle(x) : x.id === pc.spouse ? 'Your spouse' : 'Courtier'}${Object.entries(pc.council || {}).find(([, v]) => v === x.id) ? ' · already on the council' : ''}</small></span><b>${STAT_ICONS[S.stat]} ${stat(x, S.stat)}</b></button>`).join('') || '<p class="muted">No one at your court can serve. Invite or marry more people.</p>'}</div><div class="actions"><button data-close>Cancel</button></div>`);
}
function buildingsHTML(p, pc) {
  if (p.holder < 0) return '';
  const mine = pc && p.holder === pc.id;
  let h = `<div class="sec">Buildings</div><div class="blds">`;
  for (const [k, B] of Object.entries(BUILDINGS)) {
    const lv = bld(p, k);
    h += `<div class="bld"><span class="bi">${B.icon}</span><span class="bn">${B.name} <span class="pips">${'●'.repeat(lv)}${'○'.repeat(B.max - lv)}</span><br><small class="muted">${B.desc}</small></span>${mine && lv < B.max && !p.build ? `<button data-build="${p.id}:${k}" ${pc.gold >= buildCost(p, k) ? '' : 'disabled'} data-tip="${buildMonths(p, k)} months to build">Build ${buildCost(p, k)}¤</button>` : ''}</div>`;
  }
  if (p.build) h += `<div class="muted small">Building a ${BUILDINGS[p.build.k].name.toLowerCase()}: ${p.build.left} months left.</div>`;
  return h + `</div>`;
}
function treePanel(c) {
  if (!c) return '';
  const node = (x, cls = '') => x ? `<div class="tn ${cls} ${alive(x) ? '' : 'dead'}" data-char="${x.id}"><span class="mini">${portrait(x, 34)}</span><span class="tnn">${x.name}<small>${x.dyn >= 0 ? G.dyns[x.dyn].base : ''} ${alive(x) ? '(' + age(x) + ')' : '† ' + yearOf(x.died)}</small></span></div>` : '<div class="tn empty">?</div>';
  const row = (label, xs, cls) => xs.length ? `<div class="trow"><div class="tl">${label}</div><div class="tns">${xs.map(x => node(x, cls)).join('')}</div></div>` : '';
  const par = parents(c), gp = par.flatMap(parents);
  const kidsC = kids(c), gk = kidsC.flatMap(kids);
  const sib = siblings(c);
  let h = `<div class="pv-head"><div class="pv-name">Family of ${c.name}</div><div class="ch-sub">${c.dyn >= 0 ? 'House ' + G.dyns[c.dyn].name : 'Lowborn'} · tap anyone to see them</div></div><div class="tree">`;
  h += row('Grandparents', gp, 'up') + row('Parents', par, 'up');
  h += `<div class="trow self"><div class="tl">${c.spouse != null ? 'Couple' : 'Self'}</div><div class="tns">${node(c, 'me')}${c.spouse != null ? '<span class="tamp">⚭</span>' + node(C(c.spouse)) : ''}</div></div>`;
  h += row('Siblings', sib) + row('Children', kidsC, 'down') + row('Grandchildren', gk.slice(0, 16), 'down');
  return h + `</div><div class="actions"><button data-char="${c.id}">Back to ${c.name}</button></div>`;
}
