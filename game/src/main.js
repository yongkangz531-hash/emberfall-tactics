// Emberfall Tactics — game state and turn flow.
// Initiative order drives everything: each round every living unit acts
// once, fastest first. The player moves then strikes (with a forecast to
// confirm); enemies run the same move-then-strike through ai.js.

import { BOARD_X, BOARD_Y, CHAPTERS, CLASSES, COMPANY, TILE } from './config.js';
import { inRange, key, living, pathTo, reachableTiles, terrainAt, unitAt } from './board.js';
import {
  HEAL_AMOUNT, counterForecast, effectiveRange, forecast, makeRng, resolveStrike,
} from './combat.js';
import { chooseEnemyAction } from './ai.js';
import { BUTTONS, drawGame } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let nextId = 1;

const state = {
  phase: 'title', chapterIdx: 0, chapter: CHAPTERS[0], map: CHAPTERS[0].terrain,
  units: [], queue: [], activeId: null, round: 1, mode: 'move',
  reach: null, targets: [], preview: null, armedId: null,
  hover: null, hoverUnit: null, pathTiles: null, canUndo: false,
  origin: null, movedTiles: 0, log: [], floaters: [], banner: null,
  stats: { kills: 0, dealt: 0, healed: 0 }, carryHp: null,
  rng: makeRng((Date.now() % 2147483647) || 7),
};

const activeUnit = () => state.units.find((u) => u.id === state.activeId) || null;
const log = (line) => { state.log.push(line); if (state.log.length > 40) state.log.shift(); };
const floater = (unit, text, color, big) =>
  state.floaters.push({ x: unit.x, y: unit.y, text, color, big: !!big, t: performance.now() });
const banner = (text, sub) => { state.banner = { text, sub, t: performance.now() }; };

// --- tiny WebAudio cues, created on first interaction -------------------
let audio = null;
function beep(freq, dur, type, gain) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator(), amp = audio.createGain();
    osc.type = type || 'sine'; osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain || 0.05, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    osc.connect(amp).connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime + dur);
  } catch { /* sound is decoration; never break the game for it */ }
}
const sfx = {
  move: () => beep(320, 0.08, 'triangle'),
  select: () => beep(520, 0.07, 'triangle'),
  hit: () => { beep(150, 0.16, 'sawtooth', 0.07); },
  miss: () => beep(700, 0.12, 'sine', 0.03),
  heal: () => { beep(660, 0.14, 'sine'); setTimeout(() => beep(880, 0.16, 'sine'), 90); },
  win: () => [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, 0.22, 'triangle', 0.06), i * 130)),
};

// --- setup ---------------------------------------------------------------
function makeUnit(cls, name, side, x, y, hpOverride) {
  const base = CLASSES[cls];
  return {
    id: nextId++, cls, name, side, x, y,
    label: base.label, ability: base.ability,
    maxHp: base.hp, hp: hpOverride ? Math.min(base.hp, hpOverride) : base.hp,
    atk: base.atk, def: base.def, move: base.move,
    range: base.range, speed: base.speed, acted: false, lungeUntil: 0,
  };
}

function loadChapter(idx) {
  state.chapterIdx = idx;
  state.chapter = CHAPTERS[idx];
  state.map = state.chapter.terrain;
  state.units = [];
  state.chapter.company.forEach(([x, y], i) => {
    const member = COMPANY[i];
    const carried = state.carryHp ? state.carryHp[member.name] : null;
    state.units.push(makeUnit(member.cls, member.name, 'player', x, y, carried));
  });
  for (const [cls, name, x, y] of state.chapter.enemies) {
    state.units.push(makeUnit(cls, name, 'enemy', x, y));
  }
  state.round = 1;
  state.log = [];
  state.floaters = [];
  state.preview = null;
  state.armedId = null;
  log(state.chapter.title + ' — ' + state.chapter.objective);
  startRound(true);
}

function initiativeOrder() {
  return living(state)
    .sort((a, b) => b.speed - a.speed ||
      (a.side === b.side ? a.name.localeCompare(b.name) : a.side === 'player' ? -1 : 1))
    .map((u) => u.id);
}

function startRound(first) {
  for (const u of state.units) u.acted = false;
  state.queue = initiativeOrder();
  if (!first) {
    banner('ROUND ' + state.round, 'Initiative reshuffles by speed');
    log('— Round ' + state.round + ' —');
  }
  nextActivation();
}

