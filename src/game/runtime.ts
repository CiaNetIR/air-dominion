import * as THREE from "three";
import { AudioBus } from "./audio";
import { JETS, buildJet, poseJet, type JetVisual } from "./aircraftMesh";
import { buildWorld } from "./environment";
import {
  ENEMY0,
  ENEMY_N,
  ENEMY_STRIDE,
  EVT0,
  EVT_STRIDE,
  H,
  MESSAGES,
  PF,
  PLAYER,
  PROJ0,
  PROJ_N,
  PROJ_STRIDE,
  STATUS,
} from "./layout";
import { loadSim } from "./wasm";

export type Screen = "menu" | "hangar" | "brief" | "flight" | "pause" | "results" | "settings";
export type Quality = "low" | "medium" | "high" | "ultra";

export const pilotTouch = {
  active: false,
  roll: 0,
  pitch: 0,
  throttleRate: 0,
  fire: false,
  missile: 0,
  gear: 0,
  flaps: 0,
  brake: false,
};

type Hooks = {
  canvas: HTMLCanvasElement;
  hud: HTMLElement;
  onScreen: (screen: Screen) => void;
  onReady: (info: { webgpu: boolean }) => void;
  onError: (message: string) => void;
  onResult: (status: "win" | "fail", score: number, kills: number, time: number) => void;
  cancelled?: () => boolean;
};

export type GameApi = {
  launch: (kind: number, mission: number, air: boolean) => void;
  select: (kind: number) => void;
  setScreen: (screen: Screen) => void;
  setQuality: (q: Quality) => void;
  setVolume: (v: number) => void;
  setUnits: (metric: boolean) => void;
  unlock: () => void;
  destroy: () => void;
};

declare global {
  interface Window {
    __controlsTest?: {
      getYaw: () => number;
      getSpeed: () => number;
      getRoll: () => number;
      setKeys: (codes: string[]) => void;
      setSteer: (v: number) => void;
    };
    __gameError?: string;
    __flying?: boolean;
  }
}

const STEP = 1 / 120;

