// Small, dependency-free helpers shared by the app and meaningful checks.
export function nextCount(count, target = 33) {
  const n = Number.isInteger(count) && count >= 0 && count <= target ? count : 0;
  return n === target ? 0 : n + 1;
}
export function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
export function normalizeSearch(value) {
  return String(value).replace(/[\u064b-\u065f\u0670]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').trim();
}
export function parsePage(value, maximum = 604) {
  const western = String(value).replace(/[٠-٩۰-۹]/g, c => String(c.charCodeAt(0) - (c <= '٩' ? 0x660 : 0x6f0)));
  if (!/^\d+$/.test(western.trim())) return null;
  const n = Number(western);
  return Number.isInteger(n) && n >= 1 && n <= maximum ? n : null;
}
export function variantFor(person) { return !person ? 'all' : person.gender === 'female' ? 'female' : 'male'; }
const dayCodes = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const pad = n => String(n).padStart(2, '0');
const stamp = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const icsEscape = s => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
function foldLine(line) {
  let out = '', length = 0;
  for (const character of line) {
    const bytes = new TextEncoder().encode(character).length;
    if (length + bytes > 75) { out += '\r\n '; length = 1; }
    out += character; length += bytes;
  }
  return out;
}
export function createCalendar({time, frequency = 'daily', days = [], title, message, uid, now = new Date()}) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw Error('وقت غير صحيح');
  const chosenDays = [...new Set(days)].filter(d => dayCodes.includes(d));
  if (frequency === 'weekly' && !chosenDays.length) throw Error('اختر يومًا واحدًا على الأقل');
  const [hours, minutes] = time.split(':').map(Number);
  const first = new Date(now);
  first.setHours(hours, minutes, 0, 0);
  if (first <= now) first.setDate(first.getDate() + 1);
  if (frequency === 'weekly') {
    while (!chosenDays.includes(dayCodes[first.getDay()])) first.setDate(first.getDate() + 1);
  }
  // Floating local time preserves the chosen wall-clock hour across DST.
  const rule = frequency === 'weekly' ? `FREQ=WEEKLY;BYDAY=${chosenDays.join(',')}` : 'FREQ=DAILY';
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Baqoon//Arabic Memorial//AR','CALSCALE:GREGORIAN','METHOD:PUBLISH','BEGIN:VEVENT',
    `UID:${icsEscape(uid || 'baqoon-reminder')}@baqoon.local`,`DTSTAMP:${now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')}`,
    `DTSTART:${stamp(first)}`,`DURATION:PT5M`,`RRULE:${rule}`,`SUMMARY:${icsEscape(title)}`,`DESCRIPTION:${icsEscape(message)}`,
    'BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:PT0M',`DESCRIPTION:${icsEscape(message)}`,'END:VALARM','END:VEVENT','END:VCALENDAR'];
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
