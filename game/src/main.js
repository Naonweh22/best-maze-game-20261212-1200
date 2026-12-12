// Gloomchart entry point: canvas, resize, the frame loop, screenshot staging.
import { createRun, update } from './world.js';
import { draw } from './render.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || ((Math.random() * 1e9) | 0);
let run = createRun(seed);
const shot = params.get('shot');
if (shot) stageShot(run, shot);

const view = { w: innerWidth, h: innerHeight };
function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  view.w = innerWidth; view.h = innerHeight;
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize);
resize();

const input = attachInput(canvas, () => run, (next) => { run = next; }, view);
let last = performance.now(), announced = '';
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!shot) update(run, dt, input);
  draw(ctx, run, view, nowMs / 1000);
  const line = run.phase + ' depth ' + (run.depth + 1) + ' score ' + run.score;
  if (line !== announced) { announced = line; status.textContent = line; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
