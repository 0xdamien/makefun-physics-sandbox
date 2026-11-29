// Wires the yard, the spawn toolbar and the tide clock.

import { playImpact, playNoise, setEmberHum, setMuted, unlockAudio } from './audio.js';
import { spawnKite, spawnSkiff, spawnSpan, spawnTower } from './plans.js';
import { drawYard, viewOf, yardFromClient } from './render.js';
import { createSandbox, stepSandbox, sweepBuilds } from './sandbox.js';
import { prepareShot } from './shots.js';
import { createTools, keyDown, keyUp, nudgeAngle, pointerDown, pointerMove, pointerUp, selectTool, toolHint } from './tools.js';
import { layoutTrial, reviewTrial, tallyLine } from './trials.js';
import { furnishQuay } from './yard.js';

const GRAVITY = [
  { id: 'calm', g: 420, label: 'Calm g' },
  { id: 'dock', g: 980, label: 'Dock g' },
  { id: 'gale', g: 1680, label: 'Gale g' },
];

const sandbox = createSandbox();
const tools = createTools(sandbox);
furnishQuay(sandbox);

const canvas = document.getElementById('yard');
const ctx = canvas.getContext('2d');
const shotName = new URLSearchParams(location.search).get('shot');
let freeze = false;
let last = performance.now();
let acc = 0;
let gravityIndex = 1;
let soundOff = false;
let view = { s: 1, ox: 0, oy: 0 };
if (shotName && prepareShot(shotName, sandbox, tools)) freeze = true;

fitCanvas();
paintChrome();

function frame(now) {
  const elapsed = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!freeze) {
    acc += elapsed;
    let steps = 0;
    while (acc >= 1 / 60 && steps < 3) {
      tick(1 / 60);
      acc -= 1 / 60;
      steps += 1;
    }
  }
  view = drawYard(ctx, sandbox, tools);
  paintChrome();
  if (freeze && !window.__lumenReady) window.__lumenReady = true;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

window.addEventListener('resize', fitCanvas);

canvas.addEventListener('pointerdown', (event) => {
  unlockAudio();
  canvas.setPointerCapture(event.pointerId);
  const [x, y] = yardFromClient(event, canvas, view);
  pointerDown(tools, x, y, event.button);
  paintChrome();
});

canvas.addEventListener('pointermove', (event) => {
  const [x, y] = yardFromClient(event, canvas, view);
  pointerMove(tools, x, y);
});

window.addEventListener('pointerup', () => pointerUp(tools));

canvas.addEventListener('contextmenu', (event) => event.preventDefault());

canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  nudgeAngle(tools, Math.sign(event.deltaY) * 0.08);
}, { passive: false });

window.addEventListener('keydown', (event) => {
  if (event.code === 'Space') {
    event.preventDefault();
    sandbox.hold = !sandbox.hold;
    return;
  }
  if (event.code === 'KeyG') {
    gravityIndex = (gravityIndex + 1) % GRAVITY.length;
    sandbox.gravity = GRAVITY[gravityIndex].g;
    return;
  }
  if (event.code === 'KeyM') {
    toggleSound();
    return;
  }
  const before = tools.tool;
  keyDown(tools, event);
  if (tools.tool !== before) paintChrome();
});

window.addEventListener('keyup', (event) => keyUp(tools, event));

document.getElementById('toolbar').addEventListener('click', (event) => {
  const button = event.target.closest('[data-tool]');
  if (!button) return;
  unlockAudio();
  selectTool(tools, button.dataset.tool);
  paintChrome();
});

document.getElementById('plans').addEventListener('click', (event) => {
  const button = event.target.closest('[data-plan]');
  if (!button) return;
  unlockAudio();
  loadPlan(button.dataset.plan);
});

document.getElementById('trials').addEventListener('click', (event) => {
  const button = event.target.closest('[data-trial]');
  if (!button) return;
  unlockAudio();
  sweepBuilds(sandbox);
  layoutTrial(sandbox, button.dataset.trial);
  paintChrome();
});

document.getElementById('sweep').addEventListener('click', () => {
  sweepBuilds(sandbox);
  sandbox.hold = true;
  paintChrome();
});

document.getElementById('tide').addEventListener('click', () => {
  sandbox.hold = !sandbox.hold;
});

document.getElementById('gravity').addEventListener('click', () => {
  gravityIndex = (gravityIndex + 1) % GRAVITY.length;
  sandbox.gravity = GRAVITY[gravityIndex].g;
});

document.getElementById('mute').addEventListener('click', () => {
  unlockAudio();
  toggleSound();
});

function tick(dt) {
  stepSandbox(sandbox, dt);
  if (!sandbox.hold) reviewTrial(sandbox, dt);
  let loudest = 0;
  for (const hit of sandbox.impacts) if (hit.mag > loudest) loudest = hit.mag;
  if (loudest > 0) playImpact(loudest);
  sandbox.impacts.length = 0;
  for (const noise of sandbox.noises) playNoise(noise);
  sandbox.noises.length = 0;
  const thrusting = !sandbox.hold && sandbox.bodies.some((body) => body.thrust > 0 && body.fuel > 0);
  setEmberHum(thrusting);
}

function loadPlan(name) {
  sweepBuilds(sandbox);
  sandbox.hold = true;
  if (name === 'skiff') spawnSkiff(sandbox, 520, 492);
  if (name === 'tower') spawnTower(sandbox, 640, 512);
  if (name === 'span') spawnSpan(sandbox);
  if (name === 'kite') spawnKite(sandbox, 720, 300);
  paintChrome();
}

function paintChrome() {
  for (const button of document.querySelectorAll('[data-tool]')) {
    button.classList.toggle('selected', button.dataset.tool === tools.tool);
  }
  for (const button of document.querySelectorAll('[data-trial]')) {
    button.classList.toggle('selected', button.dataset.trial === sandbox.trial.name);
  }
  const tide = document.getElementById('tide');
  tide.textContent = sandbox.hold ? 'Tide held' : 'Tide live';
  tide.classList.toggle('live', !sandbox.hold);
  document.getElementById('gravity').textContent = GRAVITY[gravityIndex].label;
  document.getElementById('tally').textContent = tallyLine(sandbox);
  document.getElementById('hint').textContent = toolHint(tools.tool);
  const plaque = document.getElementById('plaque');
  if (!sandbox.banner) {
    plaque.classList.remove('show');
  } else {
    plaque.classList.add('show');
    plaque.querySelector('.kicker').textContent = sandbox.banner.kicker;
    plaque.querySelector('h3').textContent = sandbox.banner.title;
    plaque.querySelector('.detail').textContent = sandbox.banner.detail;
  }
  const mute = document.getElementById('mute');
  mute.textContent = soundOff ? 'Sound off' : 'Sound on';
  mute.dataset.muted = soundOff ? '1' : '0';
}

function toggleSound() {
  soundOff = !soundOff;
  setMuted(soundOff);
}

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
  canvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
  view = viewOf(canvas);
}

