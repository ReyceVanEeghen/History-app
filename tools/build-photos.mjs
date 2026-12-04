// Builds photos.js: for every card, the photograph's address, size, author and licence, looked up once from
// Wikipedia and Wikimedia Commons. Run it after adding or changing topics:  node tools/build-photos.mjs
// Only freely licensed pictures are used. Cards left without one are listed at the end; give them another
// article to borrow a picture from in PHOTOS, at the bottom of topics.js.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
globalThis.window = {};
new Function("window", fs.readFileSync(path.join(root, "topics.js"), "utf8"))(globalThis.window);
const TOPICS = globalThis.window.TOPICS;
const titles = [...new Set(TOPICS.flatMap((t) => t.cards.flatMap((c) => [c.wiki, c.photo].filter(Boolean))))];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Articles already in photos.js are not looked up again, so a normal run only asks about new ones.
// Pass --all to look everything up afresh.
const fresh = process.argv.includes("--all"), known = {};
if (!fresh && fs.existsSync(path.join(root, "photos.js"))) {
  const w = {}; new Function("window", fs.readFileSync(path.join(root, "photos.js"), "utf8"))(w);
  Object.assign(known, w.PHOTO_DATA || {});
}
const wanted = titles.filter((t) => !known[t]);
async function ask(host, params) {
  const url = "https://" + host + "/w/api.php?" + new URLSearchParams({ format: "json", formatversion: "2", maxlag: "5", ...params });
  for (let attempt = 0; attempt < 12; attempt++) {
    await sleep(attempt ? 20000 * attempt : 2500); // Wikipedia asks tools to go slowly
    const res = await fetch(url, { headers: { "User-Agent": "HistoryLaneBuild/1.0 (static site build script)" } }).catch(() => null);
    if (res && res.ok) { const d = await res.json(); if (!d.error) return d; }
    if (process.env.DEBUG) console.error(res ? "HTTP " + res.status : "no connection");
  }
  throw new Error("No answer for " + url);
}
const chunks = (a, n) => a.length ? [a.slice(0, n), ...chunks(a.slice(n), n)] : [];
const plain = (html) => String(html || "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();

// 1. each article's lead picture (free licences only) and its real title, following redirects
const pages = {}, fileOf = {};
for (const group of chunks(wanted, 40)) {
  let more = {};
  do {
    const d = await ask("en.wikipedia.org", { action: "query", redirects: "1", prop: "pageimages", piprop: "name", pilicense: "free", pilimit: "50", titles: group.join("|"), ...more });
    const alias = {};
    (d.query.normalized || []).forEach((n) => (alias[n.from] = n.to));
    (d.query.redirects || []).forEach((r) => (alias[r.from] = r.to));
    const real = (t) => { let x = t; for (let i = 0; i < 4 && alias[x]; i++) x = alias[x]; return x; };
    for (const t of group) {
      const page = d.query.pages.find((p) => p.title === real(t));
      if (!page || page.missing) { pages[t] = pages[t] || { missing: true }; continue; }
      pages[t] = { ...(pages[t] && !pages[t].missing ? pages[t] : {}), title: page.title };
      if (page.pageimage) fileOf[t] = page.pageimage;
    }
    more = d.continue || null;
  } while (more);
}

// 2. each picture's address, size, author and licence
const files = [...new Set(Object.values(fileOf))], info = {};
for (const group of chunks(files, 12)) {
  const d = await ask("en.wikipedia.org", { action: "query", prop: "imageinfo", iiprop: "url|size|mime|extmetadata", iiurlwidth: "960",
    iiextmetadatafilter: "Artist|LicenseShortName|Credit", titles: group.map((f) => "File:" + f).join("|") });
  const alias = {}; (d.query.normalized || []).forEach((n) => (alias[n.to] = n.from));
  for (const p of d.query.pages) {
    const ii = p.imageinfo && p.imageinfo[0]; if (!ii) continue;
    const name = (alias[p.title] || p.title).replace(/^File:/, "").replace(/ /g, "_");
    info[name] = { ii, shared: p.imagerepository === "shared" || !!p.known };
  }
}

const out = {}, without = [], check = [];
for (const t of titles) {
  if (known[t]) { out[t] = known[t]; if (!known[t].src) without.push(t + "  (" + (known[t].why || "no free picture") + ")"); continue; }
  const page = pages[t];
  if (!page || page.missing) { without.push(t + "  (no such article)"); continue; }
  const entry = { t: page.title };
  const f = fileOf[t], got = f && info[f.replace(/ /g, "_")];
  if (got) {
    const { ii } = got, m = ii.extmetadata || {};
    const lic = plain(m.LicenseShortName && m.LicenseShortName.value);
    const small = ii.width <= 1000 && ii.mime !== "image/svg+xml";
    entry.src = (small ? ii.url : ii.thumburl).split("?")[0];
    entry.w = small ? ii.width : ii.thumbwidth; entry.h = small ? ii.height : ii.thumbheight;
    const mini = ii.thumburl.split("?")[0];
    entry.sm = /\/960px-/.test(mini) ? mini.replace("/960px-", "/330px-") : entry.src;
    let by = plain(m.Artist && m.Artist.value);
    if (!by || by.length > 60 || /^unknown/i.test(by)) by = "";
    entry.by = by; entry.lic = lic || "see source"; entry.page = ii.descriptionurl;
    if (/fair use|non-free/i.test(lic)) { delete entry.src; entry.why = "picture is not free: " + lic; without.push(t + "  (" + entry.why + ")"); }
    else if (ii.mime === "image/svg+xml" || /map|locator|flag|logo|coat_of_arms|diagram|chart|icon|symbol|seal|signature/i.test(f)) check.push(t + "  ->  " + f);
  } else without.push(t + "  (no free picture)");
  out[t] = entry;
}
// Wikimedia serves thumbnails in a few standard widths freely, but limits requests for full-size originals.
// So a picture too small for the 960px version is shown as the largest standard thumbnail that fits inside it.
for (const e of Object.values(out)) {
  const m = e.src && e.src.match(/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/[a-z]+)\/([0-9a-f]\/[0-9a-f]{2})\/([^/]+\.(?:jpe?g|png|gif))$/i);
  if (!m) continue;
  const size = [960, 500, 330, 250].find((n) => n <= e.w); if (!size) continue;
  const at = (n) => m[1] + "/thumb/" + m[2] + "/" + m[3] + "/" + n + "px-" + m[3];
  e.h = Math.round(e.h * size / e.w); e.w = size; e.src = at(size); e.sm = at(Math.min(size, 330));
}
fs.writeFileSync(path.join(root, "photos.js"),
  "// Made by tools/build-photos.mjs. Do not edit by hand: change topics.js and run the tool again.\n" +
  "// For each article: t its real title, src the photograph (960px wide at most), sm a small version,\n" +
  "// w and h its size, by its author, lic its licence, page where the picture and its licence are described.\n" +
  "window.PHOTO_DATA = " + JSON.stringify(out, null, 0).replace(/\},"/g, '},\n"') + ";\n");
console.log(titles.length + " articles (" + wanted.length + " looked up now), " + Object.values(out).filter((e) => e.src).length + " with a photograph.");
if (without.length) console.log("\nWithout a usable photograph:\n  " + without.join("\n  "));
if (check.length) console.log("\nWorth a look (may be a map, flag or drawing):\n  " + check.join("\n  "));
