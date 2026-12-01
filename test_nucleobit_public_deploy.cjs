// Run after python build_hosting.py. Read-only HTTPS and public Firebase configuration checks.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const base='https://nucleobit.com.br/';
const routes=[['','text/html','index.html'],['beta.html','text/html','beta.html'],['cardapio/','text/html','cardapio/index.html'],['firebase_app.mjs','application/javascript','firebase_app.mjs'],['public_menu_core.mjs','application/javascript','public_menu_core.mjs'],['assets/brand/manifest.webmanifest','application/manifest+json','assets/brand/manifest.webmanifest'],['assets/brand/pdv-share.jpg','image/jpeg',null]];
(async()=>{
 for(const [route,mime,file] of routes){
  const res=await fetch(base+route+'?qa=deploy',{cache:'no-store',signal:AbortSignal.timeout(20000)});
  assert.equal(res.status,200,route);assert.ok(res.headers.get('content-type').startsWith(mime),route+' MIME');
  assert.equal(new URL(res.url).hostname,'nucleobit.com.br','Unexpected redirect');
  const data=Buffer.from(await res.arrayBuffer());
  if(file)assert.deepEqual(data,fs.readFileSync(path.join(__dirname,'public',file)),route+' deployed bytes');
  if(!route||route.endsWith('.html')||route==='cardapio/')assert.equal(res.headers.get('cache-control'),'no-store',route+' cache');
  // Hostinger sets nosniff for HTML and script/manifest resources; optimized JPEGs are delivered by its image CDN.
  if(file)assert.equal(res.headers.get('x-content-type-options'),'nosniff',route+' nosniff');
  else assert.ok(data[0]===255&&data[1]===216&&data.length>1000,'Invalid JPEG preview');
  console.log('PASS HTTPS',route||'/',mime,data.length);
 }
 const config=fs.readFileSync(path.join(__dirname,'public','firebase_app.mjs'),'utf8');
 const key=config.match(/apiKey\s*:\s*"([^"]+)"/)[1];
 const res=await fetch('https://identitytoolkit.googleapis.com/v1/projects?key='+key,{signal:AbortSignal.timeout(20000)});
 assert.equal(res.status,200);
 const {authorizedDomains}=await res.json();
 assert.ok(authorizedDomains.includes('nucleobit.com.br')&&authorizedDomains.includes('pdv.livresom.com'));
 console.log('PASS Firebase authorized domains; legacy preserved.');
})().catch(e=>{console.error(e.message);process.exitCode=1});
