// The numbers to quote, counted from the files themselves:  node tools/count.mjs
import fs from "node:fs";
const w = {}, load = (f) => new Function("window", fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"))(w);
["topics.js", "photos.js", "sections.js", "quiz.js", "cases.js", "config.js"].forEach(load);
const T = w.TOPICS, C = T.flatMap((t) => t.cards), S = w.SECTIONS, Q = Object.values(w).find((v) => v && typeof v === "object" && !Array.isArray(v) && T.every((t) => v[t.id] && (v[t.id].q || Array.isArray(v[t.id])))) || {};
const syl = (x) => { x = x.toLowerCase().replace(/[^a-z]/g, ""); if (!x) return 0; const m = x.replace(/e$/, "").match(/[aeiouy]+/g); return Math.max(1, m ? m.length : 1); };
const grade = (s) => { const n = Math.max(1, (s.match(/[.!?](\s|$)/g) || []).length), words = s.split(/\s+/).filter(Boolean); return 0.39 * words.length / n + 11.8 * words.reduce((a, x) => a + syl(x), 0) / words.length - 15.59; };
const g = C.map((c) => grade(c.top + " " + c.bottom)), dup = (l) => l.length - new Set(l).size;
const homes = {}; T.forEach((t) => { homes[w.SECTION_OF[t.id]] = (homes[w.SECTION_OF[t.id]] || 0) + 1; });
console.log(`stories ${T.length}, cards ${C.length}, questions ${Object.keys(Q).filter((id) => T.some((t) => t.id === id)).length}`);
console.log(`sections ${S.length}, smallest ${Math.min(...S.map((s) => s.ids.length))} stories, in ${new Set(S.map((s) => s.group)).size} groups; stories with no section ${T.filter((t) => !w.SECTION_OF[t.id]).length}`);
const cs = T.filter((t) => t.status); console.log(`case stories ${cs.length}, case files ${Object.keys(w.CASES).length}, both ${cs.filter((t) => w.CASES[t.id]).length}, warnings ${cs.filter((t) => t.warn).length}`);
const per = {}; cs.forEach((t) => (per[t.theme] = (per[t.theme] || 0) + 1)); console.log("case themes " + JSON.stringify(per));
console.log(`repeated ids ${dup(T.map((t) => t.id))}, titles ${dup(T.map((t) => t.title.toLowerCase()))}, card headlines ${dup(C.map((c) => c.title.toLowerCase()))}, card texts ${dup(C.map((c) => c.top))}`);
console.log(`reading grade average ${(g.reduce((a, b) => a + b) / g.length).toFixed(2)}, over 7: ${g.filter((x) => x > 7).length}, over 8: ${g.filter((x) => x > 8).length}, over 10: ${g.filter((x) => x > 10).length}`);
console.log(`story pages ${fs.readdirSync(new URL("../t", import.meta.url)).length}`);
