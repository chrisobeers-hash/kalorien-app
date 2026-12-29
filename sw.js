// Seite: Netz zuerst, damit Updates sofort ankommen; nach 3 s ohne Antwort kommt die gespeicherte Fassung.
// Dateien mit ?v=: gespeicherte Fassung zuerst. Bei jeder Änderung an app.js oder foods.js die Nummer hier und in index.html erhöhen.
const C = 'kal-shell-v2';
const FILES = ['./', 'index.html', 'app.js?v=2', 'foods.js?v=2', 'manifest.json', 'icon-192.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  // Nur eigene alte Caches löschen. Einträge und Schlüssel liegen im localStorage und bleiben unberührt.
  for (const k of await caches.keys()) if (k.startsWith('kal-shell-') && k !== C) await caches.delete(k);
  await clients.claim();
})()));

const cached = async req => {
  const c = await caches.open(C);
  return await c.match(req) || (req.mode === 'navigate' ? await c.match('index.html') : undefined);
};
async function answer(req, network) {
  const slow = new Promise(r => setTimeout(r, 3000, 'slow'));
  const first = await Promise.race([network.catch(() => null), slow]);
  if (first && first !== 'slow' && first.status < 400) return first;
  return await cached(req) || (first === 'slow' ? network : first) || Response.error();
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.searchParams.has('v')) return e.respondWith(cached(e.request).then(r => r || fetch(e.request)));
  const network = fetch(e.request);
  e.waitUntil(network.then(r => {
    if (!r.ok) return; // Fehlerseiten nie speichern
    const copy = r.clone();
    return caches.open(C).then(c => c.put(e.request, copy));
  }).catch(() => {}));
  e.respondWith(answer(e.request, network));
});
