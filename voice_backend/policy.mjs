// Policy only, independent from browser and subscription level.
export function isFranchise(profile){return profile?.franchise?.status==='active'&&profile.franchise.brandId==='potebatata';}
// FREE and trial are excluded, even if an old explicit voice grant exists.
export function authorized(profile,now=Date.now(),admin=false){
 if(profile?.accessPolicy?.voiceAiEnabled===false)return false;
 if(admin===true)return true;
 if(isFranchise(profile))return true;
 const l=profile?.license;
 if(l?.status!=='active')return false;
 if(l.kind==='lifetime')return l.term==='lifetime';
 const expires=typeof l.expiresAt?.toMillis==='function'?l.expiresAt.toMillis():NaN;
 return l.kind==='pro'&&['month1','month6','year1'].includes(l.term)&&Number.isFinite(expires)&&expires>now;
}
export function validateText(text,{maxChars=777}={}){
 if(!Number.isSafeInteger(maxChars)||maxChars<1||typeof text!=='string'||!text.trim()||text.length>maxChars)throw Error('Texto de 1 a '+maxChars+' caracteres.');
 return text.trim();
}
export function priceCredits(text,{providerMicroBrlPer1000,creditMicroBrl},{maxChars=777,costMultiplier=1}={}){
 const n=validateText(text,{maxChars}).length;
 if(!Number.isSafeInteger(costMultiplier)||costMultiplier<1||!Number.isSafeInteger(providerMicroBrlPer1000*costMultiplier))throw Error('Multiplicador de custo invalido.');
 providerMicroBrlPer1000*=costMultiplier;
 for(const v of [providerMicroBrlPer1000,creditMicroBrl])if(!Number.isSafeInteger(v)||v<=0)throw Error('Preco do provedor e valor de credito precisam ser configurados pelo servidor.');
 const effectiveCreditMicroBrl=Math.min(creditMicroBrl,1100000);
 const a=2n*BigInt(n)*BigInt(providerMicroBrlPer1000),b=1000n*BigInt(effectiveCreditMicroBrl);
 const value=(a+b-1n)/b;
 if(value>BigInt(Number.MAX_SAFE_INTEGER))throw Error('Orcamento fora do limite.');
 return Math.max(1,Number(value));
}
// Fixed public tariff by requested duration; character budget is an estimate, not an audio-duration guarantee.
export const VOICE_DURATION_TIERS=Object.freeze([15,30,45,60,75]);
export function durationQuote(text,seconds,config,{adminUnlimited=false,maxSeconds=75,maxChars=777,costMultiplier=1}={}){
 const clean=validateText(text,{maxChars});
 if(adminUnlimited){
  const estimatedSeconds=Math.max(15,Math.ceil(clean.length/10));
  if(seconds!==estimatedSeconds)throw Error('Duracao ADM deve corresponder a estimativa do texto.');
  const credits=Math.max(1,Math.ceil(clean.length/150));
  if(priceCredits(clean,config,{maxChars,costMultiplier})>credits)throw Error('Custo Eleven v4 incompativel com a tarifa.');
  return {seconds,credits,maxChars};
 }
 const tiers=VOICE_DURATION_TIERS.filter(n=>n<=maxSeconds);
 if(!tiers.includes(seconds))throw Error('Escolha uma duracao entre 15 e '+maxSeconds+' segundos.');
 const credits=seconds/15,allowedChars=Math.min(credits*150,maxChars);
 if(clean.length>allowedChars)throw Error('Texto excede o limite de '+allowedChars+' caracteres desta modalidade.');
 if(priceCredits(clean,config,{maxChars,costMultiplier})>credits)throw Error('Custo do provedor incompativel com esta tarifa.');
 return {seconds,credits,maxChars:allowedChars};
}
export function commercialReady(subscription,config){
 return config?.commercialApproved===true&&Array.isArray(config?.licensedTiers)&&config.licensedTiers.length>0&&
 typeof subscription?.tier==='string'&&subscription.tier!=='free'&&subscription.tier!=='free_tier'&&config.licensedTiers.includes(subscription.tier)&&
 (subscription.max_credit_limit_extension===0||(subscription.max_credit_limit_extension==null&&subscription.can_extend_character_limit===false));
}
export function canReserve({profile,commercial,quote,balance,uid,now,admin=false}){
 return authorized(profile,now,admin)&&commercial===true&&quote?.uid===uid&&quote?.state==='quoted'&&
 Number.isSafeInteger(quote?.credits)&&quote.credits>0&&Number.isSafeInteger(balance)&&balance>=quote.credits&&
 Number.isSafeInteger(quote?.expiresAt)&&quote.expiresAt>now;
}

