// Keeps the app shell on the phone so it opens fast, even on a weak signal. Data always comes live from Supabase.
const CACHE = "garage-v6";
const SHELL = ["./", "index.html", "shim.js", "config.js", "supabase.min.js", "manifest.webmanifest", "icon.svg", "icon-192.png", "apple-touch-icon.png", "favicon-32.png", "logo.png", "car.svg", "van.svg", "lift.svg", "bills.svg", "jspdf.umd.min.js", "jspdf.plugin.autotable.min.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const put = (req, r) => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return r; };
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;   // Supabase goes straight to the network
  const page = e.request.mode === "navigate" || /\/(index\.html)?$/.test(u.pathname);
  if (page) {
    // newest page when the network answers within 2.5 s, otherwise the saved copy
    e.respondWith(new Promise(res => {
      let done = false; const fin = r => { if (!done && r) { done = true; res(r); } };
      const net = fetch(e.request, { cache: "no-cache" }).then(r => put(e.request, r));
      net.then(fin, () => caches.match(e.request).then(c => c ? fin(c) : net.catch(() => fin(Response.error()))));
      setTimeout(() => caches.match(e.request).then(fin), 2500);
    }));
    return;
  }
  // everything else: saved copy right away, refreshed in the background
  e.respondWith(caches.match(e.request).then(c => { const net = fetch(e.request, { cache: "no-cache" }).then(r => put(e.request, r)); return c || net; }));
});
