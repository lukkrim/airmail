// Do the Daily Sky spots fly well? Builds every spot's course the way the game
// does (true scale, no live clouds or rain), flies hands-off and the reference
// pilot on the same set of winds, and flags spots that look dull or broken.
//   node scripts/sim/sky-spots.mjs            all spots
//   node scripts/sim/sky-spots.mjs Banff      spots whose name contains "Banff"
import { setGround, THERMALS, BUILDINGS, groundInfo } from '../../src/environment/world.js';
import { flyReference } from '../../src/flight/pilot.js';
import { mulberry32 } from '../../src/core/noise.js';
import { SKY_SPOTS, SKY_METRES_PER_UNIT } from '../../src/journey/skySpots.js';
import { nodeGround } from './realCourse.mjs';

const KM = SKY_METRES_PER_UNIT / 1000;
const rng = mulberry32(11);
const N = 12;
const winds = [];
for (let i = 0; i < N; i++) {
  const speed = Math.min(12, -Math.log(1 - rng()) * 3.5);
  const dir = rng() * 360 - 180;
  const r = (dir * Math.PI) / 180;
  winds.push({ speed, dirDeg: dir, x: speed * Math.sin(r), z: -speed * Math.cos(r) });
}
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;

const only = process.argv[2];
const spots = only ? SKY_SPOTS.filter((s) => s.name.toLowerCase().includes(only.toLowerCase())) : SKY_SPOTS;
console.log(`${spots.length} spots, ${N} winds each, glider; distances in km at ${SKY_METRES_PER_UNIT} m a unit\n`);
console.log(`${'spot'.padEnd(30)} sea  relief therm  hands-off  reference (min–max)  ref/hands  flags`);

const rows = [];
for (const s of spots) {
  let g;
  try {
    g = await nodeGround({ lat: s.lat, lon: s.lon, bearing: s.bearing, metresPerUnit: SKY_METRES_PER_UNIT, name: s.name });
    setGround(g, null);
  } catch (err) {
    console.log(`${s.name.padEnd(30)} FAILED: ${err.message}`);
    rows.push({ s, failed: true });
    continue;
  }
  const info = groundInfo();
  const hands = winds.map((w) => flyReference({ wind: w, pilot: 'handsOff' }).dist * KM);
  const ref = winds.map((w) => flyReference({ wind: w }).dist * KM);
  const r = {
    s, sea: info.seaShare, relief: info.relief, thermals: THERMALS.length, towers: BUILDINGS.filter((b) => b.kind === 'city').length,
    hands: mean(hands), ref: mean(ref), refMin: Math.min(...ref), refMax: Math.max(...ref)
  };
  rows.push(r);
  console.log(`${s.name.padEnd(30)} ${(r.sea * 100).toFixed(0).padStart(3)}% ${String(Math.round(r.relief)).padStart(6)} ${String(r.thermals).padStart(5)} ${r.hands.toFixed(1).padStart(9)} ${r.ref.toFixed(1).padStart(10)} (${r.refMin.toFixed(1)}–${r.refMax.toFixed(1)}) ${(r.ref / r.hands).toFixed(2).padStart(9)}`);
}

// Flags, judged against the other spots
const ok = rows.filter((r) => !r.failed);
const med = [...ok.map((r) => r.ref)].sort((a, b) => a - b)[Math.floor(ok.length / 2)];
console.log(`\nmedian reference flight ${med.toFixed(1)} km`);
for (const r of rows) {
  const f = [];
  if (r.failed) f.push('course failed to build');
  else {
    if (r.ref / r.hands < 1.15) f.push('little lift (reference barely beats hands-off)');
    if (r.ref < med * 0.5) f.push('short (under half the median)');
    if (r.ref > med * 2.2) f.push('very long (over 2.2× the median)');
    if (r.refMin < 1) f.push('some winds end almost at once');
    if (r.sea > 0.75) f.push('mostly sea');
    if (r.thermals < 2) f.push('fewer than 2 thermals');
  }
  if (f.length) console.log(`  ${r.s.name}: ${f.join('; ')}`);
}
