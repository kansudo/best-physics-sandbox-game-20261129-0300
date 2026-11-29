// Tideworks Yard — everything the player sees, drawn on one canvas. No
// images, no fonts from the network: sky, sea, wood, steel and cloth are
// all painted here, so a screenshot is always a render of the game itself.

import { CONFIG } from './config.js';
import { makeRng } from './random.js';
import { pointSegmentDistance, shipDeckY } from './physics.js';

const C = CONFIG;
const cloudRng = makeRng(20261129);
const CLOUDS = [];
for (let i = 0; i < 7; i++) {
  CLOUDS.push({
    x: cloudRng() * C.width,
    y: 50 + cloudRng() * 220,
    w: 90 + cloudRng() * 130,
    s: 0.25 + cloudRng() * 0.45,
  });
}

function star(ctx, x, y, r, points = 5) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function crateGroups(world) {
  // Braced squares are four crate particles joined by beams: find each
  // connected component of crate particles and draw it as one quad.
  const adj = new Map();
  for (const b of world.beams) {
    const a = world.particles[b.a];
    const c = world.particles[b.b];
    if (!a || !c || a.kind !== 'crate' || c.kind !== 'crate') continue;
    if (!adj.has(b.a)) adj.set(b.a, []);
    if (!adj.has(b.b)) adj.set(b.b, []);
    adj.get(b.a).push(b.b);
    adj.get(b.b).push(b.a);
  }
  const seen = new Set();
  const groups = [];
  for (const start of adj.keys()) {
    if (seen.has(start)) continue;
    const stack = [start];
    const comp = [];
    seen.add(start);
    while (stack.length > 0) {
      const n = stack.pop();
      comp.push(n);
      for (const m of adj.get(n) || []) {
        if (!seen.has(m)) { seen.add(m); stack.push(m); }
      }
    }
    if (comp.length === 4) groups.push(comp);
  }
  return groups;
}

