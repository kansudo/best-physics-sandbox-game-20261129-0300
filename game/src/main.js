// Tideworks Yard — the game loop, the toolbar, the HUD and the screens.
// This file wires the pieces together; the physics lives in physics.js,
// the level in world.js, the drawing in render.js, the input in input.js.

import { CONFIG } from './config.js';
import { makeRng } from './random.js';
import { stepWorld } from './physics.js';
import {
  clearBuilt, eraseAt, hudState, newGame, placeBall, placeBalloon,
  placeBeam, placeCrate, placeRocket, placeRope, placeWheel, showBanner,
  togglePin, undo, updateGame,
} from './world.js';
import { drawWorld } from './render.js';
import { attachInput } from './input.js';
import {
  initSound, playChime, playClick, playCrack, playFanfare, playPop,
  playSplash, playThud, setSoundEnabled, soundEnabled,
} from './sound.js';
import { prepareShot } from './shots.js';

const C = CONFIG;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = Number(params.get('seed') || 20261129);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const toolbarEl = document.getElementById('toolbar');
const hudEl = document.getElementById('hud');
const bannerEl = document.getElementById('banner');
const titleEl = document.getElementById('title');
const pauseEl = document.getElementById('pause');
const endEl = document.getElementById('end');

let rng = makeRng(SEED);
let world = newGame(rng);
let state = 'title'; // title | play | paused | end
let tool = 'beam';
let material = 'wood';
let gravityName = 'earth';
let windOn = false;
let ghost = { active: false, x1: 0, y1: 0, x2: 0, y2: 0, length: 0, valid: false, snap: null };
let dragStart = null;
let endShownAt = 0;

// ---------------------------------------------------------------- sound hooks

world.events.break = () => { playCrack(); playThud(0.5); };
world.events.splash = () => playSplash();
world.events.pop = () => playPop();
world.events.challenge = () => playChime();

// ---------------------------------------------------------------- toolbar

function buildToolbar() {
  toolbarEl.innerHTML = '';
  const mkBtn = (label, title, onClick, id) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.title = title;
    if (id) b.id = id;
    b.addEventListener('click', (e) => { e.stopPropagation(); initSound(); playClick(); onClick(); });
    toolbarEl.appendChild(b);
    return b;
  };
  for (const t of C.tools) {
    const b = mkBtn(C.toolNames[t], `${C.toolNames[t]} (key ${C.tools.indexOf(t) + 1})`, () => setTool(t));
    b.dataset.tool = t;
    if (t === tool) b.classList.add('active');
  }
  mkBtn('Wood', 'Beam material: wood or steel (M)', () => {
    material = material === 'wood' ? 'steel' : 'wood';
    document.getElementById('material-btn').textContent = material === 'wood' ? 'Wood' : 'Steel';
  }, 'material-btn');
  mkBtn('Undo', 'Undo the last build (Ctrl+Z)', () => { undo(world); playClick(); }, 'undo-btn');
  mkBtn('Clear', 'Clear everything you built', () => { clearBuilt(world); playClick(); }, 'clear-btn');
  mkBtn('Earth', 'Gravity: Moon / Earth / Heavy (G)', () => {
    const order = ['moon', 'earth', 'heavy'];
    gravityName = order[(order.indexOf(gravityName) + 1) % order.length];
    world.gravityScale = C.gravityPresets[gravityName];
    document.getElementById('gravity-btn').textContent = gravityName[0].toUpperCase() + gravityName.slice(1);
  }, 'gravity-btn');
  mkBtn('Wind: off', 'Wind gusts on or off (W)', () => {
    windOn = !windOn;
    document.getElementById('wind-btn').textContent = windOn ? 'Wind: on' : 'Wind: off';
  }, 'wind-btn');
  mkBtn('Sound: on', 'Sound on or off (S)', () => {
    setSoundEnabled(!soundEnabled());
    document.getElementById('sound-btn').textContent = soundEnabled() ? 'Sound: on' : 'Sound: off';
  }, 'sound-btn');
  mkBtn('II', 'Pause (Space)', () => togglePause(), 'pause-btn');
}

