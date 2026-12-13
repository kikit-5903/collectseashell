// Refresh local environment with vercel env pull before exporting.
import { list, get } from '@vercel/blob';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const output=resolve(process.argv[2]||'.gift-backups/'+new Date().toISOString().slice(0,10));
await mkdir(output,{recursive:true,mode:0o700});
let cursor,count=0;
do{
 const page=await list({prefix:'gifts/v1/',cursor});
 for(const blob of page.blobs){
 const record=await get(blob.pathname,{access:'private',useCache:false});
 if(record?.statusCode!==200)throw Error('Export interrupted');
 await writeFile(resolve(output,blob.pathname.split('/').pop()),Buffer.from(await new Response(record.stream).arrayBuffer()),{mode:0o600});
 count++;
 }
 cursor=page.hasMore?page.cursor:undefined;
}while(cursor);
console.log('Exported '+count+' gifts to '+output);
