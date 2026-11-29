// Tideworks Yard — tuning constants, the single place every number lives.
// All distances are canvas pixels, all times are 60 Hz physics ticks.

export const CONFIG = {
  // Canvas
  width: 1280,
  height: 868,

  // Physics
  gravity: 0.5, // px per tick squared, at Earth setting
  gravityPresets: { moon: 0.35, earth: 1.0, heavy: 1.6 },
  damping: 0.999, // Verlet velocity kept per tick
  airDrag: 0.999,
  iterations: 25, // constraint relaxation passes per tick (stiff trusses)
  maxParticles: 260,
  maxBeams: 420,
  maxDust: 160,

  // Ground: the yard plateau, the water channel, the far dock.
  // The yard stands high (660) and the ship's deck sits lower (700), so a
  // bridge slopes DOWN to the ship and the cargo rolls down it.
  yardTop: 660, // y of the left plateau
  yardEdge: 430, // x where the plateau ends and the channel begins
  channelRight: 880, // x where the channel ends at the ship
  dockLeft: 1180, // x where the far dock begins
  waterTop: 742, // y of the water surface in the channel
  waterBottom: 868,
  shipDeckY: 700, // deck height at rest; the ship bobs around it
  shipDeckLeft: 884,
  shipDeckRight: 1176,

  // Goal lines
  skyLineY: 190, // tower must reach above this and hold
  cloudLineY: 300, // cargo must rise above this
  shipLoadX: 1060, // cargo past this x, on the deck, is loaded

  // Materials
  beam: {
    wood: { maxStrain: 0.14, breakDust: 10, color: '#a9713a', dark: '#7d5023' },
    steel: { maxStrain: 0.30, breakDust: 6, color: '#8d99a8', dark: '#5d6a78' },
  },
  beamLengthMin: 24,
  beamLengthMax: 220,
  snapRadius: 30, // joints snap together inside this distance
  jointRadius: 5,

  // Circles
  ballRadius: 14,
  crateHalf: 17, // crates are squares of this half side
  wheelRadius: 20,
  cargoRadius: 17,
  wheelDrive: 0.55, // tangential push while a drive key is held
  rollFriction: 0.992, // tangential velocity kept per tick on contact

  // Lift and thrust
  balloonLift: 0.62, // upward force per balloon, per tick
  balloonPopY: 64, // a balloon pops above this height
  rocketThrust: 1.05, // upward force while a rocket burns
  rocketFuel: 180, // ticks of burn per rocket

  // Water
  buoyancy: 0.34, // upward force fraction of weight while submerged
  waterDrag: 0.94, // velocity kept per tick while submerged

  // Challenges
  towerHoldTicks: 300, // 5 seconds above the sky line
  cargoSplashPenalty: 100,
  challengeBonus: { ship: 500, tower: 400, cloud: 500 },

  // Tools
  tools: ['beam', 'ball', 'crate', 'wheel', 'balloon', 'rocket', 'rope', 'pin', 'erase'],
  toolNames: {
    beam: 'Beam', ball: 'Ball', crate: 'Crate', wheel: 'Wheel',
    balloon: 'Balloon', rocket: 'Rocket', rope: 'Rope', pin: 'Pin', erase: 'Erase',
  },
};
