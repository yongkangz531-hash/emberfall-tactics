// Enemy decision-making. Each activation the AI scores every tile it can
// reach against every target it could strike from there, then picks the
// best expected outcome: kills first, then expected damage, with a pull
// toward cover, high ground and the nearest foe so the force advances
// instead of camping. Shamans keep their distance; wolves hunt in pairs.

import { inRange, living, manhattan, reachableTiles, terrainAt } from './board.js';
import { effectiveRange, forecast } from './combat.js';

function tileAppeal(state, unit, tile) {
  const ground = terrainAt(state, tile.x, tile.y);
  let score = ground.cover * 0.06 + ground.guard * 1.5 + ground.heal * 0.4;
  if (unit.range[1] >= 2 && state.map[tile.y][tile.x] === 'h') score += 3;
  if (unit.cls === 'wolf') {
    const partner = living(state, unit.side)
      .some((u) => u !== unit && u.cls === 'wolf' && manhattan(u, tile) === 1);
    if (partner) score += 4;
  }
  return score;
}

// Returns { tile, target|null, movedTiles } for this unit's activation.
export function chooseEnemyAction(state, unit) {
  const foes = living(state, 'player');
  const reach = reachableTiles(state, unit);
  let best = null;

  for (const node of reach.values()) {
    const movedTiles = Math.abs(node.x - unit.x) + Math.abs(node.y - unit.y);
    const range = effectiveRange(state, unit, node, movedTiles);
    let score = tileAppeal(state, unit, node) - node.cost * 0.15;
    // Advance: prefer tiles that close on the nearest foe.
    const nearest = Math.min(...foes.map((f) => manhattan(node, f)));
    score -= nearest * (unit.range[1] >= 2 ? 0.55 : 1.1);
    // Ranged units dislike standing next to a blade.
    if (unit.range[1] >= 2 && nearest === 1) score -= 6;

    let target = null;
    for (const foe of foes) {
      if (!inRange(unit, node, foe, range)) continue;
      const f = forecast(state, unit, node, foe, movedTiles);
      const expected = f.damage * (f.hit / 100);
      let value = expected * 2;
      if (f.damage >= foe.hp) value += 40 * (f.hit / 100); // secure the kill
      value += (1 - foe.hp / foe.maxHp) * 6;               // finish the wounded
      if (foe.cls === 'cleric' || foe.cls === 'mage') value += 4;
      if (!target || value > target.value) target = { foe, value };
    }
    if (target) score += target.value;
    if (!best || score > best.score) {
      best = { score, tile: { x: node.x, y: node.y }, node,
               target: target ? target.foe : null, movedTiles };
    }
  }
  return best;
}
