// Rigid bodies: circles and boxes, with mass from the material and the shape's area.

import { MATERIALS } from './materials.js';
import { localOf, worldOf } from './math2.js';

export function createBody(spec) {
  const mat = MATERIALS[spec.material] || MATERIALS.oak;
  const shape = spec.shape === 'circle'
    ? { kind: 'circle', r: spec.r }
    : { kind: 'box', hw: spec.hw, hh: spec.hh };
  const area = shape.kind === 'circle' ? Math.PI * shape.r * shape.r : shape.hw * shape.hh * 4;
  const mass = spec.static ? 0 : Math.max(0.001, mat.density * area);
  let inertia = 0;
  if (!spec.static && shape.kind === 'circle') inertia = 0.5 * mass * shape.r * shape.r;
  if (!spec.static && shape.kind === 'box') inertia = mass * (shape.hw * shape.hw + shape.hh * shape.hh) / 3;
  const radius = shape.kind === 'circle' ? shape.r : Math.hypot(shape.hw, shape.hh);
  return {
    id: 0,
    shape,
    material: spec.material,
    x: spec.x,
    y: spec.y,
    a: spec.a || 0,
    vx: spec.vx || 0,
    vy: spec.vy || 0,
    w: spec.w || 0,
    mass,
    im: mass > 0 ? 1 / mass : 0,
    iI: inertia > 0 ? 1 / inertia : 0,
    area,
    radius,
    friction: mat.friction,
    restitution: mat.restitution,
    drag: mat.drag,
    fragile: !!mat.fragile && !spec.static,
    thrust: spec.thrust ?? mat.thrust ?? 0,
    fuel: spec.fuel ?? mat.fuel ?? 0,
    role: spec.role || '',
    static: !!spec.static,
    fixture: !!spec.fixture,
    grabbed: false,
    grabX: spec.x,
    grabY: spec.y,
    throwVx: 0,
    throwVy: 0,
    trail: [],
    tint: mat.tint,
  };
}

export function boxVertices(body) {
  const { hw, hh } = body.shape;
  return [[hw, hh], [-hw, hh], [-hw, -hh], [hw, -hh]].map(([x, y]) => worldOf(body, x, y));
}

export function pointInBody(body, x, y, pad = 0) {
  if (body.shape.kind === 'circle') {
    const dx = x - body.x;
    const dy = y - body.y;
    const r = body.shape.r + pad;
    return dx * dx + dy * dy <= r * r;
  }
  const [lx, ly] = localOf(body, x, y);
  return Math.abs(lx) <= body.shape.hw + pad && Math.abs(ly) <= body.shape.hh + pad;
}

export function closestOnBox(body, x, y) {
  const [lx, ly] = localOf(body, x, y);
  const hw = body.shape.hw;
  const hh = body.shape.hh;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  const [wx, wy] = worldOf(body, cx, cy);
  const inside = lx >= -hw && lx <= hw && ly >= -hh && ly <= hh;
  return { x: wx, y: wy, inside, lx, ly, hw, hh };
}

export function applyImpulse(body, ix, iy, px, py) {
  if (body.static || body.grabbed || body.im === 0) return;
  const rx = px - body.x;
  const ry = py - body.y;
  body.vx += ix * body.im;
  body.vy += iy * body.im;
  body.w += (rx * iy - ry * ix) * body.iI;
}

export function velocityAt(body, px, py) {
  if (body.static || body.grabbed) return [0, 0];
  const rx = px - body.x;
  const ry = py - body.y;
  return [body.vx - body.w * ry, body.vy + body.w * rx];
}
