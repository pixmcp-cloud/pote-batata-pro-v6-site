// ADM-only canary. Separate routes from stock; no public audio operations.
import {verifyFirebaseToken,serviceAccessToken} from './auth.mjs';
import {createFirestoreRepository} from './firestore.mjs';
import {durationQuote,validateText,validateVoiceOptions,commercialReady,canReserve,authorized,isFranchise,franchiseQuota,individualFranchiseQuota} from '../../../voice_backend/policy.mjs';
import {PREVIEW_MAX_CHARS,choosePreviewPhrase,PREVIEW_MAX,previewPath,encodePreview,decodePreview} from './voice_preview.mjs';
import {validateClone} from '../../../voice_backend/clone_policy.mjs';
const origins=new Set(['https://pdv.livresom.com','https://potobatata-b71f3.web.app','https://pixmcp-cloud.github.io','https://nucleobit.com.br']);
// During ADM-only homologation, use actual account voices. No publication to customers.
const validVoiceId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(id);
const cfg={commercialApproved:true,licensedTiers:['starter'],providerMicroBrlPer1000:1500000,creditMicroBrl:1100000};
const fail=(message,status=400)=>{throw Object.assign(Error(message),{publicStatus:status});};
 function quoteRules(modelId,actor,franchise,env){
  const v4=modelId==='eleven_v4',enabled=env.VOICE_V4_ENABLED==='true';
  if(v4&&(!enabled||(!actor.admin&&!franchise)))fail('Eleven v4 exclusivo para Franquia ativa e ADM.',403);
  return {allowV4:v4&&enabled&&(actor.admin||franchise),quote:{adminUnlimited:v4&&actor.admin,maxSeconds:v4&&franchise&&!actor.admin?30:75,maxChars:v4?(actor.admin?100000:300):777,costMultiplier:v4?2:1}};
 }