export async function mountGame(hooks: Hooks): Promise<GameApi> {
  const audio = new AudioBus();
  const sim = await loadSim();
  if (hooks.cancelled?.()) {
    return {
      launch() {},
      select() {},
      setScreen() {},
      setQuality() {},
      setVolume() {},
      setUnits() {},
      unlock() {},
      destroy() {},
    };
  }
  const webgpu = typeof navigator !== "undefined" && "gpu" in navigator;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: hooks.canvas,
      antialias: true,
      powerPreference: "high-performance",
      alpha: false,
    });
  } catch (err) {
    hooks.onError(err instanceof Error ? err.message : "WebGL2 could not start");
    throw err;
  }
  if (!renderer.getContext()) {
    hooks.onError("This browser has no WebGL2 context. Air Dominion needs a desktop GPU browser.");
    throw new Error("no webgl");
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 1, 0.2, 20000);
  const world = buildWorld(scene, (x, z) => sim.height(x, z));

  let kind = 0;
  let player = spawnPlayer(kind);
  const enemies: JetVisual[] = JETS.slice(0, 4).map((_, i) => {
    const v = buildJet(JETS[i % 3] ?? JETS[0], true);
    v.root.visible = false;
    scene.add(v.root);
    return v;
  });

  const shellGeo = new THREE.SphereGeometry(0.35, 6, 6);
  const shellMat = new THREE.MeshBasicMaterial({ color: "#ffe08a" });
  const missileGeo = new THREE.ConeGeometry(0.18, 2.2, 6);
  missileGeo.rotateX(Math.PI / 2);
  const missileMat = new THREE.MeshStandardMaterial({ color: "#d7d2c4", metalness: 0.4, roughness: 0.4 });
  const shots: THREE.Object3D[] = [];
  for (let i = 0; i < PROJ_N; i++) {
    const mesh = new THREE.Mesh(shellGeo, shellMat);
    mesh.visible = false;
    scene.add(mesh);
    shots.push(mesh);
  }
  const missilePool: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const mesh = new THREE.Mesh(missileGeo, missileMat);
    mesh.visible = false;
    scene.add(mesh);
    missilePool.push(mesh);
  }

  const puffCount = 180;
  const puffPos = new Float32Array(puffCount * 3);
  const puffGeo = new THREE.BufferGeometry();
  puffGeo.setAttribute("position", new THREE.BufferAttribute(puffPos, 3));
  const puffs = new THREE.Points(
    puffGeo,
    new THREE.PointsMaterial({ color: "#ffb15a", size: 6, transparent: true, opacity: 0.85, depthWrite: false }),
  );
  scene.add(puffs);
  const puff = Array.from({ length: puffCount }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }));

  function burst(x: number, y: number, z: number, n: number, speed: number) {
    let left = n;
    for (const p of puff) {
      if (left <= 0) break;
      if (p.life > 0) continue;
      p.life = 0.8 + Math.random() * 0.6;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = (Math.random() - 0.5) * speed;
      p.vy = Math.random() * speed;
      p.vz = (Math.random() - 0.5) * speed;
      left--;
    }
  }

  const keys = new Set<string>();
  let injected: Set<string> | null = null;
  let qaSteer: number | null = null;
  let throttle = 0;
  let screen: Screen = "menu";
  let metric = false;
  let paused = false;
  let camMode = 0;
  let orbit = 0.4;
  let dragging = false;
  let lastX = 0;
  let lastYaw = 0;
  let lastSpeed = 0;
  let lastRoll = 0;
  let reported = false;
  let acc = 0;
  let simMs = 0;
  let fps = 0;
  let frames = 0;
  let fpsT = 0;
  let seenMsg = 0;
  let ammoPrev = 800;
  const prev = new Set<string>();
  const camPos = new THREE.Vector3(120, 40, 1100);
  const look = new THREE.Vector3(20, 22, 900);
  const desired = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const up = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  const held = (code: string) => (injected ? injected.has(code) : keys.has(code));
  const edge = (code: string) => held(code) && !prev.has(code);

  const probe = {
    getYaw: () => lastYaw,
    getSpeed: () => lastSpeed,
    getRoll: () => lastRoll,
    setKeys: (codes: string[]) => {
      injected = new Set(codes);
    },
    setSteer: (v: number) => {
      qaSteer = v;
    },
  };
  window.__controlsTest = probe;

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    keys.add(e.code);
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
    if (e.code === "Escape" || e.code === "KeyP") {
      if (screen === "flight") setScreen("pause");
      else if (screen === "pause") setScreen("flight");
    }
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
  const clearKeys = () => keys.clear();
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", clearKeys);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && audio.ctx?.state === "suspended") void audio.ctx.resume();
  });

  const onPointerDown = (e: PointerEvent) => {
    if (screen === "hangar" || screen === "menu") {
      dragging = true;
      lastX = e.clientX;
    }
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!dragging) return;
    orbit += (e.clientX - lastX) * 0.005;
    lastX = e.clientX;
  };
  const onPointerUp = () => {
    dragging = false;
  };
  hooks.canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);

  const parent = hooks.canvas.parentElement ?? document.body;
  const resize = () => {
    const w = parent.clientWidth || window.innerWidth;
    const h = parent.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(parent);
  resize();

  renderer.domElement.addEventListener("webglcontextlost", (ev) => {
    ev.preventDefault();
    hooks.onError("The GPU context was lost. Reload the page to restore the renderer.");
  });

  function spawnPlayer(id: number) {
    const v = buildJet(JETS[id] ?? JETS[0], false);
    scene.add(v.root);
    return v;
  }

  function setScreen(next: Screen) {
    screen = next;
    paused = next === "pause" || next === "results" || next === "settings";
    hooks.onScreen(next);
  }

  function readControls(dt: number) {
    let roll = (held("KeyA") || held("ArrowLeft") ? 1 : 0) - (held("KeyD") || held("ArrowRight") ? 1 : 0);
    let pitch = (held("KeyW") || held("ArrowUp") ? 1 : 0) - (held("KeyS") || held("ArrowDown") ? 1 : 0);
    let yaw = (held("KeyQ") ? 1 : 0) - (held("KeyE") ? 1 : 0);
    if (qaSteer !== null) roll = qaSteer;
    if (pilotTouch.active) {
      roll = THREE.MathUtils.clamp(roll + pilotTouch.roll, -1, 1);
      pitch = THREE.MathUtils.clamp(pitch + pilotTouch.pitch, -1, 1);
    }
    const pads = navigator.getGamepads?.() ?? [];
    const gp = pads[0];
    if (gp) {
      const ax = gp.axes[0] ?? 0;
      const ay = gp.axes[1] ?? 0;
      if (Math.abs(ax) > 0.12) roll = THREE.MathUtils.clamp(roll - ax, -1, 1);
      if (Math.abs(ay) > 0.12) pitch = THREE.MathUtils.clamp(pitch + ay, -1, 1);
      const rt = gp.buttons[7]?.value ?? 0;
      const lt = gp.buttons[6]?.value ?? 0;
      if (rt > 0.05) throttle = Math.min(1, throttle + rt * dt * 0.45);
      if (lt > 0.05) throttle = Math.max(0, throttle - lt * dt * 0.55);
      if (gp.buttons[0]?.pressed) pilotTouch.fire = true;
    }
    if (held("ShiftLeft") || held("ShiftRight") || pilotTouch.throttleRate > 0) {
      throttle = Math.min(1, throttle + dt * 0.4);
    }
    if (held("ControlLeft") || held("ControlRight") || pilotTouch.throttleRate < 0) {
      throttle = Math.max(0, throttle - dt * 0.5);
    }
    const fire = held("Space") || pilotTouch.fire ? 1 : 0;
    const missile = edge("KeyR") || pilotTouch.missile ? 1 : 0;
    const gear = edge("KeyG") || pilotTouch.gear ? 1 : 0;
    const flaps = edge("KeyF") || pilotTouch.flaps ? 1 : 0;
    const airbrake = edge("KeyB") ? 1 : 0;
    const battery = edge("Digit1") ? 1 : 0;
    const ignite = edge("Digit2") ? 1 : 0;
    const counter = edge("KeyC") ? 1 : 0;
    const brake = held("KeyX") || pilotTouch.brake ? 1 : 0;
    if (edge("KeyV") && screen === "flight") camMode = (camMode + 1) % 3;
    pilotTouch.missile = 0;
    pilotTouch.gear = 0;
    pilotTouch.flaps = 0;
    return { pitch, roll, yaw, throttle, fire, missile, gear, flaps, brake, airbrake, battery, ignite, counter };
  }

  function syncPrev() {
    prev.clear();
    const source = injected ?? keys;
    source.forEach((c) => prev.add(c));
  }

  function hudSet(key: string, value: string) {
    const el = hooks.hud.querySelector(`[data-k="${key}"]`);
    if (el && el.textContent !== value) el.textContent = value;
  }

  function fmtSpeed(ms: number) {
    return metric ? `${Math.round(ms)} m/s` : `${Math.round(ms * 1.94384)} kt`;
  }
  function fmtAlt(m: number) {
    return metric ? `${Math.round(m)} m` : `${Math.round(m * 3.28084)} ft`;
  }
  function fmtVs(ms: number) {
    return metric ? `${Math.round(ms)} m/s` : `${Math.round(ms * 196.85)} fpm`;
  }

  let missileCursor = 0;


  let raf = 0;
  let last = performance.now();
  let running = true;
  let latest = {
    pitch: 0, roll: 0, yaw: 0, throttle: 0, fire: 0, missile: 0, gear: 0, flaps: 0,
    brake: 0, airbrake: 0, battery: 0, ignite: 0, counter: 0,
  };
  const frame = (now: number) => {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const flying = screen === "flight" && !paused;
    window.__flying = flying;
    acc += dt;
    let steps = 0;
    const t0 = performance.now();
    while (acc >= STEP && steps < 5) {
      if (flying) {
        const ctl = readControls(STEP);
        latest = ctl;
        sim.exports.ad_set_controls(
          ctl.pitch, ctl.roll, ctl.yaw, ctl.throttle, ctl.fire, ctl.missile, ctl.gear, ctl.flaps,
          ctl.brake, ctl.airbrake, ctl.battery, ctl.ignite, ctl.counter, 0,
        );
        sim.exports.ad_tick(STEP);
        syncPrev();
      }
      acc -= STEP;
      steps++;
    }
    if (!flying) acc = 0;
    simMs = performance.now() - t0;
    try {
      present(dt, latest);
    } catch (err) {
      window.__gameError = err instanceof Error ? err.stack ?? err.message : String(err);
      running = false;
      return;
    }
    raf = requestAnimationFrame(frame);
  };

  function present(dt: number, ctl: typeof latest) {
    const s = sim.state();
    const flying = screen === "flight" && !paused;
    const px = s[PLAYER + PF.px] ?? 0;
    const py = s[PLAYER + PF.py] ?? 0;
    const pz = s[PLAYER + PF.pz] ?? 0;
    player.root.position.set(px, py, pz);
    player.root.quaternion.set(s[PLAYER + PF.qx] ?? 0, s[PLAYER + PF.qy] ?? 0, s[PLAYER + PF.qz] ?? 0, s[PLAYER + PF.qw] ?? 1);
    poseJet(player, ctl.roll, ctl.pitch, ctl.yaw, s[PLAYER + PF.flaps] ?? 0, s[PLAYER + PF.gear] ?? 1, s[PLAYER + PF.ab] ?? 0);
    player.root.visible = !(flying && camMode === 1);
    lastYaw = s[PLAYER + PF.yaw] ?? 0;
    lastSpeed = s[PLAYER + PF.speed] ?? 0;
    lastRoll = ((s[PLAYER + PF.roll] ?? 0) * Math.PI) / 180;
    forward.set(s[PLAYER + PF.fx] ?? 0, s[PLAYER + PF.fy] ?? 0, s[PLAYER + PF.fz] ?? -1);
    up.set(0, 1, 0).applyQuaternion(player.root.quaternion);

    for (let i = 0; i < ENEMY_N; i++) {
      const b = ENEMY0 + i * ENEMY_STRIDE;
      const vis = enemies[i];
      if (!vis) continue;
      const alive = (s[b + 11] ?? 0) > 0.5 && (s[b + 22] ?? 0) > 0.5;
      vis.root.visible = alive || ((s[b + 20] ?? 0) > 0.5 && (s[b + 22] ?? 0) > 0.5);
      if ((s[b + 22] ?? 0) < 0.5) {
        vis.root.visible = false;
        continue;
      }
      vis.root.position.set(s[b] ?? 0, s[b + 1] ?? 0, s[b + 2] ?? 0);
      vis.root.quaternion.set(s[b + 6] ?? 0, s[b + 7] ?? 0, s[b + 8] ?? 0, s[b + 9] ?? 1);
    }

    missileCursor = 0;
    for (const m of missilePool) m.visible = false;
    for (let i = 0; i < PROJ_N; i++) {
      const b = PROJ0 + i * PROJ_STRIDE;
      const life = s[b + 7] ?? 0;
      const mesh = shots[i];
      if (!mesh) continue;
      if (life <= 0) {
        mesh.visible = false;
        continue;
      }
      const x = s[b] ?? 0;
      const y = s[b + 1] ?? 0;
      const z = s[b + 2] ?? 0;
      if ((s[b + 6] ?? 0) === 2) {
        mesh.visible = false;
        const m = missilePool[missileCursor++];
        if (m) {
          m.visible = true;
          m.position.set(x, y, z);
          m.lookAt(x + (s[b + 3] ?? 0), y + (s[b + 4] ?? 0), z + (s[b + 5] ?? 0));
        }
      } else {
        mesh.visible = true;
        mesh.position.set(x, y, z);
      }
    }

    const ev = Math.min(8, s[H.events] ?? 0);
    for (let i = 0; i < ev; i++) {
      const b = EVT0 + i * EVT_STRIDE;
      const typ = s[b] ?? 0;
      if (typ === 3) {
        burst(s[b + 1] ?? 0, s[b + 2] ?? 0, s[b + 3] ?? 0, 18, 30);
        audio.blip("explosion");
      } else if (typ === 4) burst(s[b + 1] ?? 0, s[b + 2] ?? 0, s[b + 3] ?? 0, 4, 10);
      else if (typ === 2) audio.blip("missile");
    }
    const ammo = s[PLAYER + PF.ammo] ?? 0;
    if (flying && ammoPrev >= 0 && ammo < ammoPrev - 0.5) audio.blip("gun");
    if (ammoPrev < 0 || ammo <= ammoPrev) ammoPrev = ammo;

    for (let i = 0; i < puff.length; i++) {
      const p = puff[i];
      if (!p || p.life <= 0) {
        puffPos[i * 3 + 1] = -9999;
        continue;
      }
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      puffPos[i * 3] = p.x;
      puffPos[i * 3 + 1] = p.y;
      puffPos[i * 3 + 2] = p.z;
    }
    (puffGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    const msg = s[H.msg] ?? 0;
    if (msg !== seenMsg) {
      seenMsg = msg;
      hudSet("msg", MESSAGES[msg] ?? "");
    }

    if (screen === "flight" || screen === "pause" || screen === "results") {
      const rollDeg = s[PLAYER + PF.roll] ?? 0;
      const pitchDeg = s[PLAYER + PF.pitch] ?? 0;
      const ladder = hooks.hud.querySelector('[data-k="ladder"]');
      if (ladder instanceof HTMLElement) {
        ladder.style.transform = `translate(-50%, -50%) rotate(${(-rollDeg).toFixed(2)}deg) translateY(${(pitchDeg * 3.1).toFixed(1)}px)`;
      }
      hudSet("ias", fmtSpeed(s[PLAYER + PF.ias] ?? 0));
      hudSet("alt", fmtAlt(s[PLAYER + PF.msl] ?? 0));
      hudSet("agl", fmtAlt(Math.max(0, s[PLAYER + PF.agl] ?? 0)));
      hudSet("vs", fmtVs(s[PLAYER + PF.vs] ?? 0));
      hudSet("hdg", `${Math.round(s[PLAYER + PF.hdg] ?? 0).toString().padStart(3, "0")}`);
      hudSet("mach", (s[PLAYER + PF.mach] ?? 0).toFixed(2));
      hudSet("g", `${(s[PLAYER + PF.g] ?? 1).toFixed(1)} G`);
      hudSet("aoa", `${Math.round(s[PLAYER + PF.alpha] ?? 0)}°`);
      hudSet("rpm", `${Math.round((s[PLAYER + PF.rpm] ?? 0) * 100)}%`);
      hudSet("fuel", `${Math.round((s[PLAYER + PF.fuel] ?? 0) * 100)}%`);
      hudSet("thr", `${Math.round((s[PLAYER + PF.throttle] ?? 0) * 100)}`);
      hudSet("ammo", `${Math.round(ammo)}`);
      hudSet("msl", `${Math.round(s[PLAYER + PF.missiles] ?? 0)}`);
      hudSet("cms", `${Math.round(s[PLAYER + PF.cms] ?? 0)}`);
      hudSet("gear", (s[PLAYER + PF.gear] ?? 0) > 0.55 ? "GEAR" : "UP");
      hudSet("flaps", (s[PLAYER + PF.flaps] ?? 0) > 0.2 ? "FLAPS" : "CLEAN");
      hudSet("ab", (s[PLAYER + PF.ab] ?? 0) > 0.5 ? "A/B" : "");
      const warn = s[H.warn] ?? 0;
      const bits: string[] = [];
      if (warn & 1) bits.push("STALL");
      if (warn & 2) bits.push("MISSILE");
      if (warn & 4) bits.push("BINGO");
      if (warn & 8) bits.push("OVERSPEED");
      if (warn & 16) bits.push("PULL UP");
      if (warn & 64) bits.push("ENGINE");
      if (warn & 128) bits.push("GEAR");
      hudSet("warn", bits.join("  "));
      const mission = s[H.mission] ?? 0;
      hudSet(
        "obj",
        mission === 0
          ? `Ferry   waypoint ${Math.min(3, (s[H.wpi] ?? 0) + 1)} / 3`
          : mission === 1
            ? `Intercept   ${Math.round(s[H.kills] ?? 0)} / 3 bandits`
            : `Defense   bandits ${Math.round(s[H.enemies] ?? 0)}   base ${Math.round(s[H.base] ?? 0)}`,
      );
      const startup = s[PLAYER + PF.startup] ?? 0;
      hudSet(
        "check",
        startup < 2
          ? "Cold start:  1 battery   2 ignite   Shift throttle   G gear   F flaps   X brakes"
          : "A bank left   D bank right   W pitch up   S pitch down   Q/E rudder   Space guns   R missile   C chaff   V view",
      );
      for (let i = 0; i < 4; i++) {
        const b = ENEMY0 + i * ENEMY_STRIDE;
        const blip = hooks.hud.querySelector(`[data-blip="${i}"]`);
        if (!(blip instanceof HTMLElement)) continue;
        const alive = (s[b + 11] ?? 0) > 0.5;
        blip.style.opacity = alive ? "1" : "0";
        if (!alive) continue;
        const dx = ((s[b] ?? 0) - px) / 90;
        const dz = ((s[b + 2] ?? 0) - pz) / 90;
        blip.style.transform = `translate(${(52 + THREE.MathUtils.clamp(dx, -48, 48)).toFixed(1)}px, ${(52 + THREE.MathUtils.clamp(dz, -48, 48)).toFixed(1)}px)`;
      }
      audio.update(s[PLAYER + PF.rpm] ?? 0, lastSpeed, s[PLAYER + PF.ab] ?? 0, (warn & 3) !== 0);
    }

    const status = s[H.status] ?? 0;
    if ((screen === "flight" || screen === "pause") && !reported && status !== STATUS.run && (s[H.time] ?? 0) > 1) {
      reported = true;
      hooks.onResult(status === STATUS.win ? "win" : "fail", s[H.score] ?? 0, s[H.kills] ?? 0, s[H.time] ?? 0);
    }

    if (screen === "flight" || screen === "pause" || screen === "results") {
      const dist = 18 + Math.min(16, lastSpeed * 0.025);
      if (camMode === 2) {
        desired.set(-90, 70, 280);
        look.set(px, py + 2, pz);
      } else if (camMode === 1) {
        desired.copy(player.root.position).addScaledVector(forward, 5.5).addScaledVector(up, 0.85);
        look.copy(desired).addScaledVector(forward, 30);
      } else {
        desired.copy(player.root.position).addScaledVector(forward, -dist).addScaledVector(up, 4.4);
        look.copy(player.root.position).addScaledVector(forward, 14).addScaledVector(up, 1);
      }
    } else {
      orbit += dt * (dragging ? 0 : 0.12);
      const radius = screen === "hangar" ? 24 : 78;
      desired.set(px + Math.sin(orbit) * radius, py + (screen === "hangar" ? 7 : 18), pz + Math.cos(orbit) * radius);
      look.set(px, py + 1.5, pz);
    }
    camPos.lerp(desired, 1 - Math.exp(-3.5 * dt));
    const floorY = sim.height(camPos.x, camPos.z) + 2.2;
    if (camPos.y < floorY) camPos.y = floorY;
    camera.position.copy(camPos);
    camera.lookAt(look);
    world.update(performance.now() / 1000, camera.position);
    renderer.render(scene, camera);
    frames++;
    fpsT += dt;
    if (fpsT >= 0.45) {
      fps = frames / fpsT;
      frames = 0;
      fpsT = 0;
      const info = renderer.info.render;
      hudSet(
        "fps",
        `${Math.round(fps)} fps · ${simMs.toFixed(2)} ms sim · ${info.calls} draws · ${(info.triangles / 1000).toFixed(0)}k tri · WebGL2`,
      );
    }
  }

  // Drop the unused first loop to satisfy the typechecker — frame() is the real clock.
  raf = requestAnimationFrame(frame);
  hooks.onReady({ webgpu });

  const api: GameApi = {
    unlock: () => audio.unlock(),
    launch(nextKind, mission, air) {
      audio.unlock();
      kind = nextKind;
      scene.remove(player.root);
      player = spawnPlayer(kind);
      throttle = air ? 0.75 : 0;
      camMode = air ? 0 : 0;
      reported = false;
      ammoPrev = -1;
      sim.exports.ad_begin(kind, mission, air ? 1 : 0);
      if (!air) {
        sim.exports.ad_set_controls(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
      setScreen("flight");
    },
    select(next) {
      kind = next;
      sim.exports.ad_select(next);
      scene.remove(player.root);
      player = spawnPlayer(kind);
    },
    setScreen,
    setQuality(q) {
      const dpr = q === "low" ? 0.7 : q === "medium" ? 1 : q === "high" ? 1.25 : 1.6;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dpr));
      const shadow = q === "low" ? 0 : q === "medium" ? 1024 : q === "high" ? 2048 : 4096;
      renderer.shadowMap.enabled = shadow > 0;
      world.sun.castShadow = shadow > 0;
      if (shadow > 0) {
        world.sun.shadow.mapSize.set(shadow, shadow);
        world.sun.shadow.map = null;
      }
      world.clouds.visible = q !== "low";
      resize();
    },
    setVolume: (v) => audio.setVolume(v),
    setUnits: (m) => {
      metric = m;
    },
    destroy() {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearKeys);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      if (window.__controlsTest === probe) delete window.__controlsTest;
      renderer.dispose();
    },
  };
  return api;
}

