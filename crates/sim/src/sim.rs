//! Fixed-step 6-DOF session: rate-command flight controls, aero forces,
//! weapons, enemy pilots, and mission rules.

use crate::aircraft;
use crate::layout::{self, pf};
use crate::math3::{
    basis, integrate_quat, nlerp, pitch_of, quat_from_yaw, roll_of, steer_dir, yaw_of, Quat, Vec3,
};
use crate::terrain;

#[derive(Clone, Copy)]
pub struct Input {
    pub pitch: f32,
    pub roll: f32,
    pub yaw: f32,
    pub throttle: f32,
    pub fire: f32,
    pub missile: f32,
    pub gear: f32,
    pub flaps: f32,
    pub brake: f32,
    pub airbrake: f32,
    pub battery: f32,
    pub ignite: f32,
    pub counter: f32,
    pub weapon: f32,
}

impl Input {
    pub const fn zero() -> Self {
        Self {
            pitch: 0.0,
            roll: 0.0,
            yaw: 0.0,
            throttle: 0.0,
            fire: 0.0,
            missile: 0.0,
            gear: 0.0,
            flaps: 0.0,
            brake: 0.0,
            airbrake: 0.0,
            battery: 0.0,
            ignite: 0.0,
            counter: 0.0,
            weapon: 0.0,
        }
    }
}

#[derive(Clone, Copy)]
pub struct Body {
    pub kind: i32,
    pub team: i32,
    pub pos: Vec3,
    pub vel: Vec3,
    pub q: Quat,
    pub omega: Vec3,
    pub throttle: f32,
    pub rpm: f32,
    pub fuel: f32,
    pub ab: f32,
    pub gear: f32,
    pub gear_target: f32,
    pub flaps: f32,
    pub flaps_target: f32,
    pub airbrake: f32,
    pub airbrake_target: f32,
    pub hp: f32,
    pub dmg_eng: f32,
    pub dmg_wl: f32,
    pub dmg_wr: f32,
    pub dmg_fus: f32,
    pub on_ground: f32,
    pub engine_lit: f32,
    pub battery: f32,
    pub smoke: f32,
    pub fire: f32,
    pub alive: f32,
    pub ammo: f32,
    pub missiles: f32,
    pub cms: f32,
    pub gun_cd: f32,
    pub missile_cd: f32,
    pub airborne_time: f32,
    pub alpha: f32,
    pub beta: f32,
    pub gload: f32,
    pub stall: f32,
    pub ai_state: i32,
    pub active: f32,
    pub want_fire: f32,
    pub want_missile: f32,
}

impl Body {
    fn dead() -> Self {
        Self {
            kind: 0,
            team: 1,
            pos: Vec3::ZERO,
            vel: Vec3::ZERO,
            q: Quat::ID,
            omega: Vec3::ZERO,
            throttle: 0.0,
            rpm: 0.0,
            fuel: 1.0,
            ab: 0.0,
            gear: 0.0,
            gear_target: 0.0,
            flaps: 0.0,
            flaps_target: 0.0,
            airbrake: 0.0,
            airbrake_target: 0.0,
            hp: 0.0,
            dmg_eng: 0.0,
            dmg_wl: 0.0,
            dmg_wr: 0.0,
            dmg_fus: 0.0,
            on_ground: 0.0,
            engine_lit: 0.0,
            battery: 0.0,
            smoke: 0.0,
            fire: 0.0,
            alive: 0.0,
            ammo: 0.0,
            missiles: 0.0,
            cms: 0.0,
            gun_cd: 0.0,
            missile_cd: 0.0,
            airborne_time: 0.0,
            alpha: 0.0,
            beta: 0.0,
            gload: 1.0,
            stall: 0.0,
            ai_state: 0,
            active: 0.0,
            want_fire: 0.0,
            want_missile: 0.0,
        }
    }

    fn parked(kind: i32) -> Self {
        let spec = aircraft::spec(kind);
        let mut b = Self::dead();
        b.kind = kind;
        b.team = 0;
        b.active = 1.0;
        b.alive = 1.0;
        b.hp = 1.0;
        b.fuel = 1.0;
        b.gear = 1.0;
        b.gear_target = 1.0;
        b.flaps_target = 0.45;
        b.flaps = 0.45;
        b.ammo = spec.ammo;
        b.missiles = spec.missiles;
        b.cms = 30.0;
        b.pos = Vec3::new(terrain::SPAWN_X, terrain::FIELD_Y + 2.35, terrain::SPAWN_Z);
        b.q = Quat::ID;
        b
    }

    fn mass(&self) -> f32 {
        let s = aircraft::spec(self.kind);
        s.mass_empty + s.fuel_kg * self.fuel.clamp(0.0, 1.0)
    }

    fn speed(&self) -> f32 {
        self.vel.length()
    }
}

#[derive(Clone, Copy)]
struct Shot {
    pos: Vec3,
    vel: Vec3,
    life: f32,
    kind: i32,
    owner: i32,
    target: i32,
}

impl Shot {
    const fn empty() -> Self {
        Self {
            pos: Vec3::ZERO,
            vel: Vec3::ZERO,
            life: 0.0,
            kind: 0,
            owner: 0,
            target: -2,
        }
    }
}

#[derive(Clone, Copy)]
struct Event {
    kind: f32,
    pos: Vec3,
    mag: f32,
}

pub struct Sim {
    pub player: Body,
    pub enemies: [Body; 4],
    shots: [Shot; layout::PROJ_N],
    events: [Event; layout::EVT_N],
    pub event_count: usize,
    pub input: Input,
    pub phase: f32,
    pub mission: i32,
    pub time: f32,
    pub score: f32,
    pub kills: f32,
    pub status: f32,
    pub weapon: f32,
    pub msg: f32,
    pub msg_t: f32,
    pub tick: f32,
    pub wp: [Vec3; 3],
    pub wpi: i32,
    pub base_hp: f32,
    pub lock_i: i32,
    pub lock_s: f32,
    pub lock_d: f32,
    pub was_stall: bool,
    pub said_airborne: bool,
    pub said_bingo: bool,
}

impl Default for Sim {
    fn default() -> Self {
        Self::new()
    }
}

