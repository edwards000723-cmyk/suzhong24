const root=self.registration.scope,namespace='szpreview:'+root+':',prefix=namespace+'b23297f705df6a:';
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(let k of await caches.keys())if(k.startsWith(namespace)&&!k.startsWith(prefix))await caches.delete(k);
 await self.clients.claim()
})()));
async function cached(no,key){
 const name=prefix+no;
 try{
 if(!await caches.has(name))return;
 const c=await caches.open(name),clip=await c.match(root+'audio/'+no+'-male.mp3'),page=await c.match(root+'scene/'+no+'/');
 if(!page||!clip||!clip.headers.get('x-guide-clip'))return;
 return key.endsWith('.mp3')?clip:page
 }catch{return}
}
self.addEventListener('fetch',ev=>{
 const req=ev.request;if(req.method!=='GET'||!req.url.startsWith(root))return;
 const path=new URL(req.url).pathname.slice(new URL(root).pathname.length);
 const page=/^scene\/(\d\d)\/(?:index\.html)?$/.exec(path),clip=/^audio\/(\d\d)-male\.mp3$/.exec(path);
 if(page&&req.mode==='navigate')ev.respondWith((async()=>{
  try{const r=await fetch(req,{cache:'no-cache'});if(r.status<500)return r;return await cached(page[1],root+'scene/'+page[1]+'/')||r}
  catch{return await cached(page[1],root+'scene/'+page[1]+'/')||new Response('<meta charset=utf-8><meta name=viewport content="width=device-width"><p>本景未保存，请联网重试。</p><button onclick="history.back()">返回上一页</button>',{status:503,headers:{'Content-Type':'text/html;charset=utf-8'}})}
 })());
 if(clip)ev.respondWith((async()=>{
  const r=await cached(clip[1],req.url);if(!r)return fetch(req);
  try{
  const bytes=await r.arrayBuffer(),n=bytes.byteLength,range=req.headers.get('range');
  const h={'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Content-Length':String(n)};
  if(n!==Number(r.headers.get('content-length'))||!n)return fetch(req);
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  if(Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')!==r.headers.get('x-guide-clip'))return fetch(req);
  if(!range)return new Response(bytes,{headers:h});
  const m=/^bytes=(\d*)-(\d*)$/i.exec(range);
  const start=m&&m[1]?+m[1]:Math.max(0,n-Number(m?.[2])),end=m&&m[1]&&m[2]?Math.min(n-1,+m[2]):n-1;
  if(!m||(!m[1]&&!m[2])||!(start<=end)||start>=n)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+n}});
  return new Response(bytes.slice(start,end+1),{status:206,headers:{...h,'Content-Length':String(end-start+1),'Content-Range':'bytes '+start+'-'+end+'/'+n}})
  }catch{return fetch(req)}
 })())
});
