/* Giúp ứng dụng mở được khi mất mạng. */
var C = 'tanduc-v4';
var CORE = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'css/app.css', 'js/core.js', 'js/demo.js', 'js/app.js', 'js/student.js', 'js/learn.js', 'js/staff.js', 'js/main.js', 'fonts/nunito-latin-wght-normal.woff2', 'fonts/nunito-latin-ext-wght-normal.woff2', 'fonts/nunito-vietnamese-wght-normal.woff2', 'icons/icon-192.png', 'vendor/katex/katex.min.css', 'vendor/katex/katex.min.js', 'vendor/katex/mhchem.min.js', 'vendor/katex/fonts/KaTeX_Main-Regular.woff2', 'vendor/katex/fonts/KaTeX_Math-Italic.woff2', 'vendor/katex/fonts/KaTeX_Size1-Regular.woff2', 'vendor/katex/fonts/KaTeX_Size2-Regular.woff2'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(C).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== C && x.indexOf('tanduc-v') === 0; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  var fixed = /\/(vendor|fonts|icons)\//.test(u.pathname);
  function net() { return fetch(e.request).then(function (r) { if (r.ok) { var k = r.clone(); caches.open(C).then(function (c) { c.put(e.request, k); }); } return r; }); }
  function old() { return caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || (e.request.mode === 'navigate' ? caches.match('index.html') : undefined); }); }
  if (fixed) { e.respondWith(old().then(function (r) { return r || net(); })); return; }
  e.respondWith(new Promise(function (ok, no) { var done = false, t = setTimeout(function () { old().then(function (r) { if (r && !done) { done = true; ok(r); } }); }, 3000);
    net().then(function (r) { clearTimeout(t); if (!done) { done = true; ok(r); } }, function (x) { clearTimeout(t); old().then(function (r) { if (!done) { done = true; r ? ok(r) : no(x); } }); }); }));
});
