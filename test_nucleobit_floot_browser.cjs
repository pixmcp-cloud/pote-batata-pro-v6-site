const assert=require("node:assert/strict");
const puppeteer=require(process.env.POTE_QA_PUPPETEER||"puppeteer");
(async()=>{
 const b=await puppeteer.launch({headless:true,executablePath:process.env.POTE_QA_CHROME||"C:/Program Files/Google/Chrome/Application/chrome.exe",args:["--disable-gpu"]});
 try{
 const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true}); const errs=[]; p.on("pageerror",e=>errs.push(e.message));
 await p.goto("https://batata.floot.app/",{waitUntil:"domcontentloaded",timeout:25000});
 let frame;for(let i=0;i<30;i++){await new Promise(r=>setTimeout(r,500));frame=p.frames().find(f=>{try{return new URL(f.url()).hostname==="pdv.livresom.com"}catch{return false}});if(frame)break}
 assert.ok(frame,"Floot iframe missing"); await frame.waitForSelector("#poteGoogleLogin",{timeout:15000});
 assert.ok((await frame.title()).includes("PDV N"));
 await frame.waitForFunction(()=>document.querySelector("#poteLoginMessage")?.textContent.includes("Entre com sua conta"),{timeout:15000});
 await frame.click("#poteGoogleLogin");
 let found=false;for(let i=0;i<20;i++){await new Promise(r=>setTimeout(r,500));for(const t of b.targets()){try{if(new URL(t.url()).hostname==="accounts.google.com")found=true}catch{}}if(found)break}
 console.log("FLOOT_FRAME",true,"GOOGLE_OAUTH_REACHED",found,"ERRORS",JSON.stringify(errs),"STATUS",await frame.$eval("#poteLoginMessage",e=>e.textContent));assert.ok(found,"Wrapper OAuth not reached");assert.deepEqual(errs,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
