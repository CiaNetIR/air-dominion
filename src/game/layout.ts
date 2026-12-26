/** Mirror of `crates/sim/src/layout.rs`. Keep the indices identical. */

export const STATE_LEN = 768;

export const H = {
  phase: 0,
  mission: 1,
  aircraft: 2,
  time: 3,
  score: 4,
  kills: 5,
  objective: 6,
  warn: 7,
  events: 8,
  status: 9,
  lock: 10,
  weapon: 11,
  msg: 12,
  tick: 13,
  wpx: 14,
  wpy: 15,
  wpz: 16,
  wpi: 17,
  enemies: 18,
  base: 19,
} as const;

export const PHASE = { parked: 0, start: 1, flight: 2, land: 3, dead: 4 } as const;
export const STATUS = { run: 0, win: 1, fail: 2 } as const;

export const PLAYER = 64;
export const ENEMY0 = 160;
export const ENEMY_STRIDE = 40;
export const ENEMY_N = 4;
export const PROJ0 = 320;
export const PROJ_STRIDE = 8;
export const PROJ_N = 40;
export const EVT0 = 640;
export const EVT_STRIDE = 8;
export const EVT_N = 8;

export const PF = {
  px: 0,
  py: 1,
  pz: 2,
  vx: 3,
  vy: 4,
  vz: 5,
  qx: 6,
  qy: 7,
  qz: 8,
  qw: 9,
  throttle: 10,
  rpm: 11,
  fuel: 12,
  ab: 13,
  gear: 14,
  flaps: 15,
  brake: 16,
  ias: 17,
  agl: 18,
  msl: 19,
  vs: 20,
  alpha: 21,
  beta: 22,
  mach: 23,
  g: 24,
  stall: 25,
  hp: 26,
  dmgEng: 27,
  dmgWl: 28,
  dmgWr: 29,
  dmgFus: 30,
  onGround: 31,
  hdg: 32,
  pitch: 33,
  roll: 34,
  ammo: 35,
  missiles: 36,
  fx: 37,
  fy: 38,
  fz: 39,
  smoke: 40,
  fire: 41,
  alive: 42,
  startup: 43,
  engine: 44,
  battery: 45,
  airbrake: 46,
  cms: 47,
  lockT: 48,
  lockD: 49,
  yaw: 50,
  speed: 51,
} as const;

export const MESSAGES: Record<number, string> = {
  1: "Battery bus armed",
  2: "Engine light-off",
  3: "Airborne",
  4: "Stall — reduce alpha",
  5: "Fox — missile away",
  6: "Taking hits",
  7: "Bandit destroyed",
  8: "Waypoint captured",
  9: "On the deck",
  10: "Aircraft lost",
  11: "Mission complete",
  12: "Mission failed",
  13: "Radar lock",
  14: "Bingo fuel",
  15: "Missile inbound — countermeasures",
};

export const WARN = {
  stall: 1,
  missile: 2,
  fuel: 4,
  overspeed: 8,
  pullup: 16,
  lock: 32,
  engine: 64,
  gear: 128,
} as const;
