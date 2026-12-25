// Made by tools/make-sw.js. Do not edit by hand.
// Keeps the site working without a connection after the first visit.
// When online, every file is fetched fresh and the saved copy is updated; the saved copy is used only when the network fails.
const CACHE = 'ee-practice-ef0190463e25';
const FILES = ["./","app.js","bank/formulas.txt","bank/template.csv","banner-light.png","banner.png","coe.png","favicon.png","fonts/Archivo-latin-0.woff2","fonts/BarlowCondensed-latin-1.woff2","fonts/BarlowCondensed-latin-2.woff2","fonts/DMSans-latin-3.woff2","fonts/Geist-latin-4.woff2","fonts/GeistMono-latin-5.woff2","fonts/Inter-greek-6.woff2","fonts/Inter-latin-7.woff2","fonts/JetBrainsMono-greek-8.woff2","fonts/JetBrainsMono-latin-9.woff2","fonts/Manrope-greek-10.woff2","fonts/Manrope-latin-11.woff2","fonts/PlusJakartaSans-latin-12.woff2","fonts/Sora-latin-13.woff2","fonts/SourceSerif4-greek-14.woff2","fonts/SourceSerif4-latin-15.woff2","fonts/SpaceGrotesk-latin-16.woff2","fonts/fonts.css","guide/1-sign-in.png","guide/2-tutorial.png","guide/3-demo.png","guide/4-start.png","guide/5-exam-setup.png","guide/6-exam.png","guide/7-result.png","guide/8-practice.png","guide/9-department.png","guide.html","guide.js","icon-192.png","icon-512.png","icon-maskable.png","index.html","lib.js","manage.html","manage.js","manifest.webmanifest","practice.css","seal.png","share-preview.png","style.css","vendor/katex/LICENSE.txt","vendor/katex/fonts/KaTeX_AMS-Regular.woff2","vendor/katex/fonts/KaTeX_Caligraphic-Bold.woff2","vendor/katex/fonts/KaTeX_Caligraphic-Regular.woff2","vendor/katex/fonts/KaTeX_Fraktur-Bold.woff2","vendor/katex/fonts/KaTeX_Fraktur-Regular.woff2","vendor/katex/fonts/KaTeX_Main-Bold.woff2","vendor/katex/fonts/KaTeX_Main-BoldItalic.woff2","vendor/katex/fonts/KaTeX_Main-Italic.woff2","vendor/katex/fonts/KaTeX_Main-Regular.woff2","vendor/katex/fonts/KaTeX_Math-BoldItalic.woff2","vendor/katex/fonts/KaTeX_Math-Italic.woff2","vendor/katex/fonts/KaTeX_SansSerif-Bold.woff2","vendor/katex/fonts/KaTeX_SansSerif-Italic.woff2","vendor/katex/fonts/KaTeX_SansSerif-Regular.woff2","vendor/katex/fonts/KaTeX_Script-Regular.woff2","vendor/katex/fonts/KaTeX_Size1-Regular.woff2","vendor/katex/fonts/KaTeX_Size2-Regular.woff2","vendor/katex/fonts/KaTeX_Size3-Regular.woff2","vendor/katex/fonts/KaTeX_Size4-Regular.woff2","vendor/katex/fonts/KaTeX_Typewriter-Regular.woff2","vendor/katex/katex.min.css","vendor/katex/katex.min.js"];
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
