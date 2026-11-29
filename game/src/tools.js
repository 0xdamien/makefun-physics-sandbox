// Spawn tools, lashings and the hand that drags a part around the yard.

import { pointInBody } from './bodies.js';
import { makePin, makeRope, makeWeld, makeWinch } from './joints.js';
import { PART_SHAPES } from './materials.js';
import { addBody, addJoint, findBody, removeBody, removeJoint, undoLast } from './sandbox.js';
import { clamp } from './math2.js';

export const TOOL_ORDER = ['hand', 'rib', 'plate', 'cork', 'keel', 'glass', 'ember', 'wick', 'lash', 'pin', 'winch', 'spike', 'pry'];

const KEYS = {
  Digit1: 'rib', Digit2: 'plate', Digit3: 'cork', Digit4: 'keel', Digit5: 'glass',
  Digit6: 'ember', Digit7: 'lash', Digit8: 'pin', Digit9: 'winch', Digit0: 'spike',
  KeyH: 'hand', KeyX: 'pry', KeyW: 'wick',
};

export function createTools(sandbox) {
  return {
    sandbox,
    tool: 'hand',
    angle: 0,
    snap: false,
    pointer: null,
    cursor: null,
    lash: null,
    dragId: 0,
    offX: 0,
    offY: 0,
  };
}

export function selectTool(tools, name) {
  tools.tool = name;
  tools.lash = null;
  releaseDrag(tools, false);
}

export function toolHint(tool) {
  const hints = {
    hand: 'Hand drags a part. 1 rib, 2 plate, 3 cork, 4 keel, 5 glass, 6 ember, W wick, 7 lash, 8 pin, 9 winch, 0 spike, X pry. Q/E rotate, Shift snap, Space tide, G gravity, Del, Ctrl+Z.',
    rib: 'Oak rib — click the yard to lay a beam. Q and E rotate it. Shift snaps.',
    plate: 'Brass plate — click to set a heavy plate. Q and E rotate it.',
    cork: 'Cork float — click to drop a buoyant float.',
    keel: 'Lead keel — click to drop a sinking weight.',
    glass: 'Glass pane — click to lay a brittle span. A hard hit shatters it.',
    ember: 'Ember jet — click to set a thruster. The nozzle points along the part.',
    wick: 'Wick lantern — click to place the cargo the trials ask for.',
    lash: 'Hemp lashing — click two parts. The rope ties the points you hit.',
    pin: 'Brass pin — click where two parts meet, or a part and the stone, to hinge them.',
    winch: 'Winch — click a part to motor a hinge. It spins while the tide runs.',
    spike: 'Quay spike — click a part to weld it to the world.',
    pry: 'Pry — click a part or a rope to cut it out of the build.',
  };
  return hints[tool] || hints.hand;
}

export function pointerMove(tools, x, y) {
  const [sx, sy] = snapped(tools, x, y);
  tools.pointer = { x: sx, y: sy };
  if (!tools.dragId) return;
  const body = findBody(tools.sandbox, tools.dragId);
  if (!body) return;
  body.grabbed = true;
  body.grabX = sx - tools.offX;
  body.grabY = sy - tools.offY;
  body.throwVx = clamp((body.grabX - body.x) * 10, -720, 720);
  body.throwVy = clamp((body.grabY - body.y) * 10, -720, 720);
}

export function pointerDown(tools, x, y, button) {
  const [sx, sy] = snapped(tools, x, y);
  tools.pointer = { x: sx, y: sy };
  if (button === 2 || tools.tool === 'pry') {
    pryAt(tools, sx, sy);
    return;
  }
  if (tools.tool === 'hand') beginDrag(tools, sx, sy);
  else if (tools.tool === 'lash') lashAt(tools, sx, sy);
  else if (tools.tool === 'pin') pinAt(tools, sx, sy, false);
  else if (tools.tool === 'winch') pinAt(tools, sx, sy, true);
  else if (tools.tool === 'spike') spikeAt(tools, sx, sy);
  else placePart(tools, sx, sy);
}

export function pointerUp(tools) {
  releaseDrag(tools, true);
}

export function keyDown(tools, event) {
  if (event.metaKey || event.ctrlKey) {
    if (event.code === 'KeyZ') {
      event.preventDefault();
      undoLast(tools.sandbox);
    }
    return;
  }
  if (KEYS[event.code]) {
    selectTool(tools, KEYS[event.code]);
    return;
  }
  if (event.code === 'KeyQ') tools.angle -= 0.08;
  if (event.code === 'KeyE') tools.angle += 0.08;
  if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') tools.snap = true;
  if (event.key === 'Delete' || event.key === 'Backspace') {
    if (tools.sandbox.selected) {
      removeBody(tools.sandbox, tools.sandbox.selected);
      tools.sandbox.noises.push('pry');
    }
  }
}

export function keyUp(tools, event) {
  if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') tools.snap = false;
}

