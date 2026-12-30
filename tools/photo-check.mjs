// Asks Wikimedia Commons about every photograph in photos.js: is it still there, is anybody asking for it to be deleted,
// does it still carry the licence we show, and is its source or US copyright in doubt?  node tools/photo-check.mjs
// Commons deletes files without telling anybody, and a card then shows an empty tile. Run it before every release.
// Needs a connection. About 190 slow requests, some minutes. Fails (exit 1) on a missing file, a deletion request or a changed licence.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const load = (f, w = {}) => (new Function("window", fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"))(w), w);
export const RISK = [
  ["deletion asked", /^Deletion requests /i, true],
  ["source or licence not reviewed", /^(Files in need of review|License review needed|Images from Unsplash \(review|Items with disputed copyright|Images deleted from Flickr)/i, false],
  ["may be in copyright in the US", /^(Works (possibly )?copyrighted in the U\.S|Freedom of panorama works possibly|Public domain depictions of non-free)/i, false]
];
const norm = (s) => String(s || "").toLowerCase().replace(/<[^>]*>/g, " ").replace(/&[a-z#0-9]+;/g, " ").replace(/[^\p{L}\p{N}.]+/gu, " ").trim();
export function judge(file, licence, page) { // page: { missing } or { licence, cats }
  if (!page || page.missing) return [["not on Commons any more", true]];
  const out = RISK.filter(([, re]) => page.cats.some((c) => re.test(c))).map(([what, , stop]) => [what, stop]);
  if (norm(page.licence) !== norm(licence)) out.push(["licence is now " + (page.licence || "none") + ", we show " + licence, true]);
  return out;
}
export async function look(files, get) {
  const all = new Map(), nap = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < files.length; i += 50) {
    const group = files.slice(i, i + 50); let more = {}; const from = new Map();
    do {
      const d = await get({ action: "query", format: "json", formatversion: "2", redirects: "1", maxlag: "5", prop: "imageinfo|categories", cllimit: "max", iiprop: "extmetadata", iiextmetadatafilter: "LicenseShortName", titles: group.map((f) => "File:" + f.replace(/_/g, " ")).join("|"), ...more });
      for (const n of [...(d.query.normalized || []), ...(d.query.redirects || [])]) from.set(n.to, from.get(n.from) || n.from);
      for (const p of d.query.pages) {
        const key = (from.get(p.title) || p.title).replace(/^File:/, "").replace(/ /g, "_"), e = all.get(key) || { cats: [] };
        if (p.missing) e.missing = true;
        if (p.imageinfo) e.licence = ((p.imageinfo[0].extmetadata || {}).LicenseShortName || {}).value || "";
        (p.categories || []).forEach((c) => e.cats.push(c.title.replace(/^Category:/, ""))); all.set(key, e);
      }
      more = d.continue || null;
    } while (more);
    if (files.length > 50) await nap(300);
  }
  return all;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const w = load("photos.js", load("topics.js")), where = new Map(), rows = new Map();
  for (const t of w.TOPICS) t.cards.forEach((c, i) => { const r = w.PHOTO_DATA[c.photo || c.wiki]; rows.set(r[1], r); where.set(r[1], [...(where.get(r[1]) || []), t.id + " card " + (i + 1)]); });
  const get = async (q) => { for (let n = 0; n < 6; n++) { const r = await fetch("https://commons.wikimedia.org/w/api.php?" + new URLSearchParams(q), { headers: { "User-Agent": "HistoryLaneBuild/1.0 (photo check)" } }).catch(() => null), d = r && r.ok ? await r.json() : null; if (d && d.query) return d; await new Promise((s) => setTimeout(s, 5000 * (n + 1))); } throw new Error("Commons does not answer"); };
  const live = await look([...rows.keys()], get); let stop = 0, note = 0;
  for (const [f, r] of rows) for (const [what, hard] of judge(f, r[5], live.get(f))) { hard ? stop++ : note++; console.log((hard ? "FIX   " : "look  ") + where.get(f).join(", ") + ": " + what + "  " + f); }
  console.log(rows.size + " photographs asked about, " + stop + " to fix, " + note + " to look at"); process.exit(stop ? 1 : 0);
}
