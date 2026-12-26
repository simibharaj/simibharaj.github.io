/* vcard.js: builds the contact file on the phone.
   the number and email are stored scrambled and only put together when a person needs them,
   so anything that only reads the site's files never sees them. the page and sw.js both use this. */
(function (g) {
  var d = function (s) { return atob(s).split('').reverse().join(''); };
  var P = 'NDY0Nzc5NzM3NzEr', M = 'bW9jLmxpYW1nQGphcmFoYi5pbWlz';

  /* a contact file wraps long lines at 75 characters, each new piece starting with a space */
  var fold = function (line) { var out = []; while (line.length > 74) { out.push(line.slice(0, 74)); line = ' ' + line.slice(74); } out.push(line); return out.join('\r\n'); };
  var b64 = function (buf) { var b = new Uint8Array(buf), s = ''; for (var i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };

  var lines = function () {
    var nav = g.navigator || {}, apple = /iPhone|iPad|iPod|Macintosh/.test(nav.userAgent || '');
    var v = ['BEGIN:VCARD', 'VERSION:3.0', 'N:Bharaj;Simi;;;', 'FN:Simi Bharaj',
      'TITLE:Forward Deployed Engineer | Founder, Bella | Making Intelligence Operational',
      'TEL;TYPE=CELL:' + d(P), 'EMAIL;TYPE=INTERNET:' + d(M), 'URL:https://simibharaj.me'];
    if (apple) {
      /* apple contacts shows these as social profile rows */
      v.push('X-SOCIALPROFILE;TYPE=instagram:https://instagram.com/_simisim', 'X-SOCIALPROFILE;TYPE=linkedin:https://linkedin.com/in/simibharaj');
    } else {
      /* android contacts has no social rows, so the same two go in as websites */
      v.push('URL:https://instagram.com/_simisim', 'URL:https://linkedin.com/in/simibharaj');
    }
    return v;
  };

  g.simiCard = {
    tel: function () { return d(P); },
    mail: function () { return d(M); },
    /* gives back the finished contact file as text, with the photo when it can be loaded */
    build: function () {
      var v = lines(), done = function () { v.push('END:VCARD'); return v.map(fold).join('\r\n') + '\r\n'; };
      return fetch('contact.jpg').then(function (r) { return r.ok ? r.arrayBuffer() : null; })
        .then(function (buf) { if (buf) v.push('PHOTO;ENCODING=b;TYPE=JPEG:' + b64(buf)); return done(); })
        .catch(done);
    }
  };
})(self);
