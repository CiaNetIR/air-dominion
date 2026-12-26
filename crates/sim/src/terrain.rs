//! Deterministic terrain. The mesh builder samples `height` from WASM.

pub const FIELD_Y: f32 = 18.0;
pub const RUNWAY_X0: f32 = -20.0;
pub const RUNWAY_X1: f32 = 60.0;
pub const RUNWAY_Z0: f32 = -1300.0;
pub const RUNWAY_Z1: f32 = 1300.0;
pub const SPAWN_X: f32 = 20.0;
pub const SPAWN_Z: f32 = 1000.0;

fn hash(ix: i32, iz: i32) -> f32 {
    let mut n = ix.wrapping_mul(374_761_393) ^ iz.wrapping_mul(668_265_263);
    n = n.wrapping_mul(n.wrapping_mul(1_274_126_177) ^ (n >> 13));
    ((n & 0x7fff_ffff) as f32) / 2_147_483_647.0
}

fn fade(t: f32) -> f32 {
    t * t * (3.0 - 2.0 * t)
}

fn noise(x: f32, z: f32) -> f32 {
    let x0 = x.floor() as i32;
    let z0 = z.floor() as i32;
    let fx = fade(x - x0 as f32);
    let fz = fade(z - z0 as f32);
    let a = hash(x0, z0);
    let b = hash(x0 + 1, z0);
    let c = hash(x0, z0 + 1);
    let d = hash(x0 + 1, z0 + 1);
    a * (1.0 - fx) * (1.0 - fz) + b * fx * (1.0 - fz) + c * (1.0 - fx) * fz + d * fx * fz
}

fn fbm(x: f32, z: f32) -> f32 {
    let mut amp = 1.0;
    let mut freq = 1.0;
    let mut sum = 0.0;
    let mut norm = 0.0;
    for _ in 0..5 {
        sum += noise(x * freq, z * freq) * amp;
        norm += amp;
        amp *= 0.5;
        freq *= 2.05;
    }
    sum / norm
}

fn smoothstep(e0: f32, e1: f32, x: f32) -> f32 {
    let t = ((x - e0) / (e1 - e0)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

pub fn in_runway(x: f32, z: f32) -> bool {
    (RUNWAY_X0..=RUNWAY_X1).contains(&x) && (RUNWAY_Z0..=RUNWAY_Z1).contains(&z)
}

pub fn height(x: f32, z: f32) -> f32 {
    if in_runway(x, z) {
        return FIELD_Y;
    }
    let coast = -2200.0 + (z * 0.00085).sin() * 480.0;
    let inland = smoothstep(coast, coast + 650.0, x);
    let n = fbm(x * 0.00028, z * 0.00028);
    let ridge = fbm(x * 0.00011 + 4.2, z * 0.00011);
    let east = smoothstep(900.0, 6800.0, x);
    let mut h = 10.0 + (n - 0.38) * 380.0;
    h += ridge * ridge * (420.0 + east * 1700.0);
    h = h.max(1.5);
    let dx = x - SPAWN_X;
    let dz = z - 200.0;
    let r = (dx * dx + dz * dz).sqrt();
    let flat = smoothstep(1700.0, 420.0, r);
    h = h * (1.0 - flat) + FIELD_Y * flat;
    let in_apron = (RUNWAY_X0 - 160.0..=RUNWAY_X1 + 280.0).contains(&x)
        && (RUNWAY_Z0 - 40.0..=RUNWAY_Z1 + 80.0).contains(&z);
    let apron = if in_apron {
        smoothstep(
            220.0,
            40.0,
            (x - SPAWN_X).abs().min((z - 400.0).abs() * 0.35),
        )
    } else {
        0.0
    };
    h = h * (1.0 - apron) + FIELD_Y * apron;
    let ocean = -4.0;
    ocean * (1.0 - inland) + h * inland
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn runway_is_flat_concrete() {
        for z in [-1200.0, 0.0, 900.0, 1200.0] {
            let y = height(20.0, z);
            assert!((y - FIELD_Y).abs() < 0.05, "z {z} y {y}");
        }
    }

    #[test]
    fn ocean_is_west_and_mountains_east() {
        let sea = height(-6000.0, 0.0);
        let peak = height(6000.0, 1500.0);
        assert!(sea < 2.0, "sea {sea}");
        assert!(peak > sea + 80.0, "peak {peak} sea {sea}");
    }

    #[test]
    fn height_is_finite_and_deterministic() {
        let a = height(1234.5, -678.0);
        let b = height(1234.5, -678.0);
        assert!(a.is_finite());
        assert_eq!(a.to_bits(), b.to_bits());
    }
}
