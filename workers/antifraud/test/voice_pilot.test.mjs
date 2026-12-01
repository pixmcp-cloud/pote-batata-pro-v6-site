import test from 'node:test';
import assert from 'node:assert/strict';
import {createVoicePilot} from '../src/voice_pilot.mjs';
import {PREVIEW_PHRASES,PREVIEW_MAX_CHARS,choosePreviewPhrase,PREVIEW_MAX,previewPath} from '../src/voice_preview.mjs';
const uid='admin-test',root='users/'+uid,wp=root+'/aiWallet/main',voiceId='gOupLcAkjEnguROwi4oS',id='12345678-1234-4234-8234-123456789abc',env={VOICE_PILOT_ENABLED:'true',ENABLE_WRITES:'false',VOICE_V4_ENABLED:'false',ELEVENLABS_API_KEY:'mock',FIREBASE_PROJECT_ID:'demo'};
const request=(route,body={},token='admin')=>new Request('https://example.com/voice/'+route,{method:'POST',headers:{Authorization:'Bearer '+token,Origin:'https://pixmcp-cloud.github.io'},body:JSON.stringify(body)});
function setup({failAudio=false,verifyClone=false,customer=false,preflightQuota=false,sharedClone=false}={}){
 const docs=new Map([[root,{email:'pixmcp@gmail.com'}],[wp,{balance:10}]]);if(customer){docs.set('users/customer-test',{email:'other@example.org',license:{status:'active',kind:'pro',term:'month1',expiresAt:'2099-01-01T00:00:00Z'}});docs.set('users/customer-test/aiWallet/main',{balance:200});}let audioCalls=0,cloneCalls=0,subscriptionCalls=0;const synthesisBodies=[];
 let tail=Promise.resolve();
 const repo=()=>({async transaction(){let release;const previous=tail;tail=new Promise(r=>release=r);await previous;let closed=false;const end=()=>{if(!closed){closed=true;release();}};return {async get(path){return docs.has(path)?{data:structuredClone(docs.get(path)),updateTime:'v'}:null},async activeFranchiseIds(){return [...docs.entries()].filter(([p,v])=>/^users\/[^/]+$/.test(p)&&v.franchise?.status==='active'&&v.franchise.brandId==='potebatata').map(([p])=>p.split('/')[1])},async commit(writes){for(const w of writes){if(w.precondition.exists===false&&docs.has(w.path))throw Error('exists');}for(const w of writes)docs.set(w.path,structuredClone(w.data));end();},async rollback(){end();}}}});
 const providerFetch=async(url,opts)=>{assert.equal(opts.redirect,'manual','Cloudflare Workers requires manual redirects');if(url.includes('/subscription')){subscriptionCalls++;return Response.json({tier:'starter',character_limit:40000,next_character_count_reset_unix:1800000000,character_count:preflightQuota&&subscriptionCalls===3?40000:0,max_credit_limit_extension:0,can_use_instant_voice_cloning:true});}if(url.includes('/voices?'))return Response.json({voices:[{voice_id:voiceId,category:'premade',name:'Darian'},{voice_id:'invalid/id',name:'Malformed'},...(sharedClone?[{voice_id:'maikon-verified',category:'cloned',name:'maikon'},{voice_id:'private-clone',category:'cloned',name:'Private'},{voice_id:'fake-maikon',category:'cloned',name:'Maikon'}]:[])]});if(url.endsWith('/v1/voices/add')){cloneCalls++;assert.equal(opts.method,'POST');assert.equal(opts.body.get('name'),'Locutor oficial');return Response.json({voice_id:'new-clone',requires_verification:verifyClone});}if(url.includes('/text-to-speech/')){audioCalls++;assert.equal(opts.method,'POST');synthesisBodies.push(JSON.parse(opts.body));if(url.includes('mp3_44100_64')){const body=JSON.parse(opts.body);assert.ok(PREVIEW_PHRASES.includes(body.text));assert.equal(body.language_code,'pt');}return failAudio?new Response('',{status:500}):new Response(new Uint8Array([73,68,51]),{headers:{'content-type':'audio/mpeg'}});}throw Error('unknown route');};
 const handler=createVoicePilot({verify:async token=>({uid:token==='admin'?uid:'customer-test',email:token==='admin'?'pixmcp@gmail.com':'other@example.org',isAdmin:token==='admin'}),repo,providerFetch,uuid:()=>id,clock:()=>10000});
 return {docs,handler,calls:()=>audioCalls,cloneCalls:()=>cloneCalls,bodies:synthesisBodies};
}
test('authenticated pilot: server catalog, quote, one atomic debit, MP3 and no retry',async()=>{
 const {docs,handler,calls}=setup();
 assert.equal((await handler(request('status',{},'customer'),env)).status,403);
 const status=await (await handler(request('status'),env)).json();assert.equal(status.balance,10);assert.equal(status.voices.length,1);
 assert.equal((await handler(request('quote',{voiceId:'not-in-account',text:'Teste',seconds:15}),env)).status,423);
 const quote=await (await handler(request('quote',{voiceId,text:'Teste',seconds:15}),env)).json();assert.equal(quote.credits,1);
 const [a,b]=await Promise.all([handler(request('generate',{quoteId:id}),env),handler(request('generate',{quoteId:id}),env)]);
 assert.deepEqual([a.status,b.status].sort(),[200,409]);assert.equal(calls(),1);assert.equal(docs.get(wp).balance,9);assert.equal(docs.get(wp+'/entries/voice-'+id+'-debit').delta,-1);
});
test('ambiguous provider failure does not retry or automatically refund',async()=>{
 const {docs,handler,calls}=setup({failAudio:true});
 await handler(request('quote',{voiceId,text:'Teste',seconds:15}),env);
 assert.equal((await handler(request('generate',{quoteId:id}),env)).status,502);
 assert.equal((await handler(request('generate',{quoteId:id}),env)).status,409);
 assert.equal(calls(),1);assert.equal(docs.get(wp).balance,9);assert.equal(docs.get('voicePilotOperations/active').state,'reconcile');
});
test('stock enabled or pilot disabled denies voice',async()=>{
 const {handler}=setup();assert.equal((await handler(request('status'),{...env,ENABLE_WRITES:'true'})).status,423);assert.equal((await handler(request('status'),{...env,VOICE_PILOT_ENABLED:'false'})).status,423);
});

