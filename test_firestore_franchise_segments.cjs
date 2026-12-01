'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {initializeEmulator,assertSucceeds,assertFails,sdk}=require('./qa/firestore/environment.cjs');
const {doc,getDoc,setDoc,updateDoc,serverTimestamp}=sdk;
test('Franchise starts closed, only ADM grants segment, revocation preserves records',{timeout:90000},async()=>{
 const env=await initializeEmulator();
 try{
 const uid='qa-franchise-segments';
 const identity=(id,email,claims={})=>env.authenticatedContext(id,{email,email_verified:true,firebase:{sign_in_provider:'google.com'},...claims}).firestore();
 const owner=identity(uid,'franchise@example.test'),adm=identity('qa-adm','pixmcp@gmail.com',{potebatataAdmin:true});
 const profile=db=>doc(db,'users',uid);
 await env.withSecurityRulesDisabled(async ctx=>{await setDoc(profile(ctx.firestore()),{email:'franchise@example.test',franchise:{status:'active',brandId:'potebatata'}})});
 const item=(type)=>({record:{universe:type,group:'clients',id:'client-'+type,item:{id:'client-'+type,name:'QA '+type},rank:0},updatedAt:serverTimestamp()});
 const rec=(db,type)=>doc(db,'users',uid,'recordsV5','client-'+type);
 await assertFails(setDoc(rec(owner,'pizzaria'),item('pizzaria')));
 await assertFails(updateDoc(profile(owner),{'accessPolicy.franchiseAllowedUniverses':['pizzaria'],updatedAt:serverTimestamp()}));
 await assertSucceeds(setDoc(rec(owner,'batataria'),item('batataria')));
 await assertSucceeds(updateDoc(profile(adm),{'accessPolicy.franchiseAllowedUniverses':['pizzaria'],updatedAt:serverTimestamp()}));
 await assertSucceeds(setDoc(rec(owner,'pizzaria'),item('pizzaria')));
 await assertFails(setDoc(rec(owner,'pastelaria'),item('pastelaria')));
 await assertSucceeds(updateDoc(profile(adm),{'accessPolicy.franchiseAllowedUniverses':['pizzaria','pastelaria'],updatedAt:serverTimestamp()}));
 await assertSucceeds(setDoc(rec(owner,'pastelaria'),item('pastelaria')));
 await assertSucceeds(updateDoc(profile(adm),{'accessPolicy.franchiseAllowedUniverses':['pastelaria'],updatedAt:serverTimestamp()}));
 await assertFails(setDoc(rec(owner,'pizzaria'),item('pizzaria')));
 assert.equal((await getDoc(rec(owner,'pizzaria'))).data().record.item.name,'QA pizzaria');
 assert.equal((await getDoc(rec(owner,'batataria'))).data().record.item.name,'QA batataria');
 console.log('PASS: franchise default-deny, ADM grant, two segments, revoke and history preservation');
 }finally{await env.cleanup()}
});
