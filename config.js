// History Lane, account settings.
// Leave both values empty and the app keeps everything on the device, with no sign-in.
// Fill them in (Supabase dashboard > Project Settings > API) and tapping Save asks people to sign in,
// and their saved topics, badges and reading log follow their account.
// Use the "anon" / publishable key only. It is designed to be public. Never put the service_role key here.
//
// Sharing: a shared topic carries a link that opens it. siteUrl is where the app lives on the web; leave it empty
// and the address the app was opened from is used. Once the app is in the stores, put its store page (or a page
// that links to both stores) in downloadUrl and every shared message will end with "Get History Lane: <that link>".
//
// contactEmail is shown on the privacy and terms pages. Set it before release: both stores need a way to reach you.
window.HL_CONFIG = {
  supabaseUrl: "",
  supabaseKey: "",
  siteUrl: "https://historyapp-three.vercel.app/",
  downloadUrl: "",
  contactEmail: ""
};
