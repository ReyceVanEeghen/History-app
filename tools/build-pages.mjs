// Makes one plain web page for every topic (t/<id>.html), the list of all topics (topics.html), sitemap.xml and robots.txt,
// so search engines can read the library and a shared link shows its photograph and title.
// Each page has the first two cards in full and the headlines of the rest, then opens the app.
// Run after changing topics.js or photos.js: node tools/build-pages.mjs
import fs from "node:fs";
const R = new URL("../", import.meta.url), w = {};
for (const f of ["topics.js", "photos.js", "related.js", "sections.js", "config.js"]) new Function("window", fs.readFileSync(new URL(f, R), "utf8"))(w);
const T = w.TOPICS, P = w.PHOTO_DATA, by = new Map(T.map((t) => [t.id, t])), S = new Map(w.SECTIONS.map((s) => [s.id, s])), SITE = String(w.HL_CONFIG.siteUrl).replace(/\/?$/, "/");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const photo = (c) => { // the same addresses app.js works out, see photoRow there
  const [dir, file, wd, h, who, lic] = P[c.photo || c.wiki], name = encodeURIComponent(file).replace(/[!'()*]/g, (x) => "%" + x.charCodeAt(0).toString(16).toUpperCase());
  const tail = file.slice(file.lastIndexOf(".")), ext = tail.toLowerCase(), tif = /^\.tiff?$/.test(ext), long = Buffer.byteLength(file) > 160;
  const at = (px) => "https://thumb.wikimedia.org/wikipedia/commons/thumb/" + dir[0] + "/" + dir + "/" + name + "/" + (tif ? "lossy-page1-" : "") + px + "px-" + (long ? "thumbnail" + tail : name) + (ext === ".svg" ? ".png" : tif ? ".jpg" : "");
  return { src: at(wd), w: wd, h, credit: (who ? who + ", " : "") + lic, page: "https://commons.wikimedia.org/wiki/File:" + name };
};
const head = (title, desc, url, extra = "") => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#5A1414">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:site_name" content="History Lane">
<meta property="og:title" content="${esc(title.replace(/ \| History Lane$/, ""))}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
${extra}<link rel="icon" type="image/png" href="/assets/icon-192.png">
<link rel="stylesheet" href="/pages.css">
</head>
<body>
<header><a class="mark" href="/">History Lane</a><a href="/topics.html">All stories</a></header>
`;
const foot = `<footer><p>Words by History Lane. Photographs from Wikimedia Commons under free licences.</p><p><a href="/">Open the app</a><a href="/topics.html">All stories</a><a href="/support.html">Help</a><a href="/privacy.html">Privacy</a><a href="/terms.html">Terms</a></p></footer>
</body>
</html>
`;
const fig = (p, alt, first, cap) => `<figure><img src="${esc(p.src)}" width="${p.w}" height="${p.h}" alt="${esc(alt)}"${first ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"><figcaption>${cap ? "Pictured: " + esc(cap) + ". " : ""}Photograph: <a href="${esc(p.page)}" rel="noopener">${esc(p.credit)}</a></figcaption></figure>`;
const wiki = (c) => "https://en.wikipedia.org/wiki/" + encodeURIComponent(c.wiki.replace(/ /g, "_"));
fs.rmSync(new URL("t/", R), { recursive: true, force: true }); fs.mkdirSync(new URL("t/", R));
for (const t of T) {
  const url = SITE + "t/" + t.id + ".html", p = photo(t.cards[0]), p2 = photo(t.cards[1]), home = S.get(w.SECTION_OF[t.id]), where = home.name;
  const data = JSON.stringify({ "@context": "https://schema.org", "@type": "Article", headline: t.title, description: t.intro, image: [p.src], url, inLanguage: "en", articleSection: where, isAccessibleForFree: true, author: { "@type": "Organization", name: "History Lane", url: SITE }, publisher: { "@type": "Organization", name: "History Lane", logo: { "@type": "ImageObject", url: SITE + "assets/icon-512.png" } }, citation: t.cards.map(wiki) }).replace(/</g, "\\u003c");
  const card = (c, q, first) => `<section>${fig(q, c.wiki, first, c.cap)}<h2>${esc(c.title)}</h2><p>${esc(c.top)}</p><p class="after">${esc(c.bottom)}</p><p class="src"><a href="${esc(wiki(c))}" rel="noopener">Source: ${esc(c.wiki)}, Wikipedia</a></p></section>`;
  fs.writeFileSync(new URL("t/" + t.id + ".html", R), head(t.title + " | History Lane", t.intro, url, `<meta property="og:type" content="article">
<meta property="og:image" content="${esc(p.src)}">
<meta property="og:image:width" content="${p.w}">
<meta property="og:image:height" content="${p.h}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${data}</script>
`) + `<main>
<p class="era"><a href="/#s-${home.id}">${esc(where)}</a></p>
<h1>${esc(t.title)}</h1>
<p class="intro">${esc(t.intro)}</p>
${t.status ? `<p class="after">Status: ${esc(t.status)}.${t.warn ? " Before you read: " + esc(t.warn) : ""}</p>
` : ""}<p><a class="open" href="/#t-${t.id}">Read it in the app</a></p>
${card(t.cards[0], p, true)}
${card(t.cards[1], p2)}
<section class="more"><h2>Also in this story</h2><ol>${t.cards.slice(2).map((c) => `<li>${esc(c.title)}</li>`).join("")}</ol><p><a class="open" href="/#t-${t.id}">Read the rest</a></p></section>
<nav aria-label="Read next"><h2>Read next</h2><ul>${w.RELATED[t.id].map((id) => `<li><a href="/t/${id}.html">${esc(by.get(id).title)}</a></li>`).join("")}</ul></nav>
</main>
` + foot);
}
const groups = w.SECTIONS.map((x) => [x, T.filter((t) => w.SECTION_OF[t.id] === x.id)]).filter(([, l]) => l.length);
const desc = `All ${T.length.toLocaleString("en")} stories in History Lane, by section. Each one is six short cards with photographs, and one question.`;
fs.writeFileSync(new URL("topics.html", R), head("All stories | History Lane", desc, SITE + "topics.html", `<meta property="og:image" content="${SITE}assets/og.jpg">
`) + `<main class="list"><h1>All stories</h1><p class="intro">${esc(desc)}</p><nav class="jump" aria-label="Sections">${groups.map(([x]) => `<a href="#${x.id}">${esc(x.name)}</a>`).join("")}</nav>
${groups.map(([x, l]) => `<section id="${x.id}"><h2>${esc(x.name)}</h2><p>${esc(x.desc)}</p><ul>${l.map((t) => `<li><a href="/t/${t.id}.html">${esc(t.title)}</a></li>`).join("")}</ul></section>`).join("\n")}
</main>
` + foot);
// The page about the iPhone app. Until downloadUrl is set in config.js it says the app is coming and links to the website;
// once it holds the App Store address the button goes there. Apple's own badge artwork can replace the button then.
const store = String(w.HL_CONFIG.downloadUrl || ""), count = T.length.toLocaleString("en"), cases = T.filter((t) => t.status).length;
const shots = [["home", "Home, with today\u2019s story at the top"], ["card", "One card of a story: a photograph, a headline and a few lines"], ["explore", "Explore, with the sections"]].filter(([f]) => fs.existsSync(new URL("assets/app/" + f + ".jpg", R)));
const about = `${count} true stories from history, each told in six short cards with real photographs. One is free every day.`;
fs.writeFileSync(new URL("app.html", R), head("History Lane for iPhone", about, SITE + "app.html", `<meta property="og:type" content="website">
<meta property="og:image" content="${SITE}assets/og.jpg">
<meta name="twitter:card" content="summary_large_image">
`) + `<main class="app">
<h1>True stories from history, six short cards at a time.</h1>
<p class="intro">${esc(about)}</p>
<p>${store ? `<a class="open" href="${esc(store)}">Get it on the App Store</a>` : `<span class="soon">Coming to the App Store</span> <a class="open" href="/">Read it on the web now</a>`}</p>
${shots.length ? `<div class="shots">${shots.map(([f, alt], i) => `<img src="/assets/app/${f}.jpg" width="660" height="1434" alt="${esc(alt)}"${i ? ' loading="lazy"' : ' fetchpriority="high"'} decoding="async">`).join("")}</div>
<p class="src">Photographs in these pictures: gold crystals by Alchemist-hp, CC BY-SA 3.0 de. Racetrack Playa by Lgcharlot, CC BY-SA 4.0. The rest are in the public domain.</p>
` : ""}<section><h2>How it works</h2><p>Scroll down for a new story. Swipe sideways to read it. The last card asks one question, and a right answer counts towards a badge.</p></section>
<section><h2>What is in it</h2><p>${w.SECTIONS.length} sections, from Ancient Rome to Codes and Spies, and ${cases} case files on real crimes and missing people, with timelines, evidence and sources. No adverts and no account.</p></section>
<section><h2>What it costs</h2><p>Today\u2019s story is free for everyone, every day. In the iPhone app a subscription opens all the others. The price is shown before you buy, and you can cancel at any time in your Apple account settings.</p></section>
</main>
` + foot.replace(/(support|privacy|terms)\.html/g, "$1.html?for=iphone"));
fs.writeFileSync(new URL("sitemap.xml", R), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${["", "app.html", "topics.html", ...T.map((t) => "t/" + t.id + ".html"), "support.html", "privacy.html", "terms.html"].map((u) => `<url><loc>${SITE}${u}</loc></url>`).join("\n")}
</urlset>
`);
fs.writeFileSync(new URL("robots.txt", R), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
console.log(T.length + " story pages, the list of stories, sitemap.xml and robots.txt written");
