import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('./server.mjs',import.meta.url),'utf8');
test('legacy paid routes fail closed before side effects',async()=>{
 const begin=source.indexOf('function requireSharedDispatch()');
 const end=source.indexOf('async function subscription()',begin);
 const functions=source.slice(begin,end);
 let network=0;
 const ctx={fail(message,status){throw Object.assign(Error(message),{status})},fetch:async()=>{network++;throw Error('Unexpected network')},key:'fixture',cfg:{commercialApproved:true}};
 runInNewContext(functions+'\n globalThis.check=provider; globalThis.guard=requireSharedDispatch;',ctx);
 assert.throws(()=>ctx.guard(),{status:503});
 await assert.rejects(ctx.check('/v1/text-to-speech/fixture',{}),{status:503});
 assert.equal(network,0);
 assert.match(source,/async function createClone\(uid,data\)\{\s*requireSharedDispatch\(\);/);
 assert.match(source,/async function generate\(uid,id,res,admin=false\)\{\s*requireSharedDispatch\(\);/);
 assert.match(source,/if\(req.url==='\/quote'\)\{\s*requireSharedDispatch\(\);/);
});
