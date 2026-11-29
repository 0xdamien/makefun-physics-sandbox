// The tide: gravity, buoyancy, drag, thrust, contacts and joints on a fixed step.

import { createBody } from './bodies.js';
import { gatherContacts, prepareContacts, relaxOverlaps, solveContactPass } from './collide.js';
import { solveJoints } from './joints.js';
import { clamp, hypot, worldOf } from './math2.js';

export const PART_CAP = 70;
const WATER_DENSITY = 1;

export function createSandbox() {
  return {
    bodies: [],
    joints: [],
    gravity: 980,
    hold: true,
    time: 0,
    tick: 0,
    nextId: 1,
    nextJoint: 1,
    water: { x0: 300, x1: 1060, surface: 536 },
    flashes: [],
    foam: [],
    impacts: [],
    noises: [],
    breaks: [],
    undo: [],
    banner: null,
    trial: { name: 'yard', hold: 0, cleared: false },
    selected: 0,
  };
}

export function addBody(sandbox, spec) {
  if (!spec.static && !spec.fixture) {
    const built = sandbox.bodies.filter((body) => !body.fixture).length;
    if (built >= PART_CAP) {
      sandbox.noises.push('full');
      return null;
    }
  }
  const body = createBody(spec);
  body.id = sandbox.nextId++;
  sandbox.bodies.push(body);
  if (!body.fixture) sandbox.undo.push({ kind: 'body', id: body.id });
  return body;
}

export function removeBody(sandbox, id) {
  const body = findBody(sandbox, id);
  if (!body || body.fixture) return;
  sandbox.bodies = sandbox.bodies.filter((item) => item.id !== id);
  sandbox.joints = sandbox.joints.filter((joint) => joint.a.id !== id && (!joint.b || joint.b.id !== id));
  if (sandbox.selected === id) sandbox.selected = 0;
}

export function addJoint(sandbox, joint) {
  if (!joint) return null;
  joint.id = sandbox.nextJoint++;
  sandbox.joints.push(joint);
  sandbox.undo.push({ kind: 'joint', id: joint.id });
  return joint;
}

export function removeJoint(sandbox, id) {
  sandbox.joints = sandbox.joints.filter((joint) => joint.id !== id);
}

export function findBody(sandbox, id) {
  return sandbox.bodies.find((body) => body.id === id) || null;
}

export function findRole(sandbox, role) {
  return sandbox.bodies.find((body) => body.role === role) || null;
}

export function sweepBuilds(sandbox) {
  sandbox.bodies = sandbox.bodies.filter((body) => body.fixture);
  sandbox.joints = [];
  sandbox.undo = [];
  sandbox.foam = [];
  sandbox.flashes = [];
  sandbox.banner = null;
  sandbox.selected = 0;
  sandbox.trial = { name: 'yard', hold: 0, cleared: false };
}

export function undoLast(sandbox) {
  const item = sandbox.undo.pop();
  if (!item) return;
  if (item.kind === 'body') removeBody(sandbox, item.id);
  else removeJoint(sandbox, item.id);
}

export function stepSandbox(sandbox, dt) {
  if (sandbox.hold) {
    applyGrabs(sandbox);
    relaxOverlaps(sandbox.bodies);
    for (const body of sandbox.bodies) {
      if (!body.static) {
        body.vx = 0;
        body.vy = 0;
        body.w = 0;
      }
    }
    return;
  }
  const sub = 4;
  const h = dt / sub;
  for (let i = 0; i < sub; i++) substep(sandbox, h);
  sandbox.time += dt;
  sandbox.tick += 1;
  ageDecor(sandbox, dt);
  rememberTrails(sandbox);
  applyBreaks(sandbox);
}

function substep(sandbox, dt) {
  applyGrabs(sandbox);
  integrateForces(sandbox, dt);
  const contacts = gatherContacts(sandbox.bodies, 1.8);
  prepareContacts(contacts);
  noteImpacts(sandbox, contacts);
  for (let i = 0; i < 8; i++) {
    solveJoints(sandbox.joints, dt);
    solveContactPass(contacts, sandbox.breaks, i);
  }
  for (const body of sandbox.bodies) {
    if (body.static || body.grabbed) continue;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.a += body.w * dt;
    if (body.y > 668) {
      body.y = 668;
      if (body.vy > 0) body.vy = 0;
    }
    if (body.x < 18) {
      body.x = 18;
      if (body.vx < 0) body.vx = 0;
    }
    if (body.x > 1262) {
      body.x = 1262;
      if (body.vx > 0) body.vx = 0;
    }
    body.vx = clamp(body.vx, -720, 720);
    body.vy = clamp(body.vy, -720, 720);
    body.w = clamp(body.w, -12, 12);
  }
  relaxOverlaps(sandbox.bodies);
}

function applyGrabs(sandbox) {
  for (const body of sandbox.bodies) {
    if (!body.grabbed) continue;
    body.x = body.grabX;
    body.y = body.grabY;
    body.vx = 0;
    body.vy = 0;
    body.w = 0;
  }
}

