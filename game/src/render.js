// Rendering: lantern-lit stone maze with fog, a chart panel whose map fills as you
// walk, brass gates and keys, the green exit, wraiths, and the timed, counted HUD.
import { TILE, PANEL_W, COLORS, LANTERN_RADIUS } from './config.js';
import { WALL, key } from './maze.js';
import { hash2 } from './random.js';
import { chartedPercent, formatTime } from './world.js';

export function draw(ctx, run, view, now) {
  const { w, h } = view;
  ctx.fillStyle = COLORS.deep;
  ctx.fillRect(0, 0, w, h);
  const playW = w - PANEL_W;
  drawMaze(ctx, run, playW, h, now);
  drawPanel(ctx, run, playW, h, now);
  if (run.bigMap) drawBigMap(ctx, run, playW, h);
  if (run.flash > 0) {
    ctx.fillStyle = 'rgba(160,120,255,' + (run.flash * 0.45).toFixed(3) + ')';
    ctx.fillRect(0, 0, playW, h);
  }
  if (run.phase === 'title') drawTitle(ctx, run, playW, h, now);
  if (run.phase === 'pause') overlay(ctx, playW, h, 'Paused', 'P or Esc to keep charting');
  if (run.phase === 'clear') drawClear(ctx, run, playW, h);
  if (run.phase === 'win') drawWin(ctx, run, playW, h);
}

function camera(run, playW, h) {
  const { cols, rows } = run.maze;
  const worldW = cols * TILE, worldH = rows * TILE;
  let cx = run.player.px * TILE + TILE / 2 - playW / 2;
  let cy = run.player.py * TILE + TILE / 2 - h / 2;
  cx = worldW <= playW ? (worldW - playW) / 2 : Math.max(0, Math.min(worldW - playW, cx));
  cy = worldH <= h ? (worldH - h) / 2 : Math.max(0, Math.min(worldH - h, cy));
  if (run.shake > 0) {
    cx += (Math.random() - 0.5) * run.shake * 22;
    cy += (Math.random() - 0.5) * run.shake * 22;
  }
  return { cx, cy };
}
export function screenToTile(run, view, sx, sy) {
  const { cx, cy } = camera(run, view.w - PANEL_W, view.h);
  return { x: Math.floor((sx + cx) / TILE), y: Math.floor((sy + cy) / TILE) };
}

