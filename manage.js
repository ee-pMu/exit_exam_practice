'use strict';
/* Department page: prepare the question bank (add pictures with a click) and choose which student IDs can open the practice site.
   Everything happens in this browser. Nothing is uploaded from here; the page only makes files for you to put in the bank folder. */
const ic = (n,cls='') => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const $ = (s,r=document) => r.querySelector(s);
const $$ = (s,r=document) => [...r.querySelectorAll(s)];
const app = $('#app');
document.body.dataset.theme = 'A'; document.body.dataset.meta = 'strip'; document.body.dataset.calc = 'dock'; document.body.dataset.opts = 'list';
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const M = {questions:[], images:new Map(), urls:new Map(), name:'', ids:[], badLines:[], changed:false, show:8, siteIds:null, password:''};
let toastT; function toast(html){ $$('.toast').forEach(t => t.remove()); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role','status'); t.innerHTML = html; document.body.appendChild(t); clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 5200); }
function download(blob, name){ const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000); }
const EXT = {'image/png':'png', 'image/jpeg':'jpg', 'image/gif':'gif', 'image/webp':'webp'};
function setImage(name, mime, data){ const old = M.urls.get(name); if(old) URL.revokeObjectURL(old); M.images.set(name, {name, mime, data}); M.urls.set(name, URL.createObjectURL(new Blob([data], {type:mime}))); }
function dropUnused(){ [...M.images.keys()].forEach(n => { if(!M.questions.some(q => qImages(q).includes(n))){ URL.revokeObjectURL(M.urls.get(n)); M.images.delete(n); M.urls.delete(n); } }); }
function setBank(out, name){
  M.urls.forEach(u => URL.revokeObjectURL(u)); M.images = new Map(); M.urls = new Map();
  M.questions = out.questions; out.images.forEach(im => setImage(im.name, im.mime, im.data)); M.name = name; M.changed = false; M.show = 8;
}

