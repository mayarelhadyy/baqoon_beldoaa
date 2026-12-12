import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const json=async p=>JSON.parse(await readFile(new URL(p,import.meta.url),'utf8'));
const c=await json('../content.json'),proof=await json('./fixtures/adhkar-sources.json'),q=await json('./fixtures/quran-excerpts.json');
test('New hadith excerpts match the saved source words and reference, with no pronoun adaptation',()=>{
 for(const [id,item]of Object.entries(c.azkar.entries)){
  const p=proof[id];assert.ok(p,id);assert.equal(item.text,p.text,id);assert.equal(item.target,p.target,id);assert.equal(item.source.url,p.url,id);
  assert.equal(createHash('sha256').update(item.text).digest('hex'),p.sha256,id);
  if(item.kind!=='quran'&&!p.utterance){for(const part of p.parts)assert.ok(p.sourceBody.includes(part),id+' source excerpt');assert.equal(p.parts.join(' '),item.text,id);}
 }
 assert.equal(c.azkar.entries['subhan-33'].text,'سبحان الله');assert.equal(c.azkar.entries['hamd-33'].text,'الحمد لله');assert.equal(c.azkar.entries['takbir-33'].text,'الله أكبر');
});
test('Quran in adhkar and the optional closing card is copied from unchanged Uthmani verses',()=>{
 for(const [id,item]of Object.entries(c.azkar.entries).filter(([,v])=>v.kind==='quran')){
  const match=id.match(/qul-(\d+)/);
  const text=match?Object.entries(q.verses).filter(([k])=>k.startsWith(match[1]+':')).map(([,v])=>v).join('\n'):q.verses['2:255'];
  assert.equal(item.text,text,id);
 }
 assert.equal(c.closingDuas.length,3);
 for(const dua of c.closingDuas){assert.ok(q.verses[dua.verse].includes(dua.text));assert.ok(dua.source.url.startsWith('https://tanzil.net/#'));}
 assert.match(q.copyright,/CHANGING IT IS NOT ALLOWED/);
});
test('Morning, evening and prayer counts keep their distinct evidence and variants',()=>{
 const byId=Object.fromEntries(c.azkar.groups.map(g=>[g.id,g]));
 assert.deepEqual(Object.keys(byId),['morning','evening','prayer']);
 for(const g of c.azkar.groups){assert.equal(new Set(g.items).size,g.items.length);for(const id of g.items)assert.ok(c.azkar.entries[id]);}
 for(const s of [112,113,114]){assert.equal(c.azkar.entries['qul-'+s].target,3);assert.equal(c.azkar.entries['prayer-qul-'+s].target,1);}
 assert.equal(c.azkar.entries['subhan-100'].target,100);
 for(const id of ['subhan-33','hamd-33','takbir-33'])assert.equal(c.azkar.entries[id].target,33);
 assert.ok(byId.morning.items.includes('creation'));assert.ok(!byId.evening.items.includes('creation'));
 assert.ok(byId.evening.items.includes('refuge-evening'));assert.ok(!byId.morning.items.includes('refuge-evening'));
 assert.match(c.azkar.entries['bika-morning'].text,/النُّشورُ$/);assert.match(c.azkar.entries['bika-evening'].text,/المصيرُ$/);
});