function drawMaze(ctx, run, playW, h, now) {
  const { grid, cols, rows, exit } = run.maze;
  const { cx, cy } = camera(run, playW, h);
  const x0 = Math.max(0, Math.floor(cx / TILE)), x1 = Math.min(cols - 1, Math.ceil((cx + playW) / TILE));
  const y0 = Math.max(0, Math.floor(cy / TILE)), y1 = Math.min(rows - 1, Math.ceil((cy + h) / TILE));
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, playW, h); ctx.clip();
  ctx.translate(-cx, -cy);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const seen = run.seen.has(key(x, y));
    const dist = Math.hypot(x - run.player.px, y - run.player.py);
    const lit = Math.max(0, 1 - dist / (LANTERN_RADIUS + 1.4));
    if (!seen && lit <= 0.02) continue;
    const px = x * TILE, py = y * TILE;
    if (grid[y][x] === WALL) drawWall(ctx, run, x, y, px, py, seen, lit);
    else drawFloor(ctx, run, x, y, px, py, seen, lit);
  }
  // Chalk marks and the golden trail of where you have walked.
  ctx.fillStyle = COLORS.trail;
  for (const k of run.trail.slice(-90)) {
    const [x, y] = k.split(',').map(Number);
    ctx.beginPath(); ctx.arc(x * TILE + TILE / 2, y * TILE + TILE / 2, 3, 0, 7); ctx.fill();
  }
  for (const k of run.chalk) {
    const [x, y] = k.split(',').map(Number);
    drawChalk(ctx, x * TILE + TILE / 2, y * TILE + TILE / 2);
  }
  if (run.seen.has(key(exit.x, exit.y))) drawExit(ctx, exit.x * TILE, exit.y * TILE, now, true);
  for (const k of run.gates) { if (!run.seen.has(k)) continue; const [x, y] = k.split(',').map(Number); drawGate(ctx, x * TILE, y * TILE, now); }
  for (const k of run.keys) { if (!run.seen.has(k)) continue; const [x, y] = k.split(',').map(Number); drawKey(ctx, x * TILE + TILE / 2, y * TILE + TILE / 2, now); }
  for (const k of run.gems) { if (!run.seen.has(k)) continue; const [x, y] = k.split(',').map(Number); drawGem(ctx, x * TILE + TILE / 2, y * TILE + TILE / 2, now); }
  for (const w of run.wraiths) {
    if (Math.hypot(w.px - run.player.px, w.py - run.player.py) <= LANTERN_RADIUS + 1) {
      drawWraith(ctx, w.px * TILE + TILE / 2, w.py * TILE + TILE / 2, now);
    }
  }
  drawPlayer(ctx, run, now);
  // Lantern darkness: a radial falloff so the charted dark stays dim, not gone.
  const gx = run.player.px * TILE + TILE / 2, gy = run.player.py * TILE + TILE / 2;
  const flicker = 1 + Math.sin(now * 9) * 0.012 + Math.sin(now * 23.7) * 0.008;
  const grad = ctx.createRadialGradient(gx, gy, TILE * 1.2, gx, gy, TILE * (LANTERN_RADIUS + 1.6) * flicker);
  grad.addColorStop(0, 'rgba(255,214,140,0.10)');
  grad.addColorStop(0.55, 'rgba(4,6,12,0.10)');
  grad.addColorStop(1, 'rgba(3,5,10,0.58)');
  ctx.fillStyle = grad;
  ctx.fillRect(cx, cy, playW, h);
  ctx.restore();
  // Compass needle to the exit, pinned at the screen edge of the play area.
  drawCompass(ctx, run, playW, now);
  if (run.messageT > 0 && run.phase === 'play') {
    ctx.font = '600 17px Georgia, serif';
    const tw = ctx.measureText(run.message).width;
    ctx.fillStyle = 'rgba(10,14,22,0.82)';
    roundRect(ctx, (playW - tw) / 2 - 16, h - 58, tw + 32, 38, 10); ctx.fill();
    ctx.strokeStyle = COLORS.panelEdge; ctx.stroke();
    ctx.fillStyle = COLORS.ink; ctx.textAlign = 'center';
    ctx.fillText(run.message, playW / 2, h - 33);
    ctx.textAlign = 'left';
  }
}

function drawFloor(ctx, run, x, y, px, py, seen, lit) {
  const checker = (x + y) % 2 === 0;
  ctx.fillStyle = seen ? (checker ? COLORS.floorA : COLORS.floorB) : COLORS.floorSeen;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(10,14,22,0.55)';
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  const n = hash2(x, y, run.seed);
  if (n > 0.72) { // puddle sheen / cracked flagstone
    ctx.fillStyle = 'rgba(111,211,255,' + (0.05 + lit * 0.10).toFixed(3) + ')';
    ctx.beginPath();
    ctx.ellipse(px + TILE * (0.3 + n * 0.4), py + TILE * 0.62, TILE * 0.26, TILE * 0.11, 0, 0, 7);
    ctx.fill();
  }
  if (n < 0.16) {
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath();
    ctx.moveTo(px + 8, py + TILE - 10); ctx.lineTo(px + TILE * 0.5, py + TILE * 0.45);
    ctx.lineTo(px + TILE - 9, py + 12); ctx.stroke();
  }
}

