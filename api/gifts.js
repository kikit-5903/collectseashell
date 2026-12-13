import { createHash } from 'node:crypto';
import { put, get } from '@vercel/blob';

const idPattern=/^[A-Za-z0-9_-]{22}$/;
export function validGift(v){
 if(!Array.isArray(v)||v.length!==6)return false;
 const [wood,lines,note,signature,levels,ink]=v;
 return [39,40].includes(wood)&&Array.isArray(lines)&&lines.length===3
 &&lines.every(row=>Array.isArray(row)&&row.every(i=>Number.isInteger(i)&&i>=0&&i<=36))
 &&lines.flat().length<=30&&typeof note==='string'&&note.length<=240
 &&typeof signature==='string'&&signature.length<=36
 &&Array.isArray(levels)&&levels.length===3&&levels.every((row,j)=>Array.isArray(row)&&row.length===lines[j].length&&row.every(n=>Number.isInteger(n)&&n>=0&&n<=1000))
 &&typeof ink==='string'&&ink.length<=24000&&/^[A-Za-z0-9+/]*={0,2}$/.test(ink);
}
function storeIDs(){
 const ids=[process.env.BLOB_STORE_ID,process.env.GIFTS_BACKUP_STORE_ID]
 if(ids.some(id=>!id))throw Error('storage not configured')
 return ids
}
async function readStore(path,storeId){
 const blob=await get(path,{access:'private',storeId,useCache:false});
 if(!blob||blob.statusCode!==200)return null;
 return JSON.parse(await new Response(blob.stream).text());
}
async function readGift(id){
 let failure
 for(const storeId of storeIDs()){
 try{const gift=await readStore('gifts/v1/'+id+'.json',storeId);if(gift)return gift;}
 catch(error){failure=error}
 }
 if(failure)throw failure;
 return null;
}
async function saveGift(path,body){
 const expected=JSON.parse(body).gift
 await Promise.all(storeIDs().map(async storeId=>{
 const existing=await readStore(path,storeId)
 if(!existing){
 try{
 await put(path,body,{access:'private',storeId,contentType:'application/json',addRandomSuffix:false,allowOverwrite:false});
 }catch(error){
 const record=await readStore(path,storeId)
 if(!record||JSON.stringify(record.gift)!==JSON.stringify(expected))throw error
 }
 }
 const verified=await readStore(path,storeId)
 if(!verified||JSON.stringify(verified.gift)!==JSON.stringify(expected))throw Error('backup not confirmed')
 }));
}
export function createHandler(storage={read:readGift,put:saveGift}){
 return async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 try{
 if(req.method==='GET'){
 const url=new URL(req.url,'https://localhost'),id=url.searchParams.get('id');
 if(!idPattern.test(id||''))return res.status(400).json({error:'invalid_id'});
 const record=await storage.read(id);
 if(!record)return res.status(404).json({error:'not_found'});
 if(!validGift(record.gift))throw Error('corrupt gift');
 return res.status(200).json({gift:record.gift});
 }
 if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'method_not_allowed'});}
 if(!(req.headers['content-type']||'').startsWith('application/json'))return res.status(415).json({error:'json_required'});
 // Cross-origin sites may read a gift only if they hold its URL, but cannot create one.
 if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)return res.status(403).json({error:'origin'});
 if(Number(req.headers['content-length'])>32768)return res.status(413).json({error:'too_large'});
 let input=req.body;
 if(typeof input==='string')input=JSON.parse(input);
 if(Buffer.byteLength(JSON.stringify(input)||'')>32768)return res.status(413).json({error:'too_large'});
 if(!validGift(input?.gift))return res.status(400).json({error:'invalid_gift'});
 const serialized=JSON.stringify(input.gift);
 // Identical gifts reuse an immutable record, including retries after an interrupted response.
 const id=createHash('sha256').update('collectseashell-gift-v1\0').update(serialized).digest('base64url').slice(0,22);
 let record=await storage.read(id);
 if(record&&JSON.stringify(record.gift)!==serialized)throw Error('id collision');
 const body=JSON.stringify({version:1,createdAt:record?.createdAt||new Date().toISOString(),gift:input.gift});
 // Save verifies both regions, including repair of an interrupted earlier save.
 await storage.put('gifts/v1/'+id+'.json',body);
 // Read back before claiming that a short URL is safe to share.
 record=await storage.read(id);
 if(!record||JSON.stringify(record.gift)!==serialized)throw Error('save not confirmed');
 return res.status(200).json({id});
 }catch{
 return res.status(503).json({error:'storage_unavailable'});
 }
 };
}
export default createHandler();
