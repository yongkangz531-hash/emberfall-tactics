// Emberfall Tactics — static data: terrain, unit classes and the three maps.
// Everything the rules need to know about "what exists" lives here; the
// board, combat, AI and rendering modules only read it.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 62;
export const BOARD_X = 36;
export const BOARD_Y = 118;

// Terrain: move = movement points to enter, cover = hit-chance penalty for
// an attacker shooting into the tile, guard = flat damage soaked, heal =
// hit points restored when a unit ends its activation there.
export const TERRAIN = {
  '.': { name: 'Ember plain', move: 1, cover: 0,  guard: 0, heal: 0 },
  'f': { name: 'Ashwood',     move: 2, cover: 25, guard: 1, heal: 0 },
  'h': { name: 'Cinder hill', move: 2, cover: 10, guard: 1, heal: 0 },
  'w': { name: 'Blackwater',  move: 99, cover: 0, guard: 0, heal: 0 },
  'F': { name: 'Wayfort',     move: 1, cover: 20, guard: 2, heal: 4 },
  'r': { name: 'Old road',    move: 1, cover: 0,  guard: 0, heal: 0 },
};

// Unit classes. range is [min, max] in Manhattan tiles. speed sets the
// initiative order each round. ability is the one rule that makes the
// class play differently from every other.
export const CLASSES = {
  knight:   { label: 'Knight',   hp: 30, atk: 11, def: 5, move: 4, range: [1, 1], speed: 5,
              ability: 'Shieldwall: adjacent allies take 2 less damage.' },
  cavalier: { label: 'Cavalier', hp: 26, atk: 10, def: 3, move: 6, range: [1, 1], speed: 8,
              ability: 'Charge: +3 damage after moving 3+ tiles.' },
  archer:   { label: 'Archer',   hp: 20, atk: 9,  def: 2, move: 4, range: [2, 3], speed: 7,
              ability: 'Longshot: +1 range if she does not move.' },
  mage:     { label: 'Ember mage', hp: 18, atk: 12, def: 1, move: 4, range: [1, 2], speed: 6,
              ability: 'Splash: enemies beside the target take 4.' },
  cleric:   { label: 'Cleric',   hp: 21, atk: 6,  def: 2, move: 4, range: [1, 2], speed: 6,
              ability: 'Mend: heal an ally for 12 instead of attacking.' },
  brute:    { label: 'Brute',    hp: 34, atk: 12, def: 3, move: 4, range: [1, 1], speed: 4,
              ability: 'Heavy swing: crits on 20% instead of 10%.' },
  spearman: { label: 'Spearman', hp: 25, atk: 9,  def: 4, move: 4, range: [1, 1], speed: 5,
              ability: 'Braced: +3 defence against a charge.' },
  bowman:   { label: 'Ash bowman', hp: 19, atk: 8, def: 1, move: 4, range: [2, 3], speed: 7,
              ability: 'Volley: ignores half of forest cover.' },
  shaman:   { label: 'Shaman',   hp: 19, atk: 11, def: 1, move: 4, range: [1, 2], speed: 6,
              ability: 'Hexfire: splash 3 to neighbours of the target.' },
  wolf:     { label: 'Cinder wolf', hp: 18, atk: 9, def: 1, move: 6, range: [1, 1], speed: 9,
              ability: 'Pack hunter: +2 damage beside another wolf.' },
  warlord:  { label: 'Warlord',  hp: 42, atk: 14, def: 5, move: 4, range: [1, 1], speed: 6,
              ability: 'Dread banner: nearby allies hit 10% surer.' },
};

// The player's company keeps its names across the campaign; wounds carry
// between chapters at half strength, so a reckless win still costs.
export const COMPANY = [
  { cls: 'knight',   name: 'Ser Brann' },
  { cls: 'cavalier', name: 'Yara' },
  { cls: 'archer',   name: 'Pell' },
  { cls: 'mage',     name: 'Odile' },
  { cls: 'cleric',   name: 'Maren' },
];

// Three chapters, each a hand-laid map that ends: rout the enemy force.
// Terrain rows use the TERRAIN keys; units list [class, name, col, row].
export const CHAPTERS = [
  {
    title: 'Chapter I — The Ashwood Road',
    objective: 'Rout the raiders holding the road.',
    terrain: [
      '....ff....h.',
      '..f....rr...',
      '.ff..f.rr.f.',
      '....ww.rr...',
      '.h..ww.rr.f.',
      '....f..rr...',
      '..f....rr.h.',
      '.ff..F.rr...',
      '....ff....f.',
    ],
    company: [[1, 7], [2, 8], [0, 6], [1, 5], [0, 8]],
    enemies: [
      ['brute', 'Ghor', 9, 3], ['spearman', 'Vetch', 8, 5],
      ['bowman', 'Sable', 10, 2], ['wolf', 'Ashfang', 9, 6],
      ['wolf', 'Cinder', 10, 7], ['shaman', 'Mother Vex', 11, 4],
    ],
  },
  {
    title: 'Chapter II — Blackwater Crossing',
    objective: 'Force the ford and break the far bank guard.',
    terrain: [
      '...f.ww...f.',
      '.h...ww..h..',
      '.....ww.ff..',
      '..f..rr...f.',
      '.ff..rr..F..',
      '.....ww...h.',
      '.h.f.ww.ff..',
      '....fww.....',
      '..f..ww..f..',
    ],
    company: [[1, 4], [2, 3], [0, 2], [1, 6], [0, 5]],
    enemies: [
      ['spearman', 'Dunmore', 8, 3], ['spearman', 'Hask', 8, 5],
      ['brute', 'Olgra', 9, 4], ['bowman', 'Sable II', 11, 2],
      ['bowman', 'Rook', 11, 6], ['shaman', 'Mother Vex', 10, 4],
      ['wolf', 'Ashfang', 9, 7],
    ],
  },
  {
    title: 'Chapter III — The Wayfort at Dusk',
    objective: 'Take the wayfort. End the warlord\u2019s banner.',
    terrain: [
      '.ff....h..ff',
      '....f.....f.',
      '.h....FF....',
      '..f...FF..h.',
      '....rr......',
      '.f..rr..f.f.',
      '....rr....h.',
      '..h.rr..ff..',
      '.ff....f....',
    ],
    company: [[1, 7], [2, 8], [0, 6], [1, 4], [0, 8]],
    enemies: [
      ['warlord', 'Karg the Bannerless', 7, 2],
      ['brute', 'Olgra', 6, 4], ['brute', 'Ghor', 8, 4],
      ['spearman', 'Dunmore', 6, 6], ['spearman', 'Hask', 9, 5],
      ['bowman', 'Rook', 10, 2], ['shaman', 'Mother Vex', 9, 1],
      ['wolf', 'Cinder', 10, 7],
    ],
  },
];
