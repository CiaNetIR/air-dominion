// Reference only. Live water is GLSL in src/game/environment.ts.
// Not compiled by the current WebGL2 renderer.

struct VsOut {
  @builtin(position) clip: vec4<f32>,
  @location(0) world: vec3<f32>,
}

struct Frame {
  view_proj: mat4x4<f32>,
  camera: vec3<f32>,
  time: f32,
}

@group(0) @binding(0) var<uniform> frame: Frame;

@vertex
fn vs(@location(0) position: vec3<f32>) -> VsOut {
  var o: VsOut;
  o.world = position;
  o.clip = frame.view_proj * vec4<f32>(position, 1.0);
  return o;
}

@fragment
fn fs(in: VsOut) -> @location(0) vec4<f32> {
  let view = normalize(frame.camera - in.world);
  let n = normalize(vec3<f32>(
    sin(in.world.x * 0.04 + frame.time) * 0.08,
    1.0,
    cos(in.world.z * 0.05 + frame.time * 0.8) * 0.08,
  ));
  let fresnel = pow(1.0 - max(dot(view, n), 0.0), 3.0);
  let deep = vec3<f32>(0.02, 0.08, 0.09);
  let glint = vec3<f32>(0.55, 0.62, 0.58);
  return vec4<f32>(mix(deep, glint, fresnel), 0.86);
}
