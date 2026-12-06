// Daily Sky: one shared throw a day, apart from the letter. Everyone on the same
// date gets the same real place, the same land at true scale and the same wind
// (the real wind there at midnight UTC the night before, rounded), and one
// attempt. There's no server yet, so results stay on this device; the share
// card and text carry the comparison between friends.
import { todayKey } from './journey.js';
import { fetchWindAtHour, standInWind } from '../environment/weather.js';
import { SKY_SPOTS, SKY_METRES_PER_UNIT } from './skySpots.js';

const KEY = 'airmail.sky.v1';
const FIRST = Date.UTC(2026, 11, 5); // the date of Daily Sky #1
const KEEP_DAYS = 400;               // results older than this are dropped
export { SKY_METRES_PER_UNIT };

// Days are counted on the player's own calendar, like the letter's flights.
const utcOf = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
export const skyNumber = (d = new Date()) => Math.floor((utcOf(d) - FIRST) / 86400000) + 1;

// A fixed shuffle of the spots for each pass through the list, so no spot
// repeats until every one has had its day.
function shuffled(cycle) {
  let s = (cycle * 2654435761 + 977) >>> 0;
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const idx = SKY_SPOTS.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

// The sun's height at noon (degrees), roughly: far-north spots in December
// (and far-south ones in June) sit in twilight all day, so they skip a turn.
function noonSun(lat, d) {
  const doy = (utcOf(d) - Date.UTC(d.getFullYear(), 0, 0)) / 86400000;
  const decl = -23.44 * Math.cos((2 * Math.PI * (doy + 10)) / 365);
  return 90 - Math.abs(lat - decl);
}

/** Today's Daily Sky: { n, date, name, country, lat, lon, bearing }. */
export function skyFor(d = new Date()) {
  const n = skyNumber(d);
  const L = SKY_SPOTS.length;
  const i = (((n - 1) % L) + L) % L;
  const order = shuffled(Math.floor((n - 1) / L));
  let spot = SKY_SPOTS[order[i]];
  // a spot in twilight swaps with one half a list away, so the next days don't repeat it
  const half = Math.floor(L / 2);
  for (let k = 0; k < L && noonSun(spot.lat, d) < 8; k++) spot = SKY_SPOTS[order[(i + half + k) % L]];
  return { n, date: todayKey(d), ...spot };
}

/**
 * The clock the sky is drawn at: early afternoon at the spot, whatever the
 * time is for the player, so nobody gets a night flight. Looks only.
 */
export function skyClock(sky) {
  const [y, m, d] = sky.date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 13) - (sky.lon / 15) * 3600000);
}

// ---------- saved state ----------
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
    return { results: s.results || {}, wind: s.wind || null };
  } catch {
    return { results: {}, wind: null };
  }
}
let saved = load();
function store() {
  const cut = todayKey(new Date(Date.now() - KEEP_DAYS * 86400000));
  for (const k of Object.keys(saved.results)) if (k < cut) delete saved.results[k];
  try { localStorage.setItem(KEY, JSON.stringify(saved)); return true; } catch { return false; }
}

/**
 * Today's wind for the Daily Sky, the same for everyone: the real wind at the
 * spot at 00:00 UTC on the night before, rounded to 0.5 m/s and 5°. Without
 * the weather service it's the light stand-in wind for that place and day,
 * which is also the same for everyone.
 */
export async function skyWind(sky) {
  if (saved.wind && saved.wind.date === sky.date && saved.wind.spot === sky.name) return saved.wind.wind;
  const [y, m, d] = sky.date.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d) - 86400000).toISOString().slice(0, 10);
  let w;
  try {
    w = await fetchWindAtHour(sky, `${prev}T00:00`);
  } catch {
    w = standInWind(sky, new Date(Date.UTC(y, m - 1, d, 12)));
  }
  w = { speed: Math.round(w.speed * 2) / 2, fromDeg: (Math.round(w.fromDeg / 5) * 5) % 360, source: w.source };
  if (w.source !== 'stand-in') {
    saved.wind = { date: sky.date, spot: sky.name, wind: w };
    store();
  }
  return w;
}

/** Today's result, or null if today's throw hasn't happened. */
export function skyResult(date = todayKey()) {
  return saved.results[date] || null;
}

/** The throw is in the air: it counts from now, even if the page closes. */
export function beginSkyFlight(sky, { fold, aim }) {
  saved.results[sky.date] = {
    n: sky.n, name: sky.name, country: sky.country, fold, aim,
    km: 0, time: 0, maxAgl: 0, profile: [], done: false
  };
  return store();
}

/** Progress during the flight, so closing the page keeps what was flown. */
export function updateSkyFlight(date, part) {
  const r = saved.results[date];
  if (!r || r.done) return;
  Object.assign(r, part);
  store();
}

export function finishSkyFlight(date, part) {
  const r = saved.results[date];
  if (!r) return null;
  Object.assign(r, part, { done: true });
  store();
  return r;
}

/** The reference pilot's distance for a date's Daily Sky (km), once worked out. */
export function setSkyReference(date, km) {
  const r = saved.results[date];
  if (!r) return;
  r.ref = km;
  store();
}

/** Days in a row with a Daily Sky flown, up to today (or yesterday, before today's throw). */
export function skyStreak(d = new Date()) {
  let day = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
  if (!saved.results[todayKey(day)]) day.setDate(day.getDate() - 1);
  let n = 0;
  while (saved.results[todayKey(day)]) {
    n++;
    day.setDate(day.getDate() - 1);
  }
  return n;
}

/** How many Daily Skies this device has flown, and the longest. */
export function skyStats() {
  const all = Object.values(saved.results);
  return { played: all.length, bestKm: all.reduce((m, r) => Math.max(m, r.km || 0), 0) };
}

/** The flight's height over time as block characters, for the share text. */
export function profileBars(profile, width = 12) {
  const bars = '▁▂▃▄▅▆▇█';
  if (!profile || !profile.length) return '';
  const top = Math.max(1, ...profile);
  const out = [];
  for (let i = 0; i < width; i++) {
    const a = Math.floor((i * profile.length) / width), b = Math.max(a + 1, Math.floor(((i + 1) * profile.length) / width));
    const v = Math.max(...profile.slice(a, b));
    out.push(bars[Math.min(bars.length - 1, Math.round((v / top) * (bars.length - 1)))]);
  }
  return out.join('');
}

// For testing from the console: forget today's throw.
export function resetSkyToday() {
  delete saved.results[todayKey()];
  store();
}
