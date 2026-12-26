import * as THREE from "three";

export type JetDef = {
  id: number;
  name: string;
  role: string;
  blurb: string;
  length: number;
  span: number;
  sweep: number;
  twin: boolean;
  engines: 1 | 2;
  canards: boolean;
  primary: string;
  accent: string;
  tail: string;
  empty: string;
  thrust: string;
  stores: string;
};

export const JETS: JetDef[] = [
  {
    id: 0,
    name: "AD-29 Vanguard",
    role: "Air superiority",
    blurb: "Light fly-by-wire fighter. High roll rate, twin tails, afterburning turbofans.",
    length: 19.2,
    span: 13.2,
    sweep: 6.2,
    twin: true,
    engines: 2,
    canards: false,
    primary: "#9aa3ad",
    accent: "#e3a008",
    tail: "29",
    empty: "9.2 t",
    thrust: "128 kN class",
    stores: "Gun · 6 missiles",
  },
  {
    id: 1,
    name: "AD-16 Lance",
    role: "Multirole",
    blurb: "Canard delta. Balanced energy fighter with a larger internal fuel fraction.",
    length: 16.8,
    span: 11.4,
    sweep: 4.4,
    twin: false,
    engines: 1,
    canards: true,
    primary: "#6e7c86",
    accent: "#d7d2c4",
    tail: "16",
    empty: "11.4 t",
    thrust: "118 kN class",
    stores: "Gun · 6 missiles",
  },
  {
    id: 2,
    name: "AD-44 Hammer",
    role: "Strike",
    blurb: "Heavy attacker. More inertia, more fuel, a harder punch, slower to the merge.",
    length: 21.4,
    span: 16.6,
    sweep: 5.1,
    twin: true,
    engines: 2,
    canards: false,
    primary: "#5c6660",
    accent: "#d4523e",
    tail: "44",
    empty: "15.5 t",
    thrust: "156 kN class",
    stores: "Gun · 8 missiles",
  },
];

export type JetVisual = {
  root: THREE.Group;
  aileronL: THREE.Object3D;
  aileronR: THREE.Object3D;
  elevatorL: THREE.Object3D;
  elevatorR: THREE.Object3D;
  rudderL: THREE.Object3D;
  rudderR: THREE.Object3D;
  gear: THREE.Group;
  glows: THREE.Mesh[];
};

function paint(primary: string, accent: string, tail: string, hostile: boolean) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d");
  if (!g) return null;
  g.fillStyle = hostile ? "#4a403c" : primary;
  g.fillRect(0, 0, 512, 512);
  g.strokeStyle = "rgba(12,18,16,0.45)";
  g.lineWidth = 2;
  for (let y = 16; y < 512; y += 28) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(512, y);
    g.stroke();
  }
  g.fillStyle = hostile ? "#d4523e" : accent;
  g.beginPath();
  g.moveTo(256, 70);
  g.lineTo(360, 210);
  g.lineTo(256, 168);
  g.lineTo(152, 210);
  g.closePath();
  g.fill();
  g.fillStyle = "#e7f0e6";
  g.font = "700 72px sans-serif";
  g.textAlign = "center";
  g.fillText(tail, 256, 430);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function wingGeom(span: number, root: number, tip: number, thick: number, sweep: number) {
  const g = new THREE.BoxGeometry(span, thick, root, 10, 1, 3);
  const p = g.attributes.position;
  if (!p) return g;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const ax = Math.abs(x) / (span / 2);
    const chord = root + (tip - root) * ax;
    p.setZ(i, (p.getZ(i) / root) * chord + ax * sweep);
    p.setY(i, p.getY(i) * (1 - ax * 0.62));
  }
  g.computeVertexNormals();
  return g;
}

