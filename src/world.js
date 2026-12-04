// ============================================================================
//  World generation: parchment textures + procedural provinces on real land
// ============================================================================
'use strict';

const HI = { lon0: -45, lon1: 125, lat0: -45, lat1: 82, ppd: 20 };   // detailed texture window
HI.w = (HI.lon1 - HI.lon0) * HI.ppd; HI.h = (HI.lat1 - HI.lat0) * HI.ppd;
const GRID = { lon0: HI.lon0, lat1: HI.lat1, ppd: HI.ppd / 2 };      // province grid, half res
GRID.w = HI.w / 2; GRID.h = HI.h / 2;
const LO = { lon0: -180, lat1: 90, w: 2048, h: 1024 }; LO.ppd = LO.w / 360;
const PROV_REGION = { lon0: -25, lon1: 92, lat0: 1, lat1: 72 };

const WORLD = { provinces: [], hi: null, lo: null, grid: null };

const COL = {
  sea: [167, 196, 179], land: [236, 217, 168], ink: 'rgba(78,58,36,0.9)', river: 'rgba(96,140,130,0.85)',
};

const nextFrame = () => new Promise(r => setTimeout(r, 0));

const TIMING = [];
const mark = (label, t0) => TIMING.push([label, Math.round(performance.now() - t0)]);
// The generated world is the same for every launch of the same version, so it is kept on the device
// after the first launch (IndexedDB): later launches skip the expensive drawing.
async function loadWorldCache() {
  try {
    const c = await storeGet('world');
    if (!c || c.hash !== (typeof WORLD_HASH === 'string' ? WORLD_HASH : '')) return false;
    WORLD.hi = c.hi; WORLD.lo = c.lo; WORLD.landMask = c.mask;
    WORLD.provinces = c.provinces;
    WORLD.grid = { w: GRID.w, h: GRID.h, prov: c.prov, edge: c.edge, edgeList: c.edgeList, realmEdge: new Uint8Array(GRID.w * GRID.h) };
    return true;
  } catch (e) { return false; }
}
function saveWorldCache(snapshot) {
  if (typeof WORLD_HASH !== 'string' || !window.indexedDB) return;
  try { storeSet('world', snapshot).catch(() => {}); } catch (e) {}
}
async function buildWorld(topo, progress) {
  let t = performance.now();
  if (await loadWorldCache()) { mark('cached world', t); progress('Opening the atlas…'); await nextFrame(); return; }
  const land = topojson.feature(topo, topo.objects.land); mark('topojson', t); t = performance.now();
  progress('Unrolling the parchment…');
  await nextFrame();
  t = performance.now(); WORLD.lo = paintTexture(land, LO.lon0, LO.lat1, LO.ppd, LO.w, LO.h, false); mark('lo texture', t);
  progress('Inking coastlines and rivers…');
  await nextFrame();
  // land mask at grid resolution (needed for glyph placement too)
  t = performance.now(); const mask = rasterLand(land, GRID.lon0, GRID.lat1, GRID.ppd, GRID.w, GRID.h); mark('mask', t);
  WORLD.landMask = mask;
  t = performance.now(); WORLD.hi = paintTexture(land, HI.lon0, HI.lat1, HI.ppd, HI.w, HI.h, true, mask); mark('hi texture', t);
  progress('Surveying the counties…');
  await nextFrame();
  t = performance.now(); buildProvinces(mask); mark('provinces', t);
  const g = WORLD.grid;
  WORLD.cacheSnapshot = { hash: typeof WORLD_HASH === 'string' ? WORLD_HASH : '', hi: WORLD.hi, lo: WORLD.lo, mask, prov: g.prov, edge: g.edge, edgeList: g.edgeList, provinces: JSON.parse(JSON.stringify(WORLD.provinces)) };
  progress('Naming the lands…');
  await nextFrame();
}

// Project the coastline once and reuse it as a native Path2D for every fill, stroke and clip.
function landPath(land, lon0, lat1, ppd) { return new Path2D(d3.geoPath(makeProjection(lon0, lat1, ppd))(land) || ''); }
function makeProjection(lon0, lat1, ppd) {
  return d3.geoEquirectangular().scale(ppd * 180 / Math.PI).translate([-lon0 * ppd, lat1 * ppd]).precision(0.2);
}

function rasterLand(land, lon0, lat1, ppd, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fill(landPath(land, lon0, lat1, ppd));
  const d = ctx.getImageData(0, 0, w, h).data;
  const m = new Uint8Array(w * h);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 110 ? 1 : 0;
  return m;
}