for(const verifyClone of [false,true])test('ADM clone: consent, one request and verification '+verifyClone,async()=>{const {handler,docs,cloneCalls}=setup({verifyClone});const bytes=Buffer.alloc(2048);bytes.write('RIFF',0);bytes.write('WAVE',8);const body={requestId:id,name:'Locutor oficial',description:'Locução',consent:true,consentRef:'termo-001',mime:'audio/wav',audio:bytes.toString('base64')};assert.equal((await handler(request('admin/clone/create',body,'customer'),env)).status,403);assert.equal((await handler(request('admin/clone/create',{...body,consent:false}),env)).status,400);const result=await (await handler(request('admin/clone/create',body),env)).json();assert.equal(result.voiceId,'new-clone');assert.equal(result.state,verifyClone?'verification_required':'draft');assert.equal((await handler(request('admin/clone/create',body),env)).status,200);assert.equal(cloneCalls(),1);assert.equal(docs.get(wp).balance,10);const list=await (await handler(request('admin/clone/list'),env)).json();assert.equal(list.cloneApproved,true);assert.equal(list.voices.length,1);assert.equal(list.sharedCloneApproved,false);assert.equal((await handler(request('admin/clone/publish',{voiceId:'new-clone',publish:true}),env)).status,423);});

test('Portuguese preview is generated once, cached, fixed, and never debits IA COIN',async()=>{
 const {handler,docs,calls}=setup();
 assert.equal((await handler(request('preview',{voiceId},'customer'),env)).status,403);
 assert.equal((await handler(request('preview',{voiceId,text:'arbitrary'}),env)).status,400);
 const first=await handler(request('preview',{voiceId}),env);assert.equal(first.status,200);
 const second=await handler(request('preview',{voiceId}),env);assert.equal(second.status,200);
 assert.deepEqual(new Uint8Array(await first.arrayBuffer()),new Uint8Array(await second.arrayBuffer()));
 assert.equal(calls(),1);assert.equal(docs.get(wp).balance,10);assert.equal(docs.get(previewPath(voiceId)).state,'ready');
 const phrase=docs.get(previewPath(voiceId)).phrase;assert.ok(PREVIEW_PHRASES.includes(phrase));assert.equal(decodeURIComponent(first.headers.get('X-Voice-Preview-Text')),phrase);assert.equal(first.headers.get('X-Voice-Preview-Text'),second.headers.get('X-Voice-Preview-Text'));assert.equal(docs.get('voicePilotOperations/previewBudgetPtV2').reservedCharacters,phrase.length);
});
test('Preview budget cap and ambiguous failure prevent duplicate provider calls',async()=>{
 const {handler,docs,calls}=setup({failAudio:true});
 assert.equal((await handler(request('preview',{voiceId}),env)).status,502);
 assert.equal((await handler(request('preview',{voiceId}),env)).status,409);assert.equal(calls(),1);
 assert.equal(docs.get(wp).balance,10);
 const x=setup();x.docs.set('voicePilotOperations/previewBudgetPtV2',{count:PREVIEW_MAX,voiceIds:[voiceId]});
 assert.equal((await x.handler(request('preview',{voiceId}),env)).status,423);assert.equal(x.calls(),0);
});

