import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const PLAYER = 64;
const YAW = 50;
const ROLL_DEG = 34;
const SPEED = 51;

test("air-start aileron banks left and yaws left", async () => {
  const bytes = await readFile(new URL("../public/sim/air_dominion_sim.wasm", import.meta.url));
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const exp = instance.exports;
  assert.equal(exp.ad_version(), 1);
  exp.ad_boot();
  exp.ad_begin(0, 1, 1);
  const view = () => new Float32Array(exp.memory.buffer, exp.ad_state_ptr(), exp.ad_state_len());
  const yaw0 = view()[PLAYER + YAW];
  const speed0 = view()[PLAYER + SPEED];
  assert.ok(speed0 > 100, `air start should already be flying, speed ${speed0}`);
  for (let i = 0; i < 80; i += 1) {
    exp.ad_set_controls(0, 1, 0, 0.75, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0);
    exp.ad_tick(1 / 120);
  }
  const state = view();
  const dyaw = state[PLAYER + YAW] - yaw0;
  assert.ok(dyaw > 0.05, `A must yaw left (positive), got ${dyaw}`);
  assert.ok(state[PLAYER + ROLL_DEG] > 8, `A must bank left (positive roll deg), got ${state[PLAYER + ROLL_DEG]}`);
  assert.equal(exp.ad_terrain_height(20, 0), 18);
});
