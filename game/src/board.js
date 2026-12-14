// Board geometry: tiles, terrain lookup, movement reach (Dijkstra over
// terrain costs) and weapon-range shapes. Pure functions over the state;
// nothing here draws or mutates.

import { COLS, ROWS, TERRAIN } from './config.js';

export const key = (x, y) => x + ',' + y;
export const inside = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(state, x, y) {
  return TERRAIN[state.map[y][x]] || TERRAIN['.'];
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

export function living(state, side) {
  return state.units.filter((u) => u.hp > 0 && (!side || u.side === side));
}

// Every tile the unit can end its move on, with the cheapest path cost and
// a parent pointer so the UI can draw the route it would walk. Enemies
// block passage; allies can be passed through but not stopped on.
export function reachableTiles(state, unit) {
  const best = new Map();
  const queue = [{ x: unit.x, y: unit.y, cost: 0, from: null }];
  best.set(key(unit.x, unit.y), queue[0]);
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inside(x, y)) continue;
      const step = terrainAt(state, x, y).move;
      if (step > 50) continue; // blackwater
      const occupant = unitAt(state, x, y);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > unit.move) continue;
      const seen = best.get(key(x, y));
      if (seen && seen.cost <= cost) continue;
      const node = { x, y, cost, from: cur };
      best.set(key(x, y), node);
      queue.push(node);
    }
  }
  // Stopping tiles: unoccupied, plus the unit's own start (stay put).
  const stops = new Map();
  for (const node of best.values()) {
    const occupant = unitAt(state, node.x, node.y);
    if (!occupant || occupant === unit) stops.set(key(node.x, node.y), node);
  }
  return stops;
}

// The walked route to a reachable node, start tile first.
export function pathTo(node) {
  const path = [];
  for (let n = node; n; n = n.from) path.unshift({ x: n.x, y: n.y });
  return path;
}

// Tiles a weapon with [min, max] range threatens from (x, y).
export function rangeTiles(x, y, range) {
  const tiles = [];
  for (let dy = -range[1]; dy <= range[1]; dy++) {
    for (let dx = -range[1]; dx <= range[1]; dx++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d < range[0] || d > range[1]) continue;
      if (inside(x + dx, y + dy)) tiles.push({ x: x + dx, y: y + dy });
    }
  }
  return tiles;
}

export function inRange(attacker, from, target, range) {
  const d = Math.abs(from.x - target.x) + Math.abs(from.y - target.y);
  return d >= range[0] && d <= range[1];
}

// Tiles beside a position (for splash, shieldwall and pack bonuses).
export function neighbours(x, y) {
  return [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
    .filter((t) => inside(t.x, t.y));
}