test('eleven neutral phrases and bounded random selection',()=>{assert.equal(PREVIEW_PHRASES.length,11);assert.equal(new Set(PREVIEW_PHRASES).size,11);assert.equal(choosePreviewPhrase(()=>0),PREVIEW_PHRASES[0]);assert.equal(choosePreviewPhrase(()=>0.99999),PREVIEW_PHRASES[10]);assert.ok(PREVIEW_MAX_CHARS<=100);});

test('official domain preflight preserves authentication and rejects foreign origins',async()=>{
 const {handler,calls}=setup();
 for(const origin of ['https://nucleobit.com.br','https://pdv.livresom.com']){
  const r=await handler(new Request('https://example.com/voice/status',{method:'OPTIONS',headers:{Origin:origin}}),env);
  assert.equal(r.status,204);assert.equal(r.headers.get('Access-Control-Allow-Origin'),origin);
 }
 assert.equal((await handler(new Request('https://example.com/voice/status',{method:'OPTIONS',headers:{Origin:'https://nucleobit.com'}}),env)).status,403);
 const noAuth=await handler(new Request('https://example.com/voice/status',{method:'POST',headers:{Origin:'https://nucleobit.com.br'}}),env);
 assert.equal(noAuth.status,401);assert.equal(calls(),0);
});


