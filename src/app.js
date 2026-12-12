import {escapeHTML as e, normalizeSearch, parsePage, variantFor, createCalendar} from './core.js?v=1.1.1';
import {counterValue,counterTarget,incrementCounter} from './practice.js';
import {mountFeatures} from './features.js';

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const number = n => new Intl.NumberFormat('ar-EG', {useGrouping:false}).format(n);
const STORE = 'baqoon:v1', MUSHAF_CACHE = 'baqoon-mushaf-v1';
const state = {scope:'all',counts:{},vibrate:false,page:1,bookmarks:[],reminder:{time:'20:00',frequency:'daily',days:['FR'],person:'all'}};
try { Object.assign(state, JSON.parse(localStorage.getItem(STORE) || '{}')); } catch { /* Memory mode remains usable. */ }
if (!state.counts || typeof state.counts !== 'object' || Array.isArray(state.counts)) state.counts = {};
if (!Array.isArray(state.bookmarks)) state.bookmarks = [];
if (!state.reminder || typeof state.reminder !== 'object') state.reminder = {time:'20:00',frequency:'daily',days:['FR'],person:'all'};
state.page = parsePage(state.page) || 1;
state.bookmarks = state.bookmarks.map(p => parsePage(p)).filter(Boolean).slice(0, 60);
let extras, content, installPrompt, toastTimer, storageWarned = false, downloadActive = false, downloadCancelled = false;
let readerPage = state.page, zoom = 100, indexMode = 'surahs', pageLoading = false;
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const paths = {
  sun:'M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
  moon:'M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z',
  prayer:'M4 21V9l8-6 8 6v12M9 21v-8h6v8M2 21h20',
  undo:'M9 5 4 10l5 5M4 10h9a6 6 0 0 1 6 6v3',
  home:'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
  book:'M12 5v16M3 4c4-1 7 0 9 2 2-2 5-3 9-2v15c-4-1-7 0-9 2-2-2-5-3-9-2Z',
  bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
  share:'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm12 7a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8.6 10.5l6.8-4M8.6 13.5l6.8 4',
  copy:'M9 9h12v12H9ZM15 9V3H3v12h6',
  check:'m5 12 4 4 10-10',
  info:'M12 11v6m0-10v.2M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0Z',
  install:'M12 3v11m-5-4 5 5 5-5M4 15v6h16v-6',
  calendar:'M4 5h16v16H4ZM8 2v6m8-6v6M4 11h16',
  bookmark:'M6 3h12v18l-6-4-6 4Z',
  plus:'M12 5v14M5 12h14',
  minus:'M5 12h14',
  close:'m6 6 12 12M6 18 18 6',
  list:'M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1',
  heart:'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',
  tasbeeh:'M16 17a8 8 0 1 1 3-6M17 18l3 4m-2-5 4 3M7 6h.1M5 11h.1M7 16h.1M12 18h.1M15 5h.1',
  hands:'m3 20 4-1 4-5-1-2-3 2V7a2 2 0 0 0-4 0v8l2 3m16 2-4-1-4-5 1-2 3 2V7a2 2 0 0 1 4 0v8l-2 3',
  whatsapp:'M21 11.5a9 9 0 0 1-13.4 8L3 21l1.5-4.6A9 9 0 1 1 21 11.5ZM8 7c-2 3 3 8 6 8l2-2-3-2-1 1-2-2 1-1Z'
};
const icon = (name, size = 22) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.heart}"/></svg>`;
const safeURL = value => { try { const u = new URL(value, location.href); return ['https:', 'http:'].includes(u.protocol) ? e(u.href) : '#'; } catch { return '#'; } };
function toast(message) { const box = $('#toast'); box.textContent = message; box.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => box.classList.remove('show'), 4000); }
function save() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { if (!storageWarned) { storageWarned = true; toast('التخزين غير متاح في هذا المتصفح؛ العدادات ستعمل خلال هذه الزيارة.'); } } }
const person = () => content.people.find(p => p.id === state.scope);
const variant = () => variantFor(person());
const text = entry => entry.text[variant()] || entry.text.all;
const targetLabel = () => person()?.name || 'محمد وهنا ورباب ودعاء';
function currentCount(id) { return counterValue(state.counts[`${state.scope}:${id}`]); }
const pageURL = p => `${content.quran.pageDirectory}${String(p).padStart(3, '0')}${content.quran.extension}`;
const publicURL = () => { const u = new URL('.', location.href); u.search = ''; u.hash = ''; return u.href; };
function scopeButtons() { return [{id:'all', name:'للأربعة معًا'}, ...content.people].map(p => `<button class="chip ${state.scope === p.id ? 'active' : ''}" data-scope="${e(p.id)}" aria-pressed="${state.scope === p.id}">${e(p.name)}</button>`).join(''); }
function referenceButton(entry) { return `<button class="card-source" data-source="${e(entry.id)}">${e(entry.source.title)}</button>`; }
function counterHTML(entry) {
  const n=currentCount(entry.id),target=counterTarget(state.counterSetting),done=target!==null&&n>=target;
  const hasUndo=state.undoCounts?.[`${state.scope}:${entry.id}`]?.length;
  return `<article class="dhikr-card"><span class="card-type">${entry.kind==='dua'?'دعاء':'ذكر الله'}</span><button class="counter-button ${done?'completed':''}" data-count="${e(entry.id)}" aria-label="${e(text(entry))}، ${number(n)}${target===null?'، عد مفتوح':' من '+number(target)}${done?'، اضغط لبدء دورة جديدة':''}"><svg class="ring" viewBox="0 0 100 100" aria-hidden="true"><circle class="ring-base" cx="50" cy="50" r="46"/><circle class="ring-progress" cx="50" cy="50" r="46" pathLength="100" style="stroke-dashoffset:${target===null?100:100-Math.min(1,n/target)*100}"/></svg><span class="counter-text">${e(text(entry))}</span><span class="counter-numbers" dir="ltr"><strong class="counter-number">${number(n)}</strong><span class="counter-total">${target===null?'عدّ مفتوح':'/ '+number(target)}</span></span><span class="counter-status">${done?'تمّ · ابدأ من جديد':'اضغط للعدّ'}</span></button><div class="dhikr-card-tools">${referenceButton(entry)}<button class="icon-button counter-undo" data-undo-count="${e(entry.id)}" aria-label="تراجع عن آخر ضغطة ${e(text(entry))}" ${hasUndo?'':'disabled'}>${icon('undo',19)}</button></div></article>`;
}
function redrawCounters(focusId) {
  $('#tasbeeh-grid').innerHTML=content.dhikr.map(counterHTML).join('');
  if(focusId){const undo=$(`[data-undo-count="${focusId}"]`);(undo?.disabled?$(`[data-count="${focusId}"]`):undo)?.focus({preventScroll:true});}
}
function duaCard(entry) {
  return `<article class="dua-card"><h3>${e(entry.title)}</h3><p>${e(text(entry))}</p><span class="small">${entry.kind === 'general' ? 'دعاء عام غير منسوب إلى حديث' : entry.kind === 'quoted' ? 'دعاء مأثور — مقتطف من النص' : 'من دعاء مأثور، مع تكييف الضمائر'}</span><div class="dua-card-tools">${entry.source.url ? `<a href="${safeURL(entry.source.url)}" target="_blank" rel="noopener noreferrer">${e(entry.source.title)}</a>` : '<span>دعاء عام</span>'}<button class="icon-button" data-copy-dua="${e(entry.id)}" aria-label="نسخ ${e(entry.title)}">${icon('copy',20)}</button></div></article>`;
}
function render() {
  if (!content.people.some(p => p.id === state.scope)) state.scope = 'all';
  const navigation = [['home','الرئيسية','home'],['azkar','الأذكار','sun'],['tasbeeh','المسبحة','tasbeeh'],['dua','الدعاء','hands'],['quran','المصحف','book'],['reminders','التذكير','bell']];
  const options = `<option value="all">للأربعة معًا</option>${content.people.map(p => `<option value="${e(p.id)}">${e(p.name)}</option>`).join('')}`;
  $('#app').innerHTML = `
    <header class="site-header"><div class="container header-inner"><a class="brand" href="#home" aria-label="${e(content.appName)}، الرئيسية"><span class="brand-symbol" aria-hidden="true">✺</span>${e(content.appName)}</a><nav class="desktop-nav" aria-label="القائمة الرئيسية">${navigation.map(([id,label]) => `<a href="#${id}" data-nav="${id}">${label}</a>`).join('')}</nav><div class="header-actions"><button class="icon-button share-header" data-action="share" aria-label="مشاركة التطبيق">${icon('share')}</button><button class="icon-button" data-action="about" aria-label="المصادر والخصوصية">${icon('info')}</button><button class="icon-button install-trigger" data-action="install" aria-label="تثبيت التطبيق على الهاتف">${icon('install')}</button><button class="button primary header-install install-trigger" data-action="install">ثبّت التطبيق</button></div></div></header>
    <main id="main"><section id="home" class="hero"><div class="container hero-grid"><div class="hero-copy"><p class="eyebrow">${e(content.hero.eyebrow)}</p><h1>${content.people.map(p => `<span>${e(p.name)}</span>`).join('')}</h1><p class="hero-sentiment">${e(content.hero.title)}</p><p class="hero-intro">${e(content.hero.intro)}</p><div class="row hero-buttons"><a class="button primary" href="#dua">${icon('hands',20)}ادعُ لهم</a><a class="button secondary" href="#tasbeeh">${icon('tasbeeh',20)}ابدأ الذكر</a></div><p class="istirjaa">${e(content.hero.istirjaa)}</p></div><figure class="photo-frame"><img src="${safeURL(content.photo)}" width="1440" height="1582" alt="${e(content.photoAlt)}" fetchpriority="high"><figcaption class="photo-caption">${icon('calendar',17)}${e(content.dateLabel)}</figcaption></figure></div><a class="hero-scroll" href="#tasbeeh">لحظات من الذكر والدعاء<span aria-hidden="true">│</span></a></section>
    <div class="invitation-strip"><div class="container">ذكرٌ يطمئن القلب<span class="dot" aria-hidden="true">✦</span>ودعوةٌ لمن نحب</div></div>
    <section id="tasbeeh" class="section container"><div class="section-heading"><div><p class="eyebrow">على مهل، ومن القلب</p><h2>اذكر الله وادعُ لهم</h2><p>كل ضغطة ترافق ذِكرك، وعدادك محفوظ على هاتفك.</p></div>${icon('tasbeeh',35)}</div><div class="scope-box"><span class="scope-label">اختر من تدعو له</span><div id="scope-buttons" class="scope-buttons" role="group" aria-label="اختيار من ندعو له">${scopeButtons()}</div></div><div id="tasbeeh-grid" class="tasbeeh-grid">${content.dhikr.map(counterHTML).join('')}</div><div class="tasbeeh-bottom"><label class="switch-label"><input id="vibration" type="checkbox" ${state.vibrate ? 'checked' : ''} ${!navigator.vibrate ? 'disabled' : ''}>اهتزاز خفيف ${!navigator.vibrate ? '(غير متاح على هذا الجهاز)' : ''}</label><button class="text-button" data-action="reset">تصفير العدادات</button></div><p class="count-note">${e(content.counterNote)}</p></section>
    <section id="dua" class="dua-section"><div class="container dua-layout"><p class="eyebrow">لا تنسوهم من صالح دعائكم</p><h2>${icon('hands',30)} اللهم ارحم <span class="dua-target" id="dua-target">${e(targetLabel())}</span></h2><p id="long-dua" class="long-dua">${e(content.longDua[variant()])}</p><p class="dua-reference">جُمعت هذه الصيغة من دعاء صحيح مسلم (٩٦٣ و٩٢٠)، مع تكييف الضمائر؛ ليست نقلًا حرفيًا لحديث واحد.</p><div class="dua-actions"><button class="button gold-button" data-action="copy-long">${icon('copy',19)}نسخ الدعاء</button><button class="button light-outline" data-action="share-long">${icon('share',19)}مشاركة الدعاء</button></div><details class="dua-more"><summary>أدعية أخرى ومصادرها</summary><div id="dua-cards" class="dua-cards">${content.duas.map(duaCard).join('')}</div></details></div></section>
    <section id="quran" class="section container"><div class="section-heading"><div><p class="eyebrow">طمأنينة بين دفّتي المصحف</p><h2>القرآن الكريم</h2><p>المصحف كاملًا، بالرسم وترتيب الصفحات كما في النسخة المصوّرة.</p></div>${icon('book',35)}</div><div class="quran-card"><button class="quran-preview" data-page="1" aria-label="افتح سورة الفاتحة في المصحف"><img src="${pageURL(1)}" width="622" height="917" alt="صفحة سورة الفاتحة من المصحف المصور" loading="lazy"></button><div class="quran-details"><h3>${e(content.quran.edition)}</h3><p>١١٤ سورة · ٣٠ جزءًا · ٦٠٤ صفحات<br>موضع قراءتك يُحفظ تلقائيًا على هذا الهاتف.</p><div class="row"><button class="button primary" data-action="continue">${icon('book',20)}<span id="continue-label">${state.page > 1 ? 'أكمل من صفحة ' + number(state.page) : 'افتح المصحف'}</span></button><button class="button secondary" data-action="index">فهرس السور</button></div><div class="quick-surahs">${content.quran.quickSurahs.map(id => { const s = content.quran.surahs.find(s => s.id === id); return `<button class="surah-button" data-page="${s.start_page}">سورة ${e(s.name)}<small>${number(s.ayas)} آية · صفحة ${number(s.start_page)}</small></button>`; }).join('')}</div><p class="small quran-source">${e(content.quran.note)}<br>المصدر: <a href="${safeURL(content.quran.sourceUrl)}" target="_blank" rel="noopener noreferrer">${e(content.quran.sourceTitle)}</a></p></div></div><div class="offline-card"><div><h3>${icon('install',21)} المصحف معك دون إنترنت</h3><p class="small">الفاتحة ويس تُحفظان مع التطبيق بعد اكتمال تجهيزه. نزّل بقية الصفحات مرة واحدة للقراءة الكاملة دون اتصال.</p><p class="small" id="download-summary"></p></div><button id="download-mushaf" class="button secondary" data-action="download">تنزيل المصحف كاملًا</button><div id="download-progress" class="progress-wrap" hidden><progress id="mushaf-progress" max="604" value="0" aria-label="تقدم تنزيل المصحف"></progress><p id="download-label" class="small" aria-live="polite"></p></div></div></section>
    <section id="reminders" class="section container reminder-section"><div class="reminder-card"><div class="reminder-copy"><div class="reminder-illustration">${icon('bell',34)}</div><p class="eyebrow">اجعل لهم دعوةً في يومك</p><h2>${e(content.reminder.title)}</h2><p>${e(content.reminder.description)}</p><p class="small" style="margin-top:14px">لا تحتاج إلى حساب. يمكنك تعديل الموعد أو إلغاء التكرار لاحقًا من التقويم.</p></div><form id="reminder-form" class="reminder-form"><div class="form-row"><div class="form-field"><label for="reminder-time">وقت التذكير</label><input id="reminder-time" name="time" type="time" value="${e(state.reminder.time || content.reminder.defaultTime)}" required></div><div class="form-field"><label for="reminder-frequency">التكرار</label><select id="reminder-frequency" name="frequency"><option value="daily">كل يوم</option><option value="weekly">أيام أختارها</option></select></div><div class="form-field full"><label for="reminder-person">الدعاء لمن؟</label><select id="reminder-person" name="person">${options}</select></div></div><div id="weekday-box" hidden><p style="margin-top:15px">اختر الأيام</p><div class="weekdays">${[['SA','السبت'],['SU','الأحد'],['MO','الاثنين'],['TU','الثلاثاء'],['WE','الأربعاء'],['TH','الخميس'],['FR','الجمعة']].map(([id,label]) => `<label class="day-label"><input type="checkbox" name="day" value="${id}" ${(state.reminder.days || ['FR']).includes(id) ? 'checked' : ''}>${label}</label>`).join('')}</div></div><button class="button primary" type="submit">${icon('calendar',20)}أضف إلى تقويم الهاتف</button><p class="reminder-help">بالتوقيت المحلي لهاتفك. بعد تنزيل الملف، افتحه وأضف الحدث إلى التقويم. ظهور التنبيه يعتمد على سماحك بإشعارات التقويم وإعدادات الجهاز.</p></form></div></section>
    <section class="container" id="installation"><div class="install-banner"><div><h3>${icon('install',22)} قريب منك، على شاشة هاتفك</h3><p class="small">افتحه مثل أي تطبيق، وارجع إلى عدّاداتك وقراءتك بسهولة.</p></div><button class="button primary" data-action="install">طريقة تثبيت التطبيق</button></div><p id="offline-status" class="offline-pill" role="status">${icon('info',16)}جارٍ تجهيز الاستخدام دون إنترنت…</p></section>
    <section id="share" class="section share-section container"><div class="share-card"><span class="brand-symbol" aria-hidden="true">✺</span><h2>دعوةٌ تصل من قلب إلى قلب</h2><p>شارك الرابط مع من يحبّهم، ليذكرهم بدعوة.</p><div class="row"><a class="button primary" href="https://wa.me/?text=${encodeURIComponent(content.shareText + '\n' + publicURL())}" target="_blank" rel="noopener noreferrer">${icon('whatsapp',20)}مشاركة واتساب</a><button class="button secondary" data-action="share">${icon('share',20)}مشاركة الرابط</button></div></div></section>
    </main><footer class="site-footer">${e(content.footer)}</footer><nav class="mobile-nav" aria-label="التنقل على الهاتف">${navigation.map(([id,label,i]) => `<a href="#${id}" data-nav="${id}">${icon(i,21)}<span>${label}</span></a>`).join('')}</nav>`;
  $('#reminder-frequency').value = state.reminder.frequency === 'weekly' ? 'weekly' : 'daily';
  $('#weekday-box').hidden = $('#reminder-frequency').value !== 'weekly';
  $('#reminder-person').value = content.people.some(p => p.id === state.reminder.person) ? state.reminder.person : 'all';
  document.title = content.appName;
  $('#startup').remove();
  if (isStandalone()) $$('.install-trigger').forEach(b => b.hidden = true);
  extras=mountFeatures({state,content,save,toast,icon,e,number,redrawCounters,finishReading});
  setupEvents(); updateNav(); startServiceWorker();
}

