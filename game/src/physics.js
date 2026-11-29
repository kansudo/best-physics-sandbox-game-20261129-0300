// Tideworks Yard — the physics engine. Verlet particles joined by beams and
// ropes, with circles that roll, wheels that drive, balloons that lift and
// rockets that burn. No framework, no dependencies: one fixed 60 Hz step.

import { CONFIG } from './config.js';

const C = CONFIG;

// ---------------------------------------------------------------- particles

export function createWorld() {
  return {
    particles: [], // {x,y,px,py,mass,pinned,radius,kind,angle,spin,touching,touchNx,touchNy}
    beams: [], // {a,b,rest,material,broken,age}
    ropes: [], // {a,b,rest}
    balloons: [], // {p,hue,popped}
    rockets: [], // {p,fuel}
    dust: [], // {x,y,vx,vy,life,maxLife,color,size}
    ground: [], // {x1,y1,x2,y2} static segments the circles rest on
    ship: { left: C.shipDeckLeft, right: C.shipDeckRight, baseY: C.shipDeckY, amp: 3, phase: 0 },
    gravityScale: 1,
    wind: 0, // -1..1, set by the game each tick
    time: 0, // ticks since the world began
    breaks: 0,
    shake: 0,
    events: { break: null, splash: null, pop: null },
  };
}

export function addParticle(world, x, y, opts = {}) {
  if (world.particles.length >= C.maxParticles) return -1;
  const p = {
    x, y, px: x, py: y,
    mass: opts.mass ?? 1,
    pinned: opts.pinned ?? false,
    radius: opts.radius ?? 0,
    kind: opts.kind ?? 'joint',
    angle: 0, spin: 0,
    touching: false, touchNx: 0, touchNy: -1,
  };
  world.particles.push(p);
  return world.particles.length - 1;
}

export function addBeam(world, a, b, material = 'wood') {
  if (world.beams.length >= C.maxBeams) return -1;
  const pa = world.particles[a];
  const pb = world.particles[b];
  if (!pa || !pb || a === b) return -1;
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  const rest = Math.hypot(dx, dy);
  if (rest < C.beamLengthMin || rest > C.beamLengthMax * 1.6) return -1;
  world.beams.push({ a, b, rest, material, broken: false, age: 0 });
  return world.beams.length - 1;
}

export function addRope(world, a, b) {
  const pa = world.particles[a];
  const pb = world.particles[b];
  if (!pa || !pb || a === b) return -1;
  const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y);
  if (rest < C.beamLengthMin || rest > C.beamLengthMax * 1.6) return -1;
  world.ropes.push({ a, b, rest });
  return world.ropes.length - 1;
}

export function addBall(world, x, y) {
  return addParticle(world, x, y, { mass: 1, radius: C.ballRadius, kind: 'ball' });
}

export function addCrate(world, x, y) {
  // A braced square: four corner particles, four edges and two diagonals.
  const h = C.crateHalf;
  const corners = [
    addParticle(world, x - h, y - h, { mass: 1, radius: 0, kind: 'crate' }),
    addParticle(world, x + h, y - h, { mass: 1, radius: 0, kind: 'crate' }),
    addParticle(world, x + h, y + h, { mass: 1, radius: 0, kind: 'crate' }),
    addParticle(world, x - h, y + h, { mass: 1, radius: 0, kind: 'crate' }),
  ];
  if (corners.includes(-1)) return [];
  const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
  for (const [i, j] of edges) addBeam(world, corners[i], corners[j], 'steel');
  // The square's middle rides on its corners; give it a visible centre.
  return corners;
}

export function addWheel(world, x, y) {
  return addParticle(world, x, y, { mass: 1.4, radius: C.wheelRadius, kind: 'wheel' });
}

export function attachBalloon(world, p, hue) {
  if (p < 0 || p >= world.particles.length) return -1;
  // Up to three balloons may share one particle: heavy loads need the lift.
  if (world.balloons.filter((b) => b.p === p && !b.popped).length >= 3) return -1;
  world.balloons.push({ p, hue: hue ?? '#e14b5a', popped: false });
  return world.balloons.length - 1;
}

export function attachRocket(world, p) {
  if (p < 0 || p >= world.particles.length) return -1;
  // Up to two rockets may share one particle.
  if (world.rockets.filter((r) => r.p === p && r.fuel > 0).length >= 2) return -1;
  world.rockets.push({ p, fuel: C.rocketFuel });
  return world.rockets.length - 1;
}