function isLandGrid(mask, lat, lon) {
  const x = Math.floor((lon - GRID.lon0) * GRID.ppd), y = Math.floor((GRID.lat1 - lat) * GRID.ppd);
  if (x < 0 || y < 0 || x >= GRID.w || y >= GRID.h) return false;
  return mask[y * GRID.w + x] === 1;
}

// ---------------------------------------------------------------- texture painting
function paintTexture(land, lon0, lat1, ppd, w, h, detailed, mask) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const LP = landPath(land, lon0, lat1, ppd);
  const k = ppd / 20; // stroke scale
  const X = lon => (lon - lon0) * ppd, Y = lat => (lat1 - lat) * ppd;

  ctx.fillStyle = `rgb(${COL.sea})`; ctx.fillRect(0, 0, w, h);
  // sea "ripple" bands along coasts
  ctx.lineJoin = 'round';
  for (const [lw, a] of [[22, 0.05], [14, 0.07], [8, 0.08], [4, 0.10]]) {
    ctx.strokeStyle = `rgba(60,105,92,${a})`; ctx.lineWidth = lw * k;
    ctx.stroke(LP);
  }
  // graticule
  ctx.strokeStyle = 'rgba(90,80,55,0.13)'; ctx.lineWidth = Math.max(0.7, 1.1 * k);
  ctx.beginPath();
  for (let lo = -180; lo <= 180; lo += 15) { ctx.moveTo(X(lo), Y(85)); ctx.lineTo(X(lo), Y(-85)); }
  for (let la = -75; la <= 75; la += 15) { ctx.moveTo(X(-180), Y(la)); ctx.lineTo(X(180), Y(la)); }
  ctx.stroke();
  // land
  ctx.fillStyle = `rgb(${COL.land})`; ctx.fill(LP);
  // inner sepia rim
  ctx.save(); ctx.clip(LP);
  ctx.strokeStyle = 'rgba(165,120,62,0.22)'; ctx.lineWidth = 9 * k; ctx.stroke(LP);
  ctx.strokeStyle = 'rgba(165,120,62,0.18)'; ctx.lineWidth = 4 * k; ctx.stroke(LP);
  // rivers
  if (detailed) {
    ctx.strokeStyle = COL.river; ctx.lineCap = 'round';
    for (const r of RIVERS) {
      const pts = [];
      for (let i = 0; i < r.length - 1; i++) {
        const [a, b] = [r[i], r[i + 1]];
        const n = 6;
        for (let j = 0; j < n; j++) {
          const t = j / n; const lo = a[0] + (b[0] - a[0]) * t, la = a[1] + (b[1] - a[1]) * t;
          const wob = (vnoise(lo * 3, la * 3) - 0.5) * 0.35;
          pts.push([X(lo + wob), Y(la + wob * 0.7)]);
        }
      }
      const last = r[r.length - 1]; pts.push([X(last[0]), Y(last[1])]);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineWidth = (0.7 + 1.4 * i / pts.length) * k * 1.4;
        ctx.beginPath(); ctx.moveTo(pts[i - 1][0], pts[i - 1][1]); ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
      }
    }
  }
  ctx.restore();
  // tropic of cancer — red dashed line like old globes
  ctx.save(); ctx.setLineDash([14 * k, 9 * k]); ctx.strokeStyle = 'rgba(165,68,46,0.75)'; ctx.lineWidth = 2.6 * k;
  ctx.beginPath(); ctx.moveTo(X(-180), Y(23.44)); ctx.lineTo(X(180), Y(23.44)); ctx.stroke();
  ctx.strokeStyle = 'rgba(165,68,46,0.4)'; ctx.lineWidth = 1.6 * k;
  ctx.beginPath(); ctx.moveTo(X(-180), Y(66.56)); ctx.lineTo(X(180), Y(66.56)); ctx.stroke();
  ctx.restore();
  // coastline ink
  ctx.strokeStyle = COL.ink; ctx.lineWidth = Math.max(0.8, 1.25 * k); ctx.stroke(LP);

  let tg = performance.now(); if (detailed) { paintGlyphs(ctx, lon0, lat1, ppd, mask); mark('  glyphs', tg); }
  paintLabels(ctx, X, Y, ppd, detailed);
  // paper grain: two noise patterns blended natively (multiply), blotches and fine grain
  tg = performance.now();
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  const [blotch, grain] = paperCanvases();
  ctx.fillStyle = ctx.createPattern(blotch, 'repeat'); ctx.setTransform(8, 0, 0, 8, 0, 0); ctx.fillRect(0, 0, w / 8 + 1, h / 8 + 1);
  ctx.fillStyle = ctx.createPattern(grain, 'repeat'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillRect(0, 0, w, h);
  ctx.restore();
  mark('  paper blend ' + w, tg); tg = performance.now();
  const d = ctx.getImageData(0, 0, w, h).data;
  mark('  readback ' + w, tg);
  return { w, h, lon0, lat1, ppd, data: new Uint32Array(d.buffer) };
}

