---
name: combat-gameplay-engineering
description: >
  Guns, missiles, hit tests, damage, scoring, and the three missions.
  Data stays in the sim. The host only fires edges and draws impacts.
---

# Combat gameplay engineering

## Skill name
combat-gameplay-engineering

## Description
Weapons are a fixed projectile table and a small missile model aimed at a locked target. This is a gameplay seeker, not a classified guidance law. Hits reduce hit points by `gun_damage` or `missile_damage` on the attacker's spec.

## Scope
Fire control, projectile motion, proximity or ray hits, explosions as events, countermeasures, mission score, win and fail. Missions: 0 Ferry Check (waypoints then land), 1 Coastal Intercept (three bandits, air start), 2 Airfield Defense (four enemies, base hit points).

## Required technical knowledge
- Player ammo and missile counts are buffer fields. The host must not decrement them locally. The first frame used to treat a full magazine as a shot because it compared against a sentinel; ammo edges start from "unknown" so launch does not play a gunshot.
- Missile command is an edge (`R` or the Fox button). Holding the button must not launch the whole rack in one tick unless the spec says ripple and a test covers it.
- Lock lives in `H.lock` and `PF.lock_t` / `PF.lock_d`. Warn bit 32 is lock, bit 2 is an inbound missile warning.
- Events occupy `EVT0` stride 8. The renderer reads them for one-shot flashes. It does not spawn gameplay entities the sim does not know about.
- Scoring and kills are header fields. The debrief reads them when status becomes win or fail.

## Workflow
1. Describe the shot in data (speed, damage, life).
2. Step it inside `tick`.
3. Apply damage in the crate. Credit the kill once.
4. Emit an event id the host already understands, or add one id to both sides.
5. Add a test that a gun can hurt a bandit (`gun_can_damage_enemy`).

## Engineering standards
- Fixed tables: 40 projectiles, 4 enemies. No `Vec::push` per tracer.
- Friendly fire and base damage go through the same hit function.
- Countermeasures (`C`) are a chance or break against the seeker as implemented. Document the real behavior, not a marketing name.

## Testing requirements
- `gun_can_damage_enemy`
- A mission test if you change win conditions. Ferry must not complete at takeoff. Intercept must not complete at zero kills.
- Browser: Space fires, R launches, the debrief shows when status flips.

## Common failure cases
- Hit tests in three.js that disagree with the sim, so the HUD kill count never moves.
- Double credit when both the projectile and a distance check score the same kill.
- Mission 1 started on the runway because `air_start` was ignored.

## Integration rules
VFX intensity may scale with the event. Kill credit may not. The radar blips read enemy alive flags and positions; they are not a second tracker.

## Quality checklist
- [ ] Damage changes a buffer field a test reads.
- [ ] Ammo and missiles cannot go negative.
- [ ] Win and fail both reach the results screen and can return to the hangar.
- [ ] No trademarked missile name.
