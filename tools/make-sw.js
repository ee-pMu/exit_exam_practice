// Rebuilds sw.js so that the list of files kept for offline use matches the files in the site.
// Run after adding, removing or renaming a file:  node tools/make-sw.js
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..');
const skip = /^(\.git|\.github|node_modules|tools|tests|test-results|README\.md|CHANGELOG\.md|GUIDE\.md|package(-lock)?\.json|sw\.js|\.gitignore|\.nojekyll|bank\/(access\.json|bank\.enc|bank\.zip|questions\.csv|settings\.json))/;
const files = [];
(function walk(dir){ for(const n of fs.readdirSync(path.join(root, dir)).sort()){ const rel = dir ? dir + '/' + n : n; if(skip.test(rel)) continue;
  if(fs.statSync(path.join(root, rel)).isDirectory()) walk(rel); else files.push(rel); } })('');
const h = crypto.createHash('sha256'); for(const f of files){ h.update(f); h.update(fs.readFileSync(path.join(root, f))); }
const out = `// Made by tools/make-sw.js. Do not edit by hand.
// Keeps the site working without a connection after the first visit.
// When online, every file is fetched fresh and the saved copy is updated; the saved copy is used only when the network fails.
const CACHE = 'ee-practice-${h.digest('hex').slice(0, 12)}';
const FILES = ${JSON.stringify(['./'].concat(files))};
// The question bank can change at any time, so these are saved when they exist and are never required.
const OPTIONAL = ['bank/access.json', 'bank/bank.enc', 'bank/bank.zip', 'bank/questions.csv', 'bank/settings.json'];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(FILES.map(f => new Request(f, {cache:'reload'})));
  await Promise.all(OPTIONAL.map(async f => { try{ const r = await fetch(f, {cache:'reload'}); if(r.ok) await c.put(f, r); }catch(_){} }));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for(const k of await caches.keys()) if(k.startsWith('ee-practice-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if(req.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try{
      const r = await fetch(req);
      if(r.ok && r.type === 'basic') c.put(req, r.clone()).catch(() => {});
      // a bank file that was removed from the site must also stop working offline
      else if(r.status === 404) c.delete(req).catch(() => {});
      return r;
    }catch(err){
      const hit = await c.match(req, {ignoreSearch:true}) || (req.mode === 'navigate' ? await c.match('./') : null);
      if(hit) return hit;
      throw err;
    }
  })());
});
`;
fs.writeFileSync(path.join(root, 'sw.js'), out);
console.log('sw.js lists ' + files.length + ' files');
