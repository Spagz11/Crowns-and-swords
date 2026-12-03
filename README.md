# Crowns and Swords

A medieval dynasty strategy game played on a hand-inked parchment globe, in the browser.

## Play

Open `dist/index.html` in a browser — it is a single self-contained file.

## Build

```bash
npm install
node build.mjs
```

The build inlines the game sources (`src/`), the map libraries (d3-geo, topojson-client) and the Natural Earth land data (world-atlas) into `dist/index.html`.

## Source layout

| File | Purpose |
| --- | --- |
| `src/data.js` | Cultures, faiths, names, traits, terrain regions, rivers, sea labels |
| `src/world.js` | Parchment texture painting and procedural county generation on real coastlines |
| `src/sim.js` | Characters, dynasties, succession, opinion, war, schemes, AI, events |
| `src/render.js` | Orthographic globe renderer, political overlay, camera |
| `src/ui.js` | HUD, character/province/war panels, modals, portraits and heraldry |
| `src/main.js` | Boot sequence |
