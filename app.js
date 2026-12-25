'use strict';
/* EE Exit Exam Practice: a static page for students to practise at home.
   Everything runs in the browser. Nothing is sent anywhere: progress is kept on this device only.
   lib.js (loaded first) reads question bank files and unlocks the bank with a student ID. */
const THEMES = [
  {id:'A', name:'Campus Classic (recommended)', meta:'strip', calc:'dock', opts:'list'},
  {id:'H', name:'Crisp (light)',                meta:'strip', calc:'dock', opts:'list'},
  {id:'B', name:'Night Console (dark)',         meta:'strip', calc:'dock', opts:'grid', side:'rail', banner:'light'},
];
const ic = (n,cls='') => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const $ = (s,r=document) => r.querySelector(s);
const $$ = (s,r=document) => [...r.querySelectorAll(s)];
const app = $('#app');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const PASS_MARK = 60, WARN_AT = [1800, 600, 300, 60], MAX_ATTEMPTS = 100;
// the real exam's topic weights (ETEC electrical engineering standards); used when the bank has these five sections
const ETEC = {'circuits':25, 'electronics':25, 'signals and systems':20, 'electromagnetics':15, 'digital systems':15};
const LEVEL_MIX = [30, 50, 20];            // share of 1, 2 and 4 point questions in a mock exam

/* ---------- saved on this device only ---------- */
const ls = { get(k){ try{ return localStorage.getItem(k); }catch(_){ return null; } }, set(k,v){ try{ localStorage.setItem(k,v); return true; }catch(_){ return false; } }, del(k){ try{ localStorage.removeItem(k); }catch(_){} } };
const K_ID = 'eePractice.id', K_LOOK = 'eePractice.look';
let db = {q:{}, attempts:[], run:null, marks:{}, notes:{}}, dbKey = 'eePractice.v1', saveOk = true;
// Saved data and progress files are rebuilt field by field, so a damaged or hand-edited file cannot break the page.
function cleanDb(d, keepRun){
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, num = (v, lo = 0, hi = 1e15) => Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : lo;
  const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', okId = k => typeof k === 'string' && k.length > 0 && k.length <= 40, order = o => Array.isArray(o) && o.length === 4 && [0,1,2,3].every(x => o.includes(x)) ? o.slice() : [0,1,2,3];
  const choice = c => [0,1,2,3].includes(c) ? c : null;
  d = obj(d); const out = {q:{}, attempts:[], run:null, marks:{}, notes:{}};
  Object.entries(obj(d.q)).slice(0, 5000).forEach(([k,v]) => { if(!okId(k) || !v || typeof v !== 'object') return; const n = Math.round(num(v.n, 0, 1e6)), s = {n, r:Math.round(num(v.r, 0, n)), last:v.last ? 1 : 0, at:num(v.at)};
    if([0,1,2].includes(v.box)){ s.box = v.box; s.due = num(v.due); } out.q[k] = s; });
  (Array.isArray(d.attempts) ? d.attempts : []).slice(-MAX_ATTEMPTS).forEach(a => { if(!a || typeof a !== 'object') return; const total = Math.round(num(a.total, 0, 2000));
    out.attempts.push({id:str(a.id, 40) || rnd(1e9).toString(36), at:num(a.at), kind:['exam','practice','mistakes'].includes(a.kind) ? a.kind : 'practice', label:str(a.label, 80), total, correct:Math.round(num(a.correct, 0, total)), unanswered:Math.round(num(a.unanswered, 0, total)), incorrect:Math.round(num(a.incorrect, 0, total)),
      points:num(a.points, 0, 1e5), totalPoints:num(a.totalPoints, 0, 1e5), percent:Math.round(num(a.percent, 0, 100) * 10) / 10, used:Math.round(num(a.used, 0, 1e6)), duration:Math.round(num(a.duration, 0, 1e6)),
      sections:(Array.isArray(a.sections) ? a.sections : []).slice(0, 60).filter(s => s && typeof s === 'object').map(s => ({section:str(s.section, 60), n:Math.round(num(s.n, 0, 2000)), correct:Math.round(num(s.correct, 0, 2000)), points:num(s.points, 0, 1e5), total:num(s.total, 0, 1e5), percent:Math.round(num(s.percent, 0, 100))})),
      items:(Array.isArray(a.items) ? a.items : []).slice(0, 2000).filter(x => x && typeof x === 'object' && okId(x.id)).map(x => ({id:x.id, chosen:choice(x.chosen), order:order(x.order), t:Math.round(num(x.t, 0, 1e6)), flag:x.flag ? 1 : 0, pts:[1,2,4].includes(x.pts) ? x.pts : 1, ok:x.ok ? 1 : 0}))}); });
  Object.keys(obj(d.marks)).slice(0, 5000).forEach(k => { if(okId(k)) out.marks[k] = 1; });
  Object.entries(obj(d.notes)).slice(0, 5000).forEach(([k,v]) => { if(okId(k) && typeof v === 'string' && v.trim()) out.notes[k] = v.slice(0, 500); });
  out.count = [5,10,20].includes(d.count) ? d.count : 10; out.zoom = Math.round(num(d.zoom, 0, 3)); out.tour = Math.round(num(d.tour, 0, 99)); out.ownBank = !!d.ownBank;
  const r = d.run;
  if(keepRun && r && typeof r === 'object' && Array.isArray(r.items) && r.items.length && r.items.length <= 2000 && ['exam','practice','mistakes','demo'].includes(r.kind))
    out.run = {id:str(r.id, 40) || 'run', kind:r.kind, label:str(r.label, 80), i:Math.round(num(r.i, 0, r.items.length - 1)), startedAt:num(r.startedAt), duration:Math.round(num(r.duration, 0, 1e6)), endAt:num(r.endAt),
      items:r.items.filter(x => x && typeof x === 'object' && okId(x.id)).map(x => ({id:x.id, order:order(x.order), chosen:choice(x.chosen), t:Math.round(num(x.t, 0, 1e6)), ...(x.checked ? {checked:true} : {}), ...(x.flag ? {flag:true} : {})}))};
  if(out.run && (!out.run.items.length || out.run.i >= out.run.items.length)) out.run = null;
  return out;
}
function loadDb(key){
  dbKey = key; let d = null; try{ d = JSON.parse(ls.get(key)); }catch(_){}
  db = cleanDb(d, true);
}
function save(){ if(ls.set(dbKey, JSON.stringify(db))) saveOk = true; else if(saveOk){ saveOk = false; toast('Your progress cannot be saved in this browser (private window or full storage). You can still practise.'); } }

const state = {theme:'', calcOpen:innerWidth >= 1200, left:0, warned:[], formulas:'', access:null, sid:''};
let tick = null;