export function nudgeAngle(tools, delta) {
  tools.angle += delta;
}

function placePart(tools, x, y) {
  const spec = PART_SHAPES[tools.tool];
  if (!spec) return;
  const body = addBody(tools.sandbox, {
    ...spec,
    x: clamp(x, 40, 1240),
    y: clamp(y, 36, 620),
    a: tools.snap ? snapAngle(tools.angle) : tools.angle,
  });
  if (!body) return;
  tools.sandbox.selected = body.id;
  tools.sandbox.noises.push('place');
}

function beginDrag(tools, x, y) {
  const body = topBody(tools.sandbox, x, y, false);
  if (!body) {
    tools.sandbox.selected = 0;
    return;
  }
  tools.sandbox.selected = body.id;
  tools.dragId = body.id;
  tools.offX = x - body.x;
  tools.offY = y - body.y;
  body.grabbed = true;
  body.grabX = body.x;
  body.grabY = body.y;
}

function releaseDrag(tools, fling) {
  if (!tools.dragId) return;
  const body = findBody(tools.sandbox, tools.dragId);
  tools.dragId = 0;
  if (!body) return;
  body.grabbed = false;
  if (fling && !tools.sandbox.hold) {
    body.vx = body.throwVx;
    body.vy = body.throwVy;
  }
}

function lashAt(tools, x, y) {
  const body = topBody(tools.sandbox, x, y, false);
  if (!body) {
    tools.lash = null;
    return;
  }
  if (!tools.lash) {
    tools.lash = { id: body.id, x, y };
    tools.sandbox.selected = body.id;
    return;
  }
  if (tools.lash.id === body.id) {
    tools.lash = null;
    return;
  }
  const other = findBody(tools.sandbox, tools.lash.id);
  if (other) {
    addJoint(tools.sandbox, makeRope(other, body, tools.lash.x, tools.lash.y, x, y));
    tools.sandbox.noises.push('joint');
  }
  tools.lash = null;
}

function pinAt(tools, x, y, winch) {
  const hits = bodiesAt(tools.sandbox, x, y, true);
  const moving = hits.filter((body) => !body.static);
  const stone = hits.find((body) => body.static);
  const a = moving[0];
  const b = moving[1] || stone || null;
  if (!a) return;
  const joint = winch ? makeWinch(a, b, x, y, 2.1) : makePin(a, b, x, y);
  addJoint(tools.sandbox, joint);
  tools.sandbox.selected = a.id;
  tools.sandbox.noises.push('joint');
}

function spikeAt(tools, x, y) {
  const body = topBody(tools.sandbox, x, y, false);
  if (!body) return;
  addJoint(tools.sandbox, makeWeld(body, null, x, y));
  tools.sandbox.selected = body.id;
  tools.sandbox.noises.push('joint');
}

function pryAt(tools, x, y) {
  const joint = jointAt(tools.sandbox, x, y);
  if (joint) {
    removeJoint(tools.sandbox, joint.id);
    tools.sandbox.noises.push('pry');
    return;
  }
  const body = topBody(tools.sandbox, x, y, false);
  if (!body) return;
  removeBody(tools.sandbox, body.id);
  tools.sandbox.noises.push('pry');
}

function topBody(sandbox, x, y, fixtures) {
  const hits = bodiesAt(sandbox, x, y, fixtures);
  return hits[0] || null;
}

function bodiesAt(sandbox, x, y, fixtures) {
  const hits = [];
  for (let i = sandbox.bodies.length - 1; i >= 0; i--) {
    const body = sandbox.bodies[i];
    if (!fixtures && body.fixture) continue;
    if (pointInBody(body, x, y, 6)) hits.push(body);
  }
  return hits;
}

function jointAt(sandbox, x, y) {
  let best = null;
  let bestD = 12;
  for (const joint of sandbox.joints) {
    const a = worldPoint(joint.a, joint.ax, joint.ay);
    const b = joint.b ? worldPoint(joint.b, joint.bx, joint.by) : [joint.wx, joint.wy];
    const d = segmentDistance(x, y, a[0], a[1], b[0], b[1]);
    if (d < bestD) {
      bestD = d;
      best = joint;
    }
  }
  return best;
}

function worldPoint(body, lx, ly) {
  const c = Math.cos(body.a);
  const s = Math.sin(body.a);
  return [body.x + c * lx - s * ly, body.y + s * lx + c * ly];
}

function segmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len;
  t = clamp(t, 0, 1);
  const x = ax + dx * t;
  const y = ay + dy * t;
  return Math.hypot(px - x, py - y);
}

function snapped(tools, x, y) {
  if (!tools.snap) return [x, y];
  return [Math.round(x / 20) * 20, Math.round(y / 20) * 20];
}

function snapAngle(angle) {
  const step = Math.PI / 12;
  return Math.round(angle / step) * step;
}
