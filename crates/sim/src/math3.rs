//! Minimal 3D math. No external math crate, so the WASM core stays small.
//!
//! Body axes match three.js at identity:
//! local +X right wing, +Y up, −Z nose.
//! Skill yaw: `forward = (-sin yaw, 0, -cos yaw)`, yaw 0 faces world −Z.
//! Positive body rates: +X nose up, +Y nose left, +Z left wing down.

#[derive(Clone, Copy, Debug)]
pub struct Vec3 {
    pub x: f32,
    pub y: f32,
    pub z: f32,
}

impl Vec3 {
    pub const ZERO: Self = Self {
        x: 0.0,
        y: 0.0,
        z: 0.0,
    };
    pub const Y: Self = Self {
        x: 0.0,
        y: 1.0,
        z: 0.0,
    };

    pub const fn new(x: f32, y: f32, z: f32) -> Self {
        Self { x, y, z }
    }

    pub fn dot(self, o: Self) -> f32 {
        self.x * o.x + self.y * o.y + self.z * o.z
    }

    pub fn cross(self, o: Self) -> Self {
        Self {
            x: self.y * o.z - self.z * o.y,
            y: self.z * o.x - self.x * o.z,
            z: self.x * o.y - self.y * o.x,
        }
    }

    pub fn length(self) -> f32 {
        self.dot(self).sqrt()
    }

    pub fn normalize(self) -> Self {
        let len = self.length();
        if len < 1e-6 {
            Self::ZERO
        } else {
            self.scale(1.0 / len)
        }
    }

    pub fn scale(self, s: f32) -> Self {
        Self {
            x: self.x * s,
            y: self.y * s,
            z: self.z * s,
        }
    }

    pub fn plus(self, o: Self) -> Self {
        Self {
            x: self.x + o.x,
            y: self.y + o.y,
            z: self.z + o.z,
        }
    }

    pub fn minus(self, o: Self) -> Self {
        Self {
            x: self.x - o.x,
            y: self.y - o.y,
            z: self.z - o.z,
        }
    }

    pub fn lerp(self, o: Self, t: f32) -> Self {
        self.scale(1.0 - t).plus(o.scale(t))
    }
}

#[derive(Clone, Copy, Debug)]
pub struct Quat {
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub w: f32,
}

impl Quat {
    pub const ID: Self = Self {
        x: 0.0,
        y: 0.0,
        z: 0.0,
        w: 1.0,
    };

    pub fn dot(self, o: Self) -> f32 {
        self.x * o.x + self.y * o.y + self.z * o.z + self.w * o.w
    }

    pub fn scale(self, s: f32) -> Self {
        Self {
            x: self.x * s,
            y: self.y * s,
            z: self.z * s,
            w: self.w * s,
        }
    }

    pub fn plus(self, o: Self) -> Self {
        Self {
            x: self.x + o.x,
            y: self.y + o.y,
            z: self.z + o.z,
            w: self.w + o.w,
        }
    }

    pub fn normalize(self) -> Self {
        let len = self.dot(self).sqrt();
        if len < 1e-8 {
            Self::ID
        } else {
            self.scale(1.0 / len)
        }
    }

    pub fn hamilton(self, b: Self) -> Self {
        Self {
            w: self.w * b.w - self.x * b.x - self.y * b.y - self.z * b.z,
            x: self.w * b.x + self.x * b.w + self.y * b.z - self.z * b.y,
            y: self.w * b.y - self.x * b.z + self.y * b.w + self.z * b.x,
            z: self.w * b.z + self.x * b.y - self.y * b.x + self.z * b.w,
        }
    }
}

pub fn quat_rot(q: Quat, v: Vec3) -> Vec3 {
    let qv = Vec3::new(q.x, q.y, q.z);
    let uv = qv.cross(v);
    let uuv = qv.cross(uv);
    v.plus(uv.scale(2.0 * q.w)).plus(uuv.scale(2.0))
}

pub fn from_axis_angle(axis: Vec3, angle: f32) -> Quat {
    let a = axis.normalize();
    let h = angle * 0.5;
    let s = h.sin();
    Quat {
        x: a.x * s,
        y: a.y * s,
        z: a.z * s,
        w: h.cos(),
    }
}

