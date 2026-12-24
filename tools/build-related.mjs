// Works out, for every topic, the three topics closest to it, and writes related.js.
// Closeness is the rare words two topics share (names count most), with a little extra for the same era or kind of story.
// Run after changing topics.js: node tools/build-related.mjs
import fs from "node:fs";
const R = new URL("../", import.meta.url), w = {};
new Function("window", fs.readFileSync(new URL("topics.js", R), "utf8"))(w);
const T = w.TOPICS, plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const SKIP = new Set("john johann ludwig william george charles henry james robert thomas mary elizabeth louis frederick joseph edward richard david paul peter albert francis arthur walter samuel michael anne anna jean marie karl hans franz friedrich wilhelm heinrich maria jack harry frank benjamin daniel jame charle loui ann antonio pierre philip hugh martin stephen simon andrew matthew luke mark margaret catherine alfred ernest harold victor otto emma alice jane helen black white green gold silver great little north south east west first last secret true false odd strange famous legend real behind changed forgotten lost known wonder said like used street house river mountain island sea lake world war battle king queen emperor prince princess president general captain lord lady saint society museum national history disease system effect theory black red blue dark night light".split(" "));
const bags = T.map((t) => {
  const b = new Map(), add = (s, k) => (plain(s).match(/[A-Za-z][A-Za-z'’-]{3,}/g) || []).forEach((x) => { const z = x.toLowerCase().replace(/['’]s$/, "").replace(/s$/, ""); if (SKIP.has(z) || SKIP.has(z + "s")) return; b.set(z, Math.max(b.get(z) || 0, /^[A-Z]/.test(x) ? k * 1.6 : k * 0.3)); });
  add(t.title, 2.2); add(t.intro, 1); t.cards.forEach((c) => { add(c.wiki, 1.6); add(c.title, 1); add(c.top + " " + c.bottom, 0.7); });
  return b;
});
const df = new Map(); bags.forEach((b) => b.forEach((_, k) => df.set(k, (df.get(k) || 0) + 1)));
const post = new Map(); bags.forEach((b, i) => b.forEach((v, k) => { const n = df.get(k); if (n < 2 || n > 60) return; if (!post.has(k)) post.set(k, []); post.get(k).push([i, v]); }));
const norm = bags.map((b) => Math.sqrt([...b].reduce((s, [k, v]) => { const n = df.get(k); return n < 2 || n > 60 ? s : s + (v * Math.log(1500 / n)) ** 2; }, 0)) || 1);
const out = {}, used = new Map();
T.forEach((t, i) => {
  const s = new Map();
  bags[i].forEach((v, k) => { const p = post.get(k); if (!p) return; const g = Math.log(1500 / Math.max(6, df.get(k))) ** 2; // a word must be the subject of one of the two, not a chance mention in both
    p.forEach(([j, u]) => { if (j !== i && (v > 1.5 || u > 1.5)) s.set(j, (s.get(j) || 0) + v * u * g); }); });
  const list = [...s].map(([j, x]) => [j, x / norm[i] / norm[j] + (T[j].era === t.era && t.era !== "Across the ages" ? 0.12 : 0) + (T[j].theme === t.theme ? 0.06 : 0) - 0.006 * (used.get(j) || 0)]).sort((a, b) => b[1] - a[1]).slice(0, 3);
  list.forEach(([j]) => used.set(j, (used.get(j) || 0) + 1));
  out[t.id] = list.map(([j]) => T[j].id);
});
fs.writeFileSync(new URL("related.js", R), "// Made by tools/build-related.mjs. The topics closest to each topic.\nwindow.RELATED = " + JSON.stringify(out).replace(/\],/g, "],\n") + ";\n");
const never = T.filter((t) => ![...used.keys()].some((j) => T[j].id === t.id)).length;
console.log(Object.keys(out).length + " topics linked, " + never + " never suggested, " + Object.values(out).filter((x) => x.length < 3).length + " with fewer than three");
if (process.argv[2]) { const by = new Map(T.map((t) => [t.id, t.title])); for (let i = 7; i < T.length; i += 37) console.log(T[i].title + "  ->  " + out[T[i].id].map((x) => by.get(x)).join(" | ")); }
