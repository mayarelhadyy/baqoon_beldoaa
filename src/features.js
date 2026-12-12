import {localDay,createSession,progress,countItem,undoItem,nextDuaIndex,acknowledge,counterTarget,undoCounter} from './practice.js';

export function mountFeatures(bridge) {
  const {state,content,save,toast,icon,e,number,redrawCounters}=bridge;
  const $=(selector,root=document)=>root.querySelector(selector);
  const all=(selector,root=document)=>[...root.querySelectorAll(selector)];
  const key=()=>`${state.scope}:`;
  state.theme=state.theme==='blue'?'blue':'green';
  state.counterSetting ||= {mode:'target',target:33};
  state.undoCounts ||= {};state.azkar ||= {};
  state.activities=Array.isArray(state.activities)?state.activities.slice(-100):[];
  let currentGroup=null,activeCompletion=null,duaIndex=0;
  const time=iso=>new Intl.DateTimeFormat('ar-EG',{hour:'numeric',minute:'2-digit'}).format(new Date(iso));
  const uid=()=>crypto.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  function theme(themeId) {
    state.theme=themeId==='blue'?'blue':'green';
    document.documentElement.dataset.theme=state.theme;
    $('meta[name="theme-color"]').content=state.theme==='blue'?'#263f5d':'#153f35';
    save();
    all('[data-theme-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.themeChoice===state.theme)));
  }
  theme(state.theme);
  $('.header-actions').insertAdjacentHTML('afterbegin',`<button class="icon-button theme-trigger" data-extra="theme" aria-label="اختيار تصميم التطبيق"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M21 12a9 9 0 1 0-9 9h2a2 2 0 0 0 0-4 2 2 0 0 1 0-4h4a3 3 0 0 0 3-3"/><circle cx="7" cy="10" r="1"/><circle cx="10" cy="6" r="1"/><circle cx="15" cy="7" r="1"/></svg></button>`);
  const themeOptions=content.themes.map(t=>`<button class="theme-option ${e(t.id)}-sample" data-theme-choice="${e(t.id)}" aria-pressed="${state.theme===t.id}"><span class="theme-miniature" aria-hidden="true"><i></i><i></i><i></i></span><strong>${e(t.name)}</strong><span>${e(t.description)}</span></button>`).join('');
  document.body.insertAdjacentHTML('beforeend',content.ui.overlays.replace('{{themes}}',themeOptions));
  $('#tasbeeh-grid').insertAdjacentHTML('beforebegin',content.ui.counterSettings.replace('{{target}}',String(Number(state.counterSetting.target)||33)));
  $('#tasbeeh').insertAdjacentHTML('beforebegin',`<section id="azkar" class="section container azkar-section"><div class="section-heading"><div><p class="eyebrow">ذكرٌ في أوقات يومك</p><h2>أذكار يومك</h2><p>ألفاظ مأثورة ومراجعها، مع حفظ تقدّمك على هاتفك.</p></div>${icon('sun',34)}</div><div class="azkar-groups">${content.azkar.groups.map(g=>`<article class="azkar-group"><span class="azkar-symbol" aria-hidden="true">${icon(g.icon,28)}</span><h3>${e(g.title)}</h3><p>${e(g.description)}</p><p id="status-${e(g.id)}" class="small"></p><button class="button primary" data-open-wird="${e(g.id)}">ابدأ ${e(g.title)}</button></article>`).join('')}</div><p class="azkar-note small">${e(content.azkar.note)} <a href="https://tanzil.net" target="_blank" rel="noopener noreferrer">النصوص القرآنية من تنزيل</a>.</p></section>`);
  if(content.footerDua)$('.site-footer').insertAdjacentHTML('beforeend',`<p class="anonymous-dua">${e(content.footerDua)}</p>`);
  const target=counterTarget(state.counterSetting);
  $('#count-mode').value=target===null?'free':target===33||target===100?String(target):'custom';
  $('#custom-count-box').hidden=$('#count-mode').value!=='custom';

  const group=()=>content.azkar.groups.find(g=>g.id===currentGroup);
  const items=()=>group().items.map(id=>content.azkar.entries[id]);
  function sessionFor(g) {
    const date=localDay();let session=state.azkar[g.id];
    if(!session || session.day!==date || !session.id || !session.counts) {
      session=createSession(g.items.map(id=>content.azkar.entries[id]),date,uid());state.azkar[g.id]=session;save();
    }
    return session;
  }
  function statuses() {
    for(const g of content.azkar.groups) {
      const s=state.azkar[g.id],node=$('#status-'+g.id);
      if(!s || s.day!==localDay()){node.textContent='';$(`[data-open-wird="${g.id}"]`).textContent='ابدأ '+g.title;continue;}
      const p=progress(g.items.map(id=>content.azkar.entries[id]),s);
      node.textContent=p.complete?'تمّ الورد · '+time(s.completedAt):`أكملت ${number(p.done)} من ${number(g.items.length)} أذكار`;
      const button=$(`[data-open-wird="${g.id}"]`);
      button.textContent=p.complete?'عرض الورد المكتمل':p.read?'أكمل '+g.title:'ابدأ '+g.title;
    }
  }
  function openWird(id) {
    if(!content.azkar.groups.some(g=>g.id===id))return;
    currentGroup=id;sessionFor(group());renderWird();
    if(!$('#wird-dialog').open)$('#wird-dialog').showModal();
    document.body.style.overflow='hidden';
  }
  function renderWird() {
    const g=group(),list=items(),s=sessionFor(g),p=progress(list,s);
    const item=list[Math.max(0,Math.min(list.length-1,s.index))],count=s.counts[item.id]||0;
    const finished=p.complete;
    $('#wird-root').innerHTML=`<header class="wird-header"><div class="wird-heading"><div><p class="small">${finished?'ورد مكتمل':'على مهل، ومن القلب'}</p><h2 id="wird-title">${e(g.title)}</h2></div><button class="icon-button" data-close="wird-dialog" aria-label="إغلاق الأذكار">${icon('close')}</button></div><progress max="${p.total}" value="${p.read}" aria-label="تقدّم ${e(g.title)}"></progress><p class="small" role="status">${number(p.done)} من ${number(list.length)} أذكار مكتملة</p></header>
      <div class="wird-content">${finished?`<div class="wird-finished"><span class="complete-circle">${icon('check',66)}</span><h3>خلّصت الورد</h3><p>تمّت ${e(g.title)} · تقبّل الله</p><p class="small">وقت الختام ${time(s.completedAt)}</p><button class="button primary" data-extra="reopen-completion">الدعاء بعد الورد</button><button class="button secondary" data-extra="restart-question">${g.id==='prayer'?'ابدأ بعد صلاة أخرى':'ابدأ جلسة جديدة'}</button><button class="text-button" data-extra="wird-undo" ${s.history.length?'':'disabled'}>تراجع عن آخر عدّ</button></div>`:
      `<div class="wird-item-picker"><label for="wird-item">الذكر</label><select id="wird-item">${list.map((x,i)=>`<option value="${i}" ${s.index===i?'selected':''}>${number(i+1)}. ${e(x.title)}${s.counts[x.id]>=x.target?' · تمّ':''}</option>`).join('')}</select></div><article class="wird-reading-card"><p class="eyebrow">${e(item.title)}</p>${item.prelude?`<p class="wird-prelude">${e(item.prelude)}</p>`:''}<p class="wird-text ${item.kind==='quran'?'quran-quote':''}">${e(item.text)}</p><a class="wird-reference" href="${e(item.source.url)}" target="_blank" rel="noopener noreferrer">${e(item.source.title)}</a>${item.source.note?`<p class="small">${e(item.source.note)}</p>`:''}<p class="wird-repetition">العدد: ${number(item.target)} ${item.target>=3&&item.target<=10?'مرات':'مرة'}</p></article>`}</div>
      ${!finished?`<footer class="wird-controls"><button class="icon-button" data-extra="wird-undo" aria-label="تراجع عن آخر عدّ" ${s.history.length?'':'disabled'}>${icon('undo')}</button><button class="button primary wird-count-button" data-extra="wird-count" ${count>=item.target?'disabled':''}><span>${count>=item.target?'تمّ هذا الذكر':'قرأتُ الذكر'}</span><b dir="ltr">${number(count)} / ${number(item.target)}</b></button><button class="button secondary" data-extra="wird-next">الذكر التالي</button></footer>`:''}`;
    statuses();
  }
  function addActivity(details) {
    const activity={id:uid(),completedAt:new Date().toISOString(),acknowledged:[],...details};
    state.activities.push(activity);state.activities=state.activities.slice(-100);save();return activity;
  }
  function completion(activity) {
    activeCompletion=activity;
    duaIndex=nextDuaIndex(state.lastDuaIndex,content.closingDuas.length);
    state.lastDuaIndex=duaIndex;activity.popupShown=true;save();renderCompletion();
    if(!$('#completion-dialog').open)$('#completion-dialog').showModal();
  }
  function renderCompletion() {
    const dua=content.closingDuas[duaIndex],a=activeCompletion;
    $('#completion-root').innerHTML=`<div class="completion-top"><span class="completion-symbol">${icon(a.type==='quran'?'book':'sun',25)}</span><button class="icon-button" data-close="completion-dialog" aria-label="إغلاق كارت الدعاء">${icon('close',20)}</button></div><h2 id="completion-title">${e(a.title)}</h2><p class="completion-meta">${time(a.completedAt)} · ${a.type==='quran'?'حُفظت علامة صفحة '+number(a.page):'اكتمل '+number(a.itemCount)+' من '+number(a.itemCount)}</p><div class="completion-prayer"><p class="closing-dua-text">${e(dua.text)}</p><a href="${e(dua.source.url)}" target="_blank" rel="noopener noreferrer">${e(dua.source.title)}</a><span class="dua-position">دعاء ${number(duaIndex+1)} من ${number(content.closingDuas.length)}</span></div><p class="closing-note">دعاء اختياري؛ ليس صيغة مخصوصة لختام الأذكار أو التلاوة.</p><div class="completion-actions"><button class="button primary" data-extra="ameen">آمين</button><button class="button secondary" data-extra="another-dua">دعاء تاني</button></div>`;
  }
  function finishQuran(page) {
    const already=state.activities.at(-1);
    if($('#completion-dialog').open)return;
    if(already?.type==='quran' && already.page===page && Date.now()-Date.parse(already.completedAt)<1500)return;
    const status=$('#reader-session-status');if(status){status.hidden=false;status.innerHTML=`${icon('check',20)} تمّ الورد · حُفظت علامة صفحة ${number(page)}<progress value="1" max="1" aria-label="ورد القراءة مكتمل"></progress>`;}
    completion(addActivity({type:'quran',title:'تمّ وردك من القرآن',page}));
  }
  function countWird() {
    const g=group(),s=sessionFor(g),complete=countItem(items(),s);
    save();renderWird();$('#wird-root [data-extra="wird-count"]')?.focus({preventScroll:true});
    if(state.vibrate && navigator.vibrate)navigator.vibrate(12);
    if(complete) {
      const a=addActivity({type:'azkar',groupId:g.id,sessionId:s.id,title:'تمّت '+g.title,itemCount:g.items.length,completedAt:s.completedAt});
      s.completionId=a.id;save();completion(a);
    }
  }
  function restartQuestion() {
    const node=$('.wird-finished');if(!node)return;
    if($('.restart-confirm',node))return;
    node.insertAdjacentHTML('beforeend',content.ui.restartConfirmation);
  }
  function restart() {state.azkar[currentGroup]=createSession(items(),localDay(),uid());save();renderWird();}
  function applyTarget() {
    const value=Number($('#custom-target').value);
    if(!Number.isInteger(value)||value<1||value>10000){toast('اختر عددًا صحيحًا بين ١ و١٠٠٠٠');$('#custom-target').focus();return;}
    state.counterSetting={mode:'target',target:value};save();redrawCounters();toast('حُفظ هدف العدّ');
  }
  $('#count-mode').addEventListener('change',event=>{
    const mode=event.target.value;$('#custom-count-box').hidden=mode!=='custom';
    if(mode==='custom'){$('#custom-target').focus();return;}
    state.counterSetting={mode:mode==='free'?'free':'target',target:mode==='free'?33:Number(mode)};
    save();redrawCounters();
  });
  $('#custom-target').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();applyTarget();}});
  document.addEventListener('change',event=>{if(event.target.id==='wird-item'){state.azkar[currentGroup].index=Number(event.target.value);save();renderWird();}});
  document.addEventListener('click',event=>{
    const b=event.target.closest('[data-extra],[data-open-wird],[data-theme-choice],[data-undo-count]');if(!b)return;
    if(b.dataset.openWird)return openWird(b.dataset.openWird);
    if(b.dataset.themeChoice){theme(b.dataset.themeChoice);toast('حُفظ اختيار التصميم');return;}
    if(b.dataset.undoCount){if(undoCounter(state,key()+b.dataset.undoCount)){save();redrawCounters(b.dataset.undoCount);}return;}
    const actions={
      theme:()=>$('#theme-dialog').showModal(), 'target-apply':applyTarget,
      'wird-count':countWird,
      'wird-next':()=>{const s=state.azkar[currentGroup];s.index=(s.index+1)%items().length;save();renderWird();},
      'wird-undo':()=>{const s=state.azkar[currentGroup];if(undoItem(s)){save();renderWird();}},
      'reopen-completion':()=>{const s=sessionFor(group());const a=state.activities.find(x=>x.id===s.completionId);if(a)completion(a);},
      'restart-question':restartQuestion,restart,'restart-cancel':()=>$('.restart-confirm')?.remove(),
      'another-dua':()=>{duaIndex=(duaIndex+1)%content.closingDuas.length;state.lastDuaIndex=duaIndex;save();renderCompletion();$('#completion-root [data-extra="another-dua"]').focus();},
      ameen:()=>{if(!activeCompletion)return;acknowledge(activeCompletion,content.closingDuas[duaIndex].id,new Date().toISOString());save();$('#completion-dialog').close();toast('حُفظ التأمين على الدعاء على هذا الجهاز');},
      'reader-finish':()=>{const page=bridge.finishReading();if(page)finishQuran(page);}
    };
    actions[b.dataset.extra]?.();
  });
  $('#wird-dialog').addEventListener('close',()=>{if(!$('#reader-dialog').open)document.body.style.overflow='';statuses();});
  function attachReader() {
    if($('#reader-finish'))return;
    $('.reader-top').insertAdjacentHTML('beforeend',`<div class="reader-session-tools"><button id="reader-finish" class="button primary reader-finish" data-extra="reader-finish">${icon('bookmark',18)}إنهاء الورد وحفظ العلامة</button><p id="reader-session-status" class="small reader-session-status" role="status" hidden></p></div>`);
  }
  statuses();
  return {attachReader,finishQuran};
}
