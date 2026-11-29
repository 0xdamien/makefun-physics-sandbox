// Small 2D helpers shared by the yard solver. +y is down, +angle is clockwise.

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function hypot(x, y) {
  return Math.hypot(x, y);
}

export function wrapAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function worldOf(body, lx, ly) {
  const c = Math.cos(body.a);
  const s = Math.sin(body.a);
  return [body.x + c * lx - s * ly, body.y + s * lx + c * ly];
}

export function localOf(body, wx, wy) {
  const c = Math.cos(body.a);
  const s = Math.sin(body.a);
  const dx = wx - body.x;
  const dy = wy - body.y;
  return [c * dx + s * dy, -s * dx + c * dy];
}

export function hashUnit(n) {
  let x = Math.imul(n | 0, 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = (x ^ (x >>> 16)) >>> 0;
  return (x % 10000) / 10000;
}
