// Marks that show where the air rises and sinks, so the lift rules can be
// read from a distance instead of only from the climb meter:
// - rain shafts: a slanted column of falling streaks under each rain cloud
//   (rain sink is there);
// - thermal birds: dark birds circling up inside each thermal, the way hawks
//   and gliders mark a thermal in real life;
// - ridge caps: small flat clouds over the ridges that are giving lift in the
//   current wind (they move when the wind or the aim changes).
// Looks only: none of them touch the plane or the score.
import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { mulberry32 } from '../core/noise.js';
import { THERMALS, RAIN_CLOUDS, SEA_LEVEL, NEAR, LAUNCH, groundHeight, thermalCenter, verticalAir } from './world.js';
import { birdGeometry, birdMaterial } from './birds.js';

const SMALL = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

// ---------- rain shafts ----------
let streakTex = null, fadeTex = null;
function rainTextures() {
  if (streakTex) return [streakTex, fadeTex];
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  const rng = mulberry32(31);
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(rng() * 64), y = rng() * 256, len = 18 + rng() * 50;
    g.fillStyle = `rgba(205,215,232,${0.45 + rng() * 0.5})`;
    g.fillRect(x, y, 1 + (rng() < 0.3 ? 1 : 0), len);
    if (y + len > 256) g.fillRect(x, y - 256, 1, len); // wrap, so it tiles
  }
  streakTex = new THREE.CanvasTexture(c);
  streakTex.wrapS = streakTex.wrapT = THREE.RepeatWrapping;
  streakTex.colorSpace = THREE.SRGBColorSpace;
  // fades out towards the ground and at the top, where it meets the cloud
  const f = document.createElement('canvas');
  f.width = 4; f.height = 64;
  const fg = f.getContext('2d');
  const grad = fg.createLinearGradient(0, 64, 0, 0);
  grad.addColorStop(0, '#000'); grad.addColorStop(0.25, '#888'); grad.addColorStop(0.55, '#fff'); grad.addColorStop(0.82, '#fff'); grad.addColorStop(1, '#000');
  fg.fillStyle = grad;
  fg.fillRect(0, 0, 4, 64);
  fadeTex = new THREE.CanvasTexture(f);
  return [streakTex, fadeTex];
}

export class RainShafts {
  constructor(root) {
    const [map, alphaMap] = rainTextures();
    this.map = map.clone();
    this.map.repeat.set(5, 2);
    this.map.needsUpdate = true;
    this.mat = new THREE.MeshBasicMaterial({
      color: '#a9b6cc', map: this.map, alphaMap, transparent: true, opacity: 0.85,
      depthWrite: false, side: THREE.DoubleSide, fog: true
    });
    this.shafts = RAIN_CLOUDS.map((rc) => {
      const ground = Math.max(SEA_LEVEL, groundHeight(rc.x, rc.z));
      const top = rc.base - 12; // just under the cloud's lowest puffs (it can't hide inside them)
      const h = top - ground + 20; // down to just under the ground
      const r = CONFIG.lift.rainRadius * 0.75;
      const geo = new THREE.CylinderGeometry(r * 0.9, r * 1.1, h, 20, 1, true);
      geo.translate(0, -h / 2, 0); // hangs down from the cloud: the pivot is at the top
      const m = new THREE.Mesh(geo, this.mat);
      m.position.set(rc.x, top, rc.z);
      m.rotation.order = 'YXZ';
      m.renderOrder = 1;
      m.frustumCulled = false;
      m.name = 'rainShaft';
      root.add(m);
      return { m, rc, h };
    });
  }

  update(dt, wind) {
    this.map.offset.y += dt * 1.6; // streaks fall
    // the shaft leans downwind (rain falls through moving air); pivot at the
    // cloud, so the foot swings and the top stays under the cloud
    const lean = Math.min(0.5, Math.hypot(wind.x, wind.z) / 22);
    const dir = Math.atan2(wind.x, wind.z);
    for (const s of this.shafts) {
      s.m.rotation.y = dir;
      s.m.rotation.x = -lean;
    }
  }
}