function drawWall(ctx, run, x, y, px, py, seen, lit) {
  const { grid, rows } = run.maze;
  const belowOpen = y + 1 < rows && grid[y + 1][x] !== WALL;
  ctx.fillStyle = COLORS.wallFace;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = COLORS.wallTop;
  ctx.fillRect(px, py, TILE, belowOpen ? TILE * 0.62 : TILE);
  ctx.fillStyle = 'rgba(255,255,255,' + (0.05 + lit * 0.08).toFixed(3) + ')';
  ctx.fillRect(px, py, TILE, 4);
  ctx.strokeStyle = 'rgba(8,12,20,0.7)';
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  // Stone courses and moss, seeded per tile so walls read as built, not flat.
  ctx.strokeStyle = 'rgba(16,24,38,0.55)';
  const off = hash2(x, y, run.seed + 5) * TILE * 0.5;
  ctx.beginPath();
  ctx.moveTo(px, py + TILE * 0.34); ctx.lineTo(px + TILE, py + TILE * 0.34);
  ctx.moveTo(px + off, py); ctx.lineTo(px + off, py + TILE * 0.34);
  ctx.moveTo(px + ((off + TILE * 0.55) % TILE), py + TILE * 0.34);
  ctx.lineTo(px + ((off + TILE * 0.55) % TILE), py + TILE * 0.62);
  ctx.stroke();
  if (hash2(x, y, run.seed + 9) > 0.78) {
    ctx.fillStyle = COLORS.moss;
    ctx.beginPath();
    ctx.ellipse(px + TILE * 0.24, py + TILE * 0.16, 7, 4, 0.4, 0, 7);
    ctx.ellipse(px + TILE * 0.4, py + TILE * 0.1, 5, 3, -0.3, 0, 7);
    ctx.fill();
  }
  if (!seen) { ctx.fillStyle = 'rgba(4,6,12,0.45)'; ctx.fillRect(px, py, TILE, TILE); }
}

function drawExit(ctx, px, py, now, seen) {
  const pulse = 0.75 + Math.sin(now * 3.2) * 0.25;
  ctx.fillStyle = COLORS.exitDeep;
  ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
  ctx.strokeStyle = COLORS.exit; ctx.lineWidth = 3;
  ctx.strokeRect(px + 5, py + 5, TILE - 10, TILE - 10);
  ctx.lineWidth = 1;
  const cx = px + TILE / 2, cy = py + TILE / 2;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, TILE * 0.9);
  glow.addColorStop(0, 'rgba(93,242,176,' + (0.5 * pulse).toFixed(3) + ')');
  glow.addColorStop(1, 'rgba(93,242,176,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - TILE / 2, py - TILE / 2, TILE * 2, TILE * 2);
  // Arch and arrow: the way out, marked.
  ctx.strokeStyle = COLORS.exit; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(cx, cy + 8, 11, Math.PI, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 11, cy + 8); ctx.lineTo(cx - 11, cy + 15);
  ctx.moveTo(cx + 11, cy + 8); ctx.lineTo(cx + 11, cy + 15); ctx.stroke();
  ctx.fillStyle = COLORS.exit;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 14); ctx.lineTo(cx + 6, cy - 5); ctx.lineTo(cx - 6, cy - 5);
  ctx.closePath(); ctx.fill();
  ctx.lineWidth = 1;
  if (seen) {
    ctx.font = '700 10px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.exit;
    ctx.fillText('EXIT', cx, py + TILE - 4);
    ctx.textAlign = 'left';
  }
}

function drawGate(ctx, px, py, now) {
  ctx.fillStyle = '#2c2113';
  ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
  ctx.strokeStyle = COLORS.brass; ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const bx = px + 8 + i * ((TILE - 16) / 3);
    ctx.beginPath(); ctx.moveTo(bx, py + 4); ctx.lineTo(bx, py + TILE - 4); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(px + 4, py + TILE / 2); ctx.lineTo(px + TILE - 4, py + TILE / 2); ctx.stroke();
  ctx.lineWidth = 1;
  // Padlock
  const cx = px + TILE / 2, cy = py + TILE / 2;
  ctx.fillStyle = COLORS.brass;
  roundRect(ctx, cx - 7, cy - 2, 14, 12, 3); ctx.fill();
  ctx.strokeStyle = COLORS.brass; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy - 2, 5, Math.PI, 0); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = '#2c2113';
  ctx.beginPath(); ctx.arc(cx, cy + 4, 2.4, 0, 7); ctx.fill();
  void now;
}

