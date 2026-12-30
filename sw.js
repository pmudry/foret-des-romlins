// L'application : le réseau d'abord pour avoir la dernière version, la copie gardée quand il n'y a pas internet.
const CACHE = 'romlins-app-1', BASE = new URL('./', self.location).href;
const FICHIERS = ['./', 'peerjs.min.js', 'qrcode.js', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png', 'icone-180.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'no-cache' })))));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('romlins-app-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

const page = async e => {
  const c = await caches.open(CACHE);
  const reseau = fetch(e.request.url, { cache: 'no-cache' }).then(async r => { if (r.ok) await c.put(BASE, r.clone()); return r; });
  e.waitUntil(reseau.catch(() => {}));
  const lent = new Promise(ok => setTimeout(ok, 5000));
  try { const r = await Promise.race([reseau, lent]); if (r && r.ok) return r; } catch {}
  return await c.match(BASE) || reseau;
};
const fichier = async e => {
  const c = await caches.open(CACHE), garde = await c.match(e.request);
  const reseau = fetch(e.request).then(async r => { if (r.ok || r.type === 'opaque') await c.put(e.request, r.clone()); return r; });
  if (!garde) return reseau;
  e.waitUntil(reseau.catch(() => {}));
  return garde;
};
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.href.startsWith(BASE + 'v1/')) return; // la première version reste à part
  if (e.request.mode === 'navigate' && (u.href.split(/[?#]/)[0] === BASE || u.href.startsWith(BASE + 'index.html'))) return e.respondWith(page(e));
  const police = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (police || u.href.startsWith(BASE) && !u.search && /\.(js|png|webmanifest)$/.test(u.pathname)) e.respondWith(fichier(e));
});
