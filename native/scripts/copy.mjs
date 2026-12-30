// Copies the app's files from the folder above into native/www, which is what gets packed into the phone app.
// The website's offline worker is left out: inside the app the files are already on the phone.
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, "..", ".."), out = join(here, "..", "www");
const files = ["index.html", "styles.css", "app.js", "music.js", "lib.js", "photos.js", "quiz.js", "related.js", "sections.js", "config.js", "legal.js", "privacy.html", "terms.html", "support.html", "support.js"];

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of files) cpSync(join(root, f), join(out, f));
cpSync(join(root, "assets"), join(out, "assets"), { recursive: true, filter: (f) => !f.includes(join("assets", "app")) });
// The phone app has settings of its own (native/app-config.json): the subscription is on, and stories come from the server.
const set = JSON.parse(readFileSync(join(here, "..", "app-config.json"), "utf8"));
if (process.env.HL_YEARLY) set.yearlyPlan = "historylane_yearly"; // only for the test build that proves the yearly plan
writeFileSync(join(out, "config.js"), readFileSync(join(root, "config.js"), "utf8") + "Object.assign(window.HL_CONFIG, " + JSON.stringify(set) + ");\n");

// The app has no browser bar and is not "installed" from a web page, so the web-app manifest link is dropped.
const page = join(out, "index.html");
// Capacitor's bridge script and the list of phone features go in ahead of the app's own scripts.
cpSync(join(here, "..", "node_modules", "@capacitor", "core", "dist", "capacitor.js"), join(out, "capacitor.js"));
cpSync(join(here, "plugins.js"), join(out, "plugins.js"));
const mark = '<script src="config.js" defer>';
const html = readFileSync(page, "utf8").replace(/^<link rel="manifest".*\n/m, "").replace(mark, '<script src="capacitor.js" defer></script>\n<script src="plugins.js" defer></script>\n' + mark);
if (!html.includes("plugins.js")) throw new Error("index.html changed: could not add the phone scripts");
writeFileSync(page, html);

// The home-screen widget reads a small list: each topic's name and the headline of its first card.
const sandbox = { window: {} };
new Function("window", readFileSync(join(root, "topics.js"), "utf8"))(sandbox.window);
// They are written in the order the days go through them, the same walk as pickDaily() in app.js, so the widget and the app agree.
const T = sandbox.window.TOPICS || [], n = T.length, gcd = (a, b) => (b ? gcd(b, a % b) : a); let step = Math.max(1, Math.round(n * 0.382)); while (gcd(step, n) !== 1) step++;
const list = T.map((_, d) => T[(d * step) % n]).map((t) => ({ id: t.id, title: t.title, fact: (t.cards[0] && t.cards[0].title) || t.title }));
if (!list.length) throw new Error("topics.js gave no topics for the widget");
writeFileSync(join(here, "..", "widget", "topics.json"), JSON.stringify(list, null, 1) + "\n");
console.log("Copied the app to native/www and " + list.length + " topics to the widget");
