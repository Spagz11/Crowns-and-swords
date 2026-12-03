# Crowns and Swords

A medieval dynasty strategy game played on a hand-inked parchment globe, in the browser.

The game opens in **January 1066**, days after Harold Godwinson's coronation. About 100 historical realms
from Iceland to the Chola Empire are ruled by their real rulers of the time, with their known spouses,
children, siblings and vassals: William of Normandy and Harald Hardrada both hold claims on England,
Ferdinand the Great's sons hold Castile, León and Galicia, Alp Arslan leads the Seljuks, and so on.
Where history doesn't record a ruler (the Finnish or Prussian tribes, Volga Bulgaria, Makuria, …) a
plausible one is generated.

### Governments

- **Monarchies** pass by inheritance (sons first, then daughters, siblings and other kin), with younger
  sons receiving counties as vassals of the main heir.
- **Republics** (Venice, Genoa, Pisa, the Icelandic Commonwealth) elect their leader from their patrician
  houses — for life (the Doge) or for a fixed term (Genoa and Pisa: 4 years; Iceland's Lawspeaker: 3).
- **The Papacy** is elected by a conclave of cardinals (Hildebrand, Desiderius, Odo of Châtillon, …);
  a new pope takes a regnal name.

Any player can interfere in any election: **fund** a candidate's campaign, **bribe** electors, **smear**
a rival, or — in the state you lead — **rig** the vote outright. Bribes, smears and rigging can be exposed.
When you play a republic you follow the state: whoever wins the vote becomes your character.

### Other mechanics

Throne claims (pressable even by a vassal, as William does), conquest / holy / claim / independence wars,
mercenaries, marriage alliances, opinions, murder and sway schemes, partition succession, vassal revolts,
title creation, random events.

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
| `src/history.js` | The 1066 scenario: realms, rulers, families, claims, republics, real place names |
| `src/politics.js` | Scenario loader, elections, conclaves, election tampering |
| `src/world.js` | Parchment texture painting and procedural county generation on real coastlines |
| `src/sim.js` | Characters, dynasties, succession, opinion, war, schemes, AI, events |
| `src/render.js` | Orthographic globe renderer, political overlay, camera |
| `src/ui.js` | HUD, character/province/war panels, modals, portraits and heraldry |
| `src/main.js` | Boot sequence |
