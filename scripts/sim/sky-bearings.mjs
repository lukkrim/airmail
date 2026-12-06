// Tries other throw directions for a Daily Sky spot and ranks them, to fix a
// spot the check (sky-spots.mjs) flags.  node scripts/sim/sky-bearings.mjs "Isle of Skye"
import { setGround, THERMALS, groundInfo } from '../../src/environment/world.js';
import { flyReference } from '../../src/flight/pilot.js';
import { mulberry32 } from '../../src/core/noise.js';
import { SKY_SPOTS, SKY_METRES_PER_UNIT } from '../../src/journey/skySpots.js';
import { nodeGround } from './realCourse.mjs';

const KM = SKY_METRES_PER_UNIT / 1000;
const rng = mulberry32(11);
const winds = [];
for (let i = 0; i < 12; i++) {
  const speed = Math.min(12, -Math.log(1 - rng()) * 3.5);
  const dir = rng() * 360 - 180, r = (dir * Math.PI) / 180;
  winds.push({ speed, dirDeg: dir, x: speed * Math.sin(r), z: -speed * Math.cos(r) });
}
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const s = SKY_SPOTS.find((x) => x.name.toLowerCase().includes((process.argv[2] || '').toLowerCase()));
if (!s) { console.log('no such spot'); process.exit(1); }
console.log(`${s.name}, now ${s.bearing}°`);
for (let b = 0; b < 360; b += 30) {
  const bearing = (s.bearing + b) % 360;
  try {
    setGround(await nodeGround({ lat: s.lat, lon: s.lon, bearing, metresPerUnit: SKY_METRES_PER_UNIT }), null);
  } catch (err) { console.log(`${bearing}° failed`); continue; }
  const hands = mean(winds.map((w) => flyReference({ wind: w, pilot: 'handsOff' }).dist * KM));
  const ref = winds.map((w) => flyReference({ wind: w }).dist * KM);
  console.log(`${String(bearing).padStart(3)}°  sea ${(groundInfo().seaShare * 100).toFixed(0).padStart(3)}%  hands-off ${hands.toFixed(1).padStart(5)}  reference ${mean(ref).toFixed(1).padStart(5)} (min ${Math.min(...ref).toFixed(1)})  ratio ${(mean(ref) / hands).toFixed(2)}`);
}