function setTool(t) {
  tool = t;
  for (const b of toolbarEl.querySelectorAll('[data-tool]')) {
    b.classList.toggle('active', b.dataset.tool === t);
  }
}

function buildHud() {
  hudEl.innerHTML = '';
  const mk = (label, id) => {
    const s = document.createElement('span');
    s.className = 'stat';
    s.innerHTML = `${label} <b id="${id}">0</b>`;
    hudEl.appendChild(s);
  };
  mk('SCORE', 'hud-score');
  mk('HEIGHT', 'hud-height');
  mk('CARGO', 'hud-cargo');
  mk('BREAKS', 'hud-breaks');
  const chips = document.createElement('span');
  chips.className = 'chips';
  chips.innerHTML = `
    <span class="chip" id="chip-ship">Load the ship</span>
    <span class="chip" id="chip-tower">Touch the sky line</span>
    <span class="chip" id="chip-cloud">Lift the cargo</span>`;
  hudEl.appendChild(chips);
}

function updateHud() {
  const h = hudState(world);
  document.getElementById('hud-score').textContent = h.score;
  document.getElementById('hud-height').textContent = `${h.height} px`;
  document.getElementById('hud-cargo').textContent = `${h.cargo} px`;
  document.getElementById('hud-breaks').textContent = h.breaks;
  document.getElementById('chip-ship').classList.toggle('done', h.challenges.ship);
  document.getElementById('chip-tower').classList.toggle('done', h.challenges.tower);
  document.getElementById('chip-cloud').classList.toggle('done', h.challenges.cloud);
  if (world.banner && world.time < world.banner.until) {
    bannerEl.textContent = world.banner.text;
    bannerEl.style.display = 'block';
  } else {
    bannerEl.style.display = 'none';
  }
  if (h.allDone && state === 'play') {
    state = 'end';
    endShownAt = world.time;
    document.getElementById('end-score').textContent = h.score;
    endEl.style.display = 'flex';
    playFanfare();
  }
}

function showTitle() {
  state = 'title';
  titleEl.style.display = 'flex';
  pauseEl.style.display = 'none';
  endEl.style.display = 'none';
}

function startGame() {
  initSound();
  state = 'play';
  titleEl.style.display = 'none';
  pauseEl.style.display = 'none';
  endEl.style.display = 'none';
}

function togglePause() {
  if (state === 'play') {
    state = 'paused';
    pauseEl.style.display = 'flex';
  } else if (state === 'paused') {
    state = 'play';
    pauseEl.style.display = 'none';
  }
}

function resetGame() {
  rng = makeRng((Date.now() % 100000) + 7);
  world = newGame(rng);
  world.events.break = () => { playCrack(); playThud(0.5); };
  world.events.splash = () => playSplash();
  world.events.pop = () => playPop();
  world.events.challenge = () => playChime();
  world.gravityScale = C.gravityPresets[gravityName];
  showTitle();
  updateHud();
}

// ---------------------------------------------------------------- input wiring

