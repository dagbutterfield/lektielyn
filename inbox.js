/* Personlig indbakke – brugeridentiteten og læsestatus kontrolleres på serveren. */
(function(root){
'use strict';
let ctx=null,dialog=null,timer=null;
const $=id=>document.getElementById(id), el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
function button(text,fn,cls){const b=el('button',text,cls);b.type='button';b.addEventListener('click',fn);return b}
function formatNames(names){const list=(names||[]).filter(Boolean);if(!list.length)return '';try{return new Intl.ListFormat('da',{type:'conjunction'}).format(list)}catch{return list.join(', ')}}
function dateLabel(i){if(!i.day&&!i.at)return 'Tidligere';try{const d=i.at?new Date(i.at):new Date(i.day+'T12:00:00+01:00');return new Intl.DateTimeFormat('da-DK',{timeZone:'Europe/Copenhagen',day:'numeric',month:'short',...(i.exact?{hour:'2-digit',minute:'2-digit'}:{})}).format(d)}catch{return 'Tidligere'}}
function clearSlot(id){const n=$(id);if(n){n.replaceChildren();n.hidden=true}}
function close(){if(dialog?.open&&dialog.close)dialog.close();else if(dialog)dialog.removeAttribute('open');if(dialog){dialog.classList.remove('inbox-fallback');dialog.hidden=true}const b=$('inboxBell')?.querySelector('button');b?.focus()}
function reset(){if(timer){clearInterval(timer);timer=null}if(dialog){close();dialog.remove();dialog=null}ctx=null;clearSlot('inboxBell');clearSlot('inboxCard')}
function mount(config){
 if(!config?.owner){reset();return}
 if(ctx?.owner!==config.owner||ctx?.mode!==config.mode){reset();ctx={...config,data:null,busy:false,error:'',filter:'all',animate:false,prior:new Set(),loaded:false};timer=setInterval(()=>{if(!document.hidden&&($('inboxBell')||$('inboxCard')))refresh()},45000);refresh()}
 else {ctx.request=config.request;ctx.navigate=config.navigate;ctx.name=config.name}
 paint();
}
function valid(data){return data&&Array.isArray(data.items)&&data.recognition&&Number.isFinite(Number(data.unread))}
async function refresh(keys=null){
 const c=ctx;if(!c||c.busy)return false;c.busy=true;c.error='';
 try{
  const res=await c.request(keys?'inbox_read':'inbox',keys?{keys}:{});if(ctx!==c)return false;
  if(!valid(res?.inbox))throw Error('Kunne ikke hente notifikationer.');
  const data=res.inbox;const recognitions=data.items.filter(i=>i.kind===(c.mode==='lyn'?'clap':'osu')&&!i.read);
  const fresh=recognitions.some(i=>!c.prior.has(i.id));c.animate=c.animate||(c.mode==='lyn'&&fresh);
  c.prior=new Set(data.items.filter(i=>i.kind==='clap'||i.kind==='osu').map(i=>i.id));c.data=data;c.loaded=true;
  return true;
 }catch(e){if(ctx===c)c.error='Kunne ikke hente notifikationer. Prøv igen.';return false}
 finally{if(ctx===c){c.busy=false;paint();if(dialog?.open)renderDialog()}}
}
function paint(){
 const c=ctx;if(!c)return;const bell=$('inboxBell'),card=$('inboxCard');
 const data=c.data,n=data?.unread||0;
 if(bell){
  bell.hidden=false;let b=bell.querySelector('button');if(!b){b=button('🔔',open,'ack-bell');bell.replaceChildren(b)}
  b.setAttribute('aria-label','Notifikationer'+(n?' – '+n+' ulæste':''));b.title='Notifikationer';
  const prior=b.querySelector('.ack-count');if(n){if(prior)prior.textContent=n>99?'99+':n;else b.append(el('span',n>99?'99+':n,'ack-count'))}else prior?.remove();
 }
 if(card){
  const r=data?.recognition;card.hidden=!r||!(r.total||r.today||r.week);if(card.hidden){card.replaceChildren();return}
  const sig=JSON.stringify([r,n,c.name,c.mode]);if(card.dataset.sig===sig&&card.children.length)return;card.dataset.sig=sig;
  const isLyn=c.mode==='lyn',wrap=el('section',null,'ack-summary '+(isLyn?'ack-lyn':'ack-karate')),icon=el('div',isLyn?'🦊':'👊','ack-symbol');icon.setAttribute('aria-hidden','true');
  if(c.animate&&isLyn){icon.classList.add('ack-jubilee');c.animate=false}
  const content=el('div',null,'ack-content');const title=el('strong',r.today?(isLyn?'Godt gået'+(c.name?', '+c.name:'')+'!':'Osu! Nye hilsner i dag'):(isLyn?'Du bliver heppet på!':'Dine OSU-hilsner'));
  const names=formatNames(r.today?r.todayNames:r.recentNames);const msg=el('p',names?(r.today?(isLyn?names+' har klappet for dig i dag.':names+' har givet dig OSU i dag.'):(isLyn?'Senest klap fra '+names+'.':'Senest OSU fra '+names+'.')):(isLyn?'Du har fået klap fra familien.':'Du har fået OSU fra karatevenner.'));
  const counters=el('div',null,'ack-stats');counters.append(el('span',`${r.today||0} i dag`),el('span',`${r.week||0} i ugen`));if(!isLyn)counters.append(el('span',`${r.total||0} i alt`));
  content.append(title,msg,counters);const action=button('Se alle ›',()=>open('recognition'),'ack-more');wrap.append(icon,content,action);card.replaceChildren(wrap);
 }
}
function open(filter='all'){
 if(!ctx)return;ctx.filter=typeof filter==='string'?filter:'all';
 if(!dialog){dialog=el('dialog',null,'ack-dialog');dialog.setAttribute('aria-labelledby','ack-inbox-title');dialog.addEventListener('close',()=>{dialog.hidden=true;$('inboxBell')?.querySelector('button')?.focus()});dialog.addEventListener('click',e=>{if(e.target===dialog){const rect=dialog.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)close()}});document.body.append(dialog)}
 dialog.hidden=false;renderDialog();if(!dialog.open){if(dialog.showModal){try{dialog.showModal()}catch{dialog.setAttribute('open','');dialog.classList.add('inbox-fallback')}}else{dialog.setAttribute('open','');dialog.classList.add('inbox-fallback')}}
 refresh();
}
function renderDialog(){
 const c=ctx;if(!dialog||!c)return;const scroll=dialog.querySelector('.ack-list')?.scrollTop||0;const data=c.data,items=data?.items||[],n=data?.unread||0,head=el('div',null,'ack-dialog-head'),h=el('h2','🔔 Notifikationer');h.id='ack-inbox-title';const x=button('✕',close,'ack-close');x.setAttribute('aria-label','Luk notifikationer');head.append(h,x);
 const intro=el('p',n?`${n} ulæste besked${n===1?'':'er'}`:'Se dine anerkendelser og begivenheder, også uden push.','ack-muted');
 const tabs=el('div',null,'ack-tabs');for(const [k,label] of [['all','Alle'],['unread','Ulæste'],['recognition',c.mode==='lyn'?'Klap 👏':'OSU 👊']]){const b=button(label,()=>{c.filter=k;renderDialog()});b.setAttribute('aria-pressed',String(c.filter===k));tabs.append(b)}
 const toolbar=el('div',null,'ack-toolbar');const mark=button('Markér alle som læst',()=>refresh(items.filter(i=>!i.read).map(i=>i.id)));mark.disabled=c.busy||!n;const reload=button('Opdatér',()=>refresh());reload.disabled=c.busy;toolbar.append(mark,reload);
 const list=el('div',null,'ack-list');list.setAttribute('aria-live','polite');
 if(c.error)list.append(el('p',c.error,'ack-error'));
 const visible=items.filter(i=>c.filter==='all'||c.filter==='unread'&&!i.read||c.filter==='recognition'&&i.kind===(c.mode==='lyn'?'clap':'osu'));
 if(!visible.length)list.append(el('p',c.busy?'Henter notifikationer…':c.filter==='unread'?'Ingen ulæste beskeder.':'Ingen beskeder endnu.','ack-empty'));
 for(const i of visible){const row=el('article',null,'ack-item'+(i.read?'':' ack-unread'));const main=el('div',null,'ack-message');main.append(el('strong',i.title),el('p',i.body),el('small',dateLabel(i)));if(!i.read)main.append(el('span','Ny','ack-new'));const opts=el('div',null,'ack-item-actions');
 const go=button('Se ›',async()=>{if(ctx!==c)return;if(!i.read)await refresh([i.id]);if(ctx!==c)return;close();c.navigate(i.page)},'ack-more');opts.append(go);if(!i.read){const b=button('✓',()=>refresh([i.id]),'ack-read');b.disabled=c.busy;b.setAttribute('aria-label','Markér som læst: '+i.title);opts.append(b)}row.append(main,opts);list.append(row)}
 dialog.replaceChildren(head,intro,tabs,toolbar,list);list.scrollTop=scroll;
}
window.addEventListener('focus',()=>{if(ctx&&!document.hidden)refresh()});document.addEventListener('visibilitychange',()=>{if(ctx&&!document.hidden)refresh()});
root.ACK_INBOX={mount,refresh,close};
})(window);
