---
name: aerodynamics-engineering
description: >
  Lift, drag, side force, dynamic pressure, stall, and the numbers in
  aircraft.rs. Game aero, not a wind-tunnel certificate.
---

# Aerodynamics engineering

## Skill name
aerodynamics-engineering

## Description
Each airframe is a `Spec` in `crates/sim/src/aircraft.rs`. Forces use a dynamic-pressure term, a linear lift slope, a small `cl0`, induced drag `k * Cl^2`, and a sideslip side-force slope. These numbers are tuned so three original jets are playable. They are not flight-manual data.

## Scope
Coefficients, stall alpha, trim alpha, flap lift increment, ground effect if added, Mach approximation already stored on the body. Not the FCS rate limits (those belong to flight-dynamics).

## Required technical knowledge
- `cl0` is intentionally low (about 0.08–0.11). A transport-like 0.3 lifts the jet off the concrete before rotate.
- `trim_alpha` biases the zero-lift line so a trimmed jet does not need constant back stick in level flight.
- Stall is a drop in lift and a rise in drag past `stall_alpha`, plus a departure flag the HUD shows as STALL (warn bit 1).
- Dynamic pressure uses air density and true airspeed. IAS on the tape is the instrument approximation the HUD prints. Do not mix them in one formula without naming which.
- Sideslip `beta` feeds `cy_beta`. It is not a camera yaw.

## Workflow
1. Edit one airframe.
2. Re-run cold-start, stall, and fuel tests.
3. Fly a short air start and confirm the jet still needs an actual pull to rotate when cold.
4. Record the new number in the PR. Do not hide a handling change inside a mesh edit.

## Engineering standards
- Keep coefficients on `Spec`, not as magic numbers inside the integrator.
- Density and gravity are named constants.
- No lookup tables until there is a file format and a test that loads one. Do not paste a copyrighted polar.

## Testing requirements
- `stall_increases_at_high_alpha`
- `cold_start_rolls_and_rotates` still holds the jet on `FIELD_Y` until rotation, then climbs.
- A change that alters takeoff speed must update the test thresholds on purpose.

## Common failure cases
- Raising `cl0` to "feel more like a fighter" and launching off the runway at idle.
- Applying induced drag with a negative Cl squared wrong sign so drag becomes thrust.
- Stall that sets the dead phase. Stall is recoverable; structural failure is a different flag.

## Integration rules
Artists do not tune `cl_alpha` to fix a visual angle of attack. The wing mesh can deflect with flaps; the coefficient lives on `Spec.flap_cl`.

## Quality checklist
- [ ] Spec comment stays "game-design data".
- [ ] Cold-start test passes.
- [ ] Stall warns without instantly deleting the aircraft.
- [ ] No copied polar or airfoil file from a commercial sim.
