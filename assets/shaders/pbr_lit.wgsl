// Reference PBR lit pass for a future wgpu renderer.
// The live aircraft materials are Three.js MeshStandardMaterial (metal/rough),
// which is a PBR approximation on WebGL2. This file is not the running shader.

struct VsOut {
  @builtin(position) clip: vec4<f32>,
  @location(0) world: vec3<f32>,
  @location(1) normal: vec3<f32>,
}

struct Frame {
  view_proj: mat4x4<f32>,
  camera: vec3<f32>,
  light_dir: vec3<f32>,
  light_color: vec3<f32>,
}

struct Material {
  base_color: vec3<f32>,
  metallic: f32,
  roughness: f32,
}

@group(0) @binding(0) var<uniform> frame: Frame;
@group(1) @binding(0) var<uniform> material: Material;

const PI: f32 = 3.14159265;

fn distribution_ggx(n_dot_h: f32, roughness: f32) -> f32 {
  let a = roughness * roughness;
  let a2 = a * a;
  let d = n_dot_h * n_dot_h * (a2 - 1.0) + 1.0;
  return a2 / max(PI * d * d, 1e-5);
}

fn geometry_smith(n_dot_v: f32, n_dot_l: f32, roughness: f32) -> f32 {
  let r = roughness + 1.0;
  let k = (r * r) / 8.0;
  let gv = n_dot_v / max(n_dot_v * (1.0 - k) + k, 1e-5);
  let gl = n_dot_l / max(n_dot_l * (1.0 - k) + k, 1e-5);
  return gv * gl;
}

fn fresnel_schlick(cos_theta: f32, f0: vec3<f32>) -> vec3<f32> {
  return f0 + (vec3<f32>(1.0) - f0) * pow(1.0 - cos_theta, 5.0);
}

@vertex
fn vs(@location(0) position: vec3<f32>, @location(1) normal: vec3<f32>) -> VsOut {
  var o: VsOut;
  o.world = position;
  o.normal = normal;
  o.clip = frame.view_proj * vec4<f32>(position, 1.0);
  return o;
}

@fragment
fn fs(in: VsOut) -> @location(0) vec4<f32> {
  let n = normalize(in.normal);
  let v = normalize(frame.camera - in.world);
  let l = normalize(frame.light_dir);
  let h = normalize(v + l);
  let n_dot_l = max(dot(n, l), 0.0);
  let n_dot_v = max(dot(n, v), 0.0);
  let n_dot_h = max(dot(n, h), 0.0);
  let v_dot_h = max(dot(v, h), 0.0);
  let f0 = mix(vec3<f32>(0.04), material.base_color, material.metallic);
  let d = distribution_ggx(n_dot_h, material.roughness);
  let g = geometry_smith(n_dot_v, n_dot_l, material.roughness);
  let f = fresnel_schlick(v_dot_h, f0);
  let spec = (d * g * f) / max(4.0 * n_dot_v * n_dot_l, 1e-4);
  let kd = (vec3<f32>(1.0) - f) * (1.0 - material.metallic);
  let diffuse = kd * material.base_color / PI;
  let color = (diffuse + spec) * frame.light_color * n_dot_l + material.base_color * 0.04;
  return vec4<f32>(color, 1.0);
}
