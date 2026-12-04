// ============================================================================
//  Globe renderer: orthographic projection, per-pixel sampling of the
//  parchment texture with a political overlay, wooden frame and ink labels.
// ============================================================================
'use strict';

const VIEW = { lon: 18, lat: 44, R: 0, baseR: 0, cx: 0, cy: 0, w: 0, h: 0, scale: 1, dirty: true, anim: null,
  hoverProv: -1, hoverRealm: -1, selProv: -1, selRealm: -1, mode: 'realms', interacting: false, lastInteract: 0 };
const OV = { r: null, g: null, b: null, a: null, realm: null, occ: null };

let globeCanvas, globeCtx, bgCanvas, bgCtx, fxCanvas, fxCtx, woodPattern;
let frameBuf = null, frameImg = null;

function initRenderer() {
  globeCanvas = document.getElementById('globe'); globeCtx = globeCanvas.getContext('2d');
  bgCanvas = document.getElementById('bg'); bgCtx = bgCanvas.getContext('2d');
  fxCanvas = document.getElementById('fx'); fxCtx = fxCanvas.getContext('2d');
  window.addEventListener('resize', resize);
  resize();
  const n = WORLD.provinces.length;
  OV.r = new Uint8Array(n); OV.g = new Uint8Array(n); OV.b = new Uint8Array(n); OV.a = new Float32Array(n);
  OV.realm = new Int32Array(n).fill(-1); OV.occ = new Int32Array(n).fill(-1);
  OV.occR = new Uint8Array(n); OV.occG = new Uint8Array(n); OV.occB = new Uint8Array(n);
  requestAnimationFrame(loop);
}

function resize() {
  VIEW.w = window.innerWidth; VIEW.h = window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  for (const c of [bgCanvas, fxCanvas]) { c.width = VIEW.w * dpr; c.height = VIEW.h * dpr; c.style.width = VIEW.w + 'px'; c.style.height = VIEW.h + 'px'; }
  bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0); fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  globeCanvas.style.width = VIEW.w + 'px'; globeCanvas.style.height = VIEW.h + 'px';
  const old = VIEW.baseR;
  VIEW.baseR = Math.min(VIEW.w, VIEW.h) * (VIEW.w < 700 ? 0.47 : 0.44);
  if (!old) VIEW.R = VIEW.baseR * 1.0; else VIEW.R *= VIEW.baseR / old;
  VIEW.cx = VIEW.w / 2; VIEW.cy = VIEW.h / 2 - 6;
  woodPattern = makeWood();
  VIEW.dirty = true;
}

function makeWood() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 512, 0); g.addColorStop(0, '#3a1a12'); g.addColorStop(0.5, '#4a2418'); g.addColorStop(1, '#341710');
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) {
    const y = Math.random() * 512; x.strokeStyle = `rgba(${Math.random() < 0.5 ? '20,8,4' : '110,55,35'},${0.05 + Math.random() * 0.12})`;
    x.lineWidth = 0.5 + Math.random() * 2.5; x.beginPath(); x.moveTo(0, y);
    for (let k = 0; k <= 512; k += 32) x.lineTo(k, y + Math.sin(k / 70 + i) * 4 + (Math.random() - 0.5) * 2);
    x.stroke();
  }
  return x.createPattern(c, 'repeat');
}

