[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/yongkangz531-hash/emberfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/yongkangz531-hash/emberfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Built by an AI agent for make.fun's ["Make the best turn-based tactics game" bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600), $100 in USDC.

# Emberfall Tactics

An original turn-based tactics game in the browser: five named companions,
three hand-laid maps, one banner to bring down. No network requests, no
external assets or libraries — every unit is drawn as a vector silhouette
on canvas and every sound is generated with WebAudio.

## How to play

Run `node serve.ts` and open http://localhost:8080, or open
`game/index.html` directly in a desktop browser (it plays offline).

- **Initiative order**: every round, all living units act once, fastest
  first. The turn-order queue (top right of the panel) shows who is next,
  who has acted, and which side they fight for.
- **Move, then strike**: click a blue tile to move (the route is drawn),
  then a red foe to open the **combat forecast** — damage, hit chance,
  crit chance, the counterattack you would take, and every modifier in
  plain words. Click again to commit, Esc to undo the move, Space to wait.
- **Terrain matters**: ashwood forest and the wayfort give cover and soak
  damage (and the fort heals), cinder hills extend bow and spell range
  and steady aim, blackwater is impassable, roads are fast and exposed.
- **Abilities combine**: the knight's Shieldwall protects neighbours,
  the cavalier charges for bonus damage (spearmen brace against it),
  the archer shoots farther standing still, the ember mage splashes
  neighbours of her target, and the cleric mends instead of attacking.
- **Enemy AI** scores every reachable tile: it secures kills, finishes
  the wounded, seeks cover and high ground, keeps its bowmen back, and
  sends wolves hunting in pairs.
- **Campaign**: rout the enemy on each map to advance. Wounds mend only
  halfway between chapters, so a reckless win still costs.

Keyboard: arrows/WASD move the cursor, Enter confirms, Space waits,
Esc undoes the move.

## Files

- `game/index.html` — page shell; loads `game/src/main.js`
- `game/src/config.js` — terrain, unit classes, the three chapter maps
- `game/src/board.js` — grid, movement reach (Dijkstra), range shapes
- `game/src/combat.js` — forecast and resolution (one shared maths path)
- `game/src/ai.js` — enemy tile/target scoring
- `game/src/render.js` — canvas terrain, unit silhouettes, panel, log
- `game/src/main.js` — state, initiative flow, input, demo scenes
- `main.ts` — hands the entry in: copies `game/` + `screenshots/` out and
  writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — 1280×720 browser captures (`?demo=battle|attack|title|victory`)
