// Shared by the privacy, terms and help pages.
// 1. Shows only the sections that match how this build is set up in config.js, so the pages never describe
//    accounts or a subscription that the app does not have:
//      data-if="accounts" / "no-accounts"  - sign-in is on when supabaseUrl and supabaseKey are both filled in
//      data-if="subs" / "free"             - the subscription is on when revenueCatKey is filled in
//      The iPhone app sells the subscription and the website does not, so the addresses given to Apple end in
//      ?for=iphone, which shows the subscription sections on the website too. Links between the pages keep it.
//    Those sections carry the hidden attribute in the HTML, so a reader without scripts sees none of them.
// 2. Fills in the contact address from config.js.
(() => {
  const CFG = window.HL_CONFIG || {};
  const has = (v) => String(v || "").trim() !== "";
  const iphone = new URLSearchParams(location.search).get("for") === "iphone";
  if (iphone) document.querySelectorAll('a[href="privacy.html"],a[href="terms.html"],a[href="support.html"]').forEach((a) => { a.href += "?for=iphone"; });
  const mode = {
    accounts: has(CFG.supabaseUrl) && has(CFG.supabaseKey),
    subs: has(CFG.revenueCatKey) || CFG.paywallPreview === true || CFG.samples === true || iphone // samples: the website once the library is closed
  };
  const show = { accounts: mode.accounts, "no-accounts": !mode.accounts, subs: mode.subs, free: !mode.subs };
  document.querySelectorAll("[data-if]").forEach((n) => { n.hidden = !show[n.dataset.if]; });

  const mail = String(CFG.contactEmail || "").trim();
  window.HL_CONTACT = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail) ? mail : "";
  document.querySelectorAll("[data-contact]").forEach((n) => {
    if (!window.HL_CONTACT) return;
    const a = document.createElement("a"); a.href = "mailto:" + mail; a.textContent = mail;
    n.replaceChildren(n.dataset.contact || "Write to ", a, ".");
  });
})();
