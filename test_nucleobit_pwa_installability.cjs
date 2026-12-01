// Read-only real Chrome installability check. Not a native Android/APK test.
const assert=require("node:assert/strict");
const puppeteer=require(process.env.POTE_QA_PUPPETEER||"puppeteer");
(async()=>{const b=await puppeteer.launch({headless:true,executablePath:process.env.POTE_QA_CHROME||"C:/Program Files/Google/Chrome/Application/chrome.exe"});
try{
for(const url of ["https://nucleobit.com.br/","https://pdv.livresom.com/"]){
 const p=await b.newPage();await p.setViewport({width:390,height:844,deviceScaleFactor:3,isMobile:true,hasTouch:true});await p.goto(url,{waitUntil:"networkidle2",timeout:30000});
 const c=await p.createCDPSession();const manifest=await c.send("Page.getAppManifest");const install=await c.send("Page.getInstallabilityErrors");const j=JSON.parse(manifest.data);
 assert.equal(j.display,"standalone");assert.equal(j.start_url,"/");assert.equal(j.scope,"/");assert.equal(j.name,"PDV N\u00daCLEOBIT"); assert.equal(j.short_name,j.name);
 const icons=await p.evaluate(async icons=>Promise.all(icons.map(async i=>{const r=await fetch(i.src);const bitmap=await createImageBitmap(await r.blob());return {size:i.sizes,width:bitmap.width,height:bitmap.height,status:r.status}})),j.icons);
 for(const i of icons){assert.equal(i.status,200);assert.equal(i.size,i.width+"x"+i.height)}
 console.log(JSON.stringify({url,manifest:manifest.url,errors:manifest.errors,installability:install.installabilityErrors,icons}));
 assert.deepEqual(manifest.errors,[]);assert.deepEqual(install.installabilityErrors,[]);
 await p.close();
}}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
