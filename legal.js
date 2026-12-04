// Fills in the contact line on the privacy and terms pages from config.js.
(() => {
  const mail = String((window.HL_CONFIG || {}).contactEmail || "").trim();
  document.querySelectorAll("[data-contact]").forEach((n) => {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) return;
    const a = document.createElement("a"); a.href = "mailto:" + mail; a.textContent = mail;
    n.replaceChildren("Write to ", a, ".");
  });
})();
