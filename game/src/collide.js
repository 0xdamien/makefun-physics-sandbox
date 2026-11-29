// Contact generation and a sequential impulse solver for circles and boxes.

import { applyImpulse, boxVertices, closestOnBox, velocityAt } from './bodies.js';
import { clamp } from './math2.js';

const BREAK_SPEED = 260;

export function gatherContacts(bodies, reach = 0) {
  const contacts = [];
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i];
      const b = bodies[j];
      if ((a.static || a.grabbed) && (b.static || b.grabbed)) continue;
      if (Math.abs(a.x - b.x) > a.radius + b.radius + reach + 2) continue;
      if (Math.abs(a.y - b.y) > a.radius + b.radius + reach + 2) continue;
      const hit = pairContact(a, b, reach);
      if (hit) contacts.push(hit);
    }
  }
  return contacts;
}

export function prepareContacts(contacts) {
  for (const contact of contacts) {
    contact.jn = contact.points.map(() => 0);
    contact.jt = contact.points.map(() => 0);
    contact.vn0 = contact.points.map((_, index) => approachSpeed(contact, index));
  }
}

export function solveContactPass(contacts, breaks, iter) {
  for (const contact of contacts) solveOneContact(contact, iter, breaks);
}

export function relaxOverlaps(bodies) {
  for (let pass = 0; pass < 6; pass++) {
    const contacts = gatherContacts(bodies);
    let worst = 0;
    for (const contact of contacts) {
      worst = Math.max(worst, contact.pen);
      const slop = 0.7;
      const corr = Math.max(contact.pen - slop, 0) * 0.55;
      if (corr <= 0) continue;
      const imA = contact.a.static || contact.a.grabbed ? 0 : contact.a.im;
      const imB = contact.b.static || contact.b.grabbed ? 0 : contact.b.im;
      const im = imA + imB;
      if (im === 0) continue;
      contact.a.x -= contact.nx * corr * (imA / im);
      contact.a.y -= contact.ny * corr * (imA / im);
      contact.b.x += contact.nx * corr * (imB / im);
      contact.b.y += contact.ny * corr * (imB / im);
    }
    if (worst < 1.25) break;
  }
}

function approachSpeed(contact, index) {
  const px = contact.points[index][0];
  const py = contact.points[index][1];
  const [vax, vay] = velocityAt(contact.a, px, py);
  const [vbx, vby] = velocityAt(contact.b, px, py);
  return (vbx - vax) * contact.nx + (vby - vay) * contact.ny;
}

function solveOneContact(contact, iter, breaks) {
  const { a, b, nx, ny, points } = contact;
  const tx = -ny;
  const ty = nx;
  const eMix = Math.min(a.restitution, b.restitution);
  const mu = (a.friction + b.friction) * 0.5;
  for (let i = 0; i < points.length; i++) {
    const px = points[i][0];
    const py = points[i][1];
    const k = massAtPoint(a, b, px, py, nx, ny);
    if (k === 0) continue;
    const [vax, vay] = velocityAt(a, px, py);
    const [vbx, vby] = velocityAt(b, px, py);
    const rvx = vbx - vax;
    const rvy = vby - vay;
    const vn = rvx * nx + rvy * ny;
    if (iter === 0) contact.vn0[i] = vn;
    const e = contact.vn0[i] < -BREAK_SPEED ? eMix : 0;
    let scalar = (-e * contact.vn0[i] - vn) / k;
    const next = Math.max(contact.jn[i] + scalar, 0);
    scalar = next - contact.jn[i];
    contact.jn[i] = next;
    applyImpulse(b, scalar * nx, scalar * ny, px, py);
    applyImpulse(a, -scalar * nx, -scalar * ny, px, py);
    if (iter === 0 && contact.vn0[i] < -BREAK_SPEED) {
      if (a.fragile) breaks.push(a.id);
      if (b.fragile) breaks.push(b.id);
    }
    const kt = massAtPoint(a, b, px, py, tx, ty);
    if (kt === 0) continue;
    const [vax2, vay2] = velocityAt(a, px, py);
    const [vbx2, vby2] = velocityAt(b, px, py);
    const vt = (vbx2 - vax2) * tx + (vby2 - vay2) * ty;
    let tangent = -vt / kt;
    const maxF = mu * contact.jn[i];
    const nextT = clamp(contact.jt[i] + tangent, -maxF, maxF);
    tangent = nextT - contact.jt[i];
    contact.jt[i] = nextT;
    applyImpulse(b, tangent * tx, tangent * ty, px, py);
    applyImpulse(a, -tangent * tx, -tangent * ty, px, py);
  }
}

function massAtPoint(a, b, px, py, nx, ny) {
  const rax = px - a.x;
  const ray = py - a.y;
  const rbx = px - b.x;
  const rby = py - b.y;
  const rnA = rax * ny - ray * nx;
  const rnB = rbx * ny - rby * nx;
  const iA = a.static || a.grabbed ? 0 : a.iI;
  const iB = b.static || b.grabbed ? 0 : b.iI;
  const mA = a.static || a.grabbed ? 0 : a.im;
  const mB = b.static || b.grabbed ? 0 : b.im;
  return mA + mB + iA * rnA * rnA + iB * rnB * rnB;
}

