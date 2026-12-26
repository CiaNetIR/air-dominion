//! AIR DOMINION simulation core.
//!
//! Translation is integrated from thrust, lift, drag, side force, and gravity.
//! Attitude is a rate-command flight-control law (the same family as a modern
//! fighter FCS) with stall departure, ground handling, and a fixed timestep
//! owned by the caller. Rendering never lives in this crate.

pub mod aircraft;
pub mod ffi;
pub mod layout;
pub mod math3;
pub mod sim;
pub mod terrain;

pub use sim::Sim;
pub use terrain::height as terrain_height;
