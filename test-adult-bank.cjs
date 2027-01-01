const assert = require("node:assert/strict");
const bank = require("./adult-bank.js");
const subjects=[0,1,2,4,5];
assert(bank.length>1500);
for(const q of bank){
  assert(subjects.includes(q.subject));
  assert.equal(q.options.length,3);
  assert.equal(new Set(q.options).size,3);
  assert(q.options.includes(q.correct));
  assert(q.skill && q.text && q.why);
  assert(q.options.every(x=>typeof x==="string"&&x.trim()===x&&x.length));
}
const seen=new Map();
for(const q of bank){
  const key=JSON.stringify([q.subject,q.text,[...q.options].sort()]);
  assert(!seen.has(key), "Duplikat: "+q.text);
  seen.set(key,q.correct);
}
assert(new Set(bank.filter(q=>q.subject===0).map(q=>q.skill)).size>=30);
for(let attempt=0;attempt<100;attempt++){
  for(const subject of [...subjects,3]){
    const qs=bank.adultRound({subject},0);
    assert.equal(qs.length,5);
    if(subject!==3)assert(qs.every(q=>q.subject===subject));
    if(subject===0)assert.equal(new Set(qs.map(q=>q.skill)).size,5);
  }
  for(const mode of ["build","listen","write","memory","ladder","recall","focus"]){
    const qs=bank.adultRound({subject:mode==="write"||mode==="ladder"?0:1,mode},0,{topic:1,skill:"Stav ordet"});
    assert.equal(qs.length,5);
    if(mode==="write")assert(qs.every(q=>q.subject===0&&/^\d+$/.test(q.correct)));
    if(["build","listen"].includes(mode))assert(qs.every(q=>q.subject===1&&q.text==="Hvilket ord er stavet rigtigt?"));
  }
  assert.equal(bank.adultRound({subject:3,mode:""} ,1).length,15);
}
assert.equal(bank.adultRound({subject:2,mode:"focus"},0,{topic:2,skill:"gammelt emne"}).length,5);
console.log("Alle opgave-, svar- og rundetests bestået: "+bank.length+" voksenspørgsmål.");
