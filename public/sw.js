/* Service worker SIMBK.
   - Berkas tampilan: utamakan jaringan, pakai salinan saat luring.
   - /api/ TIDAK PERNAH disimpan: data siswa tidak boleh tertinggal di cache perangkat.
   Naikkan VERSI setiap kali berkas di folder public/ berubah. */
const VERSI = 'simbk-v2-14';
const INTI = ['/', '/app.css', '/app.js', '/manifest.webmanifest', '/ikon/simbk.svg', '/ikon/simbk-192.png'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(VERSI).then((c) => c.addAll(INTI)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== VERSI).map((x) => caches.delete(x)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) { const salin = res.clone(); caches.open(VERSI).then((c) => c.put(e.request, salin)); }
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('/')))
  );
});