function pairContact(a, b, reach) {
  if (a.shape.kind === 'circle' && b.shape.kind === 'circle') return circleCircle(a, b, reach);
  if (a.shape.kind === 'circle' && b.shape.kind === 'box') return circleBox(a, b, false, reach);
  if (a.shape.kind === 'box' && b.shape.kind === 'circle') return circleBox(b, a, true, reach);
  return boxBox(a, b, reach);
}

function circleCircle(a, b, reach) {
  let dx = b.x - a.x;
  let dy = b.y - a.y;
  let dist = Math.hypot(dx, dy);
  const rad = a.shape.r + b.shape.r;
  if (dist >= rad + reach) return null;
  if (dist < 1e-5) {
    dx = 1;
    dy = 0;
    dist = 1;
  }
  const nx = dx / dist;
  const ny = dy / dist;
  const px = a.x + nx * (a.shape.r - (rad - dist) * 0.5);
  const py = a.y + ny * (a.shape.r - (rad - dist) * 0.5);
  return { a, b, nx, ny, pen: rad - dist, points: [[px, py]] };
}

function circleBox(circle, box, flipped, reach) {
  const hit = closestOnBox(box, circle.x, circle.y);
  const r = circle.shape.r;
  if (hit.inside) {
    const penLeft = hit.hw + hit.lx;
    const penRight = hit.hw - hit.lx;
    const penUp = hit.hh + hit.ly;
    const penDown = hit.hh - hit.ly;
    let min = penLeft;
    let lnx = -1;
    let lny = 0;
    if (penRight < min) { min = penRight; lnx = 1; lny = 0; }
    if (penUp < min) { min = penUp; lnx = 0; lny = -1; }
    if (penDown < min) { min = penDown; lnx = 0; lny = 1; }
    const c = Math.cos(box.a);
    const s = Math.sin(box.a);
    let nx = c * lnx - s * lny;
    let ny = s * lnx + c * lny;
    const pen = min + r;
    const px = circle.x;
    const py = circle.y;
    if (flipped) return { a: box, b: circle, nx, ny, pen, points: [[px, py]] };
    return { a: circle, b: box, nx: -nx, ny: -ny, pen, points: [[px, py]] };
  }
  const dx = circle.x - hit.x;
  const dy = circle.y - hit.y;
  const dist = Math.hypot(dx, dy);
  if (dist >= r + reach) return null;
  const nx = dist > 1e-5 ? dx / dist : 0;
  const ny = dist > 1e-5 ? dy / dist : -1;
  const pen = r - dist;
  const px = hit.x;
  const py = hit.y;
  if (flipped) return { a: box, b: circle, nx, ny, pen, points: [[px, py]] };
  return { a: circle, b: box, nx: -nx, ny: -ny, pen, points: [[px, py]] };
}

function boxBox(a, b, reach) {
  const axes = boxAxes(a).concat(boxAxes(b));
  let pen = Infinity;
  let nx = 0;
  let ny = 1;
  for (const axis of axes) {
    const pa = project(a, axis[0], axis[1]);
    const pb = project(b, axis[0], axis[1]);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= -reach) return null;
    if (overlap < pen) {
      pen = overlap;
      nx = axis[0];
      ny = axis[1];
    }
  }
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * nx + dy * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  const points = manifoldPoints(a, b, nx, ny);
  return { a, b, nx, ny, pen, points };
}

function boxAxes(body) {
  const c = Math.cos(body.a);
  const s = Math.sin(body.a);
  return [[c, s], [-s, c]];
}

function project(body, ax, ay) {
  const verts = boxVertices(body);
  let min = Infinity;
  let max = -Infinity;
  for (const v of verts) {
    const d = v[0] * ax + v[1] * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function manifoldPoints(ref, inc, nx, ny) {
  const fromInc = facePoints(ref, inc, nx, ny);
  const fromRef = facePoints(inc, ref, -nx, -ny);
  const span = (pts) => {
    if (pts.length < 2) return 0;
    const dx = pts[0][0] - pts[1][0];
    const dy = pts[0][1] - pts[1][1];
    return dx * dx + dy * dy;
  };
  return span(fromInc) >= span(fromRef) ? fromInc : fromRef;
}

function facePoints(ref, inc, nx, ny) {
  const verts = boxVertices(inc);
  const support = supportPoint(ref, nx, ny);
  const scored = verts.map(([x, y]) => ({
    x,
    y,
    sep: (x - support[0]) * nx + (y - support[1]) * ny,
  }));
  scored.sort((p, q) => p.sep - q.sep);
  const out = [[scored[0].x, scored[0].y]];
  if (scored[1] && scored[1].sep < scored[0].sep + 8) {
    const dx = scored[1].x - scored[0].x;
    const dy = scored[1].y - scored[0].y;
    if (dx * dx + dy * dy > 25) out.push([scored[1].x, scored[1].y]);
  }
  return out;
}

function supportPoint(body, nx, ny) {
  const verts = boxVertices(body);
  let best = verts[0];
  let bestD = -Infinity;
  for (const v of verts) {
    const d = v[0] * nx + v[1] * ny;
    if (d > bestD) {
      bestD = d;
      best = v;
    }
  }
  return best;
}
