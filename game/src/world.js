// Tideworks Yard — the level, the three challenges, the score and undo.
// This file knows what the yard is for; physics.js only knows how it moves.

import { CONFIG } from './config.js';
import {
  addBall, addBeam, addCrate, addParticle, addRope, addWheel,
  attachBalloon, attachRocket, beamNear, circleAt, createWorld,
  highestBuiltY, particleAt, removeBeam, removeParticle, removeRope,
  shipDeckY, spawnDust,
} from './physics.js';

const C = CONFIG;

export const CARGO_START = { x: 200, y: C.yardTop - C.cargoRadius - 2 };

export function newGame(rng) {
  const world = createWorld();
  // Static ground: the yard plateau, the channel's cliff faces, the far dock.
  world.ground = [
    { x1: 0, y1: C.yardTop, x2: C.yardEdge, y2: C.yardTop },
    { x1: C.yardEdge, y1: C.yardTop, x2: C.yardEdge, y2: C.height },
    { x1: C.dockLeft, y1: C.yardTop, x2: C.dockLeft, y2: C.height },
    { x1: C.dockLeft, y1: C.yardTop, x2: C.width, y2: C.yardTop },
  ];
  // The gold cargo the whole yard is about.
  const cargo = addParticle(world, CARGO_START.x, CARGO_START.y, {
    mass: 2, radius: C.cargoRadius, kind: 'cargo',
  });
  world.cargo = cargo;
  // A few loose props on the yard so the opening scene is not empty.
  // They are marked _prop so Clear keeps them while dropping built parts.
  const propBall1 = addBall(world, 300, C.yardTop - C.ballRadius - 2);
  const propBall2 = addBall(world, 340, C.yardTop - C.ballRadius - 2);
  const propCrate = addCrate(world, 120, C.yardTop - C.crateHalf - 2);
  for (const i of [propBall1, propBall2, ...propCrate]) {
    if (i >= 0) world.particles[i]._prop = true;
  }
  world.rng = rng;
  world.challenges = { ship: false, tower: false, cloud: false };
  world.towerTimer = 0;
  world.score = 0;
  world.bestHeight = 0;
  world.bestCargoX = CARGO_START.x;
  world.splashTimer = 0;
  world.banner = null; // {text, until}
  world.undoStack = [];
  world.allDoneAt = 0;
  return world;
}

export function showBanner(world, text, ticks = 180) {
  world.banner = { text, until: world.time + ticks };
}

function snapshot(world) {
  return JSON.stringify({
    particles: world.particles,
    beams: world.beams,
    ropes: world.ropes,
    balloons: world.balloons,
    rockets: world.rockets,
    cargo: world.cargo,
  });
}

function restore(world, snap) {
  const s = JSON.parse(snap);
  world.particles = s.particles;
  world.beams = s.beams;
  world.ropes = s.ropes;
  world.balloons = s.balloons;
  world.rockets = s.rockets;
  world.cargo = s.cargo;
}

export function pushUndo(world) {
  world.undoStack.push(snapshot(world));
  if (world.undoStack.length > 40) world.undoStack.shift();
}

export function undo(world) {
  const snap = world.undoStack.pop();
  if (!snap) return false;
  restore(world, snap);
  return true;
}

export function clearBuilt(world) {
  pushUndo(world);
  // Keep the cargo and the loose props; drop everything the player built.
  const keepIdx = new Set();
  world.particles.forEach((p, i) => {
    if (p.kind === 'cargo' || p._prop) keepIdx.add(i);
  });
  const old = world.particles;
  const remap = new Map();
  const next = [];
  old.forEach((p, i) => {
    if (keepIdx.has(i)) { remap.set(i, next.length); next.push(p); }
  });
  world.particles = next;
  world.beams = world.beams
    .filter((b) => remap.has(b.a) && remap.has(b.b))
    .map((b) => ({ ...b, a: remap.get(b.a), b: remap.get(b.b) }));
  world.ropes = world.ropes
    .filter((r) => remap.has(r.a) && remap.has(r.b))
    .map((r) => ({ ...r, a: remap.get(r.a), b: remap.get(r.b) }));
  world.balloons = world.balloons.filter((b) => remap.has(b.p)).map((b) => ({ ...b, p: remap.get(b.p) }));
  world.rockets = world.rockets.filter((r) => remap.has(r.p)).map((r) => ({ ...r, p: remap.get(r.p) }));
  world.cargo = remap.get(world.cargo);
}

// ---------------------------------------------------------------- placement

function findJoint(world, x, y) {
  // Only beam joints are snap targets: a crate's corners are not places
  // to hang a bridge from, and snapping to them distorts the build.
  let best = -1;
  let bestD = C.snapRadius;
  for (let i = 0; i < world.particles.length; i++) {
    const p = world.particles[i];
    if (p.kind !== 'joint') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

function jointAt(world, x, y) {
  const found = findJoint(world, x, y);
  if (found >= 0) return found;
  return addParticle(world, x, y, { kind: 'joint' });
}

export function placeBeam(world, x1, y1, x2, y2, material) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < C.beamLengthMin) return false;
  pushUndo(world);
  const a = jointAt(world, x1, y1);
  const b = jointAt(world, x2, y2);
  if (a === b) { undo(world); return false; }
  const beam = addBeam(world, a, b, material);
  if (beam < 0) { undo(world); return false; }
  world.score += 2;
  return true;
}

export function placeRope(world, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < C.beamLengthMin) return false;
  pushUndo(world);
  const a = jointAt(world, x1, y1);
  const b = jointAt(world, x2, y2);
  if (a === b || addRope(world, a, b) < 0) { undo(world); return false; }
  world.score += 1;
  return true;
}

