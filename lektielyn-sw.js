/* Kun push, ingen cache eller ændring af quizsernes netværksadfærd. */
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
self.addEventListener("push",event=>{
 event.waitUntil((async()=>{
  let msg={};try{msg=event.data?.json()||{}}catch{}
  const page=["home","family","duels"].includes(msg.page)?msg.page:"home";
  await self.registration.showNotification(typeof msg.title==="string"?msg.title:"🦊 Lektielyn",{
   body:typeof msg.body==="string"?msg.body:"Der er nyt i Lektielyn.",
   icon:new URL("lyn-192.png",self.registration.scope).href,
   badge:new URL("lyn-48.png",self.registration.scope).href,
   tag:typeof msg.tag==="string"?msg.tag:"lektielyn",
   data:{page},
  });
 })());
});
self.addEventListener("notificationclick",event=>{
 event.notification.close();
 const page=["home","family","duels"].includes(event.notification.data?.page)?event.notification.data.page:"home";
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
  const scope=new URL(self.registration.scope);
  const client=windows.find(c=>{const u=new URL(c.url);return u.origin===scope.origin&&u.pathname.startsWith(scope.pathname)});
  if(client){try{await client.focus();client.postMessage({type:"LEKTIELYN_NAV",page});return}catch{}}
  const target=new URL(self.registration.scope);target.searchParams.set("notification",page);
  await self.clients.openWindow(target.href);
 })());
});
