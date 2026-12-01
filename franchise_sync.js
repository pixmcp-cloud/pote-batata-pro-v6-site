import {app} from "./firebase_app.mjs?v=init-20261120";
import {getAuth} from "https://www.gstatic.com/firebasejs/13.3.0/firebase-auth.js";
import {getFirestore,doc,getDoc,setDoc,serverTimestamp,onSnapshot} from "https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js";
import {buildFranchiseCatalog,catalogFingerprint,mergeFranchiseCatalog,canPublishFranchiseCatalog,canPublishMatrixSource,FRANCHISE_CATALOG_ID} from "./franchise_catalog.mjs?v=admin-all-universes-20261116";
import {initializeFranchiseStarterStock} from "./franchise_stock_core.mjs?v=starter-20261116";
import {initializeFranchiseEstimatedCosts} from "./franchise_cost_estimates.mjs?v=estimate-40-20261116";

const auth=getAuth(app),db=getFirestore(app);
const catalogRef=doc(db,"franchiseCatalog",FRANCHISE_CATALOG_ID);
let offCatalog=null,connectedUid=null,lastPublished=null,lastPublishedServer=null;
let latestCatalog=null,publicationTimer=null,publishing=false,publishQueued=false,subscriptionToken=0;
function master(){return window.POTE_AUTH?.role==="admin"&&!!window.POTE_APP_READY}
function franchise(){return !!window.POTE_APP_READY&&!!window.POTE_AUTH?.franchiseActive&&!master()}
function userId(){return window.POTE_AUTH?.uid||null}
function matrixWorkspace(){return master()&&canPublishMatrixSource(window.POTE_APP?.snapshot?.())}
function notify(message,error=false){
 const session=document.getElementById("poteSyncStatus");
 if(session&&document.body&&!document.body.classList.contains("pote-auth-locked")){
  session.textContent=message;
  session.style.color=error?"#ffb5a5":"";
 }
}
function disconnect(){
 ++subscriptionToken;
 if(offCatalog){offCatalog();offCatalog=null}
 connectedUid=null;
 latestCatalog=null;
 if(publicationTimer){clearTimeout(publicationTimer);publicationTimer=null}
}
async function publish(){
 if(!matrixWorkspace())return;
 if(publishing){publishQueued=true;return}
 publishing=true;
 try{
  const source=window.POTE_APP.snapshot();
  if(!canPublishMatrixSource(source))return;
  const catalog=buildFranchiseCatalog(source,window.POTE_RECIPE_IMAGES||{});
  const validated=canPublishFranchiseCatalog(catalog);
  if(!validated.ok){
   console.error("Publicação do catálogo bloqueada:",validated.reason);
   notify("Catálogo NÃO publicado: "+validated.reason,true);
   return;
  }
  const fingerprint=catalogFingerprint(catalog);
  if(lastPublished===fingerprint)return;
  // Uma leitura na primeira publicação evita regravar o mesmo catálogo após recarregar.
  if(lastPublishedServer===null){
   const existing=await getDoc(catalogRef);
   lastPublishedServer=existing.exists()?existing.data().fingerprint||"":"";
  }
  if(lastPublishedServer===fingerprint){lastPublished=fingerprint;return}
  // The administrator might switch workspaces while Firestore is loading.
  if(!matrixWorkspace()||auth.currentUser?.uid!==userId())return;
  await setDoc(catalogRef,{
   ...catalog,fingerprint,publisherUid:auth.currentUser.uid,
   updatedAt:serverTimestamp()
  });
  lastPublished=fingerprint;lastPublishedServer=fingerprint;
  console.info("Catálogo oficial atualizado:",catalog.recipes.length,"sabores");
 }catch(err){
  console.warn("Falha ao atualizar catálogo da franquia",err.code||err.message);
  notify("Catálogo das franquias: falha ao publicar",true);
 }finally{
  publishing=false;
  if(publishQueued){publishQueued=false;schedulePublish()}
 }
}
function schedulePublish(){
 if(publicationTimer){clearTimeout(publicationTimer);publicationTimer=null}
 if(!matrixWorkspace())return;
 publicationTimer=setTimeout(()=>{publicationTimer=null;void publish()},1400);
}
function applyCatalog(catalog,active=true){
 if(!window.POTE_APP_READY||!window.POTE_APP?.snapshot||(!master()&&active&&!franchise()))return;
 const state=window.POTE_APP.snapshot();
 try{
  if(active&&state.data.businessType!=="batataria"){
   if(window.POTE_ACCESS?.allowsUniverse?.(state.data.businessType)===true)return;
   if(!window.POTE_UNIVERSES)return;
   window.POTE_UNIVERSES.switchTo(state,"batataria",window.POTE_SEED,{skipTemplates:true});
  }
  // Catálogos antigos podem não trazer rendimento; usar a ficha local como fallback.
  const reference=new Map((window.POTE_SEED?.ingredients||[]).map(i=>[String(i.id),Number(i.yield)||100]));
  const normalized=active&&Array.isArray(catalog?.ingredients)?
   {...catalog,ingredients:catalog.ingredients.map(i=>
    Number.isFinite(Number(i.yield))&&Number(i.yield)>0?i:
    {...i,yield:reference.get(String(i.id))||100}
   )}:catalog;
  const result=mergeFranchiseCatalog(state,normalized,{active});
  if(active&&franchise()){
   const beverages=window.POTE_DRINKS?.ensure?.(state);
   const seed=initializeFranchiseStarterStock(state);
   const estimates=initializeFranchiseEstimatedCosts(state,window.POTE_SEED?.data||window.POTE_SEED||{});
   if(seed.changed||estimates.changed||beverages?.beveragesAdded||beverages?.combosAdded){
    result.changed=true;
    if(seed.changed)console.info("Estoque inicial da franquia preparado",seed);
    if(estimates.changed)console.info("Custos simulados de 40% cadastrados",estimates);
   }
  }
  if(!result.changed)return;
  window.POTE_APP.applyState(state,{preserveNavigation:true});
  window.POTE_BUSINESS?.refresh?.();
  window.dispatchEvent(new Event("pote:changed"));
  if(active&&result.recipesAdded>0&&typeof window.toast==="function")
   window.toast(result.recipesAdded+" novo(s) sabor(es) oficial(is) da franquia atualizado(s)!");
  if(active)console.info("Franquia sincronizada",result);
 }catch(err){
  console.warn("Falha ao incorporar catálogo Potê",err.message||err);
  notify("Franquia: erro ao sincronizar as fichas",true);
 }
}
function subscribeFranchise(){
 if(!franchise())return;
 const uid=userId();
 if(connectedUid===uid&&offCatalog)return;
 disconnect();
 connectedUid=uid;
 const token=subscriptionToken;
 notify("Franquia: conectando catálogo oficial...");
 offCatalog=onSnapshot(catalogRef,snap=>{
  if(token!==subscriptionToken||!franchise()||auth.currentUser?.uid!==uid)return;
  if(!snap.exists()){
   notify("Franquia ativa: aguardando a primeira publicação dos sabores",true);
   return;
  }
  const catalog=snap.data();
  if(catalog.brandId!=="potebatata"){notify("Catálogo de franquia inválido",true);return}
  latestCatalog=catalog;
  applyCatalog(catalog,true);
  notify("Franquia Potê Batata · catálogo atualizado");
 },err=>{
  if(token!==subscriptionToken)return;
  notify("Franquia: catálogo indisponível ("+(err.code||"erro")+")",true);
  console.warn("Franquia onSnapshot",err);
 });
}
function checkMembership(){
 if(!window.POTE_APP_READY){disconnect();return}
 if(master()){
  if(offCatalog)disconnect();
  schedulePublish();
  return;
 }
 if(franchise()){
  subscribeFranchise();
  return;
 }
 disconnect();
 const own=window.POTE_APP?.snapshot?.();
 if(own?.data?.recipes?.some(r=>r.templateOrigin==="franchise"&&!r.franchiseLocked)||
    own?.data?.brand?.logoUrl==="./assets/pote-logo-original.jpg"){
  applyCatalog(null,false);
 }
}
window.addEventListener("pote:user-ready",checkMembership);
window.addEventListener("pote:franchise-updated",checkMembership);
window.addEventListener("pote:user-logout",()=>{disconnect();lastPublished=null;lastPublishedServer=null});
window.addEventListener("pote:changed",()=>{
 if(master())schedulePublish();
 else if(franchise()&&latestCatalog)applyCatalog(latestCatalog,true);
});
if(window.POTE_APP_READY)checkMembership();
window.POTE_FRANCHISE={refresh:checkMembership,showStatus:()=>({active:franchise(),catalogReady:!!latestCatalog})};
