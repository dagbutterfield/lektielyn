import {makeVapid,sendPush} from "./push-crypto.mjs";
// Supabase injects the server credential. Never expose it or the VAPID private key.
const url=Deno.env.get("SUPABASE_URL");
let serverKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
if(!serverKey){try{serverKey=JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")||"{}").default||""}catch{}}
async function rpc(action:string,args:Record<string,unknown>){
 if(!url||!serverKey)throw Error("Server configuration unavailable");
 const headers:Record<string,string>={apikey:serverKey,"Content-Type":"application/json"};
 if(!serverKey.startsWith("sb_secret_"))headers.Authorization="Bearer "+serverKey;
 const response=await fetch(url+"/rest/v1/rpc/lektielyn_push_worker",{method:"POST",headers,body:JSON.stringify({action,args}),signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Error("Worker database request failed");
 return await response.json();
}
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return reply({ok:false},405);
 const secret=req.headers.get("x-lyn-worker")||"";
 if(!/^[a-f0-9]{64}$/.test(secret))return reply({ok:false},401);
 try{
  let keys=await rpc("bootstrap",{secret});
  if(!keys.ok)return reply({ok:false},401);
  if(!keys.publicKey||!keys.privateKey){const pair=await makeVapid();keys=await rpc("initialize",{secret,...pair})}
  if(!keys.ok||!keys.publicKey||!keys.privateKey)return reply({ok:false},503);
  const claim=await rpc("claim",{secret});
  if(!claim.ok)return reply({ok:false},401);
  const messages=Array.isArray(claim.messages)?claim.messages:[];
  let sent=0,failed=0,retried=0,gone=0;
  // Modest concurrency and bounded batch size avoid overloading the push endpoints.
  for(let i=0;i<messages.length;i+=8){
   await Promise.all(messages.slice(i,i+8).map(async(message:Record<string,unknown>)=>{
    const outcome=await sendPush(message,keys);
    await rpc("finish",{secret,id:message.id,outcome});
    if(outcome==="sent")sent++;else if(outcome==="gone")gone++;else if(outcome==="retry")retried++;else failed++;
   }));
  }
  return reply({ok:true,claimed:messages.length,sent,failed,retried,gone});
 }catch{return reply({ok:false,error:"Worker temporarily unavailable"},503)}
});
