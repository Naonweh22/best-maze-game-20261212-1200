// Run state: the cartographer, lantern fog, the chart that fills as you walk,
// brass keys and gates, gems, chalk marks, wraiths, and the timed, counted run.
import { LEVELS, LANTERN_RADIUS, MOVE_TIME, SPRINT_TIME, TIME_PENALTY, WRAITH_SIGHT, WRAITH_STEP, SCORE } from './config.js';
import { generateMaze, bfsPath, bfsDistances, WALL, DIRS, key } from './maze.js';
import { sfx } from './audio.js';

export function createRun(seed) {
  const run = {
    seed, depth: 0, phase: 'title', // title | play | pause | clear | win
    time: 0, steps: 0, score: 0, gemsTaken: 0, keysTaken: 0, caught: 0,
    message: '', messageT: 0, shake: 0, flash: 0, bigMap: false,
    totalTime: 0, totalSteps: 0,
  };
  loadDepth(run, 0);
  return run;
}

export function loadDepth(run, depth) {
  run.depth = depth;
  const level = LEVELS[Math.min(depth, LEVELS.length - 1)];
  run.level = level;
  run.maze = generateMaze(level, run.seed + depth * 7919);
  run.player = { x: run.maze.start.x, y: run.maze.start.y, px: run.maze.start.x, py: run.maze.start.y,
    fx: run.maze.start.x, fy: run.maze.start.y, moveT: 1, dir: [1, 0], moving: false };
  run.keysHeld = 0;
  run.keys = new Set(run.maze.keys);
  run.gems = new Set(run.maze.gems);
  run.gates = new Set(run.maze.gates);
  run.chalk = new Set();
  run.trail = [key(run.player.x, run.player.y)];
  run.seen = new Set();
  run.wraiths = run.maze.haunts.map((h) => ({ x: h.x, y: h.y, px: h.x, py: h.y, fx: h.x, fy: h.y,
    moveT: 1, wait: Math.random() * WRAITH_STEP, home: h }));
  run.depthTime = 0; run.depthSteps = 0;
  run.pathQueue = [];
  reveal(run);
  say(run, level.name + ' — find the green gate. Chart ' + 'the dark as you go.');
}

export function say(run, text) { run.message = text; run.messageT = 4.2; }

function reveal(run) {
  const { grid, cols, rows } = run.maze;
  const r = Math.ceil(LANTERN_RADIUS) + 1;
  for (let y = run.player.y - r; y <= run.player.y + r; y++) {
    for (let x = run.player.x - r; x <= run.player.x + r; x++) {
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      const d = Math.hypot(x - run.player.x, y - run.player.y);
      if (d <= LANTERN_RADIUS + 0.6) run.seen.add(key(x, y));
    }
  }
  void grid;
}
export function chartedPercent(run) {
  const { grid, cols, rows } = run.maze;
  let floors = 0, seen = 0;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (grid[y][x] !== WALL) { floors++; if (run.seen.has(key(x, y))) seen++; }
  }
  return floors ? Math.round((seen / floors) * 100) : 0;
}

function passable(run, x, y, forWraith = false) {
  const { grid, cols, rows } = run.maze;
  if (x < 0 || y < 0 || x >= cols || y >= rows || grid[y][x] === WALL) return false;
  if (run.gates.has(key(x, y))) return forWraith ? false : run.keysHeld > 0;
  return true;
}

export function tryMove(run, dx, dy) {
  const p = run.player;
  if (run.phase !== 'play' || p.moving) return false;
  p.dir = [dx, dy];
  const nx = p.x + dx, ny = p.y + dy;
  if (run.gates.has(key(nx, ny)) && run.keysHeld === 0) {
    sfx.locked(); say(run, 'A brass gate. It wants a brass key — search the dead ends.');
    run.shake = Math.max(run.shake, 0.12);
    return false;
  }
  if (!passable(run, nx, ny)) { sfx.bump(); return false; }
  p.fx = p.x; p.fy = p.y; p.x = nx; p.y = ny; p.moveT = 0; p.moving = true;
  run.steps++; run.depthSteps++; run.totalSteps++;
  run.trail.push(key(nx, ny));
  if (run.trail.length > 400) run.trail.shift();
  sfx.step();
  return true;
}

export function queuePathTo(run, tx, ty) {
  const { grid, cols, rows } = run.maze;
  const path = bfsPath(grid, cols, rows, { x: run.player.x, y: run.player.y }, { x: tx, y: ty },
    (x, y) => passable(run, x, y) || (run.gates.has(key(x, y)) && run.keysHeld > 0));
  if (path.length > 1) { run.pathQueue = path.slice(1); return true; }
  return false;
}

export function dropChalk(run) {
  const k = key(run.player.x, run.player.y);
  if (run.chalk.has(k)) run.chalk.delete(k); else run.chalk.add(k);
  sfx.chalk();
}

