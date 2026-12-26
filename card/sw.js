/* sw.js: answers one address, simi-bharaj.vcf, with the contact file built on the phone.
   a phone that opens a contact file from a real address shows its own "add contact" screen,
   which a file made inside the page cannot do. every other request is left alone. */
importScripts('vcard.js');

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || !/\/simi-bharaj\.vcf$/.test(u.pathname)) return;
  e.respondWith(self.simiCard.build().then(function (v) {
    return new Response(v, { headers: { 'Content-Type': 'text/vcard; charset=utf-8', 'Cache-Control': 'no-store' } });
  }));
});