test('customer canary is opt-in, restricted to named PRO user and vetted voice, debits once',async()=>{
 const {docs,handler,calls}=setup({customer:true});
 const envQA={...env,VOICE_CUSTOMER_PILOT_ENABLED:'true',VOICE_CUSTOMER_COMMERCIAL_APPROVED:'true',VOICE_CUSTOMER_UIDS:'customer-test',VOICE_CUSTOMER_VOICE_IDS:voiceId};
 const req=(route,body={})=>request(route,body,'customer');
 const base='users/customer-test',wallet=base+'/aiWallet/main';
 assert.equal((await handler(req('status'),env)).status,403);
 assert.equal((await handler(req('status'),{...envQA,VOICE_CUSTOMER_UIDS:'other'})).status,403);
 assert.equal((await handler(req('status'),{...envQA,VOICE_CUSTOMER_COMMERCIAL_APPROVED:'false'})).status,403);
 const status=await (await handler(req('status'),envQA)).json();
 assert.equal(status.balance,200);assert.equal(status.pilot,false);assert.equal(status.voices.length,1);
 assert.equal((await handler(req('preview',{voiceId}),envQA)).status,403);
 assert.equal((await handler(req('admin/clone/list'),envQA)).status,403);
 assert.equal((await handler(req('quote',{voiceId:'other-voice',text:'Teste',seconds:15}),envQA)).status,423);
 assert.equal(calls(),0);
 const q=await(await handler(req('quote',{voiceId,text:'Aqui, a magia acontece!',seconds:15}),envQA)).json();
 assert.equal(q.credits,1);assert.equal(docs.get(wallet).balance,200);
 const [a,b]=await Promise.all([handler(req('generate',{quoteId:q.quoteId}),envQA),handler(req('generate',{quoteId:q.quoteId}),envQA)]);
 assert.deepEqual([a.status,b.status].sort(),[200,409]);assert.equal(calls(),1);assert.equal(docs.get(wallet).balance,199);assert.equal(docs.get(wp).balance,10);
 const profile=docs.get(base);docs.set(base,{...profile,accessPolicy:{voiceAiEnabled:false}});
 assert.equal((await handler(req('status'),envQA)).status,403);
 docs.set(base,{...profile,license:{...profile.license,expiresAt:'1970-01-01T00:00:01Z'}});
 assert.equal((await handler(req('status'),envQA)).status,403);
 docs.set(base,{...profile,franchise:{status:'active',brandId:'potebatata'}});
 assert.equal((await handler(req('status'),envQA)).status,403);
 assert.equal(calls(),1);
});

test('fresh quota preflight rejects before synthesis and returns reserved coins exactly once',async()=>{
 const {docs,handler,calls}=setup({preflightQuota:true});
 const quote=await handler(request('quote',{voiceId,text:'Teste',seconds:15}),env);assert.equal(quote.status,200);
 const r=await handler(request('generate',{quoteId:id}),env);assert.equal(r.status,423);
 assert.equal(calls(),0);assert.equal(docs.get(wp).balance,10);
 assert.equal(docs.get(root+'/voiceAiOrders/'+id).state,'preflight_rejected');
 assert.equal(docs.get(wp+'/entries/voice-'+id+'-preflight-refund').delta,1);
 assert.equal(docs.get('voicePilotOperations/active').state,'completed');
 assert.equal((await handler(request('generate',{quoteId:id}),env)).status,409);
 assert.equal(calls(),0);assert.equal(docs.get(wp).balance,10);
});
test('status reports reconciliation instead of implying ready',async()=>{
 const {docs,handler,calls}=setup();
 docs.set('voicePilotOperations/active',{state:'reconcile',uid:'other'});
 const r=await handler(request('status'),env);assert.equal(r.status,200);
 const status=await r.json();assert.equal(status.serviceState,'reconcile');assert.equal(status.balance,10);assert.equal(calls(),0);
});

test('hash allowlist accepts only exact Firebase UID, never raw clones',async()=>{
 const {handler,calls}=setup({customer:true});
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('customer-test')))).map(x=>x.toString(16).padStart(2,'0')).join('');
 const envQA={...env,VOICE_CUSTOMER_PILOT_ENABLED:'true',VOICE_CUSTOMER_COMMERCIAL_APPROVED:'true',VOICE_CUSTOMER_UID_HASHES:hash,VOICE_CUSTOMER_VOICE_IDS:voiceId};
 assert.equal((await handler(request('status',{},'customer'),envQA)).status,200);
 assert.equal((await handler(request('status',{},'customer'),{...envQA,VOICE_CUSTOMER_UID_HASHES:'0'.repeat(64)})).status,403);
 assert.equal(calls(),0);
});

