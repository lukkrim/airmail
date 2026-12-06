// The settings sheet: sound, climb beeps, vibration, distances, time of day, motion.
import { settings, setSetting, onSettings } from '../core/settings.js';
import { canVibrate } from '../core/haptics.js';
import { sfx } from '../audio/sound.js';
import { canPrompt, install, isInstalled, isIOS, onInstallChange } from '../core/install.js';

const $ = (id) => document.getElementById(id);

export function initSettingsPanel({ onClose }) {
  const switches = { setSound: 'sound', setBeeps: 'beeps', setHaptics: 'haptics' };
  for (const [id, key] of Object.entries(switches)) {
    $(id).addEventListener('click', () => setSetting(key, !settings[key]));
  }
  $('setVolume').addEventListener('input', (e) => setSetting('volume', +e.target.value));
  $('setVolume').addEventListener('change', () => sfx.paper());
  for (const b of document.querySelectorAll('#settingsPanel [data-set]')) {
    b.addEventListener('click', () => setSetting(b.dataset.set, b.dataset.value));
  }
  $('setHapticsRow').hidden = !canVibrate();
  $('settingsDone').addEventListener('click', onClose);

  // Install as an app: the browser's own prompt where there is one; on an
  // iPhone or iPad, how to do it from Safari's Share menu.
  function fillInstall() {
    const ios = isIOS() && !isInstalled();
    $('setInstallRow').hidden = isInstalled() || !(canPrompt() || ios);
    $('setInstall').hidden = !canPrompt();
    $('setInstallNote').textContent = canPrompt()
      ? 'Airmail on your home screen, full screen, and playable offline once opened.'
      : 'In Safari, tap the Share button, then Add to Home Screen. It opens full screen and plays offline.';
  }
  $('setInstall').addEventListener('click', () => install().then(fillInstall));
  onInstallChange(fillInstall);

  function fill() {
    for (const [id, key] of Object.entries(switches)) $(id).setAttribute('aria-checked', String(!!settings[key]));
    $('setVolume').value = settings.volume;
    $('setVolume').disabled = !settings.sound;
    $('setBeeps').disabled = !settings.sound;
    for (const b of document.querySelectorAll('#settingsPanel [data-set]')) {
      b.setAttribute('aria-pressed', String(settings[b.dataset.set] === b.dataset.value));
    }
  }
  onSettings(fill);
  fill();

  return {
    show() { fill(); fillInstall(); $('settingsPanel').hidden = false; },
    hide() { $('settingsPanel').hidden = true; }
  };
}
