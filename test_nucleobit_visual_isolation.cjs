const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const puppeteer=require(process.env.POTE_QA_PUPPETEER||"puppeteer");
const root=path.join(__dirname,"public");
const server=http.createServer((req,res)=>{
 const file=path.join(root,new URL(req.url,"http://localhost").pathname.replace(/^\//,""));
 const p=fs.existsSync(file)&&fs.statSync(file).isDirectory()?path.join(file,"index.html"):file;
 if(!p.startsWith(root)||!fs.existsSync(p)){res.writeHead(404);return res.end()}
 const mime={".html":"text/html; charset=utf-8",".js":"application/javascript",".mjs":"application/javascript",".css":"text/css",".png":"image/png",".svg":"image/svg+xml",".webp":"image/webp",".jpg":"image/jpeg"};
 res.setHeader("Content-Type",mime[path.extname(p)]||"application/octet-stream");fs.createReadStream(p).pipe(res)
});
(async()=>{await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port;
 const b=await puppeteer.launch({headless:true,executablePath:process.env.POTE_QA_CHROME||"C:/Program Files/Google/Chrome/Application/chrome.exe"});
 try{
  const p=await b.newPage();await p.setViewport({width:375,height:812,isMobile:true,hasTouch:true});const errors=[];p.on("pageerror",e=>errors.push(e.message));
  // Invalid slug avoids production reads. Mock Firestore for a valid missing shop.
  await p.goto(base+"/cardapio/?loja=%21",{waitUntil:"networkidle2"});
  assert.match(await p.$eval("#emptyState",e=>e.textContent),/inv.lido/);
  assert.match(await p.$eval(".store-status",e=>e.textContent),/indispon.vel/);
  assert.ok(!(await p.$eval("body",e=>e.innerText)).includes("POT\u00ca BATATA"));
  assert.equal(await p.$$(".product-card").then(a=>a.length),0);
  assert.match(await p.$eval(".brand-mark img",e=>e.src),/pdv-192\.png/);
  await p.setRequestInterception(true);
  const mock=req=>{
   if(req.url()===base+"/firebase_app.mjs")return req.respond({status:200,contentType:"application/javascript",body:"export const app={};"});
   if(req.url().includes("/firebase-firestore.js"))return req.respond({status:200,headers:{"Access-Control-Allow-Origin":"*"},contentType:"application/javascript",body:"export const getFirestore=()=>({});export const doc=()=>({});export const getDoc=async()=>({exists:()=>false});"});
   return req.continue();
  };
  p.on("request",mock);
  await p.goto(base+"/cardapio/?loja=qa-loja-inexistente",{waitUntil:"networkidle2"});
  await p.waitForFunction(()=>document.querySelector(".store-status").textContent.includes("indispon"),{timeout:15000});
  assert.match(await p.$eval("#emptyState",e=>e.textContent),/n.o est. dispon.vel/);
  assert.equal(await p.$$(".product-card").then(a=>a.length),0);
  assert.ok(!(await p.$eval("body",e=>e.innerText)).includes("POT\u00ca BATATA"));
  p.off("request",mock);await p.setRequestInterception(false);
  await p.goto(base+"/cardapio/",{waitUntil:"networkidle2"});
  assert.equal(await p.$eval(".brand-text strong",e=>e.textContent),"POT\u00ca BATATA");
  assert.ok((await p.$$(".product-card")).length>0);
  await p.goto(base+"/firebase-bridge.html",{waitUntil:"networkidle2"});
  await p.waitForFunction(()=>document.querySelector("#connect").disabled,{timeout:15000});
  assert.match(await p.title(),/N.CLEOBIT/);
  assert.match(await p.$eval("#status",e=>e.textContent),/Floot/);
  assert.deepEqual(errors,[]);
  console.log("PASS neutral unavailable shop, preserved demo, unauthorized bridge blocked; zero JS errors.");
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