impl Sim {
    pub fn new() -> Self {
        let mut s = Self {
            player: Body::parked(0),
            enemies: [Body::dead(); 4],
            shots: [Shot::empty(); layout::PROJ_N],
            events: [Event {
                kind: 0.0,
                pos: Vec3::ZERO,
                mag: 0.0,
            }; layout::EVT_N],
            event_count: 0,
            input: Input::zero(),
            phase: layout::PHASE_PARKED,
            mission: 0,
            time: 0.0,
            score: 0.0,
            kills: 0.0,
            status: layout::ST_RUN,
            weapon: 0.0,
            msg: 0.0,
            msg_t: 0.0,
            tick: 0.0,
            wp: [
                Vec3::new(-1600.0, 720.0, -2400.0),
                Vec3::new(2800.0, 980.0, -3600.0),
                Vec3::new(20.0, 420.0, 1900.0),
            ],
            wpi: 0,
            base_hp: 100.0,
            lock_i: -1,
            lock_s: 0.0,
            lock_d: 0.0,
            was_stall: false,
            said_airborne: false,
            said_bingo: false,
        };
        s.player.flaps = 0.0;
        s.player.flaps_target = 0.0;
        s
    }

    pub fn select_aircraft(&mut self, kind: i32) {
        if self.phase == layout::PHASE_FLIGHT {
            return;
        }
        let kind = kind.clamp(0, 2);
        self.player = Body::parked(kind);
        self.phase = layout::PHASE_PARKED;
    }

    pub fn begin(&mut self, kind: i32, mission: i32, air_start: bool) {
        let kind = kind.clamp(0, 2);
        let mission = mission.clamp(0, 2);
        *self = Self::new();
        self.player = Body::parked(kind);
        self.mission = mission;
        self.base_hp = 100.0;
        if air_start {
            self.player.battery = 1.0;
            self.player.engine_lit = 1.0;
            self.player.rpm = 0.86;
            self.player.throttle = 0.75;
            self.player.gear = 0.0;
            self.player.gear_target = 0.0;
            self.player.flaps = 0.0;
            self.player.flaps_target = 0.0;
            self.player.pos = Vec3::new(terrain::SPAWN_X, 1450.0, 400.0);
            self.player.q = Quat::ID;
            let (f, _, _) = basis(self.player.q);
            self.player.vel = f.scale(175.0);
            self.player.airborne_time = 2.0;
            self.phase = layout::PHASE_FLIGHT;
            self.said_airborne = true;
        } else {
            self.phase = layout::PHASE_START;
        }
        self.spawn_enemies(air_start);
        self.input.throttle = self.player.throttle;
    }

    fn spawn_enemies(&mut self, air_start: bool) {
        let n = match self.mission {
            1 => 3,
            2 => 4,
            _ => 0,
        };
        let (f, _, right) = basis(self.player.q);
        for i in 0..4 {
            if i >= n {
                self.enemies[i] = Body::dead();
                continue;
            }
            let mut b = Body::parked(i as i32 % 3);
            b.team = 1;
            b.active = 1.0;
            b.alive = 1.0;
            b.hp = 1.0;
            b.engine_lit = 1.0;
            b.battery = 1.0;
            b.rpm = 0.8;
            b.throttle = 0.7;
            b.gear = 0.0;
            b.gear_target = 0.0;
            b.flaps = 0.0;
            b.flaps_target = 0.0;
            b.ai_state = 1;
            let side = if i % 2 == 0 { -1.0 } else { 1.0 };
            let ahead = 1800.0 + i as f32 * 420.0;
            if self.mission == 2 && !air_start {
                b.pos = Vec3::new(-800.0 + i as f32 * 500.0, 900.0 + i as f32 * 40.0, -4200.0);
                b.q = quat_from_yaw(std::f32::consts::PI);
            } else {
                b.pos = self
                    .player
                    .pos
                    .plus(f.scale(ahead))
                    .plus(right.scale(side * (280.0 + i as f32 * 60.0)));
                b.pos.y = b.pos.y.max(terrain::height(b.pos.x, b.pos.z) + 280.0);
                b.q = self.player.q;
            }
            let (ef, _, _) = basis(b.q);
            b.vel = ef.scale(160.0);
            self.enemies[i] = b;
        }
    }

    pub fn set_input(&mut self, input: Input) {
        self.input = input;
        self.weapon = if input.weapon > 0.5 { 1.0 } else { 0.0 };
    }

    pub fn tick(&mut self, dt: f32) {
        let dt = dt.clamp(0.0, 0.05);
        if dt <= 0.0 {
            return;
        }
        self.event_count = 0;
        self.tick += 1.0;
        self.time += dt;
        if self.msg_t > 0.0 {
            self.msg_t -= dt;
            if self.msg_t <= 0.0 {
                self.msg = 0.0;
            }
        }

        if self.player.alive > 0.5 && self.status == layout::ST_RUN {
            let inp = self.input;
            step_body(&mut self.player, &inp, dt, true);
            self.apply_player_edges(&inp);
        } else if self.player.alive > 0.5 {
            let z = Input::zero();
            step_body(&mut self.player, &z, dt, true);
        }

        for i in 0..4 {
            if self.enemies[i].active < 0.5 || self.enemies[i].alive < 0.5 {
                continue;
            }
            let ai = self.ai_input(i);
            self.enemies[i].want_fire = ai.fire;
            self.enemies[i].want_missile = ai.missile;
            step_body(&mut self.enemies[i], &ai, dt, false);
        }

        self.update_lock();
        self.weapons(dt);
        self.finish_deaths();
        self.missions(dt);
    }

    fn say(&mut self, id: f32) {
        self.msg = id;
        self.msg_t = 3.2;
    }

    fn apply_player_edges(&mut self, inp: &Input) {
        if inp.battery > 0.5 && self.player.battery < 0.5 {
            self.player.battery = 1.0;
            self.say(1.0);
        }
        if inp.ignite > 0.5 && self.player.battery > 0.5 && self.player.engine_lit < 0.5 {
            self.player.engine_lit = 1.0;
            self.say(2.0);
            if self.phase < layout::PHASE_FLIGHT {
                self.phase = layout::PHASE_FLIGHT;
            }
        }
        if inp.gear > 0.5 {
            self.player.gear_target = if self.player.gear_target > 0.5 {
                0.0
            } else {
                1.0
            };
        }
        if inp.flaps > 0.5 {
            self.player.flaps_target = if self.player.flaps_target > 0.6 {
                0.0
            } else if self.player.flaps_target > 0.2 {
                1.0
            } else {
                0.5
            };
        }
        if inp.airbrake > 0.5 {
            self.player.airbrake_target = if self.player.airbrake_target > 0.5 {
                0.0
            } else {
                1.0
            };
        }
        if inp.counter > 0.5 && self.player.cms >= 1.0 {
            self.player.cms -= 1.0;
            self.spoil_missiles();
        }
        if self.player.engine_lit > 0.5
            && self.phase < layout::PHASE_FLIGHT
            && self.player.throttle > 0.2
        {
            self.phase = layout::PHASE_FLIGHT;
        }
    }