export function spawnDust(world, x, y, n, color, rng) {
  for (let i = 0; i < n; i++) {
    if (world.dust.length >= C.maxDust) return;
    const a = rng() * Math.PI * 2;
    const s = 0.5 + rng() * 2.2;
    world.dust.push({
      x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.6,
      life: 0, maxLife: 28 + Math.floor(rng() * 22),
      color, size: 2 + rng() * 3,
    });
  }
}

// ---------------------------------------------------------------- queries

export function particleAt(world, x, y, maxDist) {
  let best = -1;
  let bestD = maxDist;
  for (let i = 0; i < world.particles.length; i++) {
    const p = world.particles[i];
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

export function circleAt(world, x, y, maxDist) {
  let best = -1;
  let bestD = maxDist;
  for (let i = 0; i < world.particles.length; i++) {
    const p = world.particles[i];
    if (p.radius <= 0) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD + p.radius) { bestD = d; best = i; }
  }
  return best;
}

export function beamNear(world, x, y, maxDist) {
  let best = -1;
  let bestD = maxDist;
  for (let i = 0; i < world.beams.length; i++) {
    const b = world.beams[i];
    if (b.broken) continue;
    const a = world.particles[b.a];
    const c = world.particles[b.b];
    const d = pointSegmentDistance(x, y, a.x, a.y, c.x, c.y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

export function pointSegmentDistance(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return Math.hypot(px - cx, py - cy);
}

export function removeParticle(world, idx) {
  const p = world.particles[idx];
  if (!p) return;
  world.beams = world.beams.filter((b) => b.a !== idx && b.b !== idx);
  world.ropes = world.ropes.filter((r) => r.a !== idx && r.b !== idx);
  world.balloons = world.balloons.filter((b) => b.p !== idx);
  world.rockets = world.rockets.filter((r) => r.p !== idx);
  // Indices shift after a splice: rebuild them against the removed slot.
  const remap = (i) => (i > idx ? i - 1 : i);
  for (const b of world.beams) { b.a = remap(b.a); b.b = remap(b.b); }
  for (const r of world.ropes) { r.a = remap(r.a); r.b = remap(r.b); }
  for (const b of world.balloons) b.p = remap(b.p);
  for (const r of world.rockets) r.p = remap(r.p);
  world.particles.splice(idx, 1);
}

export function removeBeam(world, idx) {
  world.beams.splice(idx, 1);
}

export function removeRope(world, idx) {
  world.ropes.splice(idx, 1);
}

export function highestBuiltY(world) {
  let top = Infinity;
  for (const p of world.particles) {
    if (p.kind === 'cargo') continue;
    if (p.y < top) top = p.y;
  }
  return top;
}

export function shipDeckY(world) {
  return world.ship.baseY + Math.sin(world.ship.phase) * world.ship.amp;
}

// ---------------------------------------------------------------- the step

function applyForces(world, drive) {
  const g = C.gravity * world.gravityScale;
  for (const p of world.particles) {
    if (p.pinned) continue;
    // Gravity and wind, as accelerations folded into the Verlet step.
    p.ax = world.wind * 0.06;
    p.ay = g;
    // Wheels that touch something drive while a key is held.
    if (p.kind === 'wheel' && drive !== 0 && p.touching) {
      p.ax += drive * C.wheelDrive / p.mass;
    }
  }
  for (const b of world.balloons) {
    if (b.popped) continue;
    const p = world.particles[b.p];
    if (!p || p.pinned) continue;
    p.ay -= C.balloonLift / p.mass;
  }
  for (const r of world.rockets) {
    if (r.fuel <= 0) continue;
    const p = world.particles[r.p];
    if (!p || p.pinned) continue;
    p.ay -= C.rocketThrust / p.mass;
    r.fuel--;
  }
}

function integrate(world, rng) {
  const g = C.gravity * world.gravityScale;
  for (const p of world.particles) {
    if (p.pinned) { p.px = p.x; p.py = p.y; continue; }
    let vx = (p.x - p.px) * C.damping;
    let vy = (p.y - p.py) * C.damping;
    const inWater = p.x > C.yardEdge && p.x < C.channelRight && p.y > C.waterTop;
    if (inWater) {
      vx *= C.waterDrag;
      vy *= C.waterDrag;
      vy -= C.buoyancy * g * 0.6; // water pushes back up against the fall
    }
    p.px = p.x;
    p.py = p.y;
    p.x += vx + (p.ax ?? 0);
    p.y += vy + (p.ay ?? 0);
    if (p.kind === 'wheel') {
      p.angle += vx / p.radius;
      p.spin = vx;
    }
    // Balloons pop when they climb past the top of the sky.
    void rng;
  }
  for (const b of world.balloons) {
    if (b.popped) continue;
    const p = world.particles[b.p];
    if (p && p.y - 46 < C.balloonPopY) {
      b.popped = true;
      if (world.events.pop) world.events.pop(p.x, p.y - 46);
    }
  }
}

function relax(world) {
  for (let iter = 0; iter < C.iterations; iter++) {
    for (const b of world.beams) {
      if (b.broken) continue;
      const a = world.particles[b.a];
      const c = world.particles[b.b];
      if (!a || !c) continue;
      const dx = c.x - a.x;
      const dy = c.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = (dist - b.rest) / dist;
      const wa = a.pinned ? 0 : 1 / a.mass;
      const wc = c.pinned ? 0 : 1 / c.mass;
      const sum = wa + wc;
      if (sum === 0) continue;
      const ox = dx * diff;
      const oy = dy * diff;
      if (!a.pinned) { a.x += ox * (wa / sum); a.y += oy * (wa / sum); }
      if (!c.pinned) { c.x -= ox * (wc / sum); c.y -= oy * (wc / sum); }
    }
    for (const r of world.ropes) {
      const a = world.particles[r.a];
      const c = world.particles[r.b];
      if (!a || !c) continue;
      const dx = c.x - a.x;
      const dy = c.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      if (dist <= r.rest) continue; // a rope only pulls, never pushes
      const diff = (dist - r.rest) / dist;
      const wa = a.pinned ? 0 : 1 / a.mass;
      const wc = c.pinned ? 0 : 1 / c.mass;
      const sum = wa + wc;
      if (sum === 0) continue;
      const ox = dx * diff;
      const oy = dy * diff;
      if (!a.pinned) { a.x += ox * (wa / sum); a.y += oy * (wa / sum); }
      if (!c.pinned) { c.x -= ox * (wc / sum); c.y -= oy * (wc / sum); }
    }
  }
}

function collideCircleSegment(p, x1, y1, x2, y2, radius, fromX, fromY) {
  // A segment is a thin wall: a circle that dips just past its line must be
  // pushed back to the side it came from, never through to the other side.
  // fromX/fromY is where the circle was last tick; its side decides.
  const r = radius ?? p.radius;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((p.x - x1) * dx + (p.y - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  let nx = p.x - cx;
  let ny = p.y - cy;
  if (fromX !== undefined) {
    nx = fromX - cx;
    ny = fromY - cy;
  }
  let nlen = Math.hypot(nx, ny);
  if (nlen === 0) {
    nx = p.x - cx;
    ny = p.y - cy;
    nlen = Math.hypot(nx, ny);
    if (nlen === 0) return false;
  }
  nx /= nlen;
  ny /= nlen;
  const dist = Math.hypot(p.x - cx, p.y - cy);
  if (dist >= r) return false;
  const push = r - dist;
  p.x += nx * push;
  p.y += ny * push;
  // Kill the velocity into the surface, keep most of the roll along it.
  let vx = p.x - p.px;
  let vy = p.y - p.py;
  const vn = vx * nx + vy * ny;
  if (vn < 0) {
    vx -= vn * nx;
    vy -= vn * ny;
  }
  const tx = -ny;
  const ty = nx;
  const vt = (vx * tx + vy * ty) * C.rollFriction;
  const vn2 = vx * nx + vy * ny;
  p.px = p.x - (tx * vt + nx * vn2);
  p.py = p.y - (ty * vt + ny * vn2);
  p.touching = true;
  p.touchNx = nx;
  p.touchNy = ny;
  return true;
}

function collide(world) {
  for (const p of world.particles) {
    if (p.pinned) continue;
    // Joints are points, but a structure standing on the ground still
    // needs its feet to rest on something: every particle collides with
    // the ground and the ship with at least a 4 px foot.
    const r = Math.max(p.radius, 4);
    p.touching = false;
    // Static ground.
    for (const s of world.ground) {
      if (s.y1 === s.y2) {
        // A floor is one-sided: a particle over it rests on top of it.
        // (A plain segment push would shove a particle that dipped just
        // below the line further down, and it would fall through.)
        if (p.x > s.x1 - r && p.x < s.x2 + r && p.y > s.y1 - r && p.y < s.y1 + 20) {
          p.y = s.y1 - r;
          const vx = (p.x - p.px) * C.rollFriction;
          p.px = p.x - vx;
          if (p.y - p.py > 0) p.py = p.y;
          p.touching = true;
          p.touchNx = 0;
          p.touchNy = -1;
        }
      } else {
        collideCircleSegment(p, s.x1, s.y1, s.x2, s.y2, r, p.px, p.py);
      }
    }
    // The ship: a deck you can stand on, and a hull below the waterline.
    // The deck is a one-sided floor that only catches what is near it, so
    // a bridge truss hanging below the deck is not shoved by the hull.
    const deckY = shipDeckY(world);
    const s = world.ship;
    if (p.x > s.left - r && p.x < s.right + r && p.y > deckY - r - 20 && p.y < deckY + 20) {
      p.y = deckY - r;
      const vx = (p.x - p.px) * C.rollFriction;
      p.px = p.x - vx;
      if (p.y - p.py > 0) p.py = p.y;
      p.touching = true;
      p.touchNx = 0;
      p.touchNy = -1;
    }
    // Hull sides, below the waterline only.
    collideCircleSegment(p, s.left, C.waterTop, s.left, deckY + 156, r, p.px, p.py);
    collideCircleSegment(p, s.right, C.waterTop, s.right, deckY + 156, r, p.px, p.py);
    // Canvas walls and floor.
    if (p.x < r) { p.x = r; }
    if (p.x > C.width - r) { p.x = C.width - r; }
    if (p.y > C.height - r) {
      p.y = C.height - r;
      if (p.y - p.py > 0) p.py = p.y;
      p.touching = true;
    }
  }
  // Circles rest on beams: push each circle out of every beam it overlaps.
  for (const p of world.particles) {
    if (p.pinned || p.radius <= 0) continue;
    for (const b of world.beams) {
      if (b.broken) continue;
      const a = world.particles[b.a];
      const c = world.particles[b.b];
      if (!a || !c) continue;
      if (a === p || c === p) continue;
      collideCircleSegment(p, a.x, a.y, c.x, c.y, undefined, p.px, p.py);
    }
  }
  // Circle against circle.
  const circles = world.particles.filter((p) => p.radius > 0);
  for (let i = 0; i < circles.length; i++) {
    for (let j = i + 1; j < circles.length; j++) {
      const a = circles[i];
      const b = circles[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = a.radius + b.radius;
      if (dist >= min || dist === 0) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const push = (min - dist) / 2;
      if (!a.pinned) { a.x -= nx * push; a.y -= ny * push; }
      if (!b.pinned) { b.x += nx * push; b.y += ny * push; }
    }
  }
}

function checkBreaks(world, rng) {
  for (const b of world.beams) {
    if (b.broken) continue;
    b.age++;
    const a = world.particles[b.a];
    const c = world.particles[b.b];
    if (!a || !c) continue;
    const dist = Math.hypot(c.x - a.x, c.y - a.y);
    const strain = Math.abs(dist - b.rest) / b.rest;
    b.strain = strain;
    const limit = C.beam[b.material].maxStrain;
    if (b.age > 8 && strain > limit) {
      b.broken = true;
      world.breaks++;
      world.shake = 12;
      spawnDust(world, (a.x + c.x) / 2, (a.y + c.y) / 2, C.beam[b.material].breakDust, '#c9a06a', rng);
      if (world.events.break) world.events.break((a.x + c.x) / 2, (a.y + c.y) / 2);
    }
  }
  world.beams = world.beams.filter((b) => !b.broken);
}

export function stepWorld(world, input, rng) {
  world.time++;
  world.ship.phase += 0.02;
  if (world.shake > 0) world.shake--;
  applyForces(world, input.drive ?? 0);
  integrate(world, rng);
  relax(world);
  collide(world);
  checkBreaks(world, rng);
  for (const d of world.dust) {
    d.life++;
    d.x += d.vx;
    d.y += d.vy;
    d.vy += 0.05;
  }
  world.dust = world.dust.filter((d) => d.life < d.maxLife);
  // Rockets burn out quietly; their flame is drawn from remaining fuel.
  world.rockets = world.rockets.filter((r) => r.fuel > 0 || world.particles[r.p]);
}