export function placeBall(world, x, y) {
  pushUndo(world);
  if (addBall(world, x, y) < 0) { undo(world); return false; }
  return true;
}

export function placeCrate(world, x, y) {
  pushUndo(world);
  const corners = addCrate(world, x, y);
  if (corners.length === 0) { undo(world); return false; }
  return true;
}

export function placeWheel(world, x, y) {
  pushUndo(world);
  if (addWheel(world, x, y) < 0) { undo(world); return false; }
  return true;
}

export function placeBalloon(world, x, y) {
  const target = circleAt(world, x, y, 40);
  if (target < 0) return false;
  pushUndo(world);
  const hues = ['#e14b5a', '#f2a541', '#4b8de1', '#58b368', '#9b6dd6'];
  const hue = hues[world.balloons.length % hues.length];
  if (attachBalloon(world, target, hue) < 0) { undo(world); return false; }
  return true;
}

export function placeRocket(world, x, y) {
  const target = circleAt(world, x, y, 40);
  if (target < 0) return false;
  pushUndo(world);
  if (attachRocket(world, target) < 0) { undo(world); return false; }
  return true;
}

export function togglePin(world, x, y) {
  const target = particleAt(world, x, y, 24);
  if (target < 0) return false;
  pushUndo(world);
  world.particles[target].pinned = !world.particles[target].pinned;
  return true;
}

export function eraseAt(world, x, y) {
  const beam = beamNear(world, x, y, 16);
  if (beam >= 0) {
    pushUndo(world);
    removeBeam(world, beam);
    return true;
  }
  const rope = (() => {
    let best = -1;
    let bestD = 16;
    for (let i = 0; i < world.ropes.length; i++) {
      const r = world.ropes[i];
      const a = world.particles[r.a];
      const b = world.particles[r.b];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len2 = dx * dx + dy * dy;
      let t = len2 === 0 ? 0 : ((x - a.x) * dx + (y - a.y) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy));
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  })();
  if (rope >= 0) {
    pushUndo(world);
    removeRope(world, rope);
    return true;
  }
  const circle = circleAt(world, x, y, 12);
  if (circle >= 0 && world.particles[circle].kind !== 'cargo') {
    pushUndo(world);
    removeParticle(world, circle);
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- challenges

export function updateGame(world) {
  const cargo = world.particles[world.cargo];
  if (!cargo) return;
  const deckY = shipDeckY(world);

  // 1. Load the ship: the cargo rests on the deck, past the load line.
  if (!world.challenges.ship && cargo.x > C.shipLoadX && cargo.y > deckY - 40 && cargo.y < deckY + 60) {
    world.challenges.ship = true;
    world.score += C.challengeBonus.ship;
    showBanner(world, 'CARGO ABOARD! +500');
    if (world.events.challenge) world.events.challenge('ship');
  }

  // 2. Touch the beam: the tallest built point stays above the sky line.
  const top = highestBuiltY(world);
  const height = Math.max(0, C.yardTop - top);
  if (height > world.bestHeight) {
    world.bestHeight = height;
    world.score += Math.floor((height - (world._scoredHeight ?? 0)) / 10);
    world._scoredHeight = height;
  }
  if (!world.challenges.tower && top < C.skyLineY) {
    world.towerTimer++;
    if (world.towerTimer >= C.towerHoldTicks) {
      world.challenges.tower = true;
      world.score += C.challengeBonus.tower;
      showBanner(world, 'TOWER HOLDING AT THE SKY LINE! +400');
      if (world.events.challenge) world.events.challenge('tower');
    }
  } else if (top >= C.skyLineY) {
    world.towerTimer = 0;
  }

  // 3. Cloud lift: the cargo rises above the cloud line.
  if (!world.challenges.cloud && cargo.y < C.cloudLineY) {
    world.challenges.cloud = true;
    world.score += C.challengeBonus.cloud;
    showBanner(world, 'CARGO AIRBORNE! +500');
    if (world.events.challenge) world.events.challenge('cloud');
  }

  if (cargo.x > world.bestCargoX) world.bestCargoX = cargo.x;

  // The cargo in the drink: it sinks, then washes back to the yard.
  const inWater = cargo.x > C.yardEdge && cargo.x < C.channelRight && cargo.y > C.waterTop + 24;
  if (inWater) {
    world.splashTimer++;
    if (world.splashTimer === 1) {
      spawnDust(world, cargo.x, C.waterTop, 14, '#7fb8d8', world.rng);
      if (world.events.splash) world.events.splash();
    }
    if (world.splashTimer > 90) {
      world.splashTimer = 0;
      cargo.x = CARGO_START.x;
      cargo.y = CARGO_START.y;
      cargo.px = cargo.x;
      cargo.py = cargo.y;
      world.score = Math.max(0, world.score - C.cargoSplashPenalty);
      showBanner(world, 'SPLASH! The cargo washed back. -100');
    }
  } else {
    world.splashTimer = 0;
  }

  if (world.challenges.ship && world.challenges.tower && world.challenges.cloud && !world.allDoneAt) {
    world.allDoneAt = world.time;
  }
}

export function hudState(world) {
  const cargo = world.particles[world.cargo];
  return {
    score: world.score,
    height: Math.round(world.bestHeight),
    cargo: cargo ? Math.max(0, Math.round(cargo.x - CARGO_START.x)) : 0,
    breaks: world.breaks,
    challenges: { ...world.challenges },
    towerHold: world.towerTimer / C.towerHoldTicks,
    allDone: world.allDoneAt > 0,
  };
}
