// Builds the game into one self-contained index.html plus the app files (manifest, service worker, icons),
// written to dist/ and to the two places GitHub Pages can publish from: the repository root and docs/.
import fs from 'fs';
import crypto from 'crypto';
const r = p => fs.readFileSync(p, 'utf8');
const libs = ['node_modules/d3-array/dist/d3-array.min.js', 'node_modules/d3-geo/dist/d3-geo.min.js', 'node_modules/topojson-client/dist/topojson-client.min.js'].map(r).join('\n;\n');
const game = ['src/data.js', 'src/history.js', 'src/timeline.js', 'src/world.js', 'src/sim.js', 'src/politics.js', 'src/chronicle.js', 'src/features.js', 'src/render.js', 'src/ui.js', 'src/save.js', 'src/main.js'].map(r).join('\n');
const topo = r('node_modules/world-atlas/land-50m.json');
// The world cache on players' devices is keyed by everything that shapes the generated map.
const worldHash = crypto.createHash('sha1').update(r('src/world.js') + r('src/data.js') + topo).digest('hex').slice(0, 12);
let html = r('src/index.html');
html = html.replace('/*STYLE*/', () => r('src/style.css')).replace('/*LIBS*/', () => libs).replace('/*TOPO*/', () => topo).replace('/*GAME*/', () => `const WORLD_HASH = '${worldHash}';\n` + game);
const version = crypto.createHash('sha1').update(html).digest('hex').slice(0, 10);
const sw = r('public/sw.js').replace("'crowns-VERSION'", `'crowns-${version}'`);
for (const dir of ['dist', 'docs', '.']) {
  fs.mkdirSync(`${dir}/icons`, { recursive: true });
  fs.writeFileSync(`${dir}/index.html`, html);
  fs.writeFileSync(`${dir}/sw.js`, sw);
  fs.copyFileSync('public/manifest.webmanifest', `${dir}/manifest.webmanifest`);
  for (const f of fs.readdirSync('public/icons')) fs.copyFileSync(`public/icons/${f}`, `${dir}/icons/${f}`);
  fs.writeFileSync(`${dir}/.nojekyll`, '');
}
console.log(`built ${(html.length / 1024).toFixed(0)} KB, version ${version}`);