function render(){
  app.innerHTML = `<section class="view manage">
    <h1>Department page</h1>
    <p class="muted nomargin">Prepare the question bank and choose which students can open the practice site. Everything on this page happens on your computer; nothing is sent anywhere. <a class="linkbtn" href="./">${ic('arrow')} Open the practice site</a></p>
    <div class="card step"><h2><span class="n">1</span> Question bank</h2>
      <p class="muted">Choose the bank file (a CSV, or a ZIP with one CSV and its pictures: the same file the mock exam uses). Or open what is on the practice site now with the department password: that loads the questions and the current list of student IDs.</p>
      <div class="btnrow"><label class="btn filebtn2">${ic('upload')} Choose a bank file<input type="file" id="bankFile" accept=".csv,.zip,text/csv,application/zip"></label><button class="btn ghost" id="openSite">${ic('lock')} Open what is on the site now</button><a class="btn ghost plainlink" href="bank/template.csv" download="question-bank-template.csv">${ic('download')} Template</a></div>
      <div id="bankRes" aria-live="polite"></div>
      <div id="bankBody"></div>
    </div>
    <div class="card step"><h2><span class="n">2</span> Students who can open the site</h2>
      <p class="muted">Add or remove one ID at a time, or edit the list below (one ID per line). You can also choose a list file (CSV or text); the first number on each line is used.</p>
      <form class="mtools" id="oneForm"><input id="oneId" inputmode="numeric" maxlength="12" autocomplete="off" placeholder="Student ID" aria-label="Student ID"><button class="btn" type="submit" data-do="add">${ic('plus')} Add</button><button class="btn ghost" type="submit" data-do="remove">${ic('trash')} Remove</button></form>
      <textarea id="ids" spellcheck="false" aria-label="Student IDs, one per line" placeholder="202100417&#10;202100422&#10;202100518"></textarea>
      <div class="btnrow"><label class="btn ghost filebtn2">${ic('upload')} Choose a list file<input type="file" id="idFile" accept=".csv,.txt,text/csv,text/plain"></label><button class="btn ghost" id="clearIds" type="button">${ic('trash')} Clear the list</button></div>
      <div id="idRes" aria-live="polite"></div>
    </div>
    <div class="card step"><h2><span class="n">3</span> Make the files for the site</h2>
      <p class="muted">This locks the question bank so that only the student IDs above can open it. Every time you make the files the lock is new, so an ID you removed stops working as soon as the new files are on the site.</p>
      <div class="fields"><label class="field">Department password<input id="pw1" type="password" autocomplete="new-password" maxlength="200"></label><label class="field">The same password again<input id="pw2" type="password" autocomplete="new-password" maxlength="200"></label></div>
      <p class="muted small">You need this password next session to open the list and change it. Use at least 12 characters, for example four unrelated words. Anyone who has it can read the student list and the questions, so share it only inside the department. It cannot be recovered if it is lost; you would start again from your ZIP copy and your list.</p>
      <p class="formerr" id="pwErr" role="alert" hidden></p>
      <div class="btnrow"><button class="btn" id="make" disabled>${ic('shield')} Make the files</button></div>
      <div id="makeRes" aria-live="polite"></div>
    </div>
  </section><input type="file" id="picFile" accept="image/png,image/jpeg,image/gif,image/webp" hidden>`;
  $('#bankFile').onchange = e => { takeBank(e.target.files[0]); e.target.value = ''; };
  $('#openSite').onclick = openSiteBank;
  $('#ids').oninput = readIds;
  $('#idFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if(!f) return; if(f.size > 2 * 1024 * 1024) return toast('That list file is too large.'); $('#ids').value = await f.text(); readIds(); };
  $('#make').onclick = make;
  $('#pw1').value = $('#pw2').value = M.password;
  $('#clearIds').onclick = () => { $('#ids').value = ''; readIds(); };
  $('#oneForm').onsubmit = e => { e.preventDefault(); const id = $('#oneId').value.trim(), add = !e.submitter || e.submitter.dataset.do !== 'remove';
    if(!STUDENT_ID_RE.test(id)) return toast('Enter a student ID of 5 to 12 digits.');
    const has = M.ids.includes(id);
    if(add && has) return toast(`${esc(id)} is already on the list.`);
    if(!add && !has) return toast(`${esc(id)} is not on the list.`);
    $('#ids').value = add ? ($('#ids').value.replace(/\s+$/, '') + '\n' + id).trim() + '\n' : $('#ids').value.split(/\r?\n/).filter(l => !new RegExp('(^|[^0-9])' + id + '(?![0-9])').test(l)).join('\n');
    $('#oneId').value = ''; readIds(); toast(`${ic('check')} ${esc(id)} ${add ? 'added' : 'removed'}. Make the files in step 3 to apply the change.`); };
  $('#picFile').onchange = e => { takePicture(e.target.files[0]); e.target.value = ''; };
  paintBank(); readIds();
}
const errList = (title, errors) => `<p class="formerr">${esc(title)}</p><ul class="errs">${errors.slice(0, 25).map(e => `<li>${esc(e)}</li>`).join('')}${errors.length > 25 ? `<li>and ${errors.length - 25} more.</li>` : ''}</ul>`;
async function takeBank(file){
  const res = $('#bankRes'); if(!file) return;
  if(file.size > LIMITS.upload){ res.innerHTML = errList('The file was not loaded.', ['The file is larger than 30 MB.']); return; }
  res.innerHTML = `<p class="muted">Checking ${esc(file.name)}…</p>`;
  let out; try{ out = await readBankUpload(await file.arrayBuffer()); }catch(_){ out = {questions:[], images:[], errors:['The file could not be read.']}; }
  if(out.errors.length){ res.innerHTML = errList(`${file.name} was not loaded. Fix ${out.errors.length === 1 ? 'this problem' : `these ${out.errors.length} problems`} and choose it again:`, out.errors); return; }
  setBank(out, file.name); res.innerHTML = `<p class="chip ok">${ic('check')} Loaded ${plural(out.questions.length, 'question', 'questions')} from ${esc(file.name)}</p>`; paintBank();
}
async function openSiteBank(){
  const res = $('#bankRes');
  let access = null; try{ const r = await fetch('bank/access.json', {cache:'no-cache'}); if(r.ok) access = await r.json(); }catch(_){}
  if(!access){ res.innerHTML = errList('Nothing to open.', ['There is no locked bank on the site yet. Choose a bank file instead.']); return; }
  const dept = !!access.department, what = dept ? 'The department password' : 'A student ID that is on the current list';
  res.innerHTML = `<form class="mtools" id="siteForm"><input id="siteKey" type="${dept ? 'password' : 'text'}" maxlength="200" autocomplete="${dept ? 'current-password' : 'off'}" placeholder="${what}" aria-label="${what}"><button class="btn" type="submit">Open</button></form><p class="formerr" id="siteErr" role="alert" hidden></p>`;
  $('#siteKey').focus();
  let busy = false;
  $('#siteForm').onsubmit = async e => {
    e.preventDefault(); if(busy) return; const v = $('#siteKey').value, err = $('#siteErr'), fail = m => { busy = false; err.textContent = m; err.hidden = false; };
    if(!dept && !STUDENT_ID_RE.test(v.trim())) return fail('Enter a student ID using digits only.');
    if(!v) return fail('Enter the department password.');
    busy = true; err.textContent = 'Checking…'; err.hidden = false;
    try{
      const who = dept ? await openDepartment(access, v) : await checkId(access, v.trim());
      if(!who){ await new Promise(r => setTimeout(r, 600)); return fail(dept ? 'That is not the department password.' : 'That student ID is not on the current list.'); }
      const enc = await fetch('bank/' + baseName(access.bank.file), {cache:'no-cache'}); if(!enc.ok) return fail('The bank file is missing from the site.');
      const out = await readBankUpload(await unlockBank(access, who.key, await enc.arrayBuffer()));
      if(!out.questions.length) return fail('The bank on the site could not be read.');
      setBank(out, access.bank.name || 'bank.zip');
      if(dept){ M.siteIds = who.ids; M.password = v; $('#ids').value = who.ids.join('\n') + (who.ids.length ? '\n' : ''); $('#pw1').value = $('#pw2').value = v; readIds(); }
      res.innerHTML = `<p class="chip ok">${ic('check')} Opened the site: ${plural(out.questions.length, 'question', 'questions')}${dept ? ` and ${plural(who.ids.length, 'student ID', 'student IDs')}` : ''}</p>`; paintBank();
    }catch(_){ fail('The site could not be opened. Check your connection and try again.'); }
  };
}
function paintBank(){
  const body = $('#bankBody'); updateMake();
  if(!M.questions.length){ body.innerHTML = ''; return; }
  const secs = [...new Set(M.questions.map(q => q.section))], pics = M.questions.filter(q => q.image).length;
  body.innerHTML = `<div class="qm-sum"><div><span>Questions</span><b>${M.questions.length}</b></div><div><span>Sections</span><b>${secs.length}</b></div><div><span>With a picture</span><b id="picCount">${pics}</b></div></div>
    <h3 class="h3">Pictures</h3><p class="muted small">Find a question and press Add picture to choose an image from your computer (PNG, JPEG, GIF or WebP, up to 2 MB). Students can select a picture to enlarge it.</p>
    <div class="mtools"><input id="find" type="search" placeholder="Search the question text" aria-label="Search the question text"><select id="fsec" aria-label="Section"><option value="">All sections</option>${secs.map(s => `<option>${esc(s)}</option>`).join('')}</select><select id="fpic" aria-label="Pictures"><option value="">With and without pictures</option><option value="1">With a picture</option><option value="0">Without a picture</option></select></div>
    <ul class="mq" id="mq"></ul>
    <div class="btnrow"><button class="btn ghost" id="saveZip">${ic('download')} Save the bank as a ZIP file</button></div>
    <p class="muted small">The ZIP file is your editable copy. It also loads into the mock exam app, so one file serves every version.</p>`;
  ['find','fsec','fpic'].forEach(id => $('#' + id).oninput = () => { M.show = 8; paintList(); });
  $('#saveZip').onclick = () => { dropUnused(); download(bankZip(M.questions, [...M.images.values()]), 'question-bank.zip'); M.changed = false; };
  $('#mq').onclick = e => {
    const add = e.target.closest('[data-add]'), rm = e.target.closest('[data-rm]');
    if(add){ M.target = +add.dataset.add; $('#picFile').click(); }
    if(rm){ M.questions[+rm.dataset.rm].image = ''; M.changed = true; dropUnused(); paintList(); }
    if(e.target.closest('#more')){ M.show += 80; paintList(); }
  };
  paintList();
}
function paintList(){
  const text = $('#find').value.trim().toLowerCase(), sec = $('#fsec').value, pic = $('#fpic').value;
  const rows = M.questions.map((q,i) => ({q, i})).filter(({q}) => (!sec || q.section === sec) && (!pic || (pic === '1') === !!q.image) && (!text || q.text.toLowerCase().includes(text)));
  $('#picCount').textContent = M.questions.filter(q => q.image).length;
  $('#mq').innerHTML = rows.slice(0, M.show).map(({q,i}) => `<li><div><div class="meta"><span class="chip neutral">${i + 1}</span><span class="chip neutral">${esc(q.section)}</span><span class="chip pts">${q.points} pt</span></div>${esc(q.text)}</div>
      <div class="acts">${q.image && M.urls.get(q.image) ? `<img src="${esc(M.urls.get(q.image))}" alt="Picture for question ${i + 1}">` : ''}<button class="btn ghost" data-add="${i}">${ic(q.image ? 'edit' : 'plus')} ${q.image ? 'Change picture' : 'Add picture'}</button>${q.image ? `<button class="btn ghost" data-rm="${i}" aria-label="Remove the picture from question ${i + 1}">${ic('trash')} Remove</button>` : ''}</div></li>`).join('')
    + (rows.length > M.show ? `<li><span class="muted">${rows.length - M.show} more questions match.</span><span class="acts"><button class="btn ghost" id="more">Show more</button></span></li>` : '') + (rows.length ? '' : `<li><span class="muted">No question matches.</span><span></span></li>`);
}
async function takePicture(file){
  const q = M.questions[M.target]; if(!file || !q) return;
  if(file.size > LIMITS.image) return toast('That picture is larger than 2 MB. Save a smaller copy and try again.');
  const data = new Uint8Array(await file.arrayBuffer()), mime = imageType(data);
  if(!mime) return toast('That file is not a PNG, JPEG, GIF or WebP picture.');
  // a new name each time, so two questions never share or overwrite a picture by accident
  let name; do{ name = `q${M.target + 1}-${Math.floor(Math.random() * 1e6).toString(36)}.${EXT[mime]}`; }while(M.images.has(name));
  setImage(name, mime, data); q.image = name; M.changed = true; dropUnused(); paintList(); toast(`${ic('check')} Picture added to question ${M.target + 1}.`);
}
function readIds(){
  const lines = $('#ids').value.split(/\r?\n/).map(l => l.trim()).filter(Boolean), ids = new Set(), bad = [];
  lines.forEach((l, i) => { const m = /(?:^|[^0-9])([0-9]{5,12})(?![0-9])/.exec(l); if(m) ids.add(m[1]); else if(!(i === 0 && /[a-z]/i.test(l) && !/[0-9]{5}/.test(l))) bad.push(l); });
  M.ids = [...ids]; M.badLines = bad;
  $('#idRes').innerHTML = lines.length ? `<p class="chip ${M.ids.length ? 'ok' : 'bad'}">${ic(M.ids.length ? 'check' : 'x')} ${plural(M.ids.length, 'student ID', 'student IDs')}</p>${changes()}${bad.length ? errList(`${plural(bad.length, 'line has', 'lines have')} no student ID (5 to 12 digits) and will be skipped:`, bad.map(b => b.slice(0, 60))) : ''}` : '';
  updateMake();
}
function changes(){
  if(!M.siteIds) return '';
  const added = M.ids.filter(x => !M.siteIds.includes(x)), removed = M.siteIds.filter(x => !M.ids.includes(x)), show = l => esc(l.slice(0, 12).join(', ')) + (l.length > 12 ? ` and ${l.length - 12} more` : '');
  if(!added.length && !removed.length) return `<p class="muted small">The same list as on the site now.</p>`;
  return `<p class="explain">Compared with the site now: ${added.length ? `<strong>${added.length} added</strong> (${show(added)})` : 'none added'}; ${removed.length ? `<strong>${removed.length} removed</strong> (${show(removed)})` : 'none removed'}. Make the files in step 3 to apply this.</p>`;
}
function updateMake(){ const b = $('#make'); if(b) b.disabled = !(M.questions.length && M.ids.length) || M.busy; }
async function make(){
  const res = $('#makeRes'), pw = $('#pw1').value, perr = $('#pwErr'); if(M.busy) return;
  const bad = [...pw].length < 12 ? 'Use a department password of at least 12 characters.' : pw !== $('#pw2').value ? 'The two passwords are not the same.' : STUDENT_ID_RE.test(pw) || M.ids.includes(pw) ? 'Do not use a number like a student ID as the password.' : '';
  perr.textContent = bad; perr.hidden = !bad; if(bad) return $('#pw1').focus();
  M.busy = true; updateMake(); dropUnused();
  res.innerHTML = `<p class="muted" id="mkText">Locking the bank…</p><div class="bar"><i id="mkBar"></i></div>`;
  try{
    const zip = new Uint8Array(await bankZip(M.questions, [...M.images.values()]).arrayBuffer());
    const out = await lockBank(zip, M.ids, M.name, (i, n) => { $('#mkBar').style.width = (i / n * 100) + '%'; $('#mkText').textContent = `Locking the bank… ${i} of ${n} students`; }, pw);
    M.password = pw; M.changed = false;
    const access = new Blob([JSON.stringify(out.access, null, 1) + '\n'], {type:'application/json'}), enc = new Blob([out.enc], {type:'application/octet-stream'});
    M.out = {access, enc};
    res.innerHTML = `<p class="chip ok">${ic('check')} Ready: ${plural(M.questions.length, 'question', 'questions')} locked for ${plural(M.ids.length, 'student', 'students')}</p>
      <div class="btnrow"><button class="btn" id="dlA">${ic('download')} Save access.json</button><button class="btn" id="dlB">${ic('download')} Save bank.enc</button><button class="btn ghost" id="dlZ">${ic('download')} Save my editable copy (ZIP)</button></div>
      <h3 class="h3">Put the two files on the site</h3>
      <ol class="plain"><li>Open the practice site's repository on GitHub and go into the <strong>bank</strong> folder.</li><li>Press <strong>Add file</strong>, then <strong>Upload files</strong>, and drop in <strong>access.json</strong> and <strong>bank.enc</strong>. They replace the old ones.</li><li>Press <strong>Commit changes</strong>. The site updates in a minute or two.</li><li>Next session, come back to this page, press <strong>Open what is on the site now</strong>, enter the department password, change the list, and make the files again.</li><li>Keep the ZIP copy as a backup of your questions.</li></ol>`;
    $('#dlA').onclick = () => download(access, 'access.json'); $('#dlB').onclick = () => download(enc, 'bank.enc');
    $('#dlZ').onclick = () => download(bankZip(M.questions, [...M.images.values()]), 'question-bank.zip');
  }catch(_){ res.innerHTML = errList('The files could not be made.', ['This browser does not support the locking this page needs. Use a current version of Chrome, Edge, Firefox or Safari, and open the page over https.']); }
  M.busy = false; updateMake();
}
addEventListener('beforeunload', e => { if(M.changed){ e.preventDefault(); e.returnValue = ''; } });
render();
{ const f = document.createElement('footer'); f.className = 'foot'; f.textContent = `EE Exit Exam Practice · Department page · Version ${VERSION}`; $('#app').appendChild(f); }
