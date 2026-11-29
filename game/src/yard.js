// The harbor itself: stone quay, far pier, water line and the trial marks.

import { addBody } from './sandbox.js';

export const YARD_W = 1280;
export const YARD_H = 720;

export const WATER = { x0: 292, x1: 1060, surface: 536 };

export const MARKS = {
  beaconY: 168,
  cradle: { x0: 820, y0: 340, x1: 1140, y1: 620 },
  basin: { x0: 730, y0: 548, x1: 1020, y1: 670 },
};

export const LANTERNS = [
  [1188, 430],
  [1248, 448],
  [214, 430],
];

export function furnishQuay(sandbox) {
  sandbox.water = WATER;
  addBody(sandbox, {
    shape: 'box', material: 'stone', static: true, fixture: true,
    x: 640, y: 692, hw: 740, hh: 52,
  });
  addBody(sandbox, {
    shape: 'box', material: 'stone', static: true, fixture: true,
    x: 146, y: 563, hw: 146, hh: 77,
  });
  addBody(sandbox, {
    shape: 'box', material: 'stone', static: true, fixture: true,
    x: 1170, y: 563, hw: 110, hh: 77,
  });
}

export function insideMark(body, rect) {
  return body.x >= rect.x0 && body.x <= rect.x1 && body.y >= rect.y0 && body.y <= rect.y1;
}
