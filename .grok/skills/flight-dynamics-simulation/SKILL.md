---
name: flight-dynamics-simulation
description: >
  AIR DOMINION 6-DOF body, rate-command FCS, quaternion integration,
  and the A-banks-left control law. Read before touching sim.rs or math3.rs.
---

# Flight dynamics simulation

## Skill name
flight-dynamics-simulation

## Description
The body integrates linear forces (thrust, lift, drag, side force, gravity) and a rate-command flight-control law for angular rate. It is not a keyboard-to-Euler toy, and it is not a certified aero model. Document it as a game FCS.

## Scope
`crates/sim/src/math3.rs` and the body step in `sim.rs`. Attitude, angle of attack, sideslip, Mach estimate, stall departure, ground-effect hook if present, gear constraint.

## Required technical knowledge
Coordinate basis, locked by tests:
- three.js right-handed, +Y up. Identity faces world −Z.
- Nose is local −Z. +body X pitches nose up. +body Y yaws nose left. +body Z drops the left wing.
- Skill yaw is `atan2(-forward.x, -forward.z)`. Positive yaw is nose left.
- A / ArrowLeft commands positive roll and, through `coord` yaw rate, positive yaw. D commands the opposite.
- W / ArrowUp is pitch up, not throttle. Throttle is Shift / Ctrl.
- Quaternion integration uses the local rate. Do not convert to Euler, add, and convert back every step except for instruments (`roll_of`, `pitch_of`, `yaw_of`).

## Workflow
1. Change one coefficient or one law.
2. Run the existing sign tests before adding a new one.
3. If A no longer increases yaw, revert the sign. Do not flip the camera to hide it.
4. Keep the ground pin until rotate speed, pitch stick, and a pitch/lift release condition. A high `cl0` will float the jet off the runway and fail `cold_start_rolls_and_rotates`.

## Engineering standards
- Fixed step. The caller passes `dt`; the sim clamps work per call.
- Mass includes remaining fuel.
- Instruments written to the buffer are the ones the HUD may show: IAS, altitude, AGL, vertical speed, Mach, G, alpha, N1, fuel, heading, roll degrees (positive = left wing down), yaw radians, speed.
- No per-frame allocation in the step.

## Testing requirements
- `positive_roll_rate_drops_left_wing`
- `positive_yaw_rate_matches_skill_yaw`
- `positive_pitch_rate_raises_nose`
- `yaw_zero_faces_negative_z`
- `aileron_left_increases_yaw_and_banks_left` (dyaw and roll thresholds in the test)
- `pitch_up_raises_nose`
- `cold_start_rolls_and_rotates`
- `stall_increases_at_high_alpha`
- Browser `__controlsTest`: after Start, holding A increases `getYaw` and `getRoll`.

## Common failure cases
- Treating A as FPS strafe (−X) and inverting the turn.
- Releasing the ground constraint when vertical speed is barely positive, then ballooning.
- Double-integrating pitch (FCS rate plus a second kinematic add).
- Using W as throttle so the controls test's "W increases speed" story is wrong. Air start already has speed; the test holds W only as a flying case, and speed must already be > 0.1.

## Integration rules
The mesh bank must use the sim quaternion, not a second roll integral. HUD roll tape, if added, reads `PF.roll`. Camera code reads the same quaternion.

## Quality checklist
- [ ] A test proves A yaws left and banks left.
- [ ] Cold start stays on the runway until rotation.
- [ ] W is pitch. Throttle keys are documented in the HUD checklist.
- [ ] No Euler flip at vertical pitch in the normal envelope, or the limit is tested.
