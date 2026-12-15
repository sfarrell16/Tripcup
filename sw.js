// TripCup's offline helper (a "service worker").
// The phone keeps a copy of the app's files, so TripCup still opens with no signal.
//
// How it hands out files:
//   - The app page itself: try the internet first, so updates arrive. If there's no answer
//     within 3 seconds (bad signal) or no signal at all, use the saved copy instead.
//   - Pictures and other files: use the saved copy, and fetch it if it isn't saved yet.
//   - The live scores database: never touched here. The app handles no-signal for that itself.

const CACHE = "tripcup-v1";
const FILES = ["./", "index.html", "manifest.json", "celebrate.gif",
  "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png"];

// First visit: save a copy of every file
self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) { return cache.addAll(FILES); }));
  self.skipWaiting();
});

// Clear out copies saved by older versions of this file
self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (names) {
    return Promise.all(names.filter(function (n) { return n !== CACHE; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (event) {
  const request = event.request;
  // Only this site's own files (not the database or anything else), and only reading
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(pageFromInternetOrCopy(request));
    return;
  }
  event.respondWith(caches.match(request).then(function (saved) {
    return saved || fetch(request);
  }));
});

function pageFromInternetOrCopy(request) {
  // ?trip=K7Q2MX links are the same page, so the saved copy matches whatever follows "?"
  const savedCopy = caches.match("index.html");
  const fromInternet = fetch(request).then(function (response) {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then(function (cache) { cache.put("index.html", copy); });   // keep the copy up to date
    }
    return response;
  });
  fromInternet.catch(function () {});   // no signal is expected; the copy covers it below
  const tooSlow = new Promise(function (resolve) { setTimeout(resolve, 3000); });

  return Promise.race([fromInternet, tooSlow.then(function () { return savedCopy; })])
    .then(function (response) { return response || fromInternet; })
    .catch(function () {
      return savedCopy.then(function (saved) { return saved || Response.error(); });
    });
}