export function drawWorld(ctx, world, view) {
  const t = world.time;
  ctx.save();
  if (world.shake > 0) {
    const s = world.shake * 0.6;
    ctx.translate(Math.sin(t * 1.7) * s, Math.cos(t * 1.3) * s);
  }

  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, C.height);
  sky.addColorStop(0, '#7ec3e8');
  sky.addColorStop(0.55, '#a8d8ef');
  sky.addColorStop(1, '#e8f3ee');
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, C.width + 40, C.height + 40);

  // Sun.
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(1120, 110, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 215, 106, 0.25)';
  ctx.beginPath();
  ctx.arc(1120, 110, 62, 0, Math.PI * 2);
  ctx.fill();

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  for (const cl of CLOUDS) {
    const cx = ((cl.x + t * cl.s) % (C.width + 220)) - 110;
    ctx.beginPath();
    ctx.ellipse(cx, cl.y, cl.w / 2, cl.w / 5, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + cl.w / 4, cl.y + 8, cl.w / 3, cl.w / 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant hills.
  ctx.fillStyle = '#8fb573';
  ctx.beginPath();
  ctx.moveTo(0, C.yardTop);
  ctx.quadraticCurveTo(180, 640, 420, C.yardTop);
  ctx.closePath();
  ctx.fill();

  // Goal lines.
  ctx.save();
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#e14b5a';
  ctx.beginPath();
  ctx.moveTo(0, C.skyLineY);
  ctx.lineTo(C.width, C.skyLineY);
  ctx.stroke();
  ctx.strokeStyle = '#4b8de1';
  ctx.beginPath();
  ctx.moveTo(0, C.cloudLineY);
  ctx.lineTo(C.width, C.cloudLineY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#c23a48';
  ctx.fillText('SKY LINE — build a tower up here', 16, C.skyLineY - 8);
  ctx.fillStyle = '#2f6fb2';
  ctx.fillText('CLOUD LINE — lift the cargo above here', 16, C.cloudLineY - 8);
  ctx.restore();

  // Water in the channel.
  const water = ctx.createLinearGradient(0, C.waterTop, 0, C.height);
  water.addColorStop(0, '#3d8fc4');
  water.addColorStop(1, '#1d5f8a');
  ctx.fillStyle = water;
  ctx.fillRect(C.yardEdge, C.waterTop, C.channelRight - C.yardEdge, C.height - C.waterTop);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = C.yardEdge; x <= C.channelRight; x += 8) {
    const y = C.waterTop + Math.sin(x * 0.05 + t * 0.08) * 3;
    if (x === C.yardEdge) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '13px sans-serif';
  ctx.fillText('~ the channel ~', C.yardEdge + 120, C.waterTop + 34);

  // The far dock.
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(C.dockLeft, C.yardTop, C.width - C.dockLeft, C.height - C.yardTop);
  ctx.fillStyle = '#8f6d45';
  ctx.fillRect(C.dockLeft, C.yardTop, C.width - C.dockLeft, 10);
  ctx.fillStyle = '#5d4326';
  for (let x = C.dockLeft + 18; x < C.width; x += 34) {
    ctx.fillRect(x, C.yardTop + 26, 4, C.height - C.yardTop - 26);
  }
  // Flag on the dock.
  ctx.strokeStyle = '#4a3520';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(C.width - 40, C.yardTop);
  ctx.lineTo(C.width - 40, C.yardTop - 92);
  ctx.stroke();
  ctx.fillStyle = '#e14b5a';
  ctx.beginPath();
  ctx.moveTo(C.width - 40, C.yardTop - 92);
  ctx.lineTo(C.width - 4, C.yardTop - 78);
  ctx.lineTo(C.width - 40, C.yardTop - 62);
  ctx.closePath();
  ctx.fill();

  // The ship, bobbing on the water.
  const deckY = shipDeckY(world);
  const s = world.ship;
  ctx.save();
  ctx.translate(0, deckY - C.shipDeckY);
  // Hull.
  ctx.fillStyle = '#6b4a2b';
  ctx.beginPath();
  ctx.moveTo(s.left - 6, C.shipDeckY);
  ctx.lineTo(s.right + 6, C.shipDeckY);
  ctx.lineTo(s.right - 26, C.shipDeckY + 108);
  ctx.lineTo(s.left + 26, C.shipDeckY + 108);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a5f36';
  ctx.fillRect(s.left - 6, C.shipDeckY - 4, s.right - s.left + 12, 12);
  // Portholes.
  ctx.fillStyle = '#ffd76a';
  for (let x = s.left + 40; x < s.right - 20; x += 56) {
    ctx.beginPath();
    ctx.arc(x, C.shipDeckY + 52, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Mast and pennant.
  ctx.strokeStyle = '#4a3520';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo((s.left + s.right) / 2, C.shipDeckY - 4);
  ctx.lineTo((s.left + s.right) / 2, C.shipDeckY - 108);
  ctx.stroke();
  ctx.fillStyle = '#f2a541';
  ctx.beginPath();
  ctx.moveTo((s.left + s.right) / 2, C.shipDeckY - 108);
  ctx.lineTo((s.left + s.right) / 2 + 42, C.shipDeckY - 96);
  ctx.lineTo((s.left + s.right) / 2, C.shipDeckY - 84);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('SS TIDEWORKS', s.left + 24, C.shipDeckY + 88);
  ctx.restore();

  // The yard plateau.
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(0, C.yardTop, C.yardEdge, C.height - C.yardTop);
  ctx.fillStyle = '#9c7a4e';
  ctx.fillRect(0, C.yardTop, C.yardEdge, 10);
  ctx.fillStyle = '#5d4326';
  for (let x = 18; x < C.yardEdge; x += 34) {
    ctx.fillRect(x, C.yardTop + 26, 4, C.height - C.yardTop - 26);
  }
  // Yard sign.
  ctx.fillStyle = '#3d2c17';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('TIDEWORKS YARD', 18, C.yardTop + 52);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#5d4326';
  ctx.fillText('build across the channel — load the ship', 18, C.yardTop + 72);

  // Ropes, sagging between their joints.
  for (const r of world.ropes) {
    const a = world.particles[r.a];
    const b = world.particles[r.b];
    if (!a || !b) continue;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2 + Math.max(0, Math.hypot(b.x - a.x, b.y - a.y) * 0.08);
    ctx.strokeStyle = '#c9a06a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(mx, my, b.x, b.y);
    ctx.stroke();
  }

  // Beams, glowing yellow then red as they strain.
  for (const b of world.beams) {
    const a = world.particles[b.a];
    const c = world.particles[b.b];
    if (!a || !c) continue;
    const mat = C.beam[b.material];
    const strain = b.strain ?? 0;
    const limit = mat.maxStrain;
    let color = mat.color;
    if (strain > limit * 0.55) color = '#e8b93c';
    if (strain > limit * 0.8) color = '#e14b3c';
    ctx.strokeStyle = color;
    ctx.lineWidth = b.material === 'steel' ? 7 : 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(c.x, c.y);
    ctx.stroke();
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(c.x, c.y);
    ctx.stroke();
  }

  // Joints and pins.
  for (const p of world.particles) {
    if (p.kind === 'joint') {
      ctx.fillStyle = '#3d2c17';
      ctx.beginPath();
      ctx.arc(p.x, p.y, C.jointRadius, 0, Math.PI * 2);
      ctx.fill();
    }
    if (p.pinned) {
      ctx.strokeStyle = '#2f6fb2';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x - 7, p.y - 7);
      ctx.lineTo(p.x + 7, p.y + 7);
      ctx.moveTo(p.x + 7, p.y - 7);
      ctx.lineTo(p.x - 7, p.y + 7);
      ctx.stroke();
    }
  }

  // Crates, drawn as one braced square each.
  for (const group of crateGroups(world)) {
    const pts = group.map((i) => world.particles[i]);
    const cx = pts.reduce((n, p) => n + p.x, 0) / pts.length;
    const cy = pts.reduce((n, p) => n + p.y, 0) / pts.length;
    const ordered = pts.slice().sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
    ctx.fillStyle = '#b98a4e';
    ctx.strokeStyle = '#7d5023';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ordered.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(125, 80, 35, 0.7)';
    ctx.beginPath();
    ctx.moveTo(ordered[0].x, ordered[0].y);
    ctx.lineTo(ordered[2].x, ordered[2].y);
    ctx.moveTo(ordered[1].x, ordered[1].y);
    ctx.lineTo(ordered[3].x, ordered[3].y);
    ctx.stroke();
  }

  // Balls, wheels and the gold cargo.
  for (const p of world.particles) {
    if (p.kind === 'ball') {
      ctx.fillStyle = '#7d8a99';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#aeb8c4';
      ctx.beginPath();
      ctx.arc(p.x - 4, p.y - 5, p.radius * 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'wheel') {
      ctx.fillStyle = '#33302e';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d8d2c4';
      ctx.lineWidth = 2.5;
      for (let k = 0; k < 3; k++) {
        const a = p.angle + (k * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * (p.radius - 3), p.y + Math.sin(a) * (p.radius - 3));
        ctx.stroke();
      }
      ctx.fillStyle = '#f2a541';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'cargo') {
      ctx.fillStyle = '#f2b705';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a67c00';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff3c4';
      star(ctx, p.x, p.y, 9);
      ctx.fill();
    }
  }

  // Balloons, floating above what they lift.
  for (const b of world.balloons) {
    if (b.popped) continue;
    const p = world.particles[b.p];
    if (!p) continue;
    const bx = p.x;
    const by = p.y - 52;
    ctx.strokeStyle = 'rgba(60, 40, 20, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(bx, by + 16);
    ctx.stroke();
    ctx.fillStyle = b.hue;
    ctx.beginPath();
    ctx.ellipse(bx, by, 15, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(bx - 5, by - 6, 5, 7, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rockets, with flame while they burn.
  for (const r of world.rockets) {
    const p = world.particles[r.p];
    if (!p) continue;
    const burning = r.fuel > 0;
    ctx.fillStyle = '#d8dee6';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 26);
    ctx.lineTo(p.x + 8, p.y - 6);
    ctx.lineTo(p.x + 8, p.y + 8);
    ctx.lineTo(p.x - 8, p.y + 8);
    ctx.lineTo(p.x - 8, p.y - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e14b5a';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 26);
    ctx.lineTo(p.x + 8, p.y - 12);
    ctx.lineTo(p.x - 8, p.y - 12);
    ctx.closePath();
    ctx.fill();
    if (burning) {
      const flick = 14 + Math.sin(t * 0.9) * 6;
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.moveTo(p.x - 6, p.y + 8);
      ctx.lineTo(p.x, p.y + 8 + flick);
      ctx.lineTo(p.x + 6, p.y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath();
      ctx.moveTo(p.x - 3, p.y + 8);
      ctx.lineTo(p.x, p.y + 8 + flick * 0.55);
      ctx.lineTo(p.x + 3, p.y + 8);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Dust from breaks and splashes.
  for (const d of world.dust) {
    ctx.globalAlpha = Math.max(0, 1 - d.life / d.maxLife);
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The drag ghost: a beam or rope being placed, and its snap target.
  const ghost = view.ghost;
  if (ghost && ghost.active) {
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = ghost.valid ? '#2f6fb2' : '#e14b3c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ghost.x1, ghost.y1);
    ctx.lineTo(ghost.x2, ghost.y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = ghost.valid ? '#2f6fb2' : '#e14b3c';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`${Math.round(ghost.length)} px`, (ghost.x1 + ghost.x2) / 2 + 8, (ghost.y1 + ghost.y2) / 2 - 8);
    if (ghost.snap) {
      ctx.strokeStyle = '#2f6fb2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ghost.snap.x, ghost.snap.y, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

export function beamStrainAt(world, x, y) {
  // The strain of the beam nearest a point, for the strain readout.
  let best = null;
  let bestD = 20;
  for (const b of world.beams) {
    const a = world.particles[b.a];
    const c = world.particles[b.b];
    if (!a || !c) continue;
    const d = pointSegmentDistance(x, y, a.x, a.y, c.x, c.y);
    if (d < bestD) { bestD = d; best = b; }
  }
  return best ? best.strain ?? 0 : 0;
}
