import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHandler} from '../api/gifts.js';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const records=new Map();
const handler=createHandler({read:async id=>records.get(id)||null,put:async(p,b)=>records.set(p.split('/').pop().replace('.json',''),JSON.parse(b))});
let fail=false;
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/api/gifts'){
 if(fail){res.writeHead(503);res.end('{}');return}
 let raw='';for await(const buf of req)raw+=buf;
 try{req.body=raw?JSON.parse(raw):null}catch{}
 res.status=function(c){res.statusCode=c;return res};res.json=function(data){res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))};
 return handler(req,res)
 }
 const file=url.pathname.startsWith('/g/')?'index.html':url.pathname.slice(1)||'index.html';
 if(!/^[\w.-]+$/.test(file)){res.writeHead(404).end();return}
 try{
 const data=await readFile(new URL('../dist/'+file,import.meta.url));
 const mime={js:'text/javascript',css:'text/css',html:'text/html',png:'image/png',webp:'image/webp',mp3:'audio/mpeg',woff2:'font/woff2'};
 res.setHeader('Content-Type',mime[file.split('.').pop()]||'text/plain');res.end(data)
 }catch{res.writeHead(404).end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'chrome'});
try{
 const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
 const p=await context.newPage();p.on('pageerror',e=>{throw e});p.setDefaultTimeout(7000);
 await p.goto(base);await p.waitForSelector('.pick');assert(await p.locator('.dock').evaluate(el=>el.classList.contains('folded')));
 await p.tap('.pick');await p.waitForTimeout(1000);await p.locator('.pick').nth(2).tap();await p.tap('.fold');await p.tap('.share');
 await p.fill('textarea','别紧张，你可以的。🌊');
 const canvas=await p.locator('dialog canvas').boundingBox();
 await p.mouse.move(canvas.x+35,canvas.y+55);await p.mouse.down();await p.mouse.move(canvas.x+65,canvas.y+15,{steps:8});await p.mouse.move(canvas.x+125,canvas.y+58,{steps:8});await p.mouse.up();
 const original=await p.evaluate(()=>JSON.stringify([wood,lines,note,signature.trim(),levels,pack()]));
 await p.click('dialog .btn');await p.waitForSelector('dialog input');
 const link=await p.inputValue('dialog input');assert.match(link,/\/g\/[\w-]{22}$/);assert(link.length<65);
 const opened=p.waitForEvent('popup');await p.locator('dialog button').nth(1).click();const preview=await opened;await preview.waitForSelector('.letter');await preview.close();
 const stranger=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
 const q=await stranger.newPage();await q.goto(link);await q.waitForSelector('.letter');
 assert.equal(original,await q.evaluate(()=>JSON.stringify([wood,lines,note,signature,levels,pack()])));
 assert.equal(await q.locator('.ink').count(),1);await q.tap('.letter');await q.waitForSelector('.gift .hung');
 await q.tap('.hung');await q.waitForTimeout(2200);assert.equal(await q.evaluate(()=>voices.length),0);
 await q.tap('.own');assert.equal(new URL(q.url()).pathname,'/');assert(await q.locator('.dock').evaluate(el=>el.classList.contains('folded')));
 const old=base+'/#gift='+Buffer.from(JSON.parse(original) instanceof Array?original:'').toString('base64url');
 await q.goto(old);await q.waitForSelector('.letter');assert.equal(original,await q.evaluate(()=>JSON.stringify([wood,lines,note,signature,levels,pack()])));
 fail=true;await q.goto(link);await q.waitForSelector('.cover .btn');assert.equal(await q.locator('.letter').count(),0);
 fail=false;await q.click('.cover .btn');await q.waitForSelector('.letter');
 fail=true;await p.evaluate(()=>writeNote());await p.click('dialog .btn');await p.waitForSelector('.save-warning');
 assert((await p.inputValue('dialog input')).includes('#gift='));
 console.log('PASS short link '+link.length+' chars, new device restore, handwriting, preview, sound, old link, failed save fallback, failed read retry, default collapsed');
 await stranger.close();await context.close();
}finally{await browser.close();server.close()}
