// Airmail's service worker: keeps the game playable offline once it has been
// opened online.
// - The page itself: network first (so a new version shows up at once),
//   the saved copy when offline.
// - Built scripts, styles and fonts (in assets/, with the version in their
//   names): saved the first time they're used, then served from the device.
// - Other files of the game (icons, models, textures): the saved copy at
//   once, refreshed in the background.
// - Other sites (map tiles, weather, place search) go to the network as
//   usual. Map tiles are already kept on the device by the game itself
//   (tiles.js), and the wind falls back to a saved reading or a stand-in.
// The page sends the list of files it loaded before this worker took
// control ('cache-these'), so the very first visit is enough for offline play.
const CACHE = 'airmail-app-v2'; // bump the number when the files in SHELL change
const OWN = /^airmail-(app-)?v\d+$/; // this worker's caches (not tiles.js's map tiles)
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/apple-touch-icon.png', './icons/favicon-64.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => OWN.test(k) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const sameOrigin = (url) => new URL(url, self.location.href).origin === self.location.origin;

self.addEventListener('message', (e) => {
  if (!e.data || e.data.type !== 'cache-these') return;
  const urls = (e.data.urls || []).filter(sameOrigin);
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(urls.map((u) =>
    c.match(u, { ignoreVary: true }).then((hit) => hit || fetch(u).then((r) => (r.ok ? c.put(u, r) : null)).catch(() => null))
  ))));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !sameOrigin(req.url)) return;
  if (req.mode === 'navigate') {
    // the page: fresh when online, the saved copy offline (any #letter link
    // or ?query still opens the game)
    e.respondWith(
      fetch(req)
        .then((r) => {
          if (r.ok) {
            const copy = r.clone(); // before the page starts reading it
            caches.open(CACHE).then((c) => c.put('./index.html', copy));
          }
          return r;
        })
        .catch(() => caches.match('./index.html', { ignoreVary: true }).then((hit) => hit || caches.match('./', { ignoreVary: true })))
    );
    return;
  }
  const save = (r) => {
    if (r.ok && r.type === 'basic') {
      const copy = r.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
    }
    return r;
  };
  // built files carry their version in the name: the saved copy is always right
  if (new URL(req.url).pathname.includes('/assets/')) {
    e.respondWith(caches.match(req, { ignoreVary: true }).then((hit) => hit || fetch(req).then(save)));
    return;
  }
  // everything else (icons, models, textures): the saved copy now, a fresh
  // one fetched in the background for next time
  e.respondWith(caches.match(req, { ignoreVary: true }).then((hit) => {
    const fresh = fetch(req).then(save).catch(() => hit);
    if (hit) e.waitUntil(fresh);
    return hit || fresh;
  }));
});
