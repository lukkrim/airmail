// Installing Airmail as an app (home screen or desktop) and keeping it
// playable offline. The service worker (public/sw.js) is only used in the
// built game, not while developing.
let prompt = null;
const listeners = new Set();
const tell = () => listeners.forEach((fn) => fn());

/** Registers the service worker and hands it the files this page already loaded. */
export function startOffline() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then((reg) => {
      const send = () => {
        const urls = performance.getEntriesByType('resource').map((e) => e.name);
        if (reg.active) reg.active.postMessage({ type: 'cache-these', urls });
      };
      send();
      // the game itself, its fonts and the course worker arrive after the
      // page's load event (they're imported later): list them again
      setTimeout(send, 8000);
    }).catch((err) => console.warn('Offline play is not available:', err));
  });
}

// Chrome, Edge and Android offer an install prompt; iOS Safari doesn't
// (there it's Share → Add to Home Screen).
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  prompt = e;
  tell();
});
window.addEventListener('appinstalled', () => { prompt = null; tell(); });

export const isInstalled = () =>
  matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const canPrompt = () => !!prompt;
export const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const onInstallChange = (fn) => listeners.add(fn);

/** Shows the browser's install prompt. Resolves true if the player accepted. */
export async function install() {
  if (!prompt) return false;
  const p = prompt;
  prompt = null;
  p.prompt();
  const choice = await p.userChoice.catch(() => null);
  tell();
  return !!choice && choice.outcome === 'accepted';
}
