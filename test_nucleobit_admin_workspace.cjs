"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs");
const puppeteer=require(process.env.POTE_QA_PUPPETEER||"puppeteer");
const read=f=>fs.readFileSync(f,"utf8");
const strip=s=>s.replace(/^import .*;\s*$/gm,"");
const license=read("license_terms.mjs").replace(/^export /gm,"");
const mocks=`const app={},db={},auth={currentUser:{uid:"qa-admin",email:"pixmcp@gmail.com"}};
const accounts=[{uid:"qa-a",displayName:"Conta Teste A",email:"a@example.invalid"},{uid:"qa-b",displayName:"Conta Teste B",email:"b@example.invalid",franchise:{status:"active",brandId:"potebatata"}},{uid:"qa-admin",displayName:"ADM",email:"pixmcp@gmail.com"}];
const balances={"qa-a":100,"qa-b":7},events=new Map();
const getAuth=()=>auth,getFirestore=()=>db,getIdTokenResult=async()=>({claims:{email_verified:true,potebatataAdmin:true},signInProvider:"google.com"});
const doc=(db,...parts)=>parts.join("/"),collection=doc,query=(...a)=>a[0],where=()=>null,orderBy=()=>null,limit=()=>null,startAfter=()=>null,serverTimestamp=()=>0,Timestamp={};
const getDocs=async p=>({empty:p!=="users",docs:p==="users"?accounts.map(a=>({id:a.uid,data:()=>a})):[]});
const getDoc=async p=>{let uid=p.split("/")[1];return {exists:()=>true,data:()=>p.includes("aiWallet")?{balance:balances[uid]||0}:accounts.find(a=>a.uid===uid)}};
let releaseWrite; window.writes=0;
const runTransaction=async(db,fn)=>{await new Promise(r=>{releaseWrite=r;window.releaseWrite=r});const tx={get:async p=>p.includes("/entries/")?{exists:()=>events.has(p),data:()=>events.get(p)}:getDoc(p),set:(p,v)=>{if(p.includes("/entries/"))events.set(p,v);else balances[p.split("/")[1]]=v.balance;}};const result=await fn(tx);window.writes++;return result};
const computeFranchiseFinances=()=>({}),manualLicensePayment=()=>({}),writeBatch=()=>{},updateDoc=async(p,patch)=>{const a=accounts.find(x=>x.uid===p.split('/')[1]);if(!a)throw Error('Unknown fixture account');a.accessPolicy??={};for(const [k,v] of Object.entries(patch)){if(k.startsWith('accessPolicy.'))a.accessPolicy[k.slice(13)]=v;}};
window.confirm=()=>true;if(!crypto.randomUUID)crypto.randomUUID=()=>"qa-00000000-0000-4000-8000-000000000001";
`;
(async()=>{
 const browser=await puppeteer.launch({headless:true,executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe"});
 try{
 for(const w of [320,375,430,844,1366]){
 const p=await browser.newPage(),errors=[];p.on("pageerror",e=>{errors.push(e.message);console.log("PAGE_ERROR",e.message)});
 await p.setViewport({width:w,height:w===844?390:812,isMobile:w<600,hasTouch:w<600});
 await p.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><style>'+read("admin_console.css")+read("admin_broadcast.css")+'</style><button id="poteAdminOpen">ADM</button>');
 await p.addScriptTag({content:license+mocks+strip(read("admin_console.js")).replace("const auth=getAuth(app),db=getFirestore(app);","")+"\n;(()=>{"+strip(read("admin_permissions.js")).replace("const auth=getAuth(app),db=getFirestore(app);","")+"})();"});
 await p.evaluate(()=>window.POTE_ADMIN.open());
 await p.waitForSelector('[data-uid="qa-a"]',{visible:true});
 assert.equal(await p.$eval(".pote-adm-editor",e=>getComputedStyle(e).display),"none");
 await p.click('[data-uid="qa-a"]');
 await p.waitForFunction(()=>document.querySelector("#poteAiBalance").textContent.includes("100")&&!document.querySelector("#poteAiAdd").disabled);
 assert.equal(await p.$eval(".pote-adm-scroll",e=>e.dataset.view),"manage");
 assert.match(await p.$eval("#poteAdmSelected",e=>e.textContent),/Conta Teste A/);
 await p.type("#poteAiAmount","10");await p.click("#poteAiAdd");
 await p.waitForFunction(()=>typeof window.releaseWrite==="function");
 assert.equal(await p.$eval("#poteAdmBack",e=>e.disabled),true);
 await p.evaluate(()=>{document.querySelector('[data-uid="qa-b"]').click();window.releaseWrite()});
 await p.waitForFunction(()=>document.querySelector("#poteAiBalance").textContent.includes("110")&&!document.querySelector("#poteAdmBack").disabled);
 assert.equal(await p.evaluate(()=>window.writes),1);
 await p.click("#poteAdmBack");await p.click('[data-uid="qa-b"]');
 await p.waitForFunction(()=>document.querySelector("#poteAiBalance").textContent.includes("7")&&!document.querySelector("#poteAiAdd").disabled);
 assert.match(await p.$eval("#poteAdmSelected",e=>e.textContent),/Conta Teste B/);
 assert.equal(await p.$eval("#poteAiAmount",e=>e.value),"");
 const segment=k=>'[data-universe-toggle="'+k+'"]';
 assert.equal(await p.$eval(segment('batataria'),e=>e.classList.contains('is-open')),true);
 for(const k of ['pizzaria','pastelaria','hamburgueria','hotdog','lancheria'])assert.equal(await p.$eval(segment(k),e=>e.classList.contains('is-locked')),true);
 await p.click(segment('pizzaria'));await p.waitForFunction(()=>document.querySelector('[data-universe-toggle="pizzaria"]').classList.contains('is-open'));
 await p.click(segment('pastelaria'));await p.waitForFunction(()=>document.querySelector('[data-universe-toggle="pastelaria"]').classList.contains('is-open'));
 await p.click(segment('pizzaria'));await p.waitForFunction(()=>document.querySelector('[data-universe-toggle="pizzaria"]').classList.contains('is-locked'));
 assert.equal(await p.$eval(segment('pastelaria'),e=>e.classList.contains('is-open')),true);
 assert.deepEqual(await p.evaluate(()=>accounts.find(a=>a.uid==='qa-b').accessPolicy.franchiseAllowedUniverses),['pastelaria']);
 console.log('PASS franchise ADM grant Pizza/Pastel, revoke Pizza, independent account and grants',w);

 assert.equal(await p.$eval("#poteAdmGrant",e=>e.disabled),false);
 assert.equal(await p.$eval(".pote-adm-scroll",e=>e.scrollWidth<=e.clientWidth+1),true);
 await p.click('[data-adm-view="history"]');assert.equal(await p.$eval(".pote-adm-history",e=>getComputedStyle(e).display),"block");
 await p.click('[data-adm-view="accounts"]');await p.click('[data-uid="qa-a"]');
 await p.waitForFunction(()=>document.querySelector("#poteAiBalance").textContent.includes("110"));
 assert.deepEqual(errors,[]);console.log("PASS workspace, A credit 100->110, B remains 7, switch lock, history, return",w);
 await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
