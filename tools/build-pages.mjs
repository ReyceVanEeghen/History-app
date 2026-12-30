// Makes one plain web page for every topic (t/<id>.html) and every section (s/<id>.html), the list of all topics
// (topics.html), the page about the iPhone app (app.html), sitemap.xml and robots.txt, so search engines can read the
// library and a shared link shows its photograph and title. What the buttons say follows config.js: downloadUrl (is the
// app in the store?) and samples (is the library closed?), so run this again after changing either.
// Each page has the first two cards in full and the headlines of the rest, then opens the app.
// Run after changing topics.js or photos.js: node tools/build-pages.mjs
import fs from "node:fs";
const R = new URL("../", import.meta.url), w = {};
for (const f of ["topics.js", "photos.js", "related.js", "sections.js", "config.js"]) new Function("window", fs.readFileSync(new URL(f, R), "utf8"))(w);
const T = w.TOPICS, P = w.PHOTO_DATA, by = new Map(T.map((t) => [t.id, t])), S = new Map(w.SECTIONS.map((s) => [s.id, s])), CFG = w.HL_CONFIG, SITE = String(CFG.siteUrl).replace(/\/?$/, "/");
const store = String(CFG.downloadUrl || ""), closed = CFG.samples === true, provider = String(CFG.appleProvider || ""), storeId = (/\/id(\d+)/.exec(store) || [])[1];
// The store address, with a label that lets App Store Connect count where downloads came from (needs appleProvider).
const toStore = (from) => store + (provider ? (store.includes("?") ? "&" : "?") + "pt=" + encodeURIComponent(provider) + "&ct=" + from + "&mt=8" : "");
// Safari's own "open in the App Store" strip, once there is an app to open.
const banner = (from) => (storeId ? `<meta name="apple-itunes-app" content="app-id=${storeId}${provider ? ", affiliate-data=pt=" + provider + "&amp;ct=" + from : ""}">\n` : "");
const ld = (x) => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, "\\u003c")}</script>\n`;
const crumbs = (...l) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: l.map(([name, u], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + u })) });
// Search results show about 160 letters: whole sentences up to there, so nothing is cut in the middle.
const short = (s, n = 160) => { let out = ""; for (const x of s.match(/[^.!?]+[.!?]+["\u201D\u2019')]*\s*|[^.!?]+$/g) || [s]) { if ((out + x).trim().length > n) break; out += x; } out = out.trim(); return out.length >= 50 || out === s ? out : s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "\u2026"; };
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
<meta name="description" content="${esc(short(desc))}">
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
// Who publishes History Lane. The same name is written in terms.html, privacy.html, support.html and index.html.
const PUBLISHER = "Van Eeghen & Co LLC";
const foot = `<footer><p>Words by History Lane. Photographs from Wikimedia Commons under free licences.</p><p><a href="/">Open History Lane</a><a href="/topics.html">All stories</a><a href="/app.html">iPhone app</a><a href="/support.html">Help</a><a href="/privacy.html">Privacy</a><a href="/terms.html">Terms</a></p></footer>
</body>
</html>
`;
const fig = (p, alt, first, cap) => `<figure><img src="${esc(p.src)}" width="${p.w}" height="${p.h}" alt="${esc(alt)}"${first ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"><figcaption>${cap ? "Pictured: " + esc(cap) + ". " : ""}Photograph: <a href="${esc(p.page)}" rel="noopener">${esc(p.credit)}</a></figcaption></figure>`;
const wiki = (c) => "https://en.wikipedia.org/wiki/" + encodeURIComponent(c.wiki.replace(/ /g, "_"));
fs.rmSync(new URL("t/", R), { recursive: true, force: true }); fs.mkdirSync(new URL("t/", R));
const rest = (id, open) => (closed && store ? `<a class="open" href="${esc(toStore("web-story"))}">Read the rest in the iPhone app</a>` : `<a class="open" href="/#t-${id}">${open}</a>`);
for (const t of T) {
  const url = SITE + "t/" + t.id + ".html", p = photo(t.cards[0]), p2 = photo(t.cards[1]), home = S.get(w.SECTION_OF[t.id]), where = home.name;
  const data = { "@context": "https://schema.org", "@type": "Article", headline: t.title, description: t.intro, image: [p.src], url, inLanguage: "en", articleSection: where, ...(closed ? {} : { isAccessibleForFree: true }), author: { "@type": "Organization", name: "History Lane", url: SITE }, publisher: { "@type": "Organization", name: "History Lane", logo: { "@type": "ImageObject", url: SITE + "assets/icon-512.png" } }, citation: t.cards.map(wiki) };
  const card = (c, q, first) => `<section>${fig(q, c.wiki, first, c.cap)}<h2>${esc(c.title)}</h2><p>${esc(c.top)}</p><p class="after">${esc(c.bottom)}</p><p class="src"><a href="${esc(wiki(c))}" rel="noopener">Source: ${esc(c.wiki)}, Wikipedia</a></p></section>`;
  fs.writeFileSync(new URL("t/" + t.id + ".html", R), head(t.title + " | History Lane", t.intro, url, `<meta property="og:type" content="article">
<meta property="og:image" content="${esc(p.src)}">
<meta property="og:image:width" content="${p.w}">
<meta property="og:image:height" content="${p.h}">
<meta property="og:image:alt" content="${esc(t.cards[0].cap || t.cards[0].wiki)}">
<meta name="twitter:card" content="summary_large_image">
${banner("web-story")}${ld([data, crumbs(["All stories", "topics.html"], [where, "s/" + home.id + ".html"], [t.title, "t/" + t.id + ".html"])])}`) + `<main>
<p class="era"><a href="/s/${home.id}.html">${esc(where)}</a></p>
<h1>${esc(t.title)}</h1>
<p class="intro">${esc(t.intro)}</p>
${t.status ? `<p class="after">Status: ${esc(t.status)}.${t.warn ? " Before you read: " + esc(t.warn) : ""}</p>
` : ""}<p>${rest(t.id, "Read the whole story")}</p>
${card(t.cards[0], p, true)}
${card(t.cards[1], p2)}
<section class="more"><h2>Also in this story</h2><ol>${t.cards.slice(2).map((c) => `<li>${esc(c.title)}</li>`).join("")}</ol><p>${rest(t.id, "Read the rest")}</p></section>
<nav aria-label="Read next"><h2>Read next</h2><ul>${w.RELATED[t.id].map((id) => `<li><a href="/t/${id}.html">${esc(by.get(id).title)}</a></li>`).join("")}</ul></nav>
</main>
` + foot);
}
// A page for every section: what it is, a photograph, and each of its stories with its first line.
fs.rmSync(new URL("s/", R), { recursive: true, force: true }); fs.mkdirSync(new URL("s/", R));
for (const x of w.SECTIONS) {
  const p = photo({ wiki: x.pic[0] }), n = x.ids.length, file = "s/" + x.id + ".html", near = w.SECTIONS.filter((y) => y.group === x.group && y !== x);
  fs.writeFileSync(new URL(file, R), head(`${x.name}: ${n} true stories | History Lane`, `${x.desc} ${n} short true stories with real photographs.`, SITE + file, `<meta property="og:type" content="website">
<meta property="og:image" content="${esc(p.src)}">
<meta property="og:image:width" content="${p.w}">
<meta property="og:image:height" content="${p.h}">
<meta property="og:image:alt" content="${esc(x.pic[0])}">
<meta name="twitter:card" content="summary_large_image">
${banner("web-section")}${ld(crumbs(["All stories", "topics.html"], [x.name, file]))}`) + `<main class="list">
<p class="era"><a href="/topics.html">All stories</a></p>
<h1>${esc(x.name)}</h1>
<p class="intro">${esc(x.desc)}</p>
<p>${closed && store ? `<a class="open" href="${esc(toStore("web-section"))}">Read them in the iPhone app</a>` : `<a class="open" href="/#s-${x.id}">Start reading</a>`}</p>
<section>${fig(p, x.pic[0], true)}<h2>${n} stories</h2><ul>${x.ids.map((id) => by.get(id)).map((t) => `<li><a href="/t/${t.id}.html">${esc(t.title)}</a><p>${esc(short(t.intro, 120))}</p></li>`).join("")}</ul></section>
<nav aria-label="More sections"><h2>More sections</h2><ul>${near.map((y) => `<li><a href="/s/${y.id}.html">${esc(y.name)}</a></li>`).join("")}</ul></nav>
</main>
` + foot);
}
const groups = w.SECTIONS.map((x) => [x, T.filter((t) => w.SECTION_OF[t.id] === x.id)]);
const desc = `All ${T.length.toLocaleString("en")} stories in History Lane, by section. Each one is six short cards with photographs, and one question.`;
fs.writeFileSync(new URL("topics.html", R), head("All stories | History Lane", desc, SITE + "topics.html", `<meta property="og:type" content="website">
<meta property="og:image" content="${SITE}assets/og.jpg">
<meta name="twitter:card" content="summary_large_image">
${banner("web-list")}`) + `<main class="list"><h1>All stories</h1><p class="intro">${esc(desc)}</p><nav class="jump" aria-label="Sections">${groups.map(([x]) => `<a href="#${x.id}">${esc(x.name)}</a>`).join("")}</nav>
${groups.map(([x, l]) => `<section id="${x.id}"><h2><a href="/s/${x.id}.html">${esc(x.name)}</a></h2><p>${esc(x.desc)}</p><ul>${l.length ? l.map((t) => `<li><a href="/t/${t.id}.html">${esc(t.title)}</a></li>`).join("") : `<li><a href="/s/${x.id}.html">See all ${x.ids.length} stories</a></li>`}</ul></section>`).join("\n")}
</main>
` + foot.replace("Words by History Lane.", "© 2026 " + esc(PUBLISHER) + "."));
// The page about the iPhone app. Until downloadUrl is set in config.js it says the app is coming and links to the website;
// once it holds the App Store address the button goes there. Apple's own badge artwork can replace the button then.
const count = T.length.toLocaleString("en"), cases = T.filter((t) => t.status).length;
const shots = [["home", "Home, with today\u2019s story at the top"], ["card", "One card of a story: a photograph, a headline and a few lines"], ["explore", "Explore, with the sections"]].filter(([f]) => fs.existsSync(new URL("assets/app/" + f + ".jpg", R)));
const about = `${count} true stories from history, each told in six short cards with real photographs. One is free every day.`;
fs.writeFileSync(new URL("app.html", R), head("History Lane for iPhone", about, SITE + "app.html", `<meta property="og:type" content="website">
<meta property="og:image" content="${SITE}assets/og.jpg">
<meta name="twitter:card" content="summary_large_image">
${banner("web-app-page")}${store ? ld({ "@context": "https://schema.org", "@type": "MobileApplication", name: "History Lane", operatingSystem: "iOS", applicationCategory: "EducationalApplication", url: SITE + "app.html", installUrl: store, image: SITE + "assets/icon-512.png", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } }) : ""}`) + `<main class="app">
<h1>True stories from history, six short cards at a time.</h1>
<p class="intro">${esc(about)}</p>
${store ? `<p><a class="open" data-store href="${esc(toStore("web-app-page"))}">Get it on the App Store</a> <a class="other" href="/">${closed ? "Read today\u2019s story here" : "Read it on the web"}</a></p>` : `<p><a class="open" href="/">Read it on the web now</a></p>
<p class="soon">The iPhone app is coming to the App Store.</p>`}
${shots.length ? `<div class="shots" role="group" aria-label="Pictures of the app" tabindex="0">${shots.map(([f, alt], i) => `<img src="/assets/app/${f}.jpg" width="660" height="1434" alt="${esc(alt)}"${i ? ' loading="lazy"' : ' fetchpriority="high"'} decoding="async">`).join("")}</div>
<p class="src">Photographs in these pictures: gold crystals by Alchemist-hp, CC BY-SA 3.0 de. Racetrack Playa by Lgcharlot, CC BY-SA 4.0. The rest are in the public domain.</p>
` : ""}<section><h2>How it works</h2><p>Scroll down for a new story. Swipe sideways to read it. The last card asks one question, and a right answer counts towards a badge.</p></section>
<section><h2>What is in it</h2><p>${w.SECTIONS.length} sections, from ${esc(S.get("rome").name)} to ${esc(S.get("spies").name)}, and ${cases} case files on real crimes and missing people, with timelines, evidence and sources. No adverts and no account.</p></section>
<section><h2>What it costs</h2><p>Today\u2019s story is free for everyone, every day. In the iPhone app a subscription opens all the others. The price is shown before you buy, and you can cancel at any time in your Apple account settings.</p></section>
</main>
${store && provider ? '<script src="/store.js" defer></script>\n' : ""}` + foot.replace("Words by History Lane.", "© 2026 " + esc(PUBLISHER) + ".").replace(/(support|privacy|terms)\.html/g, "$1.html?for=iphone"));
fs.writeFileSync(new URL("sitemap.xml", R), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${["", "app.html", "topics.html", ...w.SECTIONS.map((x) => "s/" + x.id + ".html"), ...T.map((t) => "t/" + t.id + ".html"), "support.html", "privacy.html", "terms.html"].map((u) => `<url><loc>${SITE}${u}</loc></url>`).join("\n")}
</urlset>
`);
fs.writeFileSync(new URL("robots.txt", R), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
console.log(T.length + " story pages, " + w.SECTIONS.length + " section pages, the list of stories, sitemap.xml and robots.txt written");
