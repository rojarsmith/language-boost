// Do not persist transcripts, credentials, model responses or private audio.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  if(event.request.mode==='navigate') event.respondWith(fetch(event.request).catch(()=>new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><h2>聲日和 · 暫時離線</h2><p>請確認電腦和手機在同一網路，並已啟動聲日和。</p><a href="/">重新連線</a>',
    {headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'}})));
});