// ---------- thermal birds ----------
export class ThermalBirds {
  constructor(root) {
    const per = SMALL ? 2 : 3;
    const rng = mulberry32(919);
    const L = CONFIG.lift;
    this.birds = [];
    THERMALS.forEach((th) => {
      if (th.kind === 'sea') return; // over open sea: gulls elsewhere, no hawks
      for (let i = 0; i < per; i++) {
        this.birds.push({
          th, a: rng() * Math.PI * 2, r: L.thermalRadius * (0.35 + rng() * 0.25),
          h: 30 + rng() * L.thermalTop * 0.55, w: 0.32 + rng() * 0.12
        });
      }
    });
    this.mesh = new THREE.InstancedMesh(birdGeometry(), birdMaterial(), Math.max(1, this.birds.length));
    this.mesh.count = this.birds.length;
    this.mesh.frustumCulled = false;
    this.mesh.name = 'thermalBirds';
    const col = new THREE.Color('#2a2622');
    for (let i = 0; i < this.birds.length; i++) this.mesh.setColorAt(i, col);
    root.add(this.mesh);
    this.m4 = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler(0, 0, 0, 'YXZ');
    this.v = new THREE.Vector3();
    this.s = new THREE.Vector3(4.2, 4.2, 4.2); // big enough to read as birds at a few hundred units
    this.c = { x: 0, z: 0 };
  }

  update(dt, wind) {
    const L = CONFIG.lift;
    this.birds.forEach((b, i) => {
      // they climb with the thermal, then start again at the bottom
      b.h += (1.2 + L.thermalStrength * b.th.mul * 0.35) * dt;
      if (b.h > L.thermalTop * 0.7) b.h = 30;
      b.a += b.w * dt;
      const y = b.th.base + b.h;
      thermalCenter(b.th, y, wind, this.c);
      const x = this.c.x + Math.cos(b.a) * b.r, z = this.c.z + Math.sin(b.a) * b.r;
      this.e.set(0, Math.atan2(-Math.sin(b.a), Math.cos(b.a)), -0.45);
      this.q.setFromEuler(this.e);
      this.m4.compose(this.v.set(x, y, z), this.q, this.s);
      this.mesh.setMatrixAt(i, this.m4);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------- ridge caps ----------
export class RidgeCaps {
  /** clouds: the Clouds instance (for the puff look). */
  constructor(root, clouds) {
    const n = SMALL ? 5 : 8;
    this.caps = [];
    for (let i = 0; i < n; i++) {
      const c = clouds.make(20);
      c.scale.set(2.0, 0.5, 2.0); // a flat cap, not a puffy cumulus
      c.visible = false;
      this.caps.push(c);
    }
    this.key = '';
    this.parts = { thermal: 0, ridge: 0, rain: 0 };
  }

  // Finds the ridges giving the most lift in this wind (sampled on a grid
  // along the course) and sits a small cap cloud above each.
  place(wind) {
    const spots = [];
    if (wind.speed > 1.5) {
      const p = this.parts;
      for (let z = 100; z >= -3800; z -= 50) {
        for (let x = -900; x <= 900; x += 50) {
          if (x < NEAR.minX || x > NEAR.maxX || z < NEAR.minZ || z > NEAR.maxZ) continue;
          if (Math.hypot(x - LAUNCH.x, z - LAUNCH.z) < 260) continue; // not in the throw's face
          const g = groundHeight(x, z);
          if (g < SEA_LEVEL + 4) continue;
          verticalAir(x, g + 10, z, wind, p);
          if (p.ridge > 1.2) spots.push({ x, z, g, lift: p.ridge });
        }
      }
      spots.sort((a, b) => b.lift - a.lift);
    }
    const chosen = [];
    for (const s of spots) {
      if (chosen.length >= this.caps.length) break;
      if (chosen.every((c) => Math.hypot(c.x - s.x, c.z - s.z) > 320)) chosen.push(s);
    }
    this.caps.forEach((c, i) => {
      const s = chosen[i];
      c.visible = !!s;
      if (s) c.position.set(s.x, s.g + 32, s.z);
    });
    return chosen.length;
  }

  update(wind) {
    const key = `${Math.round(wind.speed * 2)}/${Math.round(wind.dirDeg / 10)}`;
    if (key !== this.key) {
      this.key = key;
      this.place(wind);
    }
  }
}