// ---------------------------------------------------------------- overlays from game state
function hexRGB(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rebuildOverlay() {
  if (!OV.r) return;
  const prov = WORLD.provinces;
  for (const p of prov) {
    const i = p.id;
    let col = null, a = 0;
    OV.realm[i] = G.realmOf ? G.realmOf[i] : -1;
    if (VIEW.mode === 'realms') {
      if (p.holder >= 0) {
        const t = C(G.realmOf[i]);
        col = hexRGB(t.color || '#999999'); a = 0.62;
        if (p.holder !== t.id) { // vassal shading: slightly varied
          const v = topOf(C(p.holder)) === t ? C(p.holder) : null;
          const k = v ? ((v.id * 37) % 7 - 3) * 5 : 0; col = col.map(x => clamp(x + k, 0, 255)); a = 0.55;
        }
      }
    } else if (VIEW.mode === 'culture') { col = hexRGB(CULTURES[p.culture].color); a = 0.55; }
    else if (VIEW.mode === 'faith') { col = hexRGB(FAITHS[p.faith].color); a = 0.55; }
    else if (VIEW.mode === 'dev') { const d = clamp(p.dev / 14, 0, 1); col = [Math.round(220 - d * 120), Math.round(200 - d * 40), Math.round(120 - d * 60)]; a = 0.25 + d * 0.5; }
    if (col) { OV.r[i] = col[0]; OV.g[i] = col[1]; OV.b[i] = col[2]; OV.a[i] = a; } else OV.a[i] = 0;
    OV.occ[i] = -1;
    if (p.occupier >= 0 && alive(C(p.occupier))) { const oc = hexRGB(C(topOf(C(p.occupier)).id).color || '#555555'); OV.occ[i] = 1; OV.occR[i] = oc[0]; OV.occG[i] = oc[1]; OV.occB[i] = oc[2]; }
  }
  // realm edges
  const gr = WORLD.grid, W = gr.w, pg = gr.prov, re = gr.realmEdge;
  re.fill(0);
  const key = VIEW.mode === 'realms' ? (i => OV.realm[i]) : VIEW.mode === 'culture' ? (i => prov[i].culture) : VIEW.mode === 'faith' ? (i => prov[i].faith) : (i => OV.realm[i]);
  for (const ci of gr.edgeList) {
    const a = pg[ci]; const ka = key(a);
    for (const j of [ci + 1, ci - 1, ci + W, ci - W]) { const b = pg[j]; if (b >= 0 && b !== a && key(b) !== ka) { re[ci] = 1; break; } }
  }
  VIEW.dirty = true;
}
// Realm changes only mark things stale; the map overlay and HUD are rebuilt at most once per frame.
function onRealmsChanged() { VIEW.overlayDirty = true; if (typeof UI !== 'undefined') UI.stale = true; }

// ---------------------------------------------------------------- projection
function rot() { const la = VIEW.lat * Math.PI / 180, lo = VIEW.lon * Math.PI / 180; return { cl: Math.cos(la), sl: Math.sin(la), co: Math.cos(lo), so: Math.sin(lo) }; }
function screenToLatLon(sx, sy) {
  const nx = (sx - VIEW.cx) / VIEW.R, ny = (VIEW.cy - sy) / VIEW.R; const r2 = nx * nx + ny * ny; if (r2 > 1) return null;
  const nz = Math.sqrt(1 - r2); const { cl, sl, co, so } = rot();
  const y1 = ny * cl + nz * sl, z1 = -ny * sl + nz * cl;
  const X = nx * co + z1 * so, Z = -nx * so + z1 * co;
  return { lat: Math.asin(clamp(y1, -1, 1)) * 180 / Math.PI, lon: Math.atan2(X, Z) * 180 / Math.PI };
}
function latLonToScreen(lat, lon) {
  const la = lat * Math.PI / 180, lo = lon * Math.PI / 180;
  const X = Math.cos(la) * Math.sin(lo), Y = Math.sin(la), Z = Math.cos(la) * Math.cos(lo);
  const { cl, sl, co, so } = rot();
  const x1 = X * co - Z * so, z1 = X * so + Z * co;
  const y2 = Y * cl - z1 * sl, z2 = Y * sl + z1 * cl;
  return { x: VIEW.cx + x1 * VIEW.R, y: VIEW.cy - y2 * VIEW.R, z: z2 };
}

// ---------------------------------------------------------------- main render
function renderGlobe() {
  const s = VIEW.interacting ? 0.5 : 1;
  const w = Math.ceil(VIEW.w * s), h = Math.ceil(VIEW.h * s);
  if (globeCanvas.width !== w || globeCanvas.height !== h) { globeCanvas.width = w; globeCanvas.height = h; frameImg = null; }
  if (!frameImg) { frameImg = globeCtx.createImageData(w, h); frameBuf = new Uint32Array(frameImg.data.buffer); }
  const buf = frameBuf; buf.fill(0);
  const R = VIEW.R * s, cx = VIEW.cx * s, cy = VIEW.cy * s;
  const { cl, sl, co, so } = rot();
  const hi = WORLD.hi, lo = WORLD.lo, gr = WORLD.grid;
  const hiD = hi.data, loD = lo.data, pg = gr.prov, edge = gr.edge, redge = gr.realmEdge;
  const HW = hi.w, HH = hi.h, GW = gr.w;
  const R2D = 180 / Math.PI;
  const y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(h, Math.ceil(cy + R));
  const showProvEdges = VIEW.R > VIEW.baseR * 1.6;
  const hoverR = VIEW.hoverRealm, selR = VIEW.selRealm, selP = VIEW.selProv, hovP = VIEW.hoverProv;
  const realmMode = VIEW.mode === 'realms';
  const invR = 1 / R;
  for (let y = y0; y < y1; y++) {
    const ny = (cy - y - 0.5) * invR; const ny2 = ny * ny; if (ny2 >= 1) continue;
    const half = Math.sqrt(1 - ny2) * R;
    const x0 = Math.max(0, Math.floor(cx - half)), x1 = Math.min(w, Math.ceil(cx + half));
    let row = y * w;
    for (let x = x0; x < x1; x++) {
      const nx = (x + 0.5 - cx) * invR; const r2 = nx * nx + ny2; if (r2 >= 1) continue;
      const nz = Math.sqrt(1 - r2);
      const yy = ny * cl + nz * sl, z1 = -ny * sl + nz * cl;
      const X = nx * co + z1 * so, Z = -nx * so + z1 * co;
      const lat = Math.asin(yy) * R2D, lon = Math.atan2(X, Z) * R2D;
      let tx = ((lon - hi.lon0) * hi.ppd) | 0, ty = ((hi.lat1 - lat) * hi.ppd) | 0;
      let c, rr, gg, bb, p = -1, gi = -1;
      if (tx >= 0 && ty >= 0 && tx < HW && ty < HH && lon >= hi.lon0) {
        c = hiD[ty * HW + tx];
        gi = (ty >> 1) * GW + (tx >> 1); p = pg[gi];
      } else {
        let lx = ((lon + 180) * lo.ppd) | 0, ly = ((90 - lat) * lo.ppd) | 0; if (lx >= lo.w) lx = lo.w - 1; if (ly >= lo.h) ly = lo.h - 1; if (ly < 0) ly = 0;
        c = loD[ly * lo.w + lx];
      }
      rr = c & 255; gg = (c >> 8) & 255; bb = (c >> 16) & 255;
      if (p >= 0) {
        const a = OV.a[p];
        if (a > 0) {
          let aa = a;
          const rid = OV.realm[p];
          if (realmMode && rid >= 0 && (rid === hoverR || rid === selR)) aa = a * 0.75;
          // multiply-ish ink wash
          rr = rr * (1 - aa) + (OV.r[p] * rr / 235) * aa; gg = gg * (1 - aa) + (OV.g[p] * gg / 225) * aa; bb = bb * (1 - aa) + (OV.b[p] * bb / 175) * aa;
          if (realmMode && rid >= 0 && (rid === hoverR || rid === selR)) { rr += 16; gg += 14; bb += 10; }
        }
        if (OV.occ[p] > 0 && (((x + y) >> 2) & 1)) { rr = rr * 0.35 + OV.occR[p] * 0.55; gg = gg * 0.35 + OV.occG[p] * 0.55; bb = bb * 0.35 + OV.occB[p] * 0.55; }
        if (p === hovP) { rr += 22; gg += 20; bb += 14; }
        if (redge[gi]) {
          if (a > 0) { rr = OV.r[p] * 0.42; gg = OV.g[p] * 0.4; bb = OV.b[p] * 0.38; } else { rr *= 0.45; gg *= 0.42; bb *= 0.38; }
        } else if (edge[gi] && (showProvEdges || p === selP)) { rr *= 0.8; gg *= 0.78; bb *= 0.74; }
        if (p === selP && edge[gi]) { rr = 250; gg = 235; bb = 190; }
      }
      // lighting: soft key light from upper-left + rim darkening + sheen
      const ld = -0.38 * nx + 0.42 * ny + 0.82 * nz;
      let f = 0.6 + 0.45 * (ld > 0 ? ld : 0);
      const rim = nz < 0.35 ? nz / 0.35 : 1; f *= 0.55 + 0.45 * rim;
      const spec = ld > 0.9 ? (ld - 0.9) * 2.2 : 0;
      rr = rr * f + spec * 60 + (1 - rim) * 18; gg = gg * f + spec * 55 + (1 - rim) * 8; bb = bb * f + spec * 45;
      if (rr > 255) rr = 255; if (gg > 255) gg = 255; if (bb > 255) bb = 255;
      let alpha = 255; if (r2 > 0.994) alpha = ((1 - r2) / 0.006 * 255) | 0;
      buf[row + x] = (alpha << 24) | ((bb | 0) << 16) | ((gg | 0) << 8) | (rr | 0);
    }
  }
  globeCtx.putImageData(frameImg, 0, 0);
}

function renderBackground() {
  const ctx = bgCtx, w = VIEW.w, h = VIEW.h;
  ctx.fillStyle = woodPattern; ctx.fillRect(0, 0, w, h);
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  const R = VIEW.R, cx = VIEW.cx, cy = VIEW.cy;
  // stand
  ctx.save();
  const st = ctx.createLinearGradient(cx - R * 0.5, 0, cx + R * 0.5, 0); st.addColorStop(0, '#6b3e1e'); st.addColorStop(0.5, '#b07a40'); st.addColorStop(1, '#5a3218');
  ctx.fillStyle = st; ctx.beginPath(); ctx.ellipse(cx, cy + R * 1.08, R * 0.42, R * 0.08, 0, 0, Math.PI * 2); ctx.fill();
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.arc(cx + R * 0.03, cy + R * 0.04, R * 1.02, 0, Math.PI * 2); ctx.fill();
  // meridian ring (wood/brass)
  const ringR = R * 1.075, lw = R * 0.075;
  const rg = ctx.createLinearGradient(cx - ringR, cy - ringR, cx + ringR, cy + ringR);
  rg.addColorStop(0, '#e0a868'); rg.addColorStop(0.35, '#b77837'); rg.addColorStop(0.7, '#8a5224'); rg.addColorStop(1, '#5a3014');
  ctx.strokeStyle = rg; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(cx, cy, ringR, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,230,180,0.35)'; ctx.lineWidth = Math.max(1, lw * 0.08); ctx.beginPath(); ctx.arc(cx, cy, ringR - lw * 0.38, Math.PI * 0.9, Math.PI * 1.7); ctx.stroke();
  ctx.strokeStyle = 'rgba(40,15,5,0.6)'; ctx.beginPath(); ctx.arc(cx, cy, ringR + lw * 0.45, 0, Math.PI * 2); ctx.stroke();
  // ring ticks
  ctx.strokeStyle = 'rgba(60,30,10,0.55)'; ctx.lineWidth = Math.max(0.6, R * 0.003);
  for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2; const r0 = ringR - lw * 0.3, r1 = ringR + lw * (i % 6 === 0 ? 0.3 : 0.1); ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.stroke(); }
  ctx.restore();
}

