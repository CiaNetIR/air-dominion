import * as THREE from "three";

const SUN = new THREE.Vector3(0.45, 0.28, -0.35).normalize();

export type World = {
  sun: THREE.DirectionalLight;
  sky: THREE.Mesh;
  water: THREE.Mesh;
  clouds: THREE.InstancedMesh;
  update: (time: number, cam: THREE.Vector3) => void;
};

function runwayTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 1024;
  const g = c.getContext("2d");
  if (!g) return null;
  g.fillStyle = "#2a2e2c";
  g.fillRect(0, 0, 256, 1024);
  g.strokeStyle = "#d7d2c4";
  g.lineWidth = 6;
  g.strokeRect(18, 8, 220, 1008);
  g.fillStyle = "#d7d2c4";
  for (let y = 40; y < 1000; y += 48) g.fillRect(118, y, 20, 24);
  g.font = "700 72px sans-serif";
  g.fillText("29", 78, 180);
  g.save();
  g.translate(128, 860);
  g.rotate(Math.PI);
  g.fillText("11", -40, 0);
  g.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function cloudTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  if (!g) return null;
  const grd = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,0.85)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildWorld(
  scene: THREE.Scene,
  heightAt: (x: number, z: number) => number,
): World {
  scene.background = new THREE.Color("#87a0b5");
  scene.fog = new THREE.FogExp2("#b7c3c0", 0.000085);

  const hemi = new THREE.HemisphereLight("#f0e2c8", "#1d332c", 0.55);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#ffe1b0", 2.4);
  sun.position.copy(SUN).multiplyScalar(800);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 1800;
  sun.shadow.camera.left = -350;
  sun.shadow.camera.right = 350;
  sun.shadow.camera.top = 350;
  sun.shadow.camera.bottom = -350;
  sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSun: { value: SUN.clone() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uSun;
      void main() {
        vec3 dir = normalize(vDir);
        float h = dir.y;
        vec3 zenith = vec3(0.07, 0.16, 0.32);
        vec3 mid = vec3(0.33, 0.48, 0.62);
        vec3 horizon = vec3(0.86, 0.62, 0.38);
        vec3 below = vec3(0.10, 0.12, 0.11);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.25, h));
        col = mix(col, zenith, smoothstep(0.15, 0.85, h));
        col = mix(below, col, smoothstep(-0.25, 0.02, h));
        float mu = max(dot(dir, normalize(uSun)), 0.0);
        col += vec3(1.0, 0.78, 0.45) * pow(mu, 280.0) * 1.6;
        col += vec3(1.0, 0.55, 0.25) * pow(mu, 8.0) * 0.35 * (1.0 - smoothstep(0.0, 0.5, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(14000, 32, 20), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  const segs = 160;
  const size = 16000;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  if (!pos) throw new Error("terrain");
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    if (h < 1.5) c.set("#1c3336");
    else if (h < 22) c.set("#6d7a55");
    else if (h < 40) c.set("#3f5a3a");
    else if (h < 220) c.set("#5d645c");
    else c.set("#d5ddd8");
    if (Math.abs(x - 20) < 180 && Math.abs(z) < 1400 && h < 22) c.set("#3a403c");
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.02 }),
  );
  terrain.receiveShadow = true;
  scene.add(terrain);

  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec3 vWorld;
      uniform float uTime;
      void main() {
        vec3 p = position;
        p.z += sin(position.x * 0.04 + uTime) * 0.35;
        vec4 w = modelMatrix * vec4(p, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: `
      varying vec3 vWorld;
      uniform float uTime;
      void main() {
        float rip = sin(vWorld.x * 0.05 + uTime) * sin(vWorld.z * 0.04 - uTime * 0.8);
        vec3 deep = vec3(0.03, 0.12, 0.16);
        vec3 glint = vec3(0.55, 0.62, 0.58);
        vec3 col = deep + glint * (0.08 + rip * 0.05);
        gl_FragColor = vec4(col, 0.88);
      }
    `,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(22000, 22000, 40, 40), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.4;
  scene.add(water);

  const asphalt = runwayTexture();
  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 2600),
    new THREE.MeshStandardMaterial({
      map: asphalt ?? undefined,
      color: asphalt ? "#ffffff" : "#2a2e2c",
      roughness: 0.86,
    }),
  );
  runway.geometry.rotateX(-Math.PI / 2);
  runway.position.set(20, 18.22, 0);
  runway.receiveShadow = true;
  scene.add(runway);

  const concrete = new THREE.MeshStandardMaterial({ color: "#8a867c", roughness: 0.8 });
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(220, 340), concrete);
  apron.geometry.rotateX(-Math.PI / 2);
  apron.position.set(150, 18.2, 860);
  apron.receiveShadow = true;
  scene.add(apron);

  const hangarMat = new THREE.MeshStandardMaterial({ color: "#4e5854", metalness: 0.35, roughness: 0.55 });
  const hangar = new THREE.Mesh(new THREE.BoxGeometry(70, 16, 46), hangarMat);
  hangar.position.set(180, 26, 980);
  hangar.castShadow = true;
  hangar.receiveShadow = true;
  scene.add(hangar);
  const door = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 10),
    new THREE.MeshStandardMaterial({ color: "#1a211e", roughness: 0.7 }),
  );
  door.position.set(180, 23, 956.8);
  scene.add(door);

  const towerMat = new THREE.MeshStandardMaterial({ color: "#d7d2c4", roughness: 0.6 });
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(6, 28, 6), towerMat);
  shaft.position.set(-70, 32, 400);
  shaft.castShadow = true;
  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(10, 4, 10),
    new THREE.MeshStandardMaterial({ color: "#9fd6d2", metalness: 0.2, roughness: 0.15, transparent: true, opacity: 0.75 }),
  );
  cab.position.set(-70, 48, 400);
  scene.add(shaft, cab);

  const trunkGeo = new THREE.CylinderGeometry(0.25, 0.4, 3.2, 5);
  const leafGeo = new THREE.ConeGeometry(1.8, 5.5, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: "#3a2a22", roughness: 1 });
  const leafMat = new THREE.MeshStandardMaterial({ color: "#2f4a34", roughness: 0.9 });
  const treesT = new THREE.InstancedMesh(trunkGeo, trunkMat, 140);
  const treesL = new THREE.InstancedMesh(leafGeo, leafMat, 140);
  const dummy = new THREE.Object3D();
  let n = 0;
  let seed = 17;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed & 2147483647) / 2147483647;
  };
  for (let i = 0; i < 700 && n < 140; i++) {
    const x = -2000 + rnd() * 5000;
    const z = -2500 + rnd() * 5000;
    const h = heightAt(x, z);
    if (h < 20 || h > 90) continue;
    if (Math.abs(x - 20) < 260 && Math.abs(z) < 1500) continue;
    dummy.position.set(x, h + 1.4, z);
    dummy.scale.setScalar(0.8 + rnd() * 1.1);
    dummy.rotation.y = rnd() * 6;
    dummy.updateMatrix();
    treesT.setMatrixAt(n, dummy.matrix);
    dummy.position.y = h + 4.2;
    dummy.updateMatrix();
    treesL.setMatrixAt(n, dummy.matrix);
    n++;
  }
  treesT.count = n;
  treesL.count = n;
  treesT.castShadow = true;
  treesL.castShadow = true;
  scene.add(treesT, treesL);

  const cTex = cloudTexture();
  const clouds = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(280, 140),
    new THREE.MeshBasicMaterial({
      map: cTex ?? undefined,
      color: "#f4f1ea",
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    48,
  );
  for (let i = 0; i < 48; i++) {
    dummy.position.set(-4000 + (i % 8) * 1100 + (i % 3) * 80, 900 + (i % 5) * 140, -4000 + Math.floor(i / 8) * 1200);
    dummy.scale.setScalar(0.8 + (i % 4) * 0.25);
    dummy.rotation.set(-0.2, (i % 7) * 0.2, 0);
    dummy.updateMatrix();
    clouds.setMatrixAt(i, dummy.matrix);
  }
  scene.add(clouds);

  return {
    sun,
    sky,
    water,
    clouds,
    update(time: number, cam: THREE.Vector3) {
      sky.position.copy(cam);
      sun.position.copy(cam).addScaledVector(SUN, 700);
      sun.target.position.copy(cam);
      (water.material as THREE.ShaderMaterial).uniforms.uTime.value = time;
    },
  };
}
