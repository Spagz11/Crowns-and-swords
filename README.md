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
- **The Holy Roman Empire** is elective: on the emperor's death the dukes of the Empire and the archbishops
  of Mainz, Cologne and Trier vote. The emperor's heir is favoured but an unpopular heir can lose; the losing
  dynasty keeps part of its lands. An emperor can have his heir elected King of the Romans in his lifetime.
- **Military orders** (Teutonic, Livonian) elect a Grand Master from their knights.

Any player can interfere in any election: **fund** a candidate's campaign, **bribe** electors, **smear**
a rival, or — in the state you lead — **rig** the vote outright. Bribes, smears and rigging can be exposed.
When you play a republic you follow the state: whoever wins the vote becomes your character.

### Other mechanics

Throne claims (pressable even by a vassal, as William does), conquest / holy / claim / independence wars,
mercenaries, marriage alliances, opinions, murder and sway schemes, partition succession, vassal revolts,
title creation, decisions (feasts, pilgrimages, tournaments, cathedrals, crusades, emergency taxes),
about thirty random events, save/load, touch controls, an alerts bar, a first-steps guide and sound cues.

- **Council:** appoint a chancellor, marshal, steward, spymaster and court chaplain from your court, spouse
  and vassals; their skills speed claims, raise levies and battle strength, add income, power schemes and piety.
- **Buildings:** castles, markets, temples and barracks in each county, three levels each, built over months.
- **Armies on the map:** banners with troop counts at each war's front, and markers where battles were fought.
- **Family tree** for any character, and a ledger of your house, your line of rulers and the great powers.

The generated world is cached on the device after the first launch, so later launches open in a second or two.

## Play

**In a browser:** https://spagz11.github.io/Crowns-and-swords/ (GitHub Pages; see below if it isn't live yet).
Or download `index.html` and open it — it is a single self-contained file.

**As an app on your phone's Home Screen:** open the link above in Safari (iPhone/iPad) or Chrome (Android),
then *Share → Add to Home Screen* (iPhone) or *⋮ → Install app / Add to Home screen* (Android).
It opens full-screen like a native app, works offline after the first visit, and saves your game on the device
(each January and whenever you leave the app; *Menu → Save* saves at any time).

### Turning on GitHub Pages

In the repository on GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch →
Branch: `main`, folder `/ (root)`** (or `/docs` — both contain the game). Save, wait a minute, and the
game is live at the address above. Every push to `main` updates it.

## Build

```bash
npm install
node build.mjs            # writes index.html, sw.js, manifest.webmanifest, icons/ to ., docs/ and dist/
node scripts/make-icons.js  # only if you change the icon (needs Playwright)
```

## History

Countries the player doesn't control try to follow their real paths (`src/timeline.js`): historical rulers die
when they really did, wars of conquest are launched in the right years and retried until they succeed or the
moment passes (the Norman Conquest, Manzikert, Toledo, the Almoravids and Almohads, the Reconquista, the
Crusades, Saladin, the Mongols, the Ottomans, the Hundred Years' War, the Fall of Constantinople…), new states
rise (Rum, Portugal, Novgorod, Serbia, Bulgaria, the Teutonic Order, the Golden Horde, Delhi, Vijayanagara…),
crowns are created, and the Black Death sweeps the world in 1347. Nothing is guaranteed: wars can be lost, and
once the player conquers or protects a target, history diverges. When the player's own realm is due to make
a historical choice (a new title, independence, a change of faith, a call to crusade) it is offered as an event.

## Source layout

| File | Purpose |
| --- | --- |
| `src/data.js` | Cultures, faiths, names, traits, terrain regions, rivers, sea labels |
| `src/history.js` | The 1066 scenario: realms, rulers, families, claims, republics, real place names |
| `src/timeline.js` | The historical timeline 1066–1453 and the real death dates of 1066's characters |
| `src/politics.js` | Scenario loader, elections (republics, conclave, imperial), tampering, decisions |
| `src/chronicle.js` | The history engine that runs the timeline, crusades, new states, the Black Death |
| `src/features.js` | Council and buildings |
| `src/save.js` | Saving and loading (IndexedDB) |
| `public/` | App manifest, service worker and icons |
| `src/world.js` | Parchment texture painting and procedural county generation on real coastlines |
| `src/sim.js` | Characters, dynasties, succession, opinion, war, schemes, AI, events |
| `src/render.js` | Orthographic globe renderer, political overlay, camera |
| `src/ui.js` | HUD, character/province/war panels, modals, portraits and heraldry |
| `src/main.js` | Boot sequence |
