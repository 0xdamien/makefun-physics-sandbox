// Paints the dusk harbor, the parts, the lashings and the placement ghost.

import { PART_SHAPES } from './materials.js';
import { worldOf, hashUnit } from './math2.js';
import { LANTERNS, MARKS, WATER, YARD_H, YARD_W } from './yard.js';

export function viewOf(canvas) {
  const s = Math.min(canvas.width / YARD_W, canvas.height / YARD_H);
  return {
    s,
    ox: (canvas.width - YARD_W * s) / 2,
    oy: (canvas.height - YARD_H * s) / 2,
  };
}

export function drawYard(ctx, sandbox, tools) {
  const view = viewOf(ctx.canvas);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(view.s, 0, 0, view.s, view.ox, view.oy);
  drawSky(ctx);
  drawWater(ctx, sandbox);
  drawMarks(ctx);
  for (const puff of sandbox.foam) drawFoam(ctx, puff);
  for (const body of sandbox.bodies) drawTrail(ctx, body);
  for (const joint of sandbox.joints) drawJoint(ctx, joint);
  for (const body of sandbox.bodies) drawBody(ctx, body, sandbox.selected === body.id);
  for (const body of sandbox.bodies) {
    if (body.material === 'ember') drawFlame(ctx, body, sandbox.time);
    if (body.role === 'wick') drawLanternGlow(ctx, body);
  }
  drawWaterSheen(ctx);
  for (const flash of sandbox.flashes) drawFlash(ctx, flash);
  drawGhost(ctx, tools);
  if (tools.cursor) drawCursor(ctx, tools.cursor.x, tools.cursor.y);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return view;
}

