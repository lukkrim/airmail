// Coastlines and country shapes (Natural Earth 1:50m via world-atlas), bundled
// locally. The map is big (about 740 KB), and nothing needs it to open the
// desk or fly practice, so it's loaded on its own once the desk is up
// (loadLand). Until then LAND, COUNTRIES and BORDERS are null, isLand answers
// true and countryAt null; everything that draws or uses countries waits for
// loadLand() first.
import { geoContains } from 'd3-geo';
import { feature, mesh } from 'topojson-client';

export let LAND = null;
export let COUNTRIES = null;
export let BORDERS = null;

let job = null;
/** Loads the country map once. Resolves when LAND, COUNTRIES and BORDERS are set. */
export function loadLand() {
  job ||= import('world-atlas/countries-50m.json').then((m) => {
    const world = m.default || m;
    LAND = feature(world, world.objects.land);
    COUNTRIES = feature(world, world.objects.countries);
    BORDERS = mesh(world, world.objects.countries, (a, b) => a !== b);
  });
  job.catch(() => { job = null; }); // try again next time (offline before it was saved)
  return job;
}
export const landReady = () => !!LAND;

export const isLand = (p) => (LAND ? geoContains(LAND, [p.lon, p.lat]) : true);

export function countryAt(p) {
  if (!COUNTRIES) return null;
  for (const f of COUNTRIES.features) {
    if (geoContains(f, [p.lon, p.lat])) return f.properties.name;
  }
  return null;
}
