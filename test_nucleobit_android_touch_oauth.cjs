const assert=require("node:assert/strict");
const puppeteer=require(process.env.POTE_QA_PUPPETEER||"puppeteer");
(async()=>{
 const b=await puppeteer.launch({headless:true,executablePath:process.env.POTE_QA_CHROME||"C:/Program Files/Google/Chrome/Application/chrome.exe"});
 try{
 for(const url of ["https://nucleobit.com.br/","https://pdv.livresom.com/"]){
  const context=await b.createBrowserContext();
  try{
   const p=await context.newPage();
   await p.setViewport({width:393,height:852,deviceScaleFactor:2.75,isMobile:true,hasTouch:true});
   await p.setUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36");
   const errors=[];p.on("pageerror",e=>errors.push(e.message));
   await p.goto(url+"?qa=a057-touch",{waitUntil:"networkidle2",timeout:30000});
   await p.waitForFunction(()=>document.querySelector("#poteLoginMessage")?.textContent.includes("Entre com sua conta"),{timeout:15000});
   const report=await p.evaluate(async()=>{
    const meta=k=>document.querySelector('meta[property="'+k+'"]')?.content;
    const image=meta("og:image"),bmp=new Image();bmp.src=image;await bmp.decode();
    const btn=document.querySelector("#poteGoogleLogin"),rect=btn.getBoundingClientRect();
    return {title:meta("og:title"),canonical:meta("og:url"),image,width:bmp.naturalWidth,height:bmp.naturalHeight,touch:navigator.maxTouchPoints,overflow:document.documentElement.scrollWidth>innerWidth,hit:btn.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)),btnWidth:rect.width,btnHeight:rect.height,x:rect.x+rect.width/2,y:rect.y+rect.height/2};
   });
   assert.equal(report.title,"PDV N\u00daCLEOBIT");assert.equal(report.canonical,"https://nucleobit.com.br/");assert.match(report.image,/^https:\/\/nucleobit\.com\.br\/assets\/brand\/pdv-share\.jpg\?v=/);
   assert.ok(report.width>=600 && Math.abs(report.width/report.height-1200/630)<0.01,"CDN preview must preserve aspect ratio");assert.ok(report.touch>0);assert.equal(report.overflow,false);assert.equal(report.hit,true);assert.ok(report.btnHeight>=44);
   await p.touchscreen.tap(report.x,report.y);
   let reached=false;
   for(let i=0;i<30&&!reached;i++){await new Promise(r=>setTimeout(r,500));reached=context.targets().some(t=>{try{return new URL(t.url()).hostname==="accounts.google.com"}catch{return false}})}
   assert.ok(reached,"OAuth popup not reached");assert.deepEqual(errors,[]);
   console.log("PASS ANDROID EMULATION",url,JSON.stringify({touch:report.touch,button:[report.btnWidth,report.btnHeight],og:[report.width,report.height],oauth:reached,errors}));
  }finally{await context.close()}
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
