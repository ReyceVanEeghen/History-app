// For the day the subscription goes on sale. Until then the website is the whole library, free, which would make the
// subscription pointless. This turns the website into a sampler: today's story whole, the first card of every other
// story, and the way to the app. The paid text is then served only by api/stories.mjs, to subscribers.
//   node tools/close-library.mjs          closes it
//   node tools/close-library.mjs --open   puts it back
// Then commit and push. The repository must be private by then too, or the same text can be read there.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const at = (f) => new URL("../" + f, import.meta.url), read = (f) => fs.readFileSync(at(f), "utf8"), open = process.argv.includes("--open");
const PAID = ["topics.js", "words.json", "cases.js"], MARK = "# paid text, see tools/close-library.mjs";
const cfg = read("config.js");
// Closed with no store address, every button would lead to a page that says the app is still coming.
if (!open && !/^  downloadUrl: "https:\/\/apps\.apple\.com\/[^"]*\/?id\d+/m.test(cfg)) throw new Error("Nothing changed. First put the App Store address in downloadUrl in config.js (https://apps.apple.com/app/id...).");
let keep = read(".vercelignore").split("\n").filter((l) => l && l !== MARK && !PAID.includes(l.replace(/^\//, "")));
if (!open) keep = keep.concat(MARK, PAID.map((f) => "/" + f));
fs.writeFileSync(at(".vercelignore"), keep.join("\n") + "\n");
const changed = cfg.replace(/^  samples: (true|false)/m, "  samples: " + !open);
if (!/^  samples: /m.test(cfg)) throw new Error("config.js changed: cannot find samples");
fs.writeFileSync(at("config.js"), changed);
const sw = read("sw.js"), list = open ? '"lib.js", "words.json", ' : '"lib.js", ';
let next = sw.replace(/"lib\.js", (?:"words\.json", )?/, list).replace(/"sections\.js", (?:"cases\.js", )?/, open ? '"sections.js", "cases.js", ' : '"sections.js", ');
next = next.replace(/(hl-shell-v)(\d+)/, (m, a, n) => a + (Number(n) + 1)); // readers' phones drop the old copy, paid text included
if (next === sw) throw new Error("sw.js changed: nothing was swapped");
fs.writeFileSync(at("sw.js"), next);
execFileSync(process.execPath, [fileURLToPath(at("tools/build-pages.mjs"))], { stdio: "inherit" }); // the buttons and claims on the plain pages follow config.js
console.log(open ? "The whole library is on the website again." : "The website is now a sampler. Check it, then commit and push.");
