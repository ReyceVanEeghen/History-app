// Checks the whole library.  node tools/check.mjs   (add --allow-missing-photos while pictures are still being chosen)
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), w = {}, bad = [], soft = process.argv.includes("--allow-missing-photos");
for (const f of ["topics.js", "quiz.js", "photos.js", "related.js"]) new Function("window", fs.readFileSync(path.join(root, f), "utf8"))(w);
const T = w.TOPICS, Q = w.QUIZ, P = w.PHOTO_DATA, ids = new Set(), titles = new Set(), arts = new Set(), heads = new Map(), eras = new Set(w.ERA_GROUPS.flatMap((g) => g.eras)), missing = [];
const FREE = /^(cc|public domain|pd|no restrictions|gfdl|fal|copyrighted free use|attribution|ogl|kogl|godl|gpl|lgpl|mit|open government)/i;
for (const t of T) {
  if (ids.has(t.id)) bad.push("two topics with id " + t.id); ids.add(t.id);
  if (titles.has(t.title.toLowerCase())) bad.push("two topics called " + t.title); titles.add(t.title.toLowerCase());
  if (!eras.has(t.era)) bad.push(t.id + ": era not in a group: " + t.era);
  if (!t.theme || !t.intro) bad.push(t.id + ": no theme or intro");
  if (t.title.length > 48) bad.push(t.id + ": title too long");
  if (t.cards.length !== 6) bad.push(t.id + ": " + t.cards.length + " cards");
  const q = Q[t.id]; if (!q || q.length !== 4 || new Set(q.slice(1)).size !== 3 || q.some((x) => !x)) bad.push(t.id + ": quiz question missing or broken");
  t.cards.forEach((c, i) => {
    const at = t.id + " card " + (i + 1), len = (c.top + c.bottom).length, p = P[c.photo || c.wiki];
    if (arts.has(c.wiki)) bad.push(at + ": article used twice: " + c.wiki); arts.add(c.wiki);
    if (heads.has(c.title.toLowerCase())) bad.push(at + ": same headline as " + heads.get(c.title.toLowerCase())); heads.set(c.title.toLowerCase(), at);
    if (!c.title || !c.top || !c.bottom) bad.push(at + ": empty text"); if (len > 430) bad.push(at + ": text too long, " + len);
    if (!p) return missing.push(at + ": " + (c.photo || c.wiki));
    if (createHash("md5").update(p[1]).digest("hex").slice(0, 2) !== p[0]) bad.push(at + ": photo folder does not match its name");
    if (!FREE.test(p[5])) bad.push(at + ": photo licence is not free: " + p[5]);
    if (p[5].length > 40) bad.push(at + ": licence text looks broken: " + p[5].slice(0, 40)); if (/^(cc by|gfdl|fal|attribution)/i.test(p[5]) && !p[4]) bad.push(at + ": this licence needs the author's name");
    if (!(p[2] >= 250 && p[3] > 0)) bad.push(at + ": photo size");
  });
}
Object.keys(Q).forEach((k) => ids.has(k) || bad.push("question for a topic that does not exist: " + k));
T.forEach((t) => { const near = (w.RELATED || {})[t.id]; if (!near || near.length !== 3 || near.some((x) => !ids.has(x) || x === t.id)) bad.push(t.id + ": related topics missing or broken, run tools/build-related.mjs"); });
if (missing.length && !soft) bad.push(...missing.map((m) => "no saved photo, " + m));
console.log(T.length + " topics, " + T.reduce((n, t) => n + t.cards.length, 0) + " cards, " + Object.keys(Q).length + " questions, " + missing.length + " cards without a saved photo");
if (bad.length) { console.log(bad.slice(0, 80).join("\n")); process.exit(1); }
console.log("All checks pass.");