function integrateForces(sandbox, dt) {
  const g = sandbox.gravity;
  for (const body of sandbox.bodies) {
    if (body.static || body.grabbed) continue;
    let ax = 0;
    let ay = g;
    const speed = hypot(body.vx, body.vy);
    const quad = 0.0024 * body.drag;
    ax -= body.vx * speed * quad;
    ay -= body.vy * speed * quad;
    ax -= body.vx * body.drag * 0.18;
    ay -= body.vy * body.drag * 0.18;
    const wet = submerged(body, sandbox.water);
    if (wet > 0) {
      ay -= body.area * wet * WATER_DENSITY * g * body.im;
      const soak = Math.min(1, wet * 2.4);
      ax -= body.vx * (0.08 + soak * 0.22);
      ay -= body.vy * (3.5 + soak * 11);
      body.w -= body.w * soak * 4.5 * dt;
    }
    if (body.thrust > 0 && body.fuel > 0) {
      ax += Math.cos(body.a) * body.thrust;
      ay += Math.sin(body.a) * body.thrust;
      body.fuel = Math.max(0, body.fuel - dt);
    }
    body.vx += ax * dt;
    body.vy += ay * dt;
    body.w -= body.w * 0.55 * dt;
  }
}

function submerged(body, water) {
  if (body.x < water.x0 - body.radius || body.x > water.x1 + body.radius) return 0;
  const top = body.y - body.radius;
  const bot = body.y + body.radius;
  if (bot <= water.surface) return 0;
  if (top >= water.surface) return 1;
  return (bot - water.surface) / (bot - top || 1);
}

function noteImpacts(sandbox, contacts) {
  for (const contact of contacts) {
    const vn = contact.vn0 ? Math.min(...contact.vn0) : 0;
    if (vn > -140) continue;
    const px = contact.points[0][0];
    const py = contact.points[0][1];
    sandbox.impacts.push({ x: px, y: py, mag: -vn, material: contact.a.material });
    sandbox.flashes.push({ x: px, y: py, life: 0.16, mag: Math.min(1, -vn / 500) });
  }
  if (sandbox.impacts.length > 8) sandbox.impacts.splice(0, sandbox.impacts.length - 8);
  if (sandbox.flashes.length > 16) sandbox.flashes.splice(0, sandbox.flashes.length - 16);
}

function rememberTrails(sandbox) {
  for (const body of sandbox.bodies) {
    if (body.static) continue;
    const speed = hypot(body.vx, body.vy);
    if (speed > 110) body.trail.push([body.x, body.y]);
    else if (body.trail.length > 0) body.trail.shift();
    if (body.trail.length > 7) body.trail.shift();
    const wet = submerged(body, sandbox.water);
    if (wet > 0.12 && speed > 40 && (sandbox.tick + body.id) % 4 === 0) {
      sandbox.foam.push({
        x: body.x - Math.cos(body.a) * 8,
        y: sandbox.water.surface,
        vx: body.vx * 0.12,
        life: 0.85,
        r: 5 + wet * 12,
      });
    }
  }
}

function ageDecor(sandbox, dt) {
  for (const flash of sandbox.flashes) flash.life -= dt;
  sandbox.flashes = sandbox.flashes.filter((flash) => flash.life > 0);
  for (const puff of sandbox.foam) {
    puff.life -= dt;
    puff.x += puff.vx * dt;
    puff.r += dt * 6;
  }
  sandbox.foam = sandbox.foam.filter((puff) => puff.life > 0).slice(-40);
}

function applyBreaks(sandbox) {
  const ids = [...new Set(sandbox.breaks)];
  sandbox.breaks.length = 0;
  for (const id of ids) {
    const body = findBody(sandbox, id);
    if (!body || !body.fragile) continue;
    const snapshot = {
      x: body.x, y: body.y, a: body.a, vx: body.vx, vy: body.vy, w: body.w, shape: body.shape,
    };
    removeBody(sandbox, id);
    spawnShards(sandbox, snapshot);
    sandbox.noises.push('break');
  }
}

function spawnShards(sandbox, body) {
  if (body.shape.kind !== 'box') return;
  const { hw, hh } = body.shape;
    const alongX = hw >= hh;
    for (const sign of [-1, 1]) {
      const ox = alongX ? sign * hw * 0.28 : 0;
      const oy = alongX ? 0 : sign * hh * 0.28;
      const [wx, wy] = worldOf(body, ox, oy);
      const dirx = alongX ? Math.cos(body.a) : -Math.sin(body.a);
      const diry = alongX ? Math.sin(body.a) : Math.cos(body.a);
      addBody(sandbox, {
        shape: 'box',
        material: 'shard',
        x: wx,
        y: wy + 6,
        hw: alongX ? Math.min(hw * 0.22, 16) : Math.min(hw, 14),
        hh: alongX ? Math.min(hh, 6) : Math.min(hh * 0.22, 16),
        a: body.a + sign * 0.4,
        vx: body.vx + dirx * sign * 40,
        vy: body.vy + 80 + diry * sign * 20,
        w: body.w + sign * 3,
      });
    }
}
