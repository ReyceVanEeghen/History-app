// History Lane: the words of the stories, handed out by the server.
//   GET /api/stories?day=2026-12-30     today's free story, for anyone. Only yesterday, today and tomorrow by the
//                                       server's own clock are answered, which covers every time zone and nothing else.
//   GET /api/stories                    the whole library, for subscribers. The app sends its RevenueCat id as
//       Authorization: Bearer <id>      and the server asks RevenueCat whether that person's subscription is running.
// It fails closed: with no secret set, no answer from RevenueCat, or no subscription, nothing paid for leaves here.
// Set in Vercel, never in a file: RC_SECRET_KEY (RevenueCat secret key, version V1: this asks its REST API v1), RC_ENTITLEMENT ("member").
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const DATA = JSON.parse(readFileSync(new URL("./_data/words.json", import.meta.url), "utf8"));
const DAY = 864e5, START = Date.UTC(2026, 0, 1);
let packed = null; // made once per server, on the first subscriber

// The same walk through the library as pickDaily() in app.js.
export function storyOf(day, order = DATA.order) {
  const n = order.length, gcd = (a, b) => (b ? gcd(b, a % b) : a); let step = Math.max(1, Math.round(n * 0.382)); while (gcd(step, n) !== 1) step++;
  return order[(((day * step) % n) + n) % n];
}
const say = (res, code, body, cache) => { res.statusCode = code; res.setHeader("Content-Type", "application/json; charset=utf-8"); res.setHeader("Cache-Control", cache || "no-store"); res.end(JSON.stringify(body)); };

export async function active(id, env = process.env, get = fetch) {
  const r = await get("https://api.revenuecat.com/v1/subscribers/" + encodeURIComponent(id), { headers: { Authorization: "Bearer " + env.RC_SECRET_KEY, "Content-Type": "application/json" }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error("RevenueCat " + r.status);
  const e = ((await r.json()).subscriber || {}).entitlements?.[env.RC_ENTITLEMENT || "member"];
  if (!e) return false;
  if (e.expires_date === null) return true;
  const until = Math.max(Date.parse(e.expires_date) || 0, Date.parse(e.grace_period_expires_date) || 0);
  return until > Date.now();
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*"); // no cookies are used, so any page may ask; what it gets depends only on the key it holds
  res.setHeader("Access-Control-Allow-Headers", "Authorization"); res.setHeader("Vary", "Authorization");
  if (req.method === "OPTIONS") { res.statusCode = 204; res.setHeader("Access-Control-Max-Age", "86400"); return res.end(); }
  if (req.method !== "GET") return say(res, 405, { error: "method" });
  const q = new URL(req.url, "http://x").searchParams, day = q.get("day");
  if (day !== null) {
    const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(day), at = m ? Date.UTC(+m[1], m[2] - 1, +m[3]) : NaN, today = Math.floor(Date.now() / DAY) * DAY;
    if (!m || new Date(at).toISOString().slice(0, 10) !== day) return say(res, 400, { error: "day" });
    if (Math.abs(at - today) > DAY) return say(res, 403, { error: "not today" });
    const id = storyOf(Math.round((at - START) / DAY));
    return say(res, 200, { id, words: { [id]: DATA.words[id] }, cases: DATA.cases[id] ? { [id]: DATA.cases[id] } : {}, checked: DATA.checked }, "public, max-age=300, s-maxage=3600");
  }
  const id = (/^Bearer ([\x21-\x7e]{8,200})$/.exec(req.headers.authorization || "") || [])[1];
  if (!id) return say(res, 401, { error: "subscribers only" });
  if (!process.env.RC_SECRET_KEY) return say(res, 503, { error: "not set up" });
  let ok; try { ok = await active(id); } catch (e) { return say(res, 502, { error: "try again" }); }
  if (!ok) return say(res, 402, { error: "no subscription" });
  if (q.get("v") === DATA.v) return say(res, 200, { v: DATA.v, same: true });
  packed = packed || gzipSync(JSON.stringify({ v: DATA.v, words: DATA.words, cases: DATA.cases, checked: DATA.checked }), { level: 9 });
  res.statusCode = 200; res.setHeader("Content-Type", "application/json; charset=utf-8"); res.setHeader("Content-Encoding", "gzip"); res.setHeader("Cache-Control", "private, no-store"); res.end(packed);
}
