// For the day History Lane gets its own address. Changes every place the web address is written, sends visitors of the
// old address to the new one, and makes the pages again. Buy the domain and see it working in Vercel first.
//   node tools/set-domain.mjs example.app               switches, with a temporary redirect (307) that is easy to undo
//   node tools/set-domain.mjs example.app --permanent   the same with a permanent redirect (308), once it has run well for a week
//   node tools/set-domain.mjs --undo                        back to the vercel.app address
// Then run node tools/tests/pages.mjs, commit and push. Old links to stories keep working: the redirect keeps the page.
// /api/ is never redirected: a phone app built with the old address asks there with its subscriber id, and browsers drop
// that id when a redirect leads to another site, so subscribers would be locked out.
import fs from "node:fs"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const OLD = "historyapp-three.vercel.app", args = process.argv.slice(2), undo = args.includes("--undo"), to = undo ? OLD : args.find((a) => !a.startsWith("--"));
if (!to || !/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(to)) throw new Error("Give the new address without https://, for example: node tools/set-domain.mjs example.app");
const at = (f) => new URL("../" + f, import.meta.url), read = (f) => fs.readFileSync(at(f), "utf8");
const from = new URL(/^  siteUrl: "([^"]+)"/m.exec(read("config.js"))[1]).host;
for (const f of ["config.js", "index.html", "support.html", "privacy.html", "terms.html", "native/app-config.json", "tools/tests/gate.mjs"]) {
  const s = read(f); if (!s.includes("https://" + from + "/")) throw new Error(f + ": the address https://" + from + "/ is not there");
  fs.writeFileSync(at(f), s.replaceAll("https://" + from + "/", "https://" + to + "/"));
}
// One line in vercel.json, so the file keeps its shape.
const line = /\n    \{ "source": "\/:path\(\(\?!api\/[^\n]*/, v = read("vercel.json").replace(line, ""), mark = '"redirects": [';
if (!v.includes(mark)) throw new Error("vercel.json changed: no list of redirects");
const rule = `\n    { "source": "/:path((?!api/|sw\\\\.js).*)", "has": [{ "type": "host", "value": "${OLD.replaceAll(".", "\\\\.")}" }], "destination": "https://${to}/:path", "permanent": ${args.includes("--permanent")} },`;
const next = undo ? v : v.replace(mark, () => mark + rule); JSON.parse(next); fs.writeFileSync(at("vercel.json"), next);
execFileSync(process.execPath, [fileURLToPath(at("tools/build-pages.mjs"))], { stdio: "inherit" });
console.log("The address is now https://" + to + "/. Check with node tools/tests/pages.mjs, then commit and push.");
