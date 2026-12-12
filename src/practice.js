// Pure state transitions: no DOM, network or assumptions about reward.
export const MAX_COUNT = 99999999;
export function counterValue(value) { return Number.isSafeInteger(value) && value >= 0 && value <= MAX_COUNT ? value : 0; }
export function counterTarget(setting) {
  if (setting?.mode === 'free') return null;
  const n = Number(setting?.target);
  return Number.isInteger(n) && n > 0 && n <= 10000 ? n : 33;
}
export function advance(value, target) {
  const n = counterValue(value);
  return target !== null && n >= target ? 0 : Math.min(MAX_COUNT, n + 1);
}
export function incrementCounter(state, key) {
  const before = counterValue(state.counts[key]);
  state.undoCounts ||= {};
  const history = Array.isArray(state.undoCounts[key]) ? state.undoCounts[key] : [];
  state.undoCounts[key] = [...history.slice(-19), before];
  state.counts[key] = advance(before, counterTarget(state.counterSetting));
  return state.counts[key];
}
export function undoCounter(state, key) {
  const history = state.undoCounts?.[key];
  if (!Array.isArray(history) || !history.length) return false;
  state.counts[key] = counterValue(history.pop());
  return true;
}
export function localDay(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((v,i)=>i ? String(v).padStart(2,'0') : String(v)).join('-');
}
export function createSession(items, day, id) {
  return {id,day,index:0,counts:Object.fromEntries(items.map(x=>[x.id,0])),history:[],completedAt:null,completionId:null};
}
export function progress(items, session) {
  let total=0,read=0,done=0;
  for (const item of items) {
    const count=Math.min(item.target,counterValue(session?.counts?.[item.id]));
    total+=item.target;read+=count;if(count===item.target)done++;
  }
  return {total,read,done,complete:items.length>0 && done===items.length};
}
export function countItem(items, session, at = new Date().toISOString()) {
  if (progress(items,session).complete) return false;
  const index=Math.max(0,Math.min(items.length-1,session.index));
  const item=items[index],old=counterValue(session.counts[item.id]);
  if (old>=item.target) return false;
  session.history=[...(session.history||[]).slice(-49),{id:item.id,index,before:old}];
  session.counts[item.id]=old+1;
  if (progress(items,session).complete) { session.completedAt=at;return true; }
  if (old+1===item.target) {
    const next=items.findIndex((v,i)=>i>index && counterValue(session.counts[v.id])<v.target);
    session.index=next>=0 ? next : items.findIndex(v=>counterValue(session.counts[v.id])<v.target);
  }
  return false;
}
export function undoItem(session) {
  const record=session.history?.pop();if(!record)return false;
  session.counts[record.id]=record.before;
  session.index=record.index;session.completedAt=null;session.completionId=null;
  return true;
}
export function nextDuaIndex(last,length,random=Math.random()) {
  if(length<2)return 0;
  const previous=Number.isInteger(last) && last>=0 && last<length ? last : -1;
  return previous<0 ? Math.min(length-1,Math.floor(random*length)) : (previous+1+Math.min(length-2,Math.floor(random*(length-1))))%length;
}
export function acknowledge(activity,duaId,at) {
  activity.acknowledged ||= [];
  if (!activity.acknowledged.some(x=>x.duaId===duaId)) activity.acknowledged.push({duaId,at});
}