function drawSky(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, WATER.surface + 40);
  sky.addColorStop(0, '#14182c');
  sky.addColorStop(0.55, '#3a2a40');
  sky.addColorStop(1, '#e39a62');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, YARD_W, YARD_H);
  const glow = ctx.createRadialGradient(1040, 96, 8, 1040, 96, 90);
  glow.addColorStop(0, 'rgba(255, 236, 196, 0.95)');
  glow.addColorStop(1, 'rgba(255, 236, 196, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(1040, 96, 90, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4e7c8';
  ctx.beginPath();
  ctx.arc(1040, 96, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b2030';
  ctx.fillRect(0, 470, YARD_W, 18);
  ctx.beginPath();
  ctx.moveTo(0, 488);
  ctx.lineTo(80, 450);
  ctx.lineTo(160, 486);
  ctx.lineTo(250, 442);
  ctx.lineTo(340, 488);
  ctx.lineTo(0, 488);
  ctx.fill();
}

function drawWater(ctx, sandbox) {
  const water = sandbox.water;
  const deep = ctx.createLinearGradient(0, water.surface, 0, 660);
  deep.addColorStop(0, '#1e6d78');
  deep.addColorStop(1, '#0c2e3a');
  ctx.fillStyle = deep;
  ctx.fillRect(water.x0, water.surface, water.x1 - water.x0, 660 - water.surface);
  ctx.strokeStyle = 'rgba(186, 236, 226, 0.45)';
  ctx.lineWidth = 2;
  const phase = sandbox.time * 1.6;
  ctx.beginPath();
  for (let x = water.x0; x <= water.x1; x += 8) {
    const y = water.surface + Math.sin(x * 0.04 + phase) * 2.2;
    if (x === water.x0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawWaterSheen(ctx) {
  ctx.fillStyle = 'rgba(12, 48, 62, 0.28)';
  ctx.fillRect(WATER.x0, WATER.surface, WATER.x1 - WATER.x0, 130);
}

function drawMarks(ctx) {
  ctx.save();
  ctx.strokeStyle = 'rgba(242, 197, 107, 0.85)';
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(330, MARKS.beaconY);
  ctx.lineTo(980, MARKS.beaconY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(242, 197, 107, 0.9)';
  ctx.font = '13px "Liberation Serif", Georgia, serif';
  ctx.fillText('beacon line', 338, MARKS.beaconY - 8);
  strokeBracket(ctx, MARKS.cradle, 'cradle');
  ctx.strokeStyle = 'rgba(183, 228, 234, 0.7)';
  ctx.strokeRect(MARKS.basin.x0, MARKS.basin.y0, MARKS.basin.x1 - MARKS.basin.x0, MARKS.basin.y1 - MARKS.basin.y0);
  ctx.fillStyle = 'rgba(183, 228, 234, 0.85)';
  ctx.fillText('catch', MARKS.basin.x0 + 8, MARKS.basin.y0 + 18);
  for (const [x, y] of LANTERNS) {
    ctx.fillStyle = 'rgba(255, 186, 92, 0.35)';
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb454';
    ctx.fillRect(x - 2, y - 8, 4, 12);
  }
  ctx.restore();
}

function strokeBracket(ctx, rect, label) {
  const w = rect.x1 - rect.x0;
  const h = rect.y1 - rect.y0;
  ctx.strokeRect(rect.x0, rect.y0, w, h);
  ctx.fillStyle = 'rgba(242, 197, 107, 0.9)';
  ctx.fillText(label, rect.x0 + 8, rect.y0 + 16);
}

function drawTrail(ctx, body) {
  if (body.trail.length < 2) return;
  ctx.strokeStyle = 'rgba(255, 214, 150, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(body.trail[0][0], body.trail[0][1]);
  for (const point of body.trail) ctx.lineTo(point[0], point[1]);
  ctx.lineTo(body.x, body.y);
  ctx.stroke();
}

function drawJoint(ctx, joint) {
  const a = worldOf(joint.a, joint.ax, joint.ay);
  const b = joint.b ? worldOf(joint.b, joint.bx, joint.by) : [joint.wx, joint.wy];
  if (joint.type === 'rope') {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dist = Math.hypot(dx, dy) || 1;
    const slack = Math.max(0, joint.max - dist);
    const sag = Math.min(34, 3 + slack * 0.55);
    ctx.strokeStyle = '#c8b48a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag, b[0], b[1]);
    ctx.stroke();
    return;
  }
  ctx.strokeStyle = joint.type === 'winch' ? '#f0d7a2' : '#e0b15c';
  ctx.lineWidth = joint.type === 'weld' ? 3 : 1.5;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
  ctx.fillStyle = '#f2d48a';
  ctx.beginPath();
  ctx.arc(a[0], a[1], joint.type === 'winch' ? 7 : 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6a4a22';
  ctx.stroke();
  if (joint.type === 'winch') {
    ctx.beginPath();
    ctx.arc(a[0], a[1], 11, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBody(ctx, body, selected) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.a);
  if (body.shape.kind === 'circle') drawCirclePart(ctx, body);
  else drawBoxPart(ctx, body);
  if (selected) {
    ctx.strokeStyle = '#fff4d2';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    if (body.shape.kind === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, body.shape.r + 5, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeRect(-body.shape.hw - 5, -body.shape.hh - 5, body.shape.hw * 2 + 10, body.shape.hh * 2 + 10);
    }
  }
  ctx.restore();
}

function drawCirclePart(ctx, body) {
  const r = body.shape.r;
  const fill = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.2, 0, 0, r);
  fill.addColorStop(0, shade(body.tint, 40));
  fill.addColorStop(1, shade(body.tint, -30));
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (body.material === 'cork' || body.material === 'wick') {
    ctx.fillStyle = 'rgba(90, 52, 24, 0.35)';
    for (let i = 0; i < 5; i++) {
      const u = hashUnit(body.id * 17 + i);
      const v = hashUnit(body.id * 29 + i);
      ctx.beginPath();
      ctx.arc((u - 0.5) * r, (v - 0.5) * r, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (body.material === 'lead') {
    ctx.strokeStyle = 'rgba(220, 226, 232, 0.35)';
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, -r * 0.2);
    ctx.lineTo(r * 0.6, r * 0.45);
    ctx.moveTo(-r * 0.5, r * 0.4);
    ctx.lineTo(r * 0.4, -r * 0.45);
    ctx.stroke();
  }
}

function drawBoxPart(ctx, body) {
  const w = body.shape.hw * 2;
  const h = body.shape.hh * 2;
  ctx.fillStyle = body.tint;
  roundRect(ctx, -body.shape.hw, -body.shape.hh, w, h, 3);
  ctx.fill();
  if (body.material === 'oak') {
    ctx.strokeStyle = 'rgba(70, 36, 16, 0.45)';
    ctx.lineWidth = 1;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(-body.shape.hw + 4, i * body.shape.hh * 0.45);
      ctx.lineTo(body.shape.hw - 4, i * body.shape.hh * 0.45);
      ctx.stroke();
    }
  }
  if (body.material === 'brass' || body.material === 'ember') {
    ctx.fillStyle = 'rgba(255, 236, 200, 0.8)';
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.arc(sx * body.shape.hw * 0.62, sy * body.shape.hh * 0.62, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (body.material === 'glass' || body.material === 'shard') {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(-body.shape.hw + 3, -body.shape.hh + 2, w * 0.35, Math.max(2, h - 4));
  }
  if (body.material === 'stone') {
    ctx.strokeStyle = 'rgba(28, 30, 38, 0.45)';
    ctx.strokeRect(-body.shape.hw + 3, -body.shape.hh + 3, w - 6, h - 6);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (body.material === 'ember') {
    ctx.fillStyle = '#2a140e';
    ctx.beginPath();
    ctx.moveTo(body.shape.hw, 0);
    ctx.lineTo(body.shape.hw - 10, -6);
    ctx.lineTo(body.shape.hw - 10, 6);
    ctx.fill();
  }
}

function drawFlame(ctx, body, time) {
  if (body.fuel <= 0 || body.thrust <= 0) return;
  const reach = 16 + (body.fuel / 20) * 18;
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.a);
  const lobes = 4;
  for (let i = 0; i < lobes; i++) {
    const wobble = (hashUnit(body.id * 13 + i) - 0.5) * 10;
    const len = reach * (0.55 + hashUnit(body.id * 3 + i) * 0.6);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 168, 64, 0.9)' : 'rgba(255, 92, 40, 0.75)';
    ctx.beginPath();
    ctx.moveTo(-body.shape.hw - 2, 0);
    ctx.quadraticCurveTo(-body.shape.hw - len * 0.4, wobble, -body.shape.hw - len, Math.sin(time * 9 + i) * 3);
    ctx.quadraticCurveTo(-body.shape.hw - len * 0.3, -wobble * 0.4, -body.shape.hw - 2, 0);
    ctx.fill();
  }
  ctx.restore();
}

function drawLanternGlow(ctx, body) {
  const glow = ctx.createRadialGradient(body.x, body.y, 2, body.x, body.y, 36);
  glow.addColorStop(0, 'rgba(255, 214, 120, 0.9)');
  glow.addColorStop(1, 'rgba(255, 214, 120, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(body.x, body.y, 36, 0, Math.PI * 2);
  ctx.fill();
}

function drawFoam(ctx, puff) {
  ctx.fillStyle = `rgba(214, 244, 238, ${Math.max(0, puff.life) * 0.55})`;
  ctx.beginPath();
  ctx.ellipse(puff.x, puff.y, puff.r, puff.r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawFlash(ctx, flash) {
  ctx.strokeStyle = `rgba(255, 232, 190, ${flash.life * 4})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(flash.x, flash.y, 8 + (0.16 - flash.life) * 80, 0, Math.PI * 2);
  ctx.stroke();
}

function drawGhost(ctx, tools) {
  const spec = PART_SHAPES[tools.tool];
  if (!spec || !tools.pointer) return;
  ctx.save();
  ctx.translate(tools.pointer.x, tools.pointer.y);
  ctx.rotate(tools.angle);
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#f2d48a';
  ctx.strokeStyle = '#fff6dd';
  ctx.lineWidth = 2;
  if (spec.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, spec.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillRect(-spec.hw, -spec.hh, spec.hw * 2, spec.hh * 2);
    ctx.strokeRect(-spec.hw, -spec.hh, spec.hw * 2, spec.hh * 2);
  }
  ctx.restore();
}

function drawCursor(ctx, x, y) {
  ctx.strokeStyle = '#fff8ea';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - 10, y);
  ctx.lineTo(x + 10, y);
  ctx.moveTo(x, y - 10);
  ctx.lineTo(x, y + 10);
  ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `rgb(${r}, ${g}, ${b})`;
}

export function yardFromClient(event, canvas, view) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  return [(px - view.ox) / view.s, (py - view.oy) / view.s];
}