function selectScope(id) {
  if (id !== 'all' && !content.people.some(p => p.id === id)) return;
  state.scope = id; save();
  $('#scope-buttons').innerHTML = scopeButtons();
  $('#tasbeeh-grid').innerHTML = content.dhikr.map(counterHTML).join('');
  $('#dua-target').textContent = targetLabel();
  $('#long-dua').textContent = content.longDua[variant()];
  $('#dua-cards').innerHTML = content.duas.map(duaCard).join('');
  $(`[data-scope="${id}"]`)?.focus({preventScroll:true});
}
function count(button) {
  const id=button.dataset.count,entry=content.dhikr.find(v=>v.id===id);if(!entry)return;
  const n=incrementCounter(state,`${state.scope}:${id}`),target=counterTarget(state.counterSetting),done=target!==null&&n>=target;save();
  $('.counter-number',button).textContent=number(n);
  $('.counter-status',button).textContent=done?'تمّ · ابدأ من جديد':'اضغط للعدّ';
  $('.ring-progress',button).style.strokeDashoffset=target===null?100:100-Math.min(1,n/target)*100;
  button.classList.toggle('completed',done);
  button.setAttribute('aria-label',`${text(entry)}، ${number(n)}${target===null?'، عد مفتوح':' من '+number(target)}${done?'، اضغط لبدء دورة جديدة':''}`);
  button.closest('.dhikr-card').querySelector('.counter-undo').disabled=false;
  if(state.vibrate&&navigator.vibrate)navigator.vibrate(done?[12,50,12]:12);
}
async function copy(value) {
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(value);
    else { const field = document.createElement('textarea'); field.value = value; field.setAttribute('readonly',''); field.style.position='fixed'; field.style.opacity='0'; document.body.append(field); field.select(); if (!document.execCommand('copy')) throw Error(); field.remove(); }
    toast('تم النسخ');
  } catch { showInfo('انسخ النص', `<p style="user-select:text">${e(value)}</p>`); }
}
async function share(value, withURL = false) {
  try { if (navigator.share) await navigator.share({title:content.appName,text:value,...(withURL ? {url:publicURL()} : {})}); else await copy(value + (withURL ? '\n' + publicURL() : '')); }
  catch (error) { if (error.name !== 'AbortError') await copy(value + (withURL ? '\n' + publicURL() : '')); }
}
function showInfo(title, html) { $('#info-title').textContent = title; $('#info-body').innerHTML = html; if (!$('#info-dialog').open) $('#info-dialog').showModal(); }
function sourceInfo(id) {
  const entry = content.dhikr.find(d => d.id === id);
  if (!entry) return;
  showInfo('مصدر الذكر والدعاء', `<p style="font-size:1.4rem">${e(text(entry))}</p><p>${e(entry.source.title)}</p>${entry.source.note ? `<p class="small">${e(entry.source.note)}</p>` : ''}<a class="button primary" href="${safeURL(entry.source.url)}" target="_blank" rel="noopener noreferrer">افتح المصدر</a><p class="small" style="margin-top:16px">${e(content.counterNote)}</p>`);
}
function about() {
  showInfo('المصادر والخصوصية', `<p>وفاءً لمحمد عمرو وهنا عمرو ورباب يوسف ودعاء يوسف، رحمهم الله.</p>${content.sources.map(s => `<div class="source-entry"><h3>${e(s.title)}</h3><a href="${safeURL(s.url)}" target="_blank" rel="noopener noreferrer">${e(s.label)}</a></div>`).join('')}${content.ui.privacy}<button class="button secondary" data-action="install" style="margin-top:20px">كيفية تثبيت التطبيق</button>`);
}
async function install() {
  if (isStandalone()) { toast('التطبيق مفتوح بالفعل من الشاشة الرئيسية'); return; }
  if (installPrompt) {
    try { await installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; return; } catch { installPrompt = null; }
  }
  installGuide(isIOS() ? 'ios' : /Android/i.test(navigator.userAgent) ? 'android' : 'desktop');
}
function installGuide(platform) {
  const guides = content.ui.installGuides;
  showInfo('ثبّت التطبيق على هاتفك', `<div class="row" role="group" aria-label="نوع الجهاز"><button class="chip ${platform==='ios'?'active':''}" data-guide="ios">آيفون وآيباد</button><button class="chip ${platform==='android'?'active':''}" data-guide="android">أندرويد</button><button class="chip ${platform==='desktop'?'active':''}" data-guide="desktop">كمبيوتر</button></div>${guides[platform]}${content.ui.installHelp}`);
}

