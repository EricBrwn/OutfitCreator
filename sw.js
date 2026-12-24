// Service worker: the app works offline and opens instantly.
// Whenever you change any file, bump VERSION so phones download the new version.
const VERSION = 'outfitcreator-v10';
const CORE = ["./", "index.html", "i18n.js", "engine.js", "trips.js", "app.js", "manifest.json", "icon-192.png", "icon-512.png", "i/a1.jpg", "i/b1.jpg", "i/c1.jpg", "i/c2.jpg", "i/c3.jpg", "i/c4.jpg", "i/c5.jpg", "i/c6.jpg", "i/f1.jpg", "i/g1.jpg", "i/h1.jpg", "i/h2.jpg", "i/h3.jpg", "i/h4.jpg", "i/h5.jpg", "i/j1.jpg", "i/j2.jpg", "i/j3.jpg", "i/j4.jpg", "i/k1.jpg", "i/k2.jpg", "i/k3.jpg", "i/k4.jpg", "i/k5.jpg", "i/k6.jpg", "i/l1.jpg", "i/l2.jpg", "i/m1.jpg", "i/m2.jpg", "i/o1.jpg", "i/o2.jpg", "i/o3.jpg", "i/p1.jpg", "i/p2.jpg", "i/p3.jpg", "i/p4.jpg", "i/p5.jpg", "i/s1.jpg", "i/s2.jpg", "i/s3.jpg", "i/s4.jpg", "i/s5.jpg", "i/s6.jpg", "i/s7.jpg", "i/s8.jpg", "i/s9.jpg", "i/t1.jpg", "i/t10.jpg", "i/t11.jpg", "i/t2.jpg", "i/t3.jpg", "i/t4.jpg", "i/t5.jpg", "i/t6.jpg", "i/t7.jpg", "i/t8.jpg", "i/t9.jpg", "i/th1.jpg", "i/v1.jpg", "i/v2.jpg", "i/w1.jpg", "i/x1.jpg", "i/x2.jpg", "i/x3.jpg", "i/x4.jpg", "i/z1.jpg", "i/z2.jpg", "i/z3.jpg"];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // weather and GitHub requests go straight to the network
  if (/\.(jpg|png)$/.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { const cp = res.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); return res; })));
  } else {
    e.respondWith(fetch(e.request).then(res => { const cp = res.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); return res; }).catch(() => caches.match(e.request)));
  }
});
