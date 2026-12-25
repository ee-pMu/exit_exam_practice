'use strict';
/* Shared by the practice page and the department page: reading a question bank file, and locking it to student IDs.
   The bank format is the same as the department's mock exam app: a CSV, or a ZIP holding one CSV and the pictures it names. */
const VERSION = '1.1.0';
const CHANGES = [
  {v:'1.1.0', date:'December 2026', items:['Tutorial and demo round, shown on the first visit and open at any time.', 'Missed questions come back after 1, 3 and 7 days.', 'Practice by topic, and a "What to do next" plan on the start screen.', 'Save a question, write a note on it, or report a problem with it.', 'Save your progress to a file to move it to another device.', 'Three looks to choose from: Campus Classic (recommended), Crisp (light) and Night Console (dark).', 'Works without a connection after the first visit and can be installed like an app.', 'Department page: a department password opens the student list so IDs can be added and removed each session.']},
  {v:'1.0.0', date:'December 2026', items:['First version: student ID sign-in, timed mock exam, practice by section with explanations, mistakes review, progress history, pictures in questions, calculator, formula sheet and three looks.']},
];
const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CSV_HEADER = ['section','points','question','option_a','option_b','option_c','option_d','correct'];
const CSV_OPTIONAL = ['image','outcome','explanation','practice','image_a','image_b','image_c','image_d','explanation_image'];
// every picture a question uses: its own, one per option, and the explanation's
const qImages = q => [q.image].concat(q.optImages || [], [q.expImage]).filter(Boolean);
const LIMITS = {questions:2000, image:2*1024*1024, upload:30*1024*1024, zip:60*1024*1024, files:2500};
const STUDENT_ID_RE = /^[0-9]{5,12}$/;

