// Splits the library for the app.  node tools/build-lib.mjs   (after any change to topics.js or cases.js)
//   lib.js                what every visitor gets: titles, openings, photographs, headlines and the first card of each story
//   words.json            the text of the other five cards. The open website loads it after the first screen is up
//   api/_data/words.json  the same text plus the case files, read only by api/stories.mjs, which hands it to subscribers
import fs from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
const R = fileURLToPath(new URL("..", import.meta.url)), w = {};
for (const f of ["topics.js", "cases.js"]) new Function("window", fs.readFileSync(R + f, "utf8"))(w);
const words = {};
const lib = w.TOPICS.map((t) => { words[t.id] = t.cards.slice(1).map((c) => [c.top, c.bottom]); return { ...t, cards: t.cards.map((c, i) => { if (!i) return c; const { top, bottom, ...rest } = c; return rest; }) }; });
const v = createHash("sha256").update(JSON.stringify([words, w.CASES])).digest("hex").slice(0, 12);
fs.writeFileSync(R + "lib.js", "// Made by tools/build-lib.mjs from topics.js. Do not edit.\nwindow.ERA_GROUPS = " + JSON.stringify(w.ERA_GROUPS) + ";\nwindow.TOPICS = [\n" + lib.map((t) => JSON.stringify(t)).join(",\n") + "\n];\n" + (w.APP_NAME ? "window.APP_NAME = " + JSON.stringify(w.APP_NAME) + ";\n" : ""));
fs.writeFileSync(R + "words.json", JSON.stringify({ v, words }));
fs.mkdirSync(R + "api/_data", { recursive: true });
fs.writeFileSync(R + "api/_data/words.json", JSON.stringify({ v, order: w.TOPICS.map((t) => t.id), words, cases: w.CASES, checked: w.CASES_CHECKED }));
console.log(lib.length + " stories, version " + v + ": lib.js " + Math.round(fs.statSync(R + "lib.js").size / 1024) + " KB, words.json " + Math.round(fs.statSync(R + "words.json").size / 1024) + " KB");
