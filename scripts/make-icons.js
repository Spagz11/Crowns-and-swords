// Renders the app icons from an SVG. Run with: node scripts/make-icons.js  (needs Playwright)
const { chromium } = require('playwright');
const path = require('path');
const svg = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="wood" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#5a2a18"/><stop offset="1" stop-color="#22100a"/></radialGradient>
    <radialGradient id="globe" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#f4e6c0"/><stop offset=".6" stop-color="#d9c18e"/><stop offset="1" stop-color="#9a7c4c"/></radialGradient>
    <radialGradient id="sea" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#c2d8c6"/><stop offset="1" stop-color="#6f9484"/></radialGradient>
    <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0c27a"/><stop offset=".5" stop-color="#b77837"/><stop offset="1" stop-color="#6a3a16"/></linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="1" stop-color="#c08a20"/></linearGradient>
    <clipPath id="c"><circle cx="256" cy="270" r="${150 - pad}"/></clipPath>
  </defs>
  <rect width="512" height="512" fill="url(#wood)"/>
  <circle cx="256" cy="270" r="${150 - pad}" fill="url(#sea)"/>
  <g clip-path="url(#c)" fill="url(#globe)" stroke="#5a3e22" stroke-width="3">
    <path d="M150 190 q30 -30 70 -20 q20 -25 60 -10 q40 -5 60 25 q30 10 20 45 q-30 20 -20 50 q-20 40 -70 30 q-30 30 -60 5 q-40 5 -50 -35 q-35 -20 -10 -90z"/>
    <path d="M300 330 q40 -10 60 20 q10 40 -30 60 q-40 -10 -30 -80z"/>
    <path d="M120 300 q20 -10 30 15 q-5 30 -30 20z"/>
  </g>
  <g clip-path="url(#c)" stroke="#5a3e22" stroke-opacity=".25" fill="none" stroke-width="2">
    <ellipse cx="256" cy="270" rx="${150 - pad}" ry="50"/><ellipse cx="256" cy="270" rx="60" ry="${150 - pad}"/><line x1="100" y1="270" x2="412" y2="270"/>
  </g>
  <circle cx="256" cy="270" r="${163 - pad}" fill="none" stroke="url(#ring)" stroke-width="${22 - pad / 6}"/>
  <g transform="translate(256 290)" stroke="#2a1a0c" stroke-width="5" stroke-linecap="round">
    <g transform="rotate(40)"><rect x="-7" y="-150" width="14" height="210" rx="4" fill="#e8e4d8"/><rect x="-30" y="58" width="60" height="12" rx="4" fill="url(#gold)"/><rect x="-7" y="70" width="14" height="40" fill="#6a3a1a"/><circle cy="118" r="11" fill="url(#gold)"/></g>
    <g transform="rotate(-40)"><rect x="-7" y="-150" width="14" height="210" rx="4" fill="#e8e4d8"/><rect x="-30" y="58" width="60" height="12" rx="4" fill="url(#gold)"/><rect x="-7" y="70" width="14" height="40" fill="#6a3a1a"/><circle cy="118" r="11" fill="url(#gold)"/></g>
  </g>
  <g transform="translate(256 ${118 + pad / 2}) scale(${1 - pad / 300})" stroke="#4a2a08" stroke-width="5" stroke-linejoin="round">
    <path d="M-80 40 L-90 -30 L-45 5 L0 -55 L45 5 L90 -30 L80 40 Z" fill="url(#gold)"/>
    <rect x="-82" y="36" width="164" height="22" rx="5" fill="url(#gold)"/>
    <circle cx="0" cy="47" r="8" fill="#b0282a"/><circle cx="-50" cy="47" r="6" fill="#2a5aa8"/><circle cx="50" cy="47" r="6" fill="#2a5aa8"/>
  </g>
</svg>`;
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage();
  const out = path.join(__dirname, '..', 'public', 'icons');
  for (const [name, size, pad] of [['icon-180', 180, 0], ['icon-192', 192, 0], ['icon-512', 512, 0], ['icon-maskable-512', 512, 40]]) {
    await pg.setViewportSize({ width: size, height: size });
    await pg.setContent(`<html><body style="margin:0">${svg(pad).replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
    await pg.screenshot({ path: path.join(out, name + '.png') });
  }
  await b.close(); console.log('icons written');
})();
