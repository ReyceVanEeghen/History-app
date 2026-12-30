// History Lane, offline copy.
// The app's own files are fetched fresh when there is a connection and served from the copy when there is not.
// Wikipedia text and photographs already seen are kept, so topics you have opened still work offline.
const SHELL = "hl-shell-v96", DATA = "hl-data-v1", PHOTOS = "hl-photos-v1", PHOTO_LIMIT = 180, DATA_LIMIT = 60;
const FILES = ["./", "styles.css", "app.js", "music.js", "config.js", "lib.js", "words.json", "photos.js", "quiz.js", "related.js", "sections.js", "cases.js", "privacy.html", "terms.html", "legal.js", "manifest.webmanifest", "assets/fonts/cinzel-700.woff2", "assets/fonts/newsreader.woff2", "assets/icon-192.png",
  "support.html", "support.js", "assets/gsap.min.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => Promise.allSettled(FILES.map((f) => c.add(f)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("hl-") && ![SHELL, DATA, PHOTOS].includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Other sites are asked in a way that lets the answer be stored at its true size.
const ask = (req) => (req.mode === "no-cors" ? fetch(req.url, { mode: "cors", credentials: "omit" }) : fetch(req));
const keep = (name, req, res) => { if (res && res.ok) { const copy = res.clone(); caches.open(name).then((c) => c.put(req.url, copy)).catch(() => {}); } return res; };
async function trim(name, limit) {
  const c = await caches.open(name), keys = await c.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - limit))) await c.delete(k);
}

// No connection and no copy of this page: open the app instead, at the same story or section if the link names one.
function away(url) {
  const m = /\/([ts])\/([a-z0-9-]+)(?:\.html)?$/.exec(new URL(url).pathname);
  return Response.redirect(new URL("./" + (m ? "#" + m[1] + "-" + m[2] : ""), self.registration.scope).href, 302);
}
// Fresh if the network answers within a few seconds, otherwise the copy.
async function freshFirst(req) {
  const copy = await caches.match(req.url, { ignoreSearch: true, ignoreVary: true });
  const net = fetch(req).then((res) => keep(SHELL, req, res));
  if (!copy) return req.mode === "navigate" ? net.catch(() => away(req.url)) : net; // a page with no copy is waited for, however slow the line
  const slow = new Promise((done) => setTimeout(() => done(copy), 3000));
  return Promise.race([net.catch(() => copy), slow]);
}
// The copy at once if there is one, refreshed quietly for next time.
async function copyThenRefresh(req, name, limit) {
  const copy = await caches.match(req.url, { ignoreVary: true });
  const net = ask(req).then((res) => { const kept = keep(name, req, res); if (limit) trim(name, limit); return kept; });
  if (copy) { net.catch(() => {}); return copy; }
  return net.catch(() => fetch(req));
}
// The copy if there is one; photographs do not change.
async function copyFirst(req, name, limit) {
  const copy = await caches.match(req.url, { ignoreVary: true });
  if (copy) return copy;
  try { const res = keep(name, req, await ask(req)); if (limit) trim(name, limit); return res; }
  catch (err) { return fetch(req); }
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url), host = url.hostname;
  if (url.origin === self.location.origin) e.respondWith(freshFirst(req));
  else if (/(^|\.)wikipedia\.org$/.test(host)) e.respondWith(copyThenRefresh(req, DATA, DATA_LIMIT)); // includes articles opened with Read more
  else if (/^(upload|thumb)\.wikimedia\.org$/.test(host)) e.respondWith(copyFirst(req, PHOTOS, PHOTO_LIMIT));
  else if (host === "fonts.gstatic.com" || host === "cdnjs.cloudflare.com") e.respondWith(copyFirst(req, SHELL));
  else if (host === "fonts.googleapis.com") e.respondWith(copyThenRefresh(req, SHELL));
});
