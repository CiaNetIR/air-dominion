//! C ABI used by the browser. The process is treated as single-threaded:
//! WASM has one thread, and native tests do not call these exports.

use crate::layout;
use crate::sim::{Input, Sim};
use std::cell::UnsafeCell;

struct Slot(UnsafeCell<Option<Box<Global>>>);
unsafe impl Sync for Slot {}

struct Global {
    sim: Sim,
    state: [f32; layout::STATE_LEN],
}

static SLOT: Slot = Slot(UnsafeCell::new(None));

fn global() -> &'static mut Global {
    unsafe {
        let slot = &mut *SLOT.0.get();
        if slot.is_none() {
            *slot = Some(Box::new(Global {
                sim: Sim::new(),
                state: [0.0; layout::STATE_LEN],
            }));
        }
        slot.as_mut().unwrap()
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn ad_boot() {
    let g = global();
    g.sim = Sim::new();
    g.sim.write_state(&mut g.state);
}

#[unsafe(no_mangle)]
pub extern "C" fn ad_select(kind: i32) {
    let g = global();
    g.sim.select_aircraft(kind);
    g.sim.write_state(&mut g.state);
}

#[unsafe(no_mangle)]
pub extern "C" fn ad_begin(kind: i32, mission: i32, air_start: i32) {
    let g = global();
    g.sim.begin(kind, mission, air_start != 0);
    g.sim.write_state(&mut g.state);
}

#[unsafe(no_mangle)]
pub extern "C" fn ad_set_controls(
    pitch: f32,
    roll: f32,
    yaw: f32,
    throttle: f32,
    fire: f32,
    missile: f32,
    gear: f32,
    flaps: f32,
    brake: f32,
    airbrake: f32,
    battery: f32,
    ignite: f32,
    counter: f32,
    weapon: f32,
) {
    let g = global();
    g.sim.set_input(Input {
        pitch,
        roll,
        yaw,
        throttle,
        fire,
        missile,
        gear,
        flaps,
        brake,
        airbrake,
        battery,
        ignite,
        counter,
        weapon,
    });
}

#[unsafe(no_mangle)]
pub extern "C" fn ad_tick(dt: f32) {
    let g = global();
    g.sim.tick(dt);
    g.sim.write_state(&mut g.state);
}

#[unsafe(no_mangle)]
pub extern "C" fn ad_state_ptr() -> *const f32 {
    let g = global();
    g.state.as_ptr()
}

#[unsafe(no_mangle)]
pub extern "C" fn ad_state_len() -> i32 {
    layout::STATE_LEN as i32
}

#[unsafe(no_mangle)]
pub extern "C" fn ad_terrain_height(x: f32, z: f32) -> f32 {
    crate::terrain::height(x, z)
}

#[unsafe(no_mangle)]
pub extern "C" fn ad_version() -> i32 {
    1
}