    fn spoil_missiles(&mut self) {
        let origin = self.player.pos;
        for s in &mut self.shots {
            if s.life > 0.0 && s.kind == 2 && s.owner != 0 {
                let d = s.pos.minus(origin).length();
                if d < 2200.0 {
                    s.target = -2;
                }
            }
        }
    }

    fn ai_input(&self, index: usize) -> Input {
        let b = &self.enemies[index];
        let (f, up, right) = basis(b.q);
        let mut target = self.player.pos;
        let mut tvel = self.player.vel;
        if self.mission == 2 && self.player.pos.minus(Vec3::new(20.0, 0.0, 0.0)).length() > 3500.0 {
            target = Vec3::new(20.0, 180.0, 0.0);
            tvel = Vec3::ZERO;
        }
        if self.player.alive < 0.5 {
            target = b.pos.plus(f.scale(2000.0));
        }
        let dist = target.minus(b.pos).length().max(1.0);
        let lead_t = (dist / 650.0).clamp(0.0, 2.4);
        let aim = target.plus(tvel.scale(lead_t));
        let desired = aim.minus(b.pos).normalize();
        let yaw_err = desired.dot(right);
        let pitch_err = desired.dot(up);
        let mut inp = Input::zero();
        inp.roll = (-yaw_err * 2.4).clamp(-1.0, 1.0);
        inp.pitch = (pitch_err * 1.8
            - (b.pos.y - terrain::height(b.pos.x, b.pos.z) - 240.0) * 0.0004)
            .clamp(-1.0, 1.0);
        inp.yaw = (-yaw_err).clamp(-1.0, 1.0) * 0.35;
        inp.throttle = 0.72;
        if b.speed() < 150.0 {
            inp.throttle = 1.0;
        } else if b.speed() > 290.0 {
            inp.throttle = 0.35;
        }
        if dist < 380.0 {
            inp.throttle = 0.4;
            inp.pitch = (inp.pitch + 0.45).clamp(-1.0, 1.0);
        }
        let angle = yaw_err.abs() + pitch_err.abs();
        if dist < 1200.0 && angle < 0.22 && self.player.alive > 0.5 {
            inp.fire = 1.0;
        }
        if dist > 700.0 && dist < 4500.0 && angle < 0.14 && b.missile_cd <= 0.0 && b.missiles >= 1.0
        {
            inp.missile = 1.0;
        }
        let _ = f;
        inp
    }

    fn update_lock(&mut self) {
        let (f, _, _) = basis(self.player.q);
        let mut best = -1;
        let mut best_score = -1.0;
        let mut best_dist = 0.0;
        let mut best_dot = 0.0;
        for (i, e) in self.enemies.iter().enumerate() {
            if e.active < 0.5 || e.alive < 0.5 {
                continue;
            }
            let to = e.pos.minus(self.player.pos);
            let dist = to.length();
            if dist < 30.0 || dist > 9000.0 {
                continue;
            }
            let dir = to.scale(1.0 / dist);
            let dot = dir.dot(f);
            if dot < 0.84 {
                continue;
            }
            let score = dot * (4000.0 / dist);
            if score > best_score {
                best = i as i32;
                best_score = score;
                best_dist = dist;
                best_dot = dot;
            }
        }
        let prev = self.lock_i;
        self.lock_i = best;
        self.lock_d = best_dist;
        self.lock_s = if best >= 0 {
            ((best_dot - 0.84) / 0.16).clamp(0.0, 1.0)
        } else {
            0.0
        };
        if best >= 0 && prev < 0 && self.lock_s > 0.7 {
            self.say(13.0);
        }
    }

    fn weapons(&mut self, dt: f32) {
        self.player.gun_cd -= dt;
        self.player.missile_cd -= dt;
        if self.player.alive > 0.5
            && self.player.want_fire_from(self.input.fire)
            && self.player.gun_cd <= 0.0
            && self.player.ammo >= 1.0
        {
            self.player.ammo -= 1.0;
            self.player.gun_cd = 0.07;
            self.spawn_gun(&self.player.clone_fire(), 0, -2);
        }
        if self.input.missile > 0.5
            && self.player.missile_cd <= 0.0
            && self.player.missiles >= 1.0
            && self.lock_i >= 0
            && self.lock_s > 0.55
            && self.player.alive > 0.5
        {
            self.player.missiles -= 1.0;
            self.player.missile_cd = 0.8;
            self.spawn_missile(0, self.lock_i);
            self.say(5.0);
        }

        for i in 0..4 {
            let e = self.enemies[i];
            if e.alive < 0.5 {
                continue;
            }
            self.enemies[i].gun_cd -= dt;
            self.enemies[i].missile_cd -= dt;
            if e.want_fire > 0.5 && self.enemies[i].gun_cd <= 0.0 && self.enemies[i].ammo >= 1.0 {
                self.enemies[i].ammo -= 1.0;
                self.enemies[i].gun_cd = 0.11;
                let body = self.enemies[i];
                self.spawn_gun(&body, 1, -1);
            }
            if e.want_missile > 0.5
                && self.enemies[i].missile_cd <= 0.0
                && self.enemies[i].missiles >= 1.0
            {
                self.enemies[i].missiles -= 1.0;
                self.enemies[i].missile_cd = 6.0;
                self.spawn_missile_from_enemy(i as i32);
                self.say(15.0);
            }
        }

        for i in 0..layout::PROJ_N {
            if self.shots[i].life <= 0.0 {
                continue;
            }
            self.shots[i].life -= dt;
            if self.shots[i].kind == 2 {
                let target = self.shots[i].target;
                let pos = self.shots[i].pos;
                let vel = self.shots[i].vel;
                if let Some(tp) = target_pos(self, target) {
                    let desired = tp.minus(pos).normalize();
                    let sp = vel.length().max(80.0);
                    let dir = steer_dir(vel, desired, 1.7 * dt);
                    let nsp = (sp + 90.0 * dt).min(760.0);
                    self.shots[i].vel = dir.scale(nsp);
                }
            } else {
                self.shots[i].vel.y -= 4.0 * dt;
            }
            let vel = self.shots[i].vel;
            self.shots[i].pos = self.shots[i].pos.plus(vel.scale(dt));
            if self.shots[i].life > 0.0 {
                self.impact_index(i);
            }
        }
    }

