const cache='alz-shell-gemini-v3';
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(['./','./index.html','./app.js','./engine.js','./colab.js','./gemini-review.js'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(Promise.all(['alz-shell-v1','alz-shell-gemini-v2'].map(name=>caches.delete(name))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('./index.html')));return}e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request)))});
