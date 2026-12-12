// Maze generation: recursive-backtracker carve, braided loops, then the exit, brass
// gates on the true route, keys hidden in dead ends, gems and wraith haunts placed
// by distance from the start so every depth is fair and solvable.
import { makeRng, shuffle } from './random.js';

export const WALL = 1, FLOOR = 0;
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const key = (x, y) => x + ',' + y;

export function generateMaze(level, seed) {
  const rng = makeRng(seed);
  const { cols, rows } = level;
  const grid = Array.from({ length: rows }, () => Array(cols).fill(WALL));
  // Carve cells on the odd lattice.
  const stack = [[1, 1]];
  grid[1][1] = FLOOR;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const next = shuffle(rng, DIRS.map(([dx, dy]) => [cx + dx * 2, cy + dy * 2]))
      .filter(([x, y]) => x > 0 && y > 0 && x < cols - 1 && y < rows - 1 && grid[y][x] === WALL);
    if (!next.length) { stack.pop(); continue; }
    const [nx, ny] = next[0];
    grid[(cy + ny) / 2][(cx + nx) / 2] = FLOOR;
    grid[ny][nx] = FLOOR;
    stack.push([nx, ny]);
  }
  // Braid: knock through some dead-end walls so wrong turns loop instead of trapping.
  for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) {
    if (grid[y][x] !== FLOOR) continue;
    const walls = DIRS.filter(([dx, dy]) => grid[y + dy][x + dx] === WALL);
    if (walls.length === 3 && rng() < level.braid * 4) {
      const [dx, dy] = walls[Math.floor(rng() * walls.length)];
      const bx = x + dx * 2, by = y + dy * 2;
      if (bx > 0 && by > 0 && bx < cols - 1 && by < rows - 1) grid[y + dy][x + dx] = FLOOR;
    }
  }
  const start = { x: 1, y: 1 };
  const dist = bfsDistances(grid, cols, rows, start, () => true);
  // Exit: the farthest reachable floor, so the way out is always worth finding.
  let exit = start, best = -1;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (grid[y][x] === FLOOR && dist[y][x] > best) { best = dist[y][x]; exit = { x, y }; }
  }
  const solution = bfsPath(grid, cols, rows, start, exit, () => true);
  // Brass gates sit on the true route, evenly spaced; each needs one brass key.
  const gates = new Set();
  for (let i = 1; i <= level.gates; i++) {
    const at = solution[Math.floor((solution.length * i) / (level.gates + 1))];
    if (at && !(at.x === start.x && at.y === start.y) && !(at.x === exit.x && at.y === exit.y)) {
      gates.add(key(at.x, at.y));
    }
  }
  // Keys hide in dead ends reachable before their gate; gems reward detours.
  const deadEnds = [];
  for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) {
    if (grid[y][x] !== FLOOR) continue;
    const open = DIRS.filter(([dx, dy]) => grid[y + dy][x + dx] === FLOOR).length;
    if (open === 1 && !(x === start.x && y === start.y) && !(x === exit.x && y === exit.y)) {
      deadEnds.push({ x, y, d: dist[y][x] });
    }
  }
  shuffle(rng, deadEnds);
  const keys = new Set(), used = new Set([key(start.x, start.y), key(exit.x, exit.y), ...gates]);
  for (const spot of deadEnds) {
    if (keys.size >= gates.size) break;
    if (!used.has(key(spot.x, spot.y))) { keys.add(key(spot.x, spot.y)); used.add(key(spot.x, spot.y)); }
  }
  // Fallback: any floor far from start can hold a key the dead ends could not.
  if (keys.size < gates.size) {
    const floors = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (grid[y][x] === FLOOR && dist[y][x] > 6 && !used.has(key(x, y))) floors.push({ x, y });
    }
    shuffle(rng, floors);
    for (const spot of floors) {
      if (keys.size >= gates.size) break;
      keys.add(key(spot.x, spot.y)); used.add(key(spot.x, spot.y));
    }
  }
  const gems = new Set();
  const gemSpots = deadEnds.filter((s) => !used.has(key(s.x, s.y)));
  for (const spot of gemSpots) {
    if (gems.size >= level.gems) break;
    gems.add(key(spot.x, spot.y)); used.add(key(spot.x, spot.y));
  }
  if (gems.size < level.gems) {
    const floors = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (grid[y][x] === FLOOR && dist[y][x] > 8 && !used.has(key(x, y))) floors.push({ x, y });
    }
    shuffle(rng, floors);
    for (const spot of floors) {
      if (gems.size >= level.gems) break;
      if ([...gems].every((g) => { const [gx, gy] = g.split(',').map(Number);
        return Math.abs(gx - spot.x) + Math.abs(gy - spot.y) > 4; })) {
        gems.add(key(spot.x, spot.y)); used.add(key(spot.x, spot.y));
      }
    }
  }
  const haunts = [];
  const far = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (grid[y][x] === FLOOR && dist[y][x] > best * 0.45 && !used.has(key(x, y))) far.push({ x, y });
  }
  shuffle(rng, far);
  for (const spot of far) {
    if (haunts.length >= level.wraiths) break;
    if (haunts.every((h) => Math.abs(h.x - spot.x) + Math.abs(h.y - spot.y) > 6)) haunts.push(spot);
  }
  return { grid, cols, rows, start, exit, gates, keys, gems, haunts, solution, par: solution.length };
}

export function bfsDistances(grid, cols, rows, from, passable) {
  const dist = Array.from({ length: rows }, () => Array(cols).fill(-1));
  const queue = [from];
  dist[from.y][from.x] = 0;
  for (let i = 0; i < queue.length; i++) {
    const { x, y } = queue[i];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (dist[ny][nx] !== -1 || grid[ny][nx] === WALL || !passable(nx, ny)) continue;
      dist[ny][nx] = dist[y][x] + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

export function bfsPath(grid, cols, rows, from, to, passable) {
  const prev = new Map([[key(from.x, from.y), null]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    if (cur.x === to.x && cur.y === to.y) break;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (prev.has(key(nx, ny)) || grid[ny][nx] === WALL || !passable(nx, ny)) continue;
      prev.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  if (!prev.has(key(to.x, to.y))) return [];
  const path = [];
  let cur = to;
  while (cur) { path.push(cur); cur = prev.get(key(cur.x, cur.y)); }
  return path.reverse();
}