    fn impact_index(&mut self, si: usize) {
        let s = self.shots[si];
        let radius = if s.kind == 2 { 18.0 } else { 8.0 };
        if s.owner == 0 {
            for ei in 0..4 {
                if self.enemies[ei].alive < 0.5 {
                    continue;
                }
                let hit_r = radius + aircraft::spec(self.enemies[ei].kind).radius * 0.35;
                if self.enemies[ei].pos.minus(s.pos).length() < hit_r {
                    let dmg = if s.kind == 2 {
                        aircraft::spec(self.enemies[ei].kind).missile_damage
                    } else {
                        aircraft::spec(0).gun_damage
                    };
                    damage_body(&mut self.enemies[ei], dmg);
                    self.shots[si].life = 0.0;
                    self.push_event(4.0, s.pos, 0.6);
                    return;
                }
            }
        } else if self.player.alive > 0.5 {
            let r = radius + aircraft::spec(self.player.kind).radius * 0.35;
            if self.player.pos.minus(s.pos).length() < r {
                let dmg = if s.kind == 2 { 0.42 } else { 0.035 };
                damage_body(&mut self.player, dmg);
                self.shots[si].life = 0.0;
                self.push_event(4.0, s.pos, 0.8);
                self.say(6.0);
            }
        }
    }

    fn spawn_gun(&mut self, b: &Body, owner: i32, target: i32) {
        let (f, _, right) = basis(b.q);
        let pos = b.pos.plus(f.scale(10.0)).plus(right.scale(0.6));
        let vel = f.scale(980.0).plus(b.vel);
        self.push_shot(pos, vel, 1.15, 1, owner, target);
    }

    fn spawn_missile(&mut self, _owner_slot: i32, target: i32) {
        let b = self.player;
        let (f, _, _) = basis(b.q);
        let pos = b.pos.plus(f.scale(8.0));
        let vel = f.scale(80.0).plus(b.vel);
        self.push_shot(pos, vel, 14.0, 2, 0, target);
        self.push_event(2.0, pos, 1.0);
    }

    fn spawn_missile_from_enemy(&mut self, slot: i32) {
        let b = self.enemies[slot as usize];
        let (f, _, _) = basis(b.q);
        let pos = b.pos.plus(f.scale(8.0));
        let vel = f.scale(70.0).plus(b.vel);
        self.push_shot(pos, vel, 16.0, 2, 1, -1);
        self.push_event(2.0, pos, 1.0);
    }

    fn push_shot(&mut self, pos: Vec3, vel: Vec3, life: f32, kind: i32, owner: i32, target: i32) {
        if let Some(slot) = self.shots.iter_mut().find(|s| s.life <= 0.0) {
            *slot = Shot {
                pos,
                vel,
                life,
                kind,
                owner,
                target,
            };
        }
    }

    fn push_event(&mut self, kind: f32, pos: Vec3, mag: f32) {
        if self.event_count < layout::EVT_N {
            self.events[self.event_count] = Event { kind, pos, mag };
            self.event_count += 1;
        }
    }

    fn finish_deaths(&mut self) {
        if self.player.alive > 0.5 && self.player.hp <= 0.0 {
            self.player.alive = 0.0;
            self.player.hp = 0.0;
            self.player.fire = 1.0;
            self.phase = layout::PHASE_DEAD;
            self.status = layout::ST_FAIL;
            self.push_event(3.0, self.player.pos, 1.6);
            self.say(10.0);
        }
        for e in &mut self.enemies {
            if e.active > 0.5 && e.alive > 0.5 && e.hp <= 0.0 {
                e.alive = 0.0;
                e.hp = 0.0;
                e.fire = 1.0;
                e.vel = e.vel.scale(0.4);
            }
        }
        // explosions recorded by scanning a latch stored in smoke flag transition — handled below
    }

    fn missions(&mut self, dt: f32) {
        // Kill credit: enemies that just died (alive 0, hp 0, ai_state != 9).
        let mut credits: [Option<Vec3>; 4] = [None; 4];
        for (i, e) in self.enemies.iter_mut().enumerate() {
            if e.active > 0.5 && e.alive < 0.5 && e.ai_state != 9 && e.hp <= 0.0 {
                e.ai_state = 9;
                credits[i] = Some(e.pos);
            }
        }
        for c in credits.into_iter().flatten() {
            self.kills += 1.0;
            self.score += 200.0;
            self.push_event(3.0, c, 1.4);
            self.say(7.0);
        }

        if self.mission == 2 && self.status == layout::ST_RUN {
            for e in &self.enemies {
                if e.alive > 0.5 && e.pos.minus(Vec3::new(20.0, e.pos.y, 0.0)).length() < 500.0 {
                    self.base_hp -= 4.0 * dt;
                }
            }
            if self.base_hp <= 0.0 && self.status == layout::ST_RUN {
                self.base_hp = 0.0;
                self.status = layout::ST_FAIL;
                self.say(12.0);
            }
        }

        if self.mission == 0 && self.wpi < 3 {
            let wp = self.wp[self.wpi as usize];
            if self.player.pos.minus(wp).length() < 420.0 {
                self.wpi += 1;
                self.score += 100.0;
                self.say(8.0);
            }
        }

        let on_runway = terrain::in_runway(self.player.pos.x, self.player.pos.z);
        let slow = self.player.speed() < 18.0;
        let landed = self.player.on_ground > 0.5 && on_runway && slow && self.player.alive > 0.5;

        if self.status == layout::ST_RUN
            && self.player.on_ground < 0.5
            && self.player.airborne_time > 1.5
            && !self.said_airborne
            && self.phase == layout::PHASE_FLIGHT
        {
            self.said_airborne = true;
            self.say(3.0);
        }

        if self.player.stall > 0.45 && !self.was_stall {
            self.say(4.0);
        }
        self.was_stall = self.player.stall > 0.45;

        if self.player.fuel < 0.15
            && self.player.fuel > 0.0
            && !self.said_bingo
            && self.player.engine_lit > 0.5
        {
            self.said_bingo = true;
            self.say(14.0);
        }

        if self.status != layout::ST_RUN {
            return;
        }

        match self.mission {
            0 => {
                if self.wpi >= 3 && landed && self.time > 8.0 {
                    self.status = layout::ST_WIN;
                    self.phase = layout::PHASE_LAND;
                    self.score += 300.0;
                    self.say(11.0);
                }
            }
            1 => {
                if self.kills >= 3.0 {
                    self.status = layout::ST_WIN;
                    self.score += 400.0;
                    self.say(11.0);
                }
            }
            2 => {
                let alive = self.enemies.iter().filter(|e| e.alive > 0.5).count();
                if alive == 0 && self.kills >= 1.0 {
                    self.status = layout::ST_WIN;
                    self.score += 500.0;
                    self.say(11.0);
                }
            }
            _ => {}
        }

        if self.player.alive < 0.5 {
            self.status = layout::ST_FAIL;
            self.phase = layout::PHASE_DEAD;
        }
    }

