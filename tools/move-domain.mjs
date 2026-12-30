// Moves History Lane to its own web address. Run it only after the address is bought and shows "Valid" in Vercel.
//   node tools/move-domain.mjs historylane.app              the site calls itself by the new address; the old one keeps working
//   node tools/move-domain.mjs historylane.app --redirect   a week later: visitors to the old address are sent to the new one
// Then: sh tools/build.sh, look at it, commit, push. The old address keeps answering /api/ for good, because phones that
// have not updated ask there, and a redirect would drop the key that proves a subscription.
import fs from "node:fs";
const OLD = "historyapp-three.vercel.app", host = process.argv[2] || "", at = (f) => new URL("../" + f, import.meta.url);
if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host)) { console.error("Say which address: node tools/move-domain.mjs historylane.app"); process.exit(1); }
if (process.argv.includes("--redirect")) {
  const v = JSON.parse(fs.readFileSync(at("vercel.json"), "utf8"));
  if (!fs.readFileSync(at("config.js"), "utf8").includes("https://" + host + "/")) throw new Error("Move the site first, without --redirect");
  v.redirects = (v.redirects || []).filter((r) => !(r.has || []).some((h) => h.value === OLD)).concat({ source: "/:path((?!api/).*)", has: [{ type: "host", value: OLD }], destination: "https://" + host + "/:path", permanent: false });
  fs.writeFileSync(at("vercel.json"), JSON.stringify(v, null, 2) + "\n"); console.log("Old address now sends visitors to " + host + ", except /api/."); process.exit(0);
}
for (const f of ["config.js", "index.html", "native/app-config.json"]) { const s = fs.readFileSync(at(f), "utf8"), n = s.split("https://" + OLD).length - 1; if (!n) throw new Error(f + ": the old address is not there"); fs.writeFileSync(at(f), s.split("https://" + OLD).join("https://" + host)); console.log(f + ": " + n + " changed"); }
console.log("Now run: sh tools/build.sh");