function parseCsv(text){
  const rows = []; let row = [], cell = '', i = 0, quoted = false; const n = text.length;
  while(i < n){
    const c = text[i];
    if(quoted){
      if(c === '"'){ if(text[i+1] === '"'){ cell += '"'; i += 2; continue; } quoted = false; i++; continue; }
      cell += c; i++; continue;
    }
    if(c === '"' && cell === ''){ quoted = true; i++; continue; }
    if(c === ','){ row.push(cell); cell = ''; i++; continue; }
    if(c === '\r' || c === '\n'){ if(c === '\r' && text[i+1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; i++; continue; }
    cell += c; i++;
  }
  if(quoted) throw new Error('a quoted cell is never closed');
  if(cell !== '' || row.length){ row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}
function hashId(s){ let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for(let i = 0; i < s.length; i++){ const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); }
const baseName = p => String(p).replace(/\\/g,'/').split('/').pop();
// imageNames: a Set of lower-case picture names that came in the ZIP, or null for a plain CSV
function parseBank(text, imageNames){
  text = text.replace(/^\ufeff/, '');
  let rows; try{ rows = parseCsv(text); }catch(e){ return {questions:[], errors:['The file is not valid CSV: ' + e.message + '.']}; }
  if(!rows.length) return {questions:[], errors:['The file is empty.']};
  const header = rows[0].map(h => h.trim().toLowerCase()); while(header.length && !header[header.length-1]) header.pop();
  const extra = header.slice(8);
  if(CSV_HEADER.some((h,i) => header[i] !== h) || extra.some(c => !CSV_OPTIONAL.includes(c)) || new Set(extra).size !== extra.length)
    return {questions:[], errors:['Row 1: the header row must start with: ' + CSV_HEADER.join(',') + ' and may then have any of: ' + CSV_OPTIONAL.join(', ') + '.']};
  const errors = [], questions = [], seen = new Map();
  rows.slice(1).forEach((row, k) => {
    const n = k + 2, cells = row.map(c => c.trim());
    while(cells.length > 8 && cells.length > header.length && !cells[cells.length-1]) cells.pop();
    if(cells.length < 8 || cells.length > header.length) return errors.push(`Row ${n}: expected ${header.length} columns, found ${cells.length}.`);
    while(cells.length < header.length) cells.push('');
    const [section, points, q, a, b, c, d, correct] = cells, opt = {}; extra.forEach((name, i) => opt[name] = cells[8 + i]);
    const pic = v => baseName(v || '').toLowerCase(), image = pic(opt.image), optImages = ['a','b','c','d'].map(x => pic(opt['image_' + x])), expImage = pic(opt.explanation_image), L = s => [...s].length;
    const pics = [image, ...optImages, expImage].filter(Boolean), [a2, b2, c2, d2] = [a, b, c, d].map((t, i) => t || optImages[i]);
    if(!section || L(section) > 60) errors.push(`Row ${n}: section is empty or longer than 60 characters.`);
    else if(!['1','2','4'].includes(points)) errors.push(`Row ${n}: points must be 1, 2 or 4.`);
    else if(!q || !(a2 && b2 && c2 && d2)) errors.push(`Row ${n}: the question and all four options are required. An option may be left empty only when it has a picture.`);
    else if(!/^[A-Da-d]$/.test(correct)) errors.push(`Row ${n}: correct must be A, B, C or D.`);
    else if(L(q) > 2000 || [a,b,c,d].some(x => L(x) > 500) || L(opt.explanation || '') > 2000 || L(opt.outcome || '') > 80) errors.push(`Row ${n}: text is too long.`);
    else if(pics.length && imageNames === null) errors.push(`Row ${n}: this question names a picture (${pics[0]}). Put the CSV and the pictures in one ZIP file and choose the ZIP.`);
    else if(pics.some(p => !imageNames.has(p))) errors.push(`Row ${n}: the picture ${pics.find(p => !imageNames.has(p))} is not in the ZIP file.`);
    else {
      let id = hashId([section, q, a, b, c, d].concat(optImages.some(Boolean) ? optImages : []).join('\n')); const dup = seen.get(id) || 0; seen.set(id, dup + 1); if(dup) id += '-' + dup;
      questions.push({id, section, points:+points, text:q, options:[a,b,c,d], correct:'ABCD'.indexOf(correct.toUpperCase()), image, optImages, expImage, outcome:opt.outcome || '', explanation:opt.explanation || ''});
    }
  });
  if(questions.length > LIMITS.questions) errors.push(`A bank can hold at most ${LIMITS.questions} questions.`);
  if(!questions.length && !errors.length) errors.push('The file has a header but no questions.');
  return {questions, errors};
}
// the type of a picture, judged by its first bytes and never by its file name
function imageType(u8){
  const at = (o, bytes) => bytes.every((b,i) => u8[o+i] === b);
  if(at(0,[0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A])) return 'image/png';
  if(at(0,[0xFF,0xD8,0xFF])) return 'image/jpeg';
  if(at(0,[0x47,0x49,0x46,0x38]) && (u8[4] === 0x37 || u8[4] === 0x39) && u8[5] === 0x61) return 'image/gif';
  if(at(0,[0x52,0x49,0x46,0x46]) && at(8,[0x57,0x45,0x42,0x50])) return 'image/webp';
  return null;
}
// a small ZIP reader (stored and deflated entries), so nothing has to be loaded from the internet
function openZip(buf){
  const dv = new DataView(buf), u8 = new Uint8Array(buf), bad = () => new Error('The ZIP file is damaged.');
  let e = -1; for(let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if(dv.getUint32(i, true) === 0x06054b50){ e = i; break; }
  if(e < 0) throw bad();
  const count = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const entries = [];
  for(let k = 0; k < count; k++){
    if(p + 46 > buf.byteLength || dv.getUint32(p, true) !== 0x02014b50) throw bad();
    const flags = dv.getUint16(p+8, true), method = dv.getUint16(p+10, true), csize = dv.getUint32(p+20, true), usize = dv.getUint32(p+24, true),
      nl = dv.getUint16(p+28, true), el = dv.getUint16(p+30, true), cl = dv.getUint16(p+32, true), off = dv.getUint32(p+42, true);
    entries.push({name:new TextDecoder().decode(u8.subarray(p+46, p+46+nl)), flags, method, csize, usize, off}); p += 46 + nl + el + cl;
  }
  async function read(en, max){
    if(en.flags & 1) throw new Error('The ZIP file is password protected. Make a ZIP without a password.');
    if(en.off + 30 > buf.byteLength || dv.getUint32(en.off, true) !== 0x04034b50) throw bad();
    const start = en.off + 30 + dv.getUint16(en.off+26, true) + dv.getUint16(en.off+28, true);
    if(start + en.csize > buf.byteLength) throw bad();
    const data = u8.subarray(start, start + en.csize);
    if(en.method === 0) return data.slice();
    if(en.method !== 8) throw new Error('The ZIP file uses a compression method this page cannot read. Make it again with the normal "compress" or "send to ZIP" option.');
    if(typeof DecompressionStream === 'undefined') throw new Error('This browser cannot open ZIP files. Use a current version of Chrome, Edge, Firefox or Safari.');
    // read in pieces and stop early, so a file that unpacks to far more than it claims cannot fill the memory
    const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let size = 0;
    try{ for(;;){ const {done, value} = await reader.read(); if(done) break; size += value.length; if(size > max){ await reader.cancel(); throw new Error('big'); } parts.push(value); } }
    catch(x){ throw x.message === 'big' ? new Error(`${baseName(en.name)} is too large.`) : bad(); }
    const out = new Uint8Array(size); let o = 0; parts.forEach(c => { out.set(c, o); o += c.length; }); return out;
  }
  return {entries, read};
}
// Accepts a CSV file, or a ZIP holding one CSV plus pictures. Returns {questions, images:[{name,mime,data}], errors}.
async function readBankUpload(buf){
  const u8 = new Uint8Array(buf), utf8 = b => { try{ return new TextDecoder('utf-8', {fatal:true}).decode(b); }catch(_){ throw new Error('Save the file as CSV UTF-8 and choose it again.'); } };
  try{
    if(!(u8[0] === 0x50 && u8[1] === 0x4B && u8[2] === 3 && u8[3] === 4)) return {...parseBank(utf8(u8), null), images:[]};
    const zip = openZip(buf);
    const files = zip.entries.filter(en => !en.name.endsWith('/') && !en.name.startsWith('__MACOSX/') && !baseName(en.name).startsWith('.'));
    if(files.length > LIMITS.files || files.reduce((a,f) => a + f.usize, 0) > LIMITS.zip) return {questions:[], images:[], errors:['The ZIP file holds too much. Keep it under 60 MB unpacked.']};
    const csvs = files.filter(f => f.name.toLowerCase().endsWith('.csv'));
    if(csvs.length !== 1) return {questions:[], images:[], errors:[`The ZIP file must hold exactly one CSV file; this one holds ${csvs.length}.`]};
    const pictures = new Map(files.filter(f => f !== csvs[0]).map(f => [baseName(f.name).toLowerCase(), f]));
    const {questions, errors} = parseBank(utf8(await zip.read(csvs[0], 20 * 1024 * 1024)), new Set(pictures.keys()));
    const images = [];
    for(const name of [...new Set(questions.flatMap(qImages))].sort()){
      const en = pictures.get(name);
      if(en.usize > LIMITS.image){ errors.push(`The picture ${name} is larger than 2 MB.`); continue; }
      const data = await zip.read(en, LIMITS.image), mime = imageType(data);
      if(!mime) errors.push(`The picture ${name} is not a PNG, JPEG, GIF or WebP image.`); else images.push({name, mime, data});
    }
    return {questions, images, errors};
  }catch(e){ return {questions:[], images:[], errors:[e.message]}; }
}

// writes questions back to the bank CSV format
const csvCell = v => /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
// the option-picture columns are written only when a question uses them, so older readers still accept banks without them
const toCsv = qs => { const more = qs.some(q => (q.optImages || []).some(Boolean) || q.expImage);
  return [CSV_HEADER.concat(['image','outcome','explanation'], more ? ['image_a','image_b','image_c','image_d','explanation_image'] : []).join(',')].concat(qs.map(q => [q.section, String(q.points), q.text, ...q.options, 'ABCD'[q.correct], q.image, q.outcome, q.explanation].concat(more ? [...(q.optImages || ['','','','']), q.expImage || ''] : []).map(csvCell).join(','))).join('\r\n') + '\r\n'; };
// builds a plain (stored) ZIP file from [{name, data:Uint8Array}], for the bank's CSV and pictures
function makeZip(files){
  const table = new Uint32Array(256); for(let n = 0; n < 256; n++){ let c = n; for(let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; }
  const crc = u8 => { let c = 0xFFFFFFFF; for(let i = 0; i < u8.length; i++) c = table[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const parts = [], central = []; let offset = 0;
  files.forEach(f => { const name = new TextEncoder().encode(f.name), sum = crc(f.data);
    const head = new DataView(new ArrayBuffer(30)); head.setUint32(0, 0x04034b50, true); head.setUint16(4, 20, true); head.setUint16(6, 0x800, true); head.setUint16(10, 0, true); head.setUint16(12, 0x21, true);
    head.setUint32(14, sum, true); head.setUint32(18, f.data.length, true); head.setUint32(22, f.data.length, true); head.setUint16(26, name.length, true);
    const cen = new DataView(new ArrayBuffer(46)); cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x800, true); cen.setUint16(14, 0x21, true);
    cen.setUint32(16, sum, true); cen.setUint32(20, f.data.length, true); cen.setUint32(24, f.data.length, true); cen.setUint16(28, name.length, true); cen.setUint32(42, offset, true);
    parts.push(new Uint8Array(head.buffer), name, f.data); central.push(new Uint8Array(cen.buffer), name); offset += 30 + name.length + f.data.length; });
  const csize = central.reduce((a,c) => a + c.length, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, csize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], {type:'application/zip'});
}
const bankZip = (questions, images) => makeZip([{name:'questions.csv', data:new TextEncoder().encode('\ufeff' + toCsv(questions))}].concat(images.filter(im => questions.some(q => qImages(q).includes(im.name))).map(im => ({name:'images/' + im.name, data:im.data}))));

/* ---------- locking the bank to student IDs ----------
   The bank file is encrypted with a random key (AES-256-GCM). For every selected student ID, that key is stored
   once more, encrypted with a key derived from the ID (PBKDF2-SHA256, many rounds). The IDs themselves are never stored.
   Honest limit: a student ID is a short number, so someone determined can try many IDs. This keeps out casual visitors;
   it is not a substitute for a real login. */
const KDF_ROUNDS = 600000;
const b64 = u8 => { let s = ''; for(let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hex = u8 => [...u8].map(b => b.toString(16).padStart(2,'0')).join('');
async function deriveFromId(id, salt, rounds){
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode('ee-practice:' + id), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', salt, iterations:rounds}, base, 512));
  return {tag:hex(bits.subarray(0, 12)), key:await crypto.subtle.importKey('raw', bits.subarray(32, 64), 'AES-GCM', false, ['encrypt','decrypt'])};
}
async function deriveFromPassword(password, salt, rounds){
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode('ee-practice-dept:' + password.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2', hash:'SHA-256', salt, iterations:rounds}, base, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
}
const sealed = async (key, bytes) => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM', iv}, key, bytes)), out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12); return b64(out); };
const unsealed = async (key, text) => { const both = unb64(text); return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM', iv:both.subarray(0, 12)}, key, both.subarray(12))); };
// Every call makes a new bank key, so an ID that was removed cannot open the new files.
// With a department password, the key and the ID list are stored once more, readable only with that password.
async function lockBank(fileBytes, ids, name, onProgress, password){
  const salt = crypto.getRandomValues(new Uint8Array(16)), raw = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12));
  const content = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  const enc = new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM', iv}, content, fileBytes));
  const students = {};
  for(let i = 0; i < ids.length; i++){
    const d = await deriveFromId(ids[i], salt, KDF_ROUNDS);
    students[d.tag] = await sealed(d.key, raw);
    if(onProgress) onProgress(i + 1, ids.length);
  }
  // sorted, so the order of the file says nothing about the order of the list
  const sorted = {}; Object.keys(students).sort().forEach(k => sorted[k] = students[k]);
  const access = {v:1, kdf:'PBKDF2-SHA256', rounds:KDF_ROUNDS, salt:b64(salt), bank:{file:'bank.enc', iv:b64(iv), name:String(name || '').slice(0, 80)}, students:sorted};
  if(password){
    const asalt = crypto.getRandomValues(new Uint8Array(16)), akey = await deriveFromPassword(password, asalt, KDF_ROUNDS);
    // the list is padded to a round size, so the file does not give away exactly how the list changed
    const list = JSON.stringify(ids.slice().sort()), padded = list + ' '.repeat((2048 - list.length % 2048) % 2048);
    access.department = {salt:b64(asalt), rounds:KDF_ROUNDS, key:await sealed(akey, raw), list:await sealed(akey, new TextEncoder().encode(padded))};
  }
  return {access, enc};
}
// opens the department's part with its password: {key, ids}, or null when the password is wrong
async function openDepartment(access, password){
  const d = access && access.department; if(!d || access.v !== 1 || !(d.rounds >= 100000 && d.rounds <= 5000000)) throw new Error('unsupported');
  const akey = await deriveFromPassword(password, unb64(d.salt), d.rounds);
  try{ const raw = await unsealed(akey, d.key), ids = JSON.parse(new TextDecoder().decode(await unsealed(akey, d.list)));
    return {key:await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']), ids:Array.isArray(ids) ? ids.filter(x => STUDENT_ID_RE.test(x)) : []}; }catch(_){ return null; }
}
// returns {tag, key} for an ID that is on the list, or null
async function checkId(access, id){
  if(!access || access.v !== 1 || !(access.rounds >= 100000 && access.rounds <= 5000000)) throw new Error('unsupported');
  const d = await deriveFromId(id, unb64(access.salt), access.rounds), w = access.students[d.tag];
  if(typeof w !== 'string') return null;
  try{ const both = unb64(w), raw = await crypto.subtle.decrypt({name:'AES-GCM', iv:both.subarray(0, 12)}, d.key, both.subarray(12));
    return {tag:d.tag, key:await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt'])}; }catch(_){ return null; }
}
const unlockBank = (access, key, encBytes) => crypto.subtle.decrypt({name:'AES-GCM', iv:unb64(access.bank.iv)}, key, encBytes);