pub fn quat_from_yaw(yaw: f32) -> Quat {
    from_axis_angle(Vec3::Y, yaw)
}

/// Local-frame angular velocity (rad/s), integrated as dq = 0.5 * q * ω.
pub fn integrate_quat(q: Quat, omega_local: Vec3, dt: f32) -> Quat {
    let wq = Quat {
        x: omega_local.x,
        y: omega_local.y,
        z: omega_local.z,
        w: 0.0,
    };
    q.plus(q.hamilton(wq).scale(0.5 * dt)).normalize()
}

pub fn nlerp(a: Quat, mut b: Quat, t: f32) -> Quat {
    if a.dot(b) < 0.0 {
        b = b.scale(-1.0);
    }
    let t = t.clamp(0.0, 1.0);
    a.scale(1.0 - t).plus(b.scale(t)).normalize()
}

pub fn basis(q: Quat) -> (Vec3, Vec3, Vec3) {
    let forward = quat_rot(q, Vec3::new(0.0, 0.0, -1.0));
    let up = quat_rot(q, Vec3::new(0.0, 1.0, 0.0));
    let right = quat_rot(q, Vec3::new(1.0, 0.0, 0.0));
    (forward, up, right)
}

pub fn yaw_of(q: Quat) -> f32 {
    let f = quat_rot(q, Vec3::new(0.0, 0.0, -1.0));
    (-f.x).atan2(-f.z)
}

pub fn pitch_of(q: Quat) -> f32 {
    let f = quat_rot(q, Vec3::new(0.0, 0.0, -1.0));
    f.y.clamp(-1.0, 1.0).asin()
}

/// Positive when the left wing is down (bank left).
pub fn roll_of(q: Quat) -> f32 {
    let (_f, up, right) = basis(q);
    right.y.atan2(up.y.max(0.15).copysign(up.y))
}

pub fn wrap_pi(a: f32) -> f32 {
    let mut x = (a + std::f32::consts::PI) % (std::f32::consts::TAU);
    if x < 0.0 {
        x += std::f32::consts::TAU;
    }
    x - std::f32::consts::PI
}

pub fn steer_dir(cur: Vec3, desired: Vec3, max_ang: f32) -> Vec3 {
    let c = cur.normalize();
    let d = desired.normalize();
    if c.length() < 0.5 || d.length() < 0.5 {
        return d;
    }
    let dot = c.dot(d).clamp(-1.0, 1.0);
    let ang = dot.acos();
    if !ang.is_finite() || ang < 1e-4 || max_ang >= ang {
        return d;
    }
    let t = (max_ang / ang).clamp(0.0, 1.0);
    let s_ang = ang.sin().max(1e-4);
    c.scale(((1.0 - t) * ang).sin() / s_ang)
        .plus(d.scale((t * ang).sin() / s_ang))
        .normalize()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn positive_roll_rate_drops_left_wing() {
        let q = integrate_quat(Quat::ID, Vec3::new(0.0, 0.0, 1.2), 0.25);
        let roll = roll_of(q);
        assert!(roll > 0.1, "bank left should be positive, got {roll}");
    }

    #[test]
    fn positive_yaw_rate_matches_skill_yaw() {
        let q = integrate_quat(Quat::ID, Vec3::new(0.0, 1.0, 0.0), 0.3);
        let yaw = yaw_of(q);
        assert!(yaw > 0.15, "nose-left yaw should increase, got {yaw}");
        let f = quat_rot(q, Vec3::new(0.0, 0.0, -1.0));
        assert!(f.x < -0.05, "nose should move toward −X, got {}", f.x);
    }

    #[test]
    fn positive_pitch_rate_raises_nose() {
        let q = integrate_quat(Quat::ID, Vec3::new(0.9, 0.0, 0.0), 0.3);
        let f = quat_rot(q, Vec3::new(0.0, 0.0, -1.0));
        assert!(f.y > 0.1, "nose y {}", f.y);
    }

    #[test]
    fn yaw_zero_faces_negative_z() {
        let f = quat_rot(Quat::ID, Vec3::new(0.0, 0.0, -1.0));
        assert!((f.z + 1.0).abs() < 1e-4);
        assert!(yaw_of(Quat::ID).abs() < 1e-4);
    }
}
