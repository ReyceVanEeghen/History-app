// Every link between our own pages leads somewhere:  node tools/links.mjs
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const R = fileURLToPath(new URL("..", import.meta.url)), w = {}; for (const f of ["topics.js", "sections.js"]) new Function("window", fs.readFileSync(R + f, "utf8"))(w);
const T = new Set(w.TOPICS.map((t) => t.id)), S = new Set(w.SECTIONS.map((s) => s.id)), VIEWS = new Set(["home", "feed", "explore", "saved", "you", ""]), bad = []; let n = 0;
const pages = ["index.html", "app.html", "topics.html", "404.html", "privacy.html", "terms.html", "support.html", ...fs.readdirSync(R + "t").map((f) => "t/" + f)];
for (const p of pages) { const html = fs.readFileSync(R + p, "utf8"), ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  for (const [, u] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) { if (/^(https?:|mailto:|data:|\/\/)/.test(u)) continue; n++;
    const [file, hash = ""] = u.split("#"), f = file.split("?")[0], to = !f ? p : f === "/" || f === "./" ? "index.html" : path.normalize(f.startsWith("/") ? f.slice(1) : path.join(path.dirname(p), f));
    if (!fs.existsSync(R + to)) { bad.push(p + " -> " + u); continue; }
    if (hash && to === "index.html") { const h = decodeURIComponent(hash); if (!(VIEWS.has(h) || ids.has(h) || (h.startsWith("t-") && T.has(h.slice(2))) || (h.startsWith("s-") && S.has(h.slice(2))))) bad.push(p + " -> " + u); }
    else if (hash && to === p && !ids.has(hash)) bad.push(p + " -> " + u); } }
console.log(pages.length + " pages, " + n + " links between them, " + bad.length + " broken"); bad.slice(0, 20).forEach((b) => console.log("  " + b)); process.exit(bad.length ? 1 : 0);
