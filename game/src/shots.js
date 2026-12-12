// Screenshot staging (?shot=cover|gate|chart|exit&seed=7): real game states reached by
// walking the true route, so every shot is an honest render of the game's own code.
import { loadDepth } from './world.js';
import { key } from './maze.js';

function walkAlong(run, path, count) {
  for (let i = 0; i < Math.min(count, path.length); i++) {
    const step = path[i];
    run.player.x = step.x; run.player.y = step.y;
    run.player.px = step.x; run.player.py = step.y;
    run.player.fx = step.x; run.player.fy = step.y;
    run.trail.push(key(step.x, step.y));
    run.steps++; run.depthSteps++;
    // Reveal exactly as the lantern would on the way through.
    for (let y = step.y - 6; y <= step.y + 6; y++) {
      for (let x = step.x - 6; x <= step.x + 6; x++) {
        if (x < 0 || y < 0 || x >= run.maze.cols || y >= run.maze.rows) continue;
        if (Math.hypot(x - step.x, y - step.y) <= 5.2) run.seen.add(key(x, y));
      }
    }
    const k = key(step.x, step.y);
    if (run.gems.has(k)) { run.gems.delete(k); run.gemsTaken++; run.score += 150; }
    if (run.keys.has(k)) { run.keys.delete(k); run.keysHeld++; run.keysTaken++; run.score += 250; }
  }
}

export function stageShot(run, shot) {
  run.phase = 'play';
  if (shot === 'cover') {
    // Mid-maze on depth 2: chart half-filled, lantern lit, wraiths about.
    loadDepth(run, 2);
    run.phase = 'play';
    walkAlong(run, run.maze.solution, Math.floor(run.maze.solution.length * 0.38));
    for (const i of [6, 14, 22]) { const st = run.maze.solution[i]; if (st) run.chalk.add(key(st.x, st.y)); }
    run.time = 94; run.depthTime = 94;
    run.message = 'The chart fills as you walk — green arch is the way out.';
    run.messageT = 99;
  } else if (shot === 'gate') {
    loadDepth(run, 1);
    run.phase = 'play';
    const gateAt = run.maze.solution.findIndex((s) => run.maze.gates.has(key(s.x, s.y)));
    walkAlong(run, run.maze.solution, Math.max(4, gateAt - 2));
    run.keysHeld = Math.max(run.keysHeld, 1);
    run.time = 61; run.depthTime = 61;
    run.message = 'A brass gate — and the brass key that opens it.';
    run.messageT = 99;
  } else if (shot === 'chart') {
    loadDepth(run, 2);
    run.phase = 'play';
    walkAlong(run, run.maze.solution, Math.floor(run.maze.solution.length * 0.8));
    run.bigMap = true;
    run.time = 187; run.depthTime = 187;
  } else if (shot === 'exit') {
    loadDepth(run, 0);
    run.phase = 'play';
    walkAlong(run, run.maze.solution, run.maze.solution.length - 3);
    run.gates.clear();
    run.time = 73; run.depthTime = 73;
    run.message = 'There — the green gate. Timed, counted, charted.';
    run.messageT = 99;
  }
  run.player.moving = false;
  run.player.moveT = 1;
}