function nearestJoint(x, y) {
  let best = null;
  let bestD = C.snapRadius;
  for (const p of world.particles) {
    if (p.kind !== 'joint') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

const input = attachInput(canvas, {
  toolList: () => C.tools,
  onSelectTool: (t) => setTool(t),
  onPauseKey: () => { if (state === 'play' || state === 'paused') togglePause(); },
  onUndoKey: () => { if (state === 'play') undo(world); },
  onMaterialKey: () => { document.getElementById('material-btn').click(); },
  onGravityKey: () => { document.getElementById('gravity-btn').click(); },
  onWindKey: () => { document.getElementById('wind-btn').click(); },
  onSoundKey: () => { document.getElementById('sound-btn').click(); },
  onEscapeKey: () => { if (state === 'play' || state === 'paused') togglePause(); },
  onPointerDown: (x, y) => {
    initSound();
    if (state === 'title') { startGame(); return; }
    if (state !== 'play') return;
    if (tool === 'beam' || tool === 'rope') {
      dragStart = { x, y };
      ghost = { active: true, x1: x, y1: y, x2: x, y2: y, length: 0, valid: false, snap: null };
    } else if (tool === 'ball') placeBall(world, x, y);
    else if (tool === 'crate') placeCrate(world, x, y);
    else if (tool === 'wheel') placeWheel(world, x, y);
    else if (tool === 'balloon') placeBalloon(world, x, y);
    else if (tool === 'rocket') placeRocket(world, x, y);
    else if (tool === 'pin') togglePin(world, x, y);
    else if (tool === 'erase') eraseAt(world, x, y);
  },
  onPointerMove: (x, y) => {
    if (!dragStart || (tool !== 'beam' && tool !== 'rope')) return;
    const snap = nearestJoint(x, y);
    const ex = snap ? snap.x : x;
    const ey = snap ? snap.y : y;
    const len = Math.hypot(ex - dragStart.x, ey - dragStart.y);
    ghost = {
      active: true,
      x1: dragStart.x, y1: dragStart.y, x2: ex, y2: ey,
      length: len,
      valid: len >= C.beamLengthMin && len <= C.beamLengthMax * 1.6,
      snap: snap ? { x: snap.x, y: snap.y } : null,
    };
  },
  onPointerUp: (x, y) => {
    if (!dragStart) return;
    const snap = nearestJoint(x, y);
    const ex = snap ? snap.x : x;
    const ey = snap ? snap.y : y;
    if (tool === 'beam') placeBeam(world, dragStart.x, dragStart.y, ex, ey, material);
    else if (tool === 'rope') placeRope(world, dragStart.x, dragStart.y, ex, ey);
    dragStart = null;
    ghost = { active: false, x1: 0, y1: 0, x2: 0, y2: 0, length: 0, valid: false, snap: null };
  },
  onPointerCancel: () => {
    dragStart = null;
    ghost = { active: false, x1: 0, y1: 0, x2: 0, y2: 0, length: 0, valid: false, snap: null };
  },
});

document.getElementById('play-btn').addEventListener('click', () => startGame());
document.getElementById('resume-btn').addEventListener('click', () => togglePause());
document.getElementById('again-btn').addEventListener('click', () => resetGame());
document.getElementById('title-btn').addEventListener('click', () => resetGame());

// ---------------------------------------------------------------- the loop

buildToolbar();
buildHud();
showTitle();
updateHud();

let last = 0;
let acc = 0;
let shotDone = false;

function driveInput() {
  if (input.keys.left && !input.keys.right) return -1;
  if (input.keys.right && !input.keys.left) return 1;
  return 0;
}

function tick() {
  if (state === 'play') {
    world.wind = windOn ? Math.sin(world.time * 0.01) * 0.9 : 0;
    stepWorld(world, { drive: driveInput() }, rng);
    updateGame(world);
    updateHud();
  }
}

function frame(ts) {
  if (shotDone) return;
  if (!last) last = ts;
  acc += Math.min(100, ts - last);
  last = ts;
  while (acc >= 1000 / 60) {
    acc -= 1000 / 60;
    tick();
  }
  drawWorld(ctx, world, { ghost });
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- staged shots

if (SHOT) {
  // A screenshot scene: build it, step it to its frame, freeze.
  state = SHOT === 'title' ? 'title' : 'play';
  if (SHOT === 'title') showTitle();
  else { titleEl.style.display = 'none'; }
  const scene = prepareShot(world, SHOT, rng);
  let done = false;
  for (let i = 0; i < scene.ticks; i++) {
    world.wind = 0;
    stepWorld(world, { drive: 0 }, rng);
    updateGame(world);
    if (scene.check && scene.check(world)) { done = true; break; }
  }
  void done;
  updateHud();
  drawWorld(ctx, world, { ghost: { active: false } });
  window.__shotReady = true;
  shotDone = true;
} else {
  requestAnimationFrame(frame);
}

// A handle for play-testing: the page's own state, readable from outside.
window.__harbor = {
  world,
  hud: () => hudState(world),
  state: () => state,
  setTool: (t) => setTool(t),
  start: () => startGame(),
  reset: () => resetGame(),
};
