// History Lane: a scroll-and-swipe history feed.
// Scroll down for a new topic, swipe sideways for the photos inside it.
(() => {
  const TOPICS = window.TOPICS || [];
  const QUIZ = window.QUIZ || {};
  const RELATED = window.RELATED || {};
  const BY_ID = new Map(TOPICS.map((t) => [t.id, t]));
  // The sections on Explore (sections.js), each with its topics best first, and the one section every topic calls home.
  const SECTIONS = (window.SECTIONS || []).map((s) => ({ ...s, topics: s.ids.map((id) => BY_ID.get(id)).filter(Boolean) })), SECTION = new Map(SECTIONS.map((s) => [s.id, s]));
  const homeOf = (t) => SECTION.get((window.SECTION_OF || {})[t.id]);
  const labelOf = (t) => (homeOf(t) || { name: t.theme }).name;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  // ---------- saved choices (kept in this browser only) ----------
  // Things worth counting one day are announced here and go nowhere: no analytics service is connected.
  const note = (what, detail) => { try { dispatchEvent(new CustomEvent("historylane", { detail: Object.assign({ what }, detail) })); } catch (e) {} };
  const WAIT = "One moment\u2026", OFFLINE = "This card needs a connection the first time. It fills in by itself when you are back online.";
  const store = {
    get(key, fallback) { try { const v = JSON.parse(localStorage.getItem("bs-" + key)); return v == null ? fallback : v; } catch (e) { return fallback; } },
    set(key, value) { try { localStorage.setItem("bs-" + key, JSON.stringify(value)); } catch (e) {} backUp(); }
  };
  // iPhones may clear a web view's storage when space runs low. Inside the phone app a second copy goes into the
  // phone's own settings store (plugins.js puts it back before this file runs, if the first copy is gone).
  let backing = 0;
  function backUp() {
    const P = window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform() && Capacitor.Plugins && Capacitor.Plugins.Preferences; if (!P) return;
    clearTimeout(backing); backing = setTimeout(() => { const all = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith("bs-") && !/^bs-(dayWords|known|auth|session)/.test(k)) all[k] = localStorage.getItem(k); } P.set({ key: "history-lane", value: JSON.stringify(all) }).catch(() => {}); }, 800);
  }
  // Something broke: keep a short note of it on the phone, so the Help page can add it to a report. It is sent only if the person sends it.
  const trouble = (what) => { try { const l = JSON.parse(localStorage.getItem("bs-errors") || "[]"); l.push(new Date().toISOString().slice(0, 16) + " " + String(what).slice(0, 200)); localStorage.setItem("bs-errors", JSON.stringify(l.slice(-5))); } catch (e) {} };
  addEventListener("error", (e) => { if (e.message) trouble(e.message + " at " + String(e.filename || "").split("/").pop() + ":" + e.lineno); });
  addEventListener("unhandledrejection", (e) => trouble("promise: " + (e.reason && e.reason.message || e.reason)));
  // What is kept can be old, cut short or changed by hand, so each piece is checked before it is trusted.
  const ids = (key) => { const v = store.get(key, []); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; };
  const log = (key) => { const v = store.get(key, {}), out = {}; if (v && typeof v === "object" && !Array.isArray(v)) Object.entries(v).forEach(([id, e]) => { if (e && Number.isFinite(e.n)) out[id] = { n: e.n, at: Number(e.at) || 0 }; }); return out; };
  // Topics that have been given a new name: what was saved or read under the old one carries over.
  const RENAMED = { "jack-the-ripper": "whitechapel-1888" };
  ["saved", "done", "known"].forEach((k) => { const v = store.get(k, null); if (Array.isArray(v) && v.some((id) => RENAMED[id])) store.set(k, [...new Set(v.map((id) => RENAMED[id] || id))]); });
  { const v = store.get("seen", null); if (v && typeof v === "object" && Object.keys(RENAMED).some((id) => v[id])) { Object.entries(RENAMED).forEach(([a, b]) => { if (v[a]) { v[b] = v[b] || v[a]; delete v[a]; } }); store.set("seen", v); } }
  let prefs = store.get("prefs", null);
  if (prefs && !(Array.isArray(prefs.eras) && Array.isArray(prefs.themes))) prefs = null; // { eras: [], themes: [], sections: [] } or null before onboarding
  if (prefs && !Array.isArray(prefs.sections)) prefs.sections = sectionsFrom(prefs); // chosen before there were sections
  function sectionsFrom(p) {
    const at = (names, key) => names.map((n) => { const count = new Map(); TOPICS.forEach((t) => { if (t[key] === n) { const s = homeOf(t); if (s) count.set(s.id, (count.get(s.id) || 0) + 1); } }); return ([...count].sort((x, y) => y[1] - x[1])[0] || [])[0]; });
    return [...new Set([...at(p.eras, "era"), ...at(p.themes, "theme")].filter(Boolean))];
  }
  const liked = () => (prefs ? prefs.sections.map((id) => SECTION.get(id)).filter(Boolean) : []);
  let saved = new Set(ids("saved"));
  const seen = log("seen");               // the reading log: topic id -> { n: cards read, at: when }

  // The person's own profile: a name, and one of the pictures in FACES. Null until they make one.
  const cleanName = (x) => String(x || "").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, "").replace(/\s+/g, " ").trim().slice(0, 24).trim();
  const cleanProfile = (v) => { const name = v && typeof v === "object" ? cleanName(typeof v.name === "string" ? v.name : "") : ""; return name ? { name, pic: typeof v.pic === "string" ? v.pic : "" } : null; };
  let profile = cleanProfile(store.get("profile", null));

  const APP = window.APP_NAME || "History Lane";
  document.title = APP;
  // A link from one of our emails carries a short-lived key after the #. Take it out of the address before anything else looks.
  const mailed = /[#&](access_token|error_code)=/.test(location.hash) ? new URLSearchParams(location.hash.slice(1)) : null;
  if (mailed) history.replaceState(null, "", location.pathname + location.search + "#home");
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mouse = () => matchMedia("(hover: hover) and (pointer: fine)").matches;
  const moves = () => window.gsap && !reduced();
  const NS = "http://www.w3.org/2000/svg";
  // Each era has its own colours on a topic's cover: the wash over the photograph, and the accent for the rule and label.
  const TINTS = {
    "The first civilizations": ["122,84,34", "#E8CB7A"], "Ancient Egypt": ["138,96,28", "#F0D27C"], "Ancient Greece": ["16,66,104", "#A9D6E8"],
    "Ancient Rome": ["104,22,44", "#E0B95C"], "Imperial China": ["150,36,22", "#F0C766"], "The ancient Americas": ["14,88,74", "#F0B955"],
    "The Vikings": ["38,60,82", "#C7D6E2"], "The Crusades": ["88,24,30", "#D9C9A0"], "The Middle Ages": ["26,66,46", "#DCC57C"],
    "The Mongol Empire": ["104,66,24", "#EBD9A8"], "Samurai Japan": ["30,30,52", "#EE8468"], "Empires of the East": ["12,82,70", "#C4E6CF"],
    "African kingdoms": ["132,58,16", "#F4C55C"], "The Renaissance": ["88,30,70", "#E8CD8C"], "The age of exploration": ["14,72,96", "#EAD9A6"],
    "The age of pirates": ["18,44,58", "#E2B866"], "Revolutionary America": ["24,44,86", "#E6D6B2"], "The age of Napoleon": ["16,62,52", "#E4C56A"],
    "The Victorian age": ["64,34,78", "#DDBFE6"], "The American Civil War": ["40,52,76", "#D8C9A2"], "The Wild West": ["122,64,26", "#F1D3A0"],
    "1800s and 1900s": ["62,54,50", "#DDBB8C"], "World War I": ["74,76,46", "#DCD2A4"], "Modern America": ["20,58,88", "#F0C27A"],
    "World War II": ["34,50,66", "#CBD5DE"], "The Cold War": ["12,66,78", "#F2D472"], "The Space Race": ["28,22,78", "#BCC6FF"]
  };
  // Topics that run across the ages take a colour from their theme instead.
  const THEME_TINTS = [["90,20,20", "#C2A25A"], ["24,56,72", "#E6CF96"], ["70,40,82", "#E0C6EC"], ["28,70,52", "#DDCB86"], ["112,58,22", "#F0D0A0"], ["46,46,58", "#D6C7A8"]];
  function tintOf(t) {
    if (TINTS[t.era]) return TINTS[t.era];
    let h = 0; for (const ch of String(t.theme || t.id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return THEME_TINTS[h % THEME_TINTS.length];
  }

  // The days the app was opened, newest last, for the week row on the profile page.
  const dayKey = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const days = new Set(ids("days").filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)));
  days.add(dayKey(new Date()));
  // the first day of all is kept apart, because only the last 60 days are
  if (!/^\d{4}-\d\d-\d\d$/.test(store.get("first", ""))) store.set("first", [...days].sort()[0]);
  store.set("days", [...days].sort().slice(-60));
  const streak = () => { let run = 0; const back = new Date(); while (days.has(dayKey(back))) { run++; back.setDate(back.getDate() - 1); } return run; };

  // Topics added since this browser last opened the app. They go to the front of the feed and the greeting mentions them.
  const known = store.get("known", null) ? ids("known") : null;
  const fresh = known ? TOPICS.filter((t) => !known.includes(t.id)) : [];
  const isFresh = new Set(fresh.map((t) => t.id));
  store.set("known", TOPICS.map((t) => t.id));

  // Today's story: one a day, the same for everyone on the same date. It walks the library in long steps, so
  // neighbouring days are not neighbouring topics, and every topic gets its turn before any comes round again.
  // It leads the feed, the greeting names it, and reading its last card marks the day as read.
  // The day's choice is kept, so topics added during the day do not change it.
  const dayNumber = Math.round((new Date().setHours(12, 0, 0, 0) - new Date(2026, 0, 1, 12).getTime()) / 864e5);
  const todayKey = dayKey(new Date());
  function pickDaily() {
    const n = TOPICS.length; if (!n) return null;
    const kept = store.get("daily", null), same = kept && kept.day === todayKey && TOPICS.find((t) => t.id === kept.id);
    if (same) return same;
    const gcd = (a, b) => (b ? gcd(b, a % b) : a); let step = Math.max(1, Math.round(n * 0.382)); while (gcd(step, n) !== 1) step++;
    const t = TOPICS[(((dayNumber * step) % n) + n) % n];
    store.set("daily", { day: todayKey, id: t.id }); return t;
  }
  const daily = pickDaily();
  // Left open past midnight, the app starts again on the new day the next time it is looked at.
  document.addEventListener("visibilitychange", () => { if (!document.hidden && dayKey(new Date()) !== todayKey && !document.querySelector("dialog[open]")) location.reload(); });
  const readToday = () => store.get("read", "") === todayKey;
  const markRead = () => { if (!readToday()) { store.set("read", todayKey); if (current === "you") renderYou(); } };

  // ---------- the crest: a laurel wreath around HL, drawn leaf by leaf ----------
  function buildEmblem(svg, mark = "HL") {
    svg.setAttribute("viewBox", "0 0 120 120");
    const mk = (tag, attrs) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); svg.append(n); return n; };
    const stems = ["M64.3 100.8A41 41 0 0 1 47.3 21", "M55.7 100.8A41 41 0 0 0 72.7 21"].map((d) =>
      mk("path", { d, fill: "none", stroke: "currentColor", "stroke-width": 1.4, "stroke-linecap": "round", pathLength: 1 }));
    const leaves = [];
    // one leaf: a pointed oval from its base B along direction u; "flip" mirrors it onto the right branch
    const leaf = (B, u, len, wide, i, flip) => {
      const n = [-u[1], u[0]];
      const P = (a, b) => { const x = B[0] + a * len * u[0] + b * wide * n[0], y = B[1] + a * len * u[1] + b * wide * n[1]; return (flip ? 120 - x : x).toFixed(1) + " " + y.toFixed(1); };
      const node = mk("path", { d: "M" + P(0, 0) + "C" + P(.25, 1) + " " + P(.7, 1) + " " + P(1, 0) + "C" + P(.7, -1) + " " + P(.25, -1) + " " + P(0, 0) + "z", fill: "currentColor" });
      node.dataset.i = i; node.dataset.o = P(0, 0); leaves.push(node);
    };
    for (let i = 0; i <= 10; i++) {
      const tip = i === 10, th = (tip ? 252 : 102 + i * 146 / 9) * Math.PI / 180;
      const r = [Math.cos(th), Math.sin(th)], t = [-r[1], r[0]], B = [60 + 41 * r[0], 60 + 41 * r[1]];
      const lean = (sign) => [0.848 * t[0] + sign * 0.53 * r[0], 0.848 * t[1] + sign * 0.53 * r[1]];
      [false, true].forEach((flip) => {
        if (tip) leaf(B, t, 13, 3, i, flip);
        else { leaf(B, lean(1), 15, 3.3, i, flip); leaf(B, lean(-1), 12.5, 3, i, flip); }
      });
    }
    const letters = mark ? mk("text", { x: 60, y: 71, "text-anchor": "middle", fill: "currentColor", class: "hl" }) : null;
    if (letters) letters.textContent = mark;
    return { stems, leaves, letters };
  }
  const themeColor = (c) => { const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = c; };

  // ---------- opening ----------
  // The wreath grows from the bottom up, the letters arrive, then the app is revealed.
  // On a first visit the crest stays where it is and the welcome screen forms around it.
  // On a return visit it is short, and Home says hello.
  let opened = false, waiting = null;
  function openApp() { opened = true; if (waiting) { arrive(waiting); waiting = null; } }
  function opening() {
    const node = $("splash"), first = !prefs;
    if (!first) node.classList.add("returning");
    const parts = buildEmblem(node.querySelector("svg")), crest = node.querySelector(".crest"), word = node.querySelector(".wordmark");
    const lines = first ? [...document.querySelectorAll("#welcome .welcome-body > *, #welcome .onboard-actions > *")] : [];
    const finish = () => { node.remove(); openApp(); };
    let tl = null;
    if (!moves()) { setTimeout(finish, window.gsap ? 500 : 0); return; }
    gsap.set(parts.stems, { strokeDasharray: 1, strokeDashoffset: 1 });
    gsap.set(lines, { autoAlpha: 0, y: 16 });
    tl = gsap.timeline({ defaults: { ease: "expo.out" }, onComplete: finish });
    tl.to(parts.stems, { strokeDashoffset: 0, duration: 0.8, ease: "power2.out" }, 0)
      .from(parts.leaves, { scale: 0, duration: 0.55, svgOrigin: (i, t) => t.dataset.o, stagger: (i, t) => 0.08 + t.dataset.i * 0.05 }, 0)
      .from(parts.letters, { autoAlpha: 0, scale: 0.88, svgOrigin: "60 60", duration: 0.7 }, 0.5)
      .from(word, { autoAlpha: 0, y: 8, duration: 0.6 }, 0.75)
      .addLabel("out", first ? 1.45 : 1.05);
    if (first) {
      tl.to(node, { autoAlpha: 0, duration: 0.3, ease: "power1.out" }, "out")
        .to(lines, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.07, clearProps: "all" }, "out+=0.05");
    } else {
      tl.call(openApp, null, "out")
        .to(crest, { scale: 0.9, autoAlpha: 0, duration: 0.25, ease: "power2.in" }, "out-=0.15")
        .set(node, { "--hole": "0px" }, "out")
        .call(() => node.classList.add("iris"), null, "out")
        .to(node, { "--hole": Math.ceil(Math.hypot(node.clientWidth, node.clientHeight)) + "px", duration: 0.6, ease: "power2.inOut" }, "out");
    }
    node.addEventListener("pointerdown", () => tl.progress(1), { once: true }); // tap to skip
  }
  // ---------- the photograph and source for one article ----------
  // photos.js already holds each card's photograph, its author and its licence, so nothing has to be fetched to show a card.
  // tools/check.mjs fails if any card has no saved photograph, so a picture never changes by itself.
  const PHOTO_ROWS = window.PHOTO_DATA || {};
  // photos.js keeps one short row per article: [folder, file name, width, height, author, licence, real article title].
  // Wikimedia's address for any size of the picture follows from it, so nothing has to be asked for while reading.
  // A small photograph that did not load is asked for twice more, a little later each time. After that the plain tile stays.
  function again() { const img = this, n = (img.tries = (img.tries || 0) + 1), src = img.src; if (n > 2) return img.remove(); setTimeout(() => { img.removeAttribute("src"); img.src = src; }, n * n * 2500); }
  function photoRow(key) {
    const r = PHOTO_ROWS[key]; if (!r) return null;
    const [dir, file, w, h, by, lic, real] = r, name = encodeURIComponent(file).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
    const ext = file.slice(file.lastIndexOf(".")).toLowerCase(), svg = ext === ".svg", tif = /^\.tiff?$/.test(ext), long = new TextEncoder().encode(file).length > 160;
    const at = (px) => "https://thumb.wikimedia.org/wikipedia/commons/thumb/" + dir[0] + "/" + dir + "/" + name + "/" + (tif ? "lossy-page1-" : "") + px + "px-" + (long ? "thumbnail" + file.slice(file.lastIndexOf(".")) : name) + (svg ? ".png" : tif ? ".jpg" : "");
    return { t: real || key, src: at(w), sm: at(Math.min(w, 330)), w, h, by, lic, page: "https://commons.wikimedia.org/wiki/File:" + name };
  }
  const wikiLink = (t) => "https://en.wikipedia.org/wiki/" + encodeURIComponent(t.replace(/ /g, "_"));
  // What a card needs about its article: the link, and the saved photograph with its author and licence. Nothing is fetched.
  function summary(title) {
    const b = photoRow(title), t = (b && b.t) || title;
    return Promise.resolve({ title: t, link: wikiLink(t), image: b ? b.src : "", backup: b && b.sm !== b.src ? b.sm : "", thumb: b ? b.sm : "",
      size: b ? { width: b.w, height: b.h } : null, credit: b ? { by: b.by, lic: b.lic, page: b.page } : null });
  }

  // ---------- onboarding ----------
  const wikiOf = (card) => (typeof card === "string" ? card : card.wiki);
  const picOf = (card) => (typeof card === "object" && card.photo) || wikiOf(card); // the article the picture comes from
  const uniq = (key) => [...new Set(TOPICS.map((t) => t[key]))];
  // The photograph on each choice: [the article it comes from, and which part of it to show, in percent].
  const LOOKS = {
    "The first civilizations": ["Lamassu", 50, 40], "Ancient Egypt": ["Great Sphinx of Giza", 50, 40], "Ancient Greece": ["Alexander the Great", 50, 18],
    "Ancient Rome": ["Colosseum", 50, 45], "Imperial China": ["Terracotta Army", 50, 40], "The ancient Americas": ["Machu Picchu", 50, 40],
    "The Vikings": ["Oseberg Ship", 50, 40], "The Crusades": ["Krak des Chevaliers", 50, 40], "The Middle Ages": ["Bayeux Tapestry", 50, 40],
    "The Mongol Empire": ["Genghis Khan", 50, 42], "Samurai Japan": ["Himeji Castle", 50, 40], "Empires of the East": ["Angkor Wat", 50, 45],
    "African kingdoms": ["Mansa Musa", 50, 10], "The Renaissance": ["Mona Lisa", 50, 20], "The age of exploration": ["Fram (ship)", 50, 50],
    "The age of pirates": ["Blackbeard", 50, 3], "Revolutionary America": ["Boston Tea Party", 50, 50], "The age of Napoleon": ["Napoleon", 50, 14],
    "The Victorian age": ["Queen Victoria", 50, 15], "The American Civil War": ["Abraham Lincoln", 50, 20], "The Wild West": ["Sitting Bull", 50, 28],
    "1800s and 1900s": ["Eiffel Tower", 50, 60], "World War I": ["Mark I tank", 50, 50], "Modern America": ["Empire State Building", 50, 30],
    "World War II": ["Japanese battleship Yamato", 50, 50], "The Cold War": ["Berlin Wall", 50, 50], "The Space Race": ["Buzz Aldrin", 50, 25],
    "Across the ages": ["Stonehenge", 50, 60],
    "Strange but true": ["Mechanical Turk", 50, 30], "Lost places": ["Pompeii", 50, 45], "Heists and cons": ["Victor Lustig", 30, 30],
    "Last of their kind": ["Great auk", 50, 20], "Inventions": ["Wright Flyer", 50, 50], "Conquerors": ["Suleiman the Magnificent", 50, 25],
    "Great wars": ["Christmas truce", 50, 40], "Animals": ["Wojtek (bear)", 50, 25], "Gone wrong": ["Hindenburg disaster", 50, 35],
    "Lost relics": ["Mask of Tutankhamun", 50, 30], "Medicine": ["Plague doctor", 50, 3], "Mysteries": ["Voynich manuscript", 50, 40],
    "Horrors": ["Malleus Maleficarum", 50, 30], "Disasters": ["1883 eruption of Krakatoa", 50, 40], "Shipwrecks": ["Vasa (ship)", 50, 45],
    "Rulers": ["Elizabeth I", 50, 8], "Everyday life": ["Turnspit dog", 50, 50], "Explorers": ["Roald Amundsen", 50, 20],
    "Unsolved Case": ["Wall Street bombing", 50, 40], "Missing Persons": ["Charles Kingsford Smith", 50, 25], "Murder Mystery": ["Thelma Todd", 50, 20], "Mystery Solved": ["Racetrack Playa", 50, 60],
    "Spies": ["Mata Hari", 50, 20], "Heroes": ["Harriet Tubman", 50, 20]
  };
  let step = 0, editing = false, picks = new Set();
  // First time: pick sections, then a look at the first stories. Later, from the profile: the picking only.
  function showOnboard() {
    editing = !!prefs; step = 0; picks = new Set(prefs ? prefs.sections : []);
    renderStep(); show("onboard");
  }
  function choice(name, set) {
    const s = SECTION.get(name), b = el("button", "choice"), look = s.pic, row = photoRow(look[0]); b.type = "button";
    if (row) { const img = el("img"); img.alt = ""; img.loading = "lazy"; img.style.objectPosition = look[1] + "% " + look[2] + "%"; img.onerror = again; img.src = row.sm; b.append(img); }
    const tick = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path"); tick.setAttribute("viewBox", "0 0 16 16"); tick.setAttribute("aria-hidden", "true"); p.setAttribute("d", "M3 8.5l3.2 3.2L13 4.8"); tick.append(p);
    b.append(el("span", "", s.name), tick);
    b.setAttribute("aria-pressed", String(set.has(name)));
    b.onclick = () => {
      set.has(name) ? set.delete(name) : set.add(name); b.setAttribute("aria-pressed", String(set.has(name))); paintNext(); buzz();
      if (moves()) gsap.fromTo(b, { scale: 0.96 }, { scale: 1, duration: 0.3, ease: "expo.out", clearProps: "transform" });
    };
    return b;
  }
  function paintNext() {
    $("onboard-next").textContent = step === 1 ? "Start reading" : (editing ? "Save" : "Next") + (picks.size ? " (" + picks.size + " chosen)" : "");
  }
  function renderStep() {
    if (step === 1) return renderReady();
    $("onboard-count").textContent = editing ? "" : "Step 1 of 2";
    $("onboard-title").textContent = "What do you want to read about?";
    $("onboard-lede").textContent = editing ? "Tap as many as you like. Home and Scroll start with these." : "Tap as many as you like. You can change them later.";
    $("onboard-skip").hidden = false; $("onboard-skip").textContent = editing ? "Show me a bit of everything" : "Skip, show me everything";
    paintNext();
    const box = $("choices"); box.replaceChildren(); box.className = "groups";
    groupsOf(SECTIONS).forEach(([name, list]) => { const wrap = el("section", "group"), into = el("div", "choices"); into.append(...list.map((s) => choice(s.id, picks))); wrap.append(el("h2", "group-name", name), into); box.append(wrap); });
    if (moves()) gsap.fromTo(box.children, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: "expo.out", stagger: 0.04, clearProps: "all" });
  }
  // The last step of the first run: the first three stories, to tap straight into.
  function renderReady() {
    const names = [...picks].map((id) => SECTION.get(id).name);
    $("onboard-count").textContent = "Step 2 of 2";
    $("onboard-title").textContent = "You are all set.";
    $("onboard-lede").textContent = names.length ? "You start with " + short(names) + ". Here are the first three stories." : "You get a bit of everything from all " + TOPICS.length.toLocaleString("en") + " stories. Here are the first three.";
    $("onboard-skip").hidden = true; paintNext();
    const box = $("choices"), list = el("ul", "rows"); box.className = "ready"; box.replaceChildren(list);
    list.append(...ordered().slice(0, 3).map((t) => row(t)));
    if (moves()) gsap.fromTo(list.children, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: "expo.out", stagger: 0.08, clearProps: "all" });
  }
  const groupsOf = (list) => { const g = new Map(); list.forEach((s) => { if (!g.has(s.group)) g.set(s.group, []); g.get(s.group).push(s); }); return [...g]; };
  const short = (names) => (names.length > 3 ? names.slice(0, 3).join(", ") + " and " + (names.length - 3) + " more" : listOf(names));
  function keepPrefs(skip) {
    prefs = { eras: [], themes: [], sections: skip ? [] : [...picks] };
    store.set("prefs", prefs); built = false; changed(); note("picked", { n: prefs.sections.length });
  }
  function finishOnboard() {
    // a shared link to one topic still opens that topic after the first-run questions
    if (editing) { route(); return toast(prefs.sections.length ? "Saved. You start with these now." : "Saved. You get a bit of everything."); }
    location.hash = "#home"; route();
  }
  const toStep = (n) => { step = n; renderStep(); $("onboard").scrollTop = 0; $("onboard-title").focus({ preventScroll: true }); };
  $("onboard-next").onclick = () => {
    if (step === 0) { keepPrefs(false); if (!editing) return toStep(1); }
    finishOnboard();
  };
  $("onboard-back").onclick = () => { if (step) toStep(step - 1); else if (editing) route(); else show("welcome"); };
  $("onboard-skip").onclick = () => { keepPrefs(true); finishOnboard(); };
  $("welcome-go").onclick = () => { showOnboard(); $("onboard-title").focus(); };
  $("welcome-skip").onclick = () => { keepPrefs(true); editing = false; finishOnboard(); };
  $("reset").onclick = () => { showOnboard(); $("onboard").scrollTop = 0; $("onboard-title").focus(); };

  // ---------- feed ----------
  // Today's story leads. Then one from each section you like in turn, best first, a few new ones among them; then the rest
  // of the library the same way. What you have finished goes to the end.
  // Opened from a list (a section, a search, saved stories), the feed follows that list instead, so the next story is the next in it.
  let lane = null; // { key, name, topics } while reading from a list
  function turns(lists, used) {
    const out = [], at = lists.map(() => 0); let going = true;
    while (going) { going = false; lists.forEach((l, k) => { while (at[k] < l.length && used.has(l[at[k]])) at[k]++; if (at[k] < l.length) { used.add(l[at[k]]); out.push(l[at[k]++]); going = true; } }); }
    return out;
  }
  function ordered() {
    const used = new Set(lane ? lane.topics : daily ? [daily] : []), first = [...used];
    if (lane) return [...first, ...TOPICS.filter((t) => !used.has(t))];
    const old = TOPICS.filter((t) => done.has(t.id) && !used.has(t)); old.forEach((t) => used.add(t));
    const like = liked().map((s) => s.topics), news = fresh.filter((t) => !used.has(t)).slice(0, 4);
    const mine = turns([...like, ...(news.length && like.length ? [news] : [])], used);
    return [...first, ...mine, ...turns(SECTIONS.map((s) => s.topics), used), ...TOPICS.filter((t) => !used.has(t)), ...old];
  }
  let built = false, watcher = null, arrival = null;
  // The one piece of motion: when a topic lands, its photo settles and its title rises once.
  function arrive(sec) {
    if (!opened) { waiting = waiting || sec; return; } // hold the first topic's entrance until the opening has finished
    if (pendingAward && pendingAward.t.id !== sec.dataset.id) celebrate(); // moved on from a topic just finished
    if (!moves()) return;
    const lines = sec.querySelectorAll(".cover .text > *");
    gsap.fromTo(lines, { y: 14, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, ease: "expo.out", stagger: 0.07, clearProps: "all" });
    // nudge the swipe hint sideways a few times so people see there is more to the right
    const arrow = sec.querySelector(".hint svg");
    if (arrow) gsap.to(arrow, { x: 6, duration: 0.5, ease: "sine.inOut", repeat: 7, yoyo: true, delay: 0.8 });
  }
  function chevron(dir) {
    const svg = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path");
    svg.setAttribute("viewBox", "0 0 20 20"); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("fill", "none");
    p.setAttribute("d", dir === "down" ? "M4 7.5l6 6 6-6" : dir < 0 ? "M12.5 4 6.5 10l6 6" : "M7.5 4l6 6-6 6");
    p.setAttribute("stroke", "currentColor"); p.setAttribute("stroke-width", "1.8"); p.setAttribute("stroke-linecap", "round"); p.setAttribute("stroke-linejoin", "round");
    svg.append(p); return svg;
  }
  function buildFeed() {
    const feed = $("feed"); feed.replaceChildren();
    if (watcher) watcher.disconnect();
    if (onStage) onStage.disconnect();
    // Only the topic on screen takes focus and moves; the rest wait.
    onStage = new IntersectionObserver((entries) => entries.forEach((e) => { e.target.inert = !e.isIntersecting; e.target.classList.toggle("on", e.isIntersecting); if (e.isIntersecting && e.target.wake) e.target.wake(); }), { root: feed, threshold: 0.55 });
    if (arrival) arrival.disconnect();
    arrival = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { arrive(e.target); arrival.unobserve(e.target); } }), { root: feed, threshold: 0.6 });
    watcher = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { loadTopic(e.target); watcher.unobserve(e.target); } }), { root: feed, rootMargin: "100% 0px" });
    // Every topic gets an empty, full-height place in the feed. Its cards are built when it comes within two screens.
    if (maker) maker.disconnect();
    maker = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) raise(e.target); }), { root: feed, rootMargin: "200% 0px" });
    up = [];
    ordered().forEach((t) => { const s = place(t); feed.append(s); maker.observe(s); });
    built = true;
  }
  let maker = null, onStage = null;
  // The topics that are built, oldest first. Only a few are kept: a long read would otherwise fill the phone's memory with photographs.
  const KEEP = 12;
  let up = [];
  function place(t) { const s = el("section", "topic waiting"); s.id = "t-" + t.id; s.dataset.id = t.id; s.setAttribute("aria-label", t.title); return s; }
  function raise(spot) {
    if (!spot || !spot.classList.contains("waiting")) return spot;
    const s = topicSection(BY_ID.get(spot.dataset.id));
    if (maker) maker.unobserve(spot);
    spot.replaceWith(s); watcher.observe(s); arrival.observe(s); onStage.observe(s);
    up.push(s); if (up.length > KEEP) lower();
    return s;
  }
  // Topics more than four screens away go back to being an empty place of the same height, so nothing on screen moves.
  function lower() {
    const feed = $("feed"), high = feed.clientHeight; if (!high) return;
    const far = up.slice(0, -3).filter((s) => !s.contains(document.activeElement) && Math.abs(s.offsetTop - feed.scrollTop) > high * 4).slice(0, up.length - KEEP);
    far.forEach((s) => {
      [watcher, arrival, onStage].forEach((o) => o.unobserve(s));
      const p = place(BY_ID.get(s.dataset.id)); s.replaceWith(p); maker.observe(p);
    });
    if (far.length) up = up.filter((s) => !far.includes(s));
  }
  function topicSection(t) {
    const sec = el("section", "topic"); sec.id = "t-" + t.id; sec.dataset.id = t.id;
    sec.setAttribute("aria-label", t.title);
    const slides = el("div", "slides"); slides.tabIndex = 0; slides.setAttribute("role", "group");
    slides.setAttribute("aria-label", t.title + ", " + t.cards.length + " cards. Left and right arrow keys move between cards, up and down between stories.");
    // cover
    const cover = slide(); cover.root.classList.add("cover");
    cover.root.style.setProperty("--tint", tintOf(t)[1]); // the era's colour, used only on the rule and era label
    // Above the title: which section it belongs to and how long it takes. A case also says whether it was solved.
    const line = el("p", "chapter"), s0 = homeOf(t), where = el(s0 ? "a" : "span", "chapter-era", labelOf(t)); if (s0) where.href = "#s-" + s0.id;
    line.append(where); if (t.status || t !== daily) line.append(el("span", "chapter-num", t.status || "2 min read"));
    if (t === daily) line.prepend(el("span", "chapter-today", "Today"));
    if (subsOn && !member) line.append(el("span", "chapter-num", t === daily ? "Free today" : "Members"));
    const name = el("h2", "", t.title); name.setAttribute("aria-level", "1"); // each story is a page of its own to a screen reader
    cover.text.append(line, name, el("p", "desc", t.intro || t.cards.length + " photographs. Swipe to see them."));
    if (t.warn) cover.text.append(el("p", "warn", "Before you read: " + t.warn.charAt(0).toLowerCase() + t.warn.slice(1)));
    const part = (seen[t.id] || { n: 0 }).n, on = !done.has(t.id) && part > 0 && part < t.cards.length;
    const hint = el("button", "hint", on ? "Keep reading, card " + (part + 1) : mouse() ? "Read the story" : "Swipe for the story"); hint.type = "button"; hint.append(chevron(1));
    const acts = el("div", "cover-acts"); acts.append(hint);
    if (t.status) { const f = el("button", "hint ghost", "Case file"); f.type = "button"; f.onclick = () => openCase(t); acts.append(f); }
    cover.text.append(acts);
    slides.append(cover.root);
    // Without a subscription, a topic shows its first card and then a card that offers the rest. Today's story is always whole.
    const locked = !unlocked(t) && t.cards.length > FREE_CARDS, shown = locked ? FREE_CARDS : t.cards.length;
    // A whole topic ends with one question. Answering it right is what finishes the topic.
    const ask = !locked && Array.isArray(QUIZ[t.id]) && QUIZ[t.id].length === 4 ? QUIZ[t.id] : null, last = shown + (locked || ask ? 1 : 0);
    (locked ? t.cards.slice(0, FREE_CARDS) : t.cards).forEach((card) => {
      const s = slide(), title = wikiOf(card); s.root.dataset.card = title; s.root.card = card; s.root.topic = t;
      if (typeof card === "string") s.text.append(el("h3", "", title.replace(/ \(.*\)$/, "")));
      else { // written card: the words are ready before Wikipedia answers
        s.text.append(el("h3", "", card.title), el("p", "desc", card.top || WAIT));
        if (card.bottom || !card.top) s.text.append(el("p", "after", card.bottom || ""));
        if (!card.top) { s.root.classList.add("waiting"); getWords().catch(() => {}); }
        if (card.cap) s.text.append(el("p", "cap", "Pictured: " + card.cap));
        if (t.status && card === t.cards[t.cards.length - 1]) { const f = el("button", "file-link", "Open the case file"); f.type = "button"; f.append(chevron(1)); f.onclick = () => openCase(t); s.text.append(f); }
      }
      slides.append(s.root);
    });
    if (locked) {
      const g = slide(), left = t.cards.length - shown; g.root.classList.add("gate"); g.photo.replaceChildren();
      const mark = document.createElementNS(NS, "svg"); mark.setAttribute("class", "emblem"); mark.setAttribute("aria-hidden", "true"); buildEmblem(mark); g.photo.append(mark);
      const see = el("button", "btn", samples ? "Get the app" : "See the subscription"); see.type = "button"; see.onclick = () => openPaywall();
      g.text.append(el("h3", "", left + " more " + (left === 1 ? "card" : "cards") + " in this story"), el("p", "desc", samples ? "The rest is in the " + APP + " app. Today\u2019s story is free here, all of it." : "Subscribers read every story to the end. Today\u2019s story is free for everyone."), see);
      slides.append(g.root);
    }
    if (ask) {
      const q = slide(); q.root.classList.add("ask"); q.photo.replaceChildren(); // the topic's first photograph goes behind it, see fillCard
      // a seal on the panel's top edge: the wreath around a question mark, which becomes a tick once answered
      const seal = el("div", "ask-seal"), crest = document.createElementNS(NS, "svg"); crest.setAttribute("class", "emblem"); crest.setAttribute("aria-hidden", "true");
      buildEmblem(crest, "?");
      const tick = document.createElementNS(NS, "path"); tick.setAttribute("class", "ask-tick"); tick.setAttribute("d", "M48 61l8.5 8.5L73 52"); tick.setAttribute("pathLength", "1"); crest.append(tick);
      seal.append(crest);
      const note = el("p", "ask-note"); note.setAttribute("aria-live", "polite");
      // the three answers in an order that is mixed, but the same every time for this topic
      let h = 0; for (const ch of t.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      const answers = [1, 2, 3].map((i) => ({ text: ask[i], right: i === 1 })), order = [[0, 1, 2], [1, 0, 2], [2, 1, 0], [0, 2, 1], [1, 2, 0], [2, 0, 1]][h % 6].map((i) => answers[i]);
      let tries = 0;
      const buttons = order.map((a, i) => {
        const b = el("button", "answer"), num = el("span", "numeral", ["I", "II", "III"][i]); b.type = "button"; num.setAttribute("aria-hidden", "true");
        b.append(num, el("span", "answer-text", a.text));
        b.onclick = () => {
          tries++;
          if (!a.right) {
            b.disabled = true; b.classList.add("wrong"); note.textContent = "Not that one. Have another go."; buzz();
            if (moves()) gsap.fromTo(b, { x: 0 }, { keyframes: { x: [0, -7, 6, -4, 2, 0] }, duration: 0.36, ease: "power1.out", clearProps: "transform" });
            return;
          }
          const far = complete(t, true); // how far along its era this topic takes you
          settle((tries === 1 ? "Right, first time." : "Right.") + (far ? " " + far : ""));
          if (moves()) {
            gsap.fromTo(tick, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.45, delay: 0.1, ease: "power2.out" });
            gsap.fromTo(seal, { scale: 1 }, { scale: 1.14, duration: 0.16, ease: "power2.out", yoyo: true, repeat: 1, clearProps: "transform" });
            gsap.fromTo(b, { scale: 0.97 }, { scale: 1, duration: 0.35, ease: "back.out(2.2)", clearProps: "transform" });
          }
        };
        return b;
      });
      const settle = (words) => { buttons.forEach((b, i) => { b.disabled = true; if (order[i].right) b.classList.add("right"); }); seal.classList.add("won"); note.textContent = words;
        const inLane = lane && lane.topics.indexOf(t), on = (lane && inLane >= 0 && lane.topics.slice(inLane + 1).find((x) => !done.has(x.id))) || related(t)[0]; if (on) { const a = el("a", "read-next"); a.href = "#t-" + on.id; a.append(el("span", "", "Next: "), el("b", "", on.title), chevron(1)); note.append(" ", a); } };
      q.text.append(seal, el("p", "ask-lead", "One question to finish"), el("h3", "", ask[0]), ...buttons, note);
      if (done.has(t.id)) settle("You have answered this one.");
      slides.append(q.root);
    }
    // Across the top: one segment for each card, filling as you swipe.
    const track = el("div", "track"), fills = Array.from({ length: last }, () => { const seg = el("i"), fill = el("b"); seg.append(fill); track.append(seg); return fill; });
    track.setAttribute("aria-hidden", "true");
    // Along the bottom: where you are, then About, Share and Save. The arrows show only where there is a mouse.
    const bar = el("div", "bar"), count = el("span", "pager", ""), actions = el("div", "bar-actions");
    const prev = el("button", "step prev"), next = el("button", "step next"), save = el("button", "save", "Save");
    prev.append(chevron(-1)); next.append(chevron(1)); count.setAttribute("aria-live", "polite");
    prev.type = next.type = save.type = "button";
    prev.setAttribute("aria-label", "Previous card"); next.setAttribute("aria-label", "Next card");
    const go = (d) => slides.scrollBy({ left: d * slides.clientWidth, behavior: reduced() ? "auto" : "smooth" });
    prev.onclick = () => go(-1); next.onclick = () => go(1); hint.onclick = () => (on ? go(part + 1) : go(1));
    sec.go = go;
    const here = () => Math.round(slides.scrollLeft / Math.max(1, slides.clientWidth));
    const cardHere = () => { const node = slides.children[here()]; return node && node.card ? node : null; };
    const about = iconButton("About this card", "M12 11v6M12 7.2v.1", true), share = iconButton("Share", "M12 15V4M8 7.5 12 3.5l4 4M6 11.5v8h12v-8");
    about.onclick = () => openInfo(t, cardHere() || slides.querySelector(".slide[data-card]"));
    share.onclick = () => { const c = cardHere(); shareTopic(t, c ? c.card : null); };
    const label = el("span", "save-label"); save.textContent = ""; save.append(label);
    const paintSave = () => {
      const on = saved.has(t.id); label.textContent = on ? "Saved" : "Save"; save.setAttribute("aria-pressed", String(on));
      if (on) { const c = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path"); c.setAttribute("viewBox", "0 0 16 16"); c.setAttribute("aria-hidden", "true"); p.setAttribute("d", "M3 8.5l3.2 3.2L13 4.8"); p.setAttribute("pathLength", "1"); c.append(p); label.prepend(c); }
    };
    sec.paintSave = paintSave;
    save.onclick = () => (accountsOn && !session && !saved.has(t.id) && !store.get("phone-only", false) ? askSignIn("save this", toggleSave) : toggleSave());
    const toggleSave = () => {
      saved.has(t.id) ? saved.delete(t.id) : saved.add(t.id); store.set("saved", [...saved]); changed();
      const on = saved.has(t.id);
      if (on) { buzz(); setTimeout(offerProfile, 900); note("save", { id: t.id }); }
      if (!moves()) return paintSave();
      // the old label blurs out, the new one blurs in, and the button pulses once to confirm
      gsap.timeline()
        .to(label, { autoAlpha: 0, scale: 0.9, filter: "blur(4px)", duration: 0.1, ease: "power1.in" })
        .call(() => { paintSave(); const tick = label.querySelector("path"); if (tick) gsap.fromTo(tick, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.3, delay: 0.08, ease: "power2.out" }); })
        .to(label, { autoAlpha: 1, scale: 1, filter: "blur(0px)", duration: 0.25, ease: "power2.out", clearProps: "all" })
        .fromTo(save, { scale: 1 }, { scale: on ? 1.08 : 0.96, duration: 0.12, ease: "power2.out", yoyo: true, repeat: 1, clearProps: "all" }, 0.1);
    };
    paintSave();
    let at = -1;
    const paintPager = () => {
      const wide = Math.max(1, slides.clientWidth), x = slides.scrollLeft / wide, i = Math.round(x);
      fills.forEach((f, k) => (f.style.transform = "scaleX(" + Math.max(0, Math.min(1, x - k)) + ")"));
      // The words travel a little further than the photograph, so a swipe has depth.
      if (!reduced()) [Math.floor(x), Math.ceil(x)].forEach((k) => {
        const node = slides.children[k], off = k - x; if (!node) return;
        const words = node.querySelector(".text"); if (words && !node.classList.contains("ask")) { words.style.translate = off ? (off * 64).toFixed(1) + "px 0" : ""; words.style.opacity = off ? String(Math.max(0, 1 - Math.abs(off) * 1.5)) : ""; }
      });
      if (i === at || !slides.clientWidth) return;
      at = i;
      [...slides.children].forEach((node, k) => { node.inert = k !== i; node.classList.toggle("now", k === i); });
      count.textContent = i === 0 ? t.cards.length + " short cards" : i > shown ? (locked ? "For subscribers" : "One question") : i + " of " + t.cards.length;
      prev.disabled = i === 0; next.disabled = i === last; about.hidden = i > shown;
      ready(i);
      const read = Math.min(i, shown);
      if (read > 0 && !(seen[t.id] && seen[t.id].n >= read)) { seen[t.id] = { n: read, at: Date.now() }; store.set("seen", seen); changed(); }
      if (i === 3 && !saved.size && !store.get("tip-save", false)) { store.set("tip-save", true); toast("Like this one? Tap Save and it is kept on the Saved tab."); }
      if (t === daily && i === t.cards.length) markRead();
      if (!locked && !ask && i === t.cards.length) complete(t);
      else if (pendingAward && pendingAward.t === t) celebrate();
    };
    // The photograph in view and the next two are fetched ahead of the swipe.
    const ready = (i) => { if (sec.loaded) [...slides.children].slice(Math.max(0, i - 1), i + 3).forEach((node) => node.querySelectorAll("img[data-src]").forEach((im) => { im.src = im.dataset.src; im.removeAttribute("data-src"); })); };
    sec.wake = () => { paintPager(); ready(Math.max(0, at)); };
    slides.addEventListener("scroll", () => requestAnimationFrame(paintPager), { passive: true });
    actions.append(about, share, save); bar.append(count, actions);
    sec.append(slides, track, prev, next, bar);
    return sec;
  }
  function slide() {
    const root = el("article", "slide"), photo = el("figure", "photo"), text = el("div", "text");
    photo.append(el("div", "status"));
    root.append(photo, text);
    return { root, photo, text };
  }
  // Fill a topic's slides the first time it comes near the screen.
  function loadTopic(sec) {
    const cards = [...sec.querySelectorAll(".slide[data-card]")], cover = sec.querySelector(".cover");
    Promise.all(cards.map((node, i) => fillCard(node, i === 0 ? cover : null))).then(() => { sec.loaded = true; if (sec.wake) sec.wake(); });
  }
  function fillCard(node, cover) {
    const photo = node.querySelector(".photo"), title = node.dataset.card;
    const other = typeof node.card === "object" && node.card.photo;
    return Promise.all([summary(title), other ? summary(other) : null]).then(([d, p]) => {
      const pic = p && p.image ? p : d; // the picture may come from another article; the words and link never do
      node.about = { title: d.title, link: d.link, credit: pic.credit };
      setPhoto(photo, pic, d.title);
      if (cover) setPhoto(cover.querySelector(".photo"), pic, "", true);
      const behind = cover && cover.parentNode.querySelector(".ask .photo"); // the same photograph, dimmed, behind the question
      if (behind) setPhoto(behind, { image: pic.backup || pic.image }, "");
    }).catch(() => plain(photo));
  }
  // No picture, or it would not load: the wreath on oxblood, so a card never looks broken.
  function plain(fig, retry) {
    if (fig.querySelector(".blank")) return;
    const b = el("div", "blank"), mark = document.createElementNS(NS, "svg"); mark.setAttribute("class", "emblem"); mark.setAttribute("aria-hidden", "true"); buildEmblem(mark); b.append(mark);
    const status = fig.querySelector(".status"); if (status) status.remove();
    fig.append(b);
    if (retry) { const r = el("button", "btn light", "Load the photograph"); r.type = "button"; r.onclick = () => { b.remove(); retry(); }; b.append(r); }
  }
  // The small version shows at once, softly out of focus, and the full one fades in over it.
  function setPhoto(fig, pic, alt, first) {
    if (!pic.image) return plain(fig);
    fig.querySelectorAll("img").forEach((n) => n.remove());
    const img = el("img", "full"); img.decoding = "async"; img.alt = alt;
    if (pic.size && pic.size.width && pic.size.height) { img.width = pic.size.width; img.height = pic.size.height; }
    const small = pic.backup && pic.backup !== pic.image ? el("img", "soft") : null;
    const done = () => { const s = fig.querySelector(".status"); if (s) s.remove(); };
    if (small) { small.alt = ""; small.decoding = "async"; small.onload = () => { small.classList.add("ready"); done(); }; small.onerror = () => small.remove(); }
    let tries = 0;
    img.onload = () => { img.classList.add("ready"); done(); if (small) setTimeout(() => small.remove(), 500); };
    img.onerror = () => {
      if (++tries === 1) { setTimeout(() => { img.src = pic.image + "?r=1"; }, 1500); return; }
      img.remove(); if (small && small.isConnected && small.complete && small.naturalWidth) return; // keep the small one
      plain(fig, () => setPhoto(fig, pic, alt, true));
    };
    if (first) { img.fetchPriority = "high"; if (small) small.src = pic.backup; img.src = pic.image; }
    else { img.dataset.src = pic.image; if (small) small.dataset.src = pic.backup; }
    if (small) fig.prepend(small, img); else fig.prepend(img);
  }

  // ---------- about a card ----------
  function iconButton(label, d, ring) {
    const b = el("button", "icon"), svg = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path"); b.type = "button"; b.setAttribute("aria-label", label);
    svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); p.setAttribute("d", d);
    if (ring) { const c = document.createElementNS(NS, "circle"); c.setAttribute("cx", 12); c.setAttribute("cy", 12); c.setAttribute("r", 9); svg.append(c); }
    svg.append(p); b.append(svg); return b;
  }
  // The topics closest to this one, the unfinished ones first.
  const related = (t) => { const near = (RELATED[t.id] || []).map((id) => BY_ID.get(id)).filter(Boolean); return [...near.filter((x) => !done.has(x.id)), ...near.filter((x) => done.has(x.id))]; };
  // The article behind the card, who took the photograph and under what licence, and a way to report a mistake.
  function openInfo(t, node) {
    const sheet = $("info"), a = (node && node.about) || {}, card = node && typeof node.card === "object" ? node.card : null;
    $("info-title").textContent = card ? card.title : a.title || t.title;
    $("info-credit").textContent = a.credit ? "Photograph: " + (a.credit.by ? a.credit.by + ", " : "") + a.credit.lic + "." : "This card has no photograph yet.";
    const read = $("info-read"), pic = $("info-photo"), rep = $("info-report"), shut = () => sheet.close();
    read.hidden = !a.link; if (a.link) { read.href = a.link; read.onclick = (e) => { e.preventDefault(); shut(); openReader(a.title); }; }
    pic.hidden = !a.credit; if (a.credit) { pic.href = a.credit.page; pic.onclick = (e) => { e.preventDefault(); shut(); openReader("", a.credit.page, "About this photograph"); }; }
    rep.href = "support.html?" + new URLSearchParams({ id: t.id, topic: t.title, card: card ? card.title : a.title || "" }) + "#report-title";
    const near = related(t); $("info-near").hidden = !near.length;
    $("info-list").replaceChildren(...near.map((x) => { const li = el("li"), a = el("a", "", x.title); a.href = "#t-" + x.id; a.onclick = shut; li.append(a); return li; }));
    if (!sheet.open) sheet.showModal();
    $("info-title").focus();
  }
  $("info-close").onclick = () => $("info").close();
  $("info").addEventListener("click", (e) => { if (e.target === $("info")) $("info").close(); });
  function openTopic(id) {
    if (lane && !lane.topics.includes(BY_ID.get(id))) { lane = null; built = false; }
    show("feed"); if (!built) buildFeed();
    requestAnimationFrame(() => { const s = raise($("t-" + id)); if (s) { s.scrollIntoView({ behavior: "instant" }); s.querySelector(".slides").scrollLeft = 0; } });
  }

  // ---------- badges ----------
  // A badge is earned by finishing every topic in an era, or every topic of one kind of story. Reading one topic
  // to its last card counts towards its badges; it does not earn one by itself. Kept in this browser, like saved topics.
  const done = new Set(ids("done"));
  const COLLECTIONS = [...uniq("era").map((name) => ({ key: "era", name })), ...uniq("theme").map((name) => ({ key: "theme", name }))]
    .map((c) => ({ key: c.key, name: c.name, topics: TOPICS.filter((t) => t[c.key] === c.name) })).filter((c) => c.topics.length > 1);
  const have = (c) => c.topics.filter((t) => done.has(t.id)).length;
  const whole = (c) => have(c) === c.topics.length;
  // The badge itself: the wreath around the number of topics it takes, or around a photograph once it is earned.
  function badgeArt(box, item, earned) {
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("aria-hidden", "true"); box.append(svg);
    const parts = buildEmblem(svg, earned ? "" : String(item.topics.length));
    if (earned) {
      const photo = el("span", "badge-photo"); box.append(photo); parts.photo = photo;
      // the first card in the collection that has a photograph
      const cards = item.topics.flatMap((t) => t.cards);
      const tryCard = (i) => { if (i < cards.length) summary(picOf(cards[i])).then((d) => {
        const src = d.thumb || d.backup || d.image; if (!src) return tryCard(i + 1);
        const img = el("img"); img.alt = ""; img.onerror = () => { img.remove(); tryCard(i + 1); }; img.src = src; photo.append(img);
      }).catch(() => tryCard(i + 1)); };
      tryCard(0);
    }
    return parts;
  }
  let pendingAward = null, awardTimer = 0;
  function complete(t, quiet) {
    if (done.has(t.id)) return "";
    const before = COLLECTIONS.filter(whole);
    done.add(t.id); store.set("done", [...done]); changed(); note("finished", { id: t.id });
    const won = COLLECTIONS.filter((c) => whole(c) && !before.includes(c));
    if (!won.length) { const c = COLLECTIONS.find((x) => x.key === "era" && x.name === t.era), text = c ? have(c) + " of " + c.topics.length + " in " + c.name + "." : ""; if (text && !quiet) toast("Story finished. " + text); return text; }
    pendingAward = { t, won };
    // leave time to read the last card; moving on sooner shows it at once
    clearTimeout(awardTimer); awardTimer = setTimeout(celebrate, 4000);
    return "";
  }
  function celebrate() {
    clearTimeout(awardTimer);
    const a = pendingAward; if (!a) return;
    if (!$("award").hidden || document.querySelector("dialog[open]")) { awardTimer = setTimeout(celebrate, 1500); return; } // one thing at a time
    pendingAward = null;
    const first = a.won[0], rest = a.won.slice(1), earned = COLLECTIONS.filter(whole).length;
    buzz(true);
    crestMoment({
      draw: (art) => badgeArt(art, first, true), title: "Congratulations.",
      line: "You finished all " + first.topics.length + " stories in " + first.name + " and earned its badge.",
      extra: rest.length ? "That also earns the " + listOf(rest.map((c) => c.name)) + (rest.length > 1 ? " badges." : " badge.") : earned + " of " + COLLECTIONS.length + " badges earned.",
      yes: "See all your badges", onYes: () => { location.hash = "#you"; show("you"); renderYou(); $("badges-block").scrollIntoView(); }
    });
  }
  // A full screen in the crest's colours for something worth stopping at: a badge earned, or a profile made.
  function crestMoment(m) {
    const node = $("award"), art = $("award-art"); art.replaceChildren();
    const parts = m.draw(art);
    $("award-title").textContent = m.title; $("award-line").textContent = m.line; $("award-extra").textContent = m.extra || ""; $("award-extra").hidden = !m.extra;
    $("award-see").textContent = m.yes;
    const under = [...VIEWS, "tabs"].map($); under.forEach((n) => (n.inert = true));
    node.hidden = false; node.scrollTop = 0; themeColor("#5A1414");
    const close = (yes) => {
      node.hidden = true; under.forEach((n) => (n.inert = false)); removeEventListener("keydown", onKey);
      themeColor(current === "feed" ? "#1B1814" : "#F3EEE6");
      if (yes) m.onYes();
    };
    const onKey = (e) => { if (e.key === "Escape") close(false); };
    addEventListener("keydown", onKey);
    $("award-see").onclick = () => close(true); $("award-close").onclick = () => close(false);
    $("award-see").focus({ preventScroll: true });
    if (!moves()) return;
    const lines = [...node.querySelectorAll(".greet > *, .onboard-actions > *")].filter((n) => !n.hidden);
    gsap.set(parts.stems, { strokeDasharray: 1, strokeDashoffset: 1 });
    gsap.timeline({ defaults: { ease: "expo.out" } })
      .fromTo(node, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25, ease: "power1.out", clearProps: "opacity,visibility" }, 0)
      .to(parts.stems, { strokeDashoffset: 0, duration: 0.8, ease: "power2.out" }, 0.1)
      .from(parts.leaves, { scale: 0, duration: 0.55, svgOrigin: (i, n) => n.dataset.o, stagger: (i, n) => 0.18 + n.dataset.i * 0.05 }, 0)
      .fromTo(parts.photo, { scale: 0.6, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.7, ease: "back.out(1.6)", clearProps: "all" }, 0.45)
      .fromTo(lines, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.08, clearProps: "all" }, 0.7);
  }
  // A badge in the list. Tapping it opens the list of topics it needs.
  function badgeItem(item) {
    const got = whole(item), li = el("li"), box = el("button", "badge" + (got ? "" : " locked")), art = el("span", "badge-art");
    box.type = "button";
    box.onclick = () => { location.hash = "#b-" + COLLECTIONS.indexOf(item); };
    badgeArt(art, item, got);
    const label = el("span", "", item.name);
    label.append(el("small", "", got ? "Earned" : have(item) + " of " + item.topics.length + " finished"));
    box.append(art, label); li.append(box); return li;
  }

  // ---------- small messages ----------
  let toastTimer = 0;
  function toast(text) {
    const n = $("toast"); n.textContent = text; n.hidden = false;
    n.classList.toggle("high", current === "feed"); // on the feed it stays clear of the words and the buttons
    clearTimeout(toastTimer); toastTimer = setTimeout(() => (n.hidden = true), 4500);
    if (moves()) gsap.fromTo(n, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: "power2.out", clearProps: "all" });
  }

  // ---------- the phone's own features ----------
  // Inside the iPhone or Android app these come from Capacitor; on the website they are missing and the browser's own are used.
  const phone = (name) => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[name]) || null;
  // A tap you can feel: a light one on saving, a stronger one when a badge is earned.
  function buzz(done) {
    const h = phone("Haptics");
    try {
      if (h) (done ? h.notification({ type: "SUCCESS" }) : h.impact({ style: "LIGHT" })).catch(() => {});
      else if (navigator.vibrate) navigator.vibrate(done ? [12, 60, 12] : 10);
    } catch (e) {}
  }

  // ---------- share ----------
  // The message says what is being shared, then gives a link that opens it and a link to get the app.
  async function shareTopic(t, card) {
    const cfg = window.HL_CONFIG || {};
    const site = String(cfg.siteUrl || location.origin + location.pathname).replace(/index\.html$/, ""), get = String(cfg.downloadUrl || "");
    const link = site + "t/" + t.id + ".html"; // a page of its own, so the message shows the photograph and title
    const what = card && typeof card === "object" ? "\u201C" + card.title + "\u201D, from \u201C" + t.title + "\u201D on " + APP + ". " + card.top
      : "\u201C" + t.title + "\u201D on " + APP + ". " + (t.intro || "");
    const text = what + "\n\n" + (get ? "Read it here: " + link + "\nGet " + APP + ": " + get : "Get " + APP + " and read the rest:");
    const data = get ? { title: t.title, text } : { title: t.title, text, url: link };
    const sheet = phone("Share"); // the app's share sheet
    if (sheet) { try { await sheet.share(data); } catch (e) {} return; }
    if (navigator.share) { try { await navigator.share(data); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(get ? text : text + " " + link); toast("Copied. Paste it into a message to share it."); }
    catch (e) { toast("Sharing is not available in this browser."); }
  }

  // ---------- reader ----------
  // "Read more" opens the Wikipedia article in a sheet inside the app. The article is fetched as plain HTML and shown
  // in a frame that cannot run scripts. Links to other articles open in the same sheet; anything else opens outside.
  const reader = $("reader"), frame = $("reader-frame");
  let trail = [];
  const READER_CSS = "html{-webkit-text-size-adjust:100%}body{margin:0;padding:16px 18px 48px;font:17px/1.55 Georgia,'Times New Roman',serif;color:#17140F;background:#F3EEE6;overflow-wrap:anywhere}" +
    "img,video{max-width:100%;height:auto}table{display:block;max-width:100%;overflow-x:auto}figure,.infobox,.thumb,.tright,.tleft,.floatright,.floatleft{float:none!important;width:auto!important;max-width:100%!important;margin:12px 0!important}" +
    "a{color:#5A1414}h1,h2,h3{line-height:1.2}.mw-editsection,.navbox,.navbox-styles,.ambox,.sidebar,.noprint,.mw-empty-elt,.sistersitebox,.portalbox{display:none!important}";
  function openReader(title, url, label) {
    trail = [];
    if (!reader.open) { if (reader.showModal) reader.showModal(); else reader.setAttribute("open", ""); }
    readerGo({ title, url, label });
  }
  function closeReader() { if (reader.close) reader.close(); else reader.removeAttribute("open"); frame.removeAttribute("srcdoc"); frame.removeAttribute("src"); trail = []; }
  // Wikipedia is trusted, but the page is still somebody else's: anything that could run, send or load a page is taken out.
  function clean(doc) {
    doc.querySelectorAll("script, base, iframe, frame, object, embed, form, input, button, meta[http-equiv]").forEach((n) => n.remove());
    doc.querySelectorAll("*").forEach((n) => [...n.attributes].forEach((a) => { if (/^on/i.test(a.name) || (/^(href|src|xlink:href|action|formaction)$/i.test(a.name) && /^\s*(javascript|vbscript|data:text)/i.test(a.value))) n.removeAttribute(a.name); }));
  }
  const decoded = (x) => { try { return decodeURIComponent(x); } catch (e) { return x; } };
  async function readerGo(item, back) {
    if (!back) trail.push(item);
    $("reader-back").hidden = trail.length < 2;
    $("reader-title").textContent = item.label || item.title;
    const status = $("reader-status");
    status.hidden = false; status.textContent = "Loading\u2026"; frame.hidden = true;
    const reveal = () => { if (trail[trail.length - 1] === item) { status.hidden = true; frame.hidden = false; } };
    const direct = (address) => { frame.removeAttribute("srcdoc"); frame.onload = reveal; frame.src = address; };
    if (item.url) return direct(item.url);
    try {
      const res = await fetch("https://en.wikipedia.org/api/rest_v1/page/html/" + encodeURIComponent(item.title.replace(/ /g, "_")) + "?redirect=true");
      if (!res.ok) throw new Error("HTTP " + res.status);
      const doc = new DOMParser().parseFromString(await res.text(), "text/html");
      if (trail[trail.length - 1] !== item) return; // moved on while it was loading
      clean(doc);
      doc.querySelectorAll("img").forEach((n) => n.setAttribute("loading", "lazy"));
      const base = doc.createElement("base"); base.setAttribute("href", "https://en.wikipedia.org/wiki/"); doc.head.prepend(base);
      const style = doc.createElement("style"); style.textContent = READER_CSS; doc.head.append(style);
      const h1 = doc.createElement("h1"); h1.textContent = item.title; doc.body.prepend(h1);
      frame.removeAttribute("src");
      frame.onload = () => {
        reveal();
        const inside = frame.contentDocument; if (!inside) return;
        inside.addEventListener("click", (e) => {
          const a = e.target.closest ? e.target.closest("a[href]") : null; if (!a) return;
          e.preventDefault();
          const jump = (id) => { const n = id && inside.getElementById(decoded(id)); if (n) n.scrollIntoView(); };
          const raw = a.getAttribute("href") || "";
          if (raw.startsWith("#")) return jump(raw.slice(1));
          let u; try { u = new URL(a.href); } catch (err) { return; }
          if (u.hostname === "en.wikipedia.org") {
            const m = u.pathname.match(/^\/wiki\/([^:]+)$/); if (!m) return; // pictures and help pages stay shut
            const next = decoded(m[1]).replace(/_/g, " ");
            if (next === item.title.replace(/_/g, " ") && u.hash) return jump(u.hash.slice(1));
            readerGo({ title: next });
          } else if (/^https?:$/.test(u.protocol)) window.open(u.href, "_blank", "noopener");
        });
      };
      frame.srcdoc = "<!doctype html>" + doc.documentElement.outerHTML;
    } catch (e) {
      if (trail[trail.length - 1] !== item) return;
      if (navigator.onLine === false) { status.textContent = "This article needs a connection. Try again when you are back online."; return; }
      direct(wikiLink(item.title)); // the plain page, if the tidy copy could not be fetched
    }
  }
  $("reader-close").onclick = closeReader;
  $("reader-back").onclick = () => { if (trail.length > 1) { trail.pop(); readerGo(trail[trail.length - 1], true); } };
  reader.addEventListener("click", (e) => { if (e.target === reader) closeReader(); });
  reader.addEventListener("close", () => { frame.removeAttribute("srcdoc"); frame.removeAttribute("src"); trail = []; });

  // ---------- profile ----------
  // A name and a picture, kept on this phone (and with the account, once accounts are on). The pictures are portraits
  // that already appear in the library, all in the public domain: [article, which part to show in percent, zoom, name].
  const FACES = [
    ["Mask of Tutankhamun", 50, 28, 1.5, "Tutankhamun"], ["Cleopatra", 50, 35, 1.2, "Cleopatra"], ["Joan of Arc", 55, 0, 1.9, "Joan of Arc"], ["Mansa Musa", 45, 12, 1.7, "Mansa Musa"], ["Genghis Khan", 50, 45, 1.4, "Genghis Khan"],
    ["Leonardo da Vinci", 50, 0, 1, "Leonardo da Vinci"], ["Girl with a Pearl Earring", 50, 35, 1.3, "Girl with a Pearl Earring"], ["Elizabeth I", 50, 8, 2.2, "Elizabeth I"], ["Oda Nobunaga", 50, 10, 2.1, "Oda Nobunaga"], ["Napoleon", 50, 12, 3, "Napoleon"],
    ["Harriet Tubman", 55, 8, 2, "Harriet Tubman"], ["Sitting Bull", 50, 32, 1.9, "Sitting Bull"], ["Marie Curie", 50, 20, 1.6, "Marie Curie"], ["Wojtek (bear)", 100, 45, 1.8, "Wojtek the bear"]
  ];
  const initials = (name) => { const w = cleanName(name).split(" ").filter(Boolean).map((x) => [...x][0]); return (w.length > 1 ? w[0] + w[w.length - 1] : w[0] || "").toUpperCase(); };
  // The round picture. The initials sit underneath, so a photograph that cannot load never leaves a hole.
  function face(who) {
    const box = el("span", "face"), f = FACES.find((x) => x[0] === who.pic), src = f && photoRow(f[0]);
    box.append(el("b", "", initials(who.name)));
    if (src) {
      const img = el("img"), at = f[1] + "% " + f[2] + "%"; img.alt = ""; img.style.objectPosition = img.style.transformOrigin = at; img.style.transform = "scale(" + f[3] + ")";
      img.onerror = again; img.src = f[3] > 1.5 ? src.src : src.sm; box.append(img);
    }
    return box;
  }
  // The picture inside the wreath
  function crestFace(box, who) {
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("aria-hidden", "true"); box.replaceChildren(svg);
    const parts = buildEmblem(svg, ""), photo = el("span", "badge-photo"); photo.append(face(who)); box.append(photo); parts.photo = photo; return parts;
  }
  const mySheet = $("profile"), makeForm = $("profile-form"), remindForm = $("remind-form"), eraseForm = $("erase-form");
  let draftPic = "", firstTime = false;
  const openMine = (which) => {
    [makeForm, remindForm, eraseForm].forEach((f) => (f.hidden = f !== which)); mySheet.setAttribute("aria-labelledby", which.querySelector("h2").id);
    $("toast").hidden = true;
    if (!mySheet.open) { if (mySheet.showModal) mySheet.showModal(); else mySheet.setAttribute("open", ""); }
    mySheet.scrollTop = 0; which.querySelector("h2").focus({ preventScroll: true });
  };
  const closeMine = () => { if (mySheet.close) mySheet.close(); else mySheet.removeAttribute("open"); };
  const paintDraft = () => crestFace($("profile-art"), { name: $("profile-name").value, pic: draftPic });
  function editProfile() {
    firstTime = !profile; draftPic = profile ? profile.pic : ""; $("profile-name").value = profile ? profile.name : ""; $("profile-error").hidden = true;
    const kept = saved.size === 1 ? TOPICS.find((t) => saved.has(t.id)) : null;
    $("profile-title").textContent = firstTime ? "Create your profile" : "Edit your profile";
    $("profile-lede").textContent = !firstTime ? "Your name and picture, as they show in the app."
      : (kept ? "\u201C" + kept.title + "\u201D is saved. " : saved.size ? saved.size.toLocaleString("en") + " stories are saved. " : "") + "Add a name and a picture, and what you save, read and earn is kept together there.";
    $("profile-where").textContent = session ? "Kept with your account." : "This stays on your phone. No email needed.";
    $("profile-go").textContent = firstTime ? "Create my profile" : "Save";
    const pick = (pic, words, art) => {
      const li = el("li"), b = el("button", "face-pick"); b.type = "button"; b.setAttribute("aria-label", words); b.setAttribute("aria-pressed", String(draftPic === pic)); b.append(art);
      b.onclick = () => { draftPic = pic; $("profile-faces").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); paintDraft(); buzz(); };
      li.append(b); return li;
    };
    $("profile-faces").replaceChildren(pick("", "Your initials", face({ name: $("profile-name").value || "", pic: "" })), ...FACES.map((f) => pick(f[0], f[4], face({ name: "", pic: f[0] }))));
    paintDraft(); openMine(makeForm);
  }
  $("profile-name").oninput = () => { paintDraft(); $("profile-faces").querySelector("b").textContent = initials($("profile-name").value); $("profile-error").hidden = true; };
  // After the first save, once: everything is already kept, this only gives it a home. Turning it down is remembered.
  function offerProfile() {
    if (profile || store.get("asked-profile", false) || !saved.size) return;
    if (document.querySelector("dialog[open]") || !$("award").hidden) return;
    store.set("asked-profile", true); editProfile();
  }
  makeForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = cleanName($("profile-name").value), was = firstTime;
    if (!name) { $("profile-error").textContent = "Type a name first. Anything you like."; $("profile-error").hidden = false; return $("profile-name").focus(); }
    profile = { name, pic: draftPic }; store.set("profile", profile); store.set("asked-profile", true); changed();
    if (current === "you") renderYou();
    if (was && notifier() && !reminder) return openMine(remindForm); // only inside the phone app, where it is one tap
    closeMine();
    if (was) welcomeMember(); else toast("Profile saved.");
  });
  $("remind-form").addEventListener("submit", async (e) => { e.preventDefault(); $("reminder-time").value = $("remind-time").value; await setReminder(); closeMine(); welcomeMember(); });
  $("remind-no").onclick = () => { closeMine(); welcomeMember(); };
  $("profile-close").onclick = () => { const later = firstTime; closeMine(); if (later) toast("You can do this any time, on the Profile tab."); };
  function welcomeMember() {
    const n = saved.size, mine = liked().map((s) => s.name);
    buzz(true);
    crestMoment({
      draw: (art) => crestFace(art, profile), title: "Welcome, " + profile.name + ".",
      line: n ? (n === 1 ? "Your first saved story is" : "Your " + n.toLocaleString("en") + " saved stories are") + " on the Saved tab, and your badges and reading days are on your profile." : "Your badges and reading days are on your profile.",
      extra: mine.length ? "You start with " + short(mine) + "." : "",
      yes: "See my profile", onYes: () => { location.hash = "#you"; route(); $("you").scrollTop = 0; }
    });
  }
  function paintMe() {
    $("me-art").hidden = !profile; if (profile) crestFace($("me-art"), profile);
    $("me-name").textContent = profile ? profile.name : "Your profile";
    const [y, m] = String(store.get("first", todayKey)).split("-").map(Number);
    $("me-since").textContent = profile ? "Reading since " + new Date(y, m - 1, 1).toLocaleDateString("en", { month: "long", year: "numeric" }) : "Add a name and a picture to make it yours.";
    $("me-edit").textContent = profile ? "Edit profile" : "Create your profile"; $("me-edit").classList.toggle("primary", !profile);
    $("me").classList.toggle("new", !profile);
    $("data-block").hidden = !!session;
  }
  $("me-edit").onclick = editProfile;
  // A copy of what is kept here, in plain words, for the person whose it is.
  $("keep-copy").onclick = async () => {
    const day = (at) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }), name = (id) => (BY_ID.get(id) || { title: id }).title, me = store.get("profile", null);
    const text = [APP + ": a copy of what this app keeps on this device", day(Date.now()), "",
      "Name: " + (me && me.name || "none"), "Sections chosen: " + (liked().map((s) => s.name).join(", ") || "none"), "Days opened: " + (store.get("days", []).join(", ") || "none"), "",
      "Saved stories", ...ids("saved").map((id) => "- " + name(id)), "", "Finished stories", ...ids("done").map((id) => "- " + name(id)), "",
      "Reading log", ...Object.entries(log("seen")).sort((a, b) => b[1].at - a[1].at).map(([id, e]) => "- " + name(id) + ", " + (e.at ? day(e.at) : "no date"))].join("\n");
    const sheet = phone("Share"); if (sheet) { try { await sheet.share({ title: APP, text }); } catch (e) {} return; }
    const a = el("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = "history-lane-my-copy.txt"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  // Erasing: asks first, then clears everything this app has kept here and starts from the beginning.
  $("erase").onclick = () => openMine(eraseForm);
  $("erase-cancel").onclick = closeMine;
  eraseForm.addEventListener("submit", async (e) => {
    e.preventDefault(); $("erase-go").disabled = true;
    const plugin = notifier(); if (plugin) await plugin.cancel({ notifications: [{ id: 1 }] }).catch(() => {});
    try { Object.keys(localStorage).filter((k) => k.startsWith("bs-")).forEach((k) => localStorage.removeItem(k)); } catch (err) {}
    try { if (window.caches) await Promise.all((await caches.keys()).filter((k) => !k.startsWith("hl-shell")).map((k) => caches.delete(k))); } catch (err) {}
    await Promise.race([cupboard("clear"), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
    clearTimeout(backing); try { const P = phone("Preferences"); if (P) await P.remove({ key: "history-lane" }); sessionStorage.setItem("restored", "1"); } catch (err) {}
    history.replaceState(null, "", location.pathname); location.reload();
  });

  // ---------- daily reminder ----------
  // Inside the phone app this is a real notification, repeated every day at the chosen time. A web page cannot
  // schedule one without a server, so in a browser the reminder is a repeating event with an alert in the phone's own calendar.
  const notifier = () => window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
  let reminder = store.get("reminder", null); if (reminder && !/^\d\d:\d\d$/.test(reminder.time)) reminder = null; // { time: "09:00", how: "app" or "calendar" }
  function paintReminder() {
    const app = !!notifier();
    $("reminder-time").value = (reminder && reminder.time) || "09:00";
    $("reminder-line").textContent = reminder
      ? "Your reminder is set for " + reminder.time + " every day." + (reminder.how === "calendar" ? " It lives in your calendar as \u201C" + APP + ": today\u2019s story\u201D." : "")
      : app ? "Pick a time and " + APP + " will tell you each day when the new story is ready."
      : "Pick a time. We add a repeating reminder to your calendar, with a link to the day\u2019s story.";
    $("reminder-set").textContent = reminder ? "Change the time" : "Remind me every day";
    $("reminder-off").hidden = !reminder;
  }
  function calendarFile(h, m) {
    const two = (n) => String(n).padStart(2, "0"), now = new Date(), cfg = window.HL_CONFIG || {};
    const site = String(cfg.siteUrl || location.origin + location.pathname).replace(/index\.html$/, "");
    const day = "" + now.getFullYear() + two(now.getMonth() + 1) + two(now.getDate());
    const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//" + APP + "//Daily reminder//EN", "BEGIN:VEVENT", "UID:daily-reminder@" + APP.toLowerCase().replace(/\W+/g, "-"),
      "DTSTAMP:" + stamp, "DTSTART:" + day + "T" + two(h) + two(m) + "00", "DURATION:PT5M", "RRULE:FREQ=DAILY", "SUMMARY:" + APP + ": today\u2019s story",
      "DESCRIPTION:A new story is ready. Open " + APP + ": " + site, "URL:" + site, "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + APP + ": today\u2019s story is ready", "TRIGGER:PT0M", "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const a = el("a"); a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" })); a.download = "history-lane-reminder.ics";
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  async function setReminder() {
    const time = /^\d\d:\d\d$/.test($("reminder-time").value) ? $("reminder-time").value : "09:00", [h, m] = time.split(":").map(Number), plugin = notifier();
    if (plugin) {
      try {
        const ok = await plugin.requestPermissions();
        if (ok.display !== "granted") return toast("Notifications are turned off for " + APP + ". Turn them on in your phone\u2019s settings.");
        await plugin.cancel({ notifications: [{ id: 1 }] }).catch(() => {});
        await plugin.schedule({ notifications: [{ id: 1, title: APP, body: "Today\u2019s story is ready.", schedule: { on: { hour: h, minute: m }, allowWhileIdle: true } }] });
        reminder = { time, how: "app" };
      } catch (e) { return toast("The reminder could not be set. Try again."); }
    } else {
      calendarFile(h, m); reminder = { time, how: "calendar" };
      toast("Open the downloaded file to add the reminder to your calendar.");
    }
    store.set("reminder", reminder); paintReminder();
  }
  async function stopReminder() {
    const plugin = notifier(), was = reminder;
    if (plugin) await plugin.cancel({ notifications: [{ id: 1 }] }).catch(() => {});
    reminder = null; store.set("reminder", null); paintReminder();
    if (was && was.how === "calendar") toast("To stop the alerts, delete the " + APP + " event from your calendar.");
  }
  $("reminder-set").onclick = setReminder;
  $("reminder-off").onclick = stopReminder;
  if (window.Capacitor) $("all-topics").remove(); // the web pages are not part of the phone app

  // ---------- explore and you ----------
  // Over a title in a list: its section, whether a case was solved, and, where there is a subscription, whether it is free.
  function tagLine(t, here) {
    const p = el("span", "row-era", labelOf(t) === here ? "" : labelOf(t));
    if (t.status && t.status !== "Solved") p.append(el("i", "tag", t.status)); if (done.has(t.id)) p.append(el("i", "tag read", "Read"));
    if (subsOn && !member) p.append(el("i", "tag " + (t === daily ? "free" : "lock"), t === daily ? "Free today" : "Members")); return p;
  }
  function row(t, meta, here) {
    const li = el("li"), b = el("a", "row"), thumb = el("span", "thumb"), body = el("span");
    b.href = "#t-" + t.id;
    body.append(tagLine(t, here), el("span", "row-title", t.title), el("span", "row-meta", meta || t.intro || ""));
    b.append(thumb, body); li.append(b);
    summary(picOf(t.cards[0])).then((d) => { if (d.thumb) { const img = el("img"); img.alt = ""; img.loading = "lazy"; img.width = 72; img.height = 72; img.onerror = again; img.src = d.thumb; thumb.append(img); } }).catch(() => {});
    return li;
  }
  // ---------- search ----------
  // Every word typed has to be found somewhere in a topic, in any order. A match in the title counts most, then the era,
  // then the cards' headlines, then their text. Accents do not matter, and ww2, wwi and American spellings all work.
  const plainText = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[\u2018\u2019']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const WARS = [[/\b(ww ?2|ww ?ii|world war (2|ii|two)|(second|2nd) world war)\b/g, "worldwar2"], [/\b(ww ?1|ww ?i|world war (1|i|one)|(first|1st) world war)\b/g, "worldwar1"]];
  const US = [[/isation/, "ization"], [/our(s|ed|ing|ful)?$/, "or$1"], [/tre$/, "ter"], [/^plough/, "plow"], [/^grey/, "gray"], [/^aeroplane/, "airplane"], [/^jewellery/, "jewelry"]];
  function indexed(x) { // the text, with the other ways of writing its words added at the end
    const t = plainText(x), more = [];
    WARS.forEach(([re, w]) => { if (t.search(re) >= 0) more.push(w); });
    (t.match(/\b(\w*isation\w*|\w{2,}our(s|ed|ing|ful)?|\w{2,}tre|plough\w*|grey\w*|aeroplanes?|jewellery)\b/g) || []).forEach((w) => US.forEach(([re, to]) => { if (re.test(w)) more.push(w.replace(re, to)); }));
    return " " + t + " " + more.join(" ");
  }
  const SMALL = new Set(["the", "a", "an", "of", "and", "in", "on", "to", "for", "is", "was", "who", "what", "how", "about"]);
  // Places and people that go by more than one name. Typing either finds both.
  const NAMES = [["istanbul", "constantinople", "byzantium"], ["iran", "persia"], ["iraq", "mesopotamia"], ["sri lanka", "ceylon"], ["myanmar", "burma"], ["thailand", "siam"], ["beijing", "peking"], ["mumbai", "bombay"], ["kolkata", "calcutta"], ["chennai", "madras"], ["guangzhou", "canton"], ["ho chi minh city", "saigon"], ["st petersburg", "leningrad", "petrograd"], ["volgograd", "stalingrad"], ["tokyo", "edo"], ["taiwan", "formosa"], ["ethiopia", "abyssinia"], ["zimbabwe", "rhodesia"], ["ussr", "soviet"], ["usa", "america"], ["uk", "britain"], ["genghis", "chinggis"], ["jfk", "kennedy"], ["fdr", "franklin roosevelt"], ["mlk", "martin luther king"], ["black death", "plague"], ["moon landing", "apollo 11"], ["aeroplane", "airplane"], ["movie", "film"], ["soccer", "football"]];
  // A century or a decade is looked for as a year: "1920s", "19th century".
  const yearsIn = (q) => {
    const d = q.match(/\b(\d{2,3})0s\b/), c = q.match(/\b(\d{1,2})(st|nd|rd|th) century( bc)?\b/);
    if (d) return [q.replace(d[0], " ").trim(), new RegExp(" " + d[1] + (d[1].endsWith("0") ? "\\d|" + " " + d[1].slice(0, -1) + "\\d\\d" : "\\d") + "\\b")]; // 1800s is the whole century, 1920s ten years
    if (!c || +c[1] < 1) return [q, null];
    const n = c[1] - 1, y = (n || "") + "\\d\\d"; // three-figure years need AD or BC beside them, or every "194 men" would count
    return [q.replace(c[0], " ").trim(), new RegExp(" " + c[0] + "\\b|" + (c[3] ? " " + y + " bc\\b" : n < 10 ? " " + y + " ad\\b| ad " + y + "\\b" : " " + y + "s?\\b(?! bc)"))];
  };
  // How many letters apart two words are, up to a limit. Swapped neighbours count as one.
  function apart(a, b, most) {
    if (Math.abs(a.length - b.length) > most) return most + 1;
    let two = [], one = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++) {
        row[j] = Math.min(row[j - 1] + 1, one[j] + 1, one[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1);
      }
      if (Math.min(...row) > most) return most + 1;
      two = one; one = row;
    }
    return one[b.length];
  }
  // Nothing found: the nearest words the library does use, commonest first. Returns the corrected text, or "".
  let known2 = null;
  function mended(q) {
    if (!known2) { known2 = new Map(); searchIndex.forEach(([, parts]) => new Set(parts.map(([, x]) => x).join(" ").split(" ")).forEach((w) => { if (w.length > 2) known2.set(w, (known2.get(w) || 0) + 1); })); }
    let changed = false;
    const words = q.split(" ").map((w) => {
      if (w.length < 4 || known2.has(w) || /\d/.test(w)) return w;
      const most = w.length > 6 ? 2 : 1; let best = "", score = 99;
      known2.forEach((n, x) => { const d = apart(w, x, most); if (d > most) return; const v = d + (x[0] === w[0] ? 0 : 0.6) - Math.min(n, 40) / 100; if (v < score) { score = v; best = x; } });
      if (best) changed = true; return best || w;
    });
    return changed ? words.join(" ") : "";
  }
  let searchIndex = null;
  function readyIndex() {
    getWords().catch(() => {});
    if (!searchIndex) searchIndex = TOPICS.map((t) => [t, [[9, indexed(t.title)], [6, indexed(t.era + " " + t.theme + " " + labelOf(t) + " " + (t.tags || []).join(" "))], [4, indexed(t.cards.map((c) => c.title + " " + c.wiki).join(" "))], [3, indexed(t.intro)], [1, indexed(t.cards.map((c) => (c.top || "") + " " + (c.bottom || "")).join(" "))]]]);
  }
  function search(text) {
    let q = plainText(text); if (!q) return TOPICS;
    WARS.forEach(([re, w]) => { q = q.replace(re, w); });
    let years; [q, years] = yearsIn(q);
    const other = NAMES.map((set) => [set, set.find((n) => (" " + q + " ").includes(" " + n + " "))]).filter((x) => x[1]);
    if (other.length) { // the same search under each name, best score kept
      const all = new Map();
      other[0][0].forEach((n) => find((" " + q + " ").replace(" " + other[0][1] + " ", " " + n + " ").trim(), years).forEach(([s, i, t]) => { const v = s + (n === other[0][1] ? 0.5 : 0); if (!all.has(i) || all.get(i)[0] < v) all.set(i, [v, i, t]); }));
      return ranked([...all.values()]);
    }
    return ranked(find(q, years));
  }
  const ranked = (found) => found.sort((x, y) => y[0] - x[0] || x[1] - y[1]).map((x) => x[2]);
  function find(q, years) {
    let words = q ? q.split(" ") : []; const main = words.filter((w) => !SMALL.has(w)); if (main.length) words = main;
    words = words.map((w) => " " + (w.length > 4 && /[^s]s$/.test(w) ? w.slice(0, -1) : w)); // pyramids also finds pyramid
    readyIndex();
    const phrase = " " + q, found = [];
    searchIndex.forEach(([t, parts], i) => {
      let score = 0;
      if (years) { const hit = parts.find(([, x]) => years.test(x)); if (!hit) return; score += hit[0]; }
      for (const w of words) { const hit = parts.find(([, x]) => x.includes(w)); if (!hit) return; score += hit[0]; }
      score /= words.length + (years ? 1 : 0);
      if (words.length > 1) { const whole = parts.find(([, x]) => x.includes(phrase)); if (whole) score += whole[0]; } // the exact words together
      found.push([score, i, t]);
    });
    return found;
  }
  // A long list is laid out a page at a time as you scroll, so typing stays quick with the whole library in it.
  // Opening a story from a list keeps the list: the feed carries on through it, and Back returns to the same place.
  const PAGE = 40, pagers = {};
  function fillList(id, view, topics, from) {
    const list = $(id); let p = pagers[id];
    if (!p) {
      p = pagers[id] = { more: () => {
        const page = p.rest.slice(0, PAGE); p.rest = p.rest.slice(PAGE); list.append(...page.map((t) => row(t, "", p.from.name)));
        p.eye.disconnect(); if (p.rest.length) p.eye.observe(list.lastElementChild);
      } };
      p.eye = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting) && p.rest.length) p.more(); }, { root: $(view), rootMargin: "1200px 0px" });
      list.addEventListener("click", (e) => { if (e.target.closest("a.row")) follow(p.from, p.all); });
    }
    p.all = topics; p.rest = topics; p.from = from; list.replaceChildren(); p.more();
  }
  // The feed will follow this list. from: { key, name } of the page it is on.
  function follow(from, topics) {
    if (!lane || lane.key !== from.key || lane.topics !== topics) { lane = { key: from.key, name: from.name, topics }; built = false; }
    cameFrom = { hash: "#" + from.key.split("?")[0], name: from.name };
  }
  // Rows that are already on the page, after something was read
  const refresh = (list) => list.querySelectorAll("a.row").forEach((a) => { const t = BY_ID.get(a.hash.slice(3)), now = a.querySelector(".row-era"); if (t && now) now.replaceWith(tagLine(t, shown.name)); });
  const stories = (n) => n.toLocaleString("en") + (n === 1 ? " story" : " stories");

  // One section as a photograph with its name
  function sectCard(s) {
    const li = el("li"), a = el("a", "sect"), pic = photoRow(s.pic[0]), words = el("span", "sect-text"), read = s.topics.filter((t) => done.has(t.id)).length;
    a.href = "#s-" + s.id;
    if (pic) { const img = el("img"); img.alt = ""; img.loading = "lazy"; img.style.objectPosition = s.pic[1] + "% " + s.pic[2] + "%"; img.onerror = again; img.src = pic.sm; if (pic.src !== pic.sm) img.srcset = pic.sm + " " + Math.min(pic.w, 330) + "w, " + pic.src + " " + pic.w + "w"; img.sizes = "(min-width: 1000px) 260px, 45vw"; a.append(img); }
    words.append(el("b", "", s.name), el("small", "", read ? read + " of " + s.topics.length + " read" : stories(s.topics.length)));
    a.append(words); li.append(a); return li;
  }
  function renderExplore() {
    const box = $("explore-sections"), q = $("search").value.trim();
    $("explore-found").hidden = !q; box.hidden = !!q;
    if (!q) {
      box.replaceChildren(...groupsOf(SECTIONS).map(([name, list]) => { const w = el("section", "sect-group"), ul = el("ul", "sects"); ul.append(...list.map(sectCard)); w.append(el("h2", "", name), ul); return w; }));
      return;
    }
    let every = search(q), fix = "";
    if (!every.length) { fix = mended(plainText(q)); if (fix) every = search(fix); if (!every.length) fix = ""; }
    const hits = $("explore-unread").checked ? every.filter((t) => !done.has(t.id)) : every;
    fillList("explore-list", "explore", hits, { key: "explore", name: "Search" });
    $("explore-count").textContent = hits.length ? stories(hits.length) + (fix ? " for \u201C" + fix + "\u201D" : "") : "";
    $("explore-empty").hidden = hits.length > 0;
    $("explore-empty").textContent = every.length ? "You have read all " + every.length + " of these." : "Nothing matches that. Try one word, or a different spelling.";
  }
  $("search").addEventListener("input", () => { renderExplore(); $("explore").scrollTop = 0; });
  $("explore-unread").addEventListener("change", renderExplore);

  // ---------- one section ----------
  let shown = null; // the section on the page now
  function renderSection(s) {
    const same = shown && shown.key === s.key, read = s.topics.filter((t) => done.has(t.id)).length, next = s.topics.find((t) => !done.has(t.id)) || s.topics[0];
    $("sect-far").textContent = stories(s.topics.length) + (read ? ". You have read " + read + "." : "");
    $("sect-meter").style.transform = "scaleX(" + read / s.topics.length + ")";
    $("sect-start").textContent = read === s.topics.length ? "Read them again" : read ? "Read the next one" : "Start reading";
    $("sect-start").href = "#t-" + next.id; $("sect-start").onclick = () => follow({ key: s.key, name: s.name }, inOrder(s));
    if (same) return refresh($("sect-list")); // back from a story: the list and its place are as they were
    shown = s;
    $("sect-name").textContent = s.name; $("sect-desc").textContent = s.desc;
    const photo = $("sect-photo"), pic = s.pic && photoRow(s.pic[0]); photo.replaceChildren();
    if (pic) { const img = el("img"); img.alt = ""; img.style.objectPosition = s.pic[1] + "% " + s.pic[2] + "%"; img.onerror = again; img.src = pic.src; photo.append(img); }
    $("sect-search").value = ""; $("sect-unread").checked = false; $("section").scrollTop = 0;
    paintSection();
  }
  const inOrder = (s) => { const by = $("sect-sort").value, l = [...s.topics]; return by === "az" ? l.sort((x, y) => x.title.localeCompare(y.title)) : by === "new" ? [...l.filter((t) => !done.has(t.id)), ...l.filter((t) => done.has(t.id))] : l; };
  function paintSection() {
    const q = $("sect-search").value.trim(), found = q ? new Set(search(q)) : null;
    const list = inOrder(shown).filter((t) => (!found || found.has(t)) && !($("sect-unread").checked && done.has(t.id)));
    $("sect-count").textContent = list.length === shown.topics.length ? "" : stories(list.length);
    $("sect-empty").hidden = list.length > 0;
    fillList("sect-list", "section", list, { key: shown.key, name: shown.name });
  }
  $("sect-search").addEventListener("input", paintSection); $("sect-sort").addEventListener("change", paintSection); $("sect-unread").addEventListener("change", paintSection);

  // ---------- home ----------
  // A row of stories to flick through, from one section
  function shelf(s) {
    const box = el("div", "block"), top = el("div", "shelf-top"), all = el("a", "more", "See all " + s.topics.length), list = el("ul", "shelf");
    all.href = "#s-" + s.id; all.setAttribute("aria-label", "See all " + s.topics.length + " stories in " + s.name);
    top.append(el("h2", "", s.name), all);
    const order = [...s.topics.filter((t) => !done.has(t.id) && t !== daily), ...s.topics.filter((t) => done.has(t.id))];
    list.append(...order.slice(0, 8).map(tile)); list.addEventListener("click", (e) => { if (e.target.closest("a")) { follow({ key: "s-" + s.id, name: s.name }, order); cameFrom = { hash: "#home", name: "Home" }; } });
    box.append(top, list); return box;
  }
  const partway = () => TOPICS.filter((t) => { const n = (seen[t.id] || { n: 0 }).n; return n > 0 && n < t.cards.length && !done.has(t.id); }).sort((a, b) => seen[b.id].at - seen[a.id].at);
  const farIn = (t) => "You are on card " + Math.min(t.cards.length, seen[t.id].n + 1) + " of " + t.cards.length + ".";
  function renderHome() {
    const hour = new Date().getHours(), run = streak();
    $("hello").textContent = (hour < 5 ? "Welcome back" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening") + (profile ? ", " + profile.name : "") + ".";
    $("hello-line").textContent = run > 1 ? run + " days in a row." : "One new story picked for you every day.";
    const box = $("today"); box.replaceChildren();
    if (daily) {
      const a = el("a", "hero"), pic = photoRow(picOf(daily.cards[0])), words = el("span", "hero-text"), n = (seen[daily.id] || { n: 0 }).n, over = readToday() || done.has(daily.id);
      a.href = "#t-" + daily.id;
      if (pic) { const img = el("img"); img.alt = ""; img.fetchPriority = "high"; img.onerror = again; img.src = pic.src; a.append(img); }
      words.append(el("span", "hero-day", over ? "Today\u2019s story, done" : "Today\u2019s story" + (subsOn && !member ? ", free for everyone" : "")), el("strong", "", daily.title), el("span", "hero-intro", daily.intro),
        el("span", "hint", over ? "Read it again" : n ? "Keep reading, card " + Math.min(6, n + 1) : "Read it, 2 minutes"));
      a.append(words); a.onclick = () => { if (lane) { lane = null; built = false; } cameFrom = { hash: "#home", name: "Home" }; }; box.append(a);
    }
    const mid = partway().filter((t) => t !== daily).slice(0, 3); $("home-on").hidden = !mid.length;
    if (mid.length) $("home-on-list").replaceChildren(...mid.map((t) => row(t, farIn(t))));
    $("home-cases-list").replaceChildren(...["unsolved", "missing", "murder", "solved"].map((id) => SECTION.get(id)).filter(Boolean).map(sectCard));
    $("cases-flag").hidden = !SECTIONS.slice(0, 4).every((s) => !s.topics.some((t) => seen[t.id]));
    // the sections you picked; with none, a different few each day
    const mine = liked(), rest = SECTIONS.filter((s) => s.group !== "Case files" && s.topics.length >= 20), from = ((dayNumber * 3) % rest.length + rest.length) % rest.length;
    const some = (mine.length ? mine : [...rest.slice(from), ...rest]).filter((s, i, l) => l.indexOf(s) === i).slice(0, 5);
    $("shelves").replaceChildren(...some.map(shelf));
  }
  $("home-on-list").addEventListener("click", (e) => { if (e.target.closest("a.row")) cameFrom = { hash: "#home", name: "Home" }; });
  $("surprise").onclick = () => {
    const left = TOPICS.filter((t) => !done.has(t.id) && !seen[t.id]), pool = left.length ? left : TOPICS, t = pool[Math.floor(Math.random() * pool.length)];
    cameFrom = { hash: "#home", name: "Home" }; location.hash = "#t-" + t.id;
  };

  // ---------- the file behind a case ----------
  // cases.js is only fetched when somebody opens a file.
  let filing = null;
  const caseFiles = () => (gated ? getWords().then(() => window.CASES || {}) : filing = filing || new Promise((ok, no) => { const s = el("script"); s.src = "cases.js"; s.onload = () => (window.CASES ? ok(window.CASES) : no()); s.onerror = () => { filing = null; s.remove(); no(); }; document.head.append(s); }));
  async function openCase(t) {
    if (!unlocked(t)) return openPaywall();
    const sheet = $("case"), body = $("case-body"); $("case-title").textContent = t.title; body.replaceChildren(el("p", "sheet-lede", "Opening the file\u2026"));
    if (!sheet.open) { if (sheet.showModal) sheet.showModal(); else sheet.setAttribute("open", ""); } sheet.scrollTop = 0; $("case-title").focus({ preventScroll: true });
    let c; try { c = (await caseFiles())[t.id]; if (!c) throw 0; } catch (e) { return body.replaceChildren(el("p", "sheet-lede", "The file could not be loaded. Check your connection and try again.")); }
    const part = (name, list) => { const s = el("section"); s.append(el("h3", "", name), list); return s; }, ul = (items, cls) => { const u = el("ul", cls || "facts"); u.append(...items.map((x) => (typeof x === "string" ? el("li", "", x) : x))); return u; };
    const facts = el("dl", "case-facts"); [["Status", t.status], ["Reading level", t.level], ["Contains", t.warn]].forEach(([k, v]) => { if (v) { const d = el("div"); d.append(el("dt", "", k), el("dd", "", v)); facts.append(d); } });
    const when = c.timeline.map((x) => { const m = /^([^:]{3,40}(?::\d\d[^:]*)?): (.+)$/.exec(x), li = el("li"); if (m) li.append(el("b", "", m[1]), " " + m[2]); else li.textContent = x; return li; });
    const theories = c.theories.map(([label, text]) => { const li = el("li"); li.append(el("i", "tag", label), " " + text); return li; });
    const sources = c.sources.map(([name, url, who]) => { const li = el("li"), a = el("a", "", name); a.href = url; a.target = "_blank"; a.rel = "noopener"; li.append(a, ", " + who); return li; });
    body.replaceChildren(facts, part("How it ended", el("p", "", c.outcome)), part("Timeline", ul(when)), part("The people", ul(c.people)), part("The evidence", ul(c.evidence)), part("The theories", ul(theories, "facts theories")), part("Sources", ul(sources)),
      el("p", "sheet-note", "Checked on " + (window.CASES_CHECKED || "") + ". A theory is an idea, not a fact. Nobody named here should be seen as guilty unless a court said so."));
    note("case", { id: t.id });
  }
  $("case-close").onclick = () => $("case").close();
  $("case").addEventListener("click", (e) => { if (e.target === $("case")) $("case").close(); });
  function tile(t) {
    const li = el("li"), a = el("a", "tile"), photo = el("span", "tile-photo"), body = el("span");
    a.href = "#t-" + t.id;
    body.append(el("span", "tile-title", t.title), el("br"), el("span", "tile-meta", done.has(t.id) ? "Read" : labelOf(t)));
    a.append(photo, body); li.append(a);
    summary(picOf(t.cards[0])).then((d) => { if (d.thumb) { const img = el("img"); img.alt = ""; img.loading = "lazy"; img.onerror = again; img.src = d.thumb; photo.append(img); } }).catch(() => {});
    return li;
  }
  function leafMark() {
    const svg = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path");
    svg.setAttribute("viewBox", "0 0 16 26"); svg.setAttribute("aria-hidden", "true");
    p.setAttribute("d", "M8 25C2.2 18.5 2.2 7.5 8 1C13.8 7.5 13.8 18.5 8 25z"); svg.append(p); return svg;
  }
  const listOf = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
  // ---------- saved ----------
  let allSaved = false;
  $("saved-more").onclick = () => { allSaved = true; renderSaved(); const next = $("saved-list").querySelectorAll("a")[6]; if (next) next.focus({ preventScroll: true }); };
  const kept = () => [...saved].reverse().map((id) => BY_ID.get(id)).filter(Boolean); // newest first
  function renderSaved() {
    const mid = partway().slice(0, 8), list = kept(), some = allSaved ? list : list.slice(0, 6), read = TOPICS.filter((t) => done.has(t.id));
    $("log-block").hidden = !mid.length; $("log-list").replaceChildren(...mid.map((t) => row(t, farIn(t))));
    $("saved-list").replaceChildren(...some.map(tile)); $("saved-list").hidden = !list.length; $("saved-empty").hidden = list.length > 0;
    $("saved-more").hidden = some.length === list.length; $("saved-more").textContent = "Show all " + list.length.toLocaleString("en");
    $("done-block").hidden = !read.length; $("done-line").textContent = "You have finished " + stories(read.length) + ".";
    if (read.length) fillList("done-list", "saved", [...done].reverse().map((id) => BY_ID.get(id)).filter(Boolean), { key: "saved", name: "Saved" });
  }
  $("saved-list").addEventListener("click", (e) => { if (e.target.closest("a")) follow({ key: "saved", name: "Saved" }, kept()); });
  $("log-list").addEventListener("click", (e) => { if (e.target.closest("a")) cameFrom = { hash: "#saved", name: "Saved" }; });

  // ---------- text size ----------
  // Every size in the app is set from this one, so larger text scales the whole page.
  const sizeNow = () => { const s = Number(store.get("size", 1)); return [1, 1.12, 1.25].includes(s) ? s : 1; };
  function paintSize() { const s = sizeNow(); document.documentElement.style.fontSize = s === 1 ? "" : s * 100 + "%"; $("sizes").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.size) === s))); }
  $("sizes").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { store.set("size", Number(b.dataset.size)); paintSize(); } });
  paintSize();

  function renderYou() {
    paintMe();
    // the week, Monday to Sunday: a filled leaf for each day the app was opened
    const now = new Date(), today = dayKey(now), monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    $("week").replaceChildren(...["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((name, i) => {
      const d = new Date(monday); d.setDate(monday.getDate() + i);
      const key = dayKey(d), on = days.has(key), li = el("li", (on ? "on" : "") + (key === today ? " today" : ""));
      const label = el("span", "", name); label.setAttribute("aria-label", name + (on ? ", opened" : key > today ? "" : ", not opened"));
      li.append(leafMark(), label); return li;
    }));
    const run = streak();
    $("streak-line").textContent = run > 1 ? run + " days in a row. One leaf for each day you open " + APP + "." : "Day one. Open " + APP + " tomorrow and the next leaf fills in.";
    const line = $("today-line"); line.replaceChildren();
    if (daily) {
      const a = el("a", "", daily.title); a.href = "#t-" + daily.id;
      line.append(readToday() ? "You have read today's story, " : "Today's story is ", a, readToday() ? ". A new one arrives tomorrow." : ". Read it to mark the day.");
    }
    // the reading log: how many facts have been read, and the topics that are part-way through
    const read = (t) => Math.min(t.cards.length, done.has(t.id) ? t.cards.length : (seen[t.id] || { n: 0 }).n);
    const facts = TOPICS.reduce((n, t) => n + read(t), 0), total = TOPICS.reduce((n, t) => n + t.cards.length, 0), begun = TOPICS.filter((t) => read(t) > 0);
    $("log-line").textContent = facts ? "You have read " + facts.toLocaleString("en") + " of " + total.toLocaleString("en") + " cards, across " + begun.length + (begun.length === 1 ? " story." : " stories.") : "Nothing read yet. Every card you swipe to is counted here.";
    $("account-block").hidden = !accountsOn;
    $("account-line").textContent = session ? "Signed in as " + session.email + ". Your saved stories, badges and reading log are kept with your account." : "Sign in to keep your saved stories, badges and reading log on any phone.";
    $("account-action").textContent = session ? "Sign out" : "Sign in or create an account";
    // badges: earned first, then the ones closest to being earned
    const earned = COLLECTIONS.filter(whole).length, near = (a, b) => have(b) / b.topics.length - have(a) / a.topics.length;
    $("badge-count").textContent = earned ? earned + " of " + COLLECTIONS.length + " earned. These are the closest." : "Finish every story in a set to earn its badge. These are the quickest to start with.";
    // first the three nearest to being earned (or, before anything is finished, the three quickest); the rest on request
    const left = (c) => c.topics.length - have(c), quick = (a, b) => left(a) - left(b) || near(a, b); // fewest topics still to read
    $("badge-near").replaceChildren(...COLLECTIONS.filter((c) => !whole(c)).sort(quick).slice(0, 3).map(badgeItem));
    $("badge-list").replaceChildren(...COLLECTIONS.filter((c) => c.key === "era").sort(near).map(badgeItem));
    $("collection-list").replaceChildren(...COLLECTIONS.filter((c) => c.key === "theme").sort(near).map(badgeItem));
    $("stats").replaceChildren(...[[run, run === 1 ? "day" : "days in a row"], [facts, facts === 1 ? "card read" : "cards read"], [TOPICS.filter((t) => done.has(t.id)).length, TOPICS.filter((t) => done.has(t.id)).length === 1 ? "story finished" : "stories finished"], [earned, earned === 1 ? "badge" : "badges"]].map(([v, words]) => { const li = el("li"); li.append(el("b", "", String(v)), el("span", "", words)); return li; }));
    paintReminder();
    $("account-delete").hidden = !session;
    const mine = liked().map((s) => s.name);
    $("interests").textContent = mine.length ? "You start with " + listOf(mine) + "." : "You get a bit of everything.";
  }

  // ---------- account ----------
  // Off until config.js names a Supabase project. Then tapping Save asks people to create an account or sign in
  // with an email and a password, and what they save, finish and read is kept in one row of the "progress" table.
  const CFG = window.HL_CONFIG || {}, API = String(CFG.supabaseUrl || "").replace(/\/+$/, ""), KEY = String(CFG.supabaseKey || "");
  const accountsOn = /^https:\/\//.test(API) && KEY.length > 0;
  let session = accountsOn ? store.get("session", null) : null; // { access, refresh, until, email, id }
  const repaint = () => { up.forEach((s) => s.paintSave()); if (current === "you") renderYou(); }; // every Save button, after a sync
  async function call(path, opts = {}, bearer) {
    const res = await fetch(API + path, { method: opts.method || "GET", body: opts.body ? JSON.stringify(opts.body) : undefined,
      headers: Object.assign({ apikey: KEY, "Content-Type": "application/json" }, bearer ? { Authorization: "Bearer " + bearer } : {}, opts.headers) });
    const text = await res.text(); let data = null; try { data = text ? JSON.parse(text) : null; } catch (e) {}
    if (!res.ok) { const err = new Error((data && (data.msg || data.error_description || data.message)) || "Request failed"); err.status = res.status; err.body = data; throw err; }
    return data;
  }
  function keepSession(d) {
    const u = d.user || {};
    session = { access: d.access_token, refresh: d.refresh_token, until: Date.now() + (d.expires_in || 3600) * 1000, email: u.email || (session && session.email), id: u.id || (session && session.id) };
    store.set("session", session);
  }
  function dropSession() { session = null; clearTimeout(pushTimer); store.set("session", null); repaint(); }
  // a working access token, renewed when it is about to run out
  let renewing = null;
  async function token() {
    if (!session) return null;
    if (Date.now() < session.until - 60000) return session.access;
    if (!renewing) renewing = call("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: session.refresh } })
      .then((d) => { if (!session) return null; keepSession(d); return session.access; })
      .catch((e) => { if ([400, 401, 403].includes(e.status)) dropSession(); return null; }) // only when the server says the key is no good
      .finally(() => { renewing = null; });
    return renewing;
  }
  // Send this device's copy to the account.
  let edits = 0, pushTimer = 0;
  async function push() {
    const t = await token(); if (!t) return false;
    const n = edits;
    await call("/rest/v1/progress?on_conflict=user_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: { user_id: session.id, saved: [...saved], done: [...done], seen, profile: Object.assign({}, profile, prefs), updated_at: new Date().toISOString() } }, t);
    if (n === edits) store.set("dirty", false); // something changed while this was on its way: it still needs sending
    return true;
  }
  function empty() { profile = null; saved.clear(); done.clear(); Object.keys(seen).forEach((k) => delete seen[k]); }
  function keepLocal() { store.set("profile", profile); store.set("saved", [...saved]); store.set("done", [...done]); store.set("seen", seen); }
  // Fetch the account's copy. On sign-in the two are combined, so nothing saved before signing in is lost;
  // after that the account's copy replaces this device's, unless something here has not been sent yet.
  // A copy that belongs to somebody else (a shared phone) is never mixed into this account.
  async function pull(combine) {
    const t = await token(); if (!t) return;
    const n = edits, me = session.id, rows = await call("/rest/v1/progress?select=saved,done,seen,profile&user_id=eq." + encodeURIComponent(me), {}, t), mine = rows && rows[0];
    if (!session || session.id !== me) return;
    const owner = store.get("owner", null), other = !!owner && owner !== me;
    if (edits !== n) combine = true;
    if (other || (mine && !combine)) empty();
    if (mine) {
      (mine.saved || []).forEach((id) => saved.add(id)); (mine.done || []).forEach((id) => done.add(id));
      Object.entries(mine.seen || {}).forEach(([id, v]) => { if (v && typeof v.n === "number" && !(seen[id] && seen[id].n >= v.n)) seen[id] = { n: v.n, at: v.at || 0 }; });
    }
    const theirs = (mine && mine.profile) || {}, list = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === "string") : null);
    profile = profile || cleanProfile(theirs);
    if (!prefs && list(theirs.eras) && list(theirs.themes)) { prefs = { eras: list(theirs.eras), themes: list(theirs.themes), sections: list(theirs.sections) || sectionsFrom({ eras: list(theirs.eras), themes: list(theirs.themes) }) }; store.set("prefs", prefs); built = false; if (current === "welcome" || current === "onboard") route(); } // a new phone: no need to answer the first questions again
    store.set("owner", me); keepLocal();
    repaint();
    if (combine || !mine) await push();
  }
  function changed() { if (!session) return; edits++; store.set("dirty", true); clearTimeout(pushTimer); pushTimer = setTimeout(() => push().catch(() => {}), 1200); }

  // the account sheet: create an account, sign in, ask for a reset link, or choose a new password
  const sheet = $("signin"), form = $("signin-form"), delForm = $("delete-form"), newForm = $("newpass-form");
  const resets = accountsOn && CFG.resetEmails === true; // needs a sender address set up in Supabase
  let afterSignIn = null, mode = "create", reason = "", resetKey = ""; // mode: create, in, forgot
  const say = (id, text) => { const n = $(id); n.textContent = text || ""; n.hidden = !text; };
  const problem = (e) => {
    const code = (e.body && (e.body.error_code || e.body.code)) || "", msg = String(e.message || "").toLowerCase();
    if (!e.status) return "Could not reach the server. Check your connection and try again.";
    if (e.status === 429) return "Too many tries. Wait a minute, then try again.";
    if (e.status >= 500) return "The server is having trouble. Try again in a few minutes.";
    if (code === "user_already_exists" || code === "email_exists" || msg.includes("already registered")) return "There is already an account with this email. Choose \u201CI already have an account\u201D to sign in.";
    if (code === "same_password") return "That is your old password. Choose a new one.";
    if (code === "weak_password" || msg.includes("password should")) return "That password is too easy to guess. Try a longer one.";
    if (code === "email_not_confirmed") return "This account still needs confirming. Open the link in the email we sent you, then sign in.";
    if (code === "invalid_credentials" || msg.includes("invalid login")) return "That email and password do not match an account. Check both and try again.";
    return mode === "create" ? "The account could not be created. Check the email address and try again." : "That did not work. Check what you typed and try again.";
  };
  const busy = (btn, on, label) => { btn.disabled = on; btn.textContent = label; };
  const only = (f) => [form, delForm, newForm].forEach((n) => { n.hidden = n !== f; });
  function paintSheet() {
    only(form); say("signin-error"); say("signin-done");
    const make = mode === "create", lost = mode === "forgot";
    $("signin-title").textContent = lost ? "Forgot your password?" : (make ? "Create an account" : "Sign in") + (reason ? " to " + reason : "");
    $("signin-lede").textContent = lost ? "Enter your email and we will send you a link to choose a new one." : "Your saved stories, badges and reading log stay with your account, on any phone.";
    $("signin-pass-row").hidden = $("signin-show-row").hidden = lost;
    $("signin-pass-label").textContent = make ? "Choose a password (8 characters or more)" : "Password";
    $("signin-pass").autocomplete = make ? "new-password" : "current-password";
    $("signin-agree").hidden = !make;
    $("signin-go").hidden = false; $("signin-go").textContent = lost ? "Send the link" : make ? "Create account" : "Sign in";
    $("signin-forgot").hidden = mode !== "in" || !resets;
    $("signin-switch").textContent = lost ? "Back to sign in" : make ? "I already have an account" : "I need to create an account";
    $("signin-close").textContent = afterSignIn ? "Save on this phone only" : "Not now";
  }
  // The slide-up is done in CSS. GSAP re-attaches an element to measure it, which would drop a dialog out of its modal state.
  const openSheet = () => { if (!sheet.open) { if (sheet.showModal) sheet.showModal(); else sheet.setAttribute("open", ""); } };
  const label = (id) => sheet.setAttribute("aria-labelledby", id);
  function askSignIn(why, then) { afterSignIn = then || null; reason = why || ""; mode = store.get("had-account", false) ? "in" : "create"; $("signin-pass").value = ""; label("signin-title"); paintSheet(); openSheet(); }
  const closeSheet = () => { if (sheet.close) sheet.close(); else sheet.removeAttribute("open"); };
  sheet.addEventListener("close", () => { afterSignIn = null; resetKey = ""; $("signin-pass").value = $("newpass").value = ""; $("signin-show").checked = false; $("signin-pass").type = "password"; });
  sheet.addEventListener("click", (e) => { if (e.target === sheet) closeSheet(); }); // a tap on the dimmed area
  // Nobody has to make an account to save: this keeps it on the phone, and Save stops asking.
  $("signin-close").onclick = () => { const then = afterSignIn; closeSheet(); if (then) { store.set("phone-only", true); then(); toast("Saved on this phone. You can make an account later, on your profile."); } };
  $("signin-switch").onclick = () => { mode = mode === "in" ? "create" : "in"; paintSheet(); $("signin-address").focus(); };
  $("signin-forgot").onclick = () => { mode = "forgot"; paintSheet(); $("signin-address").focus(); };
  $("signin-show").onchange = (e) => { $("signin-pass").type = e.target.checked ? "text" : "password"; };
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const address = $("signin-address").value.trim(), pass = $("signin-pass").value, btn = $("signin-go"), words = btn.textContent, now = mode;
    if (btn.disabled) return;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) { say("signin-error", "That does not look like an email address. Check it and try again."); return $("signin-address").focus(); }
    if (now === "create" && pass.length < 8) { say("signin-error", "Use a password of 8 characters or more."); return $("signin-pass").focus(); }
    if (now === "in" && !pass) { say("signin-error", "Enter your password."); return $("signin-pass").focus(); }
    say("signin-error"); busy(btn, true, now === "create" ? "Creating account\u2026" : now === "in" ? "Signing in\u2026" : "Sending\u2026");
    try {
      if (now === "forgot") {
        await call("/auth/v1/recover?redirect_to=" + encodeURIComponent(CFG.siteUrl || location.origin + location.pathname), { method: "POST", body: { email: address } });
        // the same words whether or not there is an account, so nobody can use this to find out who has one
        say("signin-done", "If there is an account for " + address + ", a link is on its way. It can take a few minutes. Check your junk folder too.");
        busy(btn, false, words); btn.hidden = true; return;
      }
      const d = await call(now === "create" ? "/auth/v1/signup" : "/auth/v1/token?grant_type=password", { method: "POST", body: { email: address, password: pass } });
      if (!d || !d.access_token) { store.set("had-account", true); mode = "in"; busy(btn, false, words); paintSheet(); say("signin-done", "Almost done. Open the link in the email we sent to " + address + ", then sign in here."); return; }
      keepSession(d); store.set("had-account", true); store.set("phone-only", false);
      const then = afterSignIn; closeSheet();
      await pull(true).catch(() => {});
      if (then) then();
      repaint(); toast(then ? "Signed in and saved." : "Signed in as " + session.email + ".");
      if (then || now === "create") setTimeout(offerProfile, 900);
    } catch (err) { say("signin-error", problem(err)); }
    busy(btn, false, words);
  });
  $("account-action").onclick = async () => {
    if (!session) return askSignIn("", null);
    const btn = $("account-action"); busy(btn, true, "Signing out\u2026");
    if (store.get("dirty", false)) await push().catch(() => {}); // send the last change first
    const t = session && session.access; if (t) call("/auth/v1/logout?scope=local", { method: "POST" }, t).catch(() => {});
    btn.disabled = false; dropSession(); toast("Signed out. What you saved is still on this phone.");
  };
  // Back from one of our emails: choose a new password, or be told the address is confirmed, or that the link is too old.
  async function fromEmail() {
    if (!mailed || !accountsOn) return;
    const type = mailed.get("type"), key = mailed.get("access_token");
    if (!key) { askSignIn("", null); mode = resets ? "forgot" : "in"; paintSheet(); return say("signin-error", "That link has expired or was already used." + (resets ? " Ask for a new one." : "")); }
    if (type !== "recovery") { askSignIn("", null); mode = "in"; paintSheet(); return say("signin-done", "Your email address is confirmed. Sign in to carry on."); }
    resetKey = key; label("newpass-title"); only(newForm); say("newpass-error"); openSheet(); $("newpass-title").focus();
    try { const u = await call("/auth/v1/user", {}, key); $("newpass-lede").textContent = "For " + u.email + "."; $("newpass-user").value = u.email; }
    catch (err) { if (err.status) { closeSheet(); askSignIn("", null); mode = resets ? "forgot" : "in"; paintSheet(); say("signin-error", "That link has expired or was already used." + (resets ? " Ask for a new one." : "")); } }
  }
  newForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pass = $("newpass").value, btn = $("newpass-go"); if (btn.disabled) return;
    if (pass.length < 8) { say("newpass-error", "Use a password of 8 characters or more."); return $("newpass").focus(); }
    say("newpass-error"); busy(btn, true, "Saving\u2026");
    try {
      const u = await call("/auth/v1/user", { method: "PUT", body: { password: pass } }, resetKey);
      call("/auth/v1/logout?scope=global", { method: "POST" }, resetKey).catch(() => {}); // a reset signs every device out
      if (session) dropSession();
      closeSheet(); store.set("had-account", true); askSignIn("", null); mode = "in"; paintSheet(); $("signin-address").value = (u && u.email) || ""; say("signin-done", "Your new password is set. Sign in with it.");
    } catch (err) { say("newpass-error", err.status === 401 || err.status === 403 ? "That link has expired. Ask for a new one." : problem(err)); }
    busy(btn, false, "Save the new password");
  });
  $("newpass-cancel").onclick = closeSheet;
  // deleting the account: asks first, then removes the account and its data on the server
  $("account-delete").onclick = () => { only(delForm); label("delete-title"); say("delete-error"); openSheet(); $("delete-title").focus(); };
  $("delete-cancel").onclick = closeSheet;
  delForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("delete-go"); say("delete-error"); busy(btn, true, "Deleting…");
    try {
      const t = await token(); if (!t) throw new Error("signed out");
      await call("/rest/v1/rpc/delete_my_account", { method: "POST", body: {} }, t);
      // what was kept with the account is cleared from this device too
      empty(); keepLocal(); store.set("dirty", false); store.set("had-account", false); store.set("owner", null);
      closeSheet(); dropSession(); toast("Your account has been deleted.");
    } catch (err) { say("delete-error", err.message === "signed out" ? "You have been signed out. Sign in again to delete your account." : err.status ? "The account could not be deleted. Try again in a moment." : "Could not reach the server. Check your connection and try again."); }
    busy(btn, false, "Delete my account");
  });
  // On opening the app while signed in: fetch the account's copy, combined with anything here not sent yet.
  function startAccount() { fromEmail(); if (session) pull(store.get("dirty", false)).catch(() => {}); }

  // ---------- subscription ----------
  // Off until config.js holds a RevenueCat key, and only inside the phone app: Apple and Google take the payment,
  // RevenueCat tells the app whether this person is subscribed. Prices and trial lengths always come from the store.
  const RC_KEY = String(CFG.revenueCatKey || ""), PLAN = String(CFG.entitlement || "member"), FREE_CARDS = 1;
  const payPreview = CFG.paywallPreview === true; // shows the lock and the sheet in a browser with a sample price, to check the design
  const shop = () => (RC_KEY ? phone("Purchases") : null);
  const samples = CFG.samples === true && !shop(); // the website once the subscription is on: today's story and first cards, and the way to the app
  const subsOn = !!shop() || payPreview || samples, gated = !payPreview && subsOn;
  let member = subsOn && !payPreview && store.get("member", false) === true; // last known answer, checked again with the store on every start
  // The plans on the sheet, monthly first. Yearly joins it when RevenueCat's offering has a yearly package, or when
  // yearlyPlan in the settings names one that is on sale. Leave yearlyPlan empty until that product is made at Apple AND
  // attached to the entitlement in RevenueCat: before that, somebody could pay for a year and stay locked out.
  const YEARLY = String(CFG.yearlyPlan || "");
  let plans = payPreview ? [{ price: "$3.99", every: "a month", trial: "", amount: 3.99, money: "USD" }].concat(YEARLY ? [{ price: "$24.99", every: "a year", trial: "", amount: 24.99, money: "USD" }] : []) : [];
  let offer = plans[0] || null, paying = false;
  function unlocked(t) { return !subsOn || member || t === daily; }
  const storeName = () => (window.Capacitor && Capacitor.getPlatform && Capacitor.getPlatform() === "android" ? "Google Play" : "Apple account");
  function relock() { // the answer changed: rebuild the feed where the reader is
    if (!built) return;
    const feed = $("feed"), at = [...feed.children].find((s) => s.offsetTop + s.offsetHeight / 2 > feed.scrollTop);
    buildFeed();
    const back = at && document.getElementById(at.id); if (back) feed.scrollTop = back.offsetTop;
  }
  function setMember(info) {
    const now = !!(info && info.entitlements && info.entitlements.active && info.entitlements.active[PLAN]);
    if (now !== member) { member = now; store.set("member", now); asked = null; if (!now) cupboard("clear"); relock(); }
    if (now) getWords().catch(() => {});
    paintPlan();
  }
  const SPAN = { D: "day", W: "week", M: "month", Y: "year", DAY: "day", WEEK: "week", MONTH: "month", YEAR: "year" };
  function planOf(p) { // price, period and free trial, always as the store gives them
    const m = /^P(\d+)([DWMY])$/.exec(p.subscriptionPeriod || ""), intro = p.introPrice, span = intro && SPAN[intro.periodUnit], n = intro && intro.periodNumberOfUnits;
    return { id: p.identifier, price: p.priceString, amount: p.price, money: p.currencyCode, every: m ? (m[1] === "1" ? "a " + SPAN[m[2]] : "every " + m[1] + " " + SPAN[m[2]] + "s") : "",
      trial: intro && intro.price === 0 && span ? (span === "week" ? n * 7 + " days" : n + " " + span + (n === 1 ? "" : "s")) : "" };
  }
  // RevenueCat has to be set up before anything is asked of it. If that failed, for want of a connection, it is tried again.
  let set = null;
  // MANUAL_ONLY: RevenueCat would otherwise be sent this phone's vendor id. The privacy page says it is not, so keep this.
  const shopReady = () => (set = set || Promise.resolve(shop().configure({ apiKey: RC_KEY, deviceIdentifierCollectionMode: "MANUAL_ONLY" })).then(listen).catch((e) => { set = null; throw e; }));
  // The store can answer late: a parent or a bank approves, or Apple reports "cancelled" and the purchase lands a moment later.
  let listening = false;
  function listen() {
    const s = shop(); if (listening || !s.addCustomerInfoUpdateListener) return;
    listening = true;
    Promise.resolve(s.addCustomerInfoUpdateListener((info) => {
      if (paying || !info || !info.entitlements) return;
      const was = member; setMember(info);
      if (member && !was) { if ($("paywall").open) closePaywall(); toast("Your subscription is on. Every story is open."); }
    })).catch(() => { listening = false; });
  }
  // One search for the price at a time, three tries. Straight after a first install the store can need a moment.
  let looking = null;
  function loadOffer() {
    if (!shop() || offer) return Promise.resolve();
    return (looking = looking || (async () => { for (const wait of [0, 1500, 4000]) { if (wait) await new Promise((r) => setTimeout(r, wait)); if (await Promise.race([askOffer(), new Promise((r) => setTimeout(() => r("slow"), 10000))]) === "slow" || offer) break; } looking = null; })());
    // "slow": the store may never answer, and then the sheet must offer Try again instead of waiting for ever. A late answer still counts, see askOffer.
  }
  async function askOffer() {
    const s = shop();
    try {
      await shopReady();
      const all = await s.getOfferings(), cur = all && all.current, pack = cur && (cur.monthly || cur.annual || (cur.availablePackages || [])[0]);
      if (!pack || !pack.product) return;
      const found = [{ ...planOf(pack.product), pack }];
      if (cur.annual && cur.annual !== pack && cur.annual.product) found.push({ ...planOf(cur.annual.product), pack: cur.annual });
      else if (YEARLY && pack.product.identifier !== YEARLY) try { const p = ((await s.getProducts({ productIdentifiers: [YEARLY] })).products || [])[0]; if (p) found.push({ ...planOf(p), product: p }); } catch (e) {}
      // Only offer the free trial to somebody the store would give it to: it is once per person.
      if (s.checkTrialOrIntroductoryPriceEligibility) try { const r = await s.checkTrialOrIntroductoryPriceEligibility({ productIdentifiers: found.map((x) => x.id) }); found.forEach((x) => { const e = r[x.id]; if (e && (e.status === 1 || e.status === 3)) x.trial = ""; }); } catch (e) {}
      if (offer) return; // a second try was quicker
      plans = found; offer = plans[0]; if (!looking && !paying && $("paywall").open) paintPaywall();
    } catch (e) {}
  }
  // The yearly plan's line: what it comes to a month and how much less that is, worked out from the store's own prices.
  function planNote(x) {
    const m = plans[0], bits = []; if (x === m) return m.every === "a month" ? "Month by month" : ""; // the free trial is on the button and in the terms under it
    if (x.every === "a year" && m.every === "a month" && x.amount > 0 && m.amount > 0 && x.money === m.money) {
      const less = Math.floor((1 - x.amount / (m.amount * 12)) * 100); let a = ""; try { a = new Intl.NumberFormat(undefined, { style: "currency", currency: x.money }).format(x.amount / 12); } catch (e) {}
      if (a) bits.push("about " + a + " a month" + (less > 0 ? ", " + less + "% less" : ""));
    }
    const t = bits.join(", "); return t ? t[0].toUpperCase() + t.slice(1) : "";
  }
  function paintPlans() {
    const box = $("paywall-plans"); box.hidden = plans.length < 2; box.parentNode.classList.toggle("two", !box.hidden); $("paywall-price").hidden = !offer || plans.length > 1;
    if (box.hidden || box.plans === plans) return box.querySelectorAll("input").forEach((i) => { i.disabled = paying; });
    box.plans = plans;
    box.replaceChildren(...plans.map((x) => { const l = el("label", "plan"), i = el("input"); i.type = "radio"; i.name = "plan"; i.checked = x === offer; i.onchange = () => { offer = x; paintPaywall(); }; l.append(i, el("strong", "", x.price + " " + x.every), el("span", "", planNote(x))); return l; }));
  }
  function paintPaywall(problem) {
    const n = TOPICS.length, buy = $("paywall-buy"), err = $("paywall-error");
    $("paywall-lede").textContent = "Today\u2019s story is free for everyone. A subscription opens the other " + (n - 1).toLocaleString("en") + ".";
    $("paywall-all").textContent = "All " + n.toLocaleString("en") + " stories, every card";
    const busyNow = paying || (!offer && !!looking);
    buy.disabled = busyNow;
    buy.textContent = busyNow ? "One moment\u2026" : !offer ? "Try again" : offer.trial ? "Try it free for " + offer.trial : "Subscribe for " + offer.price + (offer.every ? " " + offer.every : "");
    // Apple wants the amount charged to be the plainest thing on the sheet, plainer than the free trial.
    $("paywall-price").replaceChildren(...(offer ? [el("strong", "", offer.price + (offer.every ? " " + offer.every : "")), el("span", "", offer.trial ? "after " + offer.trial + " free" : APP + " subscription")] : [])); paintPlans();
    $("paywall-terms").textContent = offer
      ? (offer.trial ? "Free for " + offer.trial + ", then " : "") + offer.price + (offer.every ? " " + offer.every : "") + ". It renews " + (offer.every.startsWith("a ") ? "every " + offer.every.slice(2) + " " : "") + "until you cancel, and you can cancel at any time in your " + storeName() + " settings."
      : "";
    const text = problem || (!offer && !looking ? "The price could not be loaded. Check your connection, then tap Try again." : "");
    err.textContent = text; err.hidden = !text;
  }
  async function openPaywall() {
    if (!subsOn) return;
    if (samples) { if (CFG.downloadUrl) location.href = CFG.downloadUrl; else location.href = "app.html"; return; }
    const sheet = $("paywall"); note("paywall");
    paintPaywall(offer ? "" : " "); $("paywall-error").hidden = true;
    if (!sheet.open) { if (sheet.showModal) sheet.showModal(); else sheet.setAttribute("open", ""); }
    $("paywall-title").focus();
    await findPrice();
  }
  async function findPrice() { const wait = loadOffer(); paintPaywall(); await wait; paintPaywall(); }
  function closePaywall() { const sheet = $("paywall"); if (sheet.close) sheet.close(); else sheet.removeAttribute("open"); }
  async function pay(restoring) {
    const s = shop();
    if (!s) return paintPaywall("Subscribing works in the " + APP + " app, not in a browser.");
    if (paying || (!restoring && !offer)) return;
    paying = true; paintPaywall(); paintPlan();
    let problem = "";
    try {
      const r = restoring ? await s.restorePurchases() : await (offer.pack ? s.purchasePackage({ aPackage: offer.pack }) : s.purchaseStoreProduct({ product: offer.product }));
      setMember(r && r.customerInfo);
      if (member) { closePaywall(); buzz(true); toast(restoring ? "Your subscription is back. Every story is open." : "You are subscribed. Every story is open."); }
      else if (restoring) problem = "No subscription was found for this " + storeName() + ".";
      else problem = "Your purchase went through, but the stories have not opened yet. Wait a minute, then tap Restore purchases. If that does not help, write to us from the Help page.";
    } catch (e) {
      // The codes are RevenueCat's. Never say "you have not been charged": after a lost connection nobody here can know that.
      const code = String((e && e.code) || "");
      if (code === "1" || (e && (e.userCancelled || (e.data && e.data.userCancelled)))) problem = "";
      else if (restoring) problem = "Your purchases could not be checked. Check your connection and try again.";
      else if (code === "20") problem = "Your purchase is waiting for approval, from a parent or your bank. The stories open by themselves once it is approved.";
      else if (code === "3") problem = "Purchases are switched off on this phone. A parent or your phone\u2019s settings can allow them.";
      else problem = "The purchase did not finish. If you were charged, tap Restore purchases. If not, try again.";
    }
    paying = false; paintPaywall(problem); paintPlan(); if (!member) checkMember();
    if (problem && !$("paywall").open) toast(problem);
  }
  function paintPlan() {
    $("plan-block").hidden = !subsOn || samples;
    $("plan-line").textContent = member ? "You are subscribed, and every story is open. To change or cancel it, go to your " + storeName() + " settings."
      : "Today\u2019s story is free. A subscription opens every story to the end.";
    $("plan-open").hidden = member; $("plan-restore").hidden = member; $("plan-restore").disabled = paying;
    $("delete-plan").hidden = !member;
    $("delete-plan").textContent = "Deleting your account does not cancel your subscription. Cancel that in your " + storeName() + " settings.";
  }
  $("paywall-buy").onclick = () => (offer || !shop() ? pay(false) : findPrice());
  $("paywall-restore").onclick = () => pay(true);
  $("plan-restore").onclick = () => pay(true);
  $("plan-open").onclick = () => openPaywall();
  $("paywall-close").onclick = closePaywall;
  $("paywall").addEventListener("click", (e) => { if (e.target === $("paywall")) closePaywall(); });
  // ---------- the words ----------
  // lib.js brings every title, photograph and headline and the first card of each story. The text of the other cards
  // comes after: from words.json on the open website, and from the server when there is a subscription. The server gives
  // everybody today's story, and the rest only to a subscriber (api/stories.mjs). What it gave is kept on the phone.
  let asked = null, version = "", tries = 0;
  const LATE = "Your subscription is on, but this card has not arrived yet. It is asked for again by itself. If it stays like this, write to us from the Help page.";
  function cupboard(what, value) { // one small store in IndexedDB, because the library is too big for localStorage
    return new Promise((ok) => { try {
      const o = indexedDB.open("history-lane", 1); o.onupgradeneeded = () => o.result.createObjectStore("words"); o.onerror = () => ok(null);
      o.onsuccess = () => { const t = o.result.transaction("words", "readwrite"), b = t.objectStore("words"), q = what === "get" ? b.get("all") : what === "put" ? b.put(value, "all") : b.clear(); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); t.oncomplete = () => o.result.close(); };
    } catch (e) { ok(null); } });
  }
  function takeWords(d) {
    if (!d || !d.words) return;
    Object.entries(d.words).forEach(([id, list]) => { const t = BY_ID.get(id); if (t && Array.isArray(list)) list.forEach(([top, bottom], i) => { const c = t.cards[i + 1]; if (c) { c.top = top; c.bottom = bottom; } }); });
    if (d.cases) { window.CASES = Object.assign(window.CASES || {}, d.cases); window.CASES_CHECKED = d.checked || window.CASES_CHECKED; }
    if (d.v) { version = d.v; searchIndex = null; known2 = null; }
    document.querySelectorAll(".slide.waiting").forEach((s) => { if (s.card && s.card.top) { s.classList.remove("waiting"); s.querySelector(".desc").textContent = s.card.top; s.querySelector(".after").textContent = s.card.bottom || ""; } });
  }
  const ready = (t) => !t || t.cards.every((c) => typeof c === "string" || c.top);
  const fetchJson = async (url, opt) => { const r = await fetch(url, opt); if (!r.ok) throw Object.assign(new Error("HTTP " + r.status), { status: r.status }); return r.json(); };
  function getWords() {
    if (asked) return asked;
    const url = String(CFG.storyApi || "api/stories");
    asked = (async () => {
      if (payPreview || !gated) { if (!TOPICS.every(ready)) takeWords(await fetchJson("words.json")); return; }
      if (member) {
        if (!version) takeWords(await cupboard("get"));
        const s = shop(), id = s && (await s.getAppUserID()).appUserID;
        try { const d = await fetchJson(url + (version ? "?v=" + version : ""), { headers: { Authorization: "Bearer " + id } }); if (!d.same) { takeWords(d); cupboard("put", d); } }
        catch (e) { if (!version) throw e; } // no connection: the copy on the phone will do
      } else if (!ready(daily)) {
        const was = store.get("dayWords", null);
        if (was && was.id === daily.id) return takeWords(was);
        const d = await fetchJson(url + "?day=" + todayKey); takeWords(d);
        if (d.id === daily.id) store.set("dayWords", d);
      }
    })();
    asked.then(() => { tries = 0; }, (e) => { // an answer that is not a story means our server or RevenueCat, not the reader's connection
      asked = null; const late = member && e && e.status;
      document.querySelectorAll(".slide.waiting .desc").forEach((p) => { p.textContent = late ? LATE : OFFLINE; });
      if (late && tries < 4) setTimeout(() => { if (member && !version) getWords().catch(() => {}); }, [3000, 10000, 30000, 90000][tries++]);
    });
    return asked;
  }
  addEventListener("online", () => getWords().catch(() => {}));
  document.addEventListener("visibilitychange", () => { if (!document.hidden && document.querySelector(".slide.waiting")) getWords().catch(() => {}); });

  async function startShop() {
    paintPlan();
    const s = shop(); if (!s) return;
    await checkMember(); loadOffer();
    // Asked again when the connection or the reader comes back, so a plan that began or ended meanwhile is noticed.
    addEventListener("online", checkMember);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) checkMember(); });
  }
  async function checkMember() { if (paying) return; try { await shopReady(); setMember((await shop().getCustomerInfo()).customerInfo); } catch (e) {} } // no connection: keep the last known answer

  // ---------- music ----------
  // Off until asked for. The corner button turns a quiet track on while the feed is on screen, and the choice is remembered.
  const music = window.HLMusic && HLMusic.supported ? HLMusic : null;
  let soundOn = store.get("sound", false) === true;
  function tune() {
    const b = $("sound");
    b.hidden = !music || current !== "feed";
    b.setAttribute("aria-pressed", String(soundOn));
    if (!music) return;
    if (soundOn && current === "feed" && !document.hidden) music.play(); else music.pause();
  }
  $("sound").onclick = () => { soundOn = !soundOn; store.set("sound", soundOn); tune(); toast(soundOn ? "Music on" : "Music off"); };
  document.addEventListener("visibilitychange", tune);

  // ---------- keyboard ----------
  // Arrow keys work anywhere on the feed: left and right between cards, up and down between topics.
  addEventListener("keydown", (e) => {
    if (current !== "feed" || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !$("award").hidden || document.querySelector("dialog[open]")) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const f = $("feed"), behavior = reduced() ? "auto" : "smooth", sec = [...f.children][Math.round(f.scrollTop / Math.max(1, f.clientHeight))];
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { if (sec && sec.go) sec.go(e.key === "ArrowRight" ? 1 : -1); }
    else if (e.key === "ArrowDown" || e.key === "PageDown") f.scrollBy({ top: f.clientHeight, behavior });
    else if (e.key === "ArrowUp" || e.key === "PageUp") f.scrollBy({ top: -f.clientHeight, behavior });
    else return;
    e.preventDefault();
  });

  // ---------- views ----------
  const VIEWS = ["welcome", "onboard", "home", "feed", "explore", "section", "saved", "you"];
  let current = "", cameFrom = null; // cameFrom: the page a story was opened from, for the Back button
  function show(name) {
    VIEWS.forEach((v) => ($(v).hidden = v !== name));
    const setup = name === "welcome" || name === "onboard";
    $("tabs").hidden = setup;
    themeColor(name === "welcome" ? "#5A1414" : name === "feed" ? "#1B1814" : "#F3EEE6");
    document.querySelectorAll(".tabs a").forEach((a) => (a.dataset.tab === (name === "section" ? "explore" : name) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    // a quick fade when changing screens, so the change reads as a move and not a jump
    if (current && current !== name && opened && window.gsap) gsap.fromTo($(name), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: "power1.out", clearProps: "opacity,visibility" });
    if (current !== name) $("toast").hidden = true;
    current = name;
    const back = name === "feed" && cameFrom; $("leave").hidden = !back; if (back) { $("leave").href = back.hash; $("leave").lastElementChild.textContent = back.name; }
    tune(); note("view", { name });
  }
  function route() {
    let name = (location.hash || "#home").slice(1); try { name = decodeURIComponent(name); } catch (e) {}
    if (name.startsWith("t-") && RENAMED[name.slice(2)]) { name = "t-" + RENAMED[name.slice(2)]; history.replaceState(null, "", "#" + name); }
    const topic = name.startsWith("t-") && BY_ID.get(name.slice(2)), sect = name.startsWith("s-") && SECTION.get(name.slice(2)), badge = /^b-\d+$/.test(name) && COLLECTIONS[+name.slice(2)];
    // Someone who arrives by a shared link gets that page at once. They can choose what they like later, on their profile.
    if (!prefs && (topic || sect)) { prefs = { eras: [], themes: [], sections: [] }; store.set("prefs", prefs); }
    if (!prefs) return show("welcome");
    if (topic) return openTopic(topic.id);
    if (name.startsWith("t-")) { history.replaceState(null, "", "#home"); show("home"); renderHome(); return toast("That story is not here any more. Here is the start page instead."); }
    if (sect) { show("section"); return renderSection({ key: "s-" + sect.id, name: sect.name, desc: sect.desc, pic: sect.pic, topics: sect.topics }); }
    if (badge) { show("section"); return renderSection({ key: name, name: badge.name, desc: "Finish all " + badge.topics.length + " of these to earn this badge.", pic: LOOKS[badge.name], topics: badge.topics }); }
    if (name === "explore") { show("explore"); renderExplore(); setTimeout(readyIndex, 400); } // ready before the first letter is typed
    else if (name === "saved") { show("saved"); renderSaved(); }
    else if (name === "you") { show("you"); renderYou(); }
    else if (name === "feed") { cameFrom = null; if (lane) { lane = null; built = false; } show("feed"); if (!built) buildFeed(); }
    else { show("home"); renderHome(); }
  }
  addEventListener("hashchange", route);
  buildEmblem(document.querySelector("#welcome .emblem"));
  $("welcome-in").hidden = !accountsOn;
  $("welcome-in").onclick = () => { askSignIn("", null); mode = "in"; paintSheet(); };
  route();
  opening();
  startAccount();
  startShop();
  getWords().catch(() => {});
  // Keep a copy of the app, and of the cards already seen, so it opens without a connection.
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
})();
