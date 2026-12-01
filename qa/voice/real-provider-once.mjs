import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {createVoicePilot} from '../../workers/antifraud/src/voice_pilot.mjs';
import {commercialReady} from '../../voice_backend/policy.mjs';
const key=process.env.ELEVENLABS_API_KEY;
const env={VOICE_PILOT_ENABLED:'true',ENABLE_WRITES:'false',ELEVENLABS_API_KEY:key,FIREBASE_PROJECT_ID:'qa-only',VOICE_CUSTOMER_PILOT_ENABLED:'true',VOICE_CUSTOMER_COMMERCIAL_APPROVED:'true',VOICE_CUSTOMER_UIDS:'qa-real-provider'};
const uid='qa-real-provider',base='users/'+uid,wp=base+'/aiWallet/main';
const docs=new Map([[base,{email:'qa@example.invalid',license:{status:'active',kind:'pro',term:'month1',expiresAt:'2099-01-01T00:00:00Z'}}],[wp,{balance:200}]]);
let calls=0,tail=Promise.resolve();
const repo=()=>({async transaction(){let release;const prev=tail;tail=new Promise(r=>release=r);await prev;let closed=false;const end=()=>{if(!closed){closed=true;release();}};return{async get(path){return docs.has(path)?{data:structuredClone(docs.get(path)),updateTime:'qa'}:null},async commit(writes){for(const w of writes)if(w.precondition.exists===false&&docs.has(w.path))throw Error('duplicate');for(const w of writes)docs.set(w.path,structuredClone(w.data));end()},async rollback(){end()}}}});
const api='https://api.elevenlabs.io';
const get=async(path)=>{const r=await fetch(api+path,{headers:{'xi-api-key':key},signal:AbortSignal.timeout(15000),redirect:'error'});if(!r.ok)throw Error('PROVIDER_GET_FAILED');return r.json()};
try{
 assert.ok(key);
 const s=await get('/v1/user/subscription');
 assert.ok(commercialReady(s,{commercialApproved:true,licensedTiers:['starter']}));
 assert.ok(Number.isSafeInteger(s.character_limit)&&Number.isSafeInteger(s.character_count)&&s.character_limit-s.character_count>=1000);
 const catalog=await get('/v2/voices?page_size=100');
 const voice=catalog.voices?.find(v=>v.category==='premade'&&typeof v.voice_id==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v.voice_id));
 assert.ok(voice,'No premade voice; stop without synthesis');
 env.VOICE_CUSTOMER_VOICE_IDS=voice.voice_id;
 const handler=createVoicePilot({verify:async token=>{assert.equal(token,'isolated-fixture');return{uid,email:'qa@example.invalid',isAdmin:false}},repo,uuid:randomUUID,providerFetch:async(url,opts)=>{
   assert.ok(url.startsWith(api+'/'));
   if(opts.method==='POST'){assert.ok(url.includes('/v1/text-to-speech/'+encodeURIComponent(voice.voice_id)+'?'));assert.equal(++calls,1);const b=JSON.parse(opts.body);assert.equal(b.text,'Aqui, a magia acontece!');assert.equal(b.model_id,'eleven_flash_v2_5');}
   return fetch(url,opts);
 }});
 const request=(r,b={})=>new Request('https://qa.invalid/voice/'+r,{method:'POST',headers:{Authorization:'Bearer isolated-fixture',Origin:'https://nucleobit.com.br'},body:JSON.stringify(b)});
 const status=await handler(request('status'),env);assert.equal(status.status,200);const st=await status.json();assert.equal(st.balance,200);assert.equal(st.voices.length,1);assert.equal(st.serviceState,'ready');
 const quote=await handler(request('quote',{text:'Aqui, a magia acontece!',voiceId:voice.voice_id,seconds:15,languageCode:'pt'}),env);assert.equal(quote.status,200);const q=await quote.json();assert.equal(q.credits,1);
 const result=await handler(request('generate',{quoteId:q.quoteId}),env);
 assert.equal(result.status,200);const bytes=Buffer.from(await result.arrayBuffer());assert.ok(bytes.length>1000);
 assert.equal(docs.get(wp).balance,199);assert.equal(docs.get(base+'/voiceAiOrders/'+q.quoteId).state,'completed');
 const again=await handler(request('generate',{quoteId:q.quoteId}),env);assert.equal(again.status,409);assert.equal(calls,1);assert.equal(docs.get(wp).balance,199);
 await writeFile(join(process.env.RUNNER_TEMP,'nucleobit-voice-qa.mp3'),bytes,{flag:'wx'});
 console.log(JSON.stringify({providerReal:true,identityAndWallet:'isolated fixture',synthesisCalls:calls,coinsBefore:200,coinsAfter:199,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}));
}catch(e){console.error('REAL_QA_STOPPED; do not rerun automatically; provider attempts='+calls);process.exitCode=1;}
