// Runs inside the phone app only, before app.js. It switches on the phone features the app uses,
// so app.js finds them at Capacitor.Plugins.Haptics, .Share, .LocalNotifications, .Purchases and .Preferences.
["Haptics", "Share", "LocalNotifications", "Purchases", "Preferences"].forEach((name) => { try { capacitorExports.registerPlugin(name); } catch (e) {} });
// If the web view's storage was cleared by the phone, put back the copy app.js keeps in the phone's settings store, and start again.
(() => {
  const P = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Preferences;
  if (!P || localStorage.getItem("bs-prefs") || sessionStorage.getItem("restored")) return;
  sessionStorage.setItem("restored", "1");
  P.get({ key: "history-lane" }).then((r) => {
    const all = r && r.value ? JSON.parse(r.value) : null; if (!all || !all["bs-prefs"] || localStorage.getItem("bs-prefs")) return;
    Object.entries(all).forEach(([k, v]) => { if (k.startsWith("bs-") && typeof v === "string") localStorage.setItem(k, v); });
    location.reload();
  }).catch(() => {});
})();
