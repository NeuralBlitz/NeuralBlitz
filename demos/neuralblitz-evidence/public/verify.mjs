const enc=new TextEncoder();
const DOMAIN='NB-EVIDENCE-DEMO/1\n';
export const MAX_BYTES=32768;
const exact=(o,keys)=>o!==null && typeof o==='object' && !Array.isArray(o) && Object.keys(o).sort().join('|')===keys.slice().sort().join('|');
const str=(x,n=120)=>typeof x==='string'&&x.length>0&&x.length<=n;
const integer=x=>Number.isSafeInteger(x)&&Math.abs(x)<=1000000;
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const b64=x=>typeof x==='string'&&/^[A-Za-z0-9+/]+={0,2}$/.test(x);
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export const canonical=o=>{
  if(o===null||typeof o!=='object')return JSON.stringify(o);
  if(Array.isArray(o))return '['+o.map(canonical).join(',')+']';
  return '{'+Object.keys(o).sort().map(k=>JSON.stringify(k)+':'+canonical(o[k])).join(',')+'}';
};
export const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(canonical(value))))).map(b=>b.toString(16).padStart(2,'0')).join('');
const rawHex=async arr=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',arr))).map(b=>b.toString(16).padStart(2,'0')).join('');
export function parseBundle(text){
  if(typeof text!=='string'||enc.encode(text).length>MAX_BYTES)throw Error('Evidence exceeds 32 KiB limit.');
  const parsed=JSON.parse(text);
  return parsed;
}
export function validShape(b){
 return exact(b,['schema','request','grant','receipt','signature','publicKey'])&&b.schema==='NB-EVIDENCE-DEMO/1'&&
 exact(b.request,['id','principal','operation','a','b'])&&str(b.request.id)&&str(b.request.principal)&&b.request.operation==='multiply'&&integer(b.request.a)&&integer(b.request.b)&&
 exact(b.grant,['id','principal','capability','requestDigest'])&&str(b.grant.id)&&str(b.grant.principal)&&str(b.grant.capability)&&hex(b.grant.requestDigest)&&
 exact(b.receipt,['id','requestDigest','grantDigest','result','keyId','effectClass'])&&str(b.receipt.id)&&hex(b.receipt.requestDigest)&&hex(b.receipt.grantDigest)&&Number.isSafeInteger(b.receipt.result)&&hex(b.receipt.keyId)&&str(b.receipt.effectClass)&&
 b64(b.signature)&&b.signature.length===88&&b64(b.publicKey)&&b.publicKey.length===44;
}
export async function verifyBundle(b,trust){
 const checks=[];const add=(name,ok,detail)=>{checks.push({name,status:ok?'pass':'fail',detail});return ok;};
 try{
  const shape=add('Strict evidence schema',validShape(b),'Exact field sets, fixed demo schema, bounded integers and encoded fields.');
  if(!shape)return {valid:false,checks,computed:null};
  const key=decode(trust.publicKey);
  const pin=await rawHex(key);
  add('Independent public-key pin',key.length===32&&pin===trust.keyId&&b.receipt.keyId===trust.keyId&&b.publicKey===trust.publicKey,'Configured verifier reference, not a key offered by the evidence.');
  const reqDigest=await digest(b.request), grantDigest=await digest(b.grant);
  add('Request digest binding',reqDigest===b.receipt.requestDigest&&reqDigest===b.grant.requestDigest,'Recomputed SHA-256 over sorted fixture JSON.');
  add('Grant digest binding',grantDigest===b.receipt.grantDigest,'Receipt binds the complete scoped grant.');
  add('Capability and identity scope',b.grant.capability==='compute:multiply'&&b.grant.principal===b.request.principal&&b.receipt.effectClass==='pure-computation','Grant applies only to the bound multiplication request; no external effects.');
  const imported=await crypto.subtle.importKey('raw',key,{name:'Ed25519'},false,['verify']);
  const signature=await crypto.subtle.verify({name:'Ed25519'},imported,decode(b.signature),enc.encode(DOMAIN+canonical(b.receipt)));
  add('Ed25519 receipt signature',signature,'Verifies the domain-separated receipt using the configured public key.');
  const computed=b.request.a*b.request.b;
  add('Independent recomputation',computed===b.receipt.result,'Deterministically recompute bounded multiplication; no model or shell execution.');
  return {valid:checks.every(c=>c.status==='pass'),checks,computed};
 }catch(e){checks.push({name:'Verification error',status:'fail',detail:'Malformed evidence or unavailable cryptographic support.'});return {valid:false,checks,computed:null};}
}
export function tamper(bundle,name){
 const b=structuredClone(bundle);
 switch(name){
 case 'result': b.receipt.result+=1; break;
 case 'request': b.request.a+=1; break;
 case 'grant': b.grant.capability='compute:other'; break;
 case 'signature': b.signature=(b.signature[0]==='A'?'B':'A')+b.signature.slice(1);break;
 case 'key': b.publicKey=(b.publicKey[0]==='A'?'B':'A')+b.publicKey.slice(1);break;
 }return b;
}
