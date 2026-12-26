---
name: game-ai-engineering
description: >
  Bandit flight and attack logic inside the sim. Four slots, no behavior
  tree asset, deterministic given the same inputs.
---

# Game AI engineering

## Skill name
game-ai-engineering

## Description
Enemy aircraft are bodies in slots `ENEMY0 + i * 40`. They fly with a reduced version of the same forces where practical, plus a steering policy: intercept, guns, or run on the field depending on the mission. They are not scripted splines.

## Scope
Target selection, steering, throttle, when they shoot, when they die, and how the defense mission spends base hit points. Not the player's FCS.

## Required technical knowledge
- Alive flag is `ef::ALIVE`. A dead slot stays in the table with alive 0 so the renderer can hide the mesh without shifting indices.
- Heading and speed are published for the radar. The policy must not teleport.
- AI guns use the same projectile table as the player, with an owner id so credit cannot score the player a self-kill.
- The coast mission expects three bandits. Defense expects pressure on `H.base`. If base reaches 0 the mission fails even if the player is healthy.

## Workflow
1. Reproduce the mission in a unit test with a fixed seed or the existing deterministic terrain. There is no network clock.
2. Change one behavior (lead pursuit, abort range, shot cadence).
3. Assert a state change: closure, a shot spawned, or base damage. Do not assert "looks aggressive."
4. Cap the work per bandit. Four aircraft, not forty.

## Engineering standards
- No per-tick heap allocation.
- Difficulty is data (reaction delay, aim error), not a second code path that forgets collisions.
- Bandits respect the ground. A policy that flies through the mountain is a bug.

## Testing requirements
- Existing combat test still passes.
- If you add a policy, add a test that a bandit with zero hit points is not alive and does not fire.
- Play Coastal Intercept once in the browser before calling the fight done.

## Common failure cases
- AI integrated with kinematic yaw that ignores the body, then the mesh quaternion and the trail disagree.
- All bandits picking slot 0 and stacking.
- Defense mission ending in a win when the base is already dead.

## Integration rules
The renderer may lead a missile trail. It does not choose the AI target. Target index is `H.lock` for the player and an internal field for each bandit.

## Quality checklist
- [ ] Dead bandits stop shooting.
- [ ] Slot indices are stable.
- [ ] Mission fail and win still match the briefing text.