test('franchise has explicit enable gate, equal share and atomic wallet/quota reservation',async()=>{
 const {docs,handler,calls}=setup({customer:true});
 const p='users/customer-test',wp=p+'/aiWallet/main',g='voiceAiFranchiseQuota/1800000000',m=g+'/members/customer-test';
 docs.set(p,{email:'other@example.org',franchise:{status:'active',brandId:'potebatata'}});
 docs.set('users/franchise-other',{franchise:{status:'active',brandId:'potebatata'},accessPolicy:{voiceAiEnabled:false}});
 const flags={...env,VOICE_CUSTOMER_PILOT_ENABLED:'true',VOICE_CUSTOMER_COMMERCIAL_APPROVED:'true',VOICE_CUSTOMER_UIDS:'customer-test',VOICE_CUSTOMER_VOICE_IDS:voiceId};
 assert.equal((await handler(request('status',{},'customer'),flags)).status,403);
 flags.VOICE_FRANCHISE_ENABLED='true';
 const st=await handler(request('status',{},'customer'),flags);assert.equal(st.status,200);
 assert.deepEqual((await st.json()).franchiseAllocation,{count:2,share:4000,used:0,remaining:4000});
 const q=await handler(request('quote',{voiceId,text:'Teste',seconds:15},'customer'),flags);assert.equal(q.status,200);
 assert.equal((await handler(request('generate',{quoteId:id},'customer'),flags)).status,200);
 assert.equal(docs.get(wp).balance,199);assert.equal(docs.get(g).used,5);assert.equal(docs.get(m).used,5);
 assert.equal((await handler(request('generate',{quoteId:id},'customer'),flags)).status,409);assert.equal(calls(),1);
});

test('only explicitly authorized Maikon clone is featured; others remain private',async()=>{
 const {handler,docs,calls}=setup({customer:true,sharedClone:true});
 const flags={...env,VOICE_CUSTOMER_PILOT_ENABLED:'true',VOICE_CUSTOMER_COMMERCIAL_APPROVED:'true',VOICE_CUSTOMER_UIDS:'customer-test',VOICE_CUSTOMER_VOICE_IDS:voiceId+',private-clone,fake-maikon',VOICE_MAIKON_ID:'maikon-verified',VOICE_MAIKON_APPROVED:'true'};
 const r=(route,body={})=>request(route,body,'customer');
 const status=await(await handler(r('status'),flags)).json();
 assert.deepEqual(status.voices.map(v=>v.id),['maikon-verified',voiceId]);
 assert.equal(status.voices[0].featured,true);
 assert.equal((await handler(r('quote',{voiceId:'private-clone',text:'Teste',seconds:15}),flags)).status,423);
 assert.equal((await handler(r('quote',{voiceId:'fake-maikon',text:'Teste',seconds:15}),flags)).status,423);
 assert.equal((await handler(r('quote',{voiceId:'maikon-verified',text:'Teste',seconds:15}),flags)).status,200);
 const off=await(await handler(r('status'),{...flags,VOICE_MAIKON_APPROVED:'false'})).json();assert.equal(off.voices.length,1);
 docs.set('voicePilotOperations/cloneRegistry',{voices:{'maikon-verified':{requiresVerification:true}}});
 const pending=await(await handler(r('status'),flags)).json();assert.equal(pending.voices.length,1);
 assert.equal(calls(),0);
});

