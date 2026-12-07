// Playtest recorder: open the game with ?playtest and it quietly notes what
// the player does (screens, throws, entering lift, stalls, landings, the
// lesson), so the person watching can answer the plan's playtest questions
// afterwards with times instead of memory. Nothing is sent anywhere: the
// log stays on this device (localStorage) until it's copied or downloaded.
// ?playtest=off turns it off again. See docs/playtest.md.
const KEY = 'airmail.playtest.v1';
const ON_KEY = 'airmail.playtest.on';

function readOn() {
  const q = new URLSearchParams(location.search).get('playtest');
  try {
    if (q === 'off') sessionStorage.removeItem(ON_KEY);
    else if (q !== null) sessionStorage.setItem(ON_KEY, '1');
    return sessionStorage.getItem(ON_KEY) === '1';
  } catch {
    return q !== null && q !== 'off';
  }
}
const ON = readOn();

let log = null;
function load() {
  try { log = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { log = null; }
  if (!log) log = { started: Date.now(), events: [] };
}
function store() {
  try { localStorage.setItem(KEY, JSON.stringify(log)); } catch { /* full: keep in memory */ }
}

export const playtestOn = () => ON;

/** Records one thing the player did. type: 'throw', 'land', 'lift', 'screen', … */
export function track(type, data = {}) {
  if (!ON) return;
  log.events.push({ t: Date.now() - log.started, type, ...data });
  if (log.events.length > 3000) log.events.splice(0, 500);
  store();
  badge();
}

// ---------- the summary ----------
const mmss = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** The numbers the playtest questions need, from the log. */
export function summary() {
  const ev = log.events;
  const throws = ev.filter((e) => e.type === 'throw');
  const lands = ev.filter((e) => e.type === 'land');
  const first = throws[0];
  // seconds into the first flight before it first entered rising air
  let firstLift = null;
  if (first) {
    const end = lands.find((e) => e.t > first.t);
    const lift = ev.find((e) => e.type === 'lift' && e.t > first.t && (!end || e.t < end.t));
    if (lift) firstLift = lift.flightTime;
  }
  const lesson = ev.filter((e) => e.type.startsWith('lesson'));
  const lastLesson = lesson[lesson.length - 1];
  const screens = new Set(ev.filter((e) => e.type === 'screen').map((e) => e.name));
  const byMode = (m) => throws.filter((e) => e.mode === m).length;
  const best = lands.reduce((b, e) => (e.time > (b ? b.time : -1) ? e : b), null);
  return {
    session: mmss(ev.length ? ev[ev.length - 1].t : 0),
    firstThrowAfter: first ? mmss(first.t) : 'no throw yet',
    firstFlightLift: !first ? '—' : firstLift == null ? 'no lift in the first flight' : `entered lift ${firstLift.toFixed(0)} s into the first flight`,
    throws: `${throws.length} (practice ${byMode('practice')}, Daily Sky ${byMode('sky')}, letter ${byMode('daily')})`,
    threwAgain: throws.length > 1 ? 'yes' : 'no',
    longest: best ? `${best.time.toFixed(0)} s aloft, ${best.km.toFixed(1)} km (${best.mode})` : '—',
    liftEntries: ev.filter((e) => e.type === 'lift').length,
    stalls: ev.filter((e) => e.type === 'stall').length,
    lesson: !lastLesson ? 'not started' : lastLesson.type === 'lessonSkip' ? `skipped at "${lastLesson.step}"`
      : lastLesson.type === 'lessonDone' ? 'finished' : `stopped at "${lastLesson.step}"`,
    openedDailySky: screens.has('sky') || screens.has('sky share') ? 'yes' : 'no',
    wroteLetter: ev.some((e) => e.type === 'letter') ? 'yes' : 'no',
    opened: [...screens].join(', ') || '—',
    notes: ev.filter((e) => e.type === 'note').length
  };
}

const LABELS = {
  session: 'Session length', firstThrowAfter: 'First throw after', firstFlightLift: 'First flight',
  throws: 'Throws', threwAgain: 'Threw again', longest: 'Longest flight', liftEntries: 'Times into rising air',
  stalls: 'Stalls', lesson: 'Flying lesson', openedDailySky: 'Opened the Daily Sky', wroteLetter: 'Wrote a letter',
  opened: 'Screens opened', notes: 'Observer notes'
};

function describe(e) {
  switch (e.type) {
    case 'throw': return `throw (${e.mode}, ${e.fold}${e.aim ? `, aim ${e.aim}°` : ''})`;
    case 'land': return `landed: ${e.km.toFixed(1)} km, ${e.time.toFixed(0)} s aloft, ${e.kind}`;
    case 'lift': return `into ${e.name.toLowerCase()} (+${e.value.toFixed(1)} m/s) at ${e.flightTime.toFixed(0)} s`;
    case 'stall': return `stall at ${e.flightTime.toFixed(0)} s`;
    case 'screen': return `opened ${e.name}`;
    case 'lesson': return `lesson: ${e.step}`;
    case 'lessonSkip': return `lesson skipped at ${e.step}`;
    case 'lessonDone': return 'lesson finished';
    case 'note': return `NOTE: ${e.text}`;
    default: return e.type + (e.name ? ` ${e.name}` : '');
  }
}

/** The whole session as plain text, for pasting into plan.md or a message. */
export function report() {
  const s = summary();
  const head = [`Airmail playtest, ${new Date(log.started).toLocaleString()}`, `Screen ${innerWidth}×${innerHeight}, ${matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse and keys'}`, ''];
  const nums = Object.entries(LABELS).map(([k, l]) => `${l}: ${s[k]}`);
  const lines = log.events.map((e) => `${mmss(e.t)}  ${describe(e)}`);
  return [...head, ...nums, '', 'Timeline', ...lines].join('\n');
}

// ---------- the observer's panel ----------
let tab = null, panel = null;
function badge() {
  if (tab) tab.textContent = `PT ${log.events.filter((e) => e.type === 'throw').length}`;
}

function el(tag, css, text) {
  const e = document.createElement(tag);
  if (css) e.style.cssText = css;
  if (text != null) e.textContent = text;
  return e;
}

function openPanel() {
  if (panel) { panel.remove(); panel = null; return; }
  const s = summary();
  panel = el('div', 'position:fixed;left:8px;bottom:44px;z-index:2000;width:min(380px,calc(100vw - 16px));max-height:70vh;overflow:auto;background:#fffdf6;color:#232a3b;border:1.5px solid #232a3b;border-radius:6px;box-shadow:0 8px 24px rgba(0,0,0,.3);padding:12px 14px;font:13px/1.4 -apple-system,Helvetica,Arial,sans-serif');
  panel.append(el('b', 'display:block;font-size:15px;margin-bottom:6px', 'Playtest (only you see this)'));
  const dl = el('div', 'display:grid;grid-template-columns:auto 1fr;gap:2px 10px;margin-bottom:10px');
  for (const [k, l] of Object.entries(LABELS)) dl.append(el('span', 'color:#6b5b3e', l), el('span', 'font-weight:600', String(s[k])));
  panel.append(dl);
  // a quick note with the time, e.g. "hesitated on the desk"
  const row = el('div', 'display:flex;gap:6px;margin-bottom:8px');
  const input = el('input', 'flex:1;min-width:0;padding:6px;border:1px solid #b9ab8c;border-radius:4px;font:inherit');
  input.placeholder = 'Note, e.g. "didn\'t see the birds"';
  const add = el('button', btn, 'Add');
  add.onclick = () => { if (input.value.trim()) { track('note', { text: input.value.trim().slice(0, 200) }); input.value = ''; openPanel(); openPanel(); } };
  input.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') add.onclick(); };
  row.append(input, add);
  panel.append(row);
  const actions = el('div', 'display:flex;flex-wrap:wrap;gap:6px');
  const status = el('div', 'margin-top:6px;color:#6b5b3e');
  const copy = el('button', btn, 'Copy report');
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(report()); status.textContent = 'Copied.'; } catch { status.textContent = 'Copy failed: use Download.'; }
  };
  const save = el('button', btn, 'Download');
  save.onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([report(), '\n\n', JSON.stringify(log)], { type: 'text/plain' }));
    a.download = `airmail-playtest-${new Date(log.started).toISOString().slice(0, 16).replace(':', '')}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const fresh = el('button', btn, 'New player…');
  fresh.onclick = () => {
    // Clears this device's Airmail progress (letter, stamps, Daily Sky, lesson,
    // settings) so the next person starts as a brand-new player.
    if (!confirm('Start as a brand-new player? This clears Airmail\'s saved letter, stamps, Daily Sky results, lesson and settings on this device, and starts a new playtest log.')) return;
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith('airmail.') && k !== 'airmail.wind.v1') localStorage.removeItem(k);
    } catch { /* blocked */ }
    location.reload();
  };
  const close = el('button', btn, 'Close');
  close.onclick = openPanel;
  actions.append(copy, save, fresh, close);
  panel.append(actions, status);
  document.body.append(panel);
}
const btn = 'padding:6px 10px;border:1.5px solid #232a3b;border-radius:4px;background:#f6efdf;color:#232a3b;font:600 13px -apple-system,Helvetica,Arial,sans-serif;cursor:pointer';

/** Starts recording (only with ?playtest): the small "PT" tab opens the panel. */
export function startPlaytest() {
  if (!ON) return;
  load();
  track('open', { w: innerWidth, h: innerHeight, touch: matchMedia('(pointer: coarse)').matches });
  tab = el('button', 'position:fixed;left:8px;bottom:8px;z-index:2000;padding:3px 7px;border:1px solid rgba(35,42,59,.5);border-radius:4px;background:rgba(255,253,246,.75);color:#232a3b;font:700 11px -apple-system,Helvetica,Arial,sans-serif;opacity:.6;cursor:pointer');
  tab.setAttribute('aria-label', 'Playtest log (for the person watching)');
  tab.onclick = openPanel;
  document.body.append(tab);
  badge();
}
