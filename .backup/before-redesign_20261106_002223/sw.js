self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
 let target=new URL(event.notification.data?.url||'/keo-cua-toi',self.location.origin);
 if(target.origin!==self.location.origin)target=new URL('/keo-cua-toi',self.location.origin);
 const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
 const existing=windows.find(client=>new URL(client.url).origin===self.location.origin);
 if(existing){await existing.navigate(target.href);await existing.focus()}else await self.clients.openWindow(target.href);
 })());
});