function applyTheme(id){
  const t = THEMES.find(x => x.id === id) || THEMES[0];
  state.theme = t.id;
  const b = document.body;
  b.dataset.theme = t.id; b.dataset.meta = t.meta; b.dataset.calc = t.calc; b.dataset.opts = t.opts;
  t.side ? b.dataset.side = t.side : delete b.dataset.side;
  t.banner ? b.dataset.banner = t.banner : delete b.dataset.banner;
}
const shake = el => { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); };
function fmt(s){ const h=Math.floor(s/3600), m=Math.floor(s%3600/60), x=s%60; return [h,m,x].map(n=>String(n).padStart(2,'0')).join(':'); }
const dur = s => s >= 3600 ? `${Math.floor(s/3600)} h ${Math.floor(s%3600/60)} min` : s >= 60 ? `${Math.floor(s/60)} min ${s%60} s` : `${s} s`;
const when = t => { try{ return new Date(t).toLocaleString(undefined, {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'}); }catch(_){ return ''; } };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const rnd = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
function shuffle(a){ a = a.slice(); for(let i = a.length - 1; i > 0; i--){ const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// text with formulas: anything between $...$ is typeset by the bundled KaTeX; everything else is escaped
function rich(t){
  const parts = String(t == null ? '' : t).replace(/\\\$/g,'\u0001').split(/(\$\$[^$]+\$\$|\$[^$\n]+\$)/g);
  return parts.map((p,i) => {
    if(i % 2 && window.katex){ const d = p.startsWith('$$');
      try{ return katex.renderToString(p.slice(d?2:1, d?-2:-1).replace(/\u0001/g,'\\$'), {throwOnError:false, displayMode:d, trust:false, strict:'ignore', maxExpand:300}); }catch(_){} }
    return esc(p).replace(/\u0001/g,'$').replace(/\n/g,'<br>');
  }).join('');
}

/* ---------- the question bank ---------- */
const bank = {qs:[], byId:new Map(), sections:[], urls:new Map(), own:false, name:''};
function useBank(questions, own, name, images){
  bank.urls.forEach(u => URL.revokeObjectURL(u)); bank.urls = new Map();
  (images || []).forEach(im => bank.urls.set(im.name, URL.createObjectURL(new Blob([im.data], {type:im.mime}))));
  bank.qs = questions.slice(0, LIMITS.questions); bank.byId = new Map(bank.qs.map(q => [q.id, q]));
  bank.sections = [...new Set(bank.qs.map(q => q.section))]; bank.own = own; bank.name = name || '';
}
// a small picture for an option or an explanation
const pic = (name, alt, cls) => name && bank.urls.get(name) ? `<img class="${cls}" src="${esc(bank.urls.get(name))}" alt="${esc(alt)}" tabindex="0" role="button" data-zoomimg>` : '';
const optPic = (q, o, letter) => pic((q.optImages || [])[o], `Picture for option ${letter}. Select it to enlarge.`, 'optimg');
const expPic = q => pic(q.expImage, 'Picture for the explanation. Select it to enlarge.', 'qimg expimg');
const figure = q => q.image && bank.urls.get(q.image) ? `<img class="qimg" src="${esc(bank.urls.get(q.image))}" alt="Figure for this question. Select it to enlarge." tabindex="0" role="button" data-zoomimg>` : '';

// a bank file the user loads themselves is kept in this browser (IndexedDB), never uploaded
function idb(mode, fn){
  return new Promise((resolve, reject) => {
    let open; try{ open = indexedDB.open('eePractice', 1); }catch(e){ return reject(e); }
    open.onupgradeneeded = () => open.result.createObjectStore('kv');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => { const tx = open.result.transaction('kv', mode), req = fn(tx.objectStore('kv'));
      tx.oncomplete = () => { open.result.close(); resolve(req && req.result); }; tx.onerror = tx.onabort = () => { open.result.close(); reject(tx.error); }; };
  });
}
const getBytes = async path => { const r = await fetch(path, {cache:'no-cache'}); if(!r.ok) throw Object.assign(new Error('missing'), {status:r.status}); return r.arrayBuffer(); };
// the department's bank: locked to student IDs (bank/access.json + bank/bank.enc), or open (bank/bank.zip or bank/questions.csv)
let siteBank = null;
async function loadSiteBank(key){
  if(!siteBank){
    let buf;
    if(state.access) buf = await unlockBank(state.access, key, await getBytes('bank/' + baseName(state.access.bank.file)));
    else { try{ buf = await getBytes('bank/bank.zip'); }catch(_){ buf = await getBytes('bank/questions.csv'); } }
    const out = await readBankUpload(buf);
    if(out.errors.length) console.warn('Question bank problems:\n' + out.errors.join('\n'));
    siteBank = out;
  }
  useBank(siteBank.questions, false, 'Department question bank', siteBank.images);
}
async function loadBank(key){
  await loadSiteBank(key);
  if(!db.ownBank) return;
  try{ const own = await idb('readonly', s => s.get('bank'));
    if(own && own.csv){ const r = parseBank(own.csv, new Set(own.images.map(i => i.name))); if(r.questions.length) return useBank(r.questions, true, own.name, own.images); } }catch(_){}
  db.ownBank = false; save();
}

/* ---------- sign-in: only student IDs the department selected can open the questions ---------- */
function renderSignIn(msg){
  clearInterval(tick); document.body.classList.remove('calc-open'); document.title = 'Sign in · EE Exit Exam Practice';
  app.innerHTML = `<section class="view login"><form class="card" id="loginForm" novalidate>
    <div class="badge-ic">${ic('id')}</div>
    <h1>Sign in to practise</h1>
    <p class="muted nomargin">This practice site is for students selected by the Electrical Engineering Department.</p>
    <label for="sid">Student ID<input id="sid" inputmode="numeric" autocomplete="off" placeholder="e.g. 202100417" maxlength="12"></label>
    <p class="formerr" id="loginErr" role="alert"${msg ? '' : ' hidden'}>${esc(msg || '')}</p>
    <ul class="rules">
      <li>${ic('clock')}<span>Timed mock exams with the real exam's section weights.</span></li>
      <li>${ic('bolt')}<span>Practice by section, with the answer and an explanation after each question.</span></li>
      <li>${ic('lock')}<span>Your scores stay on this device. Nobody else can see them.</span></li>
    </ul>
    <button class="btn" type="submit" id="loginBtn">Continue ${ic('arrow','arrow')}</button>
  </form></section>${footHtml()}`;
  $('#sid').focus();
  let busy = false;
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault(); if(busy) return;
    const v = $('#sid').value.trim(), err = $('#loginErr'), btn = $('#loginBtn');
    const fail = m => { err.textContent = m; err.hidden = false; shake($('#loginForm')); $('#sid').focus(); };
    if(!STUDENT_ID_RE.test(v)) return fail('Enter your student ID using digits only.');
    busy = true; btn.disabled = true; btn.firstChild.textContent = 'Checking… ';
    const res = await signIn(v);
    busy = false;
    if(res !== true && $('#loginBtn')){ btn.disabled = false; btn.firstChild.textContent = 'Continue '; fail(res); }
  });
}
// true when the page was opened for this ID; otherwise the message to show
async function signIn(id){
  let who;
  try{ who = await checkId(state.access, id); }
  catch(_){ return 'This browser cannot open the practice site. Use a current version of Chrome, Edge, Firefox or Safari.'; }
  if(!who){ await new Promise(r => setTimeout(r, 600)); return 'This student ID is not on the department\'s list for the practice site. Check the number, or ask the department to add you.'; }
  // kept under the ID itself: who.tag changes every time the department makes new files, which would hide earlier progress
  state.sid = id; loadDb('eePractice.v1.' + id);
  try{ await loadBank(who.key); }catch(_){ return 'The questions could not be loaded. Check your internet connection and try again.'; }
  ls.set(K_ID, id); start(); return true;
}
function signOut(){ ls.del(K_ID); state.sid = ''; closeDrawer(true); useBank([], false, ''); siteBank = null; db = {q:{}, attempts:[], run:null, marks:{}, notes:{}}; renderSignIn(); }

/* ---------- choosing questions ---------- */
const stat = id => db.q[id] || {n:0, r:0};
const fresh = list => shuffle(list).sort((a,b) => stat(a.id).n - stat(b.id).n);     // least practised first, random among equals
// share n places by weight, never giving a group more than it has
function apportion(n, weights, caps){
  const out = weights.map(() => 0); let left = Math.min(n, caps.reduce((a,b) => a + b, 0));
  let active = weights.map((_,i) => i).filter(i => caps[i] > 0);
  while(left > 0 && active.length){
    const tw = active.reduce((a,i) => a + weights[i], 0);
    const shares = active.map(i => ({i, s:(tw ? weights[i]/tw : 1/active.length) * left}));
    let given = 0;
    shares.forEach(x => { const g = Math.min(Math.floor(x.s), caps[x.i] - out[x.i]); out[x.i] += g; given += g; x.r = x.s - Math.floor(x.s); });
    left -= given;
    if(!given) shares.filter(x => out[x.i] < caps[x.i]).sort((a,b) => b.r - a.r).slice(0, left).forEach(x => { out[x.i]++; left--; });
    active = active.filter(i => out[i] < caps[i]);
  }
  return out;
}
const etecWeights = () => { const w = bank.sections.map(s => ETEC[s.trim().toLowerCase()]); return w.some(x => x == null) ? null : w; };
function sectionCounts(total){ const pools = bank.sections.map(s => bank.qs.filter(q => q.section === s).length); return apportion(total, etecWeights() || pools, pools); }
function drawExam(total){
  const counts = sectionCounts(total), picked = [];
  bank.sections.forEach((s, si) => {
    const pool = bank.qs.filter(q => q.section === s), levels = [1,2,4].map(p => fresh(pool.filter(q => q.points === p)));
    const take = apportion(counts[si], LEVEL_MIX, levels.map(l => l.length));
    picked.push(...shuffle(levels.flatMap((l,i) => l.slice(0, take[i]))));
  });
  return picked;
}
function drawPractice(section, count, mistakesOnly, topic){
  const pool = bank.qs.filter(q => (section == null || q.section === section) && (topic == null || q.outcome === topic));
  if(mistakesOnly){ const due = shuffle(pool.filter(isDue)); return (due.length ? due : shuffle(pool.filter(inReview))).slice(0, count); }
  const rank = q => isDue(q) ? 0 : !stat(q.id).n ? 1 : inReview(q) ? 2 : 3;
  return fresh(pool).sort((a,b) => rank(a) - rank(b)).slice(0, count);
}
// options are shown in a random order, except where an option refers to the others ("both A and B", "all of the above")
const fixedOrder = q => q.options.some(o => /\b(above|below|both|neither|all of th|none of th|[A-D]\s*(and|or|&)\s*[A-D])\b/i.test(o));
function startRun(kind, label, questions, minutes){
  const now = Date.now();
  db.run = {id:now.toString(36) + rnd(1e6).toString(36), kind, label, i:0, startedAt:now, duration:minutes ? minutes * 60 : 0, endAt:minutes ? now + minutes * 60000 : 0,
    items:questions.map(q => ({id:q.id, order:fixedOrder(q) ? [0,1,2,3] : shuffle([0,1,2,3]), chosen:null, t:0}))};
  save(); state.warned = WARN_AT.filter(t => !minutes || minutes * 60 < t * 1.5); closeDrawer(true); renderRun();
}

/* ---------- home ---------- */
function mastery(section){
  const qs = bank.qs.filter(q => section == null || q.section === section); let n = 0, r = 0, seen = 0;
  qs.forEach(q => { const s = db.q[q.id]; if(s && s.n){ seen++; n += s.n; r += s.r; } });
  return {total:qs.length, seen, answered:n, percent:n ? Math.round(r/n*100) : null};
}
const inReview = q => { const s = db.q[q.id]; return !!s && s.box != null; };
const isDue = q => inReview(q) && (db.q[q.id].due || 0) <= Date.now();
function reviewInfo(){ const all = bank.qs.filter(inReview), due = all.filter(isDue), later = all.filter(q => !isDue(q));
  const next = later.length ? Math.max(1, Math.ceil((Math.min(...later.map(q => db.q[q.id].due)) - Date.now()) / DAY)) : 0;
  return {all:all.length, due:due.length, nextDays:next}; }
const mistakeCount = () => reviewInfo().all;
function renderHome(){
  clearInterval(tick); document.body.classList.remove('calc-open'); $$('.timewarn').forEach(e => e.remove());
  document.title = 'EE Exit Exam Practice';
  const top = `<span class="sp"></span>${state.sid ? `<span class="chip neutral">${ic('id')} ${esc(state.sid)}</span>` : ''}${installEvt ? `<button class="btn ghost" data-act="install">${ic('download')} Install</button>` : ''}<button class="btn ghost" data-act="tutorial">${ic('eye')} Tutorial</button><button class="btn ghost" data-act="themes">${ic('palette')} Look</button><button class="btn ghost" data-act="bank">${ic('layers')} Question bank</button>${state.sid ? `<button class="btn ghost" data-act="signout">${ic('lock')} Sign out</button>` : ''}`;
  if(!bank.qs.length){
    app.innerHTML = `<section class="view dash home"><div class="dash-top"><h1>Practise for the exit exam</h1>${top}</div><div class="card panel empty"><h2 class="h2">No questions yet</h2><p class="muted nomargin">The question bank could not be loaded. Check your connection and reload the page.</p><div class="btnrow center"><button class="btn" data-act="reload">${ic('refresh')} Reload</button></div></div></section>`;
    return;
  }
  const all = mastery(null), exams = db.attempts.filter(a => a.kind === 'exam'), best = exams.reduce((m,a) => Math.max(m, a.percent), 0), rv = reviewInfo(), wrong = rv.all, saved = savedList().length;
  const last = exams.slice(-12);
  const kpi = (i, icon, v, l, s, hero) => `<div class="card kpi${hero?' hero':''}" style="--i:${i}"><div class="kic">${ic(icon)}</div><div><div class="v">${v}</div><div class="l">${l}</div><div class="s">${s}</div></div></div>`;
  const tile = (name, sec) => { const m = mastery(sec);
    return `<button class="card drill" data-drill="${sec == null ? '' : esc(sec)}"${sec == null ? ' data-all="1"' : ''}><strong>${esc(name)}</strong><span class="muted small">${plural(m.total, 'question', 'questions')}</span>
      <span class="mini wide"><i style="width:${m.percent == null ? 0 : m.percent}%"></i></span><span class="small${m.percent == null ? ' muted' : ''}">${m.percent == null ? (sec == null ? 'A mix from every section' : 'Not tried yet') : `${m.percent}% right · ${m.seen} of ${m.total} tried`}</span></button>`; };
  app.innerHTML = `<section class="view dash home">
    <div class="dash-top"><h1>Practise for the exit exam</h1>${top}</div>
    <p class="muted nomargin">${bank.own ? `Using your own question bank file: <strong>${esc(bank.name)}</strong>. ` : ''}Your progress is saved on this device only. Nobody else can see it.</p>
    <div class="kpis">
      ${kpi(0, 'trophy', exams.length ? best + '%' : '—', 'Best mock exam', exams.length ? `${plural(exams.length, 'mock exam', 'mock exams')} taken · pass mark ${PASS_MARK}%` : 'No mock exam taken yet', true)}
      ${kpi(1, 'target', all.percent == null ? '—' : all.percent + '%', 'Answers right', all.answered ? `${plural(all.answered, 'answer', 'answers')} so far` : 'Answer a question to begin')}
      ${kpi(2, 'book', `${all.seen}<small> / ${all.total}</small>`, 'Questions tried', all.seen === all.total ? 'You have seen every question' : `${all.total - all.seen} still new to you`)}
      ${kpi(3, 'flag', rv.due, 'To review today', rv.due ? 'Missed questions that are due again' : wrong ? `${wrong} missed, next due in ${plural(rv.nextDays, 'day', 'days')}` : 'Nothing waiting for review')}
    </div>
    <div class="modes">
      <div class="card mode"><div class="badge-ic">${ic('clock')}</div><h2>Mock exam</h2><p class="muted">Timed, like the real exam, with the same section weights. At the end you see your score, the right answers and explanations.</p><button class="btn" data-act="exam">Set up a mock exam ${ic('arrow','arrow')}</button></div>
      <div class="card mode"><div class="badge-ic">${ic('bolt')}</div><h2>Practice</h2><p class="muted">No timer. You see the answer and an explanation after each question. New questions and ones you missed come first.</p><label class="field inline">Questions per round<select id="pCount">${[5,10,20].map(n => `<option${n === (db.count || 10) ? ' selected' : ''}>${n}</option>`).join('')}</select></label><button class="btn" data-act="sections">Choose a section ${ic('arrow','arrow')}</button></div>
      <div class="card mode"><div class="badge-ic">${ic('flag')}</div><h2>Review my mistakes</h2><p class="muted">${rv.due ? `${plural(rv.due, 'missed question is', 'missed questions are')} due today. A missed question comes back after 1, 3 and 7 days until you get it right each time.` : wrong ? `Nothing is due today. ${plural(wrong, 'missed question', 'missed questions')} will come back, the next in ${plural(rv.nextDays, 'day', 'days')}.` : 'Questions you answer wrongly come back after 1, 3 and 7 days, until you get them right each time.'}</p><button class="btn" data-act="mistakes"${wrong ? '' : ' disabled'}>${rv.due ? `Review ${Math.min(rv.due, 20)}` : wrong ? 'Review early' : 'Review'} ${ic('arrow','arrow')}</button></div>
    </div>
    ${planHtml()}
    <h2 class="h2" id="sections" tabindex="-1">Practise by section</h2>
    <div class="drills">${tile('All sections', null)}${bank.sections.map(s => tile(s, s)).join('')}</div>
    ${topicsHtml()}
    <div class="h2row"><h2 class="h2">Saved questions and notes</h2></div>
    <div class="card panel savedcard"><p class="muted nomargin">${saved ? `You saved ${plural(saved, 'question', 'questions')}. Open the list to read your notes, practise them again, or print them to ask a lecturer.` : 'While you answer a question you can save it and write a note on it, for example to ask a lecturer. Saved questions are listed here.'}</p><div class="btnrow"><button class="btn ghost" data-act="saved"${saved ? '' : ' disabled'}>${ic('save')} Open my saved questions${saved ? ` (${saved})` : ''}</button></div></div>
    <div class="h2row"><h2 class="h2">My progress</h2><span class="sp"></span><button class="btn ghost" data-act="exportdata">${ic('download')} Save my progress to a file</button><label class="btn ghost filebtn2">${ic('upload')} Load a progress file<input type="file" id="importFile" accept=".json,application/json"></label></div>
    ${db.attempts.length ? `<div class="charts">
      <div class="card panel"><h2>${ic('chart')} Mock exam scores <small>${last.length ? `last ${last.length}` : ''}</small></h2>
        ${last.length ? `<div class="hist scores">${last.map((a,i) => `<div class="${a.percent >= PASS_MARK ? 'hi' : ''}" title="${esc(when(a.at))}"><span>${a.percent}%</span><i style="--i:${i};height:${Math.max(2, a.percent * .8)}%"></i></div>`).join('')}<hr style="bottom:${PASS_MARK * .8}%"></div><p class="muted small nomargin">Oldest on the left. The line is the pass mark (${PASS_MARK}%).</p>` : `<p class="muted nomargin">Take a mock exam to see your scores here.</p>`}</div>
      <div class="card panel"><h2>${ic('target')} By section <small>all your answers so far</small></h2>
        <div class="sbars">${bank.sections.map((s,i) => { const m = mastery(s); return `<div class="sbar"><span>${esc(s)}</span><div class="tr"><i style="--i:${i};width:${m.percent || 0}%"></i></div><b>${m.percent == null ? '—' : m.percent + '%'}</b></div>`; }).join('')}</div>
        </div></div>
    <div class="card tablewrap"><table><thead><tr><th>When</th><th>What</th><th>Score</th><th>Correct</th><th>Time</th><th></th></tr></thead><tbody>
      ${db.attempts.slice().reverse().slice(0, 30).map((a,i) => `<tr style="--i:${Math.min(i,8)}"><td>${esc(when(a.at))}</td><td>${esc(a.label)}</td><td><span class="mini"><i style="width:${a.percent}%"></i></span><strong>${a.percent}%</strong></td><td>${a.correct} of ${a.total}</td><td>${dur(a.used)}</td><td class="right"><button class="linkbtn" data-review="${esc(a.id)}">Review ${ic('arrow')}</button></td></tr>`).join('')}
    </tbody></table></div>` : `<div class="card panel empty"><p class="muted nomargin">Nothing here yet. Your scores and your strong and weak sections appear after your first round.</p></div>`}
  </section>${footHtml()}`;
}
// "What to do next": turns the scores into a short study plan
function topicStats(){
  const m = new Map(); bank.qs.forEach(q => { if(!q.outcome) return; const k = q.section + '\n' + q.outcome, t = m.get(k) || {section:q.section, topic:q.outcome, total:0, n:0, r:0, seen:0}; m.set(k, t); t.total++; const s = db.q[q.id]; if(s && s.n){ t.seen++; t.n += s.n; t.r += s.r; } });
  return [...m.values()].map(t => ({...t, percent:t.n ? Math.round(t.r / t.n * 100) : null}));
}
function planHtml(){
  const steps = [], rv = reviewInfo(), exams = db.attempts.filter(a => a.kind === 'exam'), all = mastery(null);
  if(rv.due) steps.push({t:`Review the ${plural(rv.due, 'missed question that is', 'missed questions that are')} due today`, s:'Repeating what you missed, spaced over a few days, is what makes it stick.', b:`<button class="btn" data-act="mistakes">Review ${Math.min(rv.due, 20)} ${ic('arrow','arrow')}</button>`});
  const secs = bank.sections.map(s => ({s, m:mastery(s)}));
  const weak = secs.filter(x => x.m.answered >= 3 && x.m.percent < 80).sort((a,b) => a.m.percent - b.m.percent)[0];
  if(weak) steps.push({t:`Work on ${weak.s}`, s:`It is your weakest section so far: ${weak.m.percent}% right.`, b:`<button class="btn" data-drill="${esc(weak.s)}">Practise ${esc(weak.s)} ${ic('arrow','arrow')}</button>`});
  const wt = topicStats().filter(t => t.n >= 2 && t.percent < 60 && (!weak || t.section !== weak.s)).sort((a,b) => a.percent - b.percent)[0];
  if(wt) steps.push({t:`Drill the topic ${wt.topic}`, s:`${wt.percent}% right in ${wt.section}.`, b:`<button class="btn" data-topic="${esc(wt.topic)}" data-sec="${esc(wt.section)}">Practise this topic ${ic('arrow','arrow')}</button>`});
  const fresh = secs.filter(x => !x.m.seen)[0];
  if(fresh && steps.length < 3) steps.push({t:`Try ${fresh.s}`, s:'You have not practised this section yet.', b:`<button class="btn" data-drill="${esc(fresh.s)}">Start ${esc(fresh.s)} ${ic('arrow','arrow')}</button>`});
  const lastExam = exams.length ? exams[exams.length - 1].at : 0;
  if(steps.length < 3 && all.answered >= 10 && Date.now() - lastExam > 7 * DAY) steps.push({t:exams.length ? 'Take another mock exam' : 'Take your first mock exam', s:exams.length ? 'Your last one was more than a week ago.' : 'It shows how you do against the clock, section by section.', b:`<button class="btn" data-act="exam">Set up a mock exam ${ic('arrow','arrow')}</button>`});
  if(!steps.length) steps.push(all.answered ? {t:'Keep going with a mixed round', s:'Nothing is due and no section stands out as weak. A mix from every section keeps everything fresh.', b:`<button class="btn" data-all="1" data-drill="">Practise all sections ${ic('arrow','arrow')}</button>`}
    : {t:'Start with a short practice round', s:'Ten questions from every section show where you stand. Your plan appears here afterwards.', b:`<button class="btn" data-all="1" data-drill="">Practise all sections ${ic('arrow','arrow')}</button>`});
  return `<h2 class="h2">What to do next</h2><ol class="plan">${steps.slice(0, 3).map((x,i) => `<li class="card"><span class="n">${i + 1}</span><div><strong>${esc(x.t)}</strong><span class="muted small">${esc(x.s)}</span></div>${x.b}</li>`).join('')}</ol>`;
}
function topicsHtml(){
  const ts = topicStats(); if(ts.length < 2) return '';
  return `<h2 class="h2">Practise by topic</h2><div class="topics">${bank.sections.map(s => { const mine = ts.filter(t => t.section === s); return mine.length ? `<div class="card topicrow"><strong>${esc(s)}</strong><div>${mine.map(t => `<button class="topic${t.percent != null && t.percent < 60 ? ' weak' : ''}" data-topic="${esc(t.topic)}" data-sec="${esc(s)}">${esc(t.topic)} <b>${t.percent == null ? t.total : t.percent + '%'}</b></button>`).join('')}</div></div>` : ''; }).join('')}</div><p class="muted small nomargin">A number is how many questions the topic has. A percentage is how many of your answers were right; topics under 60% are outlined.</p>`;
}
const footHtml = () => `<footer class="foot">EE Exit Exam Practice · Version ${esc(VERSION)} · <button class="linkbtn" type="button" data-act="whatsnew">What is new</button> · <a class="linkbtn" href="guide.html">Guide</a></footer>`;
const savedList = () => bank.qs.filter(q => (db.marks && db.marks[q.id]) || (db.notes && db.notes[q.id]));

/* ---------- mock exam set-up ---------- */
function openExamSetup(){
  const max = bank.qs.length, sizes = [...new Set([60, 30, 15].filter(n => n <= max).concat(max < 15 ? [max] : []))];
  const w = drawer('Mock exam', dhead('', 'Mock exam', 'A timed run with questions from every section.') + `
    <div class="fields"><label class="field">Questions<select id="xN">${sizes.map(n => `<option value="${n}">${n}${n === 60 ? ' (full exam)' : n === 30 ? ' (half)' : n === 15 ? ' (short)' : ''}</option>`).join('')}</select></label>
      <label class="field">Time allowed (minutes)<input id="xMin" class="num" type="number" min="1" max="300" inputmode="numeric"></label></div>
    <div id="xSplit"></div>
    <ul class="rules">
      <li>${ic('clock')}<span>The timer starts when you press Start and does not pause, even if you close the page.</span></li>
      <li>${ic('one')}<span>One question at a time. You can move back and forward and change answers until you submit.</span></li>
      <li>${ic('check')}<span>No penalty for a wrong answer, so answer every question.</span></li>
      <li>${ic('calc')}<span>Use only the on-screen calculator${state.formulas ? ' and the formula sheet' : ''}, as in the real exam.</span></li>
    </ul>
    <p class="formerr" id="xErr" role="alert" hidden></p>
    <button class="btn" id="xGo">Start the exam ${ic('arrow','arrow')}</button>`);
  const paint = () => { const n = +$('#xN', w).value, counts = sectionCounts(n);
    $('#xSplit', w).innerHTML = `<h3 class="h3 mb12">Questions per section</h3><div class="sbars">${bank.sections.map((s,i) => `<div class="sbar"><span>${esc(s)}</span><div class="tr"><i style="--i:${i};width:${counts[i]/n*100}%"></i></div><b>${counts[i]}</b></div>`).join('')}</div><p class="muted small">${etecWeights() ? 'The split follows the real exam: Circuits 25%, Electronics 25%, Signals and Systems 20%, Electromagnetics 15%, Digital Systems 15%.' : 'The split follows the number of questions in each section of this bank.'}</p>`; };
  const setN = () => { $('#xMin', w).value = +$('#xN', w).value * 2; paint(); };
  $('#xN', w).onchange = setN; setN();
  $('#xGo', w).onclick = () => { const n = +$('#xN', w).value, m = Math.round(+$('#xMin', w).value);
    if(!(m >= 1 && m <= 300)){ const e = $('#xErr', w); e.textContent = 'Enter a time between 1 and 300 minutes.'; e.hidden = false; return shake($('#xMin', w)); }
    startRun('exam', `Mock exam · ${n} questions`, drawExam(n), m); };
}

/* ---------- answering questions (mock exam and practice share this screen) ---------- */
const answeredCount = r => r.items.filter(it => it.chosen != null).length;
const rightCount = r => r.items.filter(it => it.checked && bank.byId.get(it.id).correct === it.chosen).length;
const curQ = () => bank.byId.get(db.run.items[db.run.i].id);
const runSections = r => [...new Set(r.items.map(it => bank.byId.get(it.id).section))];

function timeWarning(){
  const t = WARN_AT.find(x => state.left <= x && !state.warned.includes(x)); if(!t) return;
  state.warned.push(t);
  $$('.timewarn').forEach(e => e.remove());
  const w = document.createElement('div'); w.className = 'timewarn'; w.setAttribute('role','alert');
  w.innerHTML = `${ic('clock')}<span><strong>${t >= 120 ? t/60 + ' minutes' : '1 minute'} left.</strong> ${t <= 300 ? 'Answer every question you can; unanswered questions score zero.' : 'Keep an eye on your pace.'}</span>`;
  document.body.appendChild(w); setTimeout(() => w.remove(), 9000);
}
function startTimer(){
  clearInterval(tick); let n = 0;
  tick = setInterval(() => {
    const r = db.run; if(!r) return clearInterval(tick);
    const it = r.items[r.i];
    if(!document.hidden && !(r.kind !== 'exam' && it.checked)) it.t++;
    if(r.kind === 'exam'){
      state.left = Math.max(0, Math.round((r.endAt - Date.now()) / 1000)); paintTimer(); timeWarning();
      if(state.left === 0){ closeModal(); finish(); toast(`${ic('clock')} Time is up. Your exam was submitted.`); return; }
    } else paintTimer();
    if(++n % 10 === 0) save();
  }, 1000);
}
function paintTimer(){
  const r = db.run; if(!r) return;
  if(r.kind === 'exam'){ $$('[data-b=time]').forEach(e => e.textContent = fmt(state.left)); $$('.timer').forEach(e => e.classList.toggle('low', state.left < 300)); }
  else { const s = r.items.reduce((a,it) => a + it.t, 0); $$('[data-b=time]').forEach(e => e.textContent = fmt(s)); }
}

function renderRun(){
  const r = db.run, exam = r.kind === 'exam', total = r.items.length, secs = runSections(r);
  document.title = (exam ? 'Mock exam' : 'Practice') + ' · EE Exit Exam Practice';
  document.body.classList.toggle('calc-open', state.calcOpen);
  if(exam) state.left = Math.max(0, Math.round((r.endAt - Date.now()) / 1000));
  const calcBtn = cls => `<button class="${cls}" data-act="calc" aria-pressed="${state.calcOpen}">${ic('calc')} Calculator</button>`;
  app.innerHTML = `<section class="view${exam ? '' : ' practice'}">
  <div class="strip">
    <span><strong>${exam ? 'Mock exam' : r.kind === 'mistakes' ? 'Mistakes review' : r.kind === 'demo' ? 'Demo round' : 'Practice'}</strong></span>
    <span><span class="lbl">Section <span data-b="secn"></span> of ${secs.length}</span> · <strong data-b="sec"></strong></span>
    <div class="progress" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="${total}"><i data-b="bar"></i></div>
    <span>Question <strong data-b="qn"></strong> of ${total}</span>
    ${exam ? '' : `<span><strong data-b="right"></strong> right so far</span>`}
    <span class="timer">${ic('clock')}<span data-b="time"></span></span>
    ${calcBtn('btn ghost')}
  </div>
  <div class="exam-grid">
    <aside class="side" aria-label="Status">
      <svg class="rays" viewBox="0 0 300 300" aria-hidden="true"><g transform="translate(0,300) scale(1,-1)" stroke="#3A1C08" stroke-width="3">${Array.from({length:11},(_,i)=>`<line x1="0" y1="0" x2="520" y2="0" transform="rotate(${i*9})"/>`).join('')}</g></svg>
      <div class="bigwrap"><span class="slabel">Question</span><div class="big"><span data-b="qn"></span><small> / ${total}</small></div></div>
      <div><span class="slabel">Section <span data-b="secn"></span> of ${secs.length}</span><br><strong class="secname" data-b="sec"></strong><div class="progress mt10"><i data-b="bar"></i></div></div>
      <ol class="rail" id="rail"></ol>
      <div class="idbox"><span class="slabel">${exam ? 'Answered' : 'Right so far'}</span><br><strong class="monoid" data-b="${exam ? 'count' : 'right'}"></strong></div>
      <div>${calcBtn('btn ghost')}</div>
      <div class="tbox"><span class="slabel">${exam ? 'Time left' : 'Time'}</span><br><span class="timer">${ic('clock')}<span data-b="time"></span></span></div>
    </aside>
    <div class="qwrap"><article class="card qcard in" id="qcard"></article></div>
    <aside class="card calc" id="calc" aria-label="Calculator"></aside>
  </div>
  <div class="dock">
    <div class="progress"><i data-b="bar"></i></div><span><strong data-b="qn"></strong> / ${total}</span>
    <span class="timer">${ic('clock')}<span data-b="time"></span></span>
    ${calcBtn('btn white')}
    ${exam ? `<button class="btn white" data-act="nav">${ic('one')} Questions</button>` : ''}
    <button class="btn white" data-act="prev" aria-label="Previous question">${ic('arrow','flip')}</button>
    <button class="btn" data-act="next"><span data-b="nextlabel">Next</span> ${ic('arrow','arrow')}</button>
  </div></section>`;
  buildCalc(); paintQuestion(false); paintTimer(); startTimer();
}

function feedbackHtml(q, it){
  const ok = it.chosen === q.correct, letter = 'ABCD'[it.order.indexOf(q.correct)];
  return `<div class="feedback ${ok ? 'ok' : 'bad'}"><strong>${ic(ok ? 'check' : 'x')} ${ok ? 'Correct.' : `Not quite. The answer is ${letter}.`}</strong>${q.explanation ? `<p>${rich(q.explanation)}</p>` : ''}${expPic(q)}</div>`;
}
const noteHtml = q => db.notes && db.notes[q.id] ? `<p class="mynote">${ic('edit')}<span><strong>My note:</strong> ${esc(db.notes[q.id])}</span></p>` : '';
async function editNote(q, after){
  const v = await confirmBox('My note on this question', 'Only you can see it. It is kept on this device with the saved question.', 'Save note', {name:'note', label:'Note (up to 500 characters)', value:(db.notes && db.notes[q.id]) || '', area:true});
  if(!v) return; db.notes = db.notes || {}; db.marks = db.marks || {};
  const t = v.note.trim().slice(0, 500); if(t){ db.notes[q.id] = t; db.marks[q.id] = 1; } else delete db.notes[q.id];
  save(); after();
}
async function reportProblem(q){
  const v = await confirmBox('Report a problem with this question', state.reportEmail ? 'Say what looks wrong. Your email app opens with the report ready to send to the department.' : 'Say what looks wrong. The report is copied so you can paste it into a message to your instructor.', state.reportEmail ? 'Open my email' : 'Copy the report', {name:'what', label:'What is wrong? (wrong answer, typing mistake, unclear picture)', value:'', area:true});
  if(!v) return;
  const body = `Problem with a practice question\n\nSection: ${q.section}\nQuestion: ${q.text}\nOptions: A) ${q.options[0]}  B) ${q.options[1]}  C) ${q.options[2]}  D) ${q.options[3]}\nMarked correct: ${'ABCD'[q.correct]}\nQuestion code: ${q.id}\nSite version: ${VERSION}\n\nWhat looks wrong:\n${v.what.trim().slice(0, 1000)}\n`;
  if(state.reportEmail){ location.href = 'mailto:' + encodeURIComponent(state.reportEmail) + '?subject=' + encodeURIComponent('Practice question problem: ' + q.section) + '&body=' + encodeURIComponent(body); return; }
  try{ await navigator.clipboard.writeText(body); toast(`${ic('check')} Report copied. Paste it into a message to your instructor.`); }
  catch(_){ drawer('Report', dhead('', 'Your report', 'Copy this text and send it to your instructor.') + `<textarea class="reportbox" readonly rows="14">${esc(body)}</textarea>`); }
}
function paintQuestion(animate){
  const r = db.run, card = $('#qcard'); if(!r || !card) return;
  const fill = () => {
    if(db.run !== r || !card.isConnected) return;
    const it = r.items[r.i], q = curQ(), exam = r.kind === 'exam';
    card.innerHTML = `${coachHtml(r, it)}<div class="qmeta"><span class="chip pts">${ic('bolt')} ${q.points} ${q.points>1?'points':'point'}</span><span class="chip neutral">${esc(q.section)}</span>${q.outcome ? `<span class="chip neutral">${esc(q.outcome)}</span>` : ''}<span class="sp"></span>
      ${exam ? `<button type="button" class="tool" data-act="flag" aria-pressed="${!!it.flag}">${ic('flag')} <span class="lbl">${it.flag ? 'Flagged' : 'Flag'}</span></button>
      <button type="button" class="tool navtool" data-act="nav" aria-label="Questions">${ic('one')} <span class="lbl">Questions</span> <b data-b="count"></b></button>` : ''}
      ${state.formulas ? `<button type="button" class="tool" data-act="formulas">${ic('book')} <span class="lbl">Formulas</span></button>` : ''}
      <span class="zoomer" role="group" aria-label="Text size"><button type="button" class="tool" data-act="zoomout" aria-label="Smaller text">A−</button><button type="button" class="tool" data-act="zoomin" aria-label="Larger text">A+</button></span>
      <button type="button" class="tool" data-act="leave" aria-label="${exam ? 'Leave the exam' : 'Stop this round'}">${ic('x')} <span class="lbl">${exam ? 'Leave' : 'Stop'}</span></button></div>
    <h1 class="qtext"><span class="qno">${r.i + 1}.</span> ${rich(q.text)}</h1>${figure(q)}
    <div class="opts" role="radiogroup" aria-label="Answer choices">${it.order.map((o,k) => { const sel = it.chosen === o, cls = it.checked ? (o === q.correct ? ' right' : sel ? ' wrongpick' : '') : sel ? ' sel' : '';
      return `<label class="opt${cls}" style="--i:${k}"><input type="radio" name="ans" value="${k}"${sel ? ' checked' : ''}${it.checked ? ' disabled' : ''}><span class="letter">${'ABCD'[k]}</span><span class="txt">${rich(q.options[o])}${optPic(q, o, 'ABCD'[k])}</span><kbd>${'ABCD'[k]}</kbd><span class="tick"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.500 4.500L19 7.500"/></svg></span></label>`; }).join('')}</div>
    <div id="feedback" aria-live="polite">${it.checked ? feedbackHtml(q, it) : ''}</div>
    <div class="qextras">${noteHtml(q)}<div class="btnrow"><button type="button" class="linkbtn" data-act="mark" aria-pressed="${!!(db.marks && db.marks[q.id])}">${ic('save')} <span>${db.marks && db.marks[q.id] ? 'Saved' : 'Save this question'}</span></button><button type="button" class="linkbtn" data-act="note">${ic('edit')} ${db.notes && db.notes[q.id] ? 'Edit my note' : 'Add a note'}</button><button type="button" class="linkbtn" data-act="report">${ic('flag')} Report a problem</button></div></div>
    <div class="qfoot"><button class="btn ghost" data-act="prev">${ic('arrow','flip')} Previous</button>
      <span class="note">${ic('check')} ${exam ? `<span><strong data-b="answered"></strong> answered · <strong data-b="left"></strong> left</span>` : `<span><strong data-b="right"></strong> right of <strong data-b="checked"></strong> checked</span>`}</span>
      <button class="btn" data-act="next"><span data-b="nextlabel"></span> <kbd>Enter</kbd>${ic('arrow','arrow')}</button></div>`;
    card.classList.remove('out'); card.classList.add('in');
    paintMeta();
  };
  if(animate && !reduce.matches){ card.classList.remove('in'); card.classList.add('out'); setTimeout(fill, 220); } else fill();
}
function paintMeta(){
  const r = db.run, it = r.items[r.i], q = curQ(), total = r.items.length, exam = r.kind === 'exam', secs = runSections(r), si = secs.indexOf(q.section);
  const done = exam ? answeredCount(r) : r.items.filter(x => x.checked).length, right = exam ? 0 : rightCount(r), last = r.i === total - 1;
  const set = (k,v) => $$(`[data-b=${k}]`).forEach(e => { if(e.textContent !== String(v)){ e.textContent = v; if(k === 'qn' && e.closest('.big')){ e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } } });
  set('sec', q.section); set('secn', si + 1); set('qn', r.i + 1); set('answered', done); set('left', total - done); set('count', `${done}/${total}`); set('right', right); set('checked', done);
  set('nextlabel', exam ? (last ? 'Review and submit' : 'Next') : !it.checked ? 'Check answer' : last ? 'See my summary' : 'Next question');
  $$('[data-b=bar]').forEach(e => e.style.width = (done/total*100) + '%');
  $$('.progress[role=progressbar]').forEach(e => { e.setAttribute('aria-valuenow', done); e.setAttribute('aria-label', `${done} of ${total} questions ${exam ? 'answered' : 'checked'}`); });
  const isDone = x => exam ? x.chosen != null : x.checked, secDone = s => r.items.every(x => bank.byId.get(x.id).section !== s || isDone(x));
  const rail = $('#rail'); if(rail) rail.innerHTML = secs.map((s,i) => `<li class="${secDone(s) ? 'done' : ''}${i === si ? ' cur' : ''}"><span class="n">${secDone(s) ? ic('check') : i + 1}</span>${esc(s)}</li>`).join('');
  $$('[data-act=prev]').forEach(b => b.disabled = r.i === 0);
  paintNav();
}
function selectOpt(k){
  const r = db.run; if(!r || moving) return; const it = r.items[r.i], opts = $$('#qcard .opt'); if(!opts[k] || it.checked) return;
  it.chosen = it.order[k]; save();
  opts.forEach((o,j) => { o.classList.toggle('sel', j === k); if(j === k) $('input', o).checked = true; });
  paintMeta(); paintCoach();
}
// A missed question comes back after 1 day, then 3, then 7. Three right answers in a row clear it.
const DAY = 86400000, REVIEW_GAPS = [1, 3, 7];
function mark(id, ok){
  const s = db.q[id] || (db.q[id] = {n:0, r:0}), now = Date.now(); s.n++; if(ok) s.r++; s.last = ok ? 1 : 0; s.at = now;
  if(!ok){ s.box = 0; s.due = now + DAY; }
  else if(s.box != null){ s.box++; if(s.box >= REVIEW_GAPS.length){ delete s.box; delete s.due; } else s.due = now + REVIEW_GAPS[s.box] * DAY; }
}
function check(){
  const r = db.run, it = r.items[r.i], q = curQ(); if(it.checked || it.chosen == null) return;
  it.checked = true; if(r.kind !== 'demo') mark(q.id, it.chosen === q.correct); save();
  $$('#qcard .opt').forEach((o,k) => { const orig = it.order[k]; o.classList.remove('sel'); o.classList.toggle('right', orig === q.correct); o.classList.toggle('wrongpick', orig === it.chosen && orig !== q.correct); $('input', o).disabled = true; });
  $('#feedback').innerHTML = feedbackHtml(q, it); paintMeta(); paintCoach();
  $('#feedback').scrollIntoView({block:'nearest', behavior:reduce.matches ? 'auto' : 'smooth'});
  const b = $('.qfoot [data-act=next]'); if(b && b.offsetParent) b.focus({preventScroll:true});
  $('#feedback').scrollIntoView({block:'nearest', behavior:reduce.matches ? 'auto' : 'smooth'});
}
let moving = false;
function goTo(n){
  const r = db.run; if(!r || moving || n < 0 || n >= r.items.length || n === r.i) return;
  moving = true; closeDrawer(); r.i = n; save(); paintQuestion(true);
  // open again the moment the new question is drawn, so that a very quick answer is never ignored
  const ready = () => { moving = false; if(scrollY > 120) scrollTo(0, 0); };
  reduce.matches ? ready() : setTimeout(ready, 220);
}
function primary(){
  const r = db.run; if(!r || moving) return; const it = r.items[r.i], last = r.i === r.items.length - 1;
  if(r.kind === 'exam') return last ? askSubmit() : goTo(r.i + 1);
  if(!it.checked){ if(it.chosen == null){ toast('Choose an answer first.'); return; } return check(); }
  last ? finish() : goTo(r.i + 1);
}
async function askSubmit(){
  const r = db.run; if(!r || r.kind !== 'exam' || $('#modalWrap')) return; closeDrawer(true);
  const total = r.items.length, done = answeredCount(r), left = total - done, flagged = r.items.filter(x => x.flag).length;
  const ok = await confirmBox('Submit your exam?', (left ? `You have answered ${done} of ${total} questions. ${left} ${left === 1 ? 'question is' : 'questions are'} still unanswered and will score zero. ` : `You have answered all ${total} questions. `) + (flagged ? `You flagged ${plural(flagged, 'question', 'questions')} to look at again. ` : '') + 'After you submit you cannot change anything.', 'Submit exam');
  if(ok && db.run === r) finish();
}
async function askLeave(){
  const r = db.run; if(!r || $('#modalWrap')) return;
  if(r.kind === 'demo'){ if(!db.tour) return toast('Finish this short demo first. It takes about a minute.'); db.run = null; save(); return renderHome(); }
  if(r.kind === 'exam'){ if(await confirmBox('Leave this exam?', 'The exam will be thrown away. It will not be marked and will not appear in your progress.', 'Leave exam') && db.run === r){ db.run = null; save(); closeDrawer(true); renderHome(); } }
  else if(!r.items.some(x => x.checked)){ db.run = null; save(); renderHome(); }
  else if(await confirmBox('Stop this round?', 'You will see a summary of the questions you have checked so far.', 'Stop and see summary') && db.run === r) finish();
}
function navHtml(){
  const r = db.run;
  return runSections(r).map(sec => `<div class="navsec"><h3 class="h3">${esc(sec)}</h3><div class="navgrid">${r.items.map((it,k) => bank.byId.get(it.id).section !== sec ? '' : `<button type="button" class="navq${it.chosen != null ? ' ans' : ''}${k === r.i ? ' cur' : ''}${it.flag ? ' flagged' : ''}" data-goto="${k}" aria-label="Question ${k+1}, ${it.chosen != null ? 'answered' : 'not answered'}${it.flag ? ', flagged' : ''}${k === r.i ? ', current question' : ''}">${k+1}</button>`).join('')}</div></div>`).join('');
}
function paintNav(){ const b = $('#navBody'), r = db.run; if(!b || !r) return; b.innerHTML = navHtml(); const d = answeredCount(r);
  $('#navSum').innerHTML = `<div><span>Answered</span><b>${d}</b></div><div><span>Not answered</span><b>${r.items.length - d}</b></div><div><span>Flagged</span><b>${r.items.filter(x => x.flag).length}</b></div>`; }
function openNav(){
  if(!db.run || db.run.kind !== 'exam') return;
  const w = drawer('Questions', dhead('', 'Questions', 'Jump to any question. You can change answers until you submit.') + `
    <div class="qm-sum" id="navSum"></div>
    <div class="navkey"><span><i class="navq ans"></i>Answered</span><span><i class="navq"></i>Not answered</span><span><i class="navq flagged"></i>Flagged</span><span><i class="navq cur"></i>You are here</span></div>
    <div id="navBody"></div>
    <button class="btn" id="navSubmit">${ic('check')} Submit exam</button>`);
  paintNav();
  w.addEventListener('click', e => { const g = e.target.closest('[data-goto]'); if(g){ goTo(+g.dataset.goto); closeDrawer(); } });
  $('#navSubmit', w).onclick = askSubmit;
}
function setZoom(z){ z = Math.max(0, Math.min(3, z|0)); document.body.dataset.zoom = z; db.zoom = z; save(); }
function openFormulas(){ if(state.formulas) drawer('Formula sheet', dhead('', 'Formula sheet', 'You can keep this open while you read the question.') + `<div class="formulas">${rich(state.formulas)}</div>`); }
function zoomImage(img, byKey){
  if($('#lightbox')) return;
  const w = document.createElement('div'); w.id = 'lightbox'; w.setAttribute('role','dialog'); w.setAttribute('aria-modal','true'); w.setAttribute('aria-label','Enlarged figure');
  w.innerHTML = `<img alt="Enlarged figure"><button class="btn" type="button">${ic('x')} Close</button>`; $('img', w).src = img.src;
  const close = () => { w.remove(); if(byKey && img.isConnected) img.focus({preventScroll:true}); else img.blur(); }; w.onclick = close;
  w.addEventListener('keydown', e => { if(e.key === 'Escape'){ e.preventDefault(); close(); } e.stopPropagation(); });
  document.body.appendChild(w); $('button', w).focus();
}

/* ---------- marking and results ---------- */
function finish(){
  const r = db.run; if(!r) return; clearInterval(tick); closeDrawer(true); $$('.timewarn, #lightbox').forEach(e => e.remove());
  const exam = r.kind === 'exam', items = r.items.filter(it => exam || it.checked);
  db.run = null;
  if(r.kind === 'demo'){ db.tour = TOUR_VERSION; save(); return renderTourDone(); }
  if(!items.length){ save(); return renderHome(); }
  const secs = new Map(); let correct = 0, unanswered = 0, points = 0, totalPoints = 0;
  items.forEach(it => { const q = bank.byId.get(it.id), ok = it.chosen === q.correct;
    if(exam && it.chosen != null) mark(q.id, ok);
    const s = secs.get(q.section) || {section:q.section, n:0, correct:0, points:0, total:0}; secs.set(q.section, s);
    s.n++; s.total += q.points; totalPoints += q.points;
    if(it.chosen == null) unanswered++; else if(ok){ correct++; points += q.points; s.correct++; s.points += q.points; } });
  const used = exam ? Math.min(r.duration, Math.round((Date.now() - r.startedAt) / 1000)) : items.reduce((a,it) => a + it.t, 0);
  const attempt = {id:r.id, at:Date.now(), kind:r.kind, label:r.label, total:items.length, correct, unanswered, incorrect:items.length - correct - unanswered, points, totalPoints,
    percent:Math.round(points / totalPoints * 1000) / 10, used, duration:r.duration,
    sections:[...secs.values()].map(s => ({...s, percent:Math.round(s.points / s.total * 100)})),
    items:items.map(it => { const q = bank.byId.get(it.id); return {id:it.id, chosen:it.chosen, order:it.order, t:it.t, flag:it.flag ? 1 : 0, pts:q.points, ok:it.chosen === q.correct ? 1 : 0}; })};
  db.attempts.push(attempt); if(db.attempts.length > MAX_ATTEMPTS) db.attempts.splice(0, db.attempts.length - MAX_ATTEMPTS);
  save(); renderResult(attempt, true);
}
function pacing(a){
  const answered = a.items.filter(x => x.chosen != null), avg = answered.length ? Math.round(answered.reduce((s,x) => s + x.t, 0) / answered.length) : 0, allowed = Math.round(a.duration / a.total);
  const tips = [];
  if(a.unanswered && a.used >= a.duration - 2) tips.push(`You ran out of time with ${plural(a.unanswered, 'question', 'questions')} unanswered. Next time, move on when a question takes more than ${dur(allowed)} and come back to it at the end.`);
  else if(a.unanswered) tips.push(`You left ${plural(a.unanswered, 'question', 'questions')} unanswered. There is no penalty for a wrong answer, so always choose something.`);
  if(a.used < a.duration * .5 && a.percent < 80) tips.push('You finished with more than half of the time left. Use the spare time to check your working on the 2 and 4 point questions.');
  if(answered.length) tips.push(avg > allowed * 1.15 ? `Your average was ${dur(avg)} per question, slower than the ${dur(allowed)} this exam allows.` : `Your average was ${dur(avg)} per question. This exam allows about ${dur(allowed)}.`);
  const slow = a.items.map((x,i) => ({x, i})).filter(o => o.x.t > allowed * 2).sort((p,q) => q.x.t - p.x.t).slice(0, 3);
  if(slow.length) tips.push(`Slowest: ${slow.map(o => `question ${o.i + 1} (${dur(o.x.t)}${o.x.ok ? '' : ', not right'})`).join(', ')}.`);
  const lv = [1,2,4].map(p => { const m = a.items.filter(x => x.pts === p); return m.length ? `<div>${p}-point questions<b>${m.filter(x => x.ok).length}/${m.length}</b>${dur(Math.round(m.reduce((s,x) => s + x.t, 0) / m.length))} each</div>` : ''; }).join('');
  return `<div class="card instant wideres"><h2>${ic('clock')} Pacing</h2><div class="tiers">${lv}</div><ul class="tips">${tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
}
function renderResult(a, justNow){
  clearInterval(tick); document.body.classList.remove('calc-open'); document.title = 'Result · EE Exit Exam Practice';
  const exam = a.kind === 'exam', C = 2 * Math.PI * 49, passed = a.percent >= PASS_MARK, wrongNow = a.items.filter(x => !x.ok).length;
  const weak = a.sections.slice().sort((p,q) => p.percent - q.percent)[0];
  const review = a.items.map((x,i) => { const q = bank.byId.get(x.id), st = x.chosen == null ? 'none' : x.ok ? 'ok' : 'bad';
    if(!q) return `<li class="r-${st}"><span class="st none">${i+1}</span><span class="muted">This question is no longer in the question bank.</span><span></span></li>`;
    const order = Array.isArray(x.order) ? x.order : [0,1,2,3], L = o => 'ABCD'[order.indexOf(o)];
    return `<li class="r-${st}"><span class="st ${st}">${ic(st === 'ok' ? 'check' : st === 'bad' ? 'x' : 'one')}</span><span class="qcell"><strong>${i+1}.</strong> ${rich(q.text)}</span><span class="chip neutral">${q.points} pt · ${dur(x.t)}</span>
      <div class="qd">${figure(q)}${order.map(o => `<span class="${o === q.correct ? 'good' : o === x.chosen ? 'wrong' : ''}">${L(o)}. ${rich(q.options[o])}${optPic(q, o, L(o))}${o === q.correct ? (o === x.chosen ? ' ✓ your answer, correct' : ' ✓ correct answer') : o === x.chosen ? ' ✗ your answer' : ''}</span>`).join('')}
        ${x.chosen == null ? '<span class="wrong">You did not answer this question.</span>' : ''}${q.explanation ? `<p class="explain">${rich(q.explanation)}</p>` : ''}${expPic(q)}</div></li>`; }).join('');
  app.innerHTML = `<section class="view done result">
    ${justNow ? `<svg class="bigcheck" viewBox="0 0 120 120" role="img" aria-label="Finished"><circle cx="60" cy="60" r="54"/><path d="M36 62l16 16 32-34"/></svg>` : ''}
    <h1>${exam ? (justNow ? 'Your exam is marked' : 'Mock exam result') : `${a.correct} of ${a.total} correct`}</h1>
    <p class="muted donetext">${esc(a.label)} · ${esc(when(a.at))} · ${exam ? `${dur(a.used)} used of ${dur(a.duration)}` : `${dur(a.used)} spent`}</p>
    <div class="card instant wideres"><h2>${ic('trophy')} Your result</h2>
      <div class="ringrow"><div class="ring"><svg viewBox="0 0 120 120" role="img" aria-label="Score ${a.percent} percent"><circle class="bg" cx="60" cy="60" r="49"/><circle class="fg" cx="60" cy="60" r="49" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - a.percent/100)}"/></svg><b>${a.percent}%</b></div>
        <div class="instant-side">${exam ? `<span class="chip ${passed ? 'ok' : 'bad'}">${ic(passed ? 'check' : 'x')} ${passed ? 'Passed' : 'Not passed'} · pass mark ${PASS_MARK}%</span>` : `<span class="chip neutral">${ic('bolt')} Practice round</span>`}
          <strong class="instant-pts">${a.points} of ${a.totalPoints} points</strong>
          <div class="tiers"><div>Correct<b>${a.correct}</b></div><div>Incorrect<b>${a.incorrect}</b></div><div>Not answered<b>${a.unanswered}</b></div></div></div></div>
      <div><h3 class="h3 mb12">By section</h3><div class="sbars">${a.sections.map((x,i) => `<div class="sbar"><span>${esc(x.section)}</span><div class="tr"><i style="--i:${i};width:${x.percent}%"></i></div><b>${x.correct}/${x.n}</b></div>`).join('')}</div></div>
      ${a.sections.length > 1 && weak.percent < 100 ? `<p class="explain">Weakest here: <strong>${esc(weak.section)}</strong> (${weak.percent}% of its points). A practice round on that section is a good next step.</p>` : ''}</div>
    ${exam ? pacing(a) : ''}
    <div class="btnrow center noprint"><button class="btn" data-act="home">${ic('home')} Back to the start</button>${wrongNow && mistakeCount() ? `<button class="btn ghost" data-act="mistakes">${ic('flag')} Practise my mistakes</button>` : ''}${a.sections.length > 1 && weak.percent < 100 && bank.sections.includes(weak.section) ? `<button class="btn ghost" data-drill="${esc(weak.section)}">${ic('bolt')} Practise ${esc(weak.section)}</button>` : ''}<button class="btn ghost" data-act="print">${ic('print')} Print or save as PDF</button></div>
    <div class="card instant wideres review"><h2>${ic('book')} Every question, with the right answer</h2>
      <div class="live-filters noprint" role="group" aria-label="Show"><button type="button" aria-pressed="true" data-rf="all">All <b>${a.total}</b></button><button type="button" aria-pressed="false" data-rf="wrong">Wrong or not answered <b>${wrongNow}</b></button></div>
      <ol class="qlist" id="reviewList">${review}</ol></div>
    <div class="btnrow center noprint"><button class="btn ghost" data-act="home">${ic('home')} Back to the start</button></div>
  </section>`;
  scrollTo(0, 0);
}

/* ---------- look (theme) ---------- */
function openThemes(){
  const w = drawer('Look', dhead('', 'Choose a look', 'Pick the one you find easiest to read. It is remembered on this device.') +
    `<div class="themegrid">${THEMES.map(t => `<button type="button" class="themebtn" data-theme-pick="${t.id}" aria-pressed="${t.id === state.theme}"><span class="sw" data-theme="${t.id}"><i></i><i></i><i></i></span><strong>${t.name}</strong></button>`).join('')}</div>`);
  w.addEventListener('click', e => { const b = e.target.closest('[data-theme-pick]'); if(!b) return; applyTheme(b.dataset.themePick); ls.set(K_LOOK, state.theme); $$('[data-theme-pick]', w).forEach(x => x.setAttribute('aria-pressed', x === b)); });
}

/* ---------- question bank ---------- */
function bankTable(){
  return `<div class="tablewrap flat"><table class="small"><thead><tr><th>Section</th><th>1 pt</th><th>2 pt</th><th>4 pt</th><th>Pictures</th><th>Total</th></tr></thead><tbody>${bank.sections.map(s => { const qs = bank.qs.filter(q => q.section === s);
    return `<tr><td>${esc(s)}</td>${[1,2,4].map(p => `<td>${qs.filter(q => q.points === p).length}</td>`).join('')}<td>${qs.filter(q => qImages(q).length).length}</td><td><strong>${qs.length}</strong></td></tr>`; }).join('')}</tbody></table></div>`;
}
function openBank(){
  const w = drawer('Question bank', dhead('', 'Question bank', 'The questions this page draws from.') + `
    <div id="bankNow"></div>
    <h3 class="h3">Try a question bank file</h3>
    <p class="muted small nomargin">Choose a CSV file, or a ZIP file that holds one CSV and the pictures it names. It is the same file the department's mock exam uses. The file stays on this device; it is not uploaded anywhere, and other students do not get it.</p>
    <label class="drop" id="drop">${ic('upload')}<span><strong>Choose a file</strong> or drop it here (CSV or ZIP)</span><input type="file" id="bankFile" accept=".csv,.zip,text/csv,application/zip"></label>
    <div id="bankRes" aria-live="polite"></div>
    <a class="linkbtn" href="bank/template.csv" download="question-bank-template.csv">${ic('download')} Download a template (CSV)</a>
    <h3 class="h3">My saved progress</h3>
    <p class="muted small nomargin">${plural(db.attempts.length, 'finished round', 'finished rounds')} and your answer history are saved in this browser.</p>
    <div class="btnrow"><button class="btn ghost" id="wipe">${ic('trash')} Erase my progress</button></div>`, 'wide');
  const paintNow = () => $('#bankNow', w).innerHTML = `<div class="qm-sum"><div><span>In use</span><b class="bname">${esc(bank.own ? bank.name : 'Department question bank')}</b></div><div><span>Questions</span><b>${bank.qs.length}</b></div><div><span>With a picture</span><b>${bank.qs.filter(q => q.image).length}</b></div></div>${bankTable()}${bank.own ? `<div class="btnrow"><button class="btn ghost" id="bankReset">${ic('refresh')} Go back to the department's questions</button></div>` : ''}`;
  paintNow();
  const take = async file => {
    const res = $('#bankRes', w); if(!file) return;
    if(file.size > LIMITS.upload){ res.innerHTML = `<ul class="errs"><li>The file is larger than 30 MB.</li></ul>`; return; }
    res.innerHTML = `<p class="muted">Checking ${esc(file.name)}…</p>`;
    let out; try{ out = await readBankUpload(await file.arrayBuffer()); }catch(e){ out = {questions:[], images:[], errors:['The file could not be read.']}; }
    if(out.errors.length){ res.innerHTML = `<p class="formerr">${esc(file.name)} was not loaded. Fix ${out.errors.length === 1 ? 'this problem' : `these ${out.errors.length} problems`} and choose it again:</p><ul class="errs">${out.errors.slice(0, 25).map(e => `<li>${esc(e)}</li>`).join('')}${out.errors.length > 25 ? `<li>and ${out.errors.length - 25} more.</li>` : ''}</ul>`; return; }
    const csv = toCsv(out.questions), name = file.name.slice(0, 80);
    try{ await idb('readwrite', s => s.put({csv, images:out.images, name, at:Date.now()}, 'bank')); db.ownBank = true; }catch(_){ db.ownBank = false; toast('This browser could not store the file, so it will be used only until you close the page.'); }
    db.run = null; save(); useBank(parseBank(csv, new Set(out.images.map(i => i.name))).questions, true, name, out.images);
    res.innerHTML = `<p class="chip ok">${ic('check')} Loaded ${plural(bank.qs.length, 'question', 'questions')} from ${esc(name)}</p>`; paintNow(); renderHome();
  };
  $('#bankFile', w).onchange = e => { take(e.target.files[0]); e.target.value = ''; };
  const drop = $('#drop', w);
  ['dragenter','dragover'].forEach(n => drop.addEventListener(n, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave','drop'].forEach(n => drop.addEventListener(n, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => take(e.dataTransfer.files[0]));
  w.addEventListener('click', async e => {
    if(e.target.closest('#bankReset')){ try{ await idb('readwrite', s => s.delete('bank')); }catch(_){} db.ownBank = false; db.run = null; save();
      useBank(siteBank ? siteBank.questions : [], false, 'Department question bank', siteBank ? siteBank.images : []); $('#bankRes', w).innerHTML = ''; paintNow(); renderHome(); toast('You are using the department\'s questions again.'); }
    if(e.target.closest('#wipe')){ if(await confirmBox('Erase my progress?', 'All your scores, finished rounds, answer history, saved questions and notes on this device will be deleted. This cannot be undone.', 'Erase everything')){ db.q = {}; db.attempts = []; db.run = null; db.marks = {}; db.notes = {}; save(); closeDrawer(true); renderHome(); toast('Your progress was erased.'); } }
  });
}

/* ---------- shared events ---------- */
function startPractice(section, mistakes, topic){
  const count = mistakes ? 20 : +(($('#pCount') || {}).value || db.count || 10); if(!mistakes) db.count = count;
  const qs = drawPractice(section, count, mistakes, topic);
  if(!qs.length) return toast(mistakes ? 'You have no mistakes waiting for review.' : 'There are no questions here.');
  startRun(mistakes ? 'mistakes' : 'practice', mistakes ? 'Mistakes review' : `Practice · ${topic != null ? topic : section == null ? 'All sections' : section}`, qs, 0);
}
document.addEventListener('click', e => {
  const z = e.target.closest('[data-zoomimg]'); if(z) return zoomImage(z);
  const tp = e.target.closest('[data-topic]'); if(tp && app.contains(tp)) return startPractice(tp.dataset.sec, false, tp.dataset.topic);
  const d = e.target.closest('[data-drill]'); if(d && app.contains(d)) return startPractice(d.dataset.all ? null : d.dataset.drill, false);
  const rv = e.target.closest('[data-review]'); if(rv){ const a = db.attempts.find(x => x.id === rv.dataset.review); if(a) renderResult(a, false); return; }
  const rf = e.target.closest('[data-rf]'); if(rf){ $$('[data-rf]').forEach(b => b.setAttribute('aria-pressed', b === rf)); $('#reviewList').classList.toggle('onlywrong', rf.dataset.rf === 'wrong'); return; }
  const a = e.target.closest('[data-act]'); if(!a || !app.contains(a)) return;
  const act = a.dataset.act;
  if(act === 'next') primary();
  else if(act === 'prev'){ if(db.run) goTo(db.run.i - 1); }
  else if(act === 'nav') openNav();
  else if(act === 'flag'){ if(!db.run) return; const it = db.run.items[db.run.i]; it.flag = !it.flag; save(); a.setAttribute('aria-pressed', it.flag); $('.lbl', a).textContent = it.flag ? 'Flagged' : 'Flag'; }
  else if(act === 'leave') askLeave();
  else if(act === 'mark'){ if(!db.run) return; const q = curQ(); db.marks = db.marks || {}; if(db.marks[q.id]) delete db.marks[q.id]; else db.marks[q.id] = 1; save(); a.setAttribute('aria-pressed', !!db.marks[q.id]); $('span', a).textContent = db.marks[q.id] ? 'Saved' : 'Save this question'; }
  else if(act === 'note'){ if(db.run) editNote(curQ(), () => paintQuestion(false)); }
  else if(act === 'report'){ if(db.run) reportProblem(curQ()); }
  else if(act === 'tutorial') runTutorial();
  else if(act === 'install'){ const ev = installEvt; installEvt = null; if(ev){ ev.prompt(); a.remove(); } }
  else if(act === 'tournext') tourStep(1);
  else if(act === 'tourback') tourStep(-1);
  else if(act === 'saved') openSaved();
  else if(act === 'exportdata') exportData();
  else if(act === 'whatsnew') openChanges();
  else if(act === 'formulas') openFormulas();
  else if(act === 'zoomin' || act === 'zoomout') setZoom((+document.body.dataset.zoom || 0) + (act === 'zoomin' ? 1 : -1));
  else if(act === 'calc'){ state.calcOpen = !state.calcOpen; document.body.classList.toggle('calc-open', state.calcOpen); $$('[data-act=calc]').forEach(b => b.setAttribute('aria-pressed', state.calcOpen)); }
  else if(act === 'home') renderHome();
  else if(act === 'exam') openExamSetup();
  else if(act === 'sections'){ const s = $('#sections'); s.scrollIntoView({behavior:reduce.matches ? 'auto' : 'smooth', block:'start'}); s.focus({preventScroll:true}); }
  else if(act === 'mistakes') startPractice(null, true);
  else if(act === 'themes') openThemes();
  else if(act === 'bank') openBank();
  else if(act === 'signout') signOut();
  else if(act === 'print') print();
  else if(act === 'reload') location.reload();
});
app.addEventListener('change', e => { if(e.target.id === 'importFile'){ importData(e.target.files[0]); e.target.value = ''; } if(e.target.name === 'ans') selectOpt(+e.target.value); if(e.target.id === 'pCount'){ db.count = +e.target.value; save(); } });
addEventListener('keydown', e => {
  if(e.target.matches && e.target.matches('[data-zoomimg]') && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); return zoomImage(e.target, true); }
  if(!db.run || !$('#qcard') || e.ctrlKey || e.metaKey || e.altKey) return;
  if($('#drawerWrap') || $('#modalWrap') || $('#lightbox')) return;
  if(e.target.closest && e.target.closest('#calc, input:not([type=radio]), select, textarea')) return;
  const i = 'abcd'.indexOf(e.key.toLowerCase());
  if(i >= 0 && e.key.length === 1){ selectOpt(i); e.preventDefault(); }
  else if(e.key === 'Enter' && !e.target.closest('button, a')){ primary(); e.preventDefault(); }
  else if(e.key === 'ArrowRight' && db.run.kind === 'exam' && db.run.i < db.run.items.length - 1){ goTo(db.run.i + 1); e.preventDefault(); }
  else if(e.key === 'ArrowLeft' && db.run.kind === 'exam'){ goTo(db.run.i - 1); e.preventDefault(); }
});
addEventListener('pagehide', () => { if(db.run) save(); });
function closeModal(){ const m = $('#modalWrap'); if(m){ const no = $('#mNo', m); if(no) no.click(); else m.remove(); } }

/* ---------- calculator (no eval: a small recursive-descent parser) ---------- */
const calc={expr:'',ans:0,deg:true,res:'0'};
function calcEval(src,deg,ans){
  const s=src.replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-').replace(/√/g,'sqrt').replace(/π/g,'pi').replace(/\s+/g,'');
  let i=0;
  const peek=()=>s[i], eat=c=>{if(s[i]===c){i++;return true}return false};
  const isD=c=>c>='0'&&c<='9'||c==='.';
  const toRad=x=>deg?x*Math.PI/180:x;
  // Math.sin(Math.PI) is 1.2e-16, not 0: tidy such leftovers so sin 180° is 0 and tan 90° is an error, as on a real calculator
  const tidy=(v,x)=>Math.abs(v)<1e-14&&Math.abs(x)>1?0:v, S=x=>tidy(Math.sin(toRad(x)),x), K=x=>tidy(Math.cos(toRad(x)),x);
  const add=(a,b)=>{const v=a+b;return Math.abs(v)<1e-15*Math.max(Math.abs(a),Math.abs(b))?0:v;};   // 0.1+0.2-0.3 is 0
  const F={sin:S,cos:K,tan:x=>K(x)===0?NaN:S(x)===0?0:Math.tan(toRad(x)),log:Math.log10,ln:Math.log,sqrt:Math.sqrt};
  function expr(){let v=term();for(;;){if(eat('+'))v=add(v,term());else if(eat('-'))v=add(v,-term());else return v;}}
  function term(){let v=unary();for(;;){if(eat('*'))v*=unary();else if(eat('/'))v/=unary();else if(i<s.length&&(peek()==='('||/[a-zA-Z]/.test(peek())||isD(peek())))v*=unary();else return v;}}
  function unary(){if(eat('-'))return -unary();if(eat('+'))return unary();return power();}
  function power(){let b=postfix();if(eat('^'))return Math.pow(b,unary());return b;}
  function postfix(){let v=primary();while(eat('%'))v/=100;return v;}
  function primary(){
    if(eat('(')){const v=expr();eat(')');return v;}
    if(isD(peek()||'')){let j=i;while(isD(s[i]||''))i++;if(s[i]==='E'){i++;if(s[i]==='-'||s[i]==='+')i++;while(s[i]>='0'&&s[i]<='9')i++;}const n=Number(s.slice(j,i).replace('E','e'));if(isNaN(n))throw 0;return n;}
    const m=/^(sin|cos|tan|log|ln|sqrt|pi|Ans|e)/.exec(s.slice(i));
    if(!m) throw 0;
    i+=m[0].length;
    if(m[0]==='pi')return Math.PI; if(m[0]==='e')return Math.E; if(m[0]==='Ans')return ans;
    if(eat('(')){const v=expr();eat(')');return F[m[0]](v);}
    return F[m[0]](unary());
  }
  if(!s) return 0;
  const v=expr(); if(i<s.length||!isFinite(v)) throw 0;
  return v;
}
const fmtNum=v=>{const r=Number(v.toPrecision(10));return Math.abs(r)>=1e10||(r!==0&&Math.abs(r)<1e-6)?r.toExponential(6).replace(/\.?0+e/,'e'):String(r);};
const KEYS=[['DEG','fn','deg'],['sin','fn','sin('],['cos','fn','cos('],['tan','fn','tan('],['π','fn','π'],
 ['x²','fn','^2'],['√','fn','√('],['xʸ','fn','^'],['log','fn','log('],['ln','fn','ln('],
 ['(','fn','('],[')','fn',')'],['EXP','fn','E'],['Ans','fn','Ans'],['DEL','cl','del'],
 ['7','','7'],['8','','8'],['9','','9'],['÷','op','÷'],['AC','cl','ac'],
 ['4','','4'],['5','','5'],['6','','6'],['×','op','×'],['%','op','%'],
 ['1','','1'],['2','','2'],['3','','3'],['−','op','−'],['±','op','neg'],
 ['0','','0'],['.','','.'],['e','fn','e'],['+','op','+'],['=','eq','eq']];
function buildCalc(){
  const el=$('#calc'); if(!el) return;
  el.innerHTML=`<div class="calc-head"><span>${ic('calc')} Calculator</span><button data-act="calc" aria-label="Hide calculator">Hide</button></div>
  <div class="disp" aria-live="polite"><div class="expr"><bdi id="cexpr"></bdi></div><div class="res" id="cres">0</div></div>
  <div class="keys">${KEYS.map(([l,c,v])=>`<button type="button" class="${c}" data-k="${v}"${v==='deg'?' id="degKey" aria-label="Angle unit"':''}>${l}</button>`).join('')}</div>`;
  el.addEventListener('click',e=>{const b=e.target.closest('[data-k]'); if(b) calcKey(b.dataset.k);});
  el.addEventListener('keydown',e=>{
    const map={'*':'×','/':'÷','-':'−','Enter':'eq','=':'eq','Backspace':'del','Escape':'ac'};
    const k=map[e.key]||(/^[0-9.+()%^]$/.test(e.key)?e.key:null);
    if(k){e.preventDefault();calcKey(k);const b=$(`[data-k="${CSS.escape(k)}"]`,el);if(b){b.classList.add('hit');setTimeout(()=>b.classList.remove('hit'),120);}}
  });
  el.tabIndex=0; paintCalc();
}
function calcKey(k){
  const c=calc;
  if(k==='ac'){c.expr='';c.res='0';}
  else if(k==='del'){c.expr=c.expr.replace(/(sin\(|cos\(|tan\(|log\(|ln\(|√\(|Ans|.)$/,'');}
  else if(k==='deg'){c.deg=!c.deg;}
  else if(k==='neg'){c.expr=c.expr.startsWith('−(')&&c.expr.endsWith(')')?c.expr.slice(2,-1):c.expr?`−(${c.expr})`:'−';}
  else if(k==='eq'){
    try{const v=calcEval(c.expr,c.deg,c.ans);c.ans=v;c.res=fmtNum(v);}catch(_){c.res='Error';}
    const r=$('#cres'); if(r){r.classList.remove('flash');void r.offsetWidth;r.classList.add('flash');}
  }
  else c.expr+=k;
  paintCalc();
}
function paintCalc(){ const e=$('#cexpr'); if(!e) return; e.textContent=calc.expr; $('#cres').textContent=calc.res; $('#degKey').textContent=calc.deg?'DEG':'RAD'; }

/* ---------- drawers, dialogs, toasts ---------- */
function drawer(label, html, cls){
  closeDrawer(true);
  const wrap=document.createElement('div'); wrap.id='drawerWrap';
  wrap.innerHTML=`<div class="scrim"></div><aside class="drawer ${cls||''}" role="dialog" aria-modal="true" aria-label="${esc(label)}">${html}</aside>`;
  document.body.appendChild(wrap);
  $('#dClose',wrap).focus(); $('#dClose',wrap).onclick=()=>closeDrawer(); $('.scrim',wrap).onclick=()=>closeDrawer();
  wrap.addEventListener('keydown',e=>{if(e.key==='Escape')closeDrawer(); trapTab(e, wrap);});
  return wrap;
}
const dhead=(top,title,sub)=>`<div class="dhead"><div>${top}<h2>${title}</h2><span class="muted">${sub}</span></div><button class="btn ghost" id="dClose" aria-label="Close">${ic('x')}</button></div>`;
function closeDrawer(now){const w=$('#drawerWrap'); if(!w) return; if(now||reduce.matches){w.remove();return;} w.id='drawerGone'; $('.drawer',w).classList.add('closing'); $('.scrim',w).classList.add('fadeout'); setTimeout(()=>w.remove(),250);}
let toastT; function toast(html){$$('.toast').forEach(t=>t.remove()); const t=document.createElement('div'); t.className='toast'; t.setAttribute('role','status'); t.innerHTML=html; document.body.appendChild(t); clearTimeout(toastT); toastT=setTimeout(()=>t.remove(),5200);}
// resolves to null when cancelled; to {} when confirmed, or {field: value} when the dialog asks for a text value
function confirmBox(title, text, ok, field){
  if(typeof field === 'string') field = {name:field};
  return new Promise(resolve => {
    const back = document.activeElement, w = document.createElement('div'); w.id = 'modalWrap';
    w.innerHTML = `<div class="scrim"></div><form class="modal card" role="alertdialog" aria-modal="true" aria-label="${esc(title)}"><h2>${esc(title)}</h2><p class="muted">${esc(text)}</p>
      ${field ? `<label class="field">${esc(field.label || 'Value')}${field.area ? `<textarea id="mField" maxlength="1000" rows="5">${esc(field.value || '')}</textarea>` : `<input id="mField" maxlength="80" type="${field.type || 'text'}" value="${esc(field.value || '')}" required>`}</label>` : ''}
      <div class="btnrow"><button type="button" class="btn ghost" id="mNo">Cancel</button><button class="btn" type="submit">${esc(ok)}</button></div></form>`;
    document.body.appendChild(w);
    const done = v => { w.remove(); if(back && back.isConnected && back.focus) back.focus({preventScroll:true}); resolve(v); };
    (field ? $('#mField', w) : $('#mNo', w)).focus();
    $('#mNo', w).onclick = () => done(null); $('.scrim', w).onclick = () => done(null);
    w.addEventListener('keydown', e => { if(e.key === 'Escape') done(null); trapTab(e, w); });
    $('form', w).addEventListener('submit', e => { e.preventDefault(); if(field){ const v = $('#mField', w).value.trim(); if(!v && !field.area) return; done({[field.name]:v}); } else done({}); });
  });
}
// keeps the Tab key inside an open dialog
function trapTab(e, root){
  if(e.key !== 'Tab') return; const f = $$('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])', root).filter(x => !x.disabled && x.offsetParent !== null); if(!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); } else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
}

/* ---------- tutorial and demo round: required on the first visit, open any time from the start screen ---------- */
const TOUR_VERSION = 1;
const TOUR = [
  {icon:'bolt', title:'Welcome to exit exam practice', lines:['This site helps you prepare for the Electrical Engineering exit exam at home, at your own pace.', 'This short tutorial shows what you can do here. Then you try a demo round of three questions.', 'It takes about two minutes. You can open it again at any time with the Tutorial button on the start screen.']},
  {icon:'clock', title:'Mock exam', lines:['A timed exam built like the real one: the same five sections with the same weights, and about two minutes per question.', 'You see one question at a time. You can move back and forward, flag a question to return to it, and change answers until you submit.', 'At the end you get your score, your result in each section, advice on your pace, and every question with the right answer and an explanation.']},
  {icon:'target', title:'Practice', lines:['Practise one section, one topic, or a mix. There is no timer.', 'After each question you press Check answer and see the right answer with an explanation.', 'Questions you have not seen, and ones you missed before, come first.']},
  {icon:'history', title:'Review and progress', lines:['A question you get wrong comes back after 1 day, then 3 days, then 7 days, until you get it right each time.', 'The start screen shows what to do next, your scores, and your strong and weak sections and topics.', 'Your progress is saved on this device only. You can save it to a file to move it to another device.']},
  {icon:'calc', title:'Tools', lines:['Calculator and formula sheet, as in the real exam. Select a picture to enlarge it. A− and A+ change the text size.', 'Under each question you can save it, write a note on it (for example to ask a lecturer), or report a problem with it.', 'On a keyboard: A, B, C, D choose an answer, Enter moves on, and the arrow keys go back and forward in a mock exam.']},
];
let tourAt = 0;
function runTutorial(){ tourAt = 0; clearInterval(tick); closeDrawer(true); document.body.classList.remove('calc-open'); paintTour(); }
function paintTour(){
  const s = TOUR[tourAt], first = db.tour !== TOUR_VERSION, last = tourAt === TOUR.length - 1;
  document.title = 'Tutorial · EE Exit Exam Practice';
  app.innerHTML = `<section class="view login tour"><div class="card wide" role="region" aria-label="Tutorial">
    <div class="tourtop"><span class="chip neutral">Tutorial · ${tourAt + 1} of ${TOUR.length}</span><span class="sp"></span>${first ? '' : `<button class="btn ghost" data-act="home">${ic('x')} Close</button>`}</div>
    <div class="badge-ic">${ic(s.icon)}</div>
    <h1 id="tourTitle" tabindex="-1">${esc(s.title)}</h1>
    <ul class="tourlines">${s.lines.map(l => `<li>${ic('check')}<span>${esc(l)}</span></li>`).join('')}</ul>
    <div class="tourdots" aria-hidden="true">${TOUR.map((_,i) => `<i class="${i === tourAt ? 'on' : ''}"></i>`).join('')}</div>
    <div class="btnrow"><button class="btn ghost" data-act="tourback"${tourAt ? '' : ' disabled'}>${ic('arrow','flip')} Back</button><button class="btn" data-act="tournext">${last ? 'Start the demo round' : 'Next'} ${ic('arrow','arrow')}</button></div>
    ${first ? `<p class="muted small nomargin">The tutorial and the demo round are shown once before your first practice.</p>` : ''}
  </div></section>`;
  $('#tourTitle').focus({preventScroll:true}); scrollTo(0, 0);
}
function tourStep(d){
  if(d > 0 && tourAt === TOUR.length - 1) return startDemo();
  tourAt = Math.max(0, Math.min(TOUR.length - 1, tourAt + d)); paintTour();
}
function startDemo(){
  const plain = bank.qs.filter(q => !q.image), pic = bank.qs.find(q => q.image), easy = plain.find(q => q.points === 1) || plain[0] || bank.qs[0];
  const qs = [...new Set([easy, pic || plain[1], plain.find(q => q !== easy && q.section !== easy.section) || plain[2]].filter(Boolean))];
  state.calcOpen = false; startRun('demo', 'Demo round', qs, 0);
}
function coachText(r, it){
  const n = r.i, total = r.items.length, q = curQ();
  if(it.checked) return n === total - 1 ? 'That is how a practice round works. Press See my summary to finish the demo. Nothing in this demo is recorded.' : 'Green is the right answer, and the explanation is under the answers. Press Next question.';
  if(it.chosen != null) return 'Now press Check answer, or the Enter key. You can still change your choice first.';
  if(n === 0) return 'Choose the answer you think is right. Click it, or press A, B, C or D on the keyboard.';
  if(n === 1) return (q.image ? 'This question has a picture: select it to enlarge it. ' : '') + 'The Calculator button opens the on-screen calculator' + (state.formulas ? ' and Formulas opens the formula sheet' : '') + '. Try them, then choose an answer.';
  return 'Under the answers you can save a question, add a note to it, or report a problem with it. A− and A+ change the text size. Choose an answer to finish.';
}
const coachHtml = (r, it) => r.kind === 'demo' ? `<div class="coach" id="coach" role="status"><span class="n">${r.i + 1}/${r.items.length}</span><span id="coachText">${esc(coachText(r, it))}</span></div>` : '';
function paintCoach(){ const c = $('#coachText'), r = db.run; if(c && r && r.kind === 'demo') c.textContent = coachText(r, r.items[r.i]); }
function renderTourDone(){
  clearInterval(tick); document.body.classList.remove('calc-open'); document.title = 'EE Exit Exam Practice';
  app.innerHTML = `<section class="view done"><svg class="bigcheck" viewBox="0 0 120 120" role="img" aria-label="Finished"><circle cx="60" cy="60" r="54"/><path d="M36 62l16 16 32-34"/></svg>
    <h1 tabindex="-1" id="doneTitle">You are ready</h1>
    <p class="muted donetext">Start with a short practice round, or take a mock exam to see where you stand. The Tutorial button on the start screen opens this guide again at any time.</p>
    <div class="btnrow center"><button class="btn" data-act="home">${ic('home')} Go to the start screen</button></div></section>`;
  $('#doneTitle').focus({preventScroll:true});
}

/* ---------- saved questions and notes ---------- */
function openSaved(){
  const list = savedList(); if(!list.length) return;
  const w = drawer('Saved questions', dhead('', 'Saved questions and notes', 'Kept on this device. Print the list to take it to a lecturer.') + `
    <div class="btnrow noprint"><button class="btn" id="svPractise">${ic('bolt')} Practise these</button><button class="btn ghost" id="svPrint">${ic('print')} Print</button></div>
    <ol class="qlist savedlist" id="svList"></ol>`, 'wide');
  const paint = () => { const now = savedList(); if(!now.length){ closeDrawer(); renderHome(); return; }
    $('#svList', w).innerHTML = now.map((q,i) => `<li><span class="st none">${i + 1}</span><span class="qcell">${rich(q.text)}</span><span class="chip neutral">${esc(q.section)}</span>
      <div class="qd">${figure(q)}${noteHtml(q)}<details><summary>Show the answer</summary>${q.options.map((o,k) => `<span class="${k === q.correct ? 'good' : ''}">${'ABCD'[k]}. ${rich(o)}${optPic(q, k, 'ABCD'[k])}${k === q.correct ? ' ✓ correct answer' : ''}</span>`).join('')}${q.explanation ? `<p class="explain">${rich(q.explanation)}</p>` : ''}${expPic(q)}</details>
      <div class="btnrow noprint"><button class="linkbtn" data-svnote="${esc(q.id)}">${ic('edit')} ${db.notes && db.notes[q.id] ? 'Edit my note' : 'Add a note'}</button><button class="linkbtn danger" data-svdel="${esc(q.id)}">${ic('trash')} Remove from saved</button></div></div></li>`).join(''); };
  paint();
  w.addEventListener('click', e => {
    const n = e.target.closest('[data-svnote]'), d = e.target.closest('[data-svdel]');
    if(n){ const q = bank.byId.get(n.dataset.svnote); if(q) editNote(q, paint); }
    if(d){ if(db.marks) delete db.marks[d.dataset.svdel]; if(db.notes) delete db.notes[d.dataset.svdel]; save(); paint(); }
  });
  $('#svPractise', w).onclick = () => startRun('practice', 'Practice · Saved questions', shuffle(savedList()).slice(0, 20), 0);
  $('#svPrint', w).onclick = () => { document.body.classList.add('print-drawer'); print(); document.body.classList.remove('print-drawer'); };
}

/* ---------- progress file: move progress to another device ---------- */
function exportData(){
  const out = {app:'ee-exit-exam-practice', v:1, savedAt:new Date().toISOString(), data:{q:db.q, attempts:db.attempts, marks:db.marks || {}, notes:db.notes || {}, count:db.count || 10, tour:db.tour || 0}};
  const a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(out)], {type:'application/json'}));
  a.href = u; a.download = 'ee-practice-progress.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000);
  toast(`${ic('check')} Saved. On the other device, sign in and choose Load a progress file.`);
}
async function importData(file){
  if(!file) return;
  let d = null; try{ if(file.size > 5 * 1024 * 1024) throw 0; d = JSON.parse(await file.text()); }catch(_){}
  if(!d || d.app !== 'ee-exit-exam-practice' || d.v !== 1 || !d.data || typeof d.data !== 'object') return toast('That is not a progress file from this site.');
  const clean = cleanDb(d.data, false), rounds = clean.attempts.length, answers = Object.keys(clean.q).length;
  if(!await confirmBox('Load this progress file?', `It holds ${plural(rounds, 'finished round', 'finished rounds')} and a history for ${plural(answers, 'question', 'questions')}. It replaces the progress now on this device.`, 'Replace my progress')) return;
  const keep = {zoom:db.zoom, ownBank:db.ownBank}; db = Object.assign(clean, keep); save(); renderHome(); toast(`${ic('check')} Progress loaded.`);
}

/* ---------- version and list of changes ---------- */
function openChanges(){
  drawer('What is new', dhead('', `Version ${VERSION}`, 'What changed in each version of this site.') + CHANGES.map(c => `<div><h3 class="h3 mb12">Version ${esc(c.v)} <span class="muted small">· ${esc(c.date)}</span></h3><ul class="tips">${c.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join(''));
}

// "Install" button: shown only when the browser offers to install the site as an app
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if($('.home') && !$('[data-act="install"]')) renderHome(); });
addEventListener('appinstalled', () => { installEvt = null; });

/* ---------- start ---------- */
function start(){
  document.body.dataset.zoom = Math.max(0, Math.min(3, db.zoom | 0));
  if(db.run && db.run.kind === 'demo') db.run = null;
  if(bank.qs.length && db.tour !== TOUR_VERSION && !db.run) return runTutorial();
  const r = db.run;
  if(r && r.items.length && r.items.every(it => bank.byId.has(it.id) && Array.isArray(it.order)) && r.i >= 0 && r.i < r.items.length){
    if(r.kind === 'exam' && Date.now() >= r.endAt){ finish(); toast(`${ic('clock')} The time for your exam ran out while you were away, so it was submitted.`); }
    else { state.warned = WARN_AT.filter(t => !r.duration || r.duration < t * 1.5 || (r.endAt - Date.now()) / 1000 <= t); renderRun(); toast(r.kind === 'exam' ? 'Welcome back. Your exam continues; the timer kept running.' : 'Welcome back. Your round continues where you stopped.'); }
  } else { if(r){ db.run = null; save(); } renderHome(); }
}
(async function boot(){
  applyTheme(ls.get(K_LOOK) || 'A');
  app.innerHTML = `<section class="view login"><p class="muted" role="status">Loading…</p></section>`;
  fetch('bank/formulas.txt', {cache:'no-cache'}).then(f => f.ok ? f.text() : '').then(t => { t = t.trim(); if(t && t.length < 20000 && !/^</.test(t)) state.formulas = t; }).catch(() => {});
  fetch('bank/settings.json', {cache:'no-cache'}).then(f => f.ok ? f.json() : null).then(s => { if(s && typeof s.reportEmail === 'string' && /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}$/.test(s.reportEmail)) state.reportEmail = s.reportEmail; }).catch(() => {});
  if('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('sw.js').catch(() => {});
  let access = null, offline = false;
  try{ const r = await fetch('bank/access.json', {cache:'no-cache'}); if(r.ok) access = await r.json(); else if(r.status !== 404) offline = true; }catch(_){ offline = true; }
  if(offline){ app.innerHTML = `<section class="view login"><div class="card"><h1>Cannot load the page</h1><p class="muted nomargin">Check your internet connection and try again.</p><button class="btn" data-act="reload">${ic('refresh')} Reload</button></div></section>`; return; }
  if(access){
    // the bank is locked: only a selected student ID opens it
    state.access = access; const saved = ls.get(K_ID);
    if(saved && STUDENT_ID_RE.test(saved)){ const res = await signIn(saved); if(res !== true) renderSignIn(res); }      // say why: not on the list any more, or no connection
    else renderSignIn();
    return;
  }
  loadDb('eePractice.v1');
  try{ await loadBank(null); }catch(_){ useBank([], false, ''); }
  start();
})();
