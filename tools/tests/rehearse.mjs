// Rehearses the two big website days on a copy, so nothing here changes: the move to an own address, and launch day.
//   node tools/tests/rehearse.mjs
// Run it after every merge until launch. It fails if any step fails, or if undoing the move does not give back the same files.
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { execFileSync, spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const R = fileURLToPath(new URL("../..", import.meta.url)), D = fs.mkdtempSync(path.join(os.tmpdir(), "rehearse-")), bad = [];
const files = execFileSync("git", ["ls-files", "-z"], { cwd: R, maxBuffer: 1 << 28 }).toString().split("\0").filter((f) => f && !f.startsWith("native/ios/") && fs.existsSync(path.join(R, f)));
for (const f of files) { fs.mkdirSync(path.join(D, path.dirname(f)), { recursive: true }); fs.copyFileSync(path.join(R, f), path.join(D, f)); }
const read = (f) => fs.readFileSync(path.join(D, f), "utf8"), snap = () => new Map(files.map((f) => [f, fs.existsSync(path.join(D, f)) ? fs.readFileSync(path.join(D, f)).toString("base64") : null]));
const differ = (a, b) => [...a].filter(([f, x]) => b.get(f) !== x).map(([f]) => f), back = (from, ...f) => f.forEach((x) => fs.writeFileSync(path.join(D, x), Buffer.from(from.get(x), "base64")));
const run = (...a) => { const r = spawnSync(process.execPath, a, { cwd: D, encoding: "utf8", maxBuffer: 1 << 28 }); return { ok: r.status === 0, out: (r.stdout + r.stderr).trim() }; };
const ok = (what, yes, more = "") => { console.log((yes ? "PASS " : "FAIL ") + what + (yes || !more.length ? "" : ": " + String(more).slice(0, 300))); if (!yes) bad.push(what); };
const pages = (when) => { const r = run("tools/tests/pages.mjs"); ok("every page and link, " + when, r.ok, r.out); };

const zero = snap(), HOST = "example.app", OLD = "historyapp-three.vercel.app", STORE = "https://apps.apple.com/app/id1234567890";
ok("the made pages match their sources", run("tools/build-pages.mjs").ok && !differ(zero, snap()).length, differ(zero, snap()).slice(0, 5)); pages("today");

let r = run("tools/set-domain.mjs", HOST); ok("the address can be changed", r.ok, r.out); pages("at the new address");
const left = ["config.js", "index.html", "app.html", "topics.html", "support.html", "privacy.html", "terms.html", "sitemap.xml", "robots.txt", "native/app-config.json"].filter((f) => read(f).includes(OLD));
ok("the old address is gone from pages, sitemap and the phone app's settings", !left.length, left);
const rule = JSON.parse(read("vercel.json")).redirects[0], path1 = /^\/:path\((.*)\)$/.exec(rule.source), goes = (p) => new RegExp("^/(?:" + path1[1] + ")$").test(p), host = new RegExp("^(?:" + rule.has[0].value + ")$");
ok("old links move to the same page, and only from the old address", rule.destination === "https://" + HOST + "/:path" && host.test(OLD) && !host.test(HOST) && ["/", "/app", "/t/spartacus.html", "/privacy.html"].every(goes));
ok("phones with an older app keep getting stories from the old address", !goes("/api/stories") && !goes("/sw.js"));
const moved = snap();

r = run("tools/close-library.mjs"); ok("the library refuses to close without a store address, and changes nothing", !r.ok && /downloadUrl/.test(r.out) && !differ(moved, snap()).length, r.out);
fs.writeFileSync(path.join(D, "config.js"), read("config.js").replace(/downloadUrl: "[^"]*"/, 'downloadUrl: "' + STORE + '"'));
r = run("tools/close-library.mjs"); ok("the library closes", r.ok, r.out); pages("with the library closed");
ok("the paid text stays off the website and out of the offline copy", ["/topics.js", "/words.json", "/cases.js"].every((f) => read(".vercelignore").split("\n").includes(f)) && !/"words\.json"|"cases\.js"/.test(/FILES = \[[^\]]*\]/.exec(read("sw.js"))?.[0] ?? '"words.json"'));
ok("app, story and section pages lead to the App Store", ["app.html", "s/rome.html", "t/spartacus.html"].every((f) => read(f).includes(STORE)));
ok("Help and Terms know there is a subscription", /CFG\.samples === true/.test(read("legal.js")) && /samples: true/.test(read("config.js")));
r = run("tools/close-library.mjs", "--open"); ok("the library opens again", r.ok && /samples: false/.test(read("config.js")) && !read(".vercelignore").includes("/topics.js") && read("sw.js").includes('"words.json"'), r.out); pages("open again, with the store button");

back(moved, "config.js", "sw.js", ".vercelignore"); r = run("tools/set-domain.mjs", "--undo"); const d = differ(zero, snap());
ok("undoing the move gives back exactly today's files", r.ok && !d.length, d.slice(0, 8));
fs.rmSync(D, { recursive: true, force: true });
console.log(bad.length ? bad.length + " steps failed" : "Rehearsal passed at " + execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: R }).toString().trim() + ", " + new Date().toISOString().slice(0, 16) + " UTC"); process.exitCode = bad.length ? 1 : 0;
