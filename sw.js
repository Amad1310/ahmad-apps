/* © 2026 Ahmad A.K – Alle rettigheder forbeholdes. */
/* v3: the voice files are left to the page itself.
   v2: opens instantly from the phone's cache, then updates quietly in the background. */
const CACHE = "ahmad-apps-v2";
const FILES = ["dansk.html","english.html","historier.html","matematik.html","dansk.webmanifest","english.webmanifest","historier.webmanifest","icon-dansk.png","icon-english.png","icon-historier.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES).catch(() => {})).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && !/^(dk|en)-voice-/.test(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

function stamp(res) {
  return res.headers.get("etag") || res.headers.get("last-modified") || res.headers.get("content-length") || "";
}

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    if (u.pathname.indexOf("/__upd") >= 0 || /\.bin$/.test(u.pathname)) return;
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(r, { ignoreSearch: true });
      const net = fetch(r, { cache: "no-cache" }).then(async res => {
        if (res && res.ok) {
          const a = hit ? stamp(hit) : "", b = stamp(res);
          await c.put(r, res.clone());
          if (hit && a && b && a !== b && /\.html$/.test(u.pathname)) {
            await c.put(new Request(u.origin + u.pathname.replace(/[^/]*$/, "") + "__upd-" + u.pathname.split("/").pop()), new Response("1"));
            const cl = await self.clients.matchAll({ includeUncontrolled: true });
            cl.forEach(x => x.postMessage({ type: "updated", file: u.pathname.split("/").pop() }));
          }
        }
        return res;
      }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      const res = await net;
      return res || (await c.match(r, { ignoreSearch: true })) || Response.error();
    })());
  } else if (u.hostname.endsWith("fonts.googleapis.com") || u.hostname.endsWith("fonts.gstatic.com")) {
    e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); return res; })));
  }
});
