/* sw.js: keeps a copy of the app so it opens instantly and works without a connection.
   each file refreshes in the background after it is served. bump VERSION to drop every saved file at once. */
var VERSION = 'rebuild-2';
var FILES = ['./', 'index.html', 'css/app.css', 'js/rig.js', 'js/exercises.js', 'js/programs.js', 'js/app.js',
  'fonts/jost-latin-wght-normal.woff2', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'manifest.webmanifest'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('rebuild-') === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
/* saved copy first, so a slow phone on a weak signal opens at once. the fresh copy is fetched behind it for next time */
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(VERSION).then(function (c) {
    return c.match(e.request, { ignoreSearch: true }).then(function (hit) {
      var fresh = fetch(e.request).then(function (res) {
        if (res && res.status === 200) c.put(e.request, res.clone());
        return res;
      }).catch(function () { return hit; });
      return hit || fresh;
    });
  }));
});
