// Headless physics test for Tideworks Yard (Node only, no DOM).
import { makeRng } from '../game/src/random.js';
import { stepWorld, shipDeckY, particleAt } from '../game/src/physics.js';
import { newGame, updateGame, hudState, placeBeam } from '../game/src/world.js';
import { prepareShot, trussBridge } from '../game/src/shots.js';

const rng = makeRng(20261129);

function runScene(name) {
  const w = newGame(makeRng(20261129));
  const scene = prepareShot(w, name, makeRng(20261129));
  let readyAt = -1;
  for (let i = 0; i < scene.ticks; i++) {
    stepWorld(w, { drive: 0 }, rng);
    updateGame(w);
    if (scene.check && scene.check(w)) { readyAt = i; break; }
  }
  const cargo = w.particles[w.cargo];
  const h = hudState(w);
  console.log(name, JSON.stringify({
    readyAt, ticks: scene.ticks, particles: w.particles.length,
    beams: w.beams.length, breaks: w.breaks,
    cargoX: Math.round(cargo.x), cargoY: Math.round(cargo.y),
    score: h.score, challenges: h.challenges, deckY: Math.round(shipDeckY(w)),
  }));
  return w;
}

runScene('cover');
runScene('collapse');
runScene('fly');

// Free-play sanity: a truss bridge + cargo roll, and a wheel driving.
{
  const w = newGame(makeRng(7));
  trussBridge(w);
  for (const [x, y] of [[410, 657], [899, 698]]) {
    const j = particleAt(w, x, y, 12);
    if (j >= 0) w.particles[j].pinned = true;
  }
  const cargo = w.particles[w.cargo];
  cargo.x = 470; cargo.y = 643; cargo.px = 468; cargo.py = 643;
  for (let i = 0; i < 600; i++) { stepWorld(w, { drive: 0 }, rng); updateGame(w); }
  console.log('roll', JSON.stringify({ cargoX: Math.round(cargo.x), cargoY: Math.round(cargo.y), breaks: w.breaks, challenges: hudState(w).challenges }));
}

// Tower hold: build a braced tower to the sky line and see if it holds.
{
  const w = newGame(makeRng(9));
  const tower = (x, baseY, levels, levelH, width) => {
    for (let i = 0; i < levels; i++) {
      placeBeam(w, x, baseY - i * levelH, x, baseY - (i + 1) * levelH, 'wood');
      placeBeam(w, x + width, baseY - i * levelH, x + width, baseY - (i + 1) * levelH, 'wood');
      placeBeam(w, x, baseY - i * levelH, x + width, baseY - i * levelH, 'wood');
      placeBeam(w, x, baseY - i * levelH, x + width, baseY - (i + 1) * levelH, 'wood');
      placeBeam(w, x + width, baseY - i * levelH, x, baseY - (i + 1) * levelH, 'wood');
    }
  };
  tower(150, 660, 12, 48, 52);
  for (let i = 0; i < 600; i++) { stepWorld(w, { drive: 0 }, rng); updateGame(w); }
  console.log('tower', JSON.stringify({ breaks: w.breaks, challenges: hudState(w).challenges, score: hudState(w).score }));
}
console.log('physics test done');
