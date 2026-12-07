// Setup, journey map and share screens.
import { dist } from '../core/units.js';
import { CONFIG } from '../core/config.js';
import {
  loadJourney, saveJourney, clearJourney, newJourney, flownToday, kmToGo, totalKm,
  msUntilTomorrow, computeLeg, applyLeg, flightScale, catchUpBoost, typicalKm, typicalDaysLeft
} from '../journey/journey.js';
import { fetchWind, searchPlaces, formatPopulation, windSourceNote } from '../environment/weather.js';
import { bearingDeg, compass, distanceKm } from '../environment/geo.js';
import { renderToCanvas } from './routemap.js';
import { makeShareCanvas, shareText, stampImage, makeSkyCanvas, skyShareText } from './share.js';
import {
  skyFor, skyWind, skyResult, skyStreak, skyStats, beginSkyFlight, updateSkyFlight, finishSkyFlight, setSkyReference,
  profileBars, SKY_METRES_PER_UNIT
} from '../journey/dailySky.js';
import { journeyLink, letterCodeFromHash, decodeSnapshot, fromSnapshot } from '../journey/link.js';
import { stampSVG, postmarkSVG, postmarkDate, PLANE_ART, fontsReady } from './theme.js';
import { initDesk } from './desk.js';
import { earnStamp } from '../journey/stamps.js';
import { stampIdFor, SEA_ID, SKY_ID, STARTERS, stampInfo } from './stampArt.js';
import { collected } from '../journey/stamps.js';
import { initSettingsPanel } from './settingsPanel.js';
import { initAlbum, fillDeskAlbum } from './album.js';
import { loadLand } from '../environment/land.js';
import { track } from '../core/playtest.js';
import { reducedMotion } from '../core/settings.js';
import { sfx } from '../audio/sound.js';

const $ = (id) => document.getElementById(id);

/**
 * game: {
 *   enterMenu(),                         stop flying and show the menu backdrop
 *   startFlight({ mode, bearing, realWind, day })
 * }
 */
