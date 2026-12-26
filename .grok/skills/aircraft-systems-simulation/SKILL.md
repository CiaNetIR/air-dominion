---
name: aircraft-systems-simulation
description: >
  Cold start, engine spool, fuel, gear, flaps, airbrake, and damage
  flags for the three AIR DOMINION jets.
---

# Aircraft systems simulation

## Skill name
aircraft-systems-simulation

## Description
Systems are stateful bits on the player body, written into the player slice at base 64. The cold-start checklist is interactive: battery (1), ignite (2), then throttle. Air start skips the checklist and begins in flight with the engine running.

## Scope
`Spec` plus the startup, engine, fuel, gear, flaps, brake, airbrake, afterburner, and damage fields. Original airframes only: AD-29 Vanguard, AD-16 Lance, AD-44 Hammer (`JETS` in `aircraftMesh.ts` must match the crate order 0, 1, 2).

## Required technical knowledge
- `spool` is a time constant, not a boolean. N1 lags the throttle command. Afterburner, if `has_ab`, adds `ab_boost` only at high throttle.
- `fuel_burn` scales with thrust. Empty fuel kills thrust. Warn bit 4 is BINGO.
- Gear is a 0..1 actuator. On the ground it wants to be down. Raising it in flight clears the drag associated with the spec. Warn bit 128 is the gear warning the core chooses (typically low and fast with gear still down, or the inverse as implemented). Do not invent a second warning in React.
- Flaps add `flap_cl` and drag. They are not a camera effect.
- Damage channels: engine, left wing, right wing, fuselage. They scale thrust or lift. They are not a texture-only scratch.
- Control inputs are edge-toggled for gear, flaps, battery, ignite, countermeasures, and missile where the host says so. The sim stores the latched state.

## Workflow
1. Add the state on the body.
2. Publish it at a free `pf` index. Update both layouts.
3. Map a key in `runtime.ts` and a HUD `data-k` if the pilot must see it.
4. Test a cold start and an air start. Air start must not require the checklist.

## Engineering standards
- Per-aircraft data stays in `Spec`. Do not branch on the string "Vanguard" inside the integrator; branch on the spec fields.
- Fuel cannot go negative. Ammo cannot go negative.
- A destroyed engine smokes or flames because `smoke` / `fire` fields rise, and the renderer reads them.

## Testing requirements
- `fuel_burns_in_flight`
- `cold_start_rolls_and_rotates` (battery, ignite, throttle, then pull)
- WASM smoke uses air start and must still be flying immediately.

## Common failure cases
- Air start left on the ground because `begin` forgot to set `engine` and `startup`.
- Gear toggle implemented on both keydown and the sim, so one press flips twice.
- HUD checklist text that names keys the runtime does not bind.

## Integration rules
Audio pitch follows N1. It does not own spool. The hangar inspect card reads `JETS[id]` copy, which must stay consistent with mass, thrust, span, and stores.

## Quality checklist
- [ ] Cold start and air start both reach flight.
- [ ] Fuel, gear, flaps, and N1 appear on the HUD from the buffer.
- [ ] Three jets remain index-aligned between Rust and `JETS`.