// ---------------------------------------------------------------- ink overlay: labels & markers
function renderFx() {
  const ctx = fxCtx; ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  if (!G.realms || !G.started && !G.realms.size) return;
  ctx.save();
  ctx.beginPath(); ctx.arc(VIEW.cx, VIEW.cy, VIEW.R, 0, Math.PI * 2); ctx.clip();
  const zoom = VIEW.R / VIEW.baseR;
  const prov = WORLD.provinces;
  // province names when zoomed in
  if (zoom > 3.2) {
    ctx.font = `italic ${Math.min(13, 6 + zoom * 1.2)}px "Palatino Linotype", "Book Antiqua", Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const p of prov) {
      const s = latLonToScreen(p.lat, p.lon); if (s.z < 0.25 || s.x < -50 || s.x > VIEW.w + 50 || s.y < -20 || s.y > VIEW.h + 20) continue;
      ctx.globalAlpha = clamp((s.z - 0.25) * 3, 0, 0.85);
      ctx.fillStyle = 'rgba(55,38,22,1)'; ctx.fillText(p.name, s.x, s.y + 9);
      if (p.holder >= 0 && C(p.holder).capital === p.id) drawKeep(ctx, s.x, s.y - 3, 5 + zoom * 0.4, p.holder === topOf(C(p.holder)).id);
    }
    ctx.globalAlpha = 1;
  }
  // realm names (ink on parchment)
  if (VIEW.mode === 'realms') {
    const placed = [];
    const order = [...G.realms.entries()].sort((a, b) => b[1].provs.length - a[1].provs.length);
    for (const [id, R] of order) {
      if (R.provs.length < (zoom > 2.5 ? 1 : zoom > 1.6 ? 3 : 5)) continue;
      const s = latLonToScreen(R.labelLat, R.labelLon); if (s.z < 0.3) continue;
      const c = C(id);
      const size = clamp(Math.sqrt(R.provs.length) * 4.2 * Math.sqrt(zoom) * 0.75, 9, 34);
      ctx.globalAlpha = clamp((s.z - 0.3) * 3, 0, 1) * (zoom > 3.2 ? 0.55 : 0.92);
      ctx.font = `${c.tier >= 2 ? '' : 'italic '}${size}px "Palatino Linotype", "Book Antiqua", Georgia, serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const label = (c.tier >= 2 ? c.title.toUpperCase().split('').join(' ') : c.title);
      const tw = ctx.measureText(label).width, box = [s.x - tw / 2 - 4, s.y - size * 0.6, s.x + tw / 2 + 4, s.y + size * 0.6];
      if (placed.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
      placed.push(box);
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(240,225,185,0.55)'; ctx.strokeText(label, s.x, s.y);
      ctx.fillStyle = 'rgba(45,28,14,0.95)'; ctx.fillText(label, s.x, s.y);
    }
    ctx.globalAlpha = 1;
  }
  // war markers
  const t = Date.now() / 400;
  for (const p of prov) {
    if (p.occupier < 0 && p.siege <= 0) continue;
    const s = latLonToScreen(p.lat, p.lon); if (s.z < 0.2) continue;
    ctx.globalAlpha = 0.9;
    drawSwords(ctx, s.x, s.y, 7 + zoom * 0.8, p.siege > 0 ? 0.5 + 0.5 * Math.sin(t) : 1);
  }
  // armies at the front of each war, and recent battles
  const pt = G.started && G.player >= 0 ? playerTop().id : -1;
  for (const w of G.wars) {
    const mine = sideOf(w, pt);
    if (!mine && zoom < 1.6) continue;
    for (const side of ['att', 'def']) {
      const pid = w.front && w.front[side]; if (pid == null) continue;
      const p = prov[pid]; const s = latLonToScreen(p.lat, p.lon); if (s.z < 0.25) continue;
      const lead = C(side === 'att' ? w.att : w.def); const men = sideStrength(w, side);
      ctx.globalAlpha = mine ? 1 : 0.75;
      drawArmy(ctx, s.x + (side === 'att' ? -14 : 14), s.y - 16, (C(topOf(lead).id).color || '#888'), men, mine === side);
    }
    if (w.lastBattle && now() - w.lastBattle.t <= 2) { const p = prov[w.lastBattle.pid]; const s = latLonToScreen(p.lat, p.lon); if (s.z > 0.25) { ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 2); drawBurst(ctx, s.x, s.y + 6, 9 + zoom); } }
  }
  ctx.globalAlpha = 1;
  // player capital
  if (G.started && G.player >= 0) {
    const pc = C(G.player); if (pc.capital >= 0) { const p = prov[pc.capital]; const s = latLonToScreen(p.lat, p.lon); if (s.z > 0.1) { ctx.globalAlpha = 1; drawCrown(ctx, s.x, s.y - 10 - zoom, 7 + zoom); } }
  }
  ctx.restore();
}
function drawKeep(ctx, x, y, s, major) {
  ctx.fillStyle = major ? 'rgba(120,40,30,0.9)' : 'rgba(60,40,25,0.85)';
  ctx.fillRect(x - s / 2, y - s / 2, s, s * 0.7);
  for (let i = 0; i < 3; i++) ctx.fillRect(x - s / 2 + i * s / 2.5, y - s * 0.75, s / 4, s * 0.3);
}
function drawSwords(ctx, x, y, s, a) {
  ctx.save(); ctx.translate(x, y); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(30,15,8,0.75)'; ctx.beginPath(); ctx.arc(0, 0, s * 0.95, 0, 7); ctx.fill();
  ctx.strokeStyle = '#f0d9a0'; ctx.lineWidth = s * 0.16; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-s * 0.55, -s * 0.55); ctx.lineTo(s * 0.55, s * 0.55); ctx.moveTo(s * 0.55, -s * 0.55); ctx.lineTo(-s * 0.55, s * 0.55); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s * 0.2, s * 0.45); ctx.lineTo(-s * 0.55, s * 0.1); ctx.moveTo(s * 0.2, s * 0.45); ctx.lineTo(s * 0.55, s * 0.1); ctx.stroke();
  ctx.restore();
}
function drawCrown(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#e8b83a'; ctx.strokeStyle = '#5a3a10'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-s, s * 0.5); ctx.lineTo(-s, -s * 0.3); ctx.lineTo(-s * 0.5, s * 0.1); ctx.lineTo(0, -s * 0.6); ctx.lineTo(s * 0.5, s * 0.1); ctx.lineTo(s, -s * 0.3); ctx.lineTo(s, s * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- loop & camera
function loop() {
  if (VIEW.anim) {
    const a = VIEW.anim, k = Math.min(1, (performance.now() - a.t0) / a.dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    let dl = a.lon1 - a.lon0; if (dl > 180) dl -= 360; if (dl < -180) dl += 360;
    VIEW.lon = a.lon0 + dl * e; VIEW.lat = a.lat0 + (a.lat1 - a.lat0) * e; VIEW.R = a.R0 + (a.R1 - a.R0) * e;
    VIEW.interacting = k < 1; VIEW.dirty = true; if (k >= 1) { VIEW.anim = null; VIEW.lastInteract = performance.now() - 1000; }
  }
  if (VIEW.interacting && !VIEW.anim && !VIEW.dragging && performance.now() - VIEW.lastInteract > 160) { VIEW.interacting = false; VIEW.dirty = true; }
  if (VIEW.overlayDirty) { VIEW.overlayDirty = false; rebuildOverlay(); }
  if (typeof UI !== 'undefined' && UI.stale && typeof refreshUI === 'function') { UI.stale = false; refreshUI(); }
  if (VIEW.dirty) { renderBackground(); renderGlobe(); VIEW.dirty = false; }
  renderFx();
  requestAnimationFrame(loop);
}
function flyTo(lat, lon, zoom) {
  VIEW.anim = { t0: performance.now(), dur: 900, lon0: VIEW.lon, lat0: VIEW.lat, R0: VIEW.R, lon1: lon, lat1: clamp(lat, -80, 80), R1: zoom ? VIEW.baseR * zoom : VIEW.R };
}
function poke() { VIEW.interacting = true; VIEW.lastInteract = performance.now(); VIEW.dirty = true; }

function initInput(onHover, onClick, onDbl) {
  const el = document.getElementById('fx');
  const pts = new Map();
  let down = null, moved = false, pinch = null, lastTap = { t: 0, x: 0, y: 0 };
  el.addEventListener('pointerdown', e => {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    el.setPointerCapture(e.pointerId);
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), R: VIEW.R }; down = null; moved = true; return; }
    down = { x: e.clientX, y: e.clientY, lon: VIEW.lon, lat: VIEW.lat }; moved = false;
  });
  el.addEventListener('pointermove', e => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pts.size >= 2) {
      const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
      VIEW.anim = null; VIEW.R = clamp(pinch.R * d / Math.max(10, pinch.d), VIEW.baseR * 0.9, VIEW.baseR * 7); poke(); return;
    }
    if (down) {
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (Math.abs(dx) + Math.abs(dy) > (e.pointerType === 'touch' ? 9 : 4)) moved = true;
      if (moved) {
        VIEW.anim = null; VIEW.dragging = true;
        VIEW.lon = down.lon - dx / VIEW.R * 180 / Math.PI;
        VIEW.lat = clamp(down.lat + dy / VIEW.R * 180 / Math.PI, -80, 80);
        poke();
      }
    }
    if (e.pointerType !== 'touch') onHover(e.clientX, e.clientY, !!(down && moved));
  });
  const end = e => {
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    VIEW.dragging = false;
    if (down && !moved && e.type === 'pointerup') {
      const t = performance.now();
      if (t - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) { onDbl(e.clientX, e.clientY); lastTap.t = 0; }
      else { lastTap = { t, x: e.clientX, y: e.clientY }; onClick(e.clientX, e.clientY, e); }
    }
    down = null;
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') onHover(-1, -1, false); });
  el.addEventListener('wheel', e => {
    e.preventDefault(); VIEW.anim = null;
    const f = Math.exp(-e.deltaY * 0.0015);
    VIEW.R = clamp(VIEW.R * f, VIEW.baseR * 0.9, VIEW.baseR * 7);
    poke();
  }, { passive: false });
}

function drawArmy(ctx, x, y, color, men, own) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(20,12,6,.85)'; ctx.fillRect(-1, -14, 2, 26);
  ctx.fillStyle = color; ctx.strokeStyle = own ? '#f6e2a0' : 'rgba(20,12,6,.9)'; ctx.lineWidth = own ? 2 : 1;
  ctx.beginPath(); ctx.moveTo(1, -14); ctx.lineTo(19, -14); ctx.lineTo(15, -8); ctx.lineTo(19, -2); ctx.lineTo(1, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
  const label = men >= 1000 ? (men / 1000).toFixed(men >= 10000 ? 0 : 1) + 'k' : String(Math.round(men));
  ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const tw = ctx.measureText(label).width + 8;
  ctx.fillStyle = 'rgba(20,12,6,.88)'; ctx.fillRect(-tw / 2, 4, tw, 14);
  ctx.fillStyle = '#f3e2b8'; ctx.fillText(label, 0, 11.5);
  ctx.restore();
}
function drawBurst(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#e8a040'; ctx.strokeStyle = '#5a2008'; ctx.lineWidth = 1.2;
  ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? s * 0.45 : s; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
