import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash,generateKeyPairSync,sign} from 'node:crypto';
import {CHECK_IDS,MAX_BYTES,MAX_TRUST_BYTES,parseStrictJson,verifyEvidence} from '../index.mjs';

const raw = await readFile(new URL('./fixtures/fixture.json',import.meta.url),'utf8');
const traw = await readFile(new URL('./fixtures/trust.json',import.meta.url),'utf8');
const original = JSON.parse(raw), trust = JSON.parse(traw), pin = trust.keyId;
const compact = JSON.stringify;
const clone = () => structuredClone(original);
const check = (r,id) => r.checks.find(c=>c.id===id);
async function denied(e,t=traw,p=pin,checkId,code) {
  const r = await verifyEvidence(e,t,p);
  assert.equal(r.valid,false);
  assert.equal(r.computed,null);
  assert.equal(r.dispatch,false);
  assert.deepEqual(r.checks.map(c=>c.id),CHECK_IDS);
  assert.ok(r.checks.some(c=>c.status==='fail'));
  if(checkId){assert.equal(check(r,checkId).status,'fail');if(code)assert.equal(check(r,checkId).code,code)}
  return r;
}
test('legacy fixture passes all ten checks and independently recomputes 42', async()=>{
 const r=await verifyEvidence(raw,traw,pin);
 assert.equal(r.schema,'NB-EVIDENCE-REPORT/1');
 assert.equal(r.valid,true);assert.equal(r.computed,42);assert.equal(r.dispatch,false);assert.equal(r.checks.length,10);
 assert.ok(r.checks.every(c=>c.status==='pass'&&c.code==='OK'));
});
test('repeated verification deterministic and input not changed',async()=>{
 assert.deepEqual(await verifyEvidence(raw,traw,pin),await verifyEvidence(raw,traw,pin));
});
test('different raw member order and whitespace preserve fixture signature',async()=>{
 const reorder=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)?Object.fromEntries(Object.entries(o).reverse().map(([k,v])=>[k,reorder(v)])):o;
 assert.equal((await verifyEvidence(JSON.stringify(reorder(original),null,4),traw,pin)).valid,true);
});
const mutations=[
 ['result',b=>b.receipt.result++, 'signature','INVALID_SIGNATURE'],
 ['request',b=>b.request.a++, 'request_binding','REQUEST_BINDING_MISMATCH'],
 ['grant',b=>b.grant.capability='compute:other','grant_binding','GRANT_BINDING_MISMATCH'],
 ['signature',b=>b.signature=(b.signature[0]==='A'?'B':'A')+b.signature.slice(1),'signature','INVALID_SIGNATURE'],
 ['public-key substitution',b=>b.publicKey=(b.publicKey[0]==='A'?'B':'A')+b.publicKey.slice(1),'external_pin','PIN_MISMATCH_OR_MISSING'],
 ['receipt key ID',b=>b.receipt.keyId='0'.repeat(64),'external_pin','PIN_MISMATCH_OR_MISSING'],
 ['grant principal',b=>b.grant.principal='other-principal','scope','SCOPE_MISMATCH'],
 ['receipt request digest',b=>b.receipt.requestDigest='0'.repeat(64),'request_binding','REQUEST_BINDING_MISMATCH'],
 ['receipt grant digest',b=>b.receipt.grantDigest='0'.repeat(64),'grant_binding','GRANT_BINDING_MISMATCH'],
 ['effect-class',b=>b.receipt.effectClass='external','scope','SCOPE_MISMATCH'],
 ['missing grant',b=>delete b.grant,'evidence_schema','INVALID_EVIDENCE_SCHEMA'],
 ['extra field',b=>b.receipt.extra='unexpected','evidence_schema','INVALID_EVIDENCE_SCHEMA'],
 ['unsupported profile',b=>b.schema='NB-EVIDENCE-DEMO/2','evidence_schema','INVALID_EVIDENCE_SCHEMA'],
 ['unsupported operation',b=>b.request.operation='execute','evidence_schema','INVALID_EVIDENCE_SCHEMA'],
 ['too large operand',b=>b.request.a=1000001,'evidence_schema','INVALID_EVIDENCE_SCHEMA'],
 ['too large result',b=>b.receipt.result=1000000000001,'evidence_schema','INVALID_EVIDENCE_SCHEMA'],
 ['fractional operand',b=>b.request.a=1.5,'evidence_json','INVALID_NUMBER'],
 ['empty principal',b=>b.request.principal='','evidence_schema','INVALID_EVIDENCE_SCHEMA'],
 ['unicode identifier',b=>b.request.id='証拠','evidence_schema','INVALID_EVIDENCE_SCHEMA'],
 ['noncanonical Base64 key',b=>b.publicKey=b.publicKey.slice(0,-2)+'l=','evidence_schema','INVALID_EVIDENCE_SCHEMA'],
 ['truncated Base64 signature',b=>b.signature=b.signature.slice(0,-4),'evidence_schema','INVALID_EVIDENCE_SCHEMA'],
 ['oversized identifier',b=>b.request.id='x'.repeat(121),'evidence_schema','INVALID_EVIDENCE_SCHEMA'],
 ['null receipt',b=>b.receipt=null,'evidence_schema','INVALID_EVIDENCE_SCHEMA'],
 ['array grant',b=>b.grant=[],'evidence_schema','INVALID_EVIDENCE_SCHEMA']
];
for(const [label,mut,id,code] of mutations)test('rejects '+label,async()=>{const b=clone();mut(b);await denied(compact(b),traw,pin,id,code)});
const malformed=[
 ['duplicate top-level member',raw.replace('"schema":','"schema":"NB-EVIDENCE-DEMO/1","schema":'),'DUPLICATE_KEY'],
 ['duplicate nested member',raw.replace('"a": 6','"a": 6,"a": 6'),'DUPLICATE_KEY'],
 ['duplicate escaped member',raw.replace('"a": 6','"a": 6,"\\u0061":6'),'DUPLICATE_KEY'],
 ['negative zero',raw.replace('"a": 6','"a": -0'),'INVALID_NUMBER'],
 ['exponent notation',raw.replace('"a": 6','"a": 6e0'),'INVALID_NUMBER'],
 ['fraction notation',raw.replace('"a": 6','"a": 6.0'),'INVALID_NUMBER'],
 ['unsafe integer',raw.replace('"a": 6','"a": 9007199254740992'),'INVALID_NUMBER'],
 ['lone escaped surrogate',raw.replace('demo-reviewer','\\ud800'),'INVALID_UNICODE'],
 ['trailing data',raw+'{}','MALFORMED_JSON'],
 ['truncated object','{','MALFORMED_JSON'],
 ['oversized',raw+' '.repeat(MAX_BYTES),'INPUT_TOO_LARGE'],
 ['oversized UTF-8 bytes','"'+ 'é'.repeat(MAX_BYTES/2)+'"','INPUT_TOO_LARGE'],
 ['nesting depth','['.repeat(20)+'0'+']'.repeat(20),'DEPTH_LIMIT'],
 ['value count','['+Array(520).fill('0').join(',')+']','VALUE_LIMIT'],
 ['invalid escape','"\\q"','MALFORMED_JSON'],
 ['undefined input',undefined,'INPUT_NOT_TEXT'],
 ['object passed instead of text',original,'INPUT_NOT_TEXT']
];
for(const [label,e,code] of malformed)test('rejects '+label,()=>denied(e,traw,pin,'evidence_json',code));
test('parser safely treats prototype keys as ordinary data without prototype pollution',()=>{
 const parsed=parseStrictJson('{"__proto__":{"polluted":true},"constructor":1}');
 assert.equal(Object.getPrototypeOf(parsed),null);
 assert.equal(parsed.__proto__.polluted,true);
 assert.equal({}.polluted,undefined);
});
for(const [label, value] of [['empty',''],['wrong','0'.repeat(64)],['uppercase',pin.toUpperCase()]])
test('rejects '+label+' expected external pin',()=>denied(raw,traw,value,'external_pin','PIN_MISMATCH_OR_MISSING'));
// Explicitly pass undefined without using denied() default pin.
test('API omits pin: fails closed',async()=>{const r=await verifyEvidence(raw,traw);assert.equal(r.valid,false);assert.equal(check(r,'external_pin').code,'PIN_MISMATCH_OR_MISSING')});
test('trust algorithm mismatch',()=>denied(raw,compact({...trust,algorithm:'other'}),pin,'trust_schema','INVALID_TRUST_SCHEMA'));
test('trust has extra field',()=>denied(raw,compact({...trust,extra:1}),pin,'trust_schema','INVALID_TRUST_SCHEMA'));
test('trust duplicate key',()=>denied(raw,traw.replace('"keyId":','"keyId":"'+pin+'","keyId":'),pin,'trust_json','DUPLICATE_KEY'));
test('trust oversized',()=>denied(raw,traw+' '.repeat(MAX_TRUST_BYTES),pin,'trust_json','INPUT_TOO_LARGE'));
test('trust pin inconsistent with expected',()=>denied(raw,compact({...trust,keyId:'0'.repeat(64)}),pin,'external_pin','PIN_MISMATCH_OR_MISSING'));
test('valid JSON nonobject fails schema',()=>denied('null',traw,pin,'evidence_schema','INVALID_EVIDENCE_SCHEMA'));
test('all downstream checks skipped on pin mismatch',async()=>{
 const r=await denied(raw,traw,'0'.repeat(64),'external_pin','PIN_MISMATCH_OR_MISSING');
 for(const id of ['request_binding','grant_binding','scope','signature','recomputation'])assert.equal(check(r,id).status,'not_run');
});
// Deliberately produce genuinely signed fixtures with a disposable test-only signer.
// A cryptographically valid signature alone must not bypass other checks.
const pair = generateKeyPairSync('ed25519');
const keyRaw = pair.publicKey.export({format:'der',type:'spki'}).subarray(-32);
const otherPin = createHash('sha256').update(keyRaw).digest('hex');
const otherTrust = {...trust,publicKey:keyRaw.toString('base64'),keyId:otherPin};
const canon=o=>o===null||typeof o!=='object'?JSON.stringify(o):Array.isArray(o)?'['+o.map(canon).join(',')+']':'{'+Object.keys(o).sort().map(k=>JSON.stringify(k)+':'+canon(o[k])).join(',')+'}';
const hash=o=>createHash('sha256').update(canon(o)).digest('hex');
function signed(edit=()=>{},afterBinding=()=>{}){
 const b=clone();
 b.publicKey=otherTrust.publicKey;b.receipt.keyId=otherPin;
 edit(b);
 b.grant.requestDigest=hash(b.request);b.receipt.requestDigest=b.grant.requestDigest;b.receipt.grantDigest=hash(b.grant);
 afterBinding(b);
 b.signature=sign(null,Buffer.from('NB-EVIDENCE-DEMO/1\n'+canon(b.receipt)),pair.privateKey).toString('base64');return compact(b);
}
test('a valid substitute signer+bundle+trust cannot replace independent pin',()=>denied(signed(),compact(otherTrust),pin,'external_pin','PIN_MISMATCH_OR_MISSING'));
test('explicitly configured alternate test pin accepts its valid fixture',async()=>assert.equal((await verifyEvidence(signed(),compact(otherTrust),otherPin)).valid,true));
for(const [name,edit,after,id,code] of [
 ['valid signature with false computed result',b=>b.receipt.result=99,()=>{},'recomputation','RESULT_MISMATCH'],
 ['valid signature with different grant principal',b=>b.grant.principal='other',()=>{},'scope','SCOPE_MISMATCH'],
 ['valid signature with unauthorized capability',b=>b.grant.capability='execute:shell',()=>{},'scope','SCOPE_MISMATCH'],
 ['valid signature with unsupported effect',b=>b.receipt.effectClass='native-dispatch',()=>{},'scope','SCOPE_MISMATCH'],
 ['valid signature with mismatched request digest',()=>{},b=>b.receipt.requestDigest='0'.repeat(64),'request_binding','REQUEST_BINDING_MISMATCH'],
 ['valid signature with mismatched grant digest',()=>{},b=>b.receipt.grantDigest='0'.repeat(64),'grant_binding','GRANT_BINDING_MISMATCH']
])test(name,async()=>{const r=await denied(signed(edit,after),compact(otherTrust),otherPin,id,code);assert.equal(check(r,'signature').status,'pass')});
test('negative operand supported if correctly signed and bound',async()=>{
 const r=await verifyEvidence(signed(b=>{b.request.a=-6;b.receipt.result=-42}),compact(otherTrust),otherPin);
 assert.equal(r.valid,true);assert.equal(r.computed,-42);
});
test('zero operand supported if correctly signed and bound',async()=>{
 const r=await verifyEvidence(signed(b=>{b.request.a=0;b.receipt.result=0}),compact(otherTrust),otherPin);
 assert.equal(r.valid,true);assert.equal(r.computed,0);
});
const cli = fileURLToPath(new URL('../cli.mjs',import.meta.url));
const ef = fileURLToPath(new URL('./fixtures/fixture.json',import.meta.url));
const tf = fileURLToPath(new URL('./fixtures/trust.json',import.meta.url));
const run=(...args)=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8',timeout:5000});
test('CLI valid exit 0 and structured report',()=>{const r=run('--evidence',ef,'--trust',tf,'--pin',pin);assert.equal(r.status,0);assert.equal(JSON.parse(r.stdout).computed,42)});
test('CLI incorrect pin exit 1 and no result',()=>{const r=run('--evidence',ef,'--trust',tf,'--pin','0'.repeat(64));assert.equal(r.status,1);assert.equal(JSON.parse(r.stdout).computed,null)});
test('CLI omitted pin exit 2',()=>assert.equal(run('--evidence',ef,'--trust',tf).status,2));
test('CLI duplicate flag exit 2',()=>assert.equal(run('--evidence',ef,'--evidence',ef,'--pin',pin).status,2));
test('CLI missing file exit 2',()=>assert.equal(run('--evidence',ef+'.missing','--trust',tf,'--pin',pin).status,2));
test('CLI rejects oversized and malformed UTF-8 files',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'nb-evidence-test-'));
 try{
   const bad=join(dir,'bad.json');await writeFile(bad,Buffer.alloc(MAX_BYTES+1));
   assert.equal(run('--evidence',bad,'--trust',tf,'--pin',pin).status,2);
   await writeFile(bad,Buffer.from([0xff,0xfe]));
   assert.equal(run('--evidence',bad,'--trust',tf,'--pin',pin).status,2);
 }finally{await rm(dir,{recursive:true,force:true})}
});

test('rejects a trust document claiming production authority',()=>denied(raw,compact({...trust,scope:'Production authority'}),pin,'trust_schema','INVALID_TRUST_SCHEMA'));

test('CLI rejects directories',()=>assert.equal(run('--evidence',fileURLToPath(new URL('./fixtures/',import.meta.url)),'--trust',tf,'--pin',pin).status,2));

test('CLI rejects a POSIX FIFO without waiting for a writer',{skip:process.platform!=='linux'},async()=>{const dir=await mkdtemp(join(tmpdir(),'nb-evidence-fifo-'));try{const fifo=join(dir,'fifo');assert.equal(spawnSync('mkfifo',[fifo],{timeout:2000}).status,0);assert.equal(run('--evidence',fifo,'--trust',tf,'--pin',pin).status,2)}finally{await rm(dir,{recursive:true,force:true})}});
