// Combat maths: the forecast the player reads before committing, and the
// resolution that rolls it. The forecast and the roll share one function
// so the preview can never lie about the numbers, only about the dice.

import { living, manhattan, neighbours, terrainAt, unitAt } from './board.js';

// A small seeded RNG so demo scenes and replays are deterministic.
export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Effective weapon range from a tile: hills extend bows and spells by one,
// and an archer who holds still shoots one tile farther (Longshot).
export function effectiveRange(state, unit, from, movedTiles) {
  const [lo, hi] = unit.range;
  let reach = hi;
  if (hi >= 2 && state.map[from.y][from.x] === 'h') reach += 1;
  if (unit.cls === 'archer' && movedTiles === 0) reach += 1;
  return [lo, reach];
}

function shieldwallBonus(state, defender) {
  return neighbours(defender.x, defender.y).some((t) => {
    const ally = unitAt(state, t.x, t.y);
    return ally && ally.side === defender.side && ally.cls === 'knight';
  }) ? 2 : 0;
}

function packBonus(state, attacker) {
  if (attacker.cls !== 'wolf') return 0;
  return neighbours(attacker.x, attacker.y).some((t) => {
    const ally = unitAt(state, t.x, t.y);
    return ally && ally !== attacker && ally.side === attacker.side && ally.cls === 'wolf';
  }) ? 2 : 0;
}

function bannerBonus(state, attacker) {
  return living(state, attacker.side).some(
    (u) => u.cls === 'warlord' && manhattan(u, attacker) <= 2) ? 10 : 0;
}

// The full preview of one strike: damage, hit chance, crit chance, and a
// plain-words list of every modifier so the player learns why a shot
// might miss before taking it.
export function forecast(state, attacker, from, defender, movedTiles) {
  const ground = terrainAt(state, defender.x, defender.y);
  const notes = [];
  let damage = attacker.atk - defender.def;
  let hit = 92;

  if (ground.guard) { damage -= ground.guard; notes.push(ground.name + ' soaks ' + ground.guard); }
  let cover = ground.cover;
  if (attacker.cls === 'bowman' && cover) { cover = Math.floor(cover / 2); notes.push('Volley halves cover'); }
  if (cover) { hit -= cover; notes.push(ground.name + ' cover −' + cover + '% to hit'); }
  if (attacker.cls === 'cavalier' && movedTiles >= 3) {
    damage += 3; notes.push('Charge +3');
    if (defender.cls === 'spearman') { damage -= 3; notes.push('Braced spear cancels the charge'); }
  }
  const pack = packBonus(state, attacker);
  if (pack) { damage += pack; notes.push('Pack hunter +' + pack); }
  const wall = shieldwallBonus(state, defender);
  if (wall) { damage -= wall; notes.push('Shieldwall −' + wall); }
  const banner = bannerBonus(state, attacker);
  if (banner) { hit += banner; notes.push('Dread banner +' + banner + '% to hit'); }
  if (state.map[from.y][from.x] === 'h' && attacker.range[1] >= 2) {
    hit += 8; notes.push('High ground +8% to hit');
  }

  return {
    damage: Math.max(1, damage),
    hit: Math.max(35, Math.min(100, hit)),
    crit: attacker.cls === 'brute' ? 20 : 10,
    notes,
  };
}

// Roll one strike. Returns events for the renderer/log: hit or miss (with
// the reason), crit, damage dealt, splash victims and whether it killed.
export function resolveStrike(state, attacker, from, defender, movedTiles, rng) {
  const f = forecast(state, attacker, from, defender, movedTiles);
  const roll = Math.floor(rng() * 100);
  if (roll >= f.hit) {
    const cover = terrainAt(state, defender.x, defender.y);
    return { hit: false, damage: 0, crit: false, splash: [],
             why: cover.cover ? 'the ' + cover.name.toLowerCase() + ' cover' : 'a sidestep' };
  }
  const crit = rng() * 100 < f.crit;
  const damage = crit ? Math.ceil(f.damage * 1.6) : f.damage;
  defender.hp = Math.max(0, defender.hp - damage);
  const splash = [];
  const splashAmount = attacker.cls === 'mage' ? 4 : attacker.cls === 'shaman' ? 3 : 0;
  if (splashAmount) {
    for (const t of neighbours(defender.x, defender.y)) {
      const bystander = unitAt(state, t.x, t.y);
      if (bystander && bystander.side !== attacker.side) {
        bystander.hp = Math.max(0, bystander.hp - splashAmount);
        splash.push({ unit: bystander, damage: splashAmount });
      }
    }
  }
  return { hit: true, damage, crit, splash, killed: defender.hp <= 0 };
}

// A counterattack is a strike at half strength, only if the defender
// survived and the attacker stands inside the defender's own range.
export function counterForecast(state, defender, attacker, attackerFrom) {
  const range = effectiveRange(state, defender, defender, 0);
  const d = manhattan(defender, attackerFrom);
  if (d < range[0] || d > range[1]) return null;
  const f = forecast(state, defender, defender, attacker, 0);
  return { damage: Math.max(1, Math.floor(f.damage / 2)), hit: f.hit, crit: f.crit };
}

export const HEAL_AMOUNT = 12;
