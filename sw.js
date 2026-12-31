const cache='alz-shell-research-v2';
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(['./','./index.html','./app.js?v=research2','./engine.js?v=pages1','./colab.js','./gemini-review.js?v=research2'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(Promise.all(['alz-shell-pages-v1','alz-shell-v1','alz-shell-gemini-v2','alz-shell-gemini-v3'].map(name=>caches.delete(name))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('./index.html')));return}e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request)))});
