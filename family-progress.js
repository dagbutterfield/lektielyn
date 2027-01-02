/* Lektielyn 2.4 – familieoversigt. Serveren beregner alle resultater. */
(function(root) {
  "use strict";
  const STREAK=120, GOAL=600;
  const subjects=["Matematik","Stavning","Grammatik","Blandet quiz","Engelsk","Geografi"];
  const levels=["0. klasse","7. klasse","Voksen","1.–3. klasse","4.–6. klasse"];
  const dayAt=(day, offset)=>{const d=new Date(day+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10)};
  const days=(day,n)=>Array.from({length:n},(_,i)=>dayAt(day,i-n+1));
  const minutes=secs=>{secs=Math.max(0,Math.floor(Number(secs)||0));return Math.floor(secs/60)+":"+String(secs%60).padStart(2,"0")};
  const reached=(seconds,limit)=>Number(seconds)>=limit;
  const all=(count,total)=>total>=2&&count===total;
  const included=p=>p.required!==false;
  const lowActivity=p=>included(p)&&Number.isFinite(p.activeDays14)&&p.activeDays14<=1;
  const status=(seconds,shield=false)=>reached(seconds,GOAL)?"goal":reached(seconds,STREAK)?"streak":shield?"shield":"none";
  const weekStart=day=>dayAt(day,-((new Date(day+"T12:00:00Z").getUTCDay()+6)%7));
  const weekGoals=f=>days(f.today,7).filter(d=>d>=weekStart(f.today)&&d>=f.since&&all(f.history[d]?.goal||0,f.total)).length;
  function create(React,Avatar) {
    const h=React.createElement;
    const cls=(...v)=>v.filter(Boolean).join(" ");
    const dateText=d=>new Intl.DateTimeFormat("da-DK",{weekday:"short",day:"numeric",month:"short",timeZone:"UTC"}).format(new Date(d+"T12:00:00Z"));
    const bar=(value,max,kind,label)=>h("div",{className:"lf-track "+kind,role:"progressbar","aria-label":label,"aria-valuemin":0,"aria-valuemax":max,"aria-valuenow":Math.min(max,value)},h("i",{style:{width:(max?Math.min(100,100*value/max):0)+"%"}}));
    function Week({today,history,joined,shield=[],family,n=7}){
      return h("div",{className:cls("lf-calendar",n>7&&"lf-calendar-long"),"aria-label":n===7?"Seneste 7 dage":"Seneste 30 dage"},
        days(today,n).map(day=>{
          const before=joined&&day<joined;
          const val=history[day];
          const st=before?"before":family?(all(val?.goal||0,family)?"goal":all(val?.streak||0,family)?"streak":"none"):status(val,shield.includes(day));
          const label={goal:"Dagsmål nået",streak:"Streak sikret",shield:"Streakskjold",none:day===today?"Ikke nået endnu":"Ingen streak",before:"Før tilmelding"}[st];
          const icon={goal:"✓",streak:"🔥",shield:"🛡",none:"·",before:"–"}[st];
          return h("div",{key:day,className:cls("lf-day",st,day===today&&"today"),title:dateText(day)+": "+label,"aria-label":dateText(day)+": "+label},
            h("small",null,n===7?dateText(day).split(" ")[0].replace(".",""):Number(day.slice(-2))),h("span",{"aria-hidden":true},icon));
        }));
    }
    const Legend=()=>h("p",{className:"lf-legend"},"✓ Mål (10 min)　🔥 Streak (2 min)　🛡 Skjold");
    function GoalCards({f,compact=false}){
      return h("div",{className:"lf-twogoals"},
        [["🔥","Familiestreak",f.streakCount,f.streak,f.bestStreak,"2 aktive min","streak"],["🎯","Fælles dagsmål",f.goalCount,f.goalStreak,f.bestGoalStreak,"10 aktive min","goal"]].map(([icon,title,count,run,best,desc,kind])=>
          h("div",{className:cls("lf-goalbox",kind,all(count,f.total)&&"done"),key:kind},
            h("span",{className:"lf-goal-label"},icon+" "+title),
            h("strong",null,count+" / "+f.total,h("small",null," i dag")),
            bar(count,f.total,kind,title),
            h("span",{className:"lf-sub"},all(count,f.total)?"Alle har nået det!":desc+" hver"),
            !compact&&h("div",{className:"lf-run"},h("b",null,run+" dag"+(run===1?"":"e")+" i træk"),h("small",null,"Rekord: "+best+" dage")))));
    }
    function Summary({s,open}){
      const f=s.familyProgress;
      if(!f||f.total<2)return null;
      return h("button",{className:"panel lf-home",onClick:open,type:"button","aria-label":"Åbn Min familie"},
        h("div",{className:"lf-head"},h("h2",null,"🦊 Min familie"),h("span",{className:"lf-link"},"Se alle ›")),
        h(GoalCards,{f,compact:true}),
        h("div",{className:"lf-home-members"},f.members.filter(included).map(p=>h("span",{key:p.name,className:cls("lf-mini",status(p.seconds)),title:p.name+": "+minutes(p.seconds)+" aktive minutter"},
          h(Avatar,{n:p.avatar}),h("span",null,p.name),h("b",null,reached(p.seconds,GOAL)?"✓":reached(p.seconds,STREAK)?"🔥":minutes(p.seconds))))),f.members.length>f.total&&h("small",{className:"lf-note"},(f.members.length-f.total)+((f.members.length-f.total)===1?" frivillig":" frivillige")+" · Se alle i Familie"));
    }
    function PersonToday({p,showName=false}){
      return h("div",{className:"lf-person-today"},
        showName&&h("b",null,p.name+" · Dagens fremskridt"),
        h("div",{className:"lf-person-line"},h("strong",null,minutes(p.seconds)+" / 10:00 min"),h("span",{className:cls("lf-pill",status(p.seconds))},reached(p.seconds,GOAL)?"✓ Dagsmål nået":reached(p.seconds,STREAK)?"🔥 Streak sikret":"På vej")),
        bar(p.seconds,GOAL,"goal",p.name+": dagens 10-minuttersmål"),
        h("div",{className:"lf-person-line"},h("span",null,"🔥 "+p.streak+" dag"+(p.streak===1?"":"e")+" i træk"),h("small",null,reached(p.seconds,STREAK)?"2-minuttersmål nået":"Streak efter 2 min")));
    }
    function FoxProgress({s,name,open}){
      const p=s.familyProgress?.members.find(p=>p.name===name);
      if(!p)return null;
      return h("section",{className:"lf-fox panel"},h(PersonToday,{p,showName:true}),p.required===false&&h("p",{className:"lf-note"},"Frivillig deltager i fælles mål"),h(Week,{today:s.familyProgress.today,history:p.history,joined:p.joined,shield:p.shield}),h("button",{className:"lf-link",type:"button",onClick:open},"Se hele familien ›"));
    }
    function Person({p,f,self,busy,clap}){
      const completed=days(f.today,7).filter(d=>reached(p.history[d],GOAL)).length;
      return h("article",{className:"panel lf-person"},
        h("div",{className:"lf-head"},h("div",{className:"lf-identity"},h(Avatar,{n:p.avatar}),h("div",null,h("h3",null,p.name+(self?" (dig)":"")),h("small",null,"🦊 "+p.fox+(p.required===false?" · Frivillig":"")))),
          !self&&h("button",{className:"plain lf-clap",type:"button",disabled:busy||p.clapped,onClick:()=>clap(p.name),"aria-label":p.clapped?"Du har klappet for "+p.name:"Giv "+p.name+" et klap"},p.clapped?"👏 Givet":"👏 Klap")),
        h(PersonToday,{p}),
        h("div",{className:"lf-head lf-week-head"},h("b",null,"Seneste 7 dage"),h("small",null,completed+" af 7 dagsmål")),
        h(Week,{today:f.today,history:p.history,joined:p.joined,shield:p.shield}),
        h("details",null,h("summary",null,"Se 30 dage og fag"),
          h("div",{className:"lf-person-line"},h("span",null,"Rekord "+p.best+" dage"),h("span",null,p.goalDays+" dagsmål nået"),h("span",null,p.diplomas+" diplomer")),
          h(Week,{today:f.today,history:p.history,joined:p.joined,shield:p.shield,n:30}),
          h(Legend),
          h("h4",null,"Fag de seneste 30 dage"),
          p.subjects.length?h("div",{className:"lf-subjects"},p.subjects.map(a=>h("div",{key:a.topic},h("span",null,subjects[a.topic]||"Andet"),h("b",null,Math.round(a.correct/a.attempts*100)+" % rigtige"),h("small",null,minutes(a.seconds)+" min · "+a.attempts+" svar")))):h("p",null,"Ingen besvarelser endnu.")));
    }
    function Participation({f,busy,changeMember}){
      if(!f.canManage)return null;
      const count=f.members.filter(lowActivity).length;
      return h("details",{className:"panel lf-settings"},
        h("summary",null,"⚙ Hvem tæller med? ",h("span",{className:"lf-setting-count"},f.total+" af "+f.members.length)),
        h("p",null,"Vælg de familiemedlemmer, der skal nå 2 og 10 minutter hver dag. Frivillige kan stadig spille, optjene deres egen streak og nå deres mål."),
        count>0&&h("p",{className:"lf-suggestion"},"💡 Forslag: Overvej frivillig deltagelse for dem, der har spillet højst én dag de seneste 14 dage. Du bestemmer selv."),
        h("div",{className:"lf-settings-list"},f.members.map(p=>h("div",{className:"lf-settings-row",key:p.name},
          h("div",{className:"lf-identity"},h(Avatar,{n:p.avatar}),h("div",null,h("b",null,p.name),h("small",null,(Number.isFinite(p.activeDays14)?p.activeDays14+" af 14 aktive dage":"")+(lowActivity(p)?" · Overvej frivillig":"")))),
          h("button",{type:"button",role:"switch","aria-label":p.name+" tæller med i familiens mål","aria-checked":included(p),className:cls("lf-toggle",included(p)&&"on"),disabled:busy,onClick:()=>changeMember(p.name,!included(p))},included(p)?"✓ Tæller med":"Frivillig")))),
        h("p",{className:"lf-note"},"Fælles historik beregnes ud fra de aktuelt valgte deltagere. Visningen ændres, hvis du ændrer holdet. Personlige resultater bevares."));
    }
    function Page({s,busy,refresh,login,clap,changeMember,notifications}){
      const f=s.familyProgress;
      if(!s.me?.name)return h("section",{className:"panel lf-empty"},h("h1",null,"🦊 Min familie"),h("p",null,"Log ind for at følge familiens streaks og daglige mål."),h("button",{className:"primary",onClick:login},"Log ind / opret profil"));
      if(!f)return h("section",{className:"panel lf-empty"},h("h1",null,"Min familie"),h("p",null,"Familieoversigten er ikke hentet endnu."),h("button",{className:"primary",disabled:busy,onClick:refresh},"Hent familieoversigt"));
      const wg=weekGoals(f);
      const medals=[["🤝","Sammen i gang",f.bestStreak,7,"familiestreak i træk"],["🔥","Streakholdet",f.bestStreak,30,"familiestreak i træk"],["🎯","Fælles fokus",f.bestGoalStreak,7,"fælles dagsmål i træk"],["🏆","Familiehelte",f.goalDays,30,"fælles dagsmål i alt"]];
      return h("section",{className:"lf-page"},
        h("div",{className:"lf-head title"},h("h1",null,"🦊 Min familie"),h("button",{className:"plain",disabled:busy,onClick:refresh},"↻ Opdatér")),
        notifications,
        f.total>=2?h("section",{className:"lf-hero panel"},
          h("h2",null,all(f.goalCount,f.total)?"🎉 I har nået begge mål i dag!":"Sammen om dagens mål"),
          h("p",null,f.total+" af "+f.members.length+" familiemedlemmer tæller med – hver spiller på sit eget niveau."),
          h(GoalCards,{f}),
          h("div",{className:"lf-week-head lf-head"},h("b",null,"Familiens seneste 7 dage"),h("small",null,f.goalDays+" fælles måldage i alt")),
          h(Week,{today:f.today,history:f.history,joined:f.since,family:f.total}),
          h("p",{className:"lf-legend"},"✓ Alle 10 min　🔥 Alle 2 min　· Ikke alle endnu"),
          h("div",{className:"lf-week-challenge"},h("div",{className:"lf-head"},h("b",null,"🌟 Ugens familiemål"),h("strong",null,Math.min(wg,7)+" / 5 dage")),bar(wg,5,"goal","Fælles dagsmål i denne uge"),h("p",null,wg>=5?"Flot! Ugens mål er nået.":"Nå det fælles 10-minuttersmål på fem dage fra mandag til søndag.")),
          h("p",{className:"lf-note"},"Begge fælles mål gælder de valgte deltagere, fra sidst tilmeldte deltager. Streakskjold gælder kun personlige streaks.")):
          h("section",{className:"panel lf-empty"},h("h2",null,f.members.length>=2?"Vælg mindst to deltagere":"Invitér familien"),h("p",null,f.members.length>=2?"Fælles mål er aktive, når mindst to familiemedlemmer tæller med.":"Når I er mindst to, kan I optjene fælles streaks, mål og medaljer."),f.members.length<2&&h("button",{className:"primary",onClick:login},"Min profil og invitation")),
        h(Participation,{f,busy,changeMember}),
        h("h2",{className:"lf-section-title"},"Deltager i fælles mål"),
        f.members.some(included)?h("div",{className:"lf-members"},f.members.filter(included).map(p=>h(Person,{key:p.name,p,f,self:p.name===s.me.name,busy,clap}))):h("p",null,"Ingen valgte deltagere endnu."),
        f.members.some(p=>!included(p))&&h("section",{className:"lf-optional"},h("h2",{className:"lf-section-title"},"Frivillige deltagere"),h("p",{className:"lf-note"},"Deres personlige mål og streaks tæller ikke med i fælles mål."),h("div",{className:"lf-members"},f.members.filter(p=>!included(p)).map(p=>h(Person,{key:p.name,p,f,self:p.name===s.me.name,busy,clap})))) ,
        h(Legend),
        f.total>=2&&h("section",{className:"panel lf-achievements"},h("h2",null,"🏅 Familiens medaljer"),h("div",{className:"lf-medals"},medals.map(([icon,name,value,target,desc])=>h("div",{key:name,className:cls("lf-medal",value>=target&&"earned")},h("span",null,icon),h("b",null,name),h("small",null,Math.min(value,target)+" / "+target+" "+desc),bar(value,target,"goal",name),value>=target&&h("strong",null,"✓ Opnået"))))));
    }
    return {Summary,Page,FoxProgress,GoalCards,Week,PersonToday};
  }
  const api={create,dayAt,days,minutes,reached,all,status,weekStart,weekGoals,included,lowActivity};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.LEKTIELYN_FAMILY=api;
})(typeof window!=="undefined"?window:globalThis);
