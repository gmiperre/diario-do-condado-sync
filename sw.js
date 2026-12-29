/* Diário do Condado — service worker.
   Regra de ouro: a página (navegação) vem SEMPRE da rede primeiro.
   O cache só entra quando não há internet, para nunca prender ninguém numa versão antiga. */
const VERSION = 'v10.9-1';
const CACHE = `diario-${VERSION}`;
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(SHELL.map((url) => cache.add(new Request(url, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const fresh = await fetch(request, { cache: 'no-store' });
    if (fresh && fresh.ok) {
      cache.put(new Request('./index.html'), fresh.clone()).catch(() => {});
      cache.put(request, fresh.clone()).catch(() => {});
    }
    return fresh;
  } catch (err) {
    const hit = (await cache.match(request)) || (await cache.match('./index.html')) || (await cache.match('./'));
    if (hit) return hit;
    return new Response(
      '<!doctype html><meta charset="utf-8"><title>Diário do Condado</title>'
      + '<body style="font-family:system-ui;padding:2rem;background:#FAF6EC;color:#2F3A2C">'
      + '<h1>Sem internet agora</h1><p>O diário ainda não foi guardado neste aparelho. '
      + 'Abra uma vez com internet para poder usar offline depois.</p></body>',
      { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    );
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok) cache.put(request, fresh.clone()).catch(() => {});
    return fresh;
  } catch (err) {
    return new Response('', { status: 504, statusText: 'offline' });
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  /* Sincronização (Supabase) e qualquer outro domínio passam direto pela rede. */
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }
  if (url.pathname.endsWith('/sw.js')) return;
  event.respondWith(cacheFirst(request));
});

self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});
