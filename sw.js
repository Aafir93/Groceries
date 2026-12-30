// v202 fresh: network-first shell, never cache Firebase APIs.
const CACHE="family-groceries-v202";
const SHELL=["./","./index.html","./style.css?v=202","./app.js?v=202","./config.js?v=202","./seed.js?v=202","./manifest.json","./icons/icon-192.png","./icons/icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE)
  .then(c=>Promise.all(SHELL.map(u=>fetch(new Request(u,{cache:"reload"}))
    .then(r=>{if(r.ok)return c.put(u,r)})))).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys()
  .then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k))))
  .then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);
  if(e.request.method!=="GET"||/googleapis|gstatic|firebase/.test(u.hostname))return;
  e.respondWith(fetch(e.request,{cache:"no-store"}).then(r=>{
    const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c));return r;
  }).catch(()=>caches.match(e.request).then(r=>r||caches.match("./index.html"))))});
