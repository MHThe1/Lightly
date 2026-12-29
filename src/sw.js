// Keeps the app itself on the device so it opens without a connection. Photos never pass through here.
// The build fills in the file list; a new list makes a new cache, which takes over the next time the app starts.
const FILES = __FILES__, CACHE = 'lightly-__VERSION__';

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('lightly-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
));
self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), found = await cache.match(request.mode === 'navigate' ? '/' : request, { ignoreVary: true });
    if (found) return found;
    const answer = await fetch(request);
    // the HEIC decoder is large, so it is kept only once it has been needed
    if (answer.ok && url.pathname.startsWith('/assets/')) await cache.put(request, answer.clone()).catch(() => {});
    return answer;
  })());
});