function drawKey(ctx, cx, cy, now) {
  const bob = Math.sin(now * 3 + cx) * 2.5;
  ctx.save(); ctx.translate(cx, cy + bob); ctx.rotate(-0.6);
  ctx.strokeStyle = COLORS.brass; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(-7, 0, 6, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-1, 0); ctx.lineTo(13, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(8, 6); ctx.moveTo(13, 0); ctx.lineTo(13, 7); ctx.stroke();
  ctx.restore(); ctx.lineWidth = 1;
}

function drawGem(ctx, cx, cy, now) {
  const bob = Math.sin(now * 2.6 + cx * 0.7) * 2;
  ctx.save(); ctx.translate(cx, cy + bob);
  ctx.fillStyle = COLORS.gem;
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(8, -2); ctx.lineTo(0, 12); ctx.lineTo(-8, -2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(4, -2); ctx.lineTo(-4, -2); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawChalk(ctx, cx, cy) {
  ctx.strokeStyle = COLORS.chalk; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy - 8); ctx.lineTo(cx + 8, cy + 8);
  ctx.moveTo(cx + 8, cy - 8); ctx.lineTo(cx - 8, cy + 8);
  ctx.stroke(); ctx.lineWidth = 1; ctx.lineCap = 'butt';
}

function drawWraith(ctx, cx, cy, now) {
  const sway = Math.sin(now * 2.4 + cx) * 3;
  ctx.save(); ctx.translate(cx + sway * 0.4, cy + Math.sin(now * 3.1) * 2);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
  glow.addColorStop(0, 'rgba(201,184,255,0.4)'); glow.addColorStop(1, 'rgba(201,184,255,0)');
  ctx.fillStyle = glow; ctx.fillRect(-30, -30, 60, 60);
  ctx.fillStyle = 'rgba(226,218,255,0.92)';
  ctx.beginPath();
  ctx.arc(0, -6, 11, Math.PI, 0);
  ctx.lineTo(11, 12);
  for (let i = 0; i < 4; i++) {
    ctx.quadraticCurveTo(8 - i * 5.5, 6 + (i % 2) * 5, 5.5 - i * 5.5, 13);
  }
  ctx.lineTo(-11, 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#241b3d';
  ctx.beginPath(); ctx.ellipse(-4, -7, 2.2, 3.4, 0, 0, 7); ctx.ellipse(4, -7, 2.2, 3.4, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 1, 2.6, 4, 0, 0, 7); ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, run, now) {
  const p = run.player;
  const cx = p.px * TILE + TILE / 2, cy = p.py * TILE + TILE / 2;
  const bob = p.moving ? Math.abs(Math.sin(now * 16)) * 2.4 : Math.sin(now * 2.2) * 0.8;
  // Lantern glow pool
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, TILE * 2.1);
  glow.addColorStop(0, 'rgba(255,217,138,0.34)'); glow.addColorStop(1, 'rgba(255,217,138,0)');
  ctx.fillStyle = glow; ctx.fillRect(cx - TILE * 2.1, cy - TILE * 2.1, TILE * 4.2, TILE * 4.2);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 15, 12, 4.5, 0, 0, 7); ctx.fill();
  // Cloak
  ctx.fillStyle = '#b3543f';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 16 - bob);
  ctx.quadraticCurveTo(cx + 13, cy - 4 - bob, cx + 11, cy + 14);
  ctx.quadraticCurveTo(cx, cy + 18, cx - 11, cy + 14);
  ctx.quadraticCurveTo(cx - 13, cy - 4 - bob, cx, cy - 16 - bob);
  ctx.fill();
  ctx.fillStyle = '#8f3f2d';
  ctx.beginPath(); ctx.moveTo(cx, cy - 16 - bob);
  ctx.quadraticCurveTo(cx + 13, cy - 4 - bob, cx + 11, cy + 14);
  ctx.quadraticCurveTo(cx + 4, cy + 16, cx + 3, cy - 2 - bob);
  ctx.closePath(); ctx.fill();
  // Hood and face
  ctx.fillStyle = '#d9a06b';
  ctx.beginPath(); ctx.arc(cx, cy - 10 - bob, 7.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#7c3524';
  ctx.beginPath(); ctx.arc(cx, cy - 12 - bob, 8.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(cx - 8.5, cy - 13 - bob, 17, 3.5);
  // Lantern in the facing hand
  const lx = cx + p.dir[0] * 15 + (p.dir[1] !== 0 ? 12 : 0);
  const ly = cy + 2 + p.dir[1] * 8 - bob;
  ctx.strokeStyle = '#5a4326'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx + p.dir[0] * 7, cy - bob); ctx.lineTo(lx, ly - 7); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = '#3a2c18'; roundRect(ctx, lx - 5, ly - 7, 10, 13, 2); ctx.fill();
  ctx.fillStyle = COLORS.lanternCore;
  ctx.beginPath(); ctx.arc(lx, ly, 3.6 + Math.sin(now * 11) * 0.5, 0, 7); ctx.fill();
}

function drawCompass(ctx, run, playW, now) {
  if (run.phase !== 'play') return;
  const dx = run.maze.exit.x - run.player.px, dy = run.maze.exit.y - run.player.py;
  const dist = Math.round(Math.hypot(dx, dy));
  const cx = 52, cy = 52;
  ctx.fillStyle = 'rgba(13,19,30,0.85)';
  ctx.beginPath(); ctx.arc(cx, cy, 34, 0, 7); ctx.fill();
  ctx.strokeStyle = COLORS.brass; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
  const ang = Math.atan2(dy, dx);
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
  ctx.fillStyle = COLORS.exit;
  ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(6, -7); ctx.lineTo(10, 0); ctx.lineTo(6, 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = COLORS.dim; ctx.font = '700 10px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('EXIT ' + dist, cx, cy + 48);
  ctx.textAlign = 'left';
  void playW; void now;
}

function drawPanel(ctx, run, x, h, now) {
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x, 0, PANEL_W, h);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); ctx.stroke();
  const pad = x + 22;
  ctx.fillStyle = COLORS.lantern;
  ctx.font = '700 30px Georgia, serif';
  ctx.fillText('GLOOMCHART', pad, 44);
  ctx.fillStyle = COLORS.dim; ctx.font = 'italic 14px Georgia, serif';
  ctx.fillText('chart the drowned maze', pad, 66);
  ctx.fillStyle = COLORS.ink; ctx.font = '600 16px Georgia, serif';
  ctx.fillText('Depth ' + (run.depth + 1) + ' of 4 — ' + run.level.name, pad, 96);
  // The chart: fills tile by tile as the lantern passes.
  const mapY = 112, mapW = PANEL_W - 44;
  const cell = Math.min(mapW / run.maze.cols, 236 / run.maze.rows);
  const mw = cell * run.maze.cols, mh = cell * run.maze.rows;
  ctx.fillStyle = '#0b101b';
  roundRect(ctx, pad - 6, mapY - 6, mw + 12, mh + 12, 8); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge; ctx.stroke();
  drawChart(ctx, run, pad, mapY, cell, now);
  let y = mapY + mh + 34;
  ctx.fillStyle = COLORS.dim; ctx.font = '600 13px Georgia, serif';
  ctx.fillText('CHART FILLS AS YOU WALK', pad, y);
  ctx.fillStyle = COLORS.ink; ctx.font = '700 20px Georgia, serif';
  ctx.textAlign = 'right'; ctx.fillText(chartedPercent(run) + '%', x + PANEL_W - 22, y); ctx.textAlign = 'left';
  // Chart progress bar
  y += 12;
  ctx.fillStyle = '#1b2638'; roundRect(ctx, pad, y, mapW, 9, 4); ctx.fill();
  ctx.fillStyle = COLORS.lantern;
  roundRect(ctx, pad, y, mapW * chartedPercent(run) / 100, 9, 4); ctx.fill();
  y += 40;
  const rows = [
    ['TIME', formatTime(run.time), COLORS.ink],
    ['STEPS', String(run.steps), COLORS.ink],
    ['PAR', run.maze.par + ' steps', COLORS.dim],
    ['SCORE', String(run.score), COLORS.lantern],
  ];
  for (const [label, value, color] of rows) {
    ctx.fillStyle = COLORS.faint; ctx.font = '700 12px Georgia, serif';
    ctx.fillText(label, pad, y);
    ctx.fillStyle = color; ctx.font = '700 24px Georgia, serif'; ctx.textAlign = 'right';
    ctx.fillText(value, x + PANEL_W - 22, y + 2);
    ctx.textAlign = 'left';
    y += 34;
  }
  y += 2;
  // Inventory: brass keys, gems, wraith catches.
  drawKey(ctx, pad + 12, y - 6, now);
  ctx.fillStyle = COLORS.ink; ctx.font = '700 19px Georgia, serif';
  ctx.fillText('× ' + run.keysHeld + ' keys', pad + 34, y);
  drawGem(ctx, pad + 152, y - 6, now);
  ctx.fillText('× ' + run.gemsTaken + ' gems', pad + 172, y);
  y += 30;
  ctx.fillStyle = run.caught ? COLORS.danger : COLORS.dim;
  ctx.font = '600 14px Georgia, serif';
  ctx.fillText(run.caught ? 'Wraith-caught × ' + run.caught + ' (+15s each)' : 'No wraith has caught you yet', pad, y);
  y += 34;
  ctx.fillStyle = COLORS.faint; ctx.font = '13.5px Georgia, serif';
  const help = [
    'WASD / arrows — walk (Shift: hurry)',
    'Click a charted tile — walk there',
    'Space — chalk an ✕   M — big chart',
    'P — pause   R — restart depth',
    'Green arch = exit · brass = key & gate',
    'Violet wraiths hunt your lantern light',
  ];
  for (const line of help) { ctx.fillText(line, pad, y); y += 21; }
}

