import {readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url));
const json=async path=>JSON.parse(await readFile(root+path,'utf8'));
const content=await json('content.json'),manifest=await json('manifest.json'),mushaf=await json('public/mushaf-manifest.json');
assert.equal(content.azkar.groups.length,3);assert.equal(content.closingDuas.length,3);assert.equal(content.themes.length,2);
for(const file of ['index.html','src/sw.js','src/app.js'])assert.ok((await readFile(root+file,'utf8')).includes(content.version),file+' must use the current version');
assert.equal(content.people.length,4);assert.equal(content.dhikr.length,12);
assert.equal(content.quran.surahs.length,114);assert.equal(content.quran.juzs.length,30);
assert.equal(content.quran.surahs.reduce((sum,s)=>sum+s.ayas,0),6236);
assert.equal(mushaf.pages.length,604);assert.equal(new Set(mushaf.pages.map(p=>p.sha256)).size,604);
for(const [index,page] of mushaf.pages.entries()){
 assert.equal(page.page,index+1);
 const bytes=await readFile(root+'public/'+page.file);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),page.sha256,'Source bytes changed: '+page.file);
 assert.equal(bytes.readUInt32BE(0),0x89504e47);
}
for(const icon of manifest.icons){
 const bytes=await readFile(root+icon.src.replace('./',''));
 assert.equal(icon.sizes,bytes.readUInt32BE(16)+'x'+bytes.readUInt32BE(20));
}
assert.ok(manifest.icons.some(i=>i.purpose==='maskable'));
for(const entry of content.duas)assert.ok(entry.kind==='general'||entry.source.url.startsWith('https://'));
for(const f of ['public/fonts/amiri-regular.woff2','public/fonts/amiri-bold.woff2','public/fonts/aref-ruqaa-bold.woff2'])assert.ok((await stat(root+f)).size>1000);
let javascript=0;for(const f of ['app.js','core.js','sw.js','theme-init.js'])javascript+=(await stat(root+f)).size;
assert.ok(javascript<50000,'Runtime JavaScript must stay below 50 KB');
console.log(JSON.stringify({status:'passed',version:content.version,people:4,dhikr:12,dailyAdhkarCards:content.azkar.groups.map(g=>({group:g.id,cards:g.items.length})),closingDuas:3,themes:2,surahs:114,juzs:30,versesInMetadata:6236,originalPages:604,mushafMiB:Math.round(mushaf.totalBytes/1048576*10)/10,runtimeJavaScriptBytes:javascript},null,2));
