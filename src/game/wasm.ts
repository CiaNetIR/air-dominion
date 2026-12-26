import { STATE_LEN } from "./layout";

export type SimExports = {
  memory: WebAssembly.Memory;
  ad_boot: () => void;
  ad_select: (kind: number) => void;
  ad_begin: (kind: number, mission: number, airStart: number) => void;
  ad_set_controls: (
    pitch: number,
    roll: number,
    yaw: number,
    throttle: number,
    fire: number,
    missile: number,
    gear: number,
    flaps: number,
    brake: number,
    airbrake: number,
    battery: number,
    ignite: number,
    counter: number,
    weapon: number,
  ) => void;
  ad_tick: (dt: number) => void;
  ad_state_ptr: () => number;
  ad_state_len: () => number;
  ad_terrain_height: (x: number, z: number) => number;
  ad_version: () => number;
};

export class SimHost {
  exports: SimExports;
  private buffer: ArrayBuffer | null = null;
  private view: Float32Array | null = null;

  constructor(exports: SimExports) {
    this.exports = exports;
    exports.ad_boot();
  }

  state(): Float32Array {
    const memory = this.exports.memory;
    if (this.buffer !== memory.buffer || !this.view) {
      this.buffer = memory.buffer;
      const ptr = this.exports.ad_state_ptr();
      this.view = new Float32Array(memory.buffer, ptr, STATE_LEN);
    }
    return this.view;
  }

  height(x: number, z: number): number {
    return this.exports.ad_terrain_height(x, z);
  }
}

export async function loadSim(): Promise<SimHost> {
  const url = `${import.meta.env.BASE_URL}sim/air_dominion_sim.wasm`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Flight core failed to load (${res.status})`);
  }
  const wasm = await WebAssembly.instantiate(await res.arrayBuffer(), {});
  const exports = wasm.instance.exports as SimExports;
  if (!exports.memory || typeof exports.ad_tick !== "function") {
    throw new Error("Flight core is missing its memory export");
  }
  if (exports.ad_version() !== 1) {
    throw new Error("Flight core version mismatch");
  }
  return new SimHost(exports);
}
