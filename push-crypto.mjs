/* Standards-based Web Push: RFC 8291 (aes128gcm) and RFC 8292 (VAPID).
 * No dependencies and no private keys in source. */
const enc=new TextEncoder();
const concat=(...arrays)=>{const a=new Uint8Array(arrays.reduce((n,x)=>n+x.length,0));let at=0;for(const x of arrays){a.set(x,at);at+=x.length}return a};
export const b64u=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
export const unb64u=text=>Uint8Array.from(atob(text.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(text.length/4)*4,"=")),c=>c.charCodeAt(0));
const hkdf=async(ikm,salt,info,n)=>{
 const key=await crypto.subtle.importKey("raw",ikm,"HKDF",false,["deriveBits"]);
 return new Uint8Array(await crypto.subtle.deriveBits({name:"HKDF",hash:"SHA-256",salt,info},key,n*8));
};
export async function makeVapid(){
 const key=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]);
 return {publicKey:b64u(await crypto.subtle.exportKey("raw",key.publicKey)),privateKey:JSON.stringify(await crypto.subtle.exportKey("jwk",key.privateKey))};
}
export function allowedEndpoint(value){
 try{const u=new URL(value);const h=u.hostname;return u.protocol==="https:"&&!u.port&&!u.username&&!u.password&&!u.hash&&(h==="push.apple.com"||h.endsWith(".push.apple.com")||h==="fcm.googleapis.com"||h==="updates.push.services.mozilla.com"||h==="notify.windows.com"||h.endsWith(".notify.windows.com"))}catch{return false}
}
export async function vapidAuth(endpoint,publicKey,privateKey,now=Date.now()){
 if(!allowedEndpoint(endpoint))throw new Error("Unsupported push service");
 const origin=new URL(endpoint).origin;
 const header=b64u(enc.encode(JSON.stringify({typ:"JWT",alg:"ES256"})));
 const claims=b64u(enc.encode(JSON.stringify({aud:origin,exp:Math.floor(now/1000)+3600,sub:"https://dagbutterfield.github.io/lektielyn/"})));
 const unsigned=header+"."+claims;
 const key=await crypto.subtle.importKey("jwk",JSON.parse(privateKey),{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);
 const sig=await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},key,enc.encode(unsigned));
 return "vapid t="+unsigned+"."+b64u(sig)+", k="+publicKey;
}
export async function encryptPush(subscription,payload,serverKey=null,salt=null){
 const ua=unb64u(subscription.p256dh),auth=unb64u(subscription.auth);
 if(ua.length!==65||ua[0]!==4||auth.length!==16)throw new Error("Invalid subscription keys");
 const userKey=await crypto.subtle.importKey("raw",ua,{name:"ECDH",namedCurve:"P-256"},false,[]);
 const pair=serverKey||await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
 const serverPublic=new Uint8Array(await crypto.subtle.exportKey("raw",pair.publicKey));
 const shared=new Uint8Array(await crypto.subtle.deriveBits({name:"ECDH",public:userKey},pair.privateKey,256));
 const actualSalt=salt||crypto.getRandomValues(new Uint8Array(16));
 const ikm=await hkdf(shared,auth,concat(enc.encode("WebPush: info"),new Uint8Array([0]),ua,serverPublic),32);
 const cek=await hkdf(ikm,actualSalt,enc.encode("Content-Encoding: aes128gcm\0"),16);
 const nonce=await hkdf(ikm,actualSalt,enc.encode("Content-Encoding: nonce\0"),12);
 const plaintext=typeof payload==="string"?enc.encode(payload):enc.encode(JSON.stringify(payload));
 if(plaintext.length>3500)throw new Error("Push payload too large");
 const aes=await crypto.subtle.importKey("raw",cek,"AES-GCM",false,["encrypt"]);
 const sealed=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv:nonce,tagLength:128},aes,concat(plaintext,new Uint8Array([2]))));
 const head=new Uint8Array(21);head.set(actualSalt);new DataView(head.buffer).setUint32(16,4096);head[20]=serverPublic.length;
 return concat(head,serverPublic,sealed);
}
export async function sendPush(message,keys,fetcher=fetch){
 if(!allowedEndpoint(message.endpoint))return "failed";
 try{
  const payload={title:message.title,body:message.body,page:message.page,tag:message.eventKey};
  const body=await encryptPush({p256dh:message.p256dh,auth:message.auth},payload);
  const authorization=await vapidAuth(message.endpoint,keys.publicKey,keys.privateKey);
  const response=await fetcher(message.endpoint,{method:"POST",headers:{Authorization:authorization,TTL:message.kind==="test"?"300":message.kind==="streak"||message.kind==="goal"||message.kind==="family_near"?"600":"3600","Content-Type":"application/octet-stream","Content-Encoding":"aes128gcm",Urgency:"normal"},body,redirect:"error",signal:AbortSignal.timeout(15000)});
  if(response.ok)return "sent";
  if(response.status===404||response.status===410)return "gone";
  if(response.status===429||response.status>=500)return "retry";
  return "failed";
 }catch{return "retry"}
}
