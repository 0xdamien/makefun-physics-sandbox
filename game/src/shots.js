// Poses the yard for the four stills. Each one is the game's own solver, stepped a fixed way.

import { findRole, stepSandbox } from './sandbox.js';
import { spawnFrame, spawnSkiff, spawnTower } from './plans.js';
import { reviewTrial } from './trials.js';

export function prepareShot(name, sandbox, tools) {
  if (name === 'motion') return poseMotion(sandbox, tools);
  if (name === 'collapse') return poseCollapse(sandbox, tools);
  if (name === 'toolbar') return poseToolbar(sandbox, tools);
  if (name === 'result') return poseResult(sandbox, tools);
  return false;
}

function poseMotion(sandbox, tools) {
  spawnSkiff(sandbox, 420, 498);
  tools.tool = 'hand';
  runUntil(sandbox, 150, () => {
    const wick = findRole(sandbox, 'wick');
    return !!wick && wick.x > 640;
  });
  return true;
}

function poseCollapse(sandbox, tools) {
  spawnTower(sandbox, 600, 508);
  tools.tool = 'hand';
  runUntil(sandbox, 200, () => {
    const top = highestBrass(sandbox);
    return !!top && Math.abs(top.a) > 1.05;
  });
  return true;
}

function poseToolbar(sandbox, tools) {
  sandbox.hold = true;
  spawnFrame(sandbox, 640, 468);
  tools.tool = 'plate';
  tools.angle = -0.42;
  tools.pointer = { x: 760, y: 392 };
  tools.cursor = { x: 760, y: 392 };
  return true;
}

function poseResult(sandbox, tools) {
  const built = spawnSkiff(sandbox, 900, 500);
  if (built.ember) built.ember.fuel = 0;
  tools.tool = 'hand';
  sandbox.trial = { name: 'ferry', hold: 0, cleared: false };
  runUntil(sandbox, 120, () => sandbox.trial.cleared);
  return true;
}

function runUntil(sandbox, maxFrames, done) {
  sandbox.hold = false;
  for (let frame = 0; frame < maxFrames; frame++) {
    stepSandbox(sandbox, 1 / 60);
    reviewTrial(sandbox, 1 / 60);
    if (done()) return frame + 1;
  }
  return maxFrames;
}

function highestBrass(sandbox) {
  let top = null;
  for (const body of sandbox.bodies) {
    if (body.material !== 'brass') continue;
    if (!top || body.y < top.y) top = body;
  }
  return top;
}
