import {verifyBundle,parseBundle,tamper,MAX_BYTES} from './verify.mjs';
const $=id=>document.getElementById(id);
let fixture,trust,report=null;
function setStatus(message){$('input-status').textContent=message;}
function download(name,value){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function invalidate(){report=null;$('download-report').disabled=true;$('copy-report').disabled=true;$('checks').replaceChildren();$('computed').textContent='—';$('passed').textContent='—';const el=$('report-status');el.className='report-status pending';el.querySelector('span').textContent='○';el.querySelector('b').textContent='Awaiting verification';el.querySelector('small').textContent='Run the verifier against the current evidence.';}
function load(kind){if(!fixture)return;$('bundle').value=JSON.stringify(kind==='original'?fixture:tamper(fixture,kind),null,2);$('scenario').value=kind;invalidate();setStatus(kind==='original'?'Known-good fixture loaded.':'Modified fixture loaded: '+kind+'. Run verification.');}
function display(r){
 report={...r,protocol:'NB-EVIDENCE-DEMO/1',trustKeyId:trust?.keyId||null,generatedAt:new Date().toISOString(),scope:'Demo only; no external execution'};
 const el=$('report-status');el.className='report-status '+(r.valid?'pass':'fail');el.querySelector('span').textContent=r.valid?'✓':'×';el.querySelector('b').textContent=r.valid?'Evidence verified':'Evidence rejected';el.querySelector('small').textContent=r.valid?'All implemented fixture checks passed.':'One or more required checks failed.';
 $('computed').textContent=r.computed===null?'—':String(r.computed);$('passed').textContent=r.checks.filter(c=>c.status==='pass').length+'/'+r.checks.length;
 $('checks').replaceChildren(...r.checks.map(c=>{const row=document.createElement('div');row.className='check '+c.status;const mark=document.createElement('span');mark.textContent=c.status==='pass'?'✓':'×';const detail=document.createElement('div');const title=document.createElement('b');title.textContent=c.name;const p=document.createElement('p');p.textContent=c.detail;detail.append(title,p);row.append(mark,detail);return row}));
 $('download-report').disabled=false;$('copy-report').disabled=false;
}
async function run(){try{if(!trust)throw Error('Trust reference unavailable.');const b=parseBundle($('bundle').value);display(await verifyBundle(b,trust));setStatus('Verification completed locally.');}catch(e){display({valid:false,checks:[{name:'Input rejected',status:'fail',detail:e.message||'Invalid input'}],computed:null});}}
$('load').onclick=()=>load($('scenario').value);$('reset').onclick=()=>load('original');$('verify').onclick=run;$('bundle').addEventListener('input',invalidate);
$('upload').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>MAX_BYTES)throw Error('File is larger than 32 KiB.');const value=await file.text();parseBundle(value);$('bundle').value=value;invalidate();setStatus('Local file loaded; now verify.');}catch(err){setStatus(err.message);}e.target.value='';};
$('download-evidence').onclick=()=>{try{download('neuralblitz-evidence.json',parseBundle($('bundle').value))}catch(e){setStatus(e.message)}};
$('download-pin').onclick=()=>trust&&download('neuralblitz-demo-trust.json',trust);$('download-report').onclick=()=>report&&download('neuralblitz-verifier-report.json',report);
async function copy(text,status){try{await navigator.clipboard.writeText(text);status('Copied to clipboard.');}catch{status('Clipboard access unavailable. Select and copy the text manually.');}}
$('copy-report').onclick=()=>report&&copy(JSON.stringify(report,null,2),setStatus);$('copy-inquiry').onclick=()=>copy('NeuralBlitz Evidence — design partner inquiry\n'+$('inquiry').value,msg=>$('inquiry-status').textContent=msg);
function roi(){const val=(id,max)=>Math.min(max,Math.max(0,Number($(id).value)||0));$('roi-value').textContent=(val('ops',10000000)*val('mins',120)/60*val('rate',1000)*val('reduction',100)/100*12).toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});}
for(const id of ['ops','mins','rate','reduction'])$(id).addEventListener('input',roi);
try{[fixture,trust]=await Promise.all(['/fixture.json','/trust.json'].map(async path=>{const r=await fetch(path);if(!r.ok)throw Error('Fixture unavailable');return r.json()}));$('pin').textContent=trust.keyId;load('original');await run();}catch(e){setStatus('Unable to initialize demo: '+e.message);}