test('customer cached Portuguese preview reads v1/v2 without synthesis or debit',async()=>{
 const {handler,docs,calls}=setup({customer:true});
 const f={...env,VOICE_CUSTOMER_PILOT_ENABLED:'true',VOICE_CUSTOMER_COMMERCIAL_APPROVED:'true',VOICE_CUSTOMER_UIDS:'customer-test',VOICE_CUSTOMER_VOICE_IDS:voiceId};
 const r=(body)=>request('preview/cached',body,'customer');
 assert.equal((await handler(r({voiceId}),f)).status,404);
 const record={state:'ready',language:'pt',phrase:'Ola, teste',audio:'SUQz'};
 docs.set('voicePortuguesePreviews/pt-v1-'+voiceId,{...record,phrase:undefined,voiceId});
 let a=await handler(r({voiceId}),f);assert.equal(a.status,200);assert.equal(decodeURIComponent(a.headers.get('X-Voice-Preview-Text')),'Amostra em portugues previamente gravada.');
 assert.deepEqual([...new Uint8Array(await a.arrayBuffer())],[73,68,51]);
 docs.set(previewPath(voiceId),{...record,phrase:'Nova previa'});
 a=await handler(r({voiceId}),f);assert.equal(decodeURIComponent(a.headers.get('X-Voice-Preview-Text')),'Nova previa');
 assert.equal((await handler(r({voiceId:'private-clone'}),f)).status,403);
 assert.equal((await handler(r({voiceId,text:'arbitrary'}),f)).status,400);
 assert.equal((await handler(request('preview',{voiceId},'customer'),f)).status,403);
 assert.equal(docs.get('users/customer-test/aiWallet/main').balance,200);assert.equal(calls(),0);
});

test('Eleven v4 is server-restricted to active franchise and ADM, with 30-second franchise cap',async()=>{
 const pro=setup({customer:true}),flags={...env,VOICE_V4_ENABLED:'true',VOICE_CUSTOMER_PILOT_ENABLED:'true',VOICE_CUSTOMER_COMMERCIAL_APPROVED:'true',VOICE_CUSTOMER_UIDS:'customer-test',VOICE_CUSTOMER_VOICE_IDS:voiceId,VOICE_FRANCHISE_ENABLED:'true'};
 const reqPro=(route,body={})=>request(route,body,'customer');
 let st=await(await pro.handler(reqPro('status'),flags)).json();assert.equal(st.modelAccess.elevenV4,false);assert.equal(st.modelAccess.franchise,false);
 const v4={modelId:'eleven_v4',languageCode:'pt',voiceSettings:{stability:.45,similarity_boost:.8}};
 assert.equal((await pro.handler(reqPro('quote',{voiceId,text:'Teste',seconds:15,...v4}),flags)).status,403);
 assert.equal((await pro.handler(reqPro('quote',{voiceId,text:'Teste',seconds:15}),flags)).status,200);
 const {docs,handler,calls,bodies}=setup({customer:true});docs.set('users/customer-test',{email:'other@example.org',franchise:{status:'active',brandId:'potebatata'}});
 const franchiseFlags={...flags,VOICE_CUSTOMER_PILOT_ENABLED:'false',VOICE_CUSTOMER_COMMERCIAL_APPROVED:'false',VOICE_CUSTOMER_UIDS:''};
 const req=(route,body={})=>request(route,body,'customer');
 st=await(await handler(req('status'),franchiseFlags)).json();assert.equal(st.modelAccess.elevenV4,true);assert.equal(st.modelAccess.v4MaxSeconds,30);assert.equal(st.modelAccess.v4MaxChars,300);
 assert.equal((await handler(req('quote',{voiceId,text:'x'.repeat(301),seconds:30,...v4}),franchiseFlags)).status,400);
 assert.equal((await handler(req('quote',{voiceId,text:'x'.repeat(300),seconds:45,...v4}),franchiseFlags)).status,400);
 const qr=await handler(req('quote',{voiceId,text:'x'.repeat(300),seconds:30,...v4}),franchiseFlags),q=await qr.json();assert.equal(qr.status,200);assert.equal(q.credits,2);assert.equal(q.seconds,30);
 const r=await handler(req('generate',{quoteId:q.quoteId}),franchiseFlags);assert.equal(r.status,200);assert.equal(calls(),1);
 assert.equal(bodies[0].model_id,'eleven_v4');assert.deepEqual(Object.keys(bodies[0].voice_settings).sort(),['similarity_boost','stability']);
 assert.equal(docs.get('users/customer-test/aiWallet/main').balance,198);
 assert.equal(docs.get('voiceAiFranchiseQuota/1800000000').used,300);
 assert.equal(calls(),1);
});
test('ADM Eleven v4 has no 30-second ceiling but retains wallet and provider limits',async()=>{
 const {docs,handler,calls,bodies}=setup();
 const flags={...env,VOICE_V4_ENABLED:'true'};
 const st=await(await handler(request('status'),flags)).json();
 assert.equal(st.modelAccess.elevenV4,true);assert.equal(st.modelAccess.adminUnlimited,true);
 const text='x'.repeat(1000),seconds=100,v4={modelId:'eleven_v4',languageCode:'pt',voiceSettings:{stability:.5,similarity_boost:.75}};
 const q=await(await handler(request('quote',{voiceId,text,seconds,...v4}),flags)).json();assert.equal(q.credits,7);assert.equal(q.seconds,100);
 assert.equal((await handler(request('generate',{quoteId:q.quoteId}),flags)).status,200);
 assert.equal(calls(),1);assert.equal(bodies[0].model_id,'eleven_v4');assert.deepEqual(Object.keys(bodies[0].voice_settings).sort(),['similarity_boost','stability']);assert.equal(docs.get(wp).balance,3);
 const tooLong=await handler(request('quote',{voiceId,text:'x'.repeat(100001),seconds:10001,...v4}),flags);assert.equal(tooLong.status,400);
 assert.equal(calls(),1);
});
test('Eleven v4 remains closed when the explicit server flag is off, including ADM',async()=>{
 const {handler,calls}=setup();
 const v4={modelId:'eleven_v4',languageCode:'pt',voiceSettings:{stability:.5,similarity_boost:.75}};
 assert.equal((await handler(request('quote',{voiceId,text:'Teste',seconds:15,...v4}),env)).status,403);
 assert.equal(calls(),0);
});


