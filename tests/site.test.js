// Automatic check of the whole site in a real browser.
//   npm test                      (Chromium)
//   BROWSER=firefox npm test      (or webkit)
// It serves the site from this folder with its own made-up question bank, so it never needs the real student IDs.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), assert = require('assert');
const pw = require('playwright');
const ROOT = path.join(__dirname, '..'), NAME = process.env.BROWSER || 'chromium';
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ee-practice-'));
const PASSWORD = 'made-up test password 1', ID = '200000001', ID2 = '200000002';
const TYPES = {html:'text/html', js:'text/javascript', css:'text/css', json:'application/json', webmanifest:'application/manifest+json', png:'image/png', woff2:'font/woff2', csv:'text/csv', txt:'text/plain', enc:'application/octet-stream', zip:'application/zip'};
const OVERLAY = ['bank/access.json', 'bank/bank.enc', 'bank/settings.json', 'bank/bank.zip', 'bank/questions.csv'];

const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
  if(rel.includes('..')){ res.writeHead(400); return res.end(); }
  const file = OVERLAY.includes(rel) ? path.join(TMP, path.basename(rel)) : path.join(ROOT, rel);
  fs.readFile(file, (err, data) => {
    if(err){ res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, {'Content-Type': TYPES[rel.split('.').pop()] || 'application/octet-stream', 'Cache-Control': 'no-store'}); res.end(data);
  });
});

