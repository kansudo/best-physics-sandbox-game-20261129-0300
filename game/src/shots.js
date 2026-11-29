// Tideworks Yard — the staged scenes for the screenshots. Each scene builds
// a fixed arrangement from a seed, steps the physics a fixed amount, and
// says when its frame is ready. The game never edits a screenshot: these
// are the game's own renders, frozen at the chosen moment.

import { CONFIG } from './config.js';
import { addBall, attachBalloon, attachRocket, highestBuiltY, particleAt } from './physics.js';
import { placeBeam, placeCrate, showBanner } from './world.js';

const C = CONFIG;

function beam(world, x1, y1, x2, y2, material = 'wood') {
  placeBeam(world, x1, y1, x2, y2, material);
}

export function trussBridge(world) {
  // A deck sloping from the yard edge down to the ship, with its truss
  // hanging BELOW the deck: the rolling surface stays clear for the cargo.
  // It starts 20 px onto the plateau, so its first joint rests on solid
  // ground instead of on the cliff's edge, and its far end lands ON the
  // ship's deck, so the truss is held at both ends.
  // The braces hang from the deck joints, below the deck: the rolling
  // surface stays clear for the cargo. (A separate hanger joint below
  // each deck joint would be cleaner, but joints snap together inside
  // 30 px, so it would merge back into the deck joint anyway.)
  const deck = [];
  for (let i = 0; i <= 7; i++) {
    const x = 410 + i * 69.9;
    const y = 657 + i * 5.86;
    deck.push([x, y]);
  }
  const bottom = deck.map(([x, y]) => [x, y + 36]);
  for (let i = 0; i < deck.length - 1; i++) {
    beam(world, deck[i][0], deck[i][1], deck[i + 1][0], deck[i + 1][1]);
    // The first bay has no bottom joint at the cliff face: its bottom chord
    // starts one bay in, so nothing hangs in the cliff's way.
    if (i >= 1) beam(world, bottom[i][0], bottom[i][1], bottom[i + 1][0], bottom[i + 1][1]);
    if (i >= 1) beam(world, deck[i][0], deck[i][1], bottom[i][0], bottom[i][1]);
    beam(world, deck[i][0], deck[i][1], bottom[i + 1][0], bottom[i + 1][1]);
  }
  beam(world, deck[7][0], deck[7][1], bottom[7][0], bottom[7][1]);
}

function tower(world, x, baseY, levels, levelH, width, bracedLevels, lean) {
  const left = [];
  const right = [];
  for (let i = 0; i <= levels; i++) {
    const y = baseY - i * levelH;
    const off = i * lean;
    left.push([x + off, y]);
    right.push([x + width + off, y]);
  }
  for (let i = 0; i < levels; i++) {
    beam(world, left[i][0], left[i][1], left[i + 1][0], left[i + 1][1]);
    beam(world, right[i][0], right[i][1], right[i + 1][0], right[i + 1][1]);
    beam(world, left[i][0], left[i][1], right[i][0], right[i][1]);
    if (i < bracedLevels) {
      beam(world, left[i][0], left[i][1], right[i + 1][0], right[i + 1][1]);
      beam(world, right[i][0], right[i][1], left[i + 1][0], left[i + 1][1]);
    }
  }
  beam(world, left[levels][0], left[levels][1], right[levels][0], right[levels][1]);
  return { left, right };
}

export function prepareShot(world, name, rng) {
  const cargo = world.particles[world.cargo];

  if (name === 'cover') {
    // Built parts in motion: the truss bridge, the gold cargo rolling
    // along its deck, a braced tower, a crate on the ship and a balloon
    // lifting a ball over the far dock.
    trussBridge(world);
    // The bridge ends are pinned, as a player would pin them: the yard
    // end to the cliff, the far end to the ship.
    for (const [x, y] of [[410, 657], [899, 698]]) {
      const j = particleAt(world, x, y, 12);
      if (j >= 0) world.particles[j].pinned = true;
    }
    tower(world, 240, C.yardTop, 4, 50, 52, 4, 0);
    placeCrate(world, 1010, C.shipDeckY - C.crateHalf - 2);
    const floater = addBall(world, 1225, 640);
    attachBalloon(world, floater, '#4b8de1');
    cargo.x = 560;
    cargo.y = 652;
    cargo.px = cargo.x - 2.4; // already rolling to the right, down the deck
    cargo.py = cargo.y;
    showBanner(world, 'CARGO ROLLING TO THE SHIP', 400);
    return { ticks: 96, check: null };
  }

  if (name === 'collapse') {
    // An eleven-level tower, braced only at the base and leaning as it
    // rises, with a wrecker ball swinging in from the side: it buckles
    // under its own weight and a beam snaps.
    const top0 = C.yardTop - 11 * 45;
    tower(world, 200, C.yardTop, 11, 45, 50, 3, 7);
    addBall(world, 262, top0 - C.ballRadius - 2);
    const wrecker = addBall(world, 320, 150);
    const wp = world.particles[wrecker];
    wp.px = wp.x + 2; // already swinging left, toward the tower
    const startTop = highestBuiltY(world);
    return {
      ticks: 600,
      check: (w) => w.breaks >= 1 && highestBuiltY(w) > startTop + 60,
    };
  }

  if (name === 'fly') {
    // Three balloons and two rockets lift the gold cargo past the clouds,
    // with a balloon ball beside it for scale.
    cargo.x = 640;
    cargo.y = 600;
    cargo.px = cargo.x;
    cargo.py = cargo.y;
    attachBalloon(world, world.cargo, '#e14b5a');
    attachBalloon(world, world.cargo, '#f2a541');
    attachBalloon(world, world.cargo, '#4b8de1');
    attachRocket(world, world.cargo);
    attachRocket(world, world.cargo);
    const buddy = addBall(world, 760, 620);
    attachBalloon(world, buddy, '#58b368');
    showBanner(world, 'CARGO AIRBORNE! +500', 400);
    return {
      ticks: 600,
      check: (w) => {
        const c = w.particles[w.cargo];
        return c.y < 290 && c.y - c.py < 0; // above the cloud line, still rising
      },
    };
  }

  // Title: the game as it opens, over the quiet yard.
  return { ticks: 0, check: null };
}
