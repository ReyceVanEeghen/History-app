// The lock, tested end to end with no real money: node tools/tests/gate.mjs
// A stand-in RevenueCat answers the server, and a pretend phone runs the app in a browser against the server.
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url"; import { gunzipSync } from "node:zlib";
const R = fileURLToPath(new URL("../..", import.meta.url));
let subs = { "$RCAnonymousID:payer0001": "in", "$RCAnonymousID:lapsed001": "out", "$RCAnonymousID:grace0001": "grace" }, down = false; const real = globalThis.fetch;
globalThis.fetch = async (u, o) => { if (!String(u).startsWith("https://api.revenuecat.com/")) return real(u, o);
  if (down) throw new Error("down"); if (o.headers.Authorization !== "Bearer sk_test_not_real") return { ok: false, status: 401 };
  const s = subs[decodeURIComponent(String(u).split("/").pop())], d = (n) => new Date(Date.now() + n * 864e5).toISOString();
  return { ok: true, json: async () => ({ subscriber: { entitlements: s ? { member: { expires_date: d(s === "in" ? 5 : -2), grace_period_expires_date: s === "grace" ? d(3) : null } } : {} } }) }; };
const { default: api, storyOf } = await import("../../api/stories.mjs");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg" };
const www = path.join(R, "native/www");
const server = http.createServer((q, s) => { const u = new URL(q.url, "http://x"); if (u.pathname === "/api/stories") return api(q, s);
  const f = path.join(www, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname)); if (!f.startsWith(www) || !fs.existsSync(f)) { s.statusCode = 404; return s.end(); }
  s.setHeader("Content-Type", TYPES[path.extname(f)] || "text/plain"); let b = fs.readFileSync(f); if (f.endsWith("config.js")) b = Buffer.from(b.toString().replace("https://historyapp-three.vercel.app/api/stories", "/api/stories")); if (f.endsWith("config.js") && /yearly/.test(q.headers.referer || "")) b = Buffer.concat([b, Buffer.from("\nwindow.HL_CONFIG.yearlyPlan = \"historylane_yearly\";")]); s.end(b); }).listen(8770);
let pass = 0, fail = 0; const t = (n, ok, more = "") => { ok ? pass++ : fail++; console.log(ok ? "PASS" : "FAIL", n, ok ? "" : more); };
const get = async (p, id) => { const r = await real("http://localhost:8770" + p, { headers: id ? { Authorization: "Bearer " + id } : {} }); const b = await r.text(); let j = {}; try { j = JSON.parse(b); } catch (e) {} return { s: r.status, j, n: b.length }; };
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), total = JSON.parse(fs.readFileSync(R + "words.json")).words;
let r = await get("/api/stories"); t("no id: refused", r.s === 401);
r = await get("/api/stories", "$RCAnonymousID:payer0001"); t("no secret on the server: refused", r.s === 503);
process.env.RC_SECRET_KEY = "sk_test_not_real";
r = await get("/api/stories", "$RCAnonymousID:payer0001"); t("subscriber: whole library", r.s === 200 && Object.keys(r.j.words).length === Object.keys(total).length && Object.keys(r.j.cases).length === 80, r.s);
const v = r.j.v; r = await get("/api/stories?v=" + v, "$RCAnonymousID:payer0001"); t("subscriber with the newest copy: nothing sent again", r.j.same && r.n < 60);
r = await get("/api/stories", "$RCAnonymousID:lapsed001"); t("lapsed: refused", r.s === 402 && !r.j.words);
r = await get("/api/stories", "$RCAnonymousID:grace0001"); t("billing grace period: still in", r.s === 200);
r = await get("/api/stories", "$RCAnonymousID:nobody001"); t("never subscribed: refused", r.s === 402);
down = true; r = await get("/api/stories", "$RCAnonymousID:payer0001"); t("RevenueCat down: refused, try again", r.s === 502); down = false;
for (const [n, ok] of [[-1, 1], [0, 1], [1, 1], [-3, 0], [3, 0], [40, 0]]) { r = await get("/api/stories?day=" + day(n)); t("free story, day " + n, ok ? r.s === 200 && Object.keys(r.j.words).length === 1 : r.s === 403 && !r.j.words, r.s); }
for (const bad of ["", "x", "2026-02-31", "2026-13-01", "../words"]) { r = await get("/api/stories?day=" + encodeURIComponent(bad)); t("bad day '" + bad + "'", r.s === 400, r.s); }
const lib = {}; new Function("window", fs.readFileSync(www + "/lib.js", "utf8"))(lib); t("the app's own files hold no paid text", lib.TOPICS.every((x) => x.cards.slice(1).every((c) => !("top" in c) && !("bottom" in c))) && !fs.existsSync(www + "/words.json") && !fs.existsSync(www + "/cases.js") && !fs.existsSync(www + "/topics.js"));
fs.writeFileSync("/tmp/gate_day.txt", storyOf(Math.round((Date.UTC(...((d) => [d.getFullYear(), d.getMonth(), d.getDate()])(new Date())) - Date.UTC(2026, 0, 1)) / 864e5)));
// The website on the day the subscription goes on sale (tools/close-library.mjs): a sampler, with the paid files gone.
const closed = http.createServer((q, s) => { const u = new URL(q.url, "http://x"), n = u.pathname; if (n === "/api/stories") return api(q, s);
  const f = path.join(R, n === "/" ? "index.html" : decodeURIComponent(n)); if (/^\/(topics\.js|words\.json|cases\.js)$/.test(n) || !f.startsWith(R) || !fs.existsSync(f)) { s.statusCode = 404; return s.end(); }
  s.setHeader("Content-Type", TYPES[path.extname(f)] || "text/plain"); let b = fs.readFileSync(f); if (n === "/config.js") b = Buffer.from(b.toString().replace(/^  samples: false/m, "  samples: true")); s.end(b); }).listen(8771);
const { spawn } = await import("node:child_process"); const py = spawn("python3", [R + "tools/tests/gate.py"], { stdio: ["ignore", "pipe", "inherit"] }); let out = ""; py.stdout.on("data", (x) => (out += x));
await new Promise((ok) => py.on("close", ok)); process.stdout.write(out); pass += (out.match(/^PASS/gm) || []).length; fail += (out.match(/^FAIL/gm) || []).length;
console.log(pass + " of " + (pass + fail) + " pass"); server.close(); closed.close(); process.exit(fail ? 1 : 0);
