const CACHE = 'trenerbrettet-pwa-v90-schedule';
const ASSETS = [
  './', './index.html', './supabase-config.js', './game-formats.js', './training-planner.js', './training-pitch.js', './training-ui.js',
  './vendor/supabase.js', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(key => key.startsWith('trenerbrettet-pwa-') && key !== CACHE).map(key => caches.delete(key)))
  ).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const scope = new URL(self.registration.scope);
  const asset = ASSETS.find(path => new URL(path, scope).pathname === url.pathname);
  if (!asset) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cacheKey = new URL(asset, scope).href;
    try {
      const response = await fetch(event.request);
      if (response.ok && !url.search) await cache.put(cacheKey, response.clone());
      return response;
    } catch (error) {
      const cached = await cache.match(cacheKey);
      if (cached) return cached;
      throw error;
    }
  })());
});

self.addEventListener('push',event=>{let data={};try{data=event.data?.json()||{};}catch(_){return;}if(!data.title)return;event.waitUntil(self.registration.showNotification(data.title,{body:data.body||'',icon:'./icon-192.png',badge:'./icon-192.png',tag:data.tag||'tb-live',data:{url:data.url||'./live.html'}}));});
self.addEventListener('notificationclick',event=>{event.notification.close();const url=new URL(event.notification.data?.url||'./live.html',self.location.origin).href;event.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(all=>{for(const client of all){if(client.url===url){client.focus();return;}}return clients.openWindow(url);}));});
