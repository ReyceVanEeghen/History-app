// Counts the licences of every photograph used on a card and fails on any that a paid app may not use.
//   node tools/licences.mjs
import fs from "node:fs";
const w = {}; for (const f of ["topics.js", "photos.js"]) new Function("window", fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"))(w);
const kinds = new Map(), bad = [], noName = []; let cards = 0; const files = new Set();
const kind = (l) => /^(public domain|pd|no restrictions|cc0)/i.test(l) || /public domain/i.test(l) ? "Public domain, CC0 or no known restrictions" : /cc by-sa/i.test(l) ? "CC BY-SA (name the author, share changes alike)" : /cc by/i.test(l) ? "CC BY (name the author)" : /gfdl|fal|free art/i.test(l) ? "Free Art Licence or GFDL" : /attribution|copyrighted free use|ogl|open government|kogl/i.test(l) ? "Free with credit (government or author's own terms)" : "OTHER: " + l;
for (const t of w.TOPICS) for (const c of t.cards) { cards++; const r = w.PHOTO_DATA[c.photo || c.wiki]; if (!r) { bad.push(t.id + ": no photograph"); continue; }
  const [, file, , , who, lic] = r, k = kind(String(lic || "")); files.add(file); kinds.set(k, (kinds.get(k) || 0) + 1);
  if (!lic || /\bnc\b|\bnd\b|non-?commercial|fair use/i.test(lic)) bad.push(t.id + ": " + file + " (" + lic + ")"); if (!who && !/^Public|CC0|No rest/.test(kind(lic))) noName.push(t.id + ": " + file + " (" + lic + ")"); }
console.log(cards + " cards, " + files.size + " different photographs"); [...kinds].sort((a, b) => b[1] - a[1]).forEach(([k, n]) => console.log(String(n).padStart(6) + "  " + k));
console.log("No author named though the licence asks for one: " + noName.length); noName.slice(0, 40).forEach((x) => console.log("  " + x));
console.log("Not allowed in a paid app: " + bad.length); bad.forEach((x) => console.log("  " + x)); process.exit(bad.length ? 1 : 0);