function nextActivation() {
  state.preview = null;
  state.armedId = null;
  state.pathTiles = null;
  state.canUndo = false;
  if (checkEnd()) return;
  const nextIdInQueue = state.queue.find((id) => {
    const u = state.units.find((x) => x.id === id);
    return u && u.hp > 0 && !u.acted;
  });
  if (nextIdInQueue === undefined) {
    state.round += 1;
    startRound(false);
    return;
  }
  state.activeId = nextIdInQueue;
  const unit = activeUnit();
  state.origin = { x: unit.x, y: unit.y };
  state.movedTiles = 0;
  state.hover = { x: unit.x, y: unit.y };
  if (unit.side === 'player') {
    state.mode = 'move';
    state.reach = reachableTiles(state, unit);
    state.targets = [];
    log(unit.name + ' to act. Blue tiles are in reach.');
  } else {
    state.mode = 'enemy';
    state.reach = null;
    state.targets = [];
    if (state.phase === 'battle' && !state.demo) setTimeout(() => runEnemy(unit), 620);
  }
}

function checkEnd() {
  if (state.phase !== 'battle') return state.phase !== 'title';
  if (living(state, 'enemy').length === 0) {
    state.phase = state.chapterIdx >= CHAPTERS.length - 1 ? 'campaign' : 'victory';
    banner(state.phase === 'campaign' ? 'THE BANNER FALLS' : 'VICTORY',
      state.chapter.objective);
    sfx.win();
    return true;
  }
  if (living(state, 'player').length === 0) {
    state.phase = 'defeat';
    banner('THE COMPANY FALLS', 'The ash takes another company');
    return true;
  }
  return false;
}

function endActivation(unit) {
  const ground = terrainAt(state, unit.x, unit.y);
  if (ground.heal && unit.hp > 0 && unit.hp < unit.maxHp) {
    const healed = Math.min(ground.heal, unit.maxHp - unit.hp);
    unit.hp += healed;
    floater(unit, '+' + healed + ' fort', '#8ff0a8');
    log(unit.name + ' rests at the wayfort (+' + healed + ' HP).');
  }
  unit.acted = true;
  state.mode = 'anim';
  setTimeout(() => { if (state.phase === 'battle') nextActivation(); }, 340);
}

// --- player actions --------------------------------------------------------
function computeTargets(unit) {
  const range = effectiveRange(state, unit, unit, state.movedTiles);
  const targets = [];
  for (const foe of living(state, 'enemy')) {
    if (inRange(unit, unit, foe, range)) targets.push({ unit: foe, kind: 'attack' });
  }
  if (unit.cls === 'cleric') {
    for (const ally of living(state, 'player')) {
      if (ally !== unit && ally.hp < ally.maxHp && inRange(unit, unit, ally, range)) {
        targets.push({ unit: ally, kind: 'heal' });
      }
    }
  }
  return targets;
}

function previewFor(unit, target) {
  if (target.kind === 'heal') {
    return { attacker: unit, defender: target.unit,
             heal: Math.min(HEAL_AMOUNT, target.unit.maxHp - target.unit.hp) };
  }
  return {
    attacker: unit, defender: target.unit, heal: 0,
    forecast: forecast(state, unit, unit, target.unit, state.movedTiles),
    counter: counterForecast(state, target.unit, unit, unit),
  };
}

function moveActiveTo(node) {
  const unit = activeUnit();
  state.pathTiles = pathTo(node);
  state.movedTiles = state.pathTiles.length - 1;
  unit.x = node.x; unit.y = node.y;
  state.canUndo = true;
  state.mode = 'target';
  state.targets = computeTargets(unit);
  sfx.move();
  log(unit.name + ' moves to ' + terrainAt(state, unit.x, unit.y).name.toLowerCase() +
    (state.targets.length ? ' — pick a target.' : ' — no target in range; Wait to end.'));
}

function undoMove() {
  const unit = activeUnit();
  if (!unit || !state.canUndo) return;
  unit.x = state.origin.x; unit.y = state.origin.y;
  state.movedTiles = 0;
  state.canUndo = false;
  state.preview = null;
  state.armedId = null;
  state.pathTiles = null;
  state.mode = 'move';
  state.reach = reachableTiles(state, unit);
  state.targets = [];
  sfx.select();
}

