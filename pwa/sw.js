const CACHE_PREFIX=`habit-seasons:${self.registration.scope}:`;
const CACHE=`${CACHE_PREFIX}__BUILD_VERSION__`;
const ASSETS=__PRECACHE_ASSETS__;
// Bind navigation HTML to the same release as the hashed assets. The CDN
// may still serve the previous release for / or /index.html during rollout.
const HTML=__APP_HTML__;
const home=new URL('./',self.registration.scope);
const index=new URL('./index.html',home);
function shell(){
 return new Response(HTML,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
}
async function install(){
 const cache=await caches.open(CACHE);
 await cache.addAll(ASSETS);
 for(const asset of ASSETS.filter(path=>/\.(js|css)$/.test(path))){
  const response=await cache.match(new URL(asset,home).href);
  const type=response?.headers.get('content-type')||'';
  if(!(asset.endsWith('.js')?/javascript|ecmascript/i:/text\/css/i).test(type)){
   throw new Error('Invalid offline asset: '+asset);
  }
 }
}
self.addEventListener('install',event=>{
 event.waitUntil(install());
});
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys()
  .then(keys=>Promise.all(keys.filter(key=>key.startsWith(CACHE_PREFIX)&&key!==CACHE).map(key=>caches.delete(key))))
  .then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
 const navigation=event.request.mode==='navigate';
 if(url.pathname===home.pathname||url.pathname===index.pathname){
  if(navigation&&url.searchParams.has('recover')){
   event.respondWith(fetch(event.request,{cache:'no-store'}).then(r=>r.ok?r:shell()).catch(shell));
  }else event.respondWith(Promise.resolve(shell()));
  return;
 }
 const known=ASSETS.some(asset=>new URL(asset,self.registration.scope).pathname===url.pathname);
 if(!known&&event.request.mode!=='navigate')return;
 event.respondWith(caches.open(CACHE).then(cache=>cache.match(event.request)).catch(()=>null).then(async cached=>{
  if(cached)return cached;
  try{return await fetch(event.request)}
  catch(error){
   if(navigation)return shell();
   throw error;
  }
 }));
});
self.addEventListener('message',event=>{
 if(event.data?.type==='ACTIVATE_UPDATE')self.skipWaiting();
});