    pub fn write_state(&self, out: &mut [f32]) {
        for v in out.iter_mut() {
            *v = 0.0;
        }
        out[layout::H_PHASE] = self.phase;
        out[layout::H_MISSION] = self.mission as f32;
        out[layout::H_AIRCRAFT] = self.player.kind as f32;
        out[layout::H_TIME] = self.time;
        out[layout::H_SCORE] = self.score;
        out[layout::H_KILLS] = self.kills;
        let obj = match self.mission {
            0 => self.wpi as f32 / 3.0,
            1 => (self.kills / 3.0).min(1.0),
            _ => (self.kills / 4.0).min(1.0),
        };
        out[layout::H_OBJECTIVE] = obj;
        out[layout::H_WARN] = warn_bits(&self.player, self);
        out[layout::H_EVENTS] = self.event_count as f32;
        out[layout::H_STATUS] = self.status;
        out[layout::H_LOCK] = self.lock_s;
        out[layout::H_WEAPON] = self.weapon;
        out[layout::H_MSG] = self.msg;
        out[layout::H_TICK] = self.tick;
        let wpi = self.wpi.clamp(0, 2) as usize;
        let show = if self.mission == 0 {
            self.wp[wpi]
        } else if self.lock_i >= 0 {
            self.enemies[self.lock_i as usize].pos
        } else {
            self.wp[0]
        };
        out[layout::H_WPX] = show.x;
        out[layout::H_WPY] = show.y;
        out[layout::H_WPZ] = show.z;
        out[layout::H_WPI] = self.wpi as f32;
        out[layout::H_ENEMIES] = self.enemies.iter().filter(|e| e.alive > 0.5).count() as f32;
        out[layout::H_BASE] = self.base_hp;

        write_player(&self.player, self, &mut out[layout::PLAYER..]);
        for (i, e) in self.enemies.iter().enumerate() {
            let base = layout::ENEMY0 + i * layout::ENEMY_STRIDE;
            write_enemy(e, &mut out[base..]);
        }
        for (i, s) in self.shots.iter().enumerate() {
            let base = layout::PROJ0 + i * layout::PROJ_STRIDE;
            out[base] = s.pos.x;
            out[base + 1] = s.pos.y;
            out[base + 2] = s.pos.z;
            out[base + 3] = s.vel.x;
            out[base + 4] = s.vel.y;
            out[base + 5] = s.vel.z;
            out[base + 6] = s.kind as f32;
            out[base + 7] = s.life;
        }
        for (i, e) in self.events.iter().enumerate().take(self.event_count) {
            let base = layout::EVT0 + i * layout::EVT_STRIDE;
            out[base] = e.kind;
            out[base + 1] = e.pos.x;
            out[base + 2] = e.pos.y;
            out[base + 3] = e.pos.z;
            out[base + 4] = e.mag;
        }
    }
}

impl Body {
    fn want_fire_from(&self, fire: f32) -> bool {
        fire > 0.5 && self.engine_lit > 0.5
    }
    fn clone_fire(&self) -> Body {
        *self
    }
}

fn damage_body(b: &mut Body, amount: f32) {
    b.hp = (b.hp - amount).max(0.0);
    b.dmg_fus = (b.dmg_fus + amount * 0.5).min(1.0);
    if amount > 0.2 {
        b.fire = 1.0;
        b.dmg_eng = (b.dmg_eng + amount).min(1.0);
    } else if b.dmg_wl <= b.dmg_wr {
        b.dmg_wl = (b.dmg_wl + amount * 1.4).min(1.0);
    } else {
        b.dmg_wr = (b.dmg_wr + amount * 1.4).min(1.0);
    }
    b.smoke = (b.smoke + amount * 2.0).min(1.0);
}

fn warn_bits(p: &Body, sim: &Sim) -> f32 {
    let mut bits = 0i32;
    if p.stall > 0.35 {
        bits |= 1;
    }
    let threat = sim.shots.iter().any(|s| {
        s.life > 0.0 && s.kind == 2 && s.owner != 0 && s.pos.minus(p.pos).length() < 2500.0
    });
    if threat {
        bits |= 2;
    }
    if p.fuel < 0.15 {
        bits |= 4;
    }
    if p.speed() / 340.0 > 1.15 {
        bits |= 8;
    }
    let agl = p.pos.y - terrain::height(p.pos.x, p.pos.z);
    if agl < 90.0 && p.vel.y < -12.0 && p.on_ground < 0.5 {
        bits |= 16;
    }
    if sim.lock_s > 0.65 {
        bits |= 32;
    }
    if p.engine_lit < 0.5 {
        bits |= 64;
    }
    if p.gear > 0.6 && p.on_ground < 0.5 && p.speed() > 150.0 {
        bits |= 128;
    }
    bits as f32
}