export function initScreens(game) {
  let journey = loadJourney();
  let realWind = null;          // wind at journey.pos
  let windFor = null;           // "lat,lon" the wind belongs to
  let windError = false;
  let mapFocus = 'route';
  let lastLeg = journey && journey.legs.length ? journey.legs[journey.legs.length - 1] : null;
  const dev = new URLSearchParams(location.search).has('dev');
  let devAllow = false;

  let lastMenu = 'desk';  // where "Back" from a practice flight returns to
  // runs fn once the country map (land.js) is loaded; at once if it already is
  const withLand = (fn) => loadLand().then(fn, () => {});

  const desk = initDesk({
    getJourney: () => journey,
    openJourney: () => showJourney('route'),
    write: () => showSetup(),
    practice: () => startPractice(),
    openSky: () => openSky(),
    getSky: () => ({ sky: skyFor(), result: skyResult(), streak: skyStreak(), busy: skyBusy })
  });

  const settingsPanel = initSettingsPanel({ onClose: () => showDesk() });
  $('deskSettings').addEventListener('click', () => { hideAll(); settingsPanel.show(); track('screen', { name: 'settings' }); });
  const album = initAlbum({ onClose: () => showDesk() });
  $('deskAlbum').addEventListener('click', () => { hideAll(); album.show(); track('screen', { name: 'album' }); });

  function showDesk() {
    game.enterMenu();
    hideAll();
    lastMenu = 'desk';
    desk.show();
    warmSky();
    track('screen', { name: 'desk' });
  }

  // ---------- Daily Sky ----------
  let skyBusy = false;
  let flyingSky = null; // the Daily Sky being flown (its date stays put past midnight)
  const skyCourse = (sky) => ({ pos: { lat: sky.lat, lon: sky.lon }, bearing: sky.bearing, scale: SKY_METRES_PER_UNIT / 1000 });

  // fetch today's wind and land while the player looks at the desk
  function warmSky() {
    const sky = skyFor();
    if (skyResult(sky.date)) return;
    skyWind(sky).then(() => { if (game.prepareCourse) game.prepareCourse(skyCourse(sky)); }).catch(() => {});
  }

  async function openSky() {
    const sky = skyFor();
    if (skyResult(sky.date)) { openSkyShare(); return; }
    if (skyBusy) return;
    skyBusy = true;
    desk.refresh();
    let wind;
    try {
      wind = await skyWind(sky);
    } finally {
      skyBusy = false;
      desk.refresh();
    }
    flyingSky = sky;
    game.startFlight({ mode: 'sky', sky, realWind: wind, bearing: sky.bearing, ...skyCourse(sky) });
  }

  function onSkyThrow({ fold, aim }) {
    if (flyingSky) beginSkyFlight(flyingSky, { fold, aim });
  }
  function onSkyProgress(part) {
    if (flyingSky) updateSkyFlight(flyingSky.date, part);
  }
  function onSkyLanding(part) {
    const sky = flyingSky;
    const result = finishSkyFlight(sky.date, part);
    const isNew = earnStamp(SKY_ID, `Daily Sky #${sky.n}, ${sky.name}`);
    return { sky, result, streak: skyStreak(), best: skyStats().bestKm, stamp: { id: SKY_ID, isNew } };
  }

  function onSkyReference(date, km) {
    setSkyReference(date, km);
    desk.refresh();
  }
  const skyReferenceFor = (date) => {
    const r = skyResult(date);
    return r && r.ref != null ? r.ref : null;
  };

  async function openSkyShare() {
    const r = skyResult();
    if (!r) return;
    hideAll();
    game.enterMenu();
    shareBack = showDesk;
    track('screen', { name: 'sky share' });
    const streak = skyStreak();
    $('shareTitle').textContent = `Share your Daily Sky #${r.n}`;
    $('shareSub').textContent = 'Everyone gets the same place and the same wind today, with one throw each. Send it to a friend and see who flies further.';
    await fontsReady();
    const canvas = makeSkyCanvas(r, streak, await stampImage(stampInfo(SKY_ID).svg()));
    $('shareImg').src = canvas.toDataURL('image/png');
    const link = `${location.origin}${location.pathname}#sky`;
    $('shareLink').value = link;
    $('shareLocalNote').hidden = !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    $('shareText').value = skyShareText(r, streak, profileBars(r.profile), link);
    showSharePanel(canvas, `airmail-daily-sky-${r.n}.png`);
  }

  function startPractice() {
    game.startFlight({ mode: 'practice', scale: journey && !journey.delivered ? flightScale(journey) : undefined });
  }

  for (const el of document.querySelectorAll('[data-stamp="plane"]')) {
    el.innerHTML = stampSVG({ art: PLANE_ART, label: 'PAR AVION', tone: 'red' });
  }
  let storageOk = true;

  // ---------- setup ----------
  const pickers = { from: cityPicker('from'), to: cityPicker('to') };

  function cityPicker(prefix) {
    const input = $(`${prefix}Input`), list = $(`${prefix}Results`);
    let chosen = null, timer = 0, seq = 0;
    input.addEventListener('input', () => {
      chosen = null;
      input.classList.remove('chosen');
      updateStart();
      clearTimeout(timer);
      timer = setTimeout(() => run(false), 300);
    });
    async function run(includeSmall) {
      const my = ++seq;
      if (input.value.trim().length < 2) { list.hidden = true; return; }
      let result;
      try {
        result = await searchPlaces(input.value, { includeSmall });
      } catch {
        if (my !== seq) return;
        list.replaceChildren(msg('Place search is unavailable. Check your connection and try again.'));
        list.hidden = false;
        return;
      }
      if (my !== seq) return;
      list.replaceChildren();
      if (!result.places.length) list.appendChild(msg('No places found. Try another spelling.'));
      for (const p of result.places) {
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.type = 'button';
        const name = document.createElement('b');
        name.textContent = p.name;
        const region = document.createElement('span');
        region.textContent = [p.region, formatPopulation(p.population)].filter(Boolean).join(' · ');
        b.append(name, region);
        b.addEventListener('click', () => {
          chosen = p;
          input.value = `${p.name}${p.country ? `, ${p.country}` : ''}`;
          input.classList.add('chosen');
          list.hidden = true;
          updateStart();
        });
        li.appendChild(b);
        list.appendChild(li);
      }
      if (result.hidden > 0) {
        const li = document.createElement('li');
        const more = document.createElement('button');
        more.type = 'button';
        more.className = 'more';
        more.textContent = `Show ${result.hidden} smaller matching ${result.hidden === 1 ? 'place' : 'places'}`;
        more.addEventListener('click', () => run(true));
        li.appendChild(more);
        list.appendChild(li);
      }
      list.hidden = false;
    }
    function msg(text) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = text;
      return li;
    }
    return {
      get: () => chosen,
      set(p) {
        chosen = p;
        input.value = p ? `${p.name}${p.region ? `, ${p.region.split(', ').pop()}` : ''}` : '';
        input.classList.toggle('chosen', !!p);
        list.hidden = true;
      }
    };
  }

  function updateStart() {
    const a = pickers.from.get(), b = pickers.to.get();
    const err = $('setupError');
    err.hidden = true;
    let ok = !!(a && b);
    if (ok && distanceKm(a, b) < CONFIG.journey.deliverRadiusKm * 2) {
      ok = false;
      err.textContent = `Pick two places at least ${dist(CONFIG.journey.deliverRadiusKm * 2)} apart.`;
      err.hidden = false;
    }
    $('startBtn').disabled = !ok;
  }

  $('startBtn').addEventListener('click', () => {
    journey = newJourney(pickers.from.get(), pickers.to.get(), $('letterInput').value, {
      fromName: $('fromNameInput').value,
      toName: $('toNameInput').value
    });
    journey.stamp = chosenStamp;
    storageOk = saveJourney(journey);
    track('letter', { km: Math.round(distanceKm(journey.from, journey.to)) });
    lastLeg = null;
    realWind = null;
    windFor = null;
    showJourney('route');
  });
  $('setupBackBtn').addEventListener('click', showDesk);
  const updateLetterHint = () => {
    $('letterInput').placeholder = `Dear ${$('toNameInput').value.trim() || 'friend'}, this letter is coming the slow way…`;
  };
  $('toNameInput').addEventListener('input', updateLetterHint);

  // ---------- choosing a stamp ----------
  let chosenStamp = STARTERS[0].id;
  function fillStampPick() {
    const ids = [...STARTERS.map((s) => s.id), ...collected().map((s) => s.id).slice(0, 12)];
    if (!ids.includes(chosenStamp)) chosenStamp = ids[0];
    $('setupStamp').innerHTML = stampInfo(chosenStamp).svg();
    $('stampPick').replaceChildren(...ids.map((id) => {
      const info = stampInfo(id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'stamp-choice';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(id === chosenStamp));
      b.setAttribute('aria-label', info.name);
      b.title = info.name;
      b.innerHTML = info.svg();
      b.addEventListener('click', () => {
        chosenStamp = id;
        $('setupStamp').innerHTML = info.svg();
        for (const o of $('stampPick').children) o.setAttribute('aria-checked', String(o === b));
        sfx.stamp();
      });
      return b;
    }));
  }

  function showSetup(prefill) {
    game.enterMenu();
    hideAll();
    fillStampPick();
    if (prefill) {
      pickers.from.set(prefill.from);
      pickers.to.set(prefill.to);
      $('fromNameInput').value = prefill.fromName || '';
      $('toNameInput').value = prefill.toName || '';
      $('letterInput').value = '';
      updateStart();
      updateLetterHint();
    }
    $('setupPanel').hidden = false;
    track('screen', { name: 'setup' });
    (prefill ? $('letterInput') : $('fromInput')).focus({ preventScroll: true });
    withLand(() => { if (!$('setupPanel').hidden) fillStampPick(); }); // collected stamps get their outlines
  }

  // ---------- journey ----------
  function hideAll() {
    for (const id of ['setupPanel', 'journeyPanel', 'sharePanel', 'letterPanel']) $(id).hidden = true;
    desk.hide();
    settingsPanel.hide();
    album.hide();
  }

  function showJourney(focus = mapFocus) {
    if (!journey) return showSetup();
    mapFocus = journey.delivered ? 'route' : focus;
    game.enterMenu();
    hideAll();
    lastMenu = 'journey';
    $('confirmNew').hidden = true;
    $('journeyPanel').hidden = false;
    track('screen', { name: 'journey' });
    fillJourney();
    requestAnimationFrame(drawMap);
    fontsReady().then(() => requestAnimationFrame(drawMap));
    withLand(() => requestAnimationFrame(drawMap));
    loadWind();
  }

  const friendName = () => journey.toName || `your friend in ${journey.to.name}`;

  function whereText() {
    if (journey.delivered) return 'Delivered';
    if (!lastLeg) return `In ${journey.from.name}`;
    if (journey.pos.afloat) return 'Floating at sea';
    return lastLeg.country ? `In ${lastLeg.country}` : 'On land';
  }

  function fillJourney() {
    const j = journey;
    const day = j.delivered ? j.legs.length : j.legs.length + 1;
    $('jDay').textContent = j.delivered ? `Delivered on day ${day}` : `Day ${day}`;
    $('jRoute').textContent = `${j.from.name} → ${j.to.name}`;
    $('jMark').innerHTML = postmarkSVG({
      top: j.delivered ? 'DELIVERED' : 'AIRMAIL',
      bottom: `DAY ${day}`,
      lines: postmarkDate(),
      waves: false
    });
    $('jMark').firstElementChild.classList.toggle('red', j.delivered);
    $('jFlown').textContent = `${dist(totalKm(j))}`;
    $('jToGo').textContent = j.delivered ? 'Arrived' : `${dist(kmToGo(j))}`;
    $('jWhere').textContent = whereText();
    $('viewRoute').setAttribute('aria-pressed', String(mapFocus === 'route'));
    $('viewLeg').setAttribute('aria-pressed', String(mapFocus === 'leg'));
    $('viewLeg').disabled = !lastLeg;
    $('jShareBtn').hidden = !lastLeg;
    $('newJourneyBtn').textContent = j.delivered ? 'Write a new letter' : 'Start a new letter';
    $('devAgainBtn').hidden = !(dev && flownToday(j) && !j.delivered && !devAllow);

    const letter = $('jLetter');
    if (j.delivered) {
      letter.hidden = false;
      letter.replaceChildren();
      const h = document.createElement('p');
      h.className = 'letter-head';
      h.textContent = `Your letter reached ${j.to.name} after ${j.legs.length} ${j.legs.length === 1 ? 'day' : 'days'} and ${dist(totalKm(j))}.`;
      letter.appendChild(h);
      if (j.letter) {
        const body = document.createElement('blockquote');
        body.textContent = j.letter;
        letter.appendChild(body);
      }
    } else letter.hidden = true;

    updateDailyButton();
    updateWindLine();
    if (!storageOk) {
      $('jWind').textContent = 'This browser is not saving progress, so the journey will be lost when you close the page.';
    }
  }

  function updateDailyButton() {
    const b = $('dailyBtn');
    if (journey.delivered) {
      b.textContent = `Send the letter to ${friendName()}`;
      b.disabled = false;
      return;
    }
    if (flownToday(journey) && !devAllow) {
      const ms = msUntilTomorrow();
      const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
      b.textContent = `Next flight in ${h} h ${m} min`;
      b.disabled = true;
      return;
    }
    if (!realWind) {
      b.textContent = windError ? "Can't load today's wind" : 'Checking the wind…';
      b.disabled = true;
      return;
    }
    b.textContent = journey.pos.afloat ? "Throw today's flight from the sea" : "Throw today's flight";
    b.disabled = false;
  }

  function updateWindLine() {
    const el = $('jWind');
    if (journey.delivered) { el.textContent = ''; return; }
    const toFriend = compass(bearingDeg(journey.pos, journey.to));
    if (windError) {
      el.replaceChildren(document.createTextNode("Couldn't load the real wind. Check your connection. "));
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'link inline';
      retry.textContent = 'Try again';
      retry.addEventListener('click', () => { windError = false; loadWind(true); });
      el.appendChild(retry);
      return;
    }
    if (!realWind) { el.textContent = 'Checking the wind where your plane is…'; return; }
    const blowsTo = compass((realWind.fromDeg + 180) % 360);
    const kind = realWind.source === 'stand-in' ? 'Stand-in wind' : 'Real wind';
    const note = windSourceNote(realWind);
    el.textContent = paceLine() + ' ' +
      `${kind} at your plane: ${realWind.speed.toFixed(1)} m/s from the ${compass(realWind.fromDeg)}, blowing ${blowsTo}. Your friend is ${toFriend}.` +
      (note ? ` ${note}` : '');
  }

  function paceLine() {
    const boost = catchUpBoost(journey);
    const days = typicalDaysLeft(journey);
    const typical = `A typical flight carries your letter about ${dist(typicalKm(journey))}; ride lift to go further.`;
    const left = `At a typical pace that's about ${days} more ${days === 1 ? 'day' : 'days'}.`;
    return boost > 1 ? `Catch-up boost: today's flight counts ${boost.toFixed(1)}× as far. ${left}` : `${typical} ${left}`;
  }

  async function loadWind(force = false) {
    if (!journey || journey.delivered) return;
    const key = `${journey.pos.lat.toFixed(3)},${journey.pos.lon.toFixed(3)}`;
    if (!force && realWind && windFor === key) { fillJourney(); drawMap(); return; }
    try {
      const w = await fetchWind(journey.pos);
      realWind = w;
      windFor = key;
      windError = false;
      // start fetching today's land in the background, so the flight opens quickly
      if (game.prepareCourse && !flownToday(journey)) {
        game.prepareCourse({ pos: journey.pos, bearing: bearingDeg(journey.pos, journey.to), scale: flightScale(journey) });
      }
    } catch {
      windError = true;
    }
    if (!$('journeyPanel').hidden) { updateDailyButton(); updateWindLine(); drawMap(); }
  }

  function drawMap() {
    if ($('journeyPanel').hidden) return;
    renderToCanvas($('routeMap'), journey, {
      focus: mapFocus === 'leg' && lastLeg ? 'leg' : 'route',
      wind: journey.delivered ? null : realWind
    });
  }
  window.addEventListener('resize', () => requestAnimationFrame(drawMap));

  $('viewRoute').addEventListener('click', () => { mapFocus = 'route'; fillJourney(); drawMap(); });
  $('viewLeg').addEventListener('click', () => { mapFocus = 'leg'; fillJourney(); drawMap(); });

  $('dailyBtn').addEventListener('click', () => {
    if (journey.delivered) { openShare(lastLeg); return; }
    if (!realWind || (flownToday(journey) && !devAllow)) return;
    // the landing needs the country map (sea or land, which country): have it first
    loadLand().catch(() => {}).then(() => game.startFlight({
      mode: 'daily',
      bearing: bearingDeg(journey.pos, journey.to),
      realWind,
      pos: { lat: journey.pos.lat, lon: journey.pos.lon },
      day: journey.legs.length + 1,
      scale: flightScale(journey),
      typicalKm: typicalKm(journey) * catchUpBoost(journey),
      boost: catchUpBoost(journey)
    }));
  });
  $('practiceBtn').addEventListener('click', startPractice);
  $('jDeskBtn').addEventListener('click', showDesk);
  $('devAgainBtn').addEventListener('click', () => { devAllow = true; fillJourney(); });
  $('jShareBtn').addEventListener('click', () => lastLeg && openShare(lastLeg));

  function askNewJourney() {
    $('confirmNew').hidden = false;
    $('confirmNewNo').focus({ preventScroll: true });
  }
  $('newJourneyBtn').addEventListener('click', askNewJourney);
  $('confirmNewNo').addEventListener('click', () => { $('confirmNew').hidden = true; });
  $('confirmNewYes').addEventListener('click', () => {
    clearJourney();
    journey = null;
    lastLeg = null;
    realWind = null;
    windFor = null;
    showSetup();
  });

  // update the countdown while the map is open
  setInterval(() => {
    if (journey && !$('journeyPanel').hidden) updateDailyButton();
    desk.refresh();
  }, 30000);

  // ---------- after a counted flight ----------
  function onDailyLanding({ pathXZ, bearing, fold, time, gameKind, scale, here }) {
    const leg = computeLeg(journey, { pathXZ, bearing, realWind, fold, time, gameKind, scale });
    if (here && leg.outcome === 'land') leg.here = here; // e.g. "Landed in a forest near Salinas"
    applyLeg(journey, leg);
    lastLeg = leg;
    devAllow = false;
    realWind = null; // the plane moved; tomorrow needs the wind at the new spot
    windFor = null;
    // a stamp for the country it came down in (or a night at sea)
    const stampId = leg.outcome === 'afloat' ? SEA_ID : leg.country ? stampIdFor(leg.country) : null;
    const stamp = stampId
      ? { id: stampId, isNew: earnStamp(stampId, `${journey.from.name} → ${journey.to.name}, day ${leg.day}`) }
      : null;
    return { leg, stamp, ...describeLeg(leg) };
  }

  function describeLeg(leg) {
    const c = leg.country;
    let where;
    if (leg.outcome === 'delivered') where = `Delivered! Your letter reached ${journey.to.name}.`;
    else if (leg.outcome === 'ashore') where = `Splashed down, drifted ${dist(leg.driftKm)} and washed ashore${c ? ` in ${c}` : ''}.`;
    else if (leg.outcome === 'afloat') where = `Splashed down at sea and drifted ${dist(leg.driftKm)}. It floats there until tomorrow.`;
    else if (leg.here) where = `${leg.here.replace(/\.$/, '')}${c ? `, ${c}` : ''}.`;
    else where = c ? `Landed in ${c}.` : 'Landed in open country.';
    const r = leg.rating;
    const rating = r >= 1.4 ? `Great flight: ${r.toFixed(1)}× a typical day.`
      : r >= 0.95 ? `Good flight: ${r.toFixed(1)}× a typical day.`
      : `Short flight: ${r.toFixed(1)}× a typical day.`;
    const toGo = leg.outcome === 'delivered'
      ? `Delivered on day ${leg.day}, ${dist(totalKm(journey))} in all.`
      : `${rating} ${dist(leg.toGoKm)} to ${journey.to.name}.`;
    return { where, toGo };
  }

  // ---------- share ----------
  let shareBlob = null;
  let shareFile = 'airmail.png';
  let shareBack = () => showJourney();
  function showSharePanel(canvas, file) {
    shareFile = file;
    $('shareStatus').textContent = '';
    shareBlob = null;
    canvas.toBlob((b) => {
      shareBlob = b;
      const f = b && new File([b], shareFile, { type: 'image/png' });
      $('shareNative').hidden = !(f && navigator.canShare && navigator.canShare({ files: [f] }));
    }, 'image/png');
    $('sharePanel').hidden = false;
  }
  async function openShare(leg) {
    hideAll();
    game.enterMenu();
    shareBack = () => showJourney();
    track('screen', { name: 'share' });
    const delivered = journey.delivered && leg.outcome === 'delivered';
    $('shareTitle').textContent = delivered ? 'Send your letter' : 'Share this flight';
    await loadLand().catch(() => {});
    $('shareSub').textContent = delivered
      ? `It arrived! Send this link to ${friendName()}. They'll watch the whole journey, then open your letter.`
      : 'The link lets anyone follow the route so far. Your letter stays sealed until it arrives.';
    await fontsReady();
    // the postcard carries the stamp of where it came down (or the letter's own)
    const sid = leg.outcome === 'afloat' ? SEA_ID : leg.country ? stampIdFor(leg.country) : (journey.stamp || 'starter:plane');
    const canvas = makeShareCanvas(journey, leg, await stampImage(stampInfo(sid).svg()));
    $('shareImg').src = canvas.toDataURL('image/png');
    const link = await journeyLink(journey, { includeLetter: delivered });
    $('shareLink').value = link;
    $('shareLocalNote').hidden = !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    $('shareText').value = shareText(journey, leg, link);
    showSharePanel(canvas, `airmail-day-${leg.day}.png`);
  }
  $('shareClose').addEventListener('click', () => shareBack());
  $('shareLinkCopy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('shareLink').value);
      $('shareStatus').textContent = 'Link copied.';
    } catch {
      $('shareLink').select();
      $('shareStatus').textContent = 'Press Ctrl+C or ⌘C to copy the selected link.';
    }
  });
  $('shareCopy').addEventListener('click', async () => {
    const text = $('shareText').value;
    try {
      await navigator.clipboard.writeText(text);
      $('shareStatus').textContent = 'Copied.';
    } catch {
      $('shareText').select();
      $('shareStatus').textContent = 'Press Ctrl+C or ⌘C to copy the selected text.';
    }
  });
  $('shareSave').addEventListener('click', () => {
    if (!shareBlob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(shareBlob);
    a.download = shareFile;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    $('shareStatus').textContent = 'Saved.';
  });
  $('shareNative').addEventListener('click', async () => {
    if (!shareBlob) return;
    const file = new File([shareBlob], shareFile, { type: 'image/png' });
    try {
      await navigator.share({ files: [file], text: $('shareText').value });
    } catch { /* cancelled */ }
  });

  // ---------- a letter link someone sent ----------
  let viewed = null;      // the sender's journey, rebuilt from the link
  let replayId = 0;

  function clearHash() {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  }

  const who = (name, city) => (name ? `${name} in ${city}` : city);

  async function showLetter(code) {
    const id0 = replayId;
    game.enterMenu();
    hideAll();
    $('letterPanel').hidden = false;
    track('screen', { name: 'letter link' });
    $('lvLetter').hidden = true;
    $('lvReply').hidden = true;
    $('lvReplay').hidden = true;
    $('lvOpen').hidden = true;
    try {
      viewed = fromSnapshot(await decodeSnapshot(code));
    } catch {
      viewed = null;
      $('lvEyebrow').textContent = 'Airmail';
      $('lvTitle').textContent = 'This letter link is damaged';
      $('lvStatus').textContent = 'Part of the link may be missing. Ask your friend to send it again.';
      $('lvMap').parentElement.hidden = true;
      return;
    }
    $('lvMap').parentElement.hidden = false;
    await loadLand().catch(() => {});
    const v = viewed;
    $('lvStamp').innerHTML = stampInfo(v.stamp).svg();
    const days = v.legs.length;
    $('lvEyebrow').textContent = v.delivered ? `A letter for ${v.toName || 'you'}` : 'A letter on its way';
    $('lvTitle').textContent = `From ${who(v.fromName, v.from.name)} to ${who(v.toName, v.to.name)}`;
    const flown = v.legs.reduce((s, L) => s + L.km + (L.driftKm || 0), 0);
    $('lvStatus').textContent = v.delivered
      ? `It flew as a paper plane on the real wind for ${days} ${days === 1 ? 'day' : 'days'}, ${dist(flown)} in all.`
      : `Day ${days} of its flight, ${dist(distanceKm(v.pos, v.to))} to go. The letter stays sealed until it arrives.`;
    $('lvOpen').textContent = v.delivered ? 'Open the letter' : 'Watch the journey so far';
    $('lvOpen').hidden = false;
    // sealed view: just the two cities
    const sealed = { ...v, legs: [], pos: { ...v.from }, delivered: false };
    drawViewed(sealed);
    fontsReady().then(() => { if (replayId === id0) drawViewed(sealed); });
  }

  function drawViewed(j) {
    renderToCanvas($('lvMap'), j, { focus: 'route', frame: viewed });
  }

  function replay() {
    const v = viewed;
    const id = ++replayId;
    $('lvOpen').hidden = true;
    $('lvReplay').hidden = true;
    $('lvReply').hidden = true;
    $('lvLetter').hidden = true;
    $('lvEnvelope').hidden = true;
    const reduce = reducedMotion();
    const perLeg = reduce ? 0 : 1300;
    const t0 = performance.now();
    const total = perLeg * v.legs.length;
    function frame(now) {
      if (id !== replayId || $('letterPanel').hidden) return;
      const t = Math.min(total, now - t0);
      const k = perLeg ? Math.min(v.legs.length - 1, Math.floor(t / perLeg)) : v.legs.length - 1;
      const f = perLeg ? Math.min(1, (t - k * perLeg) / (perLeg * 0.8)) : 1;
      const legs = v.legs.slice(0, k).concat([cutLeg(v.legs[k], f)]);
      const cur = legs[legs.length - 1];
      const at = f >= 1 ? cur.end : cur.landing;
      const last = k === v.legs.length - 1 && f >= 1;
      drawViewed({ ...v, legs, pos: { lat: at.lat, lon: at.lon }, delivered: last && v.delivered });
      const L = v.legs[k];
      $('lvStatus').textContent = `Day ${k + 1}: ${dist(L.km)} as a ${L.fold}${outcomeText(L)}`;
      if (t < total && !last) requestAnimationFrame(frame);
      else finish();
    }
    requestAnimationFrame(frame);
  }

  function cutLeg(L, f) {
    if (f >= 1) return L;
    const n = Math.max(2, Math.ceil(L.path.length * f));
    const path = L.path.slice(0, n);
    const p = path[path.length - 1];
    return { ...L, path, driftKm: 0, landing: { lat: p[0], lon: p[1] }, end: { lat: p[0], lon: p[1] } };
  }

  function outcomeText(L) {
    if (L.outcome === 'delivered') return ', and it arrived.';
    if (L.outcome === 'afloat') return ', then a night floating at sea.';
    if (L.outcome === 'ashore') return `, then it drifted ${dist(L.driftKm)} and washed ashore.`;
    return '.';
  }

  function finish() {
    const v = viewed;
    drawViewed(v);
    $('lvReplay').hidden = false;
    if (v.delivered) {
      const box = $('lvLetter');
      box.replaceChildren();
      const h = document.createElement('p');
      h.className = 'letter-head';
      h.textContent = v.fromName ? `From ${v.fromName}:` : `From ${v.from.name}:`;
      box.appendChild(h);
      const body = document.createElement('blockquote');
      body.textContent = v.letter || '(The envelope was empty, but it came a long way.)';
      box.appendChild(body);
      openEnvelope(v, () => { if (!$('letterPanel').hidden) box.hidden = false; });
      const inFlight = journey && !journey.delivered;
      $('lvReply').textContent = inFlight ? 'Go to your letter in flight' : 'Write one back';
      $('lvReply').hidden = false;
      $('lvStatus').textContent = `Delivered after ${v.legs.length} ${v.legs.length === 1 ? 'day' : 'days'}.`;
    } else {
      $('lvStatus').textContent = `Still flying: ${dist(distanceKm(v.pos, v.to))} to ${v.to.name}. Ask for a new link tomorrow.`;
    }
  }

  // The sealed envelope opens: seal pops, flap lifts, letter slides out.
  function openEnvelope(v, done) {
    const env = $('lvEnvelope');
    const id = replayId;
    env.className = 'env-anim';
    env.querySelector('.ea-to').textContent = v.toName || v.to.name;
    env.querySelector('.ea-letter').textContent = (v.letter || '').split('\n').slice(0, 3).join('\n');
    if (reducedMotion()) { env.hidden = true; done(); return; }
    env.hidden = false;
    const smooth = { behavior: 'smooth', block: 'center' };
    requestAnimationFrame(() => env.scrollIntoView(smooth));
    const step = (ms, fn) => setTimeout(() => { if (id === replayId && !env.hidden) fn(); }, ms);
    step(450, () => { env.classList.add('open'); sfx.tear(); });
    step(1100, () => { env.classList.add('out'); sfx.paper(); });
    step(2000, () => env.classList.add('done'));
    step(2350, () => {
      env.hidden = true;
      done();
      requestAnimationFrame(() => $('lvLetter').scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
    });
  }

  $('lvOpen').addEventListener('click', replay);
  $('lvReplay').addEventListener('click', replay);
  $('lvReply').addEventListener('click', () => {
    const v = viewed;
    clearHash();
    if (journey && !journey.delivered) { showJourney('route'); return; }
    showSetup({ from: v.to, to: v.from, fromName: v.toName, toName: v.fromName });
  });
  $('lvOwn').addEventListener('click', () => {
    clearHash();
    replayId++;
    showDesk();
  });
  window.addEventListener('hashchange', () => {
    const code = letterCodeFromHash();
    if (code) showLetter(code);
    else if (location.hash === '#sky') { clearHash(); showDesk(); $('deskSky').focus(); $('deskSky').classList.add('picked'); }
  });

  return {
    start() {
      // the country map: fetched once the desk is up, then the stamps and
      // maps on screen are redrawn with it
      const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1200));
      idle(() => withLand(() => {
        if (!$('deskPanel').hidden) fillDeskAlbum();
        if (!$('journeyPanel').hidden) drawMap();
      }));
      const code = letterCodeFromHash();
      if (code) { showLetter(code); return; }
      showDesk();
      // a friend's Daily Sky link: the desk, with today's sky picked out
      if (location.hash === '#sky') {
        clearHash();
        $('deskSky').focus({ preventScroll: false });
        $('deskSky').classList.add('picked');
      }
    },
    showJourney,
    showDesk,
    showSetup,
    back: () => (lastMenu === 'journey' && journey ? showJourney() : showDesk()),
    backLabel: () => (lastMenu === 'journey' && journey ? 'Back to map' : 'Back to desk'),
    hasJourney: () => !!journey,
    onDailyLanding,
    onSkyThrow,
    onSkyProgress,
    onSkyLanding,
    onSkyReference,
    skyReferenceFor,
    openSkyShare,
    openShare: () => lastLeg && openShare(lastLeg),
    get journey() { return journey; }
  };
}