function openReader(page = state.page, showIndex = false) {
  readerPage = parsePage(page) || 1; zoom = 100;
  $('#reader-root').innerHTML = content.ui.reader.replaceAll('{{expanded}}',String(showIndex)).replaceAll('{{indexHidden}}',showIndex?'':'hidden').replaceAll('{{sourceUrl}}',safeURL(content.quran.sourceUrl));
  if (!$('#reader-dialog').open) $('#reader-dialog').showModal();
  document.body.style.overflow = 'hidden';
  const image = $('#mushaf-image');
  image.addEventListener('load', () => { pageLoading = false; $('#page-error').hidden = true; image.hidden = false; state.page = readerPage; save(); $('#continue-label').textContent = 'أكمل من صفحة ' + number(readerPage); });
  image.addEventListener('error', () => { pageLoading = false; image.hidden = true; $('#page-error').hidden = false; });
  $('#surah-search').addEventListener('input', renderIndex);
  $('#page-jump').addEventListener('submit', event => { event.preventDefault(); const p = parsePage($('#page-number').value); if (p) loadPage(p); else toast('أدخل رقم صفحة بين ١ و٦٠٤'); });
  renderIndex(); loadPage(readerPage); extras?.attachReader();
}
function loadPage(page) {
  const p = parsePage(page); if (!p) return;
  if($('#reader-session-status'))$('#reader-session-status').hidden=true;
  readerPage = p; pageLoading = true;
  const onPage = content.quran.surahs.filter(s => s.start_page <= p && s.end_page >= p);
  $('#reader-surah').textContent = onPage.map(s=>s.name).join(' · ') + ' · صفحة ' + number(p);
  $('#page-number').value = number(p);
  $('#mushaf-image').alt = `صفحة ${number(p)} من مصحف المدينة برواية حفص`;
  $('#mushaf-image').hidden = false; $('#page-error').hidden = true;
  $('#mushaf-image').src = pageURL(p);
  $('#previous-page').disabled = p === 1; $('#next-page').disabled = p === content.quran.pageCount;
  updateBookmark(); $('#page-scroller').scrollTop = 0;
  $$('.index-item').forEach(b => b.classList.toggle('current', Number(b.dataset.page) === p));
}
function renderIndex() {
  if (!$('#index-list')) return;
  const query = normalizeSearch($('#surah-search').value);
  $$('.index-tabs .chip').forEach(b => b.classList.toggle('active',b.dataset.index === indexMode));
  $('#surah-search').hidden = indexMode !== 'surahs';
  let html = '';
  if (indexMode === 'surahs') html = content.quran.surahs.filter(s => normalizeSearch(s.name).includes(query)).map(s => `<button class="index-item" data-page="${s.start_page}"><span>${number(s.id)}. ${e(s.name)}</span><small>${number(s.start_page)}</small></button>`).join('');
  if (indexMode === 'juzs') html = content.quran.juzs.map(j => `<button class="index-item" data-page="${j.page}"><span>الجزء ${number(j.id)}</span><small>${number(j.page)}</small></button>`).join('');
  if (indexMode === 'marks') html = state.bookmarks.length ? [...state.bookmarks].sort((a,b)=>a-b).map(p=>`<button class="index-item" data-page="${p}"><span>صفحة ${number(p)}</span>${icon('bookmark',17)}</button>`).join('') : '<p class="small" style="padding:12px">لا توجد علامات بعد. افتح صفحة واضغط «علامة» لحفظها.</p>';
  $('#index-list').innerHTML = html || '<p class="small" style="padding:12px">لا توجد سورة بهذا الاسم.</p>';
}
function updateBookmark() { const active = state.bookmarks.includes(readerPage); $('#bookmark-button').classList.toggle('active', active); $('#bookmark-button').setAttribute('aria-pressed',String(active)); $('#bookmark-button').innerHTML = `${icon('bookmark',18)} ${active ? 'محفوظة' : 'علامة'}`; }
function bookmark() {
  if(!readerReady()){toast('انتظر اكتمال تحميل الصفحة قبل حفظ العلامة');return;}
  const active = state.bookmarks.includes(readerPage);
  if (active) state.bookmarks = state.bookmarks.filter(p => p !== readerPage);
  else { if (state.bookmarks.length >= 60) return toast('يمكن حفظ ٦٠ علامة. أزل علامة لإضافة أخرى.'); state.bookmarks.push(readerPage); }
  save(); updateBookmark(); if (indexMode === 'marks') renderIndex();
  if(active&&$('#reader-session-status'))$('#reader-session-status').hidden=true;
  if(!active)extras?.finishQuran(readerPage);
  toast(active ? 'أُزيلت العلامة' : 'حُفظت علامة الصفحة');
}
function readerReady() {
  const image=$('#mushaf-image');return !pageLoading&&image?.complete&&image.naturalWidth>0&&$('#page-error').hidden;
}
function finishReading() {
  if(!readerReady()){toast('انتظر اكتمال تحميل الصفحة قبل إنهاء الورد');return null;}
  if(!state.bookmarks.includes(readerPage)){
    if(state.bookmarks.length>=60){toast('أزل علامة قديمة لإضافة علامة جديدة');return null;}
    state.bookmarks.push(readerPage);
  }
  state.page=readerPage;save();updateBookmark();if(indexMode==='marks')renderIndex();return readerPage;
}
function setZoom(delta) {
  zoom = Math.max(100,Math.min(200,zoom+delta));
  $('#mushaf-image').classList.toggle('zoomed',zoom > 100);
  $('#mushaf-image').style.setProperty('--zoom-width',zoom+'%');
  $('#zoom-label').textContent = number(zoom)+'٪';
}

