---
name: game-audio-engineering
description: >
  Procedural Web Audio for AIR DOMINION. Unlock on the launch gesture.
  Start an oscillator before you stop it.
---

# Game audio engineering

## Skill name
game-audio-engineering

## Description
`src/game/audio.ts` is an `AudioBus` driven by simulation state: N1, speed, afterburner, and a warning flag. There are no licensed engine samples. Guns, missiles, and warnings are short synthesized blips. This is not a full FMOD-style mixer, and the docs must not claim 3D HRTF beds we did not build.

## Scope
Unlock, master volume, engine layers, one-shot blips, and the rule that audio never feeds back into the sim.

## Required technical knowledge
- Browsers block `AudioContext` until a user gesture. `unlock()` runs inside the Start / Cold start / Air start click, synchronously, before the first `await` that would lose the gesture.
- An `OscillatorNode` throws `InvalidStateError` if `stop()` is called before `start()`. That exception used to kill the whole frame loop on the first gun blip. Always `start(t)` then `stop(t + duration)`.
- Do not treat the initial ammo value as a falling edge. The host ignores the first ammo observation so spawning with 800 rounds is not a cannon burst.
- Volume is a gain node. The settings slider calls `setVolume`. It does not scale sim thrust.

## Workflow
1. Add a layer that reads existing buffer fields (rpm, ab, speed, warn).
2. Keep the graph small. A handful of oscillators, not a node per particle.
3. Mute cleanly when the context is suspended.
4. Listen on a real Start click. Autoplay from `mountGame` will stay silent and that is correct.

## Engineering standards
- No audio files ripped from other games.
- No per-frame `new AudioContext`.
- One-shots must be short and stolen (reuse or drop) so a dogfight cannot create thousands of nodes.
- Positional audio is not implemented. If you add a `PannerNode`, document the listener as the camera and test both chase and cockpit. Until then, do not claim it.

## Testing requirements
- Launch, move the throttle, and confirm the page does not set `window.__gameError`.
- A manual ear check: idle versus afterburner changes pitch or gain.
- Unit-testing Web Audio in Node is not required. Do not mock a passing test that never calls the bus.

## Common failure cases
- `stop` before `start`.
- Unlocking on `pointermove`, which is not a durable gesture in every browser.
- An exception in `blip` escaping the frame loop so the jet freezes at air-start speed.

## Integration rules
The sim does not import audio. The host watches edges (ammo drop, event id, warn bits) and calls the bus. If a sound is wrong, fix the edge detector or the bus, not the thrust table.

## Quality checklist
- [ ] Gesture unlock still happens inside the launch click.
- [ ] Oscillators start before they stop.
- [ ] A thrown blip cannot halt `requestAnimationFrame`.
- [ ] Copy does not claim a sample library or HRTF.
