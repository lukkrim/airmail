// The reference pilot: a steady, competent flyer that sets a yardstick for a
// course. It glides near best speed, steers for the nearest thermal ahead
// that it can reach over the terrain, circles in it until it's well up, then
// moves on. It doesn't use ridges on purpose or dodge rain, so a skilled
// player can beat it.
// Used by the Daily Sky's reference score in the game and by the Node checks
// in scripts/sim/, so both always agree. It reads the current course from
// world.js (call setGround first).
import * as THREE from 'three';
import { CONFIG } from '../core/config.js';
import { groundHeight, verticalAir, buildingHit, LAUNCH, SEA_LEVEL, THERMALS, thermalCenter } from '../environment/world.js';
import { Plane } from './plane.js';

const c = { x: 0, z: 0 };

// Can it glide from (x, y, z) to (tx, tz) and arrive with height to spare,
// clearing the ground all the way? A careful glide: 80% of the glide ratio.
function reachable(x, y, z, tx, tz, glide) {
  const d = Math.hypot(tx - x, tz - z);
  for (let i = 1; i <= 8; i++) {
    const k = i / 8;
    const h = y - (d * k) / glide;
    if (h - groundHeight(x + (tx - x) * k, z + (tz - z) * k) < (i === 8 ? 12 : 8)) return false;
  }
  return true;
}

/** One step of the reference pilot's controls. mem: { used: Set, circling: s, pick: s }. */
export function referenceInput(p, wind, mem, step) {
  const input = { climb: p.V > p.f.bestSpeed * 1.05, dive: false, steer: 0 };
  // every 0.1 s, pick the nearest thermal ahead it can still reach
  mem.pick = (mem.pick || 0) - step;
  if (mem.pick <= 0) {
    mem.pick = 0.1;
    mem.target = null;
    let bestD = Infinity;
    for (const th of THERMALS) {
      if (mem.used.has(th)) continue;
      thermalCenter(th, p.pos.y, wind, c);
      const dz = c.z - p.pos.z;
      if (dz > 40) continue; // behind
      const d = Math.hypot(c.x - p.pos.x, dz);
      if (d > CONFIG.lift.thermalRadius && !reachable(p.pos.x, p.pos.y, p.pos.z, c.x, c.z, p.f.glideRatio * 0.8)) continue;
      if (d < bestD) { bestD = d; mem.target = th; }
    }
  }
  const th = mem.target && !mem.used.has(mem.target) ? mem.target : null;
  let d = Infinity;
  if (th) {
    thermalCenter(th, p.pos.y, wind, c);
    d = Math.hypot(c.x - p.pos.x, c.z - p.pos.z);
  }
  if (th && (d < CONFIG.lift.thermalRadius * 0.6 || (mem.circling && d < CONFIG.lift.thermalRadius))) {
    input.steer = 1;
    mem.circling = (mem.circling || 0) + step;
    if (p.pos.y - th.base > CONFIG.lift.thermalTop * 0.55 || mem.circling > 45) { mem.used.add(th); mem.circling = 0; mem.pick = 0; }
    return input;
  }
  mem.circling = 0;
  const want = th ? Math.atan2(c.x - p.pos.x, -(c.z - p.pos.z)) : 0;
  const diff = Math.atan2(Math.sin(want - p.heading), Math.cos(want - p.heading));
  input.steer = Math.abs(diff) > 0.08 ? Math.sign(diff) : 0;
  return input;
}

const handsOff = () => ({ climb: false, dive: false, steer: 0 });

/**
 * Flies one throw over the current course with the game's own physics and
 * landing rules. wind: { speed, dirDeg, x, z } as in the game.
 * Returns { dist, forward, time, maxAgl } in game units and seconds; dist is
 * measured like the player's (straight-line from the throw).
 */
export function flyReference({ fold = 'glider', wind, pilot = 'reference', step = 1 / 120, maxTime = 600 }) {
  const plane = new Plane();
  const start = new THREE.Vector3(LAUNCH.x, groundHeight(LAUNCH.x, LAUNCH.z) + CONFIG.launch.heightAboveGround, LAUNCH.z);
  plane.reset(fold, start);
  const air = (x, y, z) => verticalAir(x, y, z, wind);
  const mem = { used: new Set(), circling: 0, pick: 0, target: null };
  const control = pilot === 'handsOff' ? handsOff : referenceInput;
  let t = 0, maxAgl = 0;
  while (t < maxTime) {
    plane.step(step, control(plane, wind, mem, step), wind, air);
    t += step;
    const p = plane.pos, g = groundHeight(p.x, p.z);
    maxAgl = Math.max(maxAgl, p.y - Math.max(SEA_LEVEL, g));
    if ((g < SEA_LEVEL && p.y <= SEA_LEVEL + 0.2) || (g >= SEA_LEVEL && p.y <= g + 0.3) || buildingHit(p.x, p.y, p.z)) break;
  }
  const p = plane.pos;
  return { dist: Math.hypot(p.x - start.x, p.z - start.z), forward: start.z - p.z, time: t, maxAgl };
}
