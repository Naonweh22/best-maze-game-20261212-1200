// Keyboard and mouse: WASD/arrows walk, Shift hurries, Space chalks, M unfolds the
// chart, click walks to a charted tile along the corridors you have seen.
import { PANEL_W } from './config.js';
import { screenToTile } from './render.js';
import { queuePathTo, dropChalk, loadDepth, nextDepth, createRun } from './world.js';
import { key } from './maze.js';
import { unlockAudio } from './audio.js';

const KEY_DIRS = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};

export function attachInput(canvas, getRun, setRun, view) {
  const input = { dir: null, sprint: false };
  const held = new Set();
  function refreshDir() {
    input.dir = null;
    for (const code of held) if (KEY_DIRS[code]) input.dir = KEY_DIRS[code];
  }
  window.addEventListener('keydown', (event) => {
    const run = getRun();
    unlockAudio();
    if (KEY_DIRS[event.code]) {
      held.add(event.code); refreshDir();
      if (run.phase === 'title') run.phase = 'play';
      event.preventDefault();
      return;
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.sprint = true;
    if (event.code === 'Space') {
      event.preventDefault();
      if (run.phase === 'play') dropChalk(run);
    }
    if (event.code === 'KeyM' && run.phase === 'play') run.bigMap = !run.bigMap;
    if (event.code === 'KeyP' || event.code === 'Escape') {
      if (run.phase === 'play') run.phase = 'pause';
      else if (run.phase === 'pause') run.phase = 'play';
    }
    if (event.code === 'KeyR' && (run.phase === 'play' || run.phase === 'pause')) {
      const score = run.score;
      loadDepth(run, run.depth);
      run.score = score; run.phase = 'play';
    }
    if (event.code === 'Enter') advance(getRun, setRun);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code); refreshDir();
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.sprint = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    unlockAudio();
    const run = getRun();
    if (run.phase !== 'play') { advance(getRun, setRun); return; }
    if (event.clientX >= view.w - PANEL_W) return;
    const tile = screenToTile(run, view, event.clientX, event.clientY);
    // Only charted corridors can be clicked: the dark keeps its secrets.
    if (run.seen.has(key(tile.x, tile.y))) queuePathTo(run, tile.x, tile.y);
  });
  return input;
}

function advance(getRun, setRun) {
  const run = getRun();
  if (run.phase === 'title') run.phase = 'play';
  else if (run.phase === 'clear') nextDepth(run);
  else if (run.phase === 'win') {
    const fresh = createRun((Math.random() * 1e9) | 0);
    fresh.phase = 'play';
    setRun(fresh);
  }
}
