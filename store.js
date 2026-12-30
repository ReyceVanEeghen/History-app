// On the page about the iPhone app, once the app is in the store. The App Store button carries a label, such as
// "youtube-shorts", taken from the utm_ words in the address, and Apple counts downloads per label. This file keeps
// nothing, sets no cookie and sends nothing: the label only goes along if the person taps the button.
(() => {
  const q = new URLSearchParams(location.search), word = (k) => (q.get(k) || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 14);
  const label = [word("utm_source"), word("utm_campaign")].filter(Boolean).join("-");
  if (label) document.querySelectorAll("a[data-store]").forEach((a) => { const u = new URL(a.href); if (u.hostname === "apps.apple.com" && u.searchParams.has("pt")) { u.searchParams.set("ct", label); a.href = u.href; } });
})();