function applyStrike(attacker, defender, movedTiles) {
  attacker.lungeUntil = performance.now() + 260;
  const result = resolveStrike(state, attacker, attacker, defender, movedTiles, state.rng);
  if (!result.hit) {
    floater(defender, 'MISS', '#d8d8e0', true);
    log(attacker.name + ' misses ' + defender.name + ' — ' + result.why + '.');
    sfx.miss();
    return result;
  }
  floater(defender, (result.crit ? 'CRIT ' : '') + '−' + result.damage,
    result.crit ? '#ffb347' : '#ff8a7a', result.crit);
  log(attacker.name + (result.crit ? ' crits ' : ' hits ') + defender.name +
    ' for ' + result.damage + (result.killed ? ' — down!' : ' (' + defender.hp + ' HP left).'));
  if (attacker.side === 'player') state.stats.dealt += result.damage;
  if (result.killed && defender.side === 'enemy') state.stats.kills += 1;
  for (const splash of result.splash) {
    floater(splash.unit, 'splash −' + splash.damage, '#ffb347');
    log('Ember splash catches ' + splash.unit.name + ' for ' + splash.damage + '.');
    if (splash.unit.hp <= 0 && splash.unit.side === 'enemy') state.stats.kills += 1;
  }
  sfx.hit();
  return result;
}

function applyCounter(defender, attacker) {
  const counter = counterForecast(state, defender, attacker, attacker);
  if (!counter || defender.hp <= 0) return;
  setTimeout(() => {
    if (attacker.hp <= 0) return;
    defender.lungeUntil = performance.now() + 260;
    if (state.rng() * 100 < counter.hit) {
      attacker.hp = Math.max(0, attacker.hp - counter.damage);
      floater(attacker, 'counter −' + counter.damage, '#ff8a7a');
      log(defender.name + ' counters ' + attacker.name + ' for ' + counter.damage + '.');
      if (attacker.hp <= 0) log(attacker.name + ' is down!');
      sfx.hit();
    } else {
      floater(attacker, 'counter MISS', '#d8d8e0');
      log(defender.name + '\u2019s counter swings wide.');
      sfx.miss();
    }
    checkEnd();
  }, 420);
}

function confirmTarget(target) {
  const unit = activeUnit();
  state.mode = 'anim';
  state.preview = null;
  state.armedId = null;
  if (target.kind === 'heal') {
    const healed = Math.min(HEAL_AMOUNT, target.unit.maxHp - target.unit.hp);
    target.unit.hp += healed;
    state.stats.healed += healed;
    floater(target.unit, '+' + healed + ' HP', '#8ff0a8', true);
    log(unit.name + ' mends ' + target.unit.name + ' (+' + healed + ' HP).');
    sfx.heal();
  } else {
    applyStrike(unit, target.unit, state.movedTiles);
    applyCounter(target.unit, unit);
  }
  setTimeout(() => { if (!checkEnd()) endActivation(unit); }, 760);
}

function runEnemy(unit) {
  if (state.phase !== 'battle' || unit.hp <= 0) return;
  const plan = chooseEnemyAction(state, unit);
  if (!plan) { endActivation(unit); return; }
  state.pathTiles = pathTo(plan.node);
  unit.x = plan.tile.x; unit.y = plan.tile.y;
  log(unit.name + ' advances' + (plan.target ? ' on ' + plan.target.name + '.' : '.'));
  sfx.move();
  setTimeout(() => {
    if (state.phase !== 'battle') return;
    if (plan.target && plan.target.hp > 0) {
      applyStrike(unit, plan.target, plan.movedTiles);
      applyCounter(plan.target, unit);
    }
    setTimeout(() => { if (!checkEnd()) endActivation(unit); }, 760);
  }, 480);
}

// --- input -----------------------------------------------------------------
function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (1280 / rect.width);
  const py = (event.clientY - rect.top) * (720 / rect.height);
  return { px, py,
           x: Math.floor((px - BOARD_X) / TILE),
           y: Math.floor((py - BOARD_Y) / TILE) };
}

function advanceScreen() {
  if (state.phase === 'title') {
    state.phase = 'battle';
    state.carryHp = null;
    state.stats = { kills: 0, dealt: 0, healed: 0 };
    loadChapter(0);
    banner('CHAPTER I', state.chapter.objective);
  } else if (state.phase === 'victory') {
    state.carryHp = {};
    for (const u of state.units.filter((x) => x.side === 'player')) {
      const mended = u.hp <= 0 ? Math.ceil(u.maxHp / 2)
        : u.hp + Math.ceil((u.maxHp - u.hp) / 2);
      state.carryHp[u.name] = mended;
    }
    state.phase = 'battle';
    loadChapter(state.chapterIdx + 1);
    banner('CHAPTER ' + ['I', 'II', 'III'][state.chapterIdx], state.chapter.objective);
  } else if (state.phase === 'defeat' || state.phase === 'campaign') {
    state.phase = 'title';
    state.carryHp = null;
    loadChapter(0);
  }
}

