// The report form on the Help page. It needs no server, domain or form service: it writes the message into the
// person's own email app, addressed to contactEmail from config.js, and they press send there. If no email app
// opens, the same text can be copied and the address is shown to paste it into.
// Opened from a card's Report link, the page arrives with ?id=<topic id>&topic=<topic title>&card=<card title>,
// fills in "Which topic or card?" and points the Back link at that topic.
(() => {
  const $ = (id) => document.getElementById(id);
  const form = $("report");
  if (!form) return;
  const q = new URLSearchParams(location.search);
  const clean = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);
  const id = clean(q.get("id"), 80).replace(/[^a-z0-9-]/gi, "");
  const where = [clean(q.get("topic"), 120), clean(q.get("card"), 120)].filter(Boolean).join(", card: ");

  // Options the build does not offer (the subscription one in a free build) are removed outright:
  // iPhone's picker ignores the hidden attribute on options.
  form.querySelectorAll("option[hidden]").forEach((o) => o.remove());

  if (where) $("report-where").value = where;
  if (id) $("back").href = "./#t-" + id;
  if (where && location.hash !== "#report-title") $("report-title").scrollIntoView({ block: "start" });

  const native = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) ||
    /\bHistoryLane\b/.test(navigator.userAgent);
  const to = window.HL_CONTACT || "";

  function message() {
    const kind = $("report-kind").value, place = clean($("report-where").value, 200), text = $("report-text").value.trim();
    const lines = [text, "", "About: " + kind];
    if (place) lines.push("Topic or card: " + place + (id ? " (" + id + ")" : ""));
    lines.push("Sent from: History Lane " + (native ? "iPhone app" : "website"));
    if (/not working/i.test(kind)) { let l = []; try { l = JSON.parse(localStorage.getItem("bs-errors") || "[]"); } catch (e) {} if (l.length) lines.push("", "Notes for us (delete them if you like):", ...l); }
    return { subject: "History Lane: " + kind, body: lines.join("\n"), text };
  }

  function check(m) {
    const err = $("report-error");
    if (m.text.length < 3) { err.textContent = "Please write a few words about what is wrong."; err.hidden = false; $("report-text").focus(); return false; }
    err.hidden = true; return true;
  }

  function done(line, m) {
    $("report-done-line").textContent = line;
    $("report-preview").textContent = (to ? "To: " + to + "\n" : "") + "Subject: " + m.subject + "\n\n" + m.body;
    $("report-done").hidden = false;
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const m = message();
    if (!check(m)) return;
    if (!to) { done("Email is not set up for this version yet. Copy the message and keep it until a contact address is listed below.", m); return; }
    location.href = "mailto:" + to + "?subject=" + encodeURIComponent(m.subject) + "&body=" + encodeURIComponent(m.body);
    done("Your email app should now be open with this message. If nothing opened, tap Copy the message instead and send it to " + to + ".", m);
  });

  $("report-copy").addEventListener("click", async () => {
    const m = message();
    if (!check(m)) return;
    const all = (to ? "To: " + to + "\n" : "") + "Subject: " + m.subject + "\n\n" + m.body;
    let ok = false;
    try { await navigator.clipboard.writeText(all); ok = true; } catch (_) { /* clipboard not allowed: the text is shown below to select by hand */ }
    done(ok ? "Copied. Paste it into an email" + (to ? " to " + to : "") + "." : "Select the text below and copy it" + (to ? ", then send it to " + to : "") + ".", m);
  });
})();
