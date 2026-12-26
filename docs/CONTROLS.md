# Controls

Chase camera, nose pointing along local −Z. Positive yaw is nose left. Positive roll is left wing down.

| Input | Action |
| --- | --- |
| A / Left | Bank and turn left |
| D / Right | Bank and turn right |
| W / Up | Pitch up |
| S / Down | Pitch down |
| Q | Rudder left |
| E | Rudder right |
| Shift | Throttle up |
| Ctrl | Throttle down |
| Space | Guns |
| R | Missile (edge) |
| C | Countermeasures |
| G | Gear |
| F | Flaps |
| B | Airbrake |
| X | Wheel brakes |
| 1 | Battery |
| 2 | Ignite |
| V | Camera: chase, cockpit, tower |
| Esc / P | Pause |

Gamepad stick uses the same signs as A/D and W/S (left stick banks left). The on-screen stick matches that sign.

Cold start does not roll until the engine is lit and you add power. **W is not throttle.**

## Probe

The page installs `window.__controlsTest`:

- `getYaw()` radians
- `getRoll()` radians, left wing down positive
- `getSpeed()`
- `setKeys(codes)` replaces the held-key set until the next call
- `setSteer(v)` with the same sign as the stick

Menu **Start** air-starts Coastal Intercept so the probe already has speed. Holding `KeyA` must increase yaw and roll.