function clickTile(x, y) {
  if (state.phase !== 'battle') { advanceScreen(); return; }
  const unit = activeUnit();
  if (!unit || unit.side !== 'player') return;
  if (state.mode === 'move' && state.reach) {
    const node = state.reach.get(key(x, y));
    if (node) { moveActiveTo(node); return; }
  }
  if (state.mode === 'target') {
    const target = state.targets.find((t) => t.unit.x === x && t.unit.y === y);
    if (target) {
      if (state.armedId === target.unit.id) confirmTarget(target);
      else {
        state.armedId = target.unit.id;
        state.preview = previewFor(unit, target);
        sfx.select();
      }
      return;
    }
    state.armedId = null;
    state.preview = null;
  }
}

canvas.addEventListener('mousemove', (event) => {
  const { x, y } = tileFromEvent(event);
  if (x < 0 || y < 0 || x > 11 || y > 8) return;
  state.hover = { x, y };
  state.hoverUnit = unitAt(state, x, y);
  const unit = activeUnit();
  if (state.phase === 'battle' && unit && unit.side === 'player') {
    if (state.mode === 'move' && state.reach) {
      const node = state.reach.get(key(x, y));
      state.pathTiles = node ? pathTo(node) : null;
    } else if (state.mode === 'target' && !state.armedId) {
      const target = state.targets.find((t) => t.unit.x === x && t.unit.y === y);
      state.preview = target ? previewFor(unit, target) : null;
    }
  }
});

canvas.addEventListener('click', (event) => {
  canvas.focus();
  const { px, py, x, y } = tileFromEvent(event);
  if (state.phase === 'battle') {
    const button = BUTTONS.find((b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
    if (button) {
      const unit = activeUnit();
      if (button.id === 'wait' && unit && unit.side === 'player' &&
          (state.mode === 'move' || state.mode === 'target')) {
        log(unit.name + ' waits.');
        state.preview = null;
        endActivation(unit);
      } else if (button.id === 'back') undoMove();
      return;
    }
  }
  if (x >= 0 && y >= 0 && x <= 11 && y <= 8) clickTile(x, y);
  else if (state.phase !== 'battle') advanceScreen();
});

canvas.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) event.preventDefault();
  if (state.phase !== 'battle') {
    if (k === 'enter' || k === ' ') advanceScreen();
    return;
  }
  const hover = state.hover || { x: 0, y: 0 };
  if (k === 'arrowup' || k === 'w') hover.y = Math.max(0, hover.y - 1);
  else if (k === 'arrowdown' || k === 's') hover.y = Math.min(8, hover.y + 1);
  else if (k === 'arrowleft' || k === 'a') hover.x = Math.max(0, hover.x - 1);
  else if (k === 'arrowright' || k === 'd') hover.x = Math.min(11, hover.x + 1);
  else if (k === 'enter') { clickTile(hover.x, hover.y); return; }
  else if (k === ' ') {
    const unit = activeUnit();
    if (unit && unit.side === 'player' && (state.mode === 'move' || state.mode === 'target')) {
      log(unit.name + ' waits.');
      state.preview = null;
      endActivation(unit);
    }
    return;
  } else if (k === 'escape') { undoMove(); return; }
  else return;
  state.hover = hover;
  state.hoverUnit = unitAt(state, hover.x, hover.y);
  const unit = activeUnit();
  if (unit && unit.side === 'player' && state.mode === 'move' && state.reach) {
    const node = state.reach.get(key(hover.x, hover.y));
    state.pathTiles = node ? pathTo(node) : null;
  }
});

function fitCanvas() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.style.width = Math.floor(1280 * scale) + 'px';
  canvas.style.height = Math.floor(720 * scale) + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// --- deterministic demo scenes for screenshots ------------------------------