let _paperC = null;
function paperCanvases() {
  if (_paperC) return _paperC;
  const tile = paperTile();
  _paperC = [0, 1].map(kind => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); const im = x.createImageData(256, 256);
    for (let i = 0; i < 65536; i++) {
      const y = i >> 8, xx = i & 255;
      const f = kind === 0 ? 0.93 + tile[i] * 0.07 : 0.97 + (tile[((y + 77) & 255) * 256 + ((xx + 31) & 255)]) * 0.03;
      im.data[i * 4] = 255 * Math.min(1, f + 0.012); im.data[i * 4 + 1] = 255 * f; im.data[i * 4 + 2] = 255 * (f - 0.02); im.data[i * 4 + 3] = 255;
    }
    x.putImageData(im, 0, 0); return c;
  });
  return _paperC;
}
let _paper = null;
function paperTile() {
  if (_paper) return _paper;
  _paper = new Float32Array(256 * 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    // tileable-ish fbm
    const a = fbm(x / 23, y / 23, 4), b = hash2(x * 7, y * 13);
    _paper[y * 256 + x] = a * 0.85 + b * 0.15;
  }
  return _paper;
}

function paintGlyphs(ctx, lon0, lat1, ppd, mask) {
  const X = lon => (lon - lon0) * ppd, Y = lat => (lat1 - lat) * ppd;
  const step = 0.52;
  const density = { tree: 0.95, pine: 0.9, mount: 1.0, hill: 0.55, tuft: 0.45, dune: 0.5, grass: 0.12, field: 0.2, palm: 0.7 };
  const s = ppd * 0.22;
  srand(99);
  for (let lat = -40; lat < 80; lat += step) {
    const cl = Math.cos(lat * Math.PI / 180);
    const lstep = step / Math.max(0.2, cl);
    for (let lon = HI.lon0; lon < HI.lon1; lon += lstep) {
      const la = lat + (rand() - 0.5) * step * 0.9, lo = lon + (rand() - 0.5) * lstep * 0.9;
      if (!isLandGrid(mask, la, lo)) continue;
      // keep away from coastline a little
      if (!isLandGrid(mask, la + 0.25, lo) || !isLandGrid(mask, la - 0.25, lo) || !isLandGrid(mask, la, lo + 0.25 / cl) || !isLandGrid(mask, la, lo - 0.25 / cl)) continue;
      let ter = (la > PROV_REGION.lat1 + 6 || la < -5 || lo > 100) ? (la > 66 ? 'tundra' : 'plains') : terrainAt(la, lo);
      if (lo < -25 && la < 60) ter = 'plains';
      const g = TERRAIN[ter].glyph;
      if (rand() > density[g]) continue;
      ctx.save(); ctx.translate(X(lo), Y(la)); ctx.scale(1 / Math.max(0.25, cl), 1);
      drawGlyph(ctx, g, s * (0.85 + rand() * 0.3));
      ctx.restore();
    }
  }
}

