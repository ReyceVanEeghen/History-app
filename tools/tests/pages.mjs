// The plain pages: every link, address, picture tag and claim, read from the files. Seconds, no browser.
//   node tools/tests/pages.mjs
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const R = fileURLToPath(new URL("../..", import.meta.url)), w = {}, read = (f) => fs.readFileSync(path.join(R, f), "utf8");
for (const f of ["topics.js", "sections.js", "config.js"]) new Function("window", read(f))(w);
const T = w.TOPICS, S = w.SECTIONS, C = w.HL_CONFIG, SITE = C.siteUrl, closed = C.samples === true, store = C.downloadUrl, bad = []; let links = 0;
const pages = ["index.html", "app.html", "topics.html", "support.html", "privacy.html", "terms.html", ...S.map((s) => "s/" + s.id + ".html"), ...T.map((t) => "t/" + t.id + ".html")];
const topic = new Set(T.map((t) => t.id)), sect = new Set(S.map((s) => s.id)), seen = { title: new Map(), desc: new Map() }, into = new Map(), html = new Map(pages.map((f) => [f, read(f)]));
const one = (f, h, re, what) => { const m = [...h.matchAll(re)]; if (m.length !== 1) bad.push(f + ": " + m.length + " of " + what); return m[0] ? m[0][1] : ""; };
for (const [f, h] of html) {
  const url = SITE + (f === "index.html" ? "" : f), title = one(f, h, /<title>([^<]+)<\/title>/g, "title"), desc = one(f, h, /<meta name="description" content="([^"]+)"/g, "description");
  if (one(f, h, /<link rel="canonical" href="([^"]+)"/g, "canonical") !== url) bad.push(f + ": canonical is not its own address");
  if (one(f, h, /<meta property="og:url" content="([^"]+)"/g, "og:url") !== url) bad.push(f + ": og:url is not its own address");
  if (!/^https:\/\//.test(one(f, h, /<meta property="og:image" content="([^"]+)"/g, "og:image"))) bad.push(f + ": og:image is not a full address");
  one(f, h, /<meta name="twitter:card" content="([^"]+)"/g, "twitter:card"); if (/noindex/.test(h)) bad.push(f + ": noindex");
  for (const [k, v] of [["title", title], ["desc", desc]]) { if (seen[k].has(v)) bad.push(f + ": same " + k + " as " + seen[k].get(v)); seen[k].set(v, f); }
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) try { const x = JSON.parse(m[1]); if (closed && JSON.stringify(x).includes('"isAccessibleForFree":true')) bad.push(f + ": says the story is free, and the library is closed"); } catch (e) { bad.push(f + ": broken structured data"); }
  for (const m of h.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const u = m[1]; if (/^(https?:|mailto:|data:)/.test(u) || u === "#") continue; links++;
    const [p, hash] = u.replace(/^\.?\//, "").split("#"), file = p.split("?")[0] || (u.startsWith("#") ? f : "index.html");
    if (!fs.existsSync(path.join(R, file))) bad.push(f + ": broken link " + u);
    if (hash && /^t-/.test(hash) && !topic.has(hash.slice(2)) || hash && /^s-/.test(hash) && !sect.has(hash.slice(2))) bad.push(f + ": link to nothing, " + u);
    if (hash && file === "topics.html" && !html.get(file).includes('id="' + hash + '"')) bad.push(f + ": no such place, " + u);
    if (file !== f) into.set(file, (into.get(file) || 0) + 1);
  }
  if (f !== "index.html" && /historyapp-three/.test(h) && !SITE.includes("historyapp-three")) bad.push(f + ": the old address is still in it");
}
for (const f of pages) if (f !== "index.html" && !into.get(f)) bad.push(f + ": nothing links to it");
const map = [...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]), want = new Set(pages.map((f) => SITE + (f === "index.html" ? "" : f)));
if (map.length !== want.size || map.some((u) => !want.has(u))) bad.push("sitemap.xml does not list exactly the pages: " + map.length + " and " + want.size);
if (!read("robots.txt").includes("Sitemap: " + SITE + "sitemap.xml")) bad.push("robots.txt names another sitemap");
if (fs.readdirSync(path.join(R, "t")).length !== T.length || fs.readdirSync(path.join(R, "s")).length !== S.length) bad.push("left-over pages in t/ or s/");
const app = html.get("app.html"), story = html.get("t/" + T[0].id + ".html");
if (store ? !app.includes("Get it on the App Store") || /is coming/.test(app) : !/is coming to the App Store/.test(app)) bad.push("app.html does not match downloadUrl");
if (closed && (!store || story.includes("Read the whole story") || !story.includes("Read the rest in the iPhone app"))) bad.push("story pages do not match the closed library");
if (!closed && !story.includes("Read the whole story")) bad.push("story pages do not match the open library");
JSON.parse(read("vercel.json"));
console.log(pages.length + " pages, " + links + " links, at " + SITE + (closed ? ", library closed" : ", library open") + (store ? ", in the store" : ", not in the store yet"));
if (bad.length) { console.log(bad.slice(0, 40).join("\n") + "\n" + bad.length + " problems"); process.exit(1); }
console.log("All page checks pass.");