let passed = 0; const failures = [];
async function step(name, fn){
  try{ await fn(); passed++; console.log('  ok   ' + name); }
  catch(e){ failures.push(name); console.log('  FAIL ' + name + '\n       ' + String(e && e.message || e).split('\n').slice(0, 4).join('\n       ')); }
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const URL = `http://127.0.0.1:${server.address().port}/`;
  const browser = await pw[NAME].launch();
  const ctx = await browser.newContext({viewport:{width:1366, height:768}, acceptDownloads:true});
  const page = await ctx.newPage(), errors = [];
  page.on('console', m => { if(m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', e => errors.push('page error: ' + e.message));
  const text = sel => page.locator(sel).first().innerText();
  const rightOption = () => page.evaluate(() => { const r = db.run, it = r.items[r.i]; return it.order.indexOf(bank.byId.get(it.id).correct); });
  const answer = async right => { await page.waitForSelector('#qcard .opt'); await page.waitForFunction(() => !document.querySelector('#qcard.out')); const k = await rightOption(); await page.locator('#qcard .opt').nth(right ? k : (k + 1) % 4).click(); };
  const settle = () => page.waitForTimeout(350);
  const confirm = () => page.click('#modalWrap button[type=submit]');
  console.log(`Testing in ${NAME} ${browser.version()}`);

  /* ---------- department page ---------- */
  await step('department page: password rules, then makes the two locked files', async () => {
    await page.goto(URL + 'manage.html');
    await page.setInputFiles('#bankFile', path.join(__dirname, 'fixture-bank.zip')); await page.waitForSelector('#mq li');
    await page.fill('#ids', ID + '\n' + ID2 + '\nnot-an-id');
    await page.click('#make'); assert.match(await text('#pwErr'), /\S/);
    await page.fill('#pw1', 'short'); await page.fill('#pw2', 'short'); await page.click('#make'); assert.match(await text('#pwErr'), /12/);
    await page.fill('#pw1', PASSWORD); await page.fill('#pw2', PASSWORD + 'x'); await page.click('#make'); assert.match(await text('#pwErr'), /\S/);
    await page.fill('#pw2', PASSWORD); await page.click('#make'); await page.waitForSelector('#dlA', {timeout:120000});
    for(const [btn, name] of [['#dlA', 'access.json'], ['#dlB', 'bank.enc']]){ const [d] = await Promise.all([page.waitForEvent('download'), page.click(btn)]); await d.saveAs(path.join(TMP, name)); }
    const access = JSON.parse(fs.readFileSync(path.join(TMP, 'access.json'), 'utf8'));
    assert.strictEqual(Object.keys(access.students).length, 2);
    assert.ok(!fs.readFileSync(path.join(TMP, 'access.json'), 'utf8').includes(ID), 'the ID must not be readable in access.json');
    assert.ok(!fs.readFileSync(path.join(TMP, 'bank.enc')).includes('Test question'), 'the questions must not be readable in bank.enc');
  });
  await step('department page: wrong password refused, right one opens the list; a removed ID stops working', async () => {
    await page.goto(URL + 'manage.html'); await page.click('#openSite'); await page.waitForSelector('#siteKey');
    await page.fill('#siteKey', 'the wrong password!!'); await page.click('#siteForm button'); await page.waitForFunction(() => /not the department password/.test(document.querySelector('#siteErr').textContent), null, {timeout:60000});
    assert.strictEqual(await page.locator('#mq li').count(), 0);
    await page.fill('#siteKey', PASSWORD); await page.click('#siteForm button'); await page.waitForSelector('#mq li', {timeout:60000});
    assert.deepStrictEqual(await page.evaluate(() => M.ids.slice().sort()), [ID, ID2].sort());
    await page.fill('#ids', ID + '\n');
    await page.fill('#pw1', PASSWORD); await page.fill('#pw2', PASSWORD); await page.click('#make'); await page.waitForSelector('#dlA', {timeout:120000});
    for(const [btn, name] of [['#dlA', 'access.json'], ['#dlB', 'bank.enc']]){ const [d] = await Promise.all([page.waitForEvent('download'), page.click(btn)]); await d.saveAs(path.join(TMP, name)); }
    assert.strictEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(TMP, 'access.json'), 'utf8')).students).length, 1);
  });

  /* ---------- bank reader ---------- */
  await step('bank reader refuses bad files with a message', async () => {
    const out = await page.evaluate(async () => {
      const head = 'section,points,question,option_a,option_b,option_c,option_d,correct';
      const enc = s => new TextEncoder().encode(s).buffer, res = {};
      res.noHeader = (await readBankUpload(enc('a,b,c\n1,2,3'))).errors.length;
      res.badPoints = (await readBankUpload(enc(head + '\nCircuits,3,Q?,1,2,3,4,A'))).errors.length;
      res.badCorrect = (await readBankUpload(enc(head + '\nCircuits,1,Q?,1,2,3,4,E'))).errors.length;
      res.missingPicture = (await readBankUpload(enc(head + ',image\nCircuits,1,Q?,1,2,3,4,A,none.png'))).errors.length;
      res.notZip = (await readBankUpload(new Uint8Array([80, 75, 3, 4, 1, 2, 3, 4, 5, 6, 7, 8]).buffer)).errors.length;
      const svg = makeZip([{name:'questions.csv', data:new TextEncoder().encode(head + ',image\nCircuits,1,Q?,1,2,3,4,A,x.svg')}, {name:'x.svg', data:new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>')}]);
      res.svg = (await readBankUpload(await svg.arrayBuffer())).errors.length;
      res.good = (await readBankUpload(enc(head + '\nCircuits,1,Q?,1,2,3,4,A'))).questions.length;
      return res;
    });
    for(const k of ['noHeader', 'badPoints', 'badCorrect', 'missingPicture', 'notZip', 'svg']) assert.ok(out[k] > 0, k + ' should be refused');
    assert.strictEqual(out.good, 1);
  });

  await step('pictures on options and explanations are read, shown and written back', async () => {
    const zip = fs.readFileSync(path.join(__dirname, 'fixture-option-pictures.zip')).toString('base64');
    const out = await page.evaluate(async z => {
      const first = await readBankUpload(unb64(z).buffer); if(first.errors.length) return {errors:first.errors};
      const again = await readBankUpload(await bankZip(first.questions, first.images).arrayBuffer());
      const count = r => r.questions.reduce((n, q) => n + q.optImages.filter(Boolean).length + (q.expImage ? 1 : 0), 0);
      return {errors:again.errors, n:first.questions.length, pics:count(first), picsAgain:count(again), files:first.images.length, filesAgain:again.images.length, emptyText:first.questions.some(q => q.options.some((o, i) => !o && q.optImages[i]))};
    }, zip);
    assert.deepStrictEqual(out.errors, []); assert.ok(out.pics > 0, 'the sample has option pictures'); assert.strictEqual(out.picsAgain, out.pics); assert.strictEqual(out.filesAgain, out.files);
    const shown = await page.evaluate(async z => { const r = await readBankUpload(unb64(z).buffer); return r.questions.filter(q => q.optImages.some(Boolean)).length; }, zip);
    assert.ok(shown > 0);
  });

  /* ---------- sign-in and first visit ---------- */
  await step('sign-in: wrong format and unknown or removed IDs are refused', async () => {
    await page.goto(URL); await page.waitForSelector('#sid');
    await page.fill('#sid', 'abc'); await page.click('#loginBtn'); assert.match(await text('#loginErr'), /\S/);
    await page.fill('#sid', ID2); await page.click('#loginBtn'); await page.waitForFunction(() => { const e = document.querySelector('#loginErr'); return e && /not on/.test(e.textContent); }, null, {timeout:60000});
    assert.strictEqual(await page.locator('#qcard, .modes').count(), 0);
  });
  await step('first visit: the tutorial is required and cannot be closed', async () => {
    await page.fill('#sid', ID); await page.click('#loginBtn'); await page.waitForSelector('.tour', {timeout:60000});
    assert.strictEqual(await page.locator('.tour [data-act=home]').count(), 0);
    assert.match(await text('.tourtop .chip'), /1 of 5/);
    await page.reload(); await page.waitForSelector('.tour'); // still required after a reload
    for(let i = 0; i < 4; i++) await page.click('[data-act=tournext]');
    assert.match(await text('.tourtop .chip'), /5 of 5/);
    await page.click('[data-act=tourback]'); assert.match(await text('.tourtop .chip'), /4 of 5/);
    await page.click('[data-act=tournext]'); await page.click('[data-act=tournext]'); await page.waitForSelector('#coach');
  });
  await step('demo round: guided, cannot be skipped the first time, records nothing', async () => {
    await page.click('[data-act=leave]'); await page.waitForSelector('.toast'); assert.ok(await page.locator('#coach').count());
    for(let i = 0; i < 3; i++){
      const before = await text('#coachText'); await answer(i !== 1); assert.notStrictEqual(await text('#coachText'), before);
      await page.keyboard.press('Enter'); await page.waitForSelector('.feedback'); await page.keyboard.press('Enter'); await settle();
    }
    await page.waitForSelector('#doneTitle'); assert.match(await text('#doneTitle'), /ready/i);
    assert.deepStrictEqual(await page.evaluate(() => [Object.keys(db.q).length, db.attempts.length]), [0, 0]);
    await page.click('[data-act=home]'); await page.waitForSelector('.modes');
  });
  await step('later visits: no tutorial, and the Tutorial button opens it with a Close button', async () => {
    await page.reload(); await page.waitForSelector('.modes'); assert.strictEqual(await page.locator('.tour').count(), 0);
    await page.click('[data-act=tutorial]'); await page.waitForSelector('.tour'); await page.click('.tour [data-act=home]'); await page.waitForSelector('.modes');
  });

  /* ---------- practice, review after a few days, topics ---------- */
  await step('practice by section: explanations, and a result at the end', async () => {
    await page.selectOption('#pCount', '5'); await page.click('.drills [data-drill="Circuits"]');
    for(let i = 0; i < 5; i++){ await answer(i >= 2); await page.keyboard.press('Enter'); await page.waitForSelector('.feedback'); if(i === 0) assert.match(await text('.feedback'), /Because/); await page.keyboard.press('Enter'); await settle(); }
    await page.waitForSelector('.result'); assert.match(await text('.result'), /3 of 5 correct/);
    await page.locator('.result [data-act=home]').first().click(); await page.waitForSelector('.modes');
  });
  await step('missed questions come back after 1, 3 and 7 days', async () => {
    const day = 86400000;
    let s = await page.evaluate(() => ({info:reviewInfo(), boxes:Object.values(db.q).filter(x => x.box != null).map(x => [x.box, x.due - Date.now()])}));
    assert.strictEqual(s.info.all, 2); assert.strictEqual(s.info.due, 0); assert.strictEqual(s.info.nextDays, 1);
    for(const [box, gap] of s.boxes){ assert.strictEqual(box, 0); assert.ok(Math.abs(gap - day) < 60000); }
    await page.evaluate(() => { for(const x of Object.values(db.q)) if(x.box != null) x.due = Date.now() - 1000; save(); renderHome(); }); // a day later
    assert.match(await text('.plan'), /due today/);
    await page.click('.plan [data-act=mistakes]');
    for(let i = 0; i < 2; i++){ await answer(true); await page.keyboard.press('Enter'); await page.waitForSelector('.feedback'); await page.keyboard.press('Enter'); await settle(); }
    await page.waitForSelector('.result');
    s = await page.evaluate(() => Object.values(db.q).filter(x => x.box != null).map(x => [x.box, Math.round((x.due - Date.now()) / 86400000)]));
    assert.deepStrictEqual(s, [[1, 3], [1, 3]]);
    const cleared = await page.evaluate(() => { const id = Object.keys(db.q).find(k => db.q[k].box != null); mark(id, true); const mid = [db.q[id].box, Math.round((db.q[id].due - Date.now()) / 86400000)]; mark(id, true); const end = db.q[id].box; mark(id, false); const again = db.q[id].box; mark(id, true); mark(id, true); mark(id, true); save(); return {mid, end, again, last:db.q[id].box}; });
    assert.deepStrictEqual(cleared.mid, [2, 7]); assert.strictEqual(cleared.end, undefined); assert.strictEqual(cleared.again, 0); assert.strictEqual(cleared.last, undefined);
    await page.locator('.result [data-act=home]').first().click(); await page.waitForSelector('.modes');
  });
  await step('practice by topic draws only that topic', async () => {
    await page.click('.topic[data-topic="Waves"]'); await page.waitForSelector('#qcard .opt');
    const got = await page.evaluate(() => db.run.items.map(it => bank.byId.get(it.id).outcome + '|' + bank.byId.get(it.id).section));
    assert.ok(got.length === 4 && got.every(x => x === 'Waves|Electromagnetics'), got.join());
  });

  /* ---------- save, note, report ---------- */
  await step('save a question and write a note; hostile text stays text', async () => {
    await page.click('[data-act=mark]'); assert.strictEqual(await page.getAttribute('[data-act=mark]', 'aria-pressed'), 'true');
    await page.click('[data-act=note]'); await page.waitForSelector('#mField'); await page.fill('#mField', 'Ask about this <img src=x onerror="window.__pwn=1">'); await confirm();
    await page.waitForSelector('.mynote'); assert.match(await text('.mynote'), /<img src=x/);
    assert.strictEqual(await page.evaluate(() => window.__pwn), undefined); assert.strictEqual(await page.locator('.mynote img').count(), 0);
  });
  await step('report a problem builds a report with the question in it', async () => {
    await page.click('[data-act=report]'); await page.waitForSelector('#mField'); await page.fill('#mField', 'The answer looks wrong.'); await confirm();
    await page.waitForSelector('.toast, .reportbox');
    if(await page.locator('.reportbox').count()){ const v = await page.inputValue('.reportbox'); assert.match(v, /Test question/); assert.match(v, /The answer looks wrong/); await page.click('#dClose'); await settle(); }
    await page.click('[data-act=leave]'); await page.waitForSelector('#modalWrap .modal, .modes'); if(await page.locator('#modalWrap').count()) await confirm(); await page.waitForSelector('.modes');
  });
  await step('saved questions list shows the note, and removing works', async () => {
    await page.click('[data-act=saved]'); await page.waitForSelector('#svList li'); assert.strictEqual(await page.locator('#svList li').count(), 1); assert.match(await text('#svList'), /Ask about this/);
    await page.click('[data-svdel]'); await page.waitForSelector('.modes'); await page.waitForFunction(() => !document.querySelector('#drawerWrap'));
    assert.strictEqual(await page.evaluate(() => savedList().length), 0);
  });

  /* ---------- mock exam ---------- */
  await step('mock exam: section weights, flag, resume after reload, submit, review', async () => {
    await page.click('[data-act=exam]'); await page.waitForSelector('#xN'); await page.selectOption('#xN', '15'); await page.click('#xGo'); await page.waitForSelector('#qcard .opt');
    const counts = await page.evaluate(() => { const c = {}; db.run.items.forEach(it => { const s = bank.byId.get(it.id).section; c[s] = (c[s] || 0) + 1; }); return c; });
    assert.deepStrictEqual(counts, {'Circuits':4, 'Electronics':4, 'Signals and Systems':3, 'Electromagnetics':2, 'Digital Systems':2});
    for(let i = 0; i < 15; i++){ if(i % 5 !== 4) await answer(i % 2 === 0); if(i === 2) await page.click('[data-act=flag]'); if(i < 14){ await page.keyboard.press('ArrowRight'); await settle(); } }
    assert.strictEqual(await page.locator('#feedback .feedback').count(), 0, 'no answers shown during an exam');
    await page.reload(); await page.waitForSelector('#qcard .opt'); assert.strictEqual(await page.evaluate(() => db.run.items.filter(x => x.chosen != null).length), 12);
    await page.keyboard.press('Enter'); await page.waitForSelector('#modalWrap .modal'); await confirm(); await page.waitForSelector('.result');
    const a = await page.evaluate(() => db.attempts[db.attempts.length - 1]); assert.strictEqual(a.kind, 'exam'); assert.strictEqual(a.total, 15); assert.strictEqual(a.correct, 6); assert.strictEqual(a.unanswered, 3);
    assert.strictEqual(await page.locator('#reviewList li').count(), 15);
    await page.locator('.result [data-act=home]').first().click(); await page.waitForSelector('.modes');
  });
  await step('timer: an exam whose time has run out is submitted on its own', async () => {
    await page.click('[data-act=exam]'); await page.waitForSelector('#xN'); await page.selectOption('#xN', '15'); await page.click('#xGo'); await page.waitForSelector('#qcard .opt');
    await page.evaluate(() => { db.run.endAt = Date.now() + 1500; save(); }); await page.waitForSelector('.result', {timeout:15000});
    await page.locator('.result [data-act=home]').first().click(); await page.waitForSelector('.modes');
  });

  /* ---------- progress file ---------- */
  await step('progress file: save, erase, load it back; a wrong file is refused', async () => {
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=exportdata]')]); const file = path.join(TMP, 'progress.json'); await d.saveAs(file);
    const saved = JSON.parse(fs.readFileSync(file, 'utf8')); assert.strictEqual(saved.app, 'ee-exit-exam-practice'); assert.strictEqual(saved.data.attempts.length, 4);
    assert.ok(!fs.readFileSync(file, 'utf8').includes(ID), 'the progress file must not hold the student ID');
    await page.evaluate(() => { db.q = {}; db.attempts = []; save(); renderHome(); }); assert.strictEqual(await page.evaluate(() => db.attempts.length), 0);
    const junk = path.join(TMP, 'junk.json'); fs.writeFileSync(junk, '{"hello":1}'); await page.setInputFiles('#importFile', junk); await page.waitForSelector('.toast'); assert.match(await text('.toast'), /not a progress file/);
    const evil = path.join(TMP, 'evil.json'); fs.writeFileSync(evil, JSON.stringify({app:'ee-exit-exam-practice', v:1, data:{q:{'__proto__':{n:5}, a:{n:'x', r:99}}, attempts:[{label:'<img src=x onerror="window.__pwn=2">', kind:'nope', percent:1e9, sections:'x', items:[{id:5}]}], notes:{a:{}}, marks:'x'}}));
    await page.setInputFiles('#importFile', evil); await page.waitForSelector('#modalWrap .modal'); await confirm(); await page.waitForSelector('.modes'); await settle();
    assert.strictEqual(await page.evaluate(() => window.__pwn), undefined); assert.strictEqual(await page.evaluate(() => db.attempts[0].percent), 100);
    await page.setInputFiles('#importFile', file); await page.waitForSelector('#modalWrap .modal'); await confirm(); await page.waitForFunction(() => db.attempts.length === 4);
  });
  await step('damaged saved data does not break the page', async () => {
    await page.evaluate(() => { const k = Object.keys(localStorage).find(x => x.startsWith('eePractice.v1.')); localStorage.setItem(k, '{"q":[1,2],"attempts":{"a":1},"run":{"kind":"exam","items":[{"id":7}],"i":99},"zoom":"big"}'); });
    await page.reload(); await page.waitForSelector('.tour, .modes'); if(await page.locator('.tour').count()){ await page.evaluate(() => { db.tour = TOUR_VERSION; save(); renderHome(); }); }
    await page.waitForSelector('.modes');
  });

  /* ---------- looks, keyboard and names ---------- */
  await step('every button, field and picture has a name, on every screen', async () => {
    const check = () => page.evaluate(() => { const bad = [];
      const name = el => (el.getAttribute('aria-label') || el.innerText || el.getAttribute('title') || el.value || '').trim() || (el.labels && el.labels[0] && el.labels[0].innerText.trim()) || (el.closest('label') ? el.closest('label').innerText.trim() : '');
      document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea').forEach(el => { if(!name(el)) bad.push(el.outerHTML.slice(0, 90)); });
      document.querySelectorAll('img').forEach(el => { if(!el.hasAttribute('alt')) bad.push(el.outerHTML.slice(0, 90)); });
      if(document.querySelectorAll('h1').length !== 1) bad.push('h1 count ' + document.querySelectorAll('h1').length);
      return bad; });
    assert.deepStrictEqual(await check(), [], 'start screen');
    await page.click('.drills [data-drill="Circuits"]'); await page.waitForSelector('#qcard .opt'); assert.deepStrictEqual(await check(), [], 'question screen');
    await answer(true); await page.keyboard.press('Enter'); await page.waitForSelector('.feedback');
    await page.click('[data-act=leave]'); await page.waitForSelector('#modalWrap .modal, .result, .modes'); if(await page.locator('#modalWrap').count()) await confirm();
    await page.waitForSelector('.result, .modes'); assert.deepStrictEqual(await check(), [], 'result screen');
    if(await page.locator('.result').count()) await page.locator('.result [data-act=home]').first().click(); await page.waitForSelector('.modes');
    await page.click('[data-act=signout]'); await page.waitForSelector('#modalWrap .modal, #sid'); if(await page.locator('#modalWrap').count()) await confirm(); await page.waitForSelector('#sid'); assert.deepStrictEqual(await check(), [], 'sign-in screen');
    await page.fill('#sid', ID); await page.click('#loginBtn'); await page.waitForSelector('.modes', {timeout:60000});
  });
  await step('text contrast is at least 4.5 to 1 (3 to 1 for large text) in all looks', async () => {
    const scan = () => page.evaluate(() => {
      const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
      const cv = document.createElement('canvas').getContext('2d', {willReadFrequently:true});
      const parse = s => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = s; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
      const over = (top, under) => top.slice(0, 3).map((v, i) => v * top[3] + under[i] * (1 - top[3]));
      const bgOf = el => { const stack = []; for(let e = el; e; e = e.parentElement){ const cs = getComputedStyle(e); if(cs.backgroundImage !== 'none') return null; const c = parse(cs.backgroundColor); if(c[3] > 0){ stack.push(c); if(c[3] >= 1) break; } } let base = [255, 255, 255]; for(let i = stack.length - 1; i >= 0; i--) base = over(stack[i], base); return base; };
      const bad = [], seen = new Set();
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for(let n = w.nextNode(); n; n = w.nextNode()){
        const el = n.parentElement, t = n.textContent.trim(); if(!t || !el || seen.has(el) || el.closest('.katex, [aria-hidden=true], svg, .skip, option')) continue; seen.add(el);
        const cs = getComputedStyle(el), r = el.getBoundingClientRect(); if(!r.width || !r.height || cs.visibility === 'hidden' || +cs.opacity === 0 || el.closest('[disabled]')) continue;
        let op = 1; for(let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity; const bg = bgOf(el); if(!bg) continue;
        const fgc = parse(cs.color); fgc[3] *= op; const fg = over(fgc, bg), a = lum(fg), b = lum(bg), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
        const px = parseFloat(cs.fontSize), large = px >= 24 || (px >= 18.66 && +cs.fontWeight >= 700);
        if(ratio < (large ? 3 : 4.5) - .05) bad.push(`${ratio.toFixed(2)} "${t.slice(0, 28)}" <${el.tagName.toLowerCase()} class="${el.className}">`);
      }
      return bad; });
    const all = [];
    for(const look of 'AHB'){
      await page.evaluate(l => { localStorage.setItem('eePractice.look', l); }, look); await page.reload(); await page.waitForSelector('.modes'); await page.waitForTimeout(1300);
      assert.strictEqual(await page.evaluate(() => document.body.dataset.theme), look);
      (await scan()).forEach(x => all.push(`${look} start: ${x}`));
      await page.click('.drills [data-drill="Electronics"]'); await page.waitForSelector('#qcard .opt'); await answer(false); await page.keyboard.press('Enter'); await page.waitForSelector('.feedback'); await page.waitForTimeout(700);
      (await scan()).forEach(x => all.push(`${look} question: ${x}`));
      await page.evaluate(() => { db.run = null; save(); renderHome(); }); await page.waitForSelector('.modes');
    }
    await page.evaluate(() => { localStorage.setItem('eePractice.look', 'A'); }); await page.reload(); await page.waitForSelector('.modes');
    assert.strictEqual(all.length, 0, all.length + ' places with low contrast:\n       ' + [...new Set(all)].join('\n       '));
  });
  await step('keyboard only: Tab reaches the first mode, dialogs keep the focus inside and Escape closes them', async () => {
    await page.reload(); await page.waitForSelector('.modes');
    await page.keyboard.press('Tab'); assert.strictEqual(await page.evaluate(() => document.activeElement.className), 'skip');
    await page.locator('[data-act=exam]').first().focus(); await page.keyboard.press('Enter'); await page.waitForSelector('#drawerWrap #xN');
    for(let i = 0; i < 25; i++){ await page.keyboard.press('Tab'); assert.ok(await page.evaluate(() => !!document.activeElement.closest('#drawerWrap')), 'focus left the dialog'); }
    await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('#drawerWrap'));
  });

  /* ---------- offline ---------- */
  await step('sw.js lists exactly the files of the site', async () => {
    const before = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'); require('child_process').execFileSync(process.execPath, [path.join(ROOT, 'tools', 'make-sw.js')]);
    const after = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'); fs.writeFileSync(path.join(ROOT, 'sw.js'), before);
    assert.strictEqual(before, after, 'run "node tools/make-sw.js" and commit sw.js');
  });
  await step('works without a connection after the first visit', async () => {
    if(NAME !== 'chromium'){ console.log('       (checked in Chromium only: the test tool cannot cut the connection under a service worker in ' + NAME + ')'); return; }
    await page.goto(URL); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(() => navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(r => !!r.active));
    await page.reload(); await page.waitForSelector('.modes'); await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await ctx.setOffline(true);
    await page.reload(); await page.waitForSelector('.modes', {timeout:60000});
    await page.click('.drills [data-drill="Circuits"]'); await page.waitForSelector('#qcard .opt'); await page.waitForSelector('#qcard .katex');
    await page.evaluate(() => { db.run = null; save(); }); await page.goto(URL + 'manage.html'); await page.waitForSelector('#bankFile');
    await ctx.setOffline(false); await page.goto(URL); await page.waitForSelector('.modes');
  });

  await step('no errors in the browser console', async () => { assert.deepStrictEqual(errors, []); });

  await browser.close(); server.close(); fs.rmSync(TMP, {recursive:true, force:true});
  console.log(`\n${passed} passed, ${failures.length} failed`);
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