export function buildJet(def: JetDef, hostile = false): JetVisual {
  const root = new THREE.Group();
  root.name = def.name;
  const tex = paint(def.primary, def.accent, def.tail, hostile);
  const metal = new THREE.MeshStandardMaterial({
    map: tex ?? undefined,
    color: tex ? "#ffffff" : def.primary,
    metalness: 0.72,
    roughness: 0.38,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: hostile ? "#2a2422" : "#1b2420",
    metalness: 0.5,
    roughness: 0.55,
  });
  const glass = new THREE.MeshStandardMaterial({
    color: "#9fd6d2",
    metalness: 0.1,
    roughness: 0.05,
    transparent: true,
    opacity: 0.45,
  });
  const hot = new THREE.MeshBasicMaterial({
    color: "#ffb15a",
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const L = def.length;
  const pts: THREE.Vector2[] = [];
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    let r = 1;
    if (t < 0.16) r = 0.25 + (t / 0.16) * 0.7;
    else if (t < 0.62) r = 0.95 - Math.pow((t - 0.34) / 0.5, 2) * 0.08;
    else r = Math.cos(((t - 0.62) / 0.38) * (Math.PI / 2)) * 0.92;
    pts.push(new THREE.Vector2(Math.max(0.08, r * (0.72 + def.engines * 0.08)), (t - 0.5) * L));
  }
  const fuse = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), metal);
  fuse.geometry.rotateX(-Math.PI / 2);
  fuse.castShadow = true;
  fuse.receiveShadow = true;
  root.add(fuse);

  const wing = new THREE.Mesh(wingGeom(def.span, 3.4, 1.15, 0.18, def.sweep), metal);
  wing.position.set(0, -0.05, L * 0.04);
  wing.castShadow = true;
  root.add(wing);

  const aileronL = new THREE.Mesh(new THREE.BoxGeometry(def.span * 0.22, 0.06, 0.7), dark);
  aileronL.position.set(-def.span * 0.32, -0.02, L * 0.04 + 1.5 + def.sweep * 0.55);
  const aileronR = aileronL.clone();
  aileronR.position.x *= -1;
  root.add(aileronL, aileronR);

  const flapL = new THREE.Mesh(new THREE.BoxGeometry(def.span * 0.18, 0.05, 0.72), dark);
  flapL.position.set(-def.span * 0.16, -0.08, L * 0.04 + 1.35);
  const flapR = flapL.clone();
  flapR.position.x *= -1;
  root.add(flapL, flapR);

  if (def.canards) {
    const canard = new THREE.Mesh(wingGeom(4.2, 1.1, 0.4, 0.08, 1.2), metal);
    canard.position.set(0, 0.15, -L * 0.28);
    root.add(canard);
  }

  const tailZ = L * 0.36;
  const elevatorL = new THREE.Mesh(wingGeom(def.span * 0.42, 1.6, 0.55, 0.08, 1.8), metal);
  elevatorL.position.set(0, 0.15, tailZ);
  const elevatorR = elevatorL;
  root.add(elevatorL);

  const rudderL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.3, 1.5), metal);
  rudderL.position.set(def.twin ? -1.15 : 0, 1.35, tailZ);
  rudderL.rotation.z = def.twin ? 0.22 : 0;
  const rudderR = rudderL.clone();
  rudderR.position.x *= -1;
  rudderR.rotation.z *= -1;
  root.add(rudderL);
  if (def.twin) root.add(rudderR);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.72, 16, 12), glass);
  canopy.scale.set(0.85, 0.7, 1.5);
  canopy.position.set(0, 0.72, -L * 0.12);
  root.add(canopy);

  const glows: THREE.Mesh[] = [];
  const engCount = def.engines;
  for (let i = 0; i < engCount; i++) {
    const side = engCount === 1 ? 0 : i === 0 ? -0.7 : 0.7;
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 3.2, 12), dark);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(side, -0.05, tailZ - 0.2);
    root.add(nacelle);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.36, 16), hot.clone());
    glow.position.set(side, -0.05, tailZ + 1.45);
    root.add(glow);
    glows.push(glow);
  }

  const gear = new THREE.Group();
  const strut = new THREE.MeshStandardMaterial({ color: "#2c3532", metalness: 0.4, roughness: 0.6 });
  const wheel = new THREE.MeshStandardMaterial({ color: "#141816", roughness: 0.9 });
  const makeGear = (x: number, z: number, h: number) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, h, 6), strut);
    s.position.set(x, -h * 0.45, z);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 10), wheel);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, -h, z);
    gear.add(s, w);
  };
  makeGear(0, -L * 0.22, 1.5);
  makeGear(-1.3, L * 0.12, 1.35);
  makeGear(1.3, L * 0.12, 1.35);
  root.add(gear);

  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  glows.forEach((g) => {
    g.castShadow = false;
    g.receiveShadow = false;
  });

  return { root, aileronL, aileronR, elevatorL, elevatorR: elevatorL, rudderL, rudderR, gear, glows };
}

export function poseJet(v: JetVisual, roll: number, pitch: number, yaw: number, flaps: number, gear: number, ab: number) {
  v.aileronL.rotation.x = -roll * 0.5;
  v.aileronR.rotation.x = roll * 0.5;
  v.elevatorL.rotation.x = pitch * 0.35;
  v.rudderL.rotation.y = -yaw * 0.35;
  v.rudderR.rotation.y = -yaw * 0.35;
  v.gear.position.y = (1 - gear) * 1.15;
  v.gear.visible = gear > 0.05;
  for (const g of v.glows) {
    const mat = g.material as THREE.MeshBasicMaterial;
    mat.opacity = 0.15 + ab * 0.85;
    g.scale.setScalar(0.7 + ab * 1.1);
  }
  void flaps;
}