function drawGlyph(ctx, g, s) {
  const ink = 'rgba(74,52,30,0.78)';
  ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineWidth = s * 0.16; ctx.lineCap = 'round';
  switch (g) {
    case 'tree':
      ctx.beginPath(); ctx.arc(0, -s * 0.3, s * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, -s * 0.1); ctx.lineTo(0, s * 0.45); ctx.stroke(); break;
    case 'pine': case 'palm':
      ctx.beginPath(); ctx.moveTo(0, -s * 0.85); ctx.lineTo(s * 0.4, s * 0.25); ctx.lineTo(-s * 0.4, s * 0.25); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, s * 0.2); ctx.lineTo(0, s * 0.5); ctx.stroke(); break;
    case 'mount':
      ctx.fillStyle = 'rgba(120,90,55,0.35)';
      ctx.beginPath(); ctx.moveTo(0, -s * 0.8); ctx.lineTo(s * 0.95, s * 0.45); ctx.lineTo(s * 0.1, s * 0.45); ctx.closePath(); ctx.fill();
      ctx.lineWidth = s * 0.18; ctx.beginPath(); ctx.moveTo(-s * 0.95, s * 0.45); ctx.lineTo(0, -s * 0.8); ctx.lineTo(s * 0.95, s * 0.45); ctx.stroke(); break;
    case 'hill':
      ctx.beginPath(); ctx.arc(0, s * 0.35, s * 0.6, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); break;
    case 'tuft':
      ctx.lineWidth = s * 0.13;
      ctx.beginPath(); ctx.moveTo(-s * 0.3, 0); ctx.lineTo(-s * 0.4, -s * 0.4); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.55); ctx.moveTo(s * 0.3, 0); ctx.lineTo(s * 0.4, -s * 0.4); ctx.stroke(); break;
    case 'dune':
      ctx.beginPath(); ctx.arc(-s * 0.3, 0, s * 0.11, 0, 7); ctx.arc(s * 0.25, -s * 0.2, s * 0.11, 0, 7); ctx.arc(s * 0.05, s * 0.3, s * 0.11, 0, 7); ctx.fill(); break;
    case 'grass':
      ctx.beginPath(); ctx.arc(0, 0, s * 0.12, 0, 7); ctx.fill(); break;
    case 'field':
      ctx.lineWidth = s * 0.1; ctx.beginPath(); ctx.moveTo(-s * 0.5, 0); ctx.lineTo(s * 0.5, 0); ctx.moveTo(-s * 0.35, s * 0.3); ctx.lineTo(s * 0.35, s * 0.3); ctx.stroke(); break;
  }
}

