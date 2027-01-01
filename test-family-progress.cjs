const assert=require("node:assert/strict");
const family=require("./family-progress.js");
const {minutes,status,all,days,weekStart,weekGoals}=family;
assert.equal(minutes(599),"9:59");
assert.equal(status(119),"none");
assert.equal(status(120),"streak");
assert.equal(status(599),"streak");
assert.equal(status(600),"goal");
assert.equal(status(0,true),"shield");
assert.equal(all(1,1),false);
assert.equal(all(3,4),false);
assert.equal(all(4,4),true);
assert.deepEqual(days("2027-01-02",3),["2026-12-31","2027-01-01","2027-01-02"]);
assert.equal(weekStart("2027-01-01"),"2026-12-28");
const f={today:"2027-01-01",since:"2026-12-29",total:2,streakCount:2,goalCount:1,streak:3,goalStreak:1,bestStreak:3,bestGoalStreak:1,goalDays:1,history:{"2026-12-28":{goal:2,streak:2},"2026-12-29":{goal:2,streak:2},"2026-12-30":{goal:1,streak:2},"2026-12-31":{goal:2,streak:2},"2027-01-01":{goal:1,streak:2}},members:[{name:"A",avatar:0,fox:"Ræv",joined:"2026-12-29",seconds:600,streak:3,best:3,goalDays:1,history:{"2027-01-01":600},shield:[],subjects:[{topic:0,attempts:5,correct:4,seconds:600}],diplomas:1,clapped:false},{name:"B",avatar:1,fox:"Ræv",joined:"2026-12-29",seconds:120,streak:3,best:3,goalDays:1,history:{"2027-01-01":120},shield:["2026-12-31"],subjects:[],diplomas:0,clapped:true}]};
assert.equal(weekGoals(f),2);
let call=[];
const h=(tag,props,...children)=>({tag,props:props||{},children:children.flat(Infinity).filter(x=>x!=null&&x!==false)});
const components=family.create({createElement:h},()=>h("span",null,"🦊"));
const s={me:{name:"A"},familyProgress:f};
function resolve(node){if(!node||typeof node!=="object")return node;if(typeof node.tag==="function")return resolve(node.tag(node.props));return {...node,children:node.children.map(resolve)}}
function flatten(node){if(!node||typeof node!=="object")return String(node||"");return node.children.map(flatten).join(" ")}
function find(node,pred){if(!node||typeof node!=="object")return null;if(pred(node))return node;for(let child of node.children){const found=find(child,pred);if(found)return found}return null}
const main=resolve(components.Page({s,refresh:()=>call.push("refresh"),login:()=>call.push("login"),clap:p=>call.push(p)}));
const words=flatten(main);
for(const label of ["Familiestreak","Fælles dagsmål","2 / 2","1 / 2","Ugens familiemål","A (dig)","B","10:00 / 10:00 min","2:00 / 10:00 min","80 % rigtige","👏 Givet"])assert.ok(words.includes(label),label);
assert.equal(find(main,x=>x.props["aria-label"]==="Du har klappet for B").props.disabled,true);
const home=resolve(components.Summary({s,open:()=>call.push("open")}));
home.props.onClick();assert.deepEqual(call,["open"]);
assert.ok(flatten(resolve(components.FoxProgress({s,name:"B",open:()=>{}}))).includes("2:00 / 10:00 min"));
assert.ok(flatten(resolve(components.Page({s:{me:{}}}))).includes("Log ind"));
assert.equal(components.Summary({s:{}}),null);
console.log("Alle tests af familiemål, datoer, streak, gæstetilstand, profil og oversigt bestået.");
