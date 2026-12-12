import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
const root=fileURLToPath(new URL('../',import.meta.url)),origin='https://baqoon.test/';
async function environment(){
 const handlers={},buckets=new Map();let online=true;
 const key=req=>new URL(typeof req==='string'?req:req.url,origin).href;
 const fetch=async req=>{
  if(!online)throw Error('offline');
  const path=new URL(key(req)).pathname;
  try{return new Response(await readFile(root+(path==='/'?'index.html':path.slice(1))),{status:200});}catch{return new Response('not found',{status:404});}
 };
 const caches={open:async name=>{
  if(!buckets.has(name))buckets.set(name,new Map());const data=buckets.get(name);
  return{match:async req=>data.get(key(req))?.clone(),put:async(req,res)=>data.set(key(req),res.clone()),addAll:async urls=>{for(const url of urls){const res=await fetch(url);if(!res.ok)throw Error('missing');data.set(key(url),res);}}};
 },keys:async()=>[...buckets.keys()],delete:async k=>buckets.delete(k)};
 const context={self:{location:{origin:origin.slice(0,-1)},clients:{claim:async()=>{}},addEventListener:(name,callback)=>handlers[name]=callback},caches,fetch,URL,Response};
 vm.runInNewContext(await readFile(root+'sw.js','utf8'),context);
 return {handlers,caches,buckets,offline:()=>online=false,request:async(path,mode='cors')=>{let p;handlers.fetch({request:{url:new URL(path,origin).href,method:'GET',mode},respondWith:r=>p=r});return p;}};
}
test('Fresh service-worker install actually stores the shell, local fonts and seven Quran pages',async()=>{
 const env=await environment();let p;env.handlers.install({waitUntil:r=>p=r});await p;
 const cache=await env.caches.open('baqoon-mushaf-v1');
 assert.ok(await cache.match('./public/mushaf/001.png'));assert.ok(await cache.match('./public/mushaf/445.png'));
 assert.equal(env.buckets.get('baqoon-mushaf-v1').size,7);
 env.offline();
 const html=await env.request('/', 'navigate');assert.equal(html.status,200);assert.match(await html.text(),/lang="ar" dir="rtl"/);
 const config=await env.request('/content.json');assert.equal((await config.json()).people.length,4);
 const completeContent=await (await env.request('/content.json')).json();
 assert.equal(completeContent.azkar.groups.length,3);assert.equal(completeContent.closingDuas.length,3);
 assert.ok(completeContent.ui.reader.includes('reader-top'));assert.equal(completeContent.themes.length,2);
 for(const url of ['/app.js?v=1.1.1','/core.js?v=1.1.1','/theme-init.js?v=1.1.1','/styles.css?v=1.1.1','/public/TANZIL-LICENSE.txt'])assert.equal((await env.request(url)).status,200,url);
 assert.equal((await env.request('/public/fonts/amiri-regular.woff2')).status,200);
 assert.equal((await env.request('/public/mushaf/440.png')).status,200);
 assert.equal((await env.request('/public/mushaf/002.png')).status,503);
});
test('Previously read pages remain available offline; activation preserves Quran cache',async()=>{
 const env=await environment();let p;env.handlers.install({waitUntil:r=>p=r});await p;
 assert.equal((await env.request('/public/mushaf/604.png')).status,200);
 await env.caches.open('baqoon-shell-old');await env.caches.open('other-app');
 env.handlers.activate({waitUntil:r=>p=r});await p;
 assert.ok(!env.buckets.has('baqoon-shell-old'));assert.ok(env.buckets.has('other-app'));
 env.offline();assert.equal((await env.request('/public/mushaf/604.png')).status,200);
});