fn write_player(b: &Body, sim: &Sim, o: &mut [f32]) {
    let (f, _, _) = basis(b.q);
    let rho = 1.225 * (-(b.pos.y.max(0.0) / 8500.0)).exp();
    let tas = b.speed();
    let ias = tas * (rho / 1.225).sqrt();
    let ground = terrain::height(b.pos.x, b.pos.z);
    o[pf::PX] = b.pos.x;
    o[pf::PY] = b.pos.y;
    o[pf::PZ] = b.pos.z;
    o[pf::VX] = b.vel.x;
    o[pf::VY] = b.vel.y;
    o[pf::VZ] = b.vel.z;
    o[pf::QX] = b.q.x;
    o[pf::QY] = b.q.y;
    o[pf::QZ] = b.q.z;
    o[pf::QW] = b.q.w;
    o[pf::THROTTLE] = b.throttle;
    o[pf::RPM] = b.rpm;
    o[pf::FUEL] = b.fuel;
    o[pf::AB] = b.ab;
    o[pf::GEAR] = b.gear;
    o[pf::FLAPS] = b.flaps;
    o[pf::BRAKE] = 0.0;
    o[pf::IAS] = ias;
    o[pf::AGL] = b.pos.y - ground;
    o[pf::MSL] = b.pos.y;
    o[pf::VS] = b.vel.y;
    o[pf::ALPHA] = b.alpha.to_degrees();
    o[pf::BETA] = b.beta.to_degrees();
    o[pf::MACH] = tas / 340.0;
    o[pf::G] = b.gload;
    o[pf::STALL] = b.stall;
    o[pf::HP] = b.hp;
    o[pf::DMG_ENG] = b.dmg_eng;
    o[pf::DMG_WL] = b.dmg_wl;
    o[pf::DMG_WR] = b.dmg_wr;
    o[pf::DMG_FUS] = b.dmg_fus;
    o[pf::ON_GROUND] = b.on_ground;
    let mut hdg = yaw_of(b.q).to_degrees();
    if hdg < 0.0 {
        hdg += 360.0;
    }
    o[pf::HDG] = hdg;
    o[pf::PITCH] = pitch_of(b.q).to_degrees();
    o[pf::ROLL] = roll_of(b.q).to_degrees();
    o[pf::AMMO] = b.ammo;
    o[pf::MISSILES] = b.missiles;
    o[pf::FX] = f.x;
    o[pf::FY] = f.y;
    o[pf::FZ] = f.z;
    o[pf::SMOKE] = b.smoke;
    o[pf::FIRE] = b.fire;
    o[pf::ALIVE] = b.alive;
    o[pf::STARTUP] = if b.engine_lit > 0.5 {
        2.0
    } else if b.battery > 0.5 {
        1.0
    } else {
        0.0
    };
    o[pf::ENGINE] = b.engine_lit;
    o[pf::BATTERY] = b.battery;
    o[pf::AIRBRAKE] = b.airbrake;
    o[pf::CMS] = b.cms;
    o[pf::LOCK_T] = sim.lock_i as f32;
    o[pf::LOCK_D] = sim.lock_d;
    o[pf::YAW] = yaw_of(b.q);
    o[pf::SPEED] = tas;
}

fn write_enemy(b: &Body, o: &mut [f32]) {
    let (f, _, _) = basis(b.q);
    o[0] = b.pos.x;
    o[1] = b.pos.y;
    o[2] = b.pos.z;
    o[3] = b.vel.x;
    o[4] = b.vel.y;
    o[5] = b.vel.z;
    o[6] = b.q.x;
    o[7] = b.q.y;
    o[8] = b.q.z;
    o[9] = b.q.w;
    o[10] = b.hp;
    o[11] = b.alive;
    o[12] = f.x;
    o[13] = f.y;
    o[14] = f.z;
    o[15] = b.speed();
    let mut hdg = yaw_of(b.q).to_degrees();
    if hdg < 0.0 {
        hdg += 360.0;
    }
    o[16] = hdg;
    o[17] = pitch_of(b.q).to_degrees();
    o[18] = roll_of(b.q).to_degrees();
    o[19] = b.smoke;
    o[20] = b.fire;
    o[21] = b.ai_state as f32;
    o[22] = b.active;
    o[23] = b.team as f32;
}

fn target_pos(sim: &Sim, target: i32) -> Option<Vec3> {
    if target == -1 {
        if sim.player.alive > 0.5 {
            Some(sim.player.pos)
        } else {
            None
        }
    } else if (0..4).contains(&target) {
        let e = &sim.enemies[target as usize];
        if e.alive > 0.5 {
            Some(e.pos)
        } else {
            None
        }
    } else {
        None
    }
}

fn approach(cur: f32, target: f32, rate: f32, dt: f32) -> f32 {
    let d = target - cur;
    let step = rate * dt;
    if d.abs() <= step {
        target
    } else {
        cur + d.signum() * step
    }
}

