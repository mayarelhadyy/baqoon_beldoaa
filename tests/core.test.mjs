import test from 'node:test';
import assert from 'node:assert/strict';
import {nextCount,parsePage,variantFor,createCalendar,normalizeSearch,escapeHTML} from '../core.js';
test('Counter completion, restart and invalid saved states',()=>{
 let count=0;for(let i=0;i<33;i++)count=nextCount(count);assert.equal(count,33);
 assert.equal(nextCount(33),0);assert.equal(nextCount(0),1);
 for(const bad of [-1,100,'3',null,NaN])assert.equal(nextCount(bad),1);
});
test('Arabic and Persian page digits; reject fractions, junk and out-of-range pages',()=>{
 assert.equal(parsePage('٦٠٤'),604);assert.equal(parsePage('۴۴۰'),440);assert.equal(parsePage('001'),1);
 for(const bad of ['0','٦٠٥','1.5','1abc','',null,undefined])assert.equal(parsePage(bad),null);
 assert.equal(normalizeSearch('إِبْرَاهِيم'),'ابراهيم');assert.equal(escapeHTML('<img>'),'&lt;img&gt;');
});
test('Gender selection never guesses a family role',()=>{
 assert.equal(variantFor(), 'all');assert.equal(variantFor({gender:'female'}),'female');assert.equal(variantFor({gender:'male'}),'male');
});
test('Calendar keeps local wall-clock time, adds recurrence and a real DISPLAY alarm',()=>{
 const now=new Date(2026,10,13,19,0,0);
 const file=createCalendar({time:'20:30',title:'دعاء لهم',message:'اللهم اغفر لهم وارحمهم',uid:'test',now});
 assert.match(file,/DTSTART:20261113T203000\r\n/);assert.match(file,/RRULE:FREQ=DAILY/);
 assert.match(file,/BEGIN:VALARM\r\nACTION:DISPLAY\r\nTRIGGER:PT0M/);
 assert.ok(!/DTSTART:.*Z/.test(file));
 for(const line of file.split('\r\n'))assert.ok(Buffer.byteLength(line)<=75);
});
test('Calendar advances past times and finds chosen days; rejects an empty weekly schedule',()=>{
 const file=createCalendar({time:'18:00',frequency:'weekly',days:['FR'],title:'دعاء',message:'دعاء',now:new Date(2026,10,13,19,0,0)});
 assert.match(file,/DTSTART:20261120T180000/);assert.match(file,/RRULE:FREQ=WEEKLY;BYDAY=FR/);
 assert.throws(()=>createCalendar({time:'19:00',frequency:'weekly',days:[],title:'دعاء',message:'',now:new Date()}));
 assert.throws(()=>createCalendar({time:'29:90',title:'دعاء',message:'',now:new Date()}));
});
test('ICS folds Arabic by UTF-8 bytes and escapes property injection',()=>{
 const message='اللهم اغفر لهم وارحمهم '.repeat(30)+'\nBEGIN:VEVENT,;';
 const file=createCalendar({time:'20:00',title:'دعاء',message,now:new Date(2026,10,13)});
 for(const line of file.split('\r\n'))assert.ok(Buffer.byteLength(line)<=75);
 const unfolded=file.replace(/\r\n /g,'');
 assert.match(unfolded,/\\nBEGIN:VEVENT\\,\\;/);assert.equal((file.match(/\r\nBEGIN:VEVENT/g)||[]).length,1);
});