function cloneFixture(){const bytes=Buffer.alloc(2048);bytes.write('RIFF',0);bytes.write('WAVE',8);return {requestId:id,name:'Locutor oficial',description:'Locucao',consent:true,consentRef:'termo-001',mime:'audio/wav',audio:bytes.toString('base64')};}
test('external BI shared lock blocks PDV clone, preview and synthesis without debit',async()=>{
 const {docs,handler,calls,cloneCalls}=setup();
 await handler(request('quote',{voiceId,text:'Teste',seconds:15}),env);
 docs.set('voicePilotOperations/active',{state:'reserved',product:'brasil-inflaveis',jobId:id});
 for(const [route,body] of [['admin/clone/create',cloneFixture()],['preview',{voiceId}],['generate',{quoteId:id}]]){
  assert.equal((await handler(request(route,body),env)).status,409);
 }
 assert.equal(calls(),0);assert.equal(cloneCalls(),0);assert.equal(docs.get(wp).balance,10);
 assert.equal(docs.get('voicePilotOperations/active').product,'brasil-inflaveis');
});
test('legacy clone pending blocks preview and synthesis without debit',async()=>{
 const {docs,handler,calls}=setup();
 await handler(request('quote',{voiceId,text:'Teste',seconds:15}),env);
 docs.set('voicePilotOperations/cloneLock',{state:'reconcile',requestId:id});
 assert.equal((await handler(request('preview',{voiceId}),env)).status,409);
 assert.equal((await handler(request('generate',{quoteId:id}),env)).status,409);
 assert.equal(calls(),0);assert.equal(docs.get(wp).balance,10);
});
test('completed clone releases both locks; preview can then proceed',async()=>{
 const {docs,handler,calls,cloneCalls}=setup();
 assert.equal((await handler(request('admin/clone/create',cloneFixture()),env)).status,200);
 for(const p of ['voicePilotOperations/active','voicePilotOperations/cloneLock'])assert.equal(docs.get(p).state,'completed');
 assert.equal((await handler(request('preview',{voiceId}),env)).status,200);
 assert.equal(cloneCalls(),1);assert.equal(calls(),1);
});