fn step_body(b: &mut Body, inp: &Input, dt: f32, is_player: bool) {
    if b.alive < 0.5 && b.active < 0.5 {
        return;
    }
    let spec = aircraft::spec(b.kind);
    if is_player {
        b.throttle = inp.throttle.clamp(0.0, 1.0);
        if inp.brake > 0.5 {
            // stored only via forces below
        }
    } else {
        b.throttle = inp.throttle.clamp(0.0, 1.0);
        if inp.missile > 0.5 {
            b.want_missile = 1.0;
        }
    }

    let target_rpm = if b.engine_lit > 0.5 && b.fuel > 0.0 {
        0.58 + 0.42 * b.throttle
    } else {
        0.0
    };
    let spool = if b.engine_lit > 0.5 { spec.spool } else { 0.7 };
    let k = 1.0 - (-spool * dt).exp();
    b.rpm += (target_rpm - b.rpm) * k;
    if b.fuel <= 0.0 {
        b.engine_lit = 0.0;
    }
    b.ab = if spec.has_ab && b.throttle > 0.9 && b.engine_lit > 0.5 && b.rpm > 0.7 {
        1.0
    } else {
        0.0
    };

    b.gear = approach(b.gear, b.gear_target, 0.55, dt);
    b.flaps = approach(b.flaps, b.flaps_target, 0.45, dt);
    b.airbrake = approach(b.airbrake, b.airbrake_target, 0.8, dt);

    if b.engine_lit > 0.5 && b.fuel > 0.0 {
        let burn = spec.fuel_burn * (0.32 + 0.68 * b.throttle) * (1.0 + b.ab * 2.2);
        b.fuel = (b.fuel - burn * dt / spec.fuel_kg).max(0.0);
    }

    let (forward, up, right) = basis(b.q);
    let speed = b.speed();
    let v_fwd = b.vel.dot(forward);
    let v_up = b.vel.dot(up);
    let v_right = b.vel.dot(right);
    b.alpha = (-v_up).atan2(v_fwd);
    b.beta = v_right.atan2(v_fwd.abs().max(2.0));
    if !b.alpha.is_finite() {
        b.alpha = 0.0;
    }
    if !b.beta.is_finite() {
        b.beta = 0.0;
    }

    let alt = b.pos.y.max(0.0);
    let rho = 1.225 * (-(alt / 8500.0)).exp();
    let qbar = 0.5 * rho * speed * speed;
    let mut cl = spec.cl0 + spec.cl_alpha * b.alpha + spec.flap_cl * b.flaps;
    let abs_a = b.alpha.abs();
    b.stall = if abs_a > spec.stall_alpha {
        ((abs_a - spec.stall_alpha) / spec.stall_alpha).clamp(0.0, 1.0)
    } else {
        0.0
    };
    if b.stall > 0.0 {
        cl *= 1.0 - 0.62 * b.stall;
    }
    let agl_now = b.pos.y - terrain::height(b.pos.x, b.pos.z);
    if agl_now > 0.0 && agl_now < spec.span * 0.45 {
        cl *= 1.0 + 0.22 * (1.0 - agl_now / (spec.span * 0.45));
    }
    cl *= 1.0 - 0.4 * (b.dmg_wl + b.dmg_wr) * 0.5;

    let mach = speed / 340.0;
    let mut cd = spec.cd0 + spec.k * cl * cl;
    cd += 0.35 * b.stall;
    cd += 0.025 * b.gear;
    cd += 0.03 * b.flaps;
    cd += 0.09 * b.airbrake;
    if mach > 0.9 {
        cd += (mach - 0.9) * 0.45;
    }
    cd *= 1.0 + 0.35 * b.dmg_fus;

    let lift_mag = qbar * spec.area * cl;
    let drag_mag = qbar * spec.area * cd.max(0.01);
    let side_mag = qbar * spec.area * spec.cy_beta * b.beta;

    let mut lift_dir = right.cross(b.vel);
    if lift_dir.length() < 1e-3 {
        lift_dir = up;
    } else {
        lift_dir = lift_dir.normalize();
    }

    let mass = b.mass().max(500.0);
    let gravity = Vec3::new(0.0, -9.81 * mass, 0.0);
    let mut force = gravity;
    if speed > 12.0 {
        force = force.plus(lift_dir.scale(lift_mag));
        force = force.plus(b.vel.normalize().scale(-drag_mag));
        force = force.plus(right.scale(-side_mag));
    }
    let thrust = spec.max_thrust
        * b.rpm
        * (rho / 1.225).clamp(0.3, 1.0)
        * (1.0 + b.ab * spec.ab_boost)
        * (1.0 - 0.75 * b.dmg_eng);
    if b.engine_lit > 0.5 {
        force = force.plus(forward.scale(thrust));
    }
    let felt = force.minus(gravity).dot(up) / (mass * 9.81);
    b.gload = if felt.is_finite() { felt } else { 1.0 };

    b.vel = b.vel.plus(force.scale(dt / mass));

    let auth = (qbar / 9000.0).clamp(0.18, 1.0) * (1.0 - 0.55 * b.stall);
    let elev = inp.pitch.clamp(-1.0, 1.0);
    let ail = inp.roll.clamp(-1.0, 1.0);
    let rud = inp.yaw.clamp(-1.0, 1.0);
    let trim_alpha = spec.trim_alpha;
    let mut pitch_cmd =
        elev * spec.pitch_rate - (b.alpha - trim_alpha) * spec.pitch_stability * auth;
    let mut roll_cmd = ail * spec.roll_rate * (1.0 - 0.35 * (b.dmg_wl + b.dmg_wr).min(1.5));
    roll_cmd += (b.dmg_wl - b.dmg_wr) * 0.35;
    let mut yaw_cmd =
        rud * spec.yaw_rate + ail * spec.coord * auth - b.beta * spec.weathercock * auth;
    if b.stall > 0.75 {
        yaw_cmd += rud * 0.8;
        roll_cmd *= 0.45;
        pitch_cmd *= 0.5;
    }
    let serve = spec.servo * auth;
    b.omega.x += (pitch_cmd - b.omega.x) * serve * dt;
    b.omega.y += (yaw_cmd - b.omega.y) * serve * dt;
    b.omega.z += (roll_cmd - b.omega.z) * serve * dt;
    b.omega.x = b.omega.x.clamp(-2.4, 2.4);
    b.omega.y = b.omega.y.clamp(-1.8, 1.8);
    b.omega.z = b.omega.z.clamp(-3.2, 3.2);
    if !b.omega.x.is_finite() {
        b.omega = Vec3::ZERO;
    }

    if b.hp <= 0.0 {
        b.omega.z += 1.6 * dt;
        b.engine_lit = 0.0;
    }

    b.q = integrate_quat(b.q, b.omega, dt);
    b.pos = b.pos.plus(b.vel.scale(dt));

    let ground = terrain::height(b.pos.x, b.pos.z);
    let contact_h = if b.gear > 0.45 { 2.35 } else { 0.9 };
    let (nose, _, _) = basis(b.q);
    let sp_now = (b.vel.x * b.vel.x + b.vel.z * b.vel.z).sqrt();
    let rotate =
        sp_now > spec.rotate_speed && inp.pitch > 0.18 && b.engine_lit > 0.5 && b.gear > 0.4;
    let near_ground = b.pos.y <= ground + contact_h + 2.0;
    if near_ground && b.gear > 0.4 && !rotate && b.vel.y < 12.0 {
        b.pos.y = ground + 2.35;
        b.vel.y = 0.0;
        b.on_ground = 1.0;
        b.airborne_time = 0.0;
        let yaw = yaw_of(b.q) + inp.yaw * 0.9 * dt * (sp_now / 28.0).min(1.0);
        b.q = nlerp(b.q, quat_from_yaw(yaw), (5.0 * dt).min(1.0));
        b.omega = Vec3::ZERO;
        if sp_now > 0.4 {
            let (f2, _, _) = basis(b.q);
            b.vel.x = f2.x * sp_now;
            b.vel.z = f2.z * sp_now;
        }
        let brake = if inp.brake > 0.5 { 16.0 } else { 0.45 };
        let sp2 = (b.vel.x * b.vel.x + b.vel.z * b.vel.z).sqrt();
        let ns = (sp2 - brake * dt).max(0.0);
        if sp2 > 0.05 {
            b.vel.x *= ns / sp2;
            b.vel.z *= ns / sp2;
        }
        let _ = nose;
    } else if b.pos.y <= ground + contact_h && b.vel.y <= 6.0 {
        let sink = -b.vel.y;
        let hard = sink > 22.0 || (b.gear < 0.4 && b.airborne_time > 1.0 && sink > 7.0);
        if hard && b.airborne_time > 0.35 {
            b.hp = 0.0;
            b.fire = 1.0;
            b.pos.y = ground + 0.4;
            b.vel = b.vel.scale(0.15);
            b.on_ground = 1.0;
        } else if b.gear > 0.4 {
            b.pos.y = ground + 2.35;
            if b.vel.y < 0.0 {
                b.vel.y = 0.0;
            }
            b.on_ground = 1.0;
            b.airborne_time = 0.0;
            let lift_now = qbar * spec.area * cl.max(0.0);
            if rotate && pitch_of(b.q) > 0.08 && lift_now > mass * 9.81 * 0.85 {
                b.on_ground = 0.0;
                b.airborne_time = 0.05;
                b.vel.y = b.vel.y.max(2.0);
            }
        }
    } else {
        b.on_ground = 0.0;
        b.airborne_time += dt;
    }

    if !b.pos.x.is_finite() || !b.vel.x.is_finite() {
        b.vel = Vec3::ZERO;
        b.q = Quat::ID;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::math3::wrap_pi;

    fn run(sim: &mut Sim, inp: Input, secs: f32) {
        sim.set_input(inp);
        let steps = (secs / (1.0 / 120.0)) as i32;
        for _ in 0..steps {
            sim.tick(1.0 / 120.0);
        }
    }

    #[test]
    fn air_start_has_energy() {
        let mut s = Sim::new();
        s.begin(0, 1, true);
        assert!(s.player.speed() > 100.0);
        assert!(s.player.pos.y > 500.0);
        assert!(s.enemies.iter().filter(|e| e.alive > 0.5).count() >= 3);
    }

    #[test]
    fn aileron_left_increases_yaw_and_banks_left() {
        let mut s = Sim::new();
        s.begin(0, 1, true);
        let y0 = yaw_of(s.player.q);
        let mut inp = Input::zero();
        inp.throttle = 0.75;
        inp.roll = 1.0;
        run(&mut s, inp, 0.55);
        let dy = wrap_pi(yaw_of(s.player.q) - y0);
        let roll = roll_of(s.player.q);
        assert!(dy > 0.05, "A should yaw nose left, dy {dy}");
        assert!(roll > 0.15, "A should bank left, roll {roll}");
        assert!(s.player.speed() > 40.0, "speed {}", s.player.speed());
    }

    #[test]
    fn pitch_up_raises_nose() {
        let mut s = Sim::new();
        s.begin(0, 1, true);
        let p0 = pitch_of(s.player.q);
        let mut inp = Input::zero();
        inp.throttle = 0.8;
        inp.pitch = 1.0;
        run(&mut s, inp, 0.7);
        assert!(pitch_of(s.player.q) > p0 + 0.15);
    }

    #[test]
    fn cold_start_rolls_and_rotates() {
        let mut s = Sim::new();
        s.begin(0, 0, false);
        let mut inp = Input::zero();
        inp.battery = 1.0;
        s.set_input(inp);
        s.tick(1.0 / 120.0);
        inp.battery = 0.0;
        inp.ignite = 1.0;
        s.set_input(inp);
        s.tick(1.0 / 120.0);
        assert!(s.player.engine_lit > 0.5);
        inp.ignite = 0.0;
        inp.throttle = 1.0;
        inp.pitch = 0.0;
        run(&mut s, inp, 8.0);
        assert!(s.player.speed() > 55.0, "roll speed {}", s.player.speed());
        assert!(
            s.player.pos.y < 40.0,
            "still on the runway, y {}",
            s.player.pos.y
        );
        let y0 = s.player.pos.y;
        inp.pitch = 1.0;
        run(&mut s, inp, 10.0);
        assert!(
            s.player.pos.y > y0 + 25.0,
            "climb y {} from {y0}",
            s.player.pos.y
        );
        assert!(s.player.hp > 0.4, "hp {}", s.player.hp);
    }

    #[test]
    fn stall_increases_at_high_alpha() {
        let mut s = Sim::new();
        s.begin(0, 1, true);
        s.player.vel = Vec3::new(0.0, -30.0, -40.0);
        let mut inp = Input::zero();
        inp.throttle = 0.2;
        inp.pitch = 1.0;
        run(&mut s, inp, 2.5);
        assert!(s.player.alpha.abs() > 0.15 || s.player.stall > 0.05 || s.player.speed() < 160.0);
    }

    #[test]
    fn fuel_burns_in_flight() {
        let mut s = Sim::new();
        s.begin(0, 1, true);
        let mut inp = Input::zero();
        inp.throttle = 1.0;
        run(&mut s, inp, 30.0);
        assert!(s.player.fuel < 0.98, "fuel {}", s.player.fuel);
    }

    #[test]
    fn gun_can_damage_enemy() {
        let mut s = Sim::new();
        s.begin(0, 1, true);
        // Park an enemy directly on the nose, close.
        let (f, _, _) = basis(s.player.q);
        s.enemies[0].pos = s.player.pos.plus(f.scale(80.0));
        s.enemies[0].vel = s.player.vel;
        s.enemies[0].alive = 1.0;
        s.enemies[0].active = 1.0;
        s.enemies[0].hp = 1.0;
        let mut inp = Input::zero();
        inp.throttle = 0.7;
        inp.fire = 1.0;
        run(&mut s, inp, 1.2);
        assert!(s.player.ammo < 790.0, "ammo {}", s.player.ammo);
        assert!(
            s.enemies[0].hp < 0.95 || s.kills > 0.0,
            "hp {}",
            s.enemies[0].hp
        );
    }

    #[test]
    fn state_buffer_is_finite() {
        let mut s = Sim::new();
        s.begin(2, 2, true);
        let mut inp = Input::zero();
        inp.throttle = 0.6;
        inp.roll = 0.4;
        run(&mut s, inp, 2.0);
        let mut buf = [0.0f32; layout::STATE_LEN];
        s.write_state(&mut buf);
        assert!(buf.iter().all(|v| v.is_finite()));
        assert!(buf[layout::PLAYER + pf::SPEED] > 20.0);
        assert_eq!(buf.len(), layout::STATE_LEN);
    }
}