function demoScene(name) {
  state.demo = true;
  state.rng = makeRng(20261214);
  if (name === 'title') { state.phase = 'title'; loadChapter(0); return; }
  state.phase = 'battle';
  if (name === 'battle') {
    loadChapter(0);
    const byName = (n) => state.units.find((u) => u.name === n);
    // Mid-battle on the road: Yara the cavalier is choosing her charge,
    // blue reach tiles and the walked route showing.
    const yara = byName('Yara'); yara.x = 6; yara.y = 6; yara.hp = 22;
    byName('Ser Brann').x = 6; byName('Ser Brann').y = 5;
    byName('Pell').x = 4; byName('Pell').y = 6; byName('Pell').hp = 17;
    byName('Odile').x = 5; byName('Odile').y = 7;
    byName('Maren').x = 4; byName('Maren').y = 7;
    byName('Ghor').x = 8; byName('Ghor').y = 3; byName('Ghor').hp = 26;
    byName('Sable').x = 9; byName('Sable').y = 4; byName('Sable').hp = 13;
    byName('Ashfang').x = 9; byName('Ashfang').y = 6; byName('Ashfang').hp = 11;
    byName('Vetch').x = 8; byName('Vetch').y = 5;
    state.round = 2;
    state.queue = initiativeOrder();
    for (const u of state.units) u.acted = ['Ashfang', 'Cinder'].includes(u.name);
    state.activeId = yara.id;
    state.origin = { x: 6, y: 6 };
    state.movedTiles = 0;
    state.mode = 'move';
    state.canUndo = false;
    state.reach = reachableTiles(state, yara);
    const chargeTile = state.reach.get(key(8, 6));
    if (chargeTile) state.pathTiles = pathTo(chargeTile);
    state.hover = { x: 8, y: 6 };
    state.hoverUnit = yara;
    state.log = [
      'Chapter I \u2014 rout the raiders holding the road.',
      'Pell’s arrow wounds Sable for 7.',
      'Sable misses Ser Brann \u2014 the ashwood cover.',
      'Yara lines up a charge: 3+ tiles means +3 damage.',
    ];
  } else if (name === 'attack') {
    loadChapter(1);
    const byName = (n) => state.units.find((u) => u.name === n);
    const odile = byName('Odile'); odile.x = 6; odile.y = 4;
    byName('Ser Brann').x = 7; byName('Ser Brann').y = 4; byName('Ser Brann').hp = 19;
    byName('Yara').x = 4; byName('Yara').y = 2;
    byName('Pell').x = 4; byName('Pell').y = 6;
    byName('Maren').x = 4; byName('Maren').y = 5; byName('Maren').hp = 14;
    byName('Olgra').x = 8; byName('Olgra').y = 4; byName('Olgra').hp = 15;
    byName('Dunmore').x = 8; byName('Dunmore').y = 3; byName('Dunmore').hp = 20;
    byName('Hask').x = 8; byName('Hask').y = 5;
    state.round = 3;
    state.queue = initiativeOrder();
    state.activeId = odile.id;
    state.origin = { x: 5, y: 4 };
    state.movedTiles = 1;
    state.mode = 'target';
    state.canUndo = true;
    state.targets = computeTargets(odile);
    const olgra = state.targets.find((t) => t.unit.name === 'Olgra');
    if (olgra) { state.preview = previewFor(odile, olgra); state.armedId = olgra.unit.id; }
    state.hover = { x: 8, y: 4 };
    state.hoverUnit = byName('Olgra');
    floater(byName('Ser Brann'), 'counter −4', '#ff8a7a');
    floater(byName('Maren'), '+12 HP', '#8ff0a8');
    state.log = [
      'Chapter II — force the ford, break the far bank.',
      'Maren mends herself at the wayfort edge (+12 HP).',
      'Olgra hits Ser Brann for 7; he counters for 4.',
      'Odile readies ember splash — it will catch the spearmen too.',
    ];
  } else if (name === 'victory') {
    loadChapter(2);
    for (const u of state.units) {
      if (u.side === 'enemy') u.hp = 0;
      if (u.side === 'player') u.hp = Math.ceil(u.maxHp * 0.7);
    }
    state.round = 6;
    state.stats = { kills: 8, dealt: 121, healed: 24 };
    state.phase = 'campaign';
    state.log = ['Karg the Bannerless is down. The wayfort is yours.'];
  }
}

const demo = new URLSearchParams(window.location.search).get('demo');
if (demo) demoScene(demo);
else { state.phase = 'title'; loadChapter(0); state.phase = 'title'; }

function frame(now) {
  state.floaters = state.floaters.filter((f) => now - f.t < 1400);
  drawGame(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
canvas.focus();