function paintLabels(ctx, X, Y, ppd, detailed) {
  ctx.save();
  ctx.fillStyle = 'rgba(70,92,86,0.85)';
  for (const [text, lat, lon, size, rot] of SEA_LABELS) {
    if (!detailed && lon > HI.lon0 && lon < HI.lon1) { /* covered by hi texture */ }
    const px = size * ppd;
    if (px < 5) continue;
    const cl = Math.cos(lat * Math.PI / 180);
    ctx.save(); ctx.translate(X(lon), Y(lat)); ctx.scale(1 / cl, 1); ctx.rotate(rot * Math.PI / 180);
    ctx.font = `${px}px "Cormorant Garamond", "Palatino Linotype", Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const spaced = text.split('').join('  ');
    ctx.fillText(spaced, 0, 0);
    ctx.restore();
  }
  if (!detailed) {
    ctx.font = `${3 * ppd}px Georgia, serif`; ctx.textAlign = 'center';
    ctx.fillText('MARE  PACIFICUM', X(-140), Y(10));
    ctx.fillText('TERRA  INCOGNITA', X(-100), Y(45));
    ctx.fillText('TERRA  INCOGNITA', X(-60), Y(-12));
  }
  ctx.restore();
}

// ---------------------------------------------------------------- provinces
function buildProvinces(mask) {
  const W = GRID.w, H = GRID.h, ppd = GRID.ppd;
  const R = PROV_REGION;
  // 1. seeds on a fibonacci sphere, density by terrain
  const N = 24000, seeds = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  srand(4242);
  for (let i = 0; i < N; i++) {
    const y = 1 - 2 * (i + 0.5) / N;
    let lat = Math.asin(y) * 180 / Math.PI;
    let lon = ((i * golden) * 180 / Math.PI) % 360; if (lon > 180) lon -= 360;
    lat += (rand() - 0.5) * 0.9; lon += (rand() - 0.5) * 0.9 / Math.cos(lat * Math.PI / 180);
    if (lat < R.lat0 || lat > R.lat1 || lon < R.lon0 || lon > R.lon1) continue;
    if (!isLandGrid(mask, lat, lon)) continue;
    const t = terrainAt(lat, lon);
    const keep = { desert: 0.32, steppe: 0.45, taiga: 0.45, tundra: 0.28, mountains: 0.75, jungle: 0.7 }[t] ?? 1;
    // Europe/Med a bit denser, far east sparser
    const euro = lon < 32 && lat > 35 ? 1 : lon < 50 && lat > 28 ? 0.7 : 0.38;
    if (rand() > keep * euro) continue;
    seeds.push({ lat, lon });
  }
  // 2. bucket seeds
  const BS = 2;
  const buckets = new Map();
  const bkey = (la, lo) => (Math.floor(la / BS) + 100) * 1000 + (Math.floor(lo / BS) + 200);
  seeds.forEach((s, i) => { const k = bkey(s.lat, s.lon); if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(i); });
  // 3. assign land cells
  const prov = new Int32Array(W * H).fill(-1);
  const x0 = Math.floor((R.lon0 - GRID.lon0) * ppd), x1 = Math.ceil((R.lon1 - GRID.lon0) * ppd);
  const y0 = Math.floor((GRID.lat1 - R.lat1) * ppd), y1 = Math.ceil((GRID.lat1 - R.lat0) * ppd);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (mask[i]) prov[i] = -2; }
  // the border wobble, sampled from a precomputed 0.25° lattice instead of a million fbm calls
  const NS = 4, nW = Math.ceil((R.lon1 - R.lon0) * NS) + 3, nH = Math.ceil((R.lat1 - R.lat0) * NS) + 3;
  const nA = new Float32Array(nW * nH), nB = new Float32Array(nW * nH);
  for (let j = 0; j < nH; j++) for (let i = 0; i < nW; i++) { const lo = R.lon0 + i / NS, la = R.lat0 + j / NS; nA[j * nW + i] = fbm(lo * 0.9, la * 0.9, 2); nB[j * nW + i] = fbm(lo * 0.9 + 31.7, la * 0.9 + 17.3, 2); }
  const lerpN = (arr, lon, lat) => { const fx = (lon - R.lon0) * NS, fy = (lat - R.lat0) * NS; const i = Math.max(0, Math.min(nW - 2, fx | 0)), j = Math.max(0, Math.min(nH - 2, fy | 0)); const u = fx - i, v = fy - j, a = arr[j * nW + i], b = arr[j * nW + i + 1], c = arr[(j + 1) * nW + i], d = arr[(j + 1) * nW + i + 1]; return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  for (let y = y0; y < y1; y++) {
    const lat = GRID.lat1 - (y + 0.5) / ppd;
    const cl = Math.cos(lat * Math.PI / 180);
    for (let x = x0; x < x1; x++) {
      const i = y * W + x;
      if (!mask[i]) continue;
      const lon = GRID.lon0 + (x + 0.5) / ppd;
      const wl = lat + (lerpN(nA, lon, lat) - 0.5) * 1.3;
      const wn = lon + (lerpN(nB, lon, lat) - 0.5) * 1.3 / cl;
      let best = -1, bd = 1e9;
      for (let r = 1; r <= 3 && best < 0; r++) {
        const bla = Math.floor(wl / BS), blo = Math.floor(wn / BS);
        for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
          const list = buckets.get((bla + a + 100) * 1000 + (blo + b + 200)); if (!list) continue;
          for (const si of list) { const s = seeds[si]; const dla = s.lat - wl, dlo = (s.lon - wn) * cl; const d = dla * dla + dlo * dlo; if (d < bd) { bd = d; best = si; } }
        }
      }
      prov[i] = best >= 0 ? best : -2;
    }
  }
  // 4. merge small provinces into their best neighbour
  for (let pass = 0; pass < 2; pass++) {
    const count = new Int32Array(seeds.length);
    for (let i = 0; i < prov.length; i++) if (prov[i] >= 0) count[prov[i]]++;
    const shared = new Map();
    const addShare = (a, b) => { if (a === b || a < 0 || b < 0) return; if (count[a] < 70) { const k = a * 65536 + b; shared.set(k, (shared.get(k) || 0) + 1); } if (count[b] < 70) { const k = b * 65536 + a; shared.set(k, (shared.get(k) || 0) + 1); } };
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) { const i = y * W + x; addShare(prov[i], prov[i + 1]); addShare(prov[i], prov[i + W]); }
    const remap = new Int32Array(seeds.length).map((_, i) => i);
    const bestN = new Map();
    for (const [k, v] of shared) { const a = Math.floor(k / 65536), b = k % 65536; const cur = bestN.get(a); if (!cur || v > cur[1]) bestN.set(a, [b, v]); }
    for (const [a, [b]] of bestN) if (count[a] < 70 && count[b] >= count[a]) remap[a] = b;
    const root = i => { let g = 0; while (remap[i] !== i && g++ < 20) i = remap[i]; return i; };
    for (let i = 0; i < prov.length; i++) if (prov[i] >= 0) prov[i] = root(prov[i]);
  }
  // 5. re-index, centroids
  const idx = new Map(); const P = [];
  for (let i = 0; i < prov.length; i++) {
    const s = prov[i]; if (s < 0) continue;
    let id = idx.get(s);
    if (id === undefined) { id = P.length; idx.set(s, id); P.push({ id, cells: 0, slat: 0, slon: 0, terrainVotes: {} }); }
    prov[i] = id;
    const p = P[id]; p.cells++;
    const y = Math.floor(i / W), x = i % W;
    p.slat += GRID.lat1 - (y + 0.5) / ppd; p.slon += GRID.lon0 + (x + 0.5) / ppd;
    if (((x * 7 + y * 13) % 17) === 0) { const t = terrainAt(GRID.lat1 - (y + 0.5) / ppd, GRID.lon0 + (x + 0.5) / ppd); p.terrainVotes[t] = (p.terrainVotes[t] || 0) + 1; }
  }
  // drop tiny remnants (isolated islets): mark as incognita
  for (const p of P) { p.clat = p.slat / p.cells; p.clon = p.slon / p.cells; p.bestD = 1e9; }
  // pick an interior anchor cell closest to centroid
  for (let i = 0; i < prov.length; i++) {
    const id = prov[i]; if (id < 0) continue; const p = P[id];
    const y = Math.floor(i / W), x = i % W;
    const lat = GRID.lat1 - (y + 0.5) / ppd, lon = GRID.lon0 + (x + 0.5) / ppd;
    const d = (lat - p.clat) ** 2 + ((lon - p.clon) * Math.cos(lat * Math.PI / 180)) ** 2;
    if (d < p.bestD) { p.bestD = d; p.lat = lat; p.lon = lon; }
  }
  // 6. adjacency + edges
  const nb = P.map(() => new Set());
  const coastal = new Uint8Array(P.length);
  const edge = new Uint8Array(W * H);
  const edgeList = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x, a = prov[i]; if (a < 0) continue;
    let e = 0;
    for (const j of [i + 1, i - 1, i + W, i - W]) {
      const b = prov[j];
      if (b === -1) coastal[a] = 1;
      else if (b >= 0 && b !== a) { nb[a].add(b); e = 1; }
    }
    if (e) { edge[i] = 1; edgeList.push(i); }
  }
  // sea links between nearby coastal provinces
  for (let a = 0; a < P.length; a++) {
    if (!coastal[a]) continue;
    for (let b = a + 1; b < P.length; b++) {
      if (!coastal[b] || nb[a].has(b)) continue;
      const pa = P[a], pb = P[b];
      const d = Math.hypot(pa.lat - pb.lat, (pa.lon - pb.lon) * Math.cos(pa.lat * Math.PI / 180));
      if (d < 3.4) { nb[a].add(b); nb[b].add(a); }
    }
  }
  for (const p of P) {
    p.neighbors = [...nb[p.id]];
    p.coastal = !!coastal[p.id];
    p.terrain = Object.entries(p.terrainVotes).sort((a, b) => b[1] - a[1])[0]?.[0] || terrainAt(p.lat, p.lon);
    p.culture = cultureAt(p.lat, p.lon);
    p.faith = CULTURES[p.culture].faith;
    const T = TERRAIN[p.terrain];
    const med = (p.lat > 30 && p.lat < 46 && p.lon < 45) ? 1.25 : 1;
    p.dev = clamp(Math.round((3 + rand() * 6) * T.dev * med + (p.coastal ? 1 : 0)), 1, 14);
    p.holder = -1; p.occupier = -1; p.siege = 0;
    delete p.terrainVotes; delete p.slat; delete p.slon; delete p.bestD;
  }
  WORLD.provinces = P;
  WORLD.grid = { w: W, h: H, prov, edge, edgeList: Int32Array.from(edgeList), realmEdge: new Uint8Array(W * H) };
  // names
  const used = new Set();
  srand(777);
  for (const p of P) { let n, g = 0; do { n = placeName(p.culture); } while (used.has(n) && g++ < 30); used.add(n); p.name = n; }
}

function placeName(cul) {
  const N = NAMES[cul] || NAMES.frankish;
  const n = pick(N.p1) + pick(N.p2);
  return n.charAt(0).toUpperCase() + n.slice(1);
}

function provAtLatLon(lat, lon) {
  const x = Math.floor((lon - GRID.lon0) * GRID.ppd), y = Math.floor((GRID.lat1 - lat) * GRID.ppd);
  if (x < 0 || y < 0 || x >= GRID.w || y >= GRID.h) return -3;
  return WORLD.grid.prov[y * GRID.w + x];
}
