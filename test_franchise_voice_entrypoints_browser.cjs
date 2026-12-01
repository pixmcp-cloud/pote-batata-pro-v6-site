'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const puppeteer=require(process.env.POTE_QA_PUPPETEER||'puppeteer');
const read=f=>fs.readFileSync(f,'utf8');
const code=read('voice_ai.js').replace(/^import .*;\s*$/gm,'');
const cta=read('creative_studio.js').match(/<button type="button" class="btn cs-voice-cta" id="csVoiceOpen".*?<\/button>/)?.[0];
assert.ok(cta);
const mocks=`
const app={},user={uid:'qa-franchise',email:'franchise@example.invalid',getIdToken:async()=> 'fixture-only'};
const getAuth=()=>({currentUser:user}),getFirestore=()=>({}),doc=(db,...p)=>p.join('/');
const getDoc=async()=>({exists:()=>true,data:()=>({balance:99})});
const collection=doc,query=(...a)=>a[0],orderBy=()=>null,limit=()=>null,getDocs=async()=>({empty:true,docs:[]});
window.POTE_APP_READY=true;
window.POTE_AUTH={uid:user.uid,role:'free',plan:'franchise',franchiseActive:true,proActive:true};
window.statusCalls=0;window.synthesisCalls=0;window.deny=false;
window.fetch=async(url,opt)=>{
 if(!url.endsWith('/status')){window.synthesisCalls++;throw Error('Unexpected network operation')}
 if(opt.headers.Authorization!=='Bearer fixture-only')throw Error('Bad test identity');
 window.statusCalls++;
 return new Response(JSON.stringify(window.deny?{error:'Not authorized'}:{commercialReady:true,authorized:true,pilot:false,balance:99,serviceState:'ready',voices:[{id:'qa-premade',name:'QA Standard',category:'premade'},{id:'qa-maikon',name:'Maikon',category:'cloned',featured:true,officialClone:true}],franchiseAllocation:{count:2,share:4000,used:5,remaining:3995},modelAccess:{elevenV4:true,adminUnlimited:false,franchise:true}}),{status:window.deny?403:200,headers:{'Content-Type':'application/json'}});
};
`;
(async()=>{const b=await puppeteer.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
for(const width of [375,834,1366]){
const p=await b.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.setViewport({width,height:812});
await p.setRequestInterception(true);p.on('request',r=>r.abort());
await p.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><style>'+read('creative_studio.css')+'</style>'+cta+'<p id="csVoiceState"></p>');
await p.addScriptTag({content:mocks+code});
await p.evaluate(()=>window.POTE_IA_UNIVERSE.open());
await p.waitForFunction(()=>document.querySelector('#iauBalance').textContent==='99');
await p.click('#iauVoice');
await p.waitForFunction(()=>document.querySelector('#pvStatus').textContent.includes('Catálogo autorizado'));
assert.equal(await p.$eval('#poteVoiceConsole',e=>e.open),true);
assert.equal(await p.$eval('#poteAiUniverse',e=>e.open),false);
assert.equal(await p.$eval('#csVoiceSelect',e=>e.options.length),2);
assert.equal(await p.$eval('#csVoiceSelect',e=>e.value),'qa-maikon');
assert.equal(await p.$eval('#pvVoiceList .pv-voice-choice',e=>e.textContent),'Maikon');
assert.equal(await p.$eval('#pvVoiceList .pv-favorite-star',e=>e.getAttribute('aria-pressed')),'true');
assert.equal(await p.$eval('#pvPreviewPt',e=>e.disabled),false);
assert.equal(await p.$eval('#pvModel option[value="eleven_v4"]',e=>e.hidden),false);
await p.select('#pvModel','eleven_v4');
await p.evaluate(()=>document.querySelector('#pvModel').dispatchEvent(new Event('input')));
assert.equal(await p.$eval('#csVoiceText',e=>e.maxLength),150);
assert.equal(await p.$eval('#pvTiers [data-pv-seconds="45"]',e=>e.hidden),true);
assert.equal(await p.$eval('#pv_style',e=>e.closest('.pv-slider').hidden),true);
assert.equal(await p.$eval('#pvBoost',e=>e.parentElement.hidden),true);
await p.evaluate(()=>{const t=document.querySelector('#csVoiceText');t.value='x'.repeat(300);t.dispatchEvent(new Event('input'));document.querySelector('#csVoiceDuration').value='30';document.querySelector('#csVoiceDuration').dispatchEvent(new Event('input'));});
assert.equal(await p.$eval('#csVoiceText',e=>e.maxLength),300);
assert.equal(await p.$eval('#csVoicePrice',e=>e.disabled),false);
await p.evaluate(()=>{const t=document.querySelector('#csVoiceText');t.value='x'.repeat(301);t.dispatchEvent(new Event('input'));});
assert.equal(await p.$eval('#csVoicePrice',e=>e.disabled),true);
await p.select('#pvModel','eleven_flash_v2_5');

assert.equal(await p.$eval('#csVoiceRemaining',e=>e.textContent.replace(/\D/g,'')),'3995');
await p.evaluate(()=>{document.querySelector('#csVoiceText').value='Teste de locucao';document.querySelector('#csVoiceText').dispatchEvent(new Event('input'))});
assert.equal(await p.$eval('#csVoiceGenerate',e=>e.disabled),false);
await p.evaluate(()=>document.querySelector('#poteVoiceConsole').close());
await p.click('#csVoiceOpen');
await p.waitForFunction(()=>document.querySelector('#pvStatus').textContent.includes('Catálogo autorizado'));
assert.equal(await p.evaluate(()=>window.statusCalls),2);
assert.equal(await p.$eval('#csVoiceGenerate',e=>e.disabled),false);
await p.evaluate(()=>{document.querySelector('#poteVoiceConsole').close();window.deny=true});
await p.click('#csVoiceOpen');
await p.waitForFunction(()=>document.querySelector('#pvStatus').textContent.includes('nao liberada'));
assert.equal(await p.$eval('#csVoiceGenerate',e=>e.disabled),true);
assert.equal(await p.evaluate(()=>window.synthesisCalls),0);
assert.deepEqual(errors,[]);
console.log('PASS both entrypoints, franchise quota, eligible/denied and zero provider requests',width);await p.close();
const adm=await b.newPage(),admErrors=[];adm.on('pageerror',e=>admErrors.push(e.message));await adm.setViewport({width,height:812});
await adm.setRequestInterception(true);adm.on('request',r=>r.abort());
await adm.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><style>'+read('creative_studio.css')+'</style>'+cta+'<p id="csVoiceState"></p>');
const admMocks=mocks.replace("role:'free',plan:'franchise',franchiseActive:true,proActive:true","role:'admin',plan:'admin',franchiseActive:false,proActive:true").replace("modelAccess:{elevenV4:true,adminUnlimited:false,franchise:true}","modelAccess:{elevenV4:true,adminUnlimited:true,franchise:false}");
await adm.addScriptTag({content:admMocks+code});await adm.evaluate(()=>window.POTE_IA_UNIVERSE.open());await adm.waitForFunction(()=>document.querySelector('#iauBalance').textContent==='99');await adm.click('#iauVoice');await adm.waitForFunction(()=>document.querySelector('#pvStatus').textContent.includes('conectado'));
await adm.select('#pvModel','eleven_v4');await adm.evaluate(()=>document.querySelector('#pvModel').dispatchEvent(new Event('input')));
assert.equal(await adm.$eval('#csVoiceDuration',e=>e.parentElement.hidden),true);
assert.equal(await adm.$eval('#pvTiers',e=>e.hidden),true);
await adm.evaluate(()=>{const t=document.querySelector('#csVoiceText');t.value='x'.repeat(1000);t.dispatchEvent(new Event('input'));});
assert.equal(await adm.$eval('#csVoiceText',e=>e.maxLength),100000);
assert.equal(await adm.$eval('#pvCost',e=>e.textContent),'7 IA COIN');
assert.equal(await adm.$eval('#csVoicePrice',e=>e.disabled),false);
assert.ok((await adm.$eval('#csVoiceQuote',e=>e.textContent)).includes('100 segundos'));
assert.deepEqual(admErrors,[]);await adm.close();

}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
