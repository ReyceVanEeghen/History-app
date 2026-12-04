// Runs inside the phone app only, before app.js. It switches on the phone features the app uses,
// so app.js finds them at Capacitor.Plugins.Haptics, .Share and .LocalNotifications.
["Haptics", "Share", "LocalNotifications", "Purchases"].forEach((name) => { try { capacitorExports.registerPlugin(name); } catch (e) {} });
