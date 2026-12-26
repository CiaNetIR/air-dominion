//! Shared state-buffer contract. The browser mirror is `src/game/layout.ts`.
//! Do not renumber fields without updating both sides.

pub const STATE_LEN: usize = 768;

pub const H_PHASE: usize = 0;
pub const H_MISSION: usize = 1;
pub const H_AIRCRAFT: usize = 2;
pub const H_TIME: usize = 3;
pub const H_SCORE: usize = 4;
pub const H_KILLS: usize = 5;
pub const H_OBJECTIVE: usize = 6;
pub const H_WARN: usize = 7;
pub const H_EVENTS: usize = 8;
pub const H_STATUS: usize = 9;
pub const H_LOCK: usize = 10;
pub const H_WEAPON: usize = 11;
pub const H_MSG: usize = 12;
pub const H_TICK: usize = 13;
pub const H_WPX: usize = 14;
pub const H_WPY: usize = 15;
pub const H_WPZ: usize = 16;
pub const H_WPI: usize = 17;
pub const H_ENEMIES: usize = 18;
pub const H_BASE: usize = 19;

pub const PHASE_PARKED: f32 = 0.0;
pub const PHASE_START: f32 = 1.0;
pub const PHASE_FLIGHT: f32 = 2.0;
pub const PHASE_LAND: f32 = 3.0;
pub const PHASE_DEAD: f32 = 4.0;

pub const ST_RUN: f32 = 0.0;
pub const ST_WIN: f32 = 1.0;
pub const ST_FAIL: f32 = 2.0;

pub const PLAYER: usize = 64;
pub const ENEMY0: usize = 160;
pub const ENEMY_STRIDE: usize = 40;
pub const ENEMY_N: usize = 4;
pub const PROJ0: usize = 320;
pub const PROJ_STRIDE: usize = 8;
pub const PROJ_N: usize = 40;
pub const EVT0: usize = 640;
pub const EVT_STRIDE: usize = 8;
pub const EVT_N: usize = 8;

pub mod pf {
    pub const PX: usize = 0;
    pub const PY: usize = 1;
    pub const PZ: usize = 2;
    pub const VX: usize = 3;
    pub const VY: usize = 4;
    pub const VZ: usize = 5;
    pub const QX: usize = 6;
    pub const QY: usize = 7;
    pub const QZ: usize = 8;
    pub const QW: usize = 9;
    pub const THROTTLE: usize = 10;
    pub const RPM: usize = 11;
    pub const FUEL: usize = 12;
    pub const AB: usize = 13;
    pub const GEAR: usize = 14;
    pub const FLAPS: usize = 15;
    pub const BRAKE: usize = 16;
    pub const IAS: usize = 17;
    pub const AGL: usize = 18;
    pub const MSL: usize = 19;
    pub const VS: usize = 20;
    pub const ALPHA: usize = 21;
    pub const BETA: usize = 22;
    pub const MACH: usize = 23;
    pub const G: usize = 24;
    pub const STALL: usize = 25;
    pub const HP: usize = 26;
    pub const DMG_ENG: usize = 27;
    pub const DMG_WL: usize = 28;
    pub const DMG_WR: usize = 29;
    pub const DMG_FUS: usize = 30;
    pub const ON_GROUND: usize = 31;
    pub const HDG: usize = 32;
    pub const PITCH: usize = 33;
    pub const ROLL: usize = 34;
    pub const AMMO: usize = 35;
    pub const MISSILES: usize = 36;
    pub const FX: usize = 37;
    pub const FY: usize = 38;
    pub const FZ: usize = 39;
    pub const SMOKE: usize = 40;
    pub const FIRE: usize = 41;
    pub const ALIVE: usize = 42;
    pub const STARTUP: usize = 43;
    pub const ENGINE: usize = 44;
    pub const BATTERY: usize = 45;
    pub const AIRBRAKE: usize = 46;
    pub const CMS: usize = 47;
    pub const LOCK_T: usize = 48;
    pub const LOCK_D: usize = 49;
    pub const YAW: usize = 50;
    pub const SPEED: usize = 51;
}

pub mod ef {
    pub const PX: usize = 0;
    pub const PY: usize = 1;
    pub const PZ: usize = 2;
    pub const VX: usize = 3;
    pub const VY: usize = 4;
    pub const VZ: usize = 5;
    pub const QX: usize = 6;
    pub const QY: usize = 7;
    pub const QZ: usize = 8;
    pub const QW: usize = 9;
    pub const HP: usize = 10;
    pub const ALIVE: usize = 11;
    pub const FX: usize = 12;
    pub const FY: usize = 13;
    pub const FZ: usize = 14;
    pub const SPEED: usize = 15;
    pub const HDG: usize = 16;
    pub const PITCH: usize = 17;
    pub const ROLL: usize = 18;
    pub const SMOKE: usize = 19;
    pub const FIRE: usize = 20;
    pub const STATE: usize = 21;
    pub const ACTIVE: usize = 22;
    pub const TEAM: usize = 23;
}

pub mod jf {
    pub const X: usize = 0;
    pub const Y: usize = 1;
    pub const Z: usize = 2;
    pub const VX: usize = 3;
    pub const VY: usize = 4;
    pub const VZ: usize = 5;
    pub const KIND: usize = 6;
    pub const LIFE: usize = 7;
}
