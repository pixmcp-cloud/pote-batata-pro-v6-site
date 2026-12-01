// Real Google OAuth popup only; no credentials, consent, or production writes. Set POTE_QA_PUPPETEER to an existing installation.
const assert=require('node:assert/strict');
const puppeteer=require(process.env.POTE_QA_PUPPETEER||'puppeteer');
(async()=>{
const b=await puppeteer.launch({headless:true,executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",args:["--disable-gpu"]});
try{
 const p=await b.newPage();const errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,200))});
 await p.goto("https://nucleobit.com.br/?qa=oauth-popup",{waitUntil:"networkidle2",timeout:30000});
 await p.waitForFunction(()=>document.querySelector("#poteLoginMessage")?.textContent.includes("Entre com sua conta"),{timeout:15000});
 await p.click("#poteGoogleLogin");
 let found=false;
 for(let i=0;i<20;i++){await new Promise(r=>setTimeout(r,500));for(const t of b.targets()){try{const u=new URL(t.url());if(u.hostname==="accounts.google.com"){found=true;console.log("GOOGLE_TARGET",u.origin+u.pathname)}}catch{}}if(found)break}
 console.log("GOOGLE_OAUTH_REACHED",found,"errors",JSON.stringify(errors),"status",await p.$eval("#poteLoginMessage",e=>e.textContent));
 assert.ok(found,'Google OAuth endpoint not reached');assert.deepEqual(errors,[],'Unexpected browser errors');
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
