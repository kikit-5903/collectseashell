import assert from 'node:assert/strict';
import {get} from '@vercel/blob';
import handler from '../api/gifts.js';
const gift=[39,[[18,3],[6],[31]],'A little sea breeze for you.','blueblurts',[[230,850],[540],[650]],'AAABAf8='];
async function request(method,body,id){
 const req={method,url:'/api/gifts'+(id?'?id='+id:''),headers:{host:'localhost','content-type':'application/json'},body};
 const res={setHeader(){},status(c){this.code=c;return this},json(v){this.data=v;return this}};
 await handler(req,res);return res
}
const save=await request('POST',{gift});
assert.equal(save.code,200,JSON.stringify(save.data));
for(const storeId of [process.env.BLOB_STORE_ID,process.env.GIFTS_BACKUP_STORE_ID]){
 const blob=await get('gifts/v1/'+save.data.id+'.json',{access:'private',storeId,useCache:false});
 assert.equal(blob.statusCode,200);assert.deepEqual(JSON.parse(await new Response(blob.stream).text()).gift,gift);
}
assert.deepEqual((await request('GET',null,save.data.id)).data.gift,gift);
assert.equal((await request('POST',{gift})).data.id,save.data.id);
console.log('PASS real private primary and backup writes, readback, idempotent save. Demo gift ID: '+save.data.id);