function drawChart(ctx, run, ox, oy, cell, now) {
  const { grid, cols, rows, exit, start } = run.maze;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (!run.seen.has(key(x, y))) continue;
    ctx.fillStyle = grid[y][x] === WALL ? COLORS.mapWall : COLORS.mapFloor;
    ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
  }
  const dot = (x, y, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, r, 0, 7); ctx.fill();
  };
  if (run.seen.has(key(start.x, start.y))) dot(start.x, start.y, COLORS.dim, Math.max(2.5, cell * 0.3));
  for (const k of run.gates) { const [x, y] = k.split(',').map(Number); if (run.seen.has(k)) dot(x, y, COLORS.brass, Math.max(3, cell * 0.38)); }
  for (const k of run.keys) { const [x, y] = k.split(',').map(Number); if (run.seen.has(k)) dot(x, y, COLORS.brass, Math.max(2.5, cell * 0.3)); }
  for (const k of run.gems) { const [x, y] = k.split(',').map(Number); if (run.seen.has(k)) dot(x, y, COLORS.gem, Math.max(2.5, cell * 0.3)); }
  if (run.seen.has(key(exit.x, exit.y))) {
    const pulse = 0.7 + Math.sin(now * 4) * 0.3;
    dot(exit.x, exit.y, COLORS.exit, Math.max(4, cell * 0.55 * pulse + 2));
  }
  dot(run.player.x, run.player.y, COLORS.lanternCore, Math.max(3.5, cell * 0.45));
  ctx.strokeStyle = COLORS.brass; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(ox + (run.player.x + 0.5) * cell, oy + (run.player.y + 0.5) * cell,
    Math.max(5, cell * 0.7), 0, 7); ctx.stroke();
  ctx.lineWidth = 1;
}

