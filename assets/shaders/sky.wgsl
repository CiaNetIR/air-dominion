// Reference only. The live sky is the GLSL ShaderMaterial in src/game/environment.ts.
// A future wgpu renderer can compile this. The browser build does not.

struct VsOut {
  @builtin(position) clip: vec4<f32>,
  @location(0) dir: vec3<f32>,
}

struct SkyUniforms {
  sun: vec3<f32>,
  exposure: f32,
}

@group(0) @binding(0) var<uniform> sky: SkyUniforms;

@vertex
fn vs(@builtin(vertex_index) index: u32) -> VsOut {
  // Full-screen triangle.
  var p = array<vec2<f32>, 3>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>(3.0, -1.0),
    vec2<f32>(-1.0, 3.0),
  );
  var o: VsOut;
  o.clip = vec4<f32>(p[index], 1.0, 1.0);
  o.dir = vec3<f32>(p[index], 1.0);
  return o;
}

fn rayleigh(cos_theta: f32) -> f32 {
  return 0.75 * (1.0 + cos_theta * cos_theta);
}

@fragment
fn fs(in: VsOut) -> @location(0) vec4<f32> {
  let dir = normalize(in.dir);
  let up = clamp(dir.y, 0.0, 1.0);
  let zenith = vec3<f32>(0.18, 0.32, 0.48);
  let horizon = vec3<f32>(0.78, 0.55, 0.38);
  let sun_amt = pow(max(dot(dir, normalize(sky.sun)), 0.0), 256.0);
  let scatter = rayleigh(dot(dir, normalize(sky.sun)));
  let color = mix(horizon, zenith, up) * (0.65 + 0.35 * scatter) + vec3<f32>(1.0, 0.92, 0.75) * sun_amt;
  return vec4<f32>(color * sky.exposure, 1.0);
}
