const cacheName='dofu-shell-__VERSION__'
const assets=['/','/index.html','/logo.png','/supabase.js']
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName)
 await cache.addAll(assets.map(path=>new Request(path,{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('dofu-shell-')&&key!==cacheName)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(event.request.method!=='GET'||url.origin!==location.origin||!assets.includes(url.pathname))return
 event.respondWith((async()=>{
  const cached=await caches.match(url.pathname,{cacheName})
  if(!self.navigator.onLine&&cached)return cached
  try{
   const response=await fetch(event.request,{signal:AbortSignal.timeout(6000)})
   if(response.ok||!cached)return response
  }catch(error){if(!cached)throw error}
  return cached
 })())
})
