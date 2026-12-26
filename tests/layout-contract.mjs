import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("Rust and TypeScript state layouts stay aligned", async () => {
  const rs = await readFile(new URL("../crates/sim/src/layout.rs", import.meta.url), "utf8");
  const ts = await readFile(new URL("../src/game/layout.ts", import.meta.url), "utf8");
  const rsLen = Number(rs.match(/STATE_LEN:\s*usize\s*=\s*(\d+)/)?.[1]);
  const tsLen = Number(ts.match(/STATE_LEN\s*=\s*(\d+)/)?.[1]);
  assert.equal(rsLen, 768);
  assert.equal(tsLen, rsLen);
  for (const name of ["PLAYER", "ENEMY0", "PROJ0", "EVT0"]) {
    const rust = Number(rs.match(new RegExp(`pub const ${name}: usize = (\\d+)`))?.[1]);
    const web = Number(ts.match(new RegExp(`export const ${name} = (\\d+)`))?.[1]);
    assert.equal(web, rust, name);
  }
  assert.match(rs, /pub const YAW: usize = 50/);
  assert.match(ts, /yaw: 50/);
  assert.match(rs, /pub const ROLL: usize = 34/);
  assert.match(ts, /roll: 34/);
});
