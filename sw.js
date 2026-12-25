const CACHE='planetme-cache-v76';
const FILES=['./','./index.html','./css/styles.css','./fonts/nunito.woff','./fonts/patrickhand.woff','./fonts/lora-400.woff','./fonts/lora-600.woff','./fonts/caveat-400.woff','./fonts/caveat-600.woff','./js/i18n.js','./js/lang-en.js','./js/core.js','./js/planning.js','./js/today.js','./js/expenses.js','./js/onboarding.js','./js/tasks.js','./js/calendar.js','./js/hobbies.js','./js/shelf.js','./js/habits.js','./js/sky.js','./js/space.js','./js/actions.js','./js/forms.js','./js/weekly.js','./js/fixed.js','./js/search.js','./js/promo.js','./lib/pdfjs/pdf.min.mjs','./lib/pdfjs/pdf.worker.min.mjs','./js/events.js','./js/drag.js','./sync.js','./firebase-config.js','./manifest.webmanifest','./privacidad.html','./privacy-en.html'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>Promise.allSettled(FILES.map(f=>c.add(f)))))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
// Red primero (siempre ves la última versión) y caché como respaldo sin conexión.
// Solo archivos de la propia web: Google (inicio de sesión y base de datos) va directo a la red.
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy)).catch(()=>{});return r}).catch(()=>caches.match(e.request)));
});
