// All drawing. The board is canvas-painted terrain and vector unit
// silhouettes (each class readable by shape, not just colour); the side
// panel carries the turn-order queue, the active unit's card, the combat
// forecast and the battle log, so a screenshot shows the whole game.

import { BOARD_X, BOARD_Y, COLS, ROWS, TILE } from './config.js';
import { key, terrainAt } from './board.js';

export const PANEL_X = 812;
export const BUTTONS = [
  { id: 'wait', label: 'Wait  (Space)', x: PANEL_X + 18, y: 640, w: 196, h: 44 },
  { id: 'back', label: 'Undo move  (Esc)', x: PANEL_X + 228, y: 640, w: 196, h: 44 },
];

const INK = '#f3e7d3';
const DIM = '#c9b299';
const GOLD = '#e8b34b';

export const tileCenter = (x, y) => ({
  px: BOARD_X + x * TILE + TILE / 2,
  py: BOARD_Y + y * TILE + TILE / 2,
});

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Deterministic per-tile jitter so terrain texture never flickers.
function jitter(x, y, salt) {
  let n = (x * 374761393 + y * 668265263 + salt * 1274126177) >>> 0;
  n = (n ^ (n >> 13)) * 1274126177 >>> 0;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function drawTerrainTile(ctx, state, x, y) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const kind = state.map[y][x];
  const base = { '.': '#7d8f57', f: '#4c6b45', h: '#9a7d4f', w: '#2e5d73',
                 F: '#8d8578', r: '#b39b6d' }[kind];
  ctx.fillStyle = base;
  ctx.fillRect(px, py, TILE, TILE);
  // Mottle every tile so the grid reads as ground, not graph paper.
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = jitter(x, y, i) > 0.5 ? 'rgba(255,240,200,0.07)' : 'rgba(20,30,15,0.10)';
    ctx.beginPath();
    ctx.ellipse(px + 8 + jitter(x, y, i + 9) * (TILE - 16),
                py + 8 + jitter(x, y, i + 20) * (TILE - 16),
                7 + jitter(x, y, i + 30) * 9, 4 + jitter(x, y, i + 40) * 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (kind === 'f') {
    for (const [ox, oy, s] of [[18, 38, 1], [40, 30, 1.25], [30, 48, 0.85]]) {
      ctx.fillStyle = '#5a3d26';
      ctx.fillRect(px + ox - 2, py + oy, 4, 9);
      ctx.fillStyle = '#2f5230';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - 24 * s);
      ctx.lineTo(px + ox - 12 * s, py + oy + 2);
      ctx.lineTo(px + ox + 12 * s, py + oy + 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3d6b3c';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - 24 * s);
      ctx.lineTo(px + ox - 7 * s, py + oy - 4);
      ctx.lineTo(px + ox + 7 * s, py + oy - 4);
      ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'h') {
    ctx.fillStyle = '#7d6238';
    ctx.beginPath();
    ctx.moveTo(px + 6, py + TILE - 10);
    ctx.lineTo(px + 26, py + 14);
    ctx.lineTo(px + 40, py + 30);
    ctx.lineTo(px + TILE - 6, py + TILE - 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9a86a';
    ctx.beginPath();
    ctx.moveTo(px + 26, py + 14); ctx.lineTo(px + 20, py + 26);
    ctx.lineTo(px + 33, py + 26); ctx.closePath(); ctx.fill();
  } else if (kind === 'w') {
    ctx.strokeStyle = 'rgba(190,230,240,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 16 + jitter(x, y, i) * 5;
      ctx.beginPath();
      ctx.moveTo(px + 6, wy);
      ctx.quadraticCurveTo(px + 20, wy - 5, px + 32, wy);
      ctx.quadraticCurveTo(px + 44, wy + 5, px + TILE - 6, wy);
      ctx.stroke();
    }
  } else if (kind === 'F') {
    ctx.fillStyle = '#6f675c';
    ctx.fillRect(px + 10, py + 16, TILE - 20, TILE - 24);
    ctx.fillStyle = '#8d8578';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 10 + i * 11, py + 8, 7, 10);
    ctx.fillStyle = '#4a4238';
    ctx.fillRect(px + 25, py + 32, 12, 20);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(px + 31, py + 8); ctx.lineTo(px + 31, py - 2);
    ctx.lineTo(px + 43, py + 3); ctx.lineTo(px + 31, py + 8);
    ctx.fill();
  } else if (kind === 'r') {
    ctx.fillStyle = 'rgba(90,70,45,0.35)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(px + 10 + jitter(x, y, i) * 42, py + 10 + jitter(x, y, i + 5) * 42,
                  5, 3, jitter(x, y, i) * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(30,25,18,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// One silhouette per class: shield, lance, bow, pointed hat, cross, axe,
// spear, mask, wolf, horned helm — distinct before colour is even read.
function drawUnitFigure(ctx, unit, px, py, scale) {
  const s = scale;
  const foe = unit.side === 'enemy';
  const cloth = foe ? '#8e3b34' : '#33608c';
  const clothDark = foe ? '#64251f' : '#23466a';
  const skin = '#e8bd93';
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(s, s);
  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(0, 20, 17, 6, 0, 0, Math.PI * 2); ctx.fill();

  if (unit.cls === 'wolf') {
    ctx.fillStyle = '#5b4a3f';
    ctx.beginPath(); ctx.ellipse(0, 8, 19, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(17, 0, 9, 7, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-14, 12, 5, 11); ctx.fillRect(9, 12, 5, 11);
    ctx.strokeStyle = '#5b4a3f'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-18, 4); ctx.quadraticCurveTo(-27, -4, -24, -13); ctx.stroke();
    ctx.fillStyle = '#3d2f27';
    ctx.beginPath(); ctx.moveTo(11, -8); ctx.lineTo(14, -17); ctx.lineTo(18, -8); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(19, -2, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(23, 3); ctx.lineTo(25, 8); ctx.lineTo(20, 5); ctx.fill();
    ctx.restore();
    return;
  }
  if (unit.cls === 'cavalier') {
    // Horse first, rider above it.
    ctx.fillStyle = '#7a5a3e';
    ctx.beginPath(); ctx.ellipse(0, 10, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(18, -2, 10, 6, -0.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-15, 15, 5, 10); ctx.fillRect(11, 15, 5, 10);
    ctx.strokeStyle = '#4c3623'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-19, 6); ctx.quadraticCurveTo(-26, 14, -23, 22); ctx.stroke();
    ctx.fillStyle = cloth;
    ctx.fillRect(-6, -16, 12, 18);
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(0, -21, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d8d8e0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(8, -8); ctx.lineTo(28, -22); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.moveTo(28, -22); ctx.lineTo(20, -21); ctx.lineTo(25, -15); ctx.fill();
    ctx.restore();
    return;
  }

  // Cloak / robe body
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(-11, 21); ctx.lineTo(-8, -6); ctx.lineTo(8, -6); ctx.lineTo(11, 21);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = clothDark;
  ctx.fillRect(-11, 15, 22, 6);
  // Head
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(0, -13, 7.5, 0, Math.PI * 2); ctx.fill();

  const steel = '#cfd4dc';
  if (unit.cls === 'knight' || unit.cls === 'warlord') {
    ctx.fillStyle = steel;
    ctx.beginPath(); ctx.arc(0, -15, 8, Math.PI, 0); ctx.fill();
    ctx.fillRect(-8, -15, 16, 3);
    if (unit.cls === 'warlord') {
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-7, -19); ctx.quadraticCurveTo(-16, -24, -15, -31); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(7, -19); ctx.quadraticCurveTo(16, -24, 15, -31); ctx.stroke();
    } else {
      ctx.fillStyle = '#c94f4f';
      ctx.fillRect(-2, -27, 4, 9);
    }
    // Shield with ember sigil
    ctx.fillStyle = foe ? '#5e2a24' : '#274b73';
    ctx.beginPath();
    ctx.moveTo(-19, -6); ctx.lineTo(-6, -6); ctx.lineTo(-6, 8);
    ctx.quadraticCurveTo(-12, 17, -19, 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath(); ctx.arc(-12.5, 2, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = steel; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(11, 4); ctx.lineTo(21, -14); ctx.stroke();
  } else if (unit.cls === 'archer' || unit.cls === 'bowman') {
    ctx.fillStyle = foe ? '#4a2e28' : '#3d6b3c';
    ctx.beginPath(); ctx.arc(0, -15, 8.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(13, -2, 16, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#eee6d0'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(13 + 16 * Math.cos(-1.25), -2 + 16 * Math.sin(-1.25));
    ctx.lineTo(13 + 16 * Math.cos(1.25), -2 + 16 * Math.sin(1.25));
    ctx.stroke();
    ctx.strokeStyle = '#d8c9a0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(2, -2); ctx.lineTo(24, -2); ctx.stroke();
  } else if (unit.cls === 'mage' || unit.cls === 'shaman') {
    ctx.fillStyle = unit.cls === 'mage' ? '#5b3a8c' : '#3f5a3a';
    ctx.beginPath();
    ctx.moveTo(-10, -17); ctx.lineTo(3, -38); ctx.lineTo(11, -17);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(-12, -19, 24, 4);
    ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(13, 16); ctx.lineTo(17, -22); ctx.stroke();
    ctx.fillStyle = unit.cls === 'mage' ? '#ff9a3c' : '#9fe870';
    ctx.beginPath(); ctx.arc(17, -25, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,150,0.85)';
    ctx.beginPath(); ctx.arc(17, -25, 2.2, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'cleric') {
    ctx.fillStyle = '#f0e6d2';
    ctx.beginPath(); ctx.arc(0, -14, 9, Math.PI, 0); ctx.fill();
    ctx.fillRect(-9, -14, 4, 14); ctx.fillRect(5, -14, 4, 14);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(14, -20); ctx.lineTo(14, 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -13); ctx.lineTo(20, -13); ctx.stroke();
  } else if (unit.cls === 'brute') {
    ctx.fillStyle = '#4c3623';
    ctx.beginPath(); ctx.arc(0, -16, 8.5, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(10, 8); ctx.lineTo(18, -18); ctx.stroke();
    ctx.fillStyle = steel;
    ctx.beginPath();
    ctx.moveTo(18, -20); ctx.quadraticCurveTo(31, -16, 28, -2);
    ctx.quadraticCurveTo(22, -7, 17, -6); ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'spearman') {
    ctx.fillStyle = steel;
    ctx.beginPath(); ctx.arc(0, -15, 8, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(13, 18); ctx.lineTo(13, -26); ctx.stroke();
    ctx.fillStyle = steel;
    ctx.beginPath(); ctx.moveTo(13, -34); ctx.lineTo(9, -24); ctx.lineTo(17, -24); ctx.fill();
    ctx.fillStyle = '#5e2a24';
    ctx.beginPath(); ctx.arc(-11, 4, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.4; ctx.stroke();
  }
  ctx.restore();
}

function drawUnit(ctx, state, unit, now) {
  const { px, py } = tileCenter(unit.x, unit.y);
  const bob = unit.id === state.activeId ? Math.sin(now / 260) * 2.2 : 0;
  const lunge = unit.lungeUntil && now < unit.lungeUntil ? 5 : 0;
  const dir = unit.side === 'player' ? 1 : -1;
  if (unit.id === state.activeId) {
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(px, py + 22, 24, 9, 0, 0, Math.PI * 2); ctx.stroke();
  }
  drawUnitFigure(ctx, unit, px + lunge * dir, py - 4 + bob, 1);
  // Side pennant + HP bar: allegiance and health at a glance.
  ctx.fillStyle = unit.side === 'player' ? '#4f9be0' : '#e05a4f';
  ctx.beginPath();
  ctx.moveTo(px - 24, py - 30); ctx.lineTo(px - 24, py - 18); ctx.lineTo(px - 13, py - 24);
  ctx.closePath(); ctx.fill();
  const w = 44, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(10,8,6,0.72)';
  ctx.fillRect(px - w / 2, py + 24, w, 7);
  ctx.fillStyle = frac > 0.5 ? '#7fc75a' : frac > 0.25 ? '#e8b34b' : '#e05a4f';
  ctx.fillRect(px - w / 2 + 1, py + 25, (w - 2) * frac, 5);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(unit.hp + '/' + unit.maxHp, px, py + 41);
  if (unit.acted && unit.id !== state.activeId) {
    ctx.fillStyle = 'rgba(20,16,12,0.38)';
    ctx.fillRect(px - TILE / 2, py - TILE / 2, TILE, TILE);
    ctx.fillStyle = INK;
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText('✓', px + 20, py - 18);
  }
}

function drawOverlays(ctx, state, now) {
  const active = state.units.find((u) => u.id === state.activeId);
  if (state.mode === 'move' && state.reach) {
    for (const node of state.reach.values()) {
      const px = BOARD_X + node.x * TILE, py = BOARD_Y + node.y * TILE;
      ctx.fillStyle = 'rgba(90,170,255,0.34)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160,215,255,0.8)';
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
    }
  }
  if (state.mode === 'target') {
    for (const t of state.targets) {
      const px = BOARD_X + t.unit.x * TILE, py = BOARD_Y + t.unit.y * TILE;
      const pulse = 0.30 + 0.14 * Math.sin(now / 180);
      ctx.fillStyle = t.kind === 'heal'
        ? 'rgba(110,230,140,' + pulse + ')' : 'rgba(240,70,55,' + pulse + ')';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = t.kind === 'heal' ? '#8ff0a8' : '#ff8a7a';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 15px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(t.kind === 'heal' ? '✚' : '⚔', px + TILE / 2, py + 17);
    }
  }
  if (state.pathTiles && state.pathTiles.length > 1) {
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 4; ctx.lineJoin = 'round';
    ctx.beginPath();
    state.pathTiles.forEach((t, i) => {
      const { px, py } = tileCenter(t.x, t.y);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    const last = state.pathTiles[state.pathTiles.length - 1];
    const { px, py } = tileCenter(last.x, last.y);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill();
  }
  if (state.hover && state.phase === 'battle') {
    const px = BOARD_X + state.hover.x * TILE, py = BOARD_Y + state.hover.y * TILE;
    ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 2.5;
    ctx.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
  }
  if (active && state.mode === 'target') {
    const { px, py } = tileCenter(active.x, active.y);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
    ctx.strokeRect(px - TILE / 2 + 2, py - TILE / 2 + 2, TILE - 4, TILE - 4);
  }
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy); line = word; yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy + lineHeight;
}

function drawPanel(ctx, state) {
  ctx.fillStyle = 'rgba(34,22,38,0.96)';
  roundRect(ctx, PANEL_X, 96, 440, 600, 14); ctx.fill();
  ctx.strokeStyle = '#6b4a63'; ctx.lineWidth = 1.5; ctx.stroke();

  // Turn-order queue: every living unit in initiative order, active lit.
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('TURN ORDER — ROUND ' + state.round, PANEL_X + 18, 124);
  const queue = state.queue
    .map((id) => state.units.find((u) => u.id === id))
    .filter((u) => u && u.hp > 0);
  queue.forEach((unit, i) => {
    const x = PANEL_X + 18 + (i % 7) * 59;
    const y = 136 + Math.floor(i / 7) * 62;
    const isActive = unit.id === state.activeId;
    ctx.fillStyle = isActive ? '#5a3d1e' : unit.acted ? '#2b2030' : '#3a2a40';
    roundRect(ctx, x, y, 52, 54, 8); ctx.fill();
    ctx.strokeStyle = isActive ? GOLD : unit.side === 'player' ? '#4f9be0' : '#e05a4f';
    ctx.lineWidth = isActive ? 2.5 : 1.4; ctx.stroke();
    drawUnitFigure(ctx, unit, x + 26, y + 24, 0.52);
    ctx.fillStyle = unit.acted && !isActive ? DIM : INK;
    ctx.font = 'bold 10px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(unit.name.split(' ')[0].slice(0, 8), x + 26, y + 49);
    if (unit.acted && !isActive) {
      ctx.fillStyle = DIM; ctx.font = 'bold 12px Georgia, serif';
      ctx.fillText('✓', x + 44, y + 14);
    }
  });

  const active = state.units.find((u) => u.id === state.activeId);
  const focus = state.preview ? state.preview.defender
    : (state.hoverUnit || active);
  let y = 276;
  if (focus) {
    ctx.textAlign = 'left';
    ctx.fillStyle = focus.side === 'player' ? '#9fd0ff' : '#ffb0a3';
    ctx.font = 'bold 21px Georgia, serif';
    ctx.fillText(focus.name, PANEL_X + 18, y);
    ctx.fillStyle = DIM;
    ctx.font = '14px Georgia, serif';
    ctx.fillText(focus.label + '  ·  ' + (focus.side === 'player' ? 'your company' : 'enemy'), PANEL_X + 18, y + 21);
    ctx.fillStyle = INK;
    ctx.font = '15px Georgia, serif';
    const rangeText = focus.range[0] === focus.range[1]
      ? focus.range[0] : focus.range[0] + '–' + focus.range[1];
    ctx.fillText('HP ' + focus.hp + '/' + focus.maxHp + '   ATK ' + focus.atk +
      '   DEF ' + focus.def + '   MOVE ' + focus.move + '   RNG ' + rangeText +
      '   SPD ' + focus.speed, PANEL_X + 18, y + 45);
    ctx.fillStyle = DIM;
    ctx.font = 'italic 13.5px Georgia, serif';
    y = wrapText(ctx, focus.ability, PANEL_X + 18, y + 66, 404, 18);
    const ground = terrainAt(state, focus.x, focus.y);
    ctx.font = '13.5px Georgia, serif';
    ctx.fillText('Standing on: ' + ground.name +
      (ground.cover ? '  (cover −' + ground.cover + '% to be hit)' : '') +
      (ground.heal ? '  (heals ' + ground.heal + ')' : ''), PANEL_X + 18, y + 2);
    y += 24;
  }

  // Combat forecast: the numbers, and why.
  if (state.preview) {
    const p = state.preview;
    ctx.fillStyle = 'rgba(90,30,26,0.55)';
    roundRect(ctx, PANEL_X + 14, y, 412, p.heal ? 74 : 102, 10); ctx.fill();
    ctx.strokeStyle = '#c96a5a'; ctx.stroke();
    ctx.fillStyle = '#ffd9cf';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'left';
    if (p.heal) {
      ctx.fillText('✚ Mend ' + p.defender.name + ' for ' + p.heal + ' HP', PANEL_X + 28, y + 28);
      ctx.font = '14px Georgia, serif';
      ctx.fillText('Click again to confirm. No counterattack.', PANEL_X + 28, y + 52);
    } else {
      ctx.fillText('⚔ ' + p.attacker.name + ' → ' + p.defender.name +
        ':  ' + p.forecast.damage + ' dmg · ' + p.forecast.hit + '% hit · ' +
        p.forecast.crit + '% crit', PANEL_X + 28, y + 28);
      ctx.font = '14px Georgia, serif';
      ctx.fillText(p.counter
        ? 'Counter: ' + p.counter.damage + ' dmg · ' + p.counter.hit + '% hit'
        : 'No counterattack (out of their range).', PANEL_X + 28, y + 52);
      ctx.fillStyle = DIM;
      ctx.font = 'italic 13px Georgia, serif';
      const notes = p.forecast.notes.length ? p.forecast.notes.join(' · ') : 'Clean shot, no modifiers.';
      wrapText(ctx, notes + '  Click again to strike.', PANEL_X + 28, y + 74, 384, 17);
    }
    y += p.heal ? 88 : 132;
  }

  // Battle log.
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('BATTLE LOG', PANEL_X + 18, Math.max(y, 470));
  ctx.font = '13.5px Georgia, serif';
  let ly = Math.max(y, 470) + 20;
  for (const line of state.log.slice(-6)) {
    ctx.fillStyle = DIM;
    ly = wrapText(ctx, line, PANEL_X + 18, ly, 404, 17);
    if (ly > 628) break;
  }

  for (const b of BUTTONS) {
    const enabled = state.phase === 'battle' && active && active.side === 'player' &&
      (b.id === 'wait' || state.canUndo);
    ctx.fillStyle = enabled ? '#4a3049' : '#2b2030';
    roundRect(ctx, b.x, b.y, b.w, b.h, 9); ctx.fill();
    ctx.strokeStyle = enabled ? GOLD : '#55455e'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = enabled ? INK : DIM;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 28);
  }
}

function drawHeader(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, 96);
  grad.addColorStop(0, '#2b1830');
  grad.addColorStop(1, '#1d1122');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 96);
  ctx.fillStyle = '#ff9a3c';
  ctx.beginPath(); ctx.arc(52, 44, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath(); ctx.arc(52, 44, 9, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('EMBERFALL TACTICS', 84, 44);
  ctx.fillStyle = DIM;
  ctx.font = '15px Georgia, serif';
  ctx.fillText(state.chapter.title + '  ·  ' + state.chapter.objective, 84, 70);
  const foes = state.units.filter((u) => u.side === 'enemy' && u.hp > 0).length;
  const friends = state.units.filter((u) => u.side === 'player' && u.hp > 0).length;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9fd0ff';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('Company ' + friends, 1246, 40);
  ctx.fillStyle = '#ffb0a3';
  ctx.fillText('Enemies ' + foes + ' left', 1246, 66);
}

function drawFloaters(ctx, state, now) {
  for (const f of state.floaters) {
    const age = (now - f.t) / 1300;
    if (age > 1) continue;
    ctx.globalAlpha = 1 - age;
    ctx.fillStyle = f.color;
    ctx.font = 'bold ' + (f.big ? 30 : 21) + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 4;
    const { px, py } = tileCenter(f.x, f.y);
    ctx.strokeText(f.text, px, py - 34 - age * 42);
    ctx.fillText(f.text, px, py - 34 - age * 42);
    ctx.globalAlpha = 1;
  }
}

function drawBanner(ctx, state, now) {
  if (!state.banner || now - state.banner.t > 2100) return;
  const age = (now - state.banner.t) / 2100;
  ctx.globalAlpha = age < 0.15 ? age / 0.15 : age > 0.8 ? (1 - age) / 0.2 : 1;
  ctx.fillStyle = 'rgba(24,14,28,0.88)';
  ctx.fillRect(0, 300, 1280, 118);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 300); ctx.lineTo(1280, 300); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 418); ctx.lineTo(1280, 418); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = 'bold 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.banner.text, 640, 356);
  ctx.fillStyle = DIM;
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillText(state.banner.sub || '', 640, 390);
  ctx.globalAlpha = 1;
}

function drawOverlayScreen(ctx, state) {
  ctx.fillStyle = 'rgba(18,10,22,0.78)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  if (state.phase === 'title') {
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath(); ctx.arc(640, 150, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath(); ctx.arc(640, 150, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('EMBERFALL TACTICS', 640, 252);
    ctx.fillStyle = DIM;
    ctx.font = 'italic 20px Georgia, serif';
    ctx.fillText('Five companions. Three maps. One banner to bring down.', 640, 292);
    ctx.font = '17px Georgia, serif';
    ctx.fillStyle = INK;
    const lines = [
      'Units act in initiative order — watch the turn queue, top right.',
      'Click a blue tile to move, then a red foe to see the forecast.',
      'Forest and forts blunt arrows; hills extend them. Click again to strike.',
      'Keyboard: arrows/WASD move the cursor, Enter confirms, Space waits, Esc undoes.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, 352 + i * 30));
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText('Click or press Enter to begin Chapter I', 640, 530);
  } else {
    const won = state.phase === 'victory' || state.phase === 'campaign';
    ctx.fillStyle = won ? GOLD : '#e05a4f';
    ctx.font = 'bold 58px Georgia, serif';
    ctx.fillText(state.phase === 'campaign' ? 'THE BANNER FALLS'
      : won ? 'VICTORY' : 'THE COMPANY FALLS', 640, 250);
    ctx.fillStyle = INK;
    ctx.font = '19px Georgia, serif';
    const s = state.stats;
    const lines = [
      state.chapter.title,
      'Rounds fought: ' + state.round + '   ·   Enemies routed: ' + s.kills +
        '   ·   Damage dealt: ' + s.dealt,
      'Companions standing: ' + state.units.filter((u) => u.side === 'player' && u.hp > 0).length +
        ' of 5   ·   Healing done: ' + s.healed,
      won && state.phase !== 'campaign'
        ? 'Wounds mend halfway on the march to the next map.'
        : state.phase === 'campaign' ? 'The road is quiet again. Emberfall endures.'
        : 'The ash takes another company. Try the ground differently.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, 320 + i * 34));
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 23px Georgia, serif';
    ctx.fillText(won && state.phase !== 'campaign'
      ? 'Click or press Enter for the next chapter'
      : 'Click or press Enter to play again', 640, 520);
  }
}

export function drawGame(ctx, state, now) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#241429');
  grad.addColorStop(1, '#171019');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 720);
  drawHeader(ctx, state);
  // Board frame
  ctx.fillStyle = '#2e1f33';
  roundRect(ctx, BOARD_X - 10, BOARD_Y - 10, COLS * TILE + 20, ROWS * TILE + 20, 12);
  ctx.fill();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, state, x, y);
  }
  drawOverlays(ctx, state, now);
  const sorted = state.units.filter((u) => u.hp > 0)
    .sort((a, b) => a.y - b.y);
  for (const unit of sorted) drawUnit(ctx, state, unit, now);
  drawPanel(ctx, state);
  drawFloaters(ctx, state, now);
  drawBanner(ctx, state, now);
  if (state.phase !== 'battle') drawOverlayScreen(ctx, state);
}

export { key };
