import assert from 'node:assert/strict';
import {createHandler,validGift} from '../api/gifts.js';
const gift=[40,[[18,3],[6,35],[31]],'给远方的你 🐚','',[ [250,850],[300,920],[600]],'AAABAf8='];
const records=new Map();
const handler=createHandler({read:async id=>records.get(id)||null,put:async(path,body)=>records.set(path.split('/').pop().replace('.json',''),JSON.parse(body))});
const request=async(method,body,id,headers={})=>{
 const req={method,url:'/api/gifts'+(id?'?id='+id:''),headers:{host:'localhost','content-type':'application/json',...headers},body};
 const res={headers:{},setHeader(k,v){this.headers[k]=v},status(code){this.code=code;return this},json(data){this.data=data;return this}};
 await handler(req,res);return res
};
assert(validGift(gift));
const saved=await request('POST',{gift});assert.equal(saved.code,200);assert.match(saved.data.id,/^[\w-]{22}$/);
assert.deepEqual((await request('GET',null,saved.data.id)).data.gift,gift);
assert.equal((await request('POST',{gift})).data.id,saved.data.id);assert.equal(records.size,1);
assert.equal((await request('GET',null,'../secret')).code,400);
assert.equal((await request('GET',null,'X'.repeat(22))).code,404);
assert.equal((await request('POST',{gift:[40,[[99],[],[]],'','',[[],[],[]],'']})).code,400);
assert.equal((await request('POST',{gift},null,{origin:'https://different.test'})).code,403);
assert.equal((await request('POST',{gift},null,{'content-length':'40000'})).code,413);
assert.equal((await request('DELETE')).code,405);
const fail=createHandler({read:async()=>{throw Error('secret');}});
const response={setHeader(){},status(n){this.code=n;return this},json(d){this.data=d;return this}};
await fail({method:'GET',url:'/?id='+'A'.repeat(22),headers:{}},response);
assert.equal(response.code,503);assert.equal(response.data.error,'storage_unavailable');
console.log('PASS validation, immutable retry, exact data restore, invalid IDs, cross-origin, limits and failures');
