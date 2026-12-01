'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {initializeEmulator,sdk}=require('./qa/firestore/environment.cjs');
test('Voice franchise REST: active franchise query, quota and atomic wallet in emulator',{timeout:60000},async()=>{
 if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Only emulator');
 const env=await initializeEmulator();
 const uid='qa-franchise-voice',root='users/'+uid,wp=root+'/aiWallet/main',cycle='1800000000',g='voiceAiFranchiseQuota/'+cycle;
 const cfg={FIREBASE_PROJECT_ID:'demo-pote-hardening',VOICE_PILOT_ENABLED:'true',ENABLE_WRITES:'false',ELEVENLABS_API_KEY:'fixture',VOICE_CUSTOMER_PILOT_ENABLED:'true',VOICE_CUSTOMER_COMMERCIAL_APPROVED:'true',VOICE_CUSTOMER_UIDS:uid,VOICE_CUSTOMER_VOICE_IDS:'qa-premade',VOICE_FRANCHISE_ENABLED:'true'};
 let tts=0;
 try{
 const {createVoicePilot}=await import('./workers/antifraud/src/voice_pilot.mjs');
 const {createFirestoreRepository}=await import('./workers/antifraud/src/firestore.mjs');
 const repo=()=>createFirestoreRepository(cfg,{accessToken:async()=> 'owner',apiBaseUrl:'http://'+process.env.FIRESTORE_EMULATOR_HOST+'/v1/projects/demo-pote-hardening/databases/(default)'});
 await env.withSecurityRulesDisabled(async ctx=>{
 const db=ctx.firestore(),put=(p,v)=>sdk.setDoc(sdk.doc(db,p),v);
 await put(root,{email:'qa@example.invalid',franchise:{status:'active',brandId:'potebatata'}});
 await put(wp,{balance:100});
 await put('users/qa-franchise-two',{franchise:{status:'active',brandId:'potebatata'}});
 await put('users/qa-revoked',{franchise:{status:'revoked',brandId:'potebatata'}});
 await put('users/qa-otherbrand',{franchise:{status:'active',brandId:'other'}});
 });
 const handler=createVoicePilot({repo,verify:async()=>({uid,email:'qa@example.invalid',isAdmin:false}),providerFetch:async(url,opts)=>{
 if(url.includes('/subscription'))return Response.json({tier:'starter',character_limit:40000,character_count:0,next_character_count_reset_unix:Number(cycle),max_credit_limit_extension:0});
 if(url.includes('/voices?'))return Response.json({voices:[{voice_id:'qa-premade',name:'QA',category:'premade'},{voice_id:'qa-clone',name:'Private',category:'cloned'}]});
 if(url.includes('/text-to-speech/')){assert.equal(++tts,1);return new Response(new Uint8Array([73,68,51]),{headers:{'Content-Type':'audio/mpeg'}})}
 throw Error('Unexpected provider operation');
 }});
 const call=(route,b={})=>handler(new Request('https://qa.invalid/voice/'+route,{method:'POST',headers:{Origin:'https://nucleobit.com.br',Authorization:'Bearer fixture-only'},body:JSON.stringify(b)}),cfg);
 const st=await call('status');assert.equal(st.status,200,await st.clone().text());const status=await st.json();assert.deepEqual(status.franchiseAllocation,{count:2,share:4000,used:0,remaining:4000});assert.equal(status.voices.length,1);
 const qr=await call('quote',{voiceId:'qa-premade',text:'Teste',seconds:15});assert.equal(qr.status,200,await qr.clone().text());const q=await qr.json();
 const gen=await call('generate',{quoteId:q.quoteId});assert.equal(gen.status,200,await gen.clone().text());assert.equal(tts,1);
 assert.equal((await call('generate',{quoteId:q.quoteId})).status,409);
 await env.withSecurityRulesDisabled(async ctx=>{
 const db=ctx.firestore(),get=async p=>(await sdk.getDoc(sdk.doc(db,p))).data();
 assert.equal((await get(wp)).balance,99);assert.equal((await get(g)).used,5);assert.equal((await get(g+'/members/'+uid)).used,5);assert.equal((await get(wp+'/entries/voice-'+q.quoteId+'-debit')).delta,-1);
 });
 console.log('PASS real REST emulator query, 2 active, 4000 each, wallet 100->99, quota +5, replay blocked, zero real provider charges');
 }finally{await env.cleanup()}
});
