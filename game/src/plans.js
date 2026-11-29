// Blueprints a yard hand can drop in: a skiff, a beacon tower, a glass span and a kite.

import { makePin, makeRope } from './joints.js';
import { addBody, addJoint } from './sandbox.js';

export function spawnSkiff(sandbox, x, y) {
  const corks = [
    [-112, 36, 24],
    [-40, 42, 27],
    [42, 42, 27],
    [114, 36, 24],
  ].map(([dx, dy, r]) => addBody(sandbox, {
    shape: 'circle', material: 'cork', x: x + dx, y: y + dy, r,
  }));
  const deck = addBody(sandbox, {
    shape: 'box', material: 'oak', x, y: y + 4, hw: 102, hh: 8,
  });
  const rail = addBody(sandbox, {
    shape: 'box', material: 'oak', x: x + 6, y: y - 16, hw: 74, hh: 7, a: -0.05,
  });
  const cabin = addBody(sandbox, {
    shape: 'box', material: 'brass', x: x + 16, y: y - 40, hw: 24, hh: 16,
  });
  const ember = addBody(sandbox, {
    shape: 'box', material: 'ember', x: x + 132, y: y + 16, hw: 22, hh: 11, a: 0,
  });
  const wick = addBody(sandbox, {
    shape: 'circle', material: 'wick', role: 'wick', x: x - 8, y: y - 18, r: 14,
  });
  for (const cork of corks) {
    if (cork && deck) addJoint(sandbox, makeRope(cork, deck, cork.x, cork.y, deck.x, deck.y));
  }
  if (deck && rail) addJoint(sandbox, makePin(deck, rail, x + 6, y - 8));
  if (rail && cabin) addJoint(sandbox, makePin(rail, cabin, cabin.x, cabin.y + 16));
  if (deck && ember) addJoint(sandbox, makePin(deck, ember, x + 108, y + 10));
  if (rail && wick) addJoint(sandbox, makePin(rail, wick, wick.x, wick.y));
  return { corks, deck, rail, cabin, ember, wick };
}

export function spawnTower(sandbox, x, y) {
  const footing = addBody(sandbox, {
    shape: 'box', material: 'stone', static: true, x: x + 6, y: y + 40, hw: 12, hh: 16,
  });
  const plates = [];
  for (let i = 0; i < 6; i++) {
    plates.push(addBody(sandbox, {
      shape: 'box', material: 'brass', x: x + 36, y: y - 18 - i * 46, hw: 23, hh: 23,
    }));
  }
  const base = plates[0];
  if (footing && base) addJoint(sandbox, makePin(footing, base, x + 8, y + 4));
  for (let i = 0; i < plates.length - 1; i++) {
    const lower = plates[i];
    const upper = plates[i + 1];
    if (!lower || !upper) continue;
    const edgeY = lower.y - 23;
    addJoint(sandbox, makePin(lower, upper, lower.x - 14, edgeY));
    addJoint(sandbox, makePin(lower, upper, lower.x + 14, edgeY));
  }
  const top = plates[plates.length - 1];
  if (top) {
    const cap = addBody(sandbox, {
      shape: 'box', material: 'oak', x: top.x + 8, y: top.y - 32, hw: 40, hh: 7, a: 0.15,
    });
    const wick = addBody(sandbox, {
      shape: 'circle', material: 'wick', role: 'wick', x: top.x + 4, y: top.y - 28, r: 13,
    });
    if (cap) addJoint(sandbox, makePin(top, cap, top.x, top.y - 23));
    if (wick) addJoint(sandbox, makePin(top, wick, wick.x, wick.y));
  }
  return { footing, plates };
}

export function spawnSpan(sandbox) {
  const left = addBody(sandbox, {
    shape: 'box', material: 'stone', static: true, x: 790, y: 512, hw: 14, hh: 78,
  });
  const right = addBody(sandbox, {
    shape: 'box', material: 'stone', static: true, x: 990, y: 512, hw: 14, hh: 78,
  });
  const pane = addBody(sandbox, {
    shape: 'box', material: 'glass', x: 890, y: 446, hw: 108, hh: 7,
  });
  if (left && pane) addJoint(sandbox, makePin(left, pane, 800, 446));
  if (right && pane) addJoint(sandbox, makePin(right, pane, 980, 446));
  return { left, right, pane };
}

export function spawnKeel(sandbox, x, y) {
  return addBody(sandbox, {
    shape: 'circle', material: 'lead', role: 'keel', x, y, r: 18,
  });
}

export function spawnWick(sandbox, x, y) {
  return addBody(sandbox, {
    shape: 'circle', material: 'wick', role: 'wick', x, y, r: 15,
  });
}

export function spawnKite(sandbox, x, y) {
  const left = addBody(sandbox, {
    shape: 'box', material: 'oak', x: x - 20, y: y + 10, hw: 64, hh: 7, a: 0.55,
  });
  const right = addBody(sandbox, {
    shape: 'box', material: 'oak', x: x + 20, y: y + 10, hw: 64, hh: 7, a: -0.55,
  });
  const spar = addBody(sandbox, {
    shape: 'box', material: 'oak', x, y: y + 36, hw: 58, hh: 7, a: 0,
  });
  const nose = addBody(sandbox, {
    shape: 'circle', material: 'cork', x, y: y - 28, r: 16,
  });
  const liftL = addBody(sandbox, {
    shape: 'box', material: 'ember', x: x - 48, y: y + 28, hw: 18, hh: 10, a: -2.05,
  });
  const liftR = addBody(sandbox, {
    shape: 'box', material: 'ember', x: x + 48, y: y + 28, hw: 18, hh: 10, a: -1.1,
  });
  const wick = addBody(sandbox, {
    shape: 'circle', material: 'wick', role: 'wick', x, y: y + 8, r: 13,
  });
  const parts = [left, right, spar, nose, liftL, liftR, wick].filter(Boolean);
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      if (i + j > 4 && j > 2) continue;
      addJoint(sandbox, makeRope(parts[i], parts[j], parts[i].x, parts[i].y, parts[j].x, parts[j].y));
    }
  }
  return { wick, liftL, liftR };
}

export function spawnFrame(sandbox, x, y) {
  const left = addBody(sandbox, { shape: 'circle', material: 'cork', x: x - 48, y: y + 28, r: 22 });
  const right = addBody(sandbox, { shape: 'circle', material: 'cork', x: x + 48, y: y + 28, r: 22 });
  const rib = addBody(sandbox, { shape: 'box', material: 'oak', x, y, hw: 70, hh: 8, a: -0.08 });
  if (left && rib) addJoint(sandbox, makeRope(left, rib, left.x, left.y, rib.x - 40, rib.y));
  if (right && rib) addJoint(sandbox, makeRope(right, rib, right.x, right.y, rib.x + 40, rib.y));
  return { left, right, rib };
}
