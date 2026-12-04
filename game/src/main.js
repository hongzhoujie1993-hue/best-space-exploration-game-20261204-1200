// Boot and the fixed-step loop: one job — wire the pieces together and
// run the game at 60 steps a second, rendering every frame.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H } from './config.js';
import { createWorld, stepWorld, fireLaser, tryScan, resetWorld, distToHome } from './world.js';
import { stepShip } from './ship.js';
import { drawWorld } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createUI } from './ui.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot') || '';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const world = createWorld(seed);
const input = createInput(canvas);
const audio = createAudio();
const ui = createUI(world, audio);

let lastScanDone = 0;

function step(dt) {
  if (world.status !== 'playing') return;
  const events = [];
  stepShip(world, input.flight(), dt);
  stepWorld(world, dt, events);
  for (const e of events) audio.play(e);
  if (world.stats.scanned > lastScanDone) {
    lastScanDone = world.stats.scanned;
    audio.play('scanDone');
  }
  if (world.ship.thrusting) audio.startThrust();
  else audio.stopThrust();
}

function screenToWorld(sx, sy) {
  // The canvas is drawn at VIEW size; the camera centres on the ship.
  const camX = Math.max(VIEW_W / 2, Math.min(WORLD_W - VIEW_W / 2, world.ship.x));
  const camY = Math.max(VIEW_H / 2, Math.min(WORLD_H - VIEW_H / 2, world.ship.y));
  return { x: sx + camX - VIEW_W / 2, y: sy + camY - VIEW_H / 2 };
}

function handleInput() {
  if (input.wasPressed('Enter')) {
    if (world.status === 'title' || world.status === 'over' || world.status === 'win') {
      startGame();
    }
  }
  if (input.wasPressed('KeyR')) {
    if (world.status !== 'title') startGame();
  }
  if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
    if (world.status === 'playing') { world.status = 'paused'; audio.stopThrust(); }
    else if (world.status === 'paused') world.status = 'playing';
  }
  if (input.wasPressed('KeyM')) {
    const muted = audio.toggleMute();
    document.getElementById('mute-state').textContent = muted ? 'MUTED' : 'SOUND ON';
  }
  if (world.status !== 'playing') return;
  if (input.wasPressed('KeyE')) {
    if (tryScan(world)) audio.play('scan');
  }
  if (input.wasPressed('Space')) {
    const w = screenToWorld(input.mouse.x, input.mouse.y);
    if (fireLaser(world, w.x, w.y)) audio.play('laser');
  }
  if (input.mouse.clicked) {
    // A click on empty space sets an autopilot course; a click on a
    // rock fires the mining laser at it instead.
    const w = screenToWorld(input.mouse.clickX, input.mouse.clickY);
    const rock = world.asteroids.find(
      (a) => !a.mined && Math.hypot(w.x - a.x, w.y - a.y) < a.r + 12);
    if (rock) {
      if (fireLaser(world, rock.x, rock.y)) audio.play('laser');
    } else {
      world.nav = { x: w.x, y: w.y };
      audio.play('click');
    }
  }
}

function startGame() {
  resetWorld(world, seed);
  ui.reset();
  lastScanDone = 0;
  audio.unlock();
  if (shot) stageShot(world, step, shot);
  window.__shotReady = true;
}

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('again-btn').addEventListener('click', startGame);
document.getElementById('win-again-btn').addEventListener('click', startGame);
document.getElementById('resume-btn').addEventListener('click', () => {
  if (world.status === 'paused') world.status = 'playing';
});
document.getElementById('scan-btn').addEventListener('click', () => {
  if (world.status === 'playing' && tryScan(world)) audio.play('scan');
});
document.getElementById('title-how').addEventListener('click', () => {
  document.getElementById('howto').classList.toggle('hidden');
});

// The loop: fixed 1/60 s steps, render every animation frame.
let acc = 0;
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  handleInput();
  acc += dt;
  while (acc >= 1 / 60) {
    step(1 / 60);
    acc -= 1 / 60;
  }
  drawWorld(ctx, world);
  ui.update();
  input.endFrame();
  requestAnimationFrame(frame);
}

// Staged shots start at once; the plain game waits on the title screen.
if (shot) {
  startGame();
} else {
  window.__shotReady = true;
}
requestAnimationFrame(frame);

// For the play-tester and the screenshot driver.
window.__game = world;
window.__start = startGame;
window.__scanNow = () => tryScan(world);