function arrive(run) {
  const p = run.player, k = key(p.x, p.y);
  reveal(run);
  if (run.gates.has(k)) {
    run.gates.delete(k); run.keysHeld--;
    run.score += SCORE.gate; sfx.gate();
    say(run, 'The brass gate groans open. +' + SCORE.gate);
  }
  if (run.keys.has(k)) {
    run.keys.delete(k); run.keysHeld++; run.keysTaken++;
    run.score += SCORE.key; sfx.key();
    say(run, 'Brass key in hand (' + run.keysHeld + '). +' + SCORE.key);
  }
  if (run.gems.has(k)) {
    run.gems.delete(k); run.gemsTaken++;
    run.score += SCORE.gem; sfx.gem();
    say(run, 'A drowned gem for the chart-room. +' + SCORE.gem);
  }
  if (p.x === run.maze.exit.x && p.y === run.maze.exit.y) finishDepth(run);
}

function finishDepth(run) {
  const par = run.maze.par;
  const bonus = Math.max(0, par * 2 - run.depthSteps) * SCORE.parBonus;
  run.score += SCORE.depth + bonus;
  sfx.exit();
  if (run.depth >= LEVELS.length - 1) {
    run.phase = 'win'; sfx.win();
  } else {
    run.phase = 'clear';
    run.clearBonus = bonus;
  }
}

export function nextDepth(run) {
  loadDepth(run, run.depth + 1);
  run.phase = 'play';
}

function wraithTurn(run, w) {
  const { grid, cols, rows } = run.maze;
  const distToPlayer = Math.abs(w.x - run.player.x) + Math.abs(w.y - run.player.y);
  let next = null;
  if (distToPlayer <= WRAITH_SIGHT) {
    const path = bfsPath(grid, cols, rows, { x: w.x, y: w.y }, { x: run.player.x, y: run.player.y },
      (x, y) => passable(run, x, y, true));
    if (path.length > 1) next = path[1];
  }
  if (!next) {
    const dist = bfsDistances(grid, cols, rows, w.home, (x, y) => passable(run, x, y, true));
    const options = DIRS.map(([dx, dy]) => ({ x: w.x + dx, y: w.y + dy }))
      .filter((c) => passable(run, c.x, c.y, true) && dist[c.y] && dist[c.y][c.x] >= 0 && dist[c.y][c.x] <= 7);
    if (options.length) next = options[Math.floor(Math.random() * options.length)];
  }
  if (next) { w.fx = w.x; w.fy = w.y; w.x = next.x; w.y = next.y; w.moveT = 0; }
}

function checkCaught(run) {
  for (const w of run.wraiths) {
    if (w.x === run.player.x && w.y === run.player.y && run.phase === 'play') {
      run.caught++;
      run.time += TIME_PENALTY; run.depthTime += TIME_PENALTY;
      run.flash = 0.6; run.shake = 0.45; sfx.wraith();
      run.player.x = run.maze.start.x; run.player.y = run.maze.start.y;
      run.player.px = run.player.x; run.player.py = run.player.y;
      run.player.moving = false; run.pathQueue = [];
      reveal(run);
      say(run, 'A wraith folds you back to the entrance. +' + TIME_PENALTY + 's on the clock.');
      return;
    }
  }
}

export function update(run, dt, input) {
  if (run.messageT > 0) run.messageT -= dt;
  run.shake = Math.max(0, run.shake - dt);
  run.flash = Math.max(0, run.flash - dt);
  if (run.phase !== 'play') return;
  run.time += dt; run.depthTime += dt; run.totalTime += dt;
  const p = run.player;
  const stepTime = input.sprint ? SPRINT_TIME : MOVE_TIME;
  if (p.moving) {
    p.moveT += dt / stepTime;
    const t = Math.min(1, p.moveT);
    p.px = p.fx + (p.x - p.fx) * t;
    p.py = p.fy + (p.y - p.fy) * t;
    if (t >= 1) { p.moving = false; arrive(run); checkCaught(run); }
  } else if (input.dir) {
    run.pathQueue = [];
    tryMove(run, input.dir[0], input.dir[1]);
  } else if (run.pathQueue.length) {
    const next = run.pathQueue[0];
    if (tryMove(run, next.x - p.x, next.y - p.y)) run.pathQueue.shift();
    else run.pathQueue = [];
  }
  for (const w of run.wraiths) {
    if (w.moveT < 1) {
      w.moveT = Math.min(1, w.moveT + dt / (WRAITH_STEP * 0.8));
      w.px = w.fx + (w.x - w.fx) * w.moveT;
      w.py = w.fy + (w.y - w.fy) * w.moveT;
      if (w.moveT >= 1) checkCaught(run);
    } else {
      w.wait -= dt;
      if (w.wait <= 0) { w.wait = WRAITH_STEP * 0.2; wraithTurn(run, w); }
    }
  }
}

export function formatTime(seconds) {
  const s = Math.floor(seconds);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
