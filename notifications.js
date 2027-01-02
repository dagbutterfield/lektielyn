/* Lektielyn 2.5. Kun brugerens egen enhed beder om browserens tilladelse. */
(function(root){
 "use strict";
 const DEV="lektielyn-push-device-v1", OWNER="lektielyn-push-owner-v1";
 const pageToTab={home:0,duels:1,family:4};
 const chooseTab=value=>Object.hasOwn(pageToTab,value)?pageToTab[value]:0;
 const defaultPrefs=required=>({streak:true,goal:true,family:required!==false,social:true,weekly:true,streakAt:"18:00",goalAt:"19:00"});
 const toBytes=value=>Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(value.length/4)*4,"=")),c=>c.charCodeAt(0));
 const validTime=value=>/^(0[8-9]|1[0-9]|20):[0-5][0-9]$/.test(value);
 const identity=s=>s.me?.name?(s.address||"")+"/"+s.me.name.toLowerCase():"";
 function device(){
  let id=localStorage.getItem(DEV);
  if(!id){id=crypto.randomUUID();localStorage.setItem(DEV,id)}
  return id;
 }
 function isStandalone(){return !!(navigator.standalone||matchMedia("(display-mode: standalone)").matches)}
 function isIOS(){return /iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1}
 function capabilities(){
  if(isIOS()&&!isStandalone())return "install";
  if(!root.isSecureContext||!("serviceWorker" in navigator)||!("PushManager" in root)||!("Notification" in root))return "unsupported";
  if(Notification.permission==="denied")return "denied";
  return "ready";
 }
 async function registration(){
  const scope=new URL("./",location.href).href;
  const reg=await navigator.serviceWorker.register("./lektielyn-sw.js",{scope:"./",updateViaCache:"none"});
  const active=reg.active?reg:await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(new Error("Notifikationstjenesten kunne ikke startes.")),12000))]);
  if(active.scope!==scope)throw new Error("Forkert app-område.");
  return active;
 }
 async function unlinkLocal(){
  try{
   const marker=localStorage.getItem(OWNER);
   if(!marker)return;
   const reg=await navigator.serviceWorker?.getRegistration(new URL("./",location.href).href);
   const sub=await reg?.pushManager.getSubscription();
   if(sub)await sub.unsubscribe();
   localStorage.removeItem(OWNER);
  }catch{}
 }
 async function syncOwner(s){
  try{const marker=localStorage.getItem(OWNER);if(marker&&marker!==identity(s))await unlinkLocal()}catch{}
 }
 function listen(navigate){
  if(!("serviceWorker" in navigator))return ()=>{};
  const listener=ev=>{if(ev.data?.type==="LEKTIELYN_NAV")navigate(chooseTab(ev.data.page))};
  navigator.serviceWorker.addEventListener("message",listener);
  return ()=>navigator.serviceWorker.removeEventListener("message",listener);
 }
 function initialTab(){return chooseTab(new URLSearchParams(location.search).get("notification"))}
 const prefsFields=[
  ["streak","🔥 Påmindelse om streak","Kun hvis du har trænet under 2 minutter."],
  ["goal","🎯 Påmindelse om dagsmål","Kun hvis du mangler at nå 10 minutter."],
  ["family","🦊 Fælles familiemål","Familien når målet, fælles medaljer og en påmindelse til familieejeren hvis aktive deltagere mangler."],
  ["social","👏 Klap og dueller","Når nogen hepper på dig eller din duel er klar."],
  ["weekly","📅 Ugeopsummering","Søndag aften: dine måldage og familiens fælles mål, hvis du har valgt familiebeskeder."]
 ];
 function create(React){
  const h=React.createElement,{useState,useEffect,useRef}=React;
  function Settings({s,request,busy}){
   const required=s.familyProgress?.members.find(p=>p.name===s.me?.name)?.required;
   const [open,setOpen]=useState(false),[loading,setLoading]=useState(false),[server,setServer]=useState(null),[prefs,setPrefs]=useState(defaultPrefs(required)),[reg,setReg]=useState(null),[sub,setSub]=useState(null),[notice,setNotice]=useState(""),[mode,setMode]=useState(""),[dirty,setDirty]=useState(false);
   const live=useRef(true);
   useEffect(()=>{live.current=true;return()=>{live.current=false}},[]);
   const who=identity(s);
   async function load(){
    setLoading(true);setNotice("");setMode(capabilities());
    try{
     if(capabilities()==="unsupported"||capabilities()==="install"){setServer(null);return}
     await syncOwner(s);
     const data=await request("push_state",{device:device()});
     if(!data?.push)throw Error("Kunne ikke hente notifikationsindstillinger. Prøv igen.");
     if(!live.current)return;
     setServer(data.push);setPrefs(data.push.prefs||defaultPrefs(required));setDirty(false);
     if(capabilities()==="ready"||capabilities()==="denied"){
      const r=await registration(),subscription=await r.pushManager.getSubscription();
      if(!live.current)return;
      setReg(r);setSub(subscription);
      if(data.push.enabled&&!subscription){await request("push_unsubscribe",{device:device()});setServer({...data.push,enabled:false})}
     }
    }catch(error){if(live.current)setNotice(error.message||"Kunne ikke hente notifikationer.")}finally{if(live.current)setLoading(false)}
   }
   useEffect(()=>{if(open&&who)load()},[open,who]);
   function update(key,value){setPrefs(old=>({...old,[key]:value}));setDirty(true)}
   async function enable(){
    if(!reg||!server?.ready||!server.key||loading)return;
    if(!validTime(prefs.streakAt)||!validTime(prefs.goalAt)){setNotice("Vælg et tidspunkt mellem 08.00 og 20.59.");return}
    setLoading(true);setNotice("");
    let subscription=null;
    try{
     // subscribe udføres direkte fra brugerens klik (vigtigt på iOS).
     subscription=sub||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:toBytes(server.key)});
     const data=subscription.toJSON();
     if(!data.endpoint||!data.keys?.p256dh||!data.keys?.auth)throw Error("Enheden returnerede ikke en gyldig push-nøgle.");
     data.keys.p256dh=data.keys.p256dh.replace(/=+$/g,"");data.keys.auth=data.keys.auth.replace(/=+$/g,"");
     const result=await request("push_subscribe",{device:device(),subscription:data,prefs});
     if(!result?.push?.enabled)throw Error("Notifikationer kunne ikke gemmes. Prøv igen.");
     localStorage.setItem(OWNER,who);
     setSub(subscription);setServer(result.push);setPrefs(result.push.prefs);setDirty(false);setMode(capabilities());setNotice("✅ Notifikationer er aktiveret på denne enhed.");
    }catch(error){
     if(subscription&&!server.enabled){try{await subscription.unsubscribe()}catch{}setSub(null)}
     setMode(capabilities());setNotice(Notification.permission==="denied"?"Tillad notifikationer i enhedens indstillinger, og prøv igen.":error.message||"Kunne ikke aktivere notifikationer.")
    }finally{setLoading(false)}
   }
   async function save(){
    if(!validTime(prefs.streakAt)||!validTime(prefs.goalAt)){setNotice("Vælg et tidspunkt mellem 08.00 og 20.59.");return}
    setLoading(true);setNotice("");
    try{const result=await request("push_save",{device:device(),prefs});if(!result?.push?.enabled)throw Error("Kunne ikke gemme indstillinger.");setPrefs(result.push.prefs);setServer(result.push);setDirty(false);setNotice("✅ Indstillinger gemt.")}catch(e){setNotice(e.message)}finally{setLoading(false)}
   }
   async function disable(){
    setLoading(true);setNotice("");
    try{const result=await request("push_unsubscribe",{device:device()});if(!result?.push||result.push.enabled)throw Error("Kunne ikke deaktivere notifikationer.");
     setServer(result.push);try{await sub?.unsubscribe()}catch{}localStorage.removeItem(OWNER);setSub(null);setNotice("Notifikationer er slået fra på denne enhed.")
    }catch(e){setNotice(e.message)}finally{setLoading(false)}
   }
   async function test(){
    setLoading(true);setNotice("");
    try{const result=await request("push_test",{device:device()});if(!result?.push?.enabled)throw Error("Kunne ikke sende testbesked.");setNotice("Testbesked sendt til køen. Se efter den på din enhed – normalt inden for kort tid, ellers op til 5 minutter.")}catch(e){setNotice(e.message)}finally{setLoading(false)}
   }
   if(!s.me?.name)return null;
   const enabled=!!(server?.enabled&&sub);
   const times=Array.from({length:26},(_,i)=>String(8+Math.floor(i/2)).padStart(2,"0")+":"+(i%2?"30":"00"));
   function timeField(key,label){return h("label",{className:"ln-time"},h("span",null,label),h("select",{value:prefs[key],onChange:e=>update(key,e.target.value),"aria-label":label,disabled:loading},[...new Set([...times,prefs[key]])].sort().map(t=>h("option",{key:t,value:t},t))))}
   return h("details",{className:"panel ln-settings",open,onToggle:e=>setOpen(e.currentTarget.open)},
    h("summary",null,h("span",null,"🔔 Notifikationer"),h("span",{className:enabled?"ln-enabled":"ln-status"},enabled?"Aktive":"Indstillinger")),
    h("p",null,"Vælg de beskeder, du vil modtage på denne enhed. Du får kun påmindelser om mål, du endnu ikke har nået."),
    mode==="install"?h("div",{className:"ln-info"},h("b",null,"Tilføj Lektielyn til hjemmeskærmen"),h("p",null,"Åbn Lektielyn i Safari, tryk Del → Føj til hjemmeskærm. Åbn derefter ræveikonet og gå til Familie → Notifikationer. På iPhone og iPad kræves version 16.4 eller nyere.")):
    mode==="unsupported"?h("p",{className:"ln-info"},"Denne browser understøtter ikke Web Push. Prøv en opdateret browser."):
    h("div",null,
     mode==="denied"&&h("p",{className:"ln-info"},"Notifikationer er blokeret. Tillad dem i iPhones/iPads indstillinger eller i browserens webstedsindstillinger, og åbn Lektielyn igen."),
     loading&&!server&&h("p",{role:"status"},"Henter notifikationsindstillinger…"),
     server&&h("div",{className:"ln-fields"},prefsFields.map(([key,label,description])=>h("label",{className:"ln-check",key},
      h("input",{type:"checkbox",checked:!!prefs[key],onChange:e=>update(key,e.target.checked),disabled:loading}),
      h("div",null,h("b",null,label),h("small",null,description)))),
      prefs.streak&&timeField("streakAt","Tidspunkt for streakpåmindelse"),prefs.goal&&timeField("goalAt","Tidspunkt for dagsmålspåmindelse"),
      h("small",{className:"ln-muted"},"Dansk tid. Ingen automatiske påmindelser om fælles mål til frivillige deltagere. Sociale beskeder kommer mellem kl. 08 og 21.30."),
      !enabled?h("button",{type:"button",className:"primary full",disabled:loading||busy||!reg||!server.ready||mode==="denied",onClick:enable},"🔔 Aktivér notifikationer"):
       h("div",{className:"ln-actions"},dirty&&h("button",{type:"button",className:"primary full",disabled:loading||busy,onClick:save},"Gem ændringer"),
        h("button",{type:"button",className:"plain",disabled:loading||busy,onClick:test},"Send testbesked"),
        h("button",{type:"button",className:"plain",disabled:loading||busy,onClick:disable},"Slå fra på denne enhed"))),
     !server&&!loading&&mode!=="denied"&&h("button",{type:"button",className:"plain",onClick:load},"Prøv igen")),
    notice&&h("p",{className:"ln-notice",role:"status"},notice));
  }
  return {Settings};
 }
 const api={create,defaultPrefs,validTime,chooseTab,toBytes,identity,listen,initialTab,syncOwner,unlinkLocal};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.LEKTIELYN_PUSH=api;
})(typeof window!=="undefined"?window:globalThis);