function drawBigMap(ctx, run, playW, h) {
  ctx.fillStyle = 'rgba(6,9,15,0.9)';
  ctx.fillRect(0, 0, playW, h);
  const cell = Math.min((playW - 90) / run.maze.cols, (h - 130) / run.maze.rows);
  const ox = (playW - cell * run.maze.cols) / 2, oy = 78;
  ctx.fillStyle = '#0b101b';
  roundRect(ctx, ox - 12, oy - 12, cell * run.maze.cols + 24, cell * run.maze.rows + 24, 10); ctx.fill();
  ctx.strokeStyle = COLORS.brass; ctx.stroke();
  drawChart(ctx, run, ox, oy, cell, performance.now() / 1000);
  ctx.fillStyle = COLORS.ink; ctx.font = '700 24px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('Your chart — ' + chartedPercent(run) + '% of ' + run.level.name, playW / 2, 48);
  ctx.fillStyle = COLORS.dim; ctx.font = 'italic 15px Georgia, serif';
  ctx.fillText('M to fold the chart away · green is the way out · brass is key and gate', playW / 2, oy + cell * run.maze.rows + 44);
  ctx.textAlign = 'left';
}

function overlay(ctx, playW, h, title, sub) {
  ctx.fillStyle = 'rgba(6,9,15,0.72)';
  ctx.fillRect(0, 0, playW, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ink; ctx.font = '700 52px Georgia, serif';
  ctx.fillText(title, playW / 2, h / 2 - 8);
  ctx.fillStyle = COLORS.dim; ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText(sub, playW / 2, h / 2 + 34);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, run, playW, h, now) {
  ctx.fillStyle = 'rgba(6,9,15,0.58)';
  ctx.fillRect(0, 0, playW, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.lantern; ctx.font = '700 76px Georgia, serif';
  ctx.fillText('GLOOMCHART', playW / 2, h * 0.30);
  ctx.fillStyle = COLORS.ink; ctx.font = 'italic 23px Georgia, serif';
  ctx.fillText('Four drowned mazes. One lantern. Chart every corridor,', playW / 2, h * 0.30 + 48);
  ctx.fillText('steal the brass keys, dodge the wraiths, find the green gate.', playW / 2, h * 0.30 + 80);
  ctx.font = '600 18px Georgia, serif'; ctx.fillStyle = COLORS.dim;
  ctx.fillText('WASD / arrows or click to walk · Space chalks an ✕ · M unfolds your chart', playW / 2, h * 0.30 + 128);
  ctx.fillText('Every run is timed and every step counted — beat par for the bonus.', playW / 2, h * 0.30 + 156);
  const pulse = 0.65 + Math.sin(now * 3.4) * 0.35;
  ctx.fillStyle = 'rgba(93,242,176,' + pulse.toFixed(3) + ')';
  ctx.font = '700 27px Georgia, serif';
  ctx.fillText('Press Enter or click to descend', playW / 2, h * 0.30 + 224);
  ctx.textAlign = 'left';
  void run;
}

function drawClear(ctx, run, playW, h) {
  ctx.fillStyle = 'rgba(6,9,15,0.72)';
  ctx.fillRect(0, 0, playW, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.exit; ctx.font = '700 54px Georgia, serif';
  ctx.fillText('Depth ' + (run.depth + 1) + ' charted!', playW / 2, h * 0.36);
  ctx.fillStyle = COLORS.ink; ctx.font = '600 21px Georgia, serif';
  ctx.fillText(run.level.name + ' — ' + chartedPercent(run) + '% charted in ' +
    formatTime(run.depthTime) + ', ' + run.depthSteps + ' steps (par ' + run.maze.par + ')', playW / 2, h * 0.36 + 48);
  ctx.fillText('Score ' + run.score + (run.clearBonus ? '  ·  par bonus +' + run.clearBonus : ''), playW / 2, h * 0.36 + 84);
  ctx.fillStyle = COLORS.lantern; ctx.font = '700 25px Georgia, serif';
  ctx.fillText('Enter — descend to depth ' + (run.depth + 2), playW / 2, h * 0.36 + 146);
  ctx.textAlign = 'left';
}

function drawWin(ctx, run, playW, h) {
  ctx.fillStyle = 'rgba(6,9,15,0.78)';
  ctx.fillRect(0, 0, playW, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.lantern; ctx.font = '700 60px Georgia, serif';
  ctx.fillText('THE MAZE IS CHARTED', playW / 2, h * 0.32);
  ctx.fillStyle = COLORS.ink; ctx.font = '600 22px Georgia, serif';
  ctx.fillText('All four depths escaped in ' + formatTime(run.time) + ' · ' + run.steps + ' steps · ' +
    run.gemsTaken + ' gems · caught ' + run.caught + '×', playW / 2, h * 0.32 + 52);
  ctx.font = '700 34px Georgia, serif'; ctx.fillStyle = COLORS.exit;
  ctx.fillText('Final score ' + run.score, playW / 2, h * 0.32 + 108);
  ctx.fillStyle = COLORS.dim; ctx.font = 'italic 18px Georgia, serif';
  ctx.fillText('Enter — chart a fresh drowned maze (new seed)', playW / 2, h * 0.32 + 162);
  ctx.textAlign = 'left';
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
