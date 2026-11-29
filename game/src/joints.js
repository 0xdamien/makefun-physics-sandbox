// Pins, ropes, welds and winches. A missing partner means the joint is anchored to the quay.

import { applyImpulse, velocityAt } from './bodies.js';
import { clamp, localOf, worldOf, wrapAngle } from './math2.js';

export function makePin(a, b, wx, wy) {
  const [ax, ay] = localOf(a, wx, wy);
  if (!b) return { type: 'pin', a, b: null, ax, ay, wx, wy };
  const [bx, by] = localOf(b, wx, wy);
  return { type: 'pin', a, b, ax, ay, bx, by };
}

export function makeRope(a, b, axWorld, ayWorld, bxWorld, byWorld) {
  const [ax, ay] = localOf(a, axWorld, ayWorld);
  const [bx, by] = localOf(b, bxWorld, byWorld);
  const max = Math.max(28, Math.hypot(bxWorld - axWorld, byWorld - ayWorld));
  return { type: 'rope', a, b, ax, ay, bx, by, max };
}

export function makeWeld(a, b, wx, wy) {
  const joint = makePin(a, b, wx, wy);
  joint.type = 'weld';
  joint.ref = b ? wrapAngle(b.a - a.a) : a.a;
  return joint;
}

export function makeWinch(a, b, wx, wy, rate) {
  const joint = makePin(a, b, wx, wy);
  joint.type = 'winch';
  joint.rate = rate;
  joint.torque = 9e7;
  return joint;
}

export function solveJoints(joints, dt) {
  for (const joint of joints) {
    if (!joint.a || (joint.b === undefined)) continue;
    if (joint.type === 'rope') solveRope(joint, dt);
    else solvePin(joint, dt);
    if (joint.type === 'weld') solveWeldAngle(joint, dt);
    if (joint.type === 'winch') solveWinch(joint, dt);
  }
}

function anchors(joint) {
  const pa = worldOf(joint.a, joint.ax, joint.ay);
  const pb = joint.b ? worldOf(joint.b, joint.bx, joint.by) : [joint.wx, joint.wy];
  return { ax: pa[0], ay: pa[1], bx: pb[0], by: pb[1] };
}

function solvePin(joint, dt) {
  const { ax, ay, bx, by } = anchors(joint);
  for (let axis = 0; axis < 2; axis++) {
    const nx = axis === 0 ? 1 : 0;
    const ny = axis === 0 ? 0 : 1;
    const err = (ax - bx) * nx + (ay - by) * ny;
    const [vax, vay] = velocityAt(joint.a, ax, ay);
    const [vbx, vby] = joint.b ? velocityAt(joint.b, bx, by) : [0, 0];
    const rv = (vax - vbx) * nx + (vay - vby) * ny;
    const k = massAlong(joint.a, joint.b, ax, ay, bx, by, nx, ny);
    if (k === 0) continue;
    const bias = clamp(0.28 * err / dt, -220, 220);
    const scalar = (-bias - rv) / k;
    applyImpulse(joint.a, scalar * nx, scalar * ny, ax, ay);
    if (joint.b) applyImpulse(joint.b, -scalar * nx, -scalar * ny, bx, by);
  }
}

function solveRope(joint, dt) {
  const { ax, ay, bx, by } = anchors(joint);
  let dx = bx - ax;
  let dy = by - ay;
  let dist = Math.hypot(dx, dy);
  if (dist < 1e-4) return;
  if (dist <= joint.max) return;
  const nx = dx / dist;
  const ny = dy / dist;
  const [vax, vay] = velocityAt(joint.a, ax, ay);
  const [vbx, vby] = velocityAt(joint.b, bx, by);
  const rv = (vbx - vax) * nx + (vby - vay) * ny;
  const k = massAlong(joint.a, joint.b, ax, ay, bx, by, nx, ny);
  if (k === 0) return;
  const bias = clamp(0.45 * (dist - joint.max) / dt, 0, 280);
  const scalar = (rv + bias) / k;
  if (scalar <= 0) return;
  applyImpulse(joint.a, scalar * nx, scalar * ny, ax, ay);
  applyImpulse(joint.b, -scalar * nx, -scalar * ny, bx, by);
}

function solveWeldAngle(joint, dt) {
  const a = joint.a;
  const b = joint.b;
  if (!b) {
    if (a.iI === 0 || a.grabbed) return;
    const err = wrapAngle(a.a - joint.ref);
    const bias = clamp(0.4 * err / dt, -8, 8);
    const impulse = (-bias - a.w) / a.iI;
    a.w += impulse * a.iI;
    return;
  }
  const k = a.iI + b.iI;
  if (k === 0) return;
  const err = wrapAngle(b.a - a.a - joint.ref);
  const rv = b.w - a.w;
  const bias = clamp(0.4 * err / dt, -8, 8);
  const impulse = (-bias - rv) / k;
  if (!a.grabbed && !a.static) a.w -= impulse * a.iI;
  if (!b.grabbed && !b.static) b.w += impulse * b.iI;
}

function solveWinch(joint, dt) {
  const a = joint.a;
  const b = joint.b;
  const iA = a.static || a.grabbed ? 0 : a.iI;
  const iB = !b || b.static || b.grabbed ? 0 : b.iI;
  const k = iA + iB;
  if (k === 0) return;
  const current = (a.static || a.grabbed ? 0 : a.w) - (b && !b.static && !b.grabbed ? b.w : 0);
  let impulse = (joint.rate - current) / k;
  const maxImpulse = joint.torque * dt;
  impulse = clamp(impulse, -maxImpulse, maxImpulse);
  if (iA > 0) a.w += impulse * a.iI;
  if (b && iB > 0) b.w -= impulse * b.iI;
}

function massAlong(a, b, ax, ay, bx, by, nx, ny) {
  const rax = ax - a.x;
  const ray = ay - a.y;
  const rbx = b ? bx - b.x : 0;
  const rby = b ? by - b.y : 0;
  const rnA = rax * ny - ray * nx;
  const rnB = rbx * ny - rby * nx;
  const iA = a.static || a.grabbed ? 0 : a.iI;
  const iB = !b || b.static || b.grabbed ? 0 : b.iI;
  const mA = a.static || a.grabbed ? 0 : a.im;
  const mB = !b || b.static || b.grabbed ? 0 : b.im;
  return mA + mB + iA * rnA * rnA + iB * rnB * rnB;
}