async function offerDownload() {
  if (downloadActive) { downloadCancelled = true; return; }
  if (!('caches' in window) || !isSecureContext) return toast('التنزيل دون إنترنت يحتاج فتح التطبيق عبر رابط آمن.');
  try {
    const response = await fetch('./public/mushaf-manifest.json'); if (!response.ok) throw Error();
    const manifest = await response.json();
    const estimate = await navigator.storage?.estimate?.();
    if (estimate && estimate.quota - estimate.usage < manifest.totalBytes * 1.15) return showInfo('مساحة التنزيل', '<p>المساحة المتاحة لا تكفي لتنزيل المصحف كاملًا. يمكنك القراءة بالإنترنت أو إخلاء مساحة ثم المحاولة.</p>');
    showInfo('تنزيل المصحف كاملًا', `<p>سيُحفظ المصحف بصفحاته الأصلية (٦٠٤ صفحات) على هذا الجهاز، بحجم يقارب <strong>${number(Math.ceil(manifest.totalBytes/1048576))} ميجابايت</strong>.</p><p class="small">استخدم اتصالًا مناسبًا، واترك التطبيق مفتوحًا حتى يكتمل التنزيل. الصفحات التي نُزّلت ستبقى محفوظة إذا أوقفت العملية.</p><button class="button primary" data-action="confirm-download">ابدأ التنزيل</button>`);
  } catch { toast('تعذر قراءة بيانات التنزيل. تحقق من الاتصال وأعد المحاولة.'); }
}
async function downloadMushaf() {
  $('#info-dialog').close();
  if (downloadActive) return;
  downloadActive = true; downloadCancelled = false;
  $('#download-progress').hidden = false; $('#download-mushaf').textContent = 'إيقاف التنزيل';
  let complete = 0, failed = 0;
  try {
    const response = await fetch('./public/mushaf-manifest.json'); if (!response.ok) throw Error();
    const manifest = await response.json(); const cache = await caches.open(MUSHAF_CACHE);
    const queue = manifest.pages.slice();
    const worker = async () => {
      while (queue.length && !downloadCancelled) {
        const item = queue.shift(); const url = new URL('./public/'+item.file,location.href).href;
        try {
          if (!(await cache.match(url))) {
            const page = await fetch(url); if (!page.ok) throw Error();
            const bytes = await page.clone().arrayBuffer();
            if (crypto.subtle) {
              const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');
              if (digest !== item.sha256) throw Error('Integrity');
            }
            await cache.put(url,page);
          }
          complete++;
        } catch { failed++; }
        $('#mushaf-progress').value = complete;
        $('#download-label').textContent = `${number(complete)} من ٦٠٤ صفحات${failed ? ' · تعذر تنزيل '+number(failed)+' صفحات' : ''}`;
      }
    };
    await Promise.all([worker(),worker(),worker()]);
    if (complete === 604) { $('#download-summary').textContent = 'المصحف كاملًا محفوظ على هذا الجهاز دون إنترنت.'; toast('اكتمل تنزيل المصحف كاملًا'); }
    else if (downloadCancelled) toast('توقف التنزيل. يمكنك استكماله لاحقًا.');
    else toast('لم يكتمل تنزيل بعض الصفحات. اضغط للتنزيل مرة أخرى واستكمال الناقص.');
  } catch { toast('تعذر إكمال التنزيل. تحقق من الاتصال والمساحة المتاحة.'); }
  finally { downloadActive = false; $('#download-mushaf').textContent = complete === 604 ? 'التحقق من التنزيل' : 'استكمال تنزيل المصحف'; }
}

