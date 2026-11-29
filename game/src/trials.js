// Three harbor trials plus the free yard. Clearing one raises a plaque over the build.

import { findRole } from './sandbox.js';
import { hypot } from './math2.js';
import { MARKS, insideMark } from './yard.js';
import { spawnKeel, spawnSpan, spawnWick } from './plans.js';

export function describeTrial(sandbox) {
  const name = sandbox.trial.name;
  if (sandbox.trial.cleared && sandbox.banner) return sandbox.banner.title;
  if (name === 'ferry') return 'Ferry the wick to the far cradle';
  if (name === 'beacon') return 'Hold the wick above the beacon line';
  if (name === 'break') return 'Break the span so the keel lands in the catch';
  return 'Free yard';
}

export function reviewTrial(sandbox, dt) {
  const trial = sandbox.trial;
  if (trial.cleared || trial.name === 'yard') return;
  if (trial.name === 'ferry') reviewFerry(sandbox, trial, dt);
  else if (trial.name === 'beacon') reviewBeacon(sandbox, trial, dt);
  else if (trial.name === 'break') reviewBreak(sandbox, trial);
}

export function layoutTrial(sandbox, name) {
  sandbox.trial = { name, hold: 0, cleared: false };
  sandbox.banner = null;
  sandbox.hold = true;
  if (name === 'ferry' || name === 'beacon') spawnWick(sandbox, 236, 468);
  if (name === 'break') {
    spawnSpan(sandbox);
    spawnKeel(sandbox, 248, 466);
  }
}

function reviewFerry(sandbox, trial, dt) {
  const wick = findRole(sandbox, 'wick');
  if (wick && insideMark(wick, MARKS.cradle)) trial.hold += dt;
  else trial.hold = 0;
  if (trial.hold > 0.45) {
    raisePlaque(sandbox, 'Trial clear', 'Wick ferried', 'The lantern crossed Lumen Quay on the build you lashed.');
  }
}

function reviewBeacon(sandbox, trial, dt) {
  const wick = findRole(sandbox, 'wick');
  const steady = wick && hypot(wick.vx, wick.vy) < 160;
  if (wick && wick.y < MARKS.beaconY && steady) trial.hold += dt;
  else trial.hold = Math.max(0, trial.hold - dt * 0.35);
  if (trial.hold > 2.4) {
    raisePlaque(sandbox, 'Trial clear', 'Beacon lit', 'The wick held above the beacon line.');
  }
}

function reviewBreak(sandbox, trial) {
  const keel = findRole(sandbox, 'keel');
  const glassLeft = sandbox.bodies.some((body) => body.material === 'glass');
  if (keel && !glassLeft && insideMark(keel, MARKS.basin)) {
    trial.hold = 1;
    raisePlaque(sandbox, 'Trial clear', 'Span broken', 'The glass gave way and the keel sits in the catch.');
  }
}

function raisePlaque(sandbox, kicker, title, detail) {
  sandbox.trial.cleared = true;
  sandbox.banner = { kicker, title, detail };
  sandbox.noises.push('clear');
}

export function tallyLine(sandbox) {
  const parts = sandbox.bodies.filter((body) => !body.fixture).length;
  let fastest = 0;
  for (const body of sandbox.bodies) {
    if (body.static) continue;
    const speed = hypot(body.vx, body.vy);
    if (speed > fastest) fastest = speed;
  }
  const tide = sandbox.hold ? 'tide held' : 'tide live';
  const goal = describeTrial(sandbox);
  return `${parts} parts · ${Math.round(fastest)} px/s · ${tide} · ${goal}`;
}