// Limite coletivo por ciclo da assinatura, em créditos do provedor; estimativa conservadora de 1 crédito/caractere.
export function franchiseQuota(subscription){
 const {character_limit:limit,next_character_count_reset_unix:reset}=subscription||{};
 if(!Number.isSafeInteger(limit)||limit<0||!Number.isSafeInteger(reset)||reset<=0)throw Error('Ciclo ou cota do provedor indisponível.');
 return {cycle:String(reset),limit:Math.floor(limit/5)};
}
export function canUseFranchiseQuota({limit,used,requested}){
 return [limit,used,requested].every(Number.isSafeInteger)&&limit>=0&&used>=0&&requested>0&&requested<=limit-used;
}

 // Equal integer allocation; remainder stays unallocated to preserve equality.
export function individualFranchiseQuota({limit,count,used,individualUsed}){
 if(![limit,count,used,individualUsed].every(Number.isSafeInteger)||limit<0||count<1||used<0||individualUsed<0||individualUsed>used)throw Error('Cota individual ou cadastro de franquias inválido.');
 const share=Math.floor(limit/count);
 return {count,share,used:individualUsed,remaining:Math.max(0,Math.min(share-individualUsed,limit-used))};
}

export function validateVoiceOptions(input={}, {allowV4=false}={}){
 const modelId=input.modelId??'eleven_flash_v2_5',languageCode=input.languageCode??null;
 if(![null,'pt','en','es'].includes(languageCode))throw Error('Idioma nao autorizado.');
 const raw=input.voiceSettings;
 if(modelId==='eleven_v4'){
  if(!allowV4)throw Error('Eleven v4 e exclusivo para Franquia ativa e ADM.');
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==2||Object.keys(raw).some(k=>!['stability','similarity_boost'].includes(k)))throw Error('Eleven v4 aceita apenas estabilidade e similaridade.');
  const voiceSettings={};
  for(const k of ['stability','similarity_boost']){const v=raw[k];if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>1)throw Error('Valor invalido: '+k);voiceSettings[k]=v;}
  return {modelId,languageCode,voiceSettings};
 }
 if(modelId!=='eleven_flash_v2_5')throw Error('Modelo nao homologado.');
 const settings=raw??{stability:.5,similarity_boost:.75,style:0,speed:1,use_speaker_boost:true};
 if(!settings||typeof settings!=='object'||Array.isArray(settings))throw Error('Configuracao de voz invalida.');
 const bounds={stability:[0,1],similarity_boost:[0,1],style:[0,1],speed:[.7,1.2]};
 if(Object.keys(settings).length!==5||Object.keys(settings).some(k=>!(k in bounds)&&k!=='use_speaker_boost'))throw Error('Parametros de voz invalidos.');
 const voiceSettings={};
 for(const [k,[min,max]] of Object.entries(bounds)){
  if(typeof settings[k]!=='number'||!Number.isFinite(settings[k])||settings[k]<min||settings[k]>max)throw Error('Valor invalido: '+k);
  voiceSettings[k]=settings[k];
 }
 if(typeof settings.use_speaker_boost!=='boolean')throw Error('Speaker Boost invalido.');
 voiceSettings.use_speaker_boost=settings.use_speaker_boost;
 return {modelId,languageCode,voiceSettings};
}
