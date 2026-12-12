// Bump VERSION when changing the shell. content.json refreshes independently.
const VERSION='1.1.1';
const SHELL='baqoon-shell-'+VERSION, PAGES='baqoon-mushaf-v1';
const SHELL_URLS=['./','./index.html','./styles.css?v=1.1.1','./app.js?v=1.1.1','./core.js?v=1.1.1','./theme-init.js?v=1.1.1','./content.json','./manifest.json','./public/family.webp','./public/fonts/amiri-regular.woff2','./public/fonts/amiri-bold.woff2','./public/fonts/aref-ruqaa-bold.woff2','./public/icons/icon-192.png','./public/icons/icon-512.png','./public/icons/maskable-512.png','./public/icons/apple-touch-icon.png','./public/mushaf-manifest.json','./public/TANZIL-LICENSE.txt'];
const QUICK_PAGES=[1,440,441,442,443,444,445].map(n=>'./public/mushaf/'+String(n).padStart(3,'0')+'.png');
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const shell=await caches.open(SHELL), pages=await caches.open(PAGES);
  await Promise.all([shell.addAll(SHELL_URLS),pages.addAll(QUICK_PAGES)]);
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('baqoon-shell-')&&key!==SHELL)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request, url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin)return;
  event.respondWith((async()=>{
    const isPage=/\/public\/mushaf\/\d{3}\.png$/.test(url.pathname);
    const cache=await caches.open(isPage?PAGES:SHELL);
    if(request.mode==='navigate'||url.pathname.endsWith('/content.json')){
      try{
        const response=await fetch(request);
        if(response.ok)await cache.put(request,response.clone());
        if(response.ok)return response;
      }catch{}
      const saved=await cache.match(request)||await cache.match(request.mode==='navigate'?'./index.html':'./content.json');
      return saved||new Response('المحتوى غير محفوظ. اتصل بالإنترنت.',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}});
    }
    const saved=await cache.match(request);if(saved)return saved;
    try{const response=await fetch(request);if(response.ok)await cache.put(request,response.clone());return response;}
    catch{return new Response('',{status:503});}
  })());
});
