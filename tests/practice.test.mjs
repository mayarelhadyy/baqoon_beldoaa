import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {counterTarget,incrementCounter,undoCounter,createSession,progress,countItem,undoItem,nextDuaIndex,acknowledge,localDay} from '../src/practice.js';
const content=JSON.parse(await readFile(new URL('../content.json',import.meta.url),'utf8'));

test('Free count passes 33, survives serialization, and undo is independent per person',()=>{
 let state={counts:{},counterSetting:{mode:'free'}};
 for(let i=0;i<78;i++)incrementCounter(state,'all:subhan');
 incrementCounter(state,'hana:subhan');
 state=JSON.parse(JSON.stringify(state));
 assert.equal(state.counts['all:subhan'],78);assert.equal(state.counts['hana:subhan'],1);
 assert.equal(undoCounter(state,'all:subhan'),true);assert.equal(state.counts['all:subhan'],77);
 assert.equal(state.counts['hana:subhan'],1);assert.equal(undoCounter(state,'rabab:subhan'),false);
});
test('Finite custom target finishes before wrap; undo restores completion after an accidental new round',()=>{
 const state={counts:{},counterSetting:{mode:'target',target:2}};
 assert.equal(incrementCounter(state,'a'),1);assert.equal(incrementCounter(state,'a'),2);
 assert.equal(incrementCounter(state,'a'),0);undoCounter(state,'a');assert.equal(state.counts.a,2);
 assert.equal(counterTarget({target:-3}),33);assert.equal(counterTarget({target:2.5}),33);assert.equal(counterTarget({mode:'free'}),null);
});
test('Every prescribed repetition is required; skipping a card never completes the session',()=>{
 const items=[{id:'a',target:3},{id:'b',target:1}],s=createSession(items,'2026-12-12','session');
 s.index=1;assert.equal(countItem(items,s),false);assert.equal(progress(items,s).complete,false);
 s.index=0;countItem(items,s);countItem(items,s);
 assert.equal(progress(items,s).read,3);assert.equal(progress(items,s).done,1);
 assert.equal(countItem(items,s,'2026-12-12T09:00:00Z'),true);
 assert.equal(s.completedAt,'2026-12-12T09:00:00Z');assert.equal(countItem(items,s),false);
 assert.equal(undoItem(s),true);assert.equal(s.counts.a,2);assert.equal(s.index,0);
 assert.equal(s.completedAt,null);assert.equal(progress(items,s).complete,false);
});
test('All three real adhkar groups finish exactly once and remain complete after a reload',()=>{
 for(const g of content.azkar.groups){
  const items=g.items.map(id=>content.azkar.entries[id]);let s=createSession(items,'2026-12-12',g.id);
  const total=items.reduce((n,x)=>n+x.target,0);let completions=0;
  for(let i=0;i<total;i++)if(countItem(items,s))completions++;
  s=JSON.parse(JSON.stringify(s));assert.equal(completions,1);assert.equal(progress(items,s).complete,true);
  const fresh=createSession(items,'2026-12-12','next-prayer');assert.equal(progress(items,fresh).read,0);assert.equal(progress(items,s).read,total);
 }
});
test('Completion suggestions rotate without an immediate repeat; acknowledgement is explicit and idempotent',()=>{
 for(let last=0;last<3;last++)for(const rand of [0,.2,.8,.9999]){
  const next=nextDuaIndex(last,3,rand);assert.ok(next>=0&&next<3);assert.notEqual(next,last);
 }
 const activity={id:'test',acknowledged:[]};nextDuaIndex(0,3);assert.equal(activity.acknowledged.length,0);
 acknowledge(activity,'forgive','time');acknowledge(activity,'forgive','later');
 assert.deepEqual(activity.acknowledged,[{duaId:'forgive',at:'time'}]);
 assert.equal(localDay(new Date(2026,11,12,23,59)),'2026-12-12');
});
