// Node's reference pilot for one Daily Sky spot and real wind, to compare with
// the number the game shows (they should match on every device).
//   node scripts/sim/sky-ref-check.mjs "Pokhara" 0.5 260
import { setGround } from '../../src/environment/world.js';
import { flyReference } from '../../src/flight/pilot.js';
import { SKY_SPOTS, SKY_METRES_PER_UNIT } from '../../src/journey/skySpots.js';
import { normDeg } from '../../src/environment/geo.js';
import { nodeGround } from './realCourse.mjs';

const [name, speedS, fromS] = process.argv.slice(2);
const s = SKY_SPOTS.find((x) => x.name.toLowerCase().includes((name || '').toLowerCase()));
const speed = Math.round(Math.min(12, +speedS) * 10) / 10;
const dirDeg = Math.round(normDeg(((+fromS + 180) % 360) - s.bearing)); // as main.js relWind
const r = (dirDeg * Math.PI) / 180;
setGround(await nodeGround({ lat: s.lat, lon: s.lon, bearing: s.bearing, metresPerUnit: SKY_METRES_PER_UNIT }), null);
const f = flyReference({ wind: { speed, dirDeg, x: speed * Math.sin(r), z: -speed * Math.cos(r) } });
console.log(`${s.name}: reference ${(f.dist * SKY_METRES_PER_UNIT / 1000).toFixed(3)} km in ${f.time.toFixed(1)} s`);