const put=(path,data,previous,serverTimestamps=[])=>({path,data,precondition:previous?{updateTime:previous.updateTime}:{exists:false},serverTimestamps});
export function createVoicePilot({verify=verifyFirebaseToken,repo=env=>createFirestoreRepository(env,{requestFetch:(...args)=>globalThis.fetch(...args)}),serviceToken=serviceAccessToken,providerFetch=(...args)=>globalThis.fetch(...args),clock=()=>Date.now(),uuid=()=>crypto.randomUUID()}={}){
 async function provider(env,path,body){
  if(!env.ELEVENLABS_API_KEY||env.VOICE_PILOT_ENABLED!=='true')fail('Serviço de voz não ativado.',423);
  let r;try{r=await providerFetch('https://api.elevenlabs.io'+path,{method:body?'POST':'GET',headers:{'xi-api-key':env.ELEVENLABS_API_KEY,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(25000),redirect:'manual'});}catch(e){fail('ELEVENLABS_TRANSPORT_'+(e instanceof TypeError?'TYPE_ERROR':e?.name==='TimeoutError'?'TIMEOUT':'FAILED'),502);}
  if(!r.ok)fail('ElevenLabs indisponível; operação não será repetida automaticamente.',502);
  return r;
 }
 async function subscription(env){
  let s;try{s=await(await provider(env,'/v1/user/subscription')).json();}catch(e){if(e.publicStatus)throw e;fail('ELEVENLABS_SUBSCRIPTION_INVALID_RESPONSE',502);}
  if(!commercialReady(s,cfg)||!Number.isSafeInteger(s.character_limit)||!Number.isSafeInteger(s.character_count)||s.character_count<0||s.character_count>s.character_limit)fail('Plano ou cota comercial não validada.',423);
  return s;
 }
 async function voices(env){
  let v;try{v=await(await provider(env,'/v2/voices?page_size=100')).json();}catch(e){if(e.publicStatus)throw e;fail('ELEVENLABS_CATALOG_INVALID_RESPONSE',502);}
  return (Array.isArray(v.voices)?v.voices:[]).filter(x=>validVoiceId(x.voice_id)).map(x=>({id:x.voice_id,category:String(x.category||''),name:String(x.name||'Voz').slice(0,120),description:String(x.description||'').slice(0,250),labels:Object.fromEntries(['gender','age','accent','language'].filter(k=>typeof x.labels?.[k]==='string').map(k=>[k,x.labels[k].slice(0,80)])),previewUrl:typeof x.preview_url==='string'?x.preview_url:null}));
 }
 async function transaction(env,fn){const t=await repo(env).transaction();try{return await fn(t)}finally{await t.rollback();}}
 function profileForPolicy(data){
  const l=data?.license,expires=l?.expiresAt;
  if(typeof expires!=='string')return data;
  const at=Date.parse(expires);
  return {...data,license:{...l,expiresAt:{toMillis:()=>at}}};
 }
 async function profile(t,uid,actor=null){
  const p=await t.get('users/'+uid);
  if(!p||p.data?.accessPolicy?.voiceAiEnabled===false)fail('Conta nao autorizada.',403);
  if(!actor||actor.admin){if(p.data?.email!=='pixmcp@gmail.com')fail('Conta ADM nao autorizada.',403);return p;}
  const data=profileForPolicy(p.data);
  if((isFranchise(data)&&actor.franchiseEnabled!==true)||!authorized(data,clock(),false))fail('Licenca PRO/Vitalicio nao autorizada.',403);
  return {...p,data};
 }
 async function customerScope(env,user){
  if(env.VOICE_CUSTOMER_PILOT_ENABLED!=='true'||env.VOICE_CUSTOMER_COMMERCIAL_APPROVED!=='true')return false;
  const ids=String(env.VOICE_CUSTOMER_UIDS||'').split(',').filter(x=>/^[A-Za-z0-9:_-]{1,128}$/.test(x));
  const hashes=String(env.VOICE_CUSTOMER_UID_HASHES||'').split(',').filter(x=>/^[a-f0-9]{64}$/.test(x));
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(user.uid)))).map(x=>x.toString(16).padStart(2,'0')).join('');
  return (ids.includes(user.uid)||hashes.includes(hash))&&Boolean(String(env.VOICE_CUSTOMER_VOICE_IDS||'').trim());
 }
 async function actorVoices(env,actor){
  const catalog=await usableVoices(env);
  const allowed=new Set(String(env.VOICE_CUSTOMER_VOICE_IDS||'').split(',').filter(validVoiceId));
  const shared=env.VOICE_MAIKON_APPROVED==='true'&&validVoiceId(env.VOICE_MAIKON_ID)?env.VOICE_MAIKON_ID:null;
  const isMaikon=v=>v.id===shared&&v.category==='cloned'&&v.name.trim().toLowerCase()==='maikon';
  return catalog.filter(v=>actor.admin||isMaikon(v)||(allowed.has(v.id)&&v.category==='premade'&&v.officialClone!==true))
    .map(v=>isMaikon(v)?{...v,name:'Maikon',featured:true,officialClone:true}:v)
    .sort((a,b)=>Number(b.featured===true)-Number(a.featured===true));
 }

 async function franchiseAllocation(t,s,uid){
  const quota=franchiseQuota(s),path='voiceAiFranchiseQuota/'+quota.cycle,memberPath=path+'/members/'+uid;
  const ids=await t.activeFranchiseIds();
  if(!ids.includes(uid))fail('Franquia ativa nao encontrada.',403);
  const global=await t.get(path),member=await t.get(memberPath);
  const used=global?.data?.used??0,individualUsed=member?.data?.used??0;
  if(global&&used>0&&global.data.allocationVersion!==2)fail('Cota anterior requer conciliacao.',423);
  const allocation=individualFranchiseQuota({limit:quota.limit,count:ids.length,used,individualUsed});
  return {quota,path,memberPath,global,member,used,allocation};
 }
 async function wallet(t,uid){const w=await t.get('users/'+uid+'/aiWallet/main');if(!w||!Number.isSafeInteger(w.data?.balance)||w.data.balance<0||w.data.balance>100000000)fail('Carteira IA inválida.',423);return w;}
 const cloneRegistryPath='voicePilotOperations/cloneRegistry';
 const cloneLockPath='voicePilotOperations/cloneLock';
 const sharedLockPath='voicePilotOperations/active';
 const busyVoiceLock=lock=>['reserved','reconcile'].includes(lock?.data?.state);
 async function cloneRecords(env){return transaction(env,async t=>(await t.get(cloneRegistryPath))?.data?.voices||{});}
 async function usableVoices(env){const [catalog,records]=await Promise.all([voices(env),cloneRecords(env)]);return catalog.filter(v=>records[v.id]?.requiresVerification!==true).map(v=>records[v.id]?{...v,description:records[v.id].description,officialClone:true}:v);}
 async function cloneCreate(env,uid,body){
  let x;try{x=validateClone(body)}catch(e){fail(e.message,400);}
  const s=await subscription(env);
  if(s.can_use_instant_voice_cloning!==true)fail('Clonagem não disponível no plano.',423);
  const jobPath='voiceCloneJobs/'+x.requestId;
  const existing=await transaction(env,async t=>{
   await profile(t,uid);const job=await t.get(jobPath),lock=await t.get(cloneLockPath),registry=await t.get(cloneRegistryPath),shared=await t.get(sharedLockPath);
   if(job){if(job.data.uid!==uid)fail('Solicitação inválida.',403);if(job.data.state==='completed')return {voiceId:job.data.voiceId,state:job.data.voiceState};fail('Clonagem já solicitada; conciliação obrigatória.',409);}
   if(busyVoiceLock(lock)||busyVoiceLock(shared))fail('Existe operacao de voz pendente de conciliacao.',409);
   if(Object.keys(registry?.data?.voices||{}).length>=100)fail('Limite de vozes oficiais atingido.',423);
   await t.commit([put(jobPath,{uid,name:x.name,description:x.description,consentRef:x.consentRef,consentConfirmed:true,state:'reserved'},null,['createdAt']),put(cloneLockPath,{uid,requestId:x.requestId,state:'reserved'},lock),put(sharedLockPath,{uid,requestId:x.requestId,operation:'clone',state:'reserved'},shared)]);return null;
  });
  if(existing)return existing;
  try{
   const form=new FormData();form.set('name',x.name);form.set('description',x.description);
   form.append('files',new Blob([x.bytes],{type:x.mime}),x.filename);
   const response=await providerFetch('https://api.elevenlabs.io/v1/voices/add',{method:'POST',headers:{'xi-api-key':env.ELEVENLABS_API_KEY},body:form,signal:AbortSignal.timeout(60000),redirect:'manual'});
   if(!response.ok)fail('Clonagem recusada pelo provedor (HTTP '+response.status+'). Concilie antes de repetir.',502);
   const v=await response.json();if(!validVoiceId(v.voice_id))fail('Resposta inválida da clonagem.',502);
   const requiresVerification=v.requires_verification!==false||Boolean(v.library_voice_match);
   const state=requiresVerification?'verification_required':'draft';
   await transaction(env,async t=>{
    const registry=await t.get(cloneRegistryPath),job=await t.get(jobPath),lock=await t.get(cloneLockPath),shared=await t.get(sharedLockPath);
    if(job?.data?.state!=='reserved'||lock?.data?.requestId!==x.requestId||shared?.data?.requestId!==x.requestId||shared.data.operation!=='clone'||shared.data.state!=='reserved'||shared.data.uid!==uid)fail('Conciliação necessária.',409);
    const entries=registry?.data?.voices||{};if(Object.hasOwn(entries,v.voice_id))fail('Voz já cadastrada.',409);
    const record={name:x.name,description:x.description,consentRef:x.consentRef,consentConfirmed:true,requiresVerification,state,createdBy:uid,createdAt:clock()};
    await t.commit([put(cloneRegistryPath,{voices:{...entries,[v.voice_id]:record}},registry),put(jobPath,{...job.data,state:'completed',voiceId:v.voice_id,voiceState:state},job),put(cloneLockPath,{uid,requestId:x.requestId,state:'completed'},lock),put(sharedLockPath,{...shared.data,state:'completed'},shared)]);
   });
   return {voiceId:v.voice_id,state};
  }catch(e){
   try{await transaction(env,async t=>{const job=await t.get(jobPath),lock=await t.get(cloneLockPath),shared=await t.get(sharedLockPath);if(job?.data?.state==='reserved'&&lock?.data?.requestId===x.requestId&&shared?.data?.requestId===x.requestId&&shared.data.operation==='clone'&&shared.data.state==='reserved'&&shared.data.uid===uid)await t.commit([put(jobPath,{...job.data,state:'reconcile'},job),put(cloneLockPath,{...lock.data,state:'reconcile'},lock),put(sharedLockPath,{...shared.data,state:'reconcile'},shared)]);});}catch{}
   fail(e.publicStatus?e.message:'Clonagem não confirmada. Não repita antes da conciliação.',502);
  }
 }
 async function cachedPortuguesePreview(env,uid,body,actor){
  const id=body.voiceId;if(!validVoiceId(id)||Object.keys(body).some(k=>k!=='voiceId'))fail('Voz invalida.',400);
  if(!(await actorVoices(env,actor)).some(v=>v.id===id))fail('Voz nao autorizada.',403);
  return transaction(env,async t=>{
   await profile(t,uid,actor);
   for(const path of [previewPath(id),'voicePortuguesePreviews/pt-v1-'+id]){
    const d=(await t.get(path))?.data;
    if(d?.state==='ready'&&d.language==='pt'&&(d.voiceId===undefined||d.voiceId===id)){
     const legacy=path==='voicePortuguesePreviews/pt-v1-'+id;
     const phrase=typeof d.phrase==='string'&&d.phrase.length<=250?d.phrase:legacy?'Amostra em portugues previamente gravada.':null;
     if(phrase===null)continue;
     const bytes=decodePreview(d.audio);encodePreview(bytes);return {bytes,phrase};
    }
   }
   fail('Amostra em portugues ainda nao disponivel. Nenhum credito consumido.',404);
  });
 }
 async function portuguesePreview(env,uid,body){
  const id=body.voiceId;if(!validVoiceId(id)||Object.keys(body).some(k=>k!=='voiceId'))fail('Voz inválida.',400);
  const path=previewPath(id),budgetPath='voicePilotOperations/previewBudgetPtV2',lockPath='voicePilotOperations/active';
  const catalog=await usableVoices(env);if(!catalog.some(v=>v.id===id))fail('Voz não autorizada.',403);
  const cached=await transaction(env,async t=>{await profile(t,uid);return (await t.get(path))?.data;});
  if(cached?.state==='ready')return {bytes:decodePreview(cached.audio),phrase:cached.phrase};
  if(cached)fail('Amostra pendente de conciliação. Não será gerada novamente.',409);
  const s=await subscription(env);
  if(s.character_limit-s.character_count<PREVIEW_MAX_CHARS)fail('Cota insuficiente para preparar a amostra.',423);
  const reservation=await transaction(env,async t=>{
   await profile(t,uid);const prior=await t.get(path),budget=await t.get(budgetPath),lock=await t.get(lockPath),legacyClone=await t.get(cloneLockPath);
   if(prior?.data?.state==='ready')return {audio:prior.data.audio,phrase:prior.data.phrase};
   if(prior)fail('Amostra já solicitada.',409);
   if(busyVoiceLock(lock)||busyVoiceLock(legacyClone))fail('Existe locução em andamento ou pendente de conciliação.',409);
   const count=budget?.data?.count??0;
   const ids=budget?.data?.voiceIds??catalog.slice(0,PREVIEW_MAX).map(v=>v.id);
   if(!Array.isArray(ids)||!ids.includes(id)||!Number.isSafeInteger(count)||count<0||count>=PREVIEW_MAX)fail('Limite de amostras iniciais atingido.',423);
   const phrase=choosePreviewPhrase();
   await t.commit([put(path,{state:'reserved',voiceId:id,uid,phrase},null,['createdAt']),put(budgetPath,{count:count+1,voiceIds:ids,reservedCharacters:(budget?.data?.reservedCharacters??0)+phrase.length},budget),put(lockPath,{state:'reserved',uid,previewId:id},lock)]);return {phrase};
  });
  if(reservation?.audio)return {bytes:decodePreview(reservation.audio),phrase:reservation.phrase};
  const phrase=reservation.phrase;
  try{
   const audio=await provider(env,'/v1/text-to-speech/'+encodeURIComponent(id)+'?output_format=mp3_44100_64',{text:phrase,model_id:'eleven_flash_v2_5',language_code:'pt',voice_settings:{stability:.5,similarity_boost:.75,style:0,speed:1,use_speaker_boost:true}});
   if(!audio.headers.get('Content-Type')?.startsWith('audio/'))fail('Amostra inválida.',502);
   const bytes=new Uint8Array(await audio.arrayBuffer()),encoded=encodePreview(bytes);
   await transaction(env,async t=>{const p=await t.get(path),l=await t.get(lockPath);if(p?.data?.state!=='reserved'||l?.data?.previewId!==id)fail('Conciliação necessária.',409);await t.commit([put(path,{...p.data,state:'ready',audio:encoded,language:'pt',characters:phrase.length},p,['completedAt']),put(lockPath,{state:'completed',uid,previewId:id},l)]);});
   return {bytes,phrase};
  }catch(e){
   try{await transaction(env,async t=>{const p=await t.get(path),l=await t.get(lockPath);if(p?.data?.state==='reserved'&&l?.data?.previewId===id)await t.commit([put(path,{...p.data,state:'reconcile'},p),put(lockPath,{state:'reconcile',uid,previewId:id},l)]);});}catch{}
   fail('Não foi possível confirmar a amostra. Nenhum IA COIN debitado; conciliação necessária.',502);
  }
 }
 async function finish(env,path,state){await transaction(env,async t=>{const q=await t.get(path);if(q?.data?.state==='reserved')await t.commit([put(path,{...q.data,state,completedAt:clock()},q)]);});}
 return async function voice(req,env){
  const origin=req.headers.get('Origin'),headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'};
  if(origin&&!origins.has(origin))return new Response(null,{status:403,headers});
  if(origin)Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Expose-Headers':'X-Voice-Preview-Text'});
  const json=(d,status=200)=>new Response(JSON.stringify(d),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
  const route=new URL(req.url).pathname;
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(route==='/voice/health'&&req.method==='GET')return json({status:'ok',voicePilot:env.VOICE_PILOT_ENABLED==='true',scope:env.VOICE_CUSTOMER_PILOT_ENABLED==='true'&&env.VOICE_CUSTOMER_COMMERCIAL_APPROVED==='true'?'customer-canary':'adm-only',stockWrites:env.ENABLE_WRITES==='true'});
  try{
   if(env.VOICE_PILOT_ENABLED!=='true'||env.ENABLE_WRITES!=='false')fail('Piloto não ativado.',423);
   if(route==='/voice/ready'&&req.method==='GET'){
    const expected=env.VOICE_PROBE_TOKEN,provided=req.headers.get('X-Voice-Probe')||'';
    if(typeof expected!=='string'||expected.length<43||provided!==expected)fail('Não autorizado.',403);
    const s=await subscription(env),catalog=await voices(env);
    if(!catalog.length)fail('VOICE_CATALOG_EMPTY',503);
    let bearer;try{bearer=await serviceToken(env,providerFetch)}catch{fail('FIREBASE_SERVICE_AUTH_FAILED',503);}
    let g;try{g=await providerFetch('https://firestore.googleapis.com/v1/projects/'+env.FIREBASE_PROJECT_ID+'/databases/(default)',{headers:{Authorization:'Bearer '+bearer},signal:AbortSignal.timeout(15000)});}catch{fail('FIREBASE_METADATA_TRANSPORT_FAILED',503);}
    if(!g.ok)fail('FIREBASE_METADATA_HTTP_'+g.status,503);
    return json({ready:true,tier:s.tier,providerRemaining:s.character_limit-s.character_count,allowedVoices:catalog.length,overageOff:true,firestoreMetadata:true,scope:'adm-only'});
   }
   if(req.method!=='POST')fail('Método não permitido.',405);
   const token=req.headers.get('Authorization')||'';
   if(!/^Bearer [^\s]+$/.test(token))fail('Autenticação obrigatória.',401);
   let user;try{user=await verify(token.slice(7),env.FIREBASE_PROJECT_ID)}catch{fail('Sessão inválida.',401)}
   if(!user||!/^[A-Za-z0-9:_-]{1,128}$/.test(user.uid))fail('Sessao invalida.',401);
   const actor={admin:user.isAdmin===true&&user.email==='pixmcp@gmail.com',franchiseEnabled:env.VOICE_FRANCHISE_ENABLED==='true'};
   if(!actor.admin){
    const scopedProfile=await transaction(env,t=>profile(t,user.uid,actor)),franchise=isFranchise(scopedProfile.data);
    if((!franchise&&!await customerScope(env,user))||!['/voice/status','/voice/quote','/voice/generate','/voice/preview/cached'].includes(route))fail('Acesso comercial nao liberado para esta conta.',403);
   }
   const cloneUpload=route==='/voice/admin/clone/create';
   const maxBytes=cloneUpload?12*1024*1024:route==='/voice/quote'&&actor.admin?420000:16000;
   if(Number(req.headers.get('Content-Length')||0)>maxBytes)fail('Pedido muito grande.',413);
   const bodyText=await req.text();if(bodyText.length>maxBytes)fail('Pedido muito grande.',413);
   let body;try{body=JSON.parse(bodyText||'{}')}catch{fail('JSON inválido.')}
   const uid=user.uid,base='users/'+uid,wp=base+'/aiWallet/main';
   if(route==='/voice/admin/clone/list'){
    await transaction(env,t=>profile(t,uid));
    const s=await subscription(env),records=await cloneRecords(env);
    return json({cloneApproved:s.can_use_instant_voice_cloning===true,sharedCloneApproved:false,voices:Object.entries(records).map(([id,d])=>({id,name:d.name,description:d.description,state:d.state}))});
   }
   if(route==='/voice/admin/clone/create')return json(await cloneCreate(env,uid,body));
   if(route==='/voice/admin/clone/publish')fail('Distribuição para lojistas ainda em homologação; clones verificados já podem ser usados pelo ADM.',423);
   if(route==='/voice/preview/cached'){
    const {bytes,phrase}=await cachedPortuguesePreview(env,uid,body,actor);
    return new Response(bytes,{status:200,headers:{...headers,'Content-Type':'audio/mpeg','X-Voice-Preview-Text':encodeURIComponent(phrase)}});
   }
   if(route==='/voice/preview'){
    const {bytes,phrase}=await portuguesePreview(env,uid,body);
    return new Response(bytes,{status:200,headers:{...headers,'Content-Type':'audio/mpeg','X-Voice-Preview-Text':encodeURIComponent(phrase)}});
   }
   if(route==='/voice/status'){
    const s=await subscription(env),catalog=await actorVoices(env,actor);
    const availability=await transaction(env,async t=>{const p=await profile(t,uid,actor);const w=await wallet(t,uid),lock=await t.get('voicePilotOperations/active');const q=isFranchise(p.data)?(await franchiseAllocation(t,s,uid)).allocation:null;return {balance:w.data.balance,franchiseAllocation:q,franchise:isFranchise(p.data),serviceState:lock?.data?.state==='reconcile'?'reconcile':lock?.data?.state==='reserved'?'busy':'ready'};});
    return json({authorized:true,commercialReady:true,pilot:actor.admin,...availability,modelAccess:{elevenV4:env.VOICE_V4_ENABLED==='true'&&(actor.admin||availability.franchise),adminUnlimited:actor.admin,franchise:availability.franchise,v4MaxSeconds:actor.admin?null:30,v4MaxChars:actor.admin?100000:300},voices:catalog,providerRemaining:s.character_limit-s.character_count});
   }
   if(route==='/voice/quote'){
    let text,options,tariff;const voiceId=body.voiceId,seconds=body.seconds,modelId=body.modelId??'eleven_flash_v2_5';
    const currentProfile=await transaction(env,t=>profile(t,uid,actor)),franchise=isFranchise(currentProfile.data),rules=quoteRules(modelId,actor,franchise,env);
    try{text=validateText(body.text,{maxChars:rules.quote.maxChars});options=validateVoiceOptions(body,{allowV4:rules.allowV4});tariff=durationQuote(text,seconds,cfg,rules.quote);}catch(e){fail(e.message,400);}
    if(!validVoiceId(voiceId))fail('Voz não autorizada.',403);
    const s=await subscription(env);
    if(s.character_limit-s.character_count<text.length)fail('Cota insuficiente.',423);
    if(!(await actorVoices(env,actor)).some(v=>v.id===voiceId))fail('Voz não disponível.',423);
    const id=uuid(),expiresAt=clock()+300000,path=base+'/voiceAiOrders/'+id;
    const view=await transaction(env,async t=>{const p=await profile(t,uid,actor);const w=await wallet(t,uid);if(w.data.balance<tariff.credits)fail('Saldo insuficiente.',409);const f=isFranchise(p.data)?await franchiseAllocation(t,s,uid):null;if(f&&text.length>f.allocation.remaining)fail('Cota individual ou coletiva insuficiente.',409);await t.commit([put(path,{uid,text,voiceId,seconds,options,credits:tariff.credits,state:'quoted',expiresAt},null,['createdAt'])]);return {balance:w.data.balance,franchiseAllocation:f?.allocation||null};});
    return json({quoteId:id,credits:tariff.credits,seconds,maxChars:tariff.maxChars,modelId,...view});
   }
   if(route==='/voice/generate'){
    const id=body.quoteId;if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))fail('Cotação inválida.');
    const path=base+'/voiceAiOrders/'+id,lockPath='voicePilotOperations/active';
    const s=await subscription(env),catalog=await actorVoices(env,actor);
    const q=await transaction(env,async t=>{
     const p=await profile(t,uid,actor),w=await wallet(t,uid),order=await t.get(path),lock=await t.get(lockPath),legacyClone=await t.get(cloneLockPath);
     const data=order?.data;
     if(!canReserve({profile:p.data,commercial:true,quote:data,balance:w.data.balance,uid,now:clock(),admin:actor.admin}))fail('Cota expirou, foi usada ou saldo insuficiente.',409);
     const franchiseUser=isFranchise(p.data),rules=quoteRules(data.options?.modelId??'eleven_flash_v2_5',actor,franchiseUser,env);
     if(busyVoiceLock(lock)||busyVoiceLock(legacyClone))fail('Ha geracao em andamento ou pendente de conciliacao.',409);
     if(durationQuote(data.text,data.seconds,cfg,rules.quote).credits!==data.credits||!catalog.some(v=>v.id===data.voiceId)||s.character_limit-s.character_count<data.text.length)fail('Cotacao ou cota alterada.',409);
     validateVoiceOptions(data.options,{allowV4:rules.allowV4});
     const f=isFranchise(p.data)?await franchiseAllocation(t,s,uid):null;
     if(f&&data.text.length>f.allocation.remaining)fail('Cota individual ou coletiva insuficiente.',409);
     const franchiseReservation=f?{cycle:f.quota.cycle,requested:data.text.length}:null;
     const quotaWrites=f?[put(f.path,{used:f.used+data.text.length,limit:f.quota.limit,allocationVersion:2},f.global),put(f.memberPath,{used:f.allocation.used+data.text.length},f.member)]:[];

     const debitId='voice-'+id+'-debit',before=w.data.balance,after=before-data.credits;
     await t.commit([put(wp,{balance:after,lastEventId:debitId},w),put(wp+'/entries/'+debitId,{kind:'voice_debit',before,after,delta:-data.credits,reason:actor.admin?'Reserva de locução ADM':'Reserva de locução QA',actorUid:uid},null,['at']),put(path,{...data,state:'reserved',reservedAt:clock(),franchiseReservation},order),put(lockPath,{state:'reserved',quoteId:id,uid},lock),...quotaWrites]);
     return {...data,franchiseReservation,v4Allowed:actor.admin||franchiseUser};
    });
    let synthesisStarted=false;
    try{
     const opts=validateVoiceOptions(q.options,{allowV4:q.v4Allowed&&env.VOICE_V4_ENABLED==='true'});
     // Fresh quota under reservation lock; no synthesis before this check.
     const fresh=await subscription(env);
     if((q.franchiseReservation&&franchiseQuota(fresh).cycle!==q.franchiseReservation.cycle)||fresh.character_limit-fresh.character_count<q.text.length)fail('Cota insuficiente.',423);
     const currentProfile=await transaction(env,t=>profile(t,uid,actor)),currentRules=quoteRules(opts.modelId,actor,isFranchise(currentProfile.data),env);
     if(opts.modelId==='eleven_v4'&&!currentRules.allowV4)fail('Acesso Eleven v4 foi revogado antes da sintese.',403);
     synthesisStarted=true;
     const audio=await provider(env,'/v1/text-to-speech/'+encodeURIComponent(q.voiceId)+'?output_format=mp3_44100_128',{text:q.text,model_id:opts.modelId,voice_settings:opts.voiceSettings,...(opts.languageCode?{language_code:opts.languageCode}:{})});
     if(!audio.headers.get('Content-Type')?.startsWith('audio/'))fail('Formato inesperado.',502);
     const bytes=await audio.arrayBuffer();if(!bytes.byteLength||bytes.byteLength>15*1024*1024)fail('Áudio inválido.',502);
     await transaction(env,async t=>{const order=await t.get(path),lock=await t.get(lockPath);if(order?.data?.state!=='reserved'||lock?.data?.quoteId!==id)fail('Conciliação necessária.',409);await t.commit([put(path,{...order.data,state:'completed',completedAt:clock(),providerRequestId:audio.headers.get('request-id')||null},order),put(lockPath,{state:'completed',quoteId:id,uid},lock)]);});
     return new Response(bytes,{status:200,headers:{...headers,'Content-Type':'audio/mpeg'}});
    }catch(e){
      if(!synthesisStarted){
       let returned=false;
       try{await transaction(env,async t=>{
        const order=await t.get(path),lock=await t.get(lockPath),w=await wallet(t,uid),refundId='voice-'+id+'-preflight-refund',refund=await t.get(wp+'/entries/'+refundId);
        if(order?.data?.state!=='reserved'||lock?.data?.quoteId!==id||lock?.data?.uid!==uid||refund)fail('Conciliacao necessaria.',409);
        const before=w.data.balance,after=before+q.credits;
        if(!Number.isSafeInteger(after)||after>100000000)fail('Carteira invalida.',409);
        const f=order.data.franchiseReservation;let quotaRefund=[];
        if(f){const path='voiceAiFranchiseQuota/'+f.cycle,memberPath=path+'/members/'+uid,g=await t.get(path),m=await t.get(memberPath);if(!g||!m||!Number.isSafeInteger(g.data.used)||!Number.isSafeInteger(m.data.used)||g.data.used<f.requested||m.data.used<f.requested)fail('Cota requer conciliacao.',409);quotaRefund=[put(path,{...g.data,used:g.data.used-f.requested},g),put(memberPath,{...m.data,used:m.data.used-f.requested},m)];}
        await t.commit([put(wp,{balance:after,lastEventId:refundId},w),put(wp+'/entries/'+refundId,{kind:'voice_refund',before,after,delta:q.credits,reason:'Preflight recusado antes da sintese',actorUid:uid},null,['at']),put(path,{...order.data,state:'preflight_rejected',completedAt:clock()},order),put(lockPath,{state:'completed',quoteId:id,uid},lock),...quotaRefund]);
       });returned=true;}catch{}
       if(returned)fail('Cota ou conexao indisponivel antes da sintese. IA COIN devolvida.',423);
      }
      try{await transaction(env,async t=>{const order=await t.get(path),lock=await t.get(lockPath);if(order?.data?.state==='reserved'&&lock?.data?.quoteId===id)await t.commit([put(path,{...order.data,state:'reconcile'},order),put(lockPath,{state:'reconcile',quoteId:id,uid},lock)]);})}catch{}
      fail('Geracao nao confirmada. Reserva preservada para conciliacao; nao repita.',502);
     }
   }
   fail('Rota inexistente.',404);
  }catch(e){return json({error:e.publicStatus?e.message:'Operação indisponível. Consulte o histórico.'},e.publicStatus||503);}
 };
}
export default createVoicePilot();