function submitReminder(event) {
  event.preventDefault();
  const form = new FormData(event.target);
  const pref = {time:String(form.get('time')),frequency:String(form.get('frequency')),days:form.getAll('day'),person:String(form.get('person'))};
  const chosen = content.people.find(p=>p.id === pref.person);
  const title = chosen ? 'دعوة لـ'+chosen.name : 'دعاء لمحمد وهنا ورباب ودعاء';
  const message = chosen ? `اللهم اغفر لـ${chosen.name} ${chosen.gender === 'female' ? 'وارحمها' : 'وارحمه'}.` : content.reminder.messageAll;
  try {
    const calendar = createCalendar({...pref,title,message:message+'\n'+publicURL(),uid:'baqoon-'+(pref.person || 'all')});
    const blob = new Blob([calendar],{type:'text/calendar;charset=utf-8'});
    const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href=url; link.download='baqoon-reminder.ics'; document.body.append(link); link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(url),60000);
    state.reminder = pref; save();
    showInfo('أضف التذكير إلى التقويم', content.ui.calendarHelp);
  } catch(error) { toast(error.message || 'تعذر إنشاء ملف التذكير'); }
}
const actions = {
  share:()=>share(content.shareText,true), about, install, reset:()=>$('#confirm-dialog').showModal(),
  'copy-long':()=>copy(content.longDua[variant()]), 'share-long':()=>share(content.longDua[variant()],true),
  continue:()=>openReader(state.page),index:()=>openReader(state.page,true),
  download:offerDownload,'confirm-download':downloadMushaf,
  'toggle-index':()=>{ const panel = $('#reader-index'); panel.hidden=!panel.hidden; $('[data-action="toggle-index"]').setAttribute('aria-expanded',String(!panel.hidden)); },
  bookmark,'zoom-in':()=>setZoom(25),'zoom-out':()=>setZoom(-25),
  'next-page':()=>loadPage(readerPage+1),'previous-page':()=>loadPage(readerPage-1),'retry-page':()=>loadPage(readerPage)
};
function setupEvents() {
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-action],[data-count],[data-scope],[data-source],[data-copy-dua],[data-close],[data-page],[data-guide],[data-index]');
    if (!button) return;
    if (button.dataset.close) { $('#'+button.dataset.close).close(); return; }
    if (button.dataset.count) return count(button);
    if (button.dataset.scope) return selectScope(button.dataset.scope);
    if (button.dataset.source) return sourceInfo(button.dataset.source);
    if (button.dataset.copyDua) return copy(text(content.duas.find(d=>d.id===button.dataset.copyDua)));
    if (button.dataset.guide) return installGuide(button.dataset.guide);
    if (button.dataset.index) { indexMode=button.dataset.index; return renderIndex(); }
    if (button.dataset.page) {
      const p=Number(button.dataset.page);
      if ($('#reader-dialog').open) { loadPage(p); if (innerWidth<=640) { $('#reader-index').hidden=true; $('[data-action="toggle-index"]').setAttribute('aria-expanded','false'); } }
      else openReader(p);
      return;
    }
    actions[button.dataset.action]?.();
  });
  $('#vibration').addEventListener('change', event=>{state.vibrate=event.target.checked;save();});
  $('#confirm-reset').addEventListener('click', ()=>{content.dhikr.forEach(d=>{state.counts[`${state.scope}:${d.id}`]=0;if(state.undoCounts)delete state.undoCounts[`${state.scope}:${d.id}`];});save();$('#tasbeeh-grid').innerHTML=content.dhikr.map(counterHTML).join('');$('#confirm-dialog').close();toast('صُفّرت عدادات الاختيار الحالي');});
  $('#reminder-frequency').addEventListener('change',event=>$('#weekday-box').hidden=event.target.value!=='weekly');
  $('#reminder-form').addEventListener('submit',submitReminder);
  $('#reader-dialog').addEventListener('close',()=>{document.body.style.overflow='';});
  document.addEventListener('keydown',event=>{
    if (!$('#reader-dialog').open || $('#completion-dialog')?.open || $('#info-dialog').open || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (event.key==='ArrowLeft') {event.preventDefault();loadPage(readerPage+1);}
    if (event.key==='ArrowRight') {event.preventDefault();loadPage(readerPage-1);}
  });
  let frame; addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(()=>{updateNav();frame=null;});},{passive:true});
  addEventListener('storage',event=>{if(event.key===STORE){try{const incoming=JSON.parse(event.newValue||'{}');if(incoming.counts&&typeof incoming.counts==='object'){state.counts=incoming.counts;$('#tasbeeh-grid').innerHTML=content.dhikr.map(counterHTML).join('');}}catch{}}});
  addEventListener('online',()=>toast('عاد الاتصال بالإنترنت'));
  addEventListener('offline',()=>toast('أنت دون اتصال. المحتوى المحفوظ متاح.'));
  const deepPage=parsePage(new URLSearchParams(location.search).get('page'));
  if(deepPage)openReader(deepPage);
}
function updateNav() {
  let current='home';
  for(const id of ['home','azkar','tasbeeh','dua','quran','reminders']) if($('#'+id).getBoundingClientRect().top <= innerHeight*.35)current=id;
  $$('[data-nav]').forEach(a=>{a.classList.toggle('active',a.dataset.nav===current);if(a.dataset.nav===current)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});
}
async function startServiceWorker() {
  if(!('serviceWorker'in navigator)||!isSecureContext){$('#offline-status').textContent='الاستخدام دون إنترنت يحتاج رابطًا آمنًا ومتصفحًا يدعم تثبيت التطبيق.';return;}
  try{
    const registration=await navigator.serviceWorker.register('./sw.js');
    await navigator.serviceWorker.ready;
    $('#offline-status').innerHTML=icon('check',16)+'التسبيح والأدعية جاهزان دون إنترنت';
    registration.addEventListener('updatefound',()=>{const worker=registration.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)toast('تحديث جديد جاهز؛ سيظهر عند فتح التطبيق من جديد.');});});
    if('caches'in window){const cache=await caches.open(MUSHAF_CACHE);if((await cache.keys()).length>=604)$('#download-summary').textContent='المصحف كاملًا محفوظ على هذا الجهاز دون إنترنت.';}
  }catch{$('#offline-status').textContent='لم يكتمل تجهيز العمل دون إنترنت. أعد فتح التطبيق أثناء الاتصال.';}
}
addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;});
addEventListener('appinstalled',()=>{installPrompt=null;$$('.install-trigger').forEach(b=>b.hidden=true);toast('تم تثبيت التطبيق');});
matchMedia('(display-mode: standalone)').addEventListener?.('change',()=>{if(isStandalone())$$('.install-trigger').forEach(b=>b.hidden=true);});
try{
  const response=await fetch('./content.json',{cache:'no-cache'});if(!response.ok)throw Error();
  content=await response.json();
  if(!Array.isArray(content.people)||!content.people.length||!Array.isArray(content.dhikr)||!content.quran?.surahs)throw Error();
  render();
}catch{
  $('#startup').innerHTML='<p>تعذر تحميل التطبيق.</p><p style="font-size:1.1rem">تأكد من الاتصال وأعد فتح الرابط.</p><button class="button primary" id="startup-retry">أعد المحاولة</button>';
  $('#startup-retry').addEventListener('click',()=>location.reload());
}
