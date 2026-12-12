const frame=document.querySelector('#phone'),select=document.querySelector('#width');
select.addEventListener('change',()=>frame.style.width=select.value+'px');
document.querySelector('#height').addEventListener('change',event=>frame.style.height=event.target.value+'px');
document.querySelector('#check').addEventListener('click',async()=>{
 const results=[];document.querySelector('#status').textContent='جارٍ الفحص…';
 for(const width of [320,360,375,390,414,430,480,540,641,768,820,1024,1280]){
  frame.style.width=width+'px';
  const doc=frame.contentDocument;
  const small=[...doc.querySelectorAll('button')].filter(b=>{
   const r=b.getBoundingClientRect();return r.width>1&&r.height>1&&!b.classList.contains('sr-only')&&(r.width<47.9||r.height<47.9);
  }).map(b=>({label:b.getAttribute('aria-label')||b.textContent.trim(),w:b.getBoundingClientRect().width,h:b.getBoundingClientRect().height}));
  const dialogOverflow=[...doc.querySelectorAll('dialog[open]')].filter(x=>x.scrollWidth>x.clientWidth).map(x=>x.id);
  const navSmall=[...doc.querySelectorAll('.mobile-nav a')].filter(x=>{const r=x.getBoundingClientRect();return r.width>0&&(r.width<47.9||r.height<47.9);}).length;
  results.push({width,height:Number(document.querySelector('#height').value),client:doc.documentElement.clientWidth,scroll:doc.documentElement.scrollWidth,small,navSmall,dialogOverflow,pass:doc.documentElement.scrollWidth<=doc.documentElement.clientWidth&&small.length===0&&!navSmall&&!dialogOverflow.length});
 }
 document.querySelector('#results').innerHTML=results.map(r=>`<tr><td>${r.width}</td><td>${r.client}</td><td>${r.scroll}</td><td>${r.small.length}</td><td>${r.pass?'ناجح':'يحتاج مراجعة'}</td></tr>`).join('');
 document.querySelector('#status').textContent=results.every(r=>r.pass)?'نجحت جميع المقاسات':'ظهرت ملاحظات في بعض المقاسات';
 document.querySelector('#results').dataset.report=JSON.stringify(results);
 frame.style.width=select.value+'px';
});
