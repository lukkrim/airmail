// The home screen: a writing desk with the letter in flight (an envelope),
// fresh paper for a new letter, and a paper plane for practice.
import { dist, distFine } from '../core/units.js';
import { flownToday, kmToGo, totalKm, msUntilTomorrow } from '../journey/journey.js';
import { stampSVG, postmarkSVG, postmarkDate, PLANE_ART } from './theme.js';
import { fillDeskAlbum } from './album.js';
import { stampInfo, SKY_ART } from './stampArt.js';
import { guideDone } from './guide.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

const untilTomorrow = () => {
  const ms = msUntilTomorrow();
  return `${Math.floor(ms / 3600000)} h ${Math.floor((ms % 3600000) / 60000)} min`;
};

/**
 * actions: { openJourney(), write(), practice(), openSky() }
 * getJourney(): the saved journey or null
 * getSky(): { sky, result, streak, busy } for today's Daily Sky
 */
export function initDesk({ getJourney, openJourney, write, practice, openSky, getSky }) {
  $('deskEnvelope').addEventListener('click', openJourney);
  $('deskWrite').addEventListener('click', write);
  $('deskPractice').addEventListener('click', practice);
  $('deskSky').addEventListener('click', openSky);
  $('deskPlaneArt').innerHTML = `<svg viewBox="0 0 60 52" aria-hidden="true">${PLANE_ART}</svg>`;
  $('deskSkyArt').innerHTML = `<svg viewBox="0 0 60 52" aria-hidden="true">${SKY_ART('#1f4f9c')}</svg>`;

  function fillSky() {
    const { sky, result, streak, busy } = getSky();
    const days = streak > 1 ? `${streak}-day streak` : '';
    $('deskSkyNo').textContent = `#${sky.n}`;
    $('deskSkyTitle').textContent = `Daily Sky #${sky.n}`;
    $('deskSkyWhere').textContent = `${sky.name}, ${sky.country}`;
    $('deskSky').classList.toggle('done', !!result);
    let status, cta;
    if (result) {
      const vs = result.ref ? `${(result.km / result.ref).toFixed(2)}× the reference` : '';
      status = [distFine(result.km), vs, days, `next in ${untilTomorrow()}`].filter(Boolean).join(' · ');
      cta = 'Share your flight';
    } else {
      status = ['One throw, the same wind for everyone', days].filter(Boolean).join(' · ');
      cta = busy ? 'Checking the wind…' : "Fly today's sky";
    }
    $('deskSkyStatus').textContent = status;
    $('deskSkyCta').textContent = cta;
    $('deskSky').setAttribute('aria-label', `Daily Sky number ${sky.n}: ${sky.name}, ${sky.country}. ${status}. ${cta}.`);
  }

  function status(j) {
    if (j.delivered) return { text: `Delivered on day ${j.legs.length} · ${dist(totalKm(j))}`, ready: true, cta: 'Send it to your friend' };
    const day = j.legs.length + 1;
    if (flownToday(j)) return { text: `Day ${day} · next flight in ${untilTomorrow()}`, ready: false, cta: 'See the route' };
    return { text: `Day ${day} · ${dist(kmToGo(j))} to go`, ready: true, cta: "Throw today's flight" };
  }

  function fillEnvelope(j) {
    const env = $('deskEnvelope');
    const s = status(j);
    const day = j.delivered ? j.legs.length : j.legs.length + 1;
    const marks = el('span', 'env-marks');
    marks.innerHTML =
      postmarkSVG({ top: j.delivered ? 'DELIVERED' : 'AIRMAIL', bottom: `DAY ${day}`, lines: postmarkDate(), waves: true }) +
      stampInfo(j.stamp || 'starter:plane').svg();
    marks.firstElementChild.classList.toggle('red', j.delivered);
    const from = el('span', 'env-from', j.fromName ? `${j.fromName} · ${j.from.name}` : `From ${j.from.name}`);
    const to = el('span', 'env-to');
    to.append(el('span', null, j.toName || 'My friend'), el('span', null, j.to.name));
    const note = el('span', `env-status${s.ready ? ' ready' : ''}`);
    note.append(el('b', null, s.cta), el('span', null, s.text));
    env.replaceChildren(el('span', 'env-par', 'Par avion'), from, marks, to, note);
    env.setAttribute('aria-label', `Your letter to ${j.toName || 'your friend'} in ${j.to.name}. ${s.text}. ${s.cta}.`);
    env.classList.toggle('delivered', !!j.delivered);
  }

  return {
    show() {
      const j = getJourney();
      $('deskPanel').hidden = false;
      $('deskEnvelope').hidden = !j;
      // a new letter is offered when there's none in flight
      const canWrite = !j || j.delivered;
      $('deskWrite').hidden = !canWrite;
      $('deskWriteTitle').textContent = j ? 'Write a new letter' : 'Write your first letter';
      $('deskWriteCta').hidden = !!j; // the envelope carries the main button once a letter exists
      $('deskSub').textContent = j && !j.delivered
        ? 'Your letter is on its way. One flight a day, carried by the real wind.'
        : 'Fold a letter into a paper plane and fly it to a friend, one flight a day on the real wind.';
      if (j) fillEnvelope(j);
      fillSky();
      fillDeskAlbum();
      $('deskStartHere').hidden = guideDone() || !!j;
      document.body.classList.add('at-desk');
    },
    hide() {
      $('deskPanel').hidden = true;
      document.body.classList.remove('at-desk');
    },
    refresh() {
      if ($('deskPanel').hidden) return;
      const j = getJourney();
      if (j) fillEnvelope(j);
      fillSky();
    }
  };
}
