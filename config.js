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
  // "Forgot your password?" needs an email to be sent. Set this to true once a sender address of your own is
  // connected in Supabase (Authentication > Emails > SMTP Settings). Until then the link stays hidden.
  resetEmails: false,
  siteUrl: "https://historyapp-three.vercel.app/",
  downloadUrl: "",
  contactEmail: "support@vaneeghen.co",
  // appleProvider: the number after pt= in a campaign link made in App Store Connect (Analytics > Acquisition > Campaigns).
  // Apple only shows that page once the app has had downloads. With it set, App Store links on the web pages carry a label
  // (ct=) and Apple counts downloads per label. Nothing is counted on this website. Run tools/build-pages.mjs afterwards.
  appleProvider: "",
  // Subscription. Leave revenueCatKey empty and every topic is open to everyone. Put RevenueCat's PUBLIC Apple key
  // here (it starts with "appl_") and, inside the phone app, topics other than today's show one card and then offer
  // the subscription. Never put a RevenueCat secret key (it starts with "sk_") in this file.
  // entitlement is the name you gave the entitlement in RevenueCat. paywallPreview: true shows the lock and the
  // sheet in a browser with a sample price, to check the design; keep it false on the live site.
  revenueCatKey: "",
  entitlement: "member",
  paywallPreview: false,
  // yearlyPlan: the App Store product id of a yearly plan, "historylane_yearly". Leave it empty until that product is on
  // sale at Apple and attached to the entitlement in RevenueCat. The phone app's own copy of this is in native/app-config.json.
  yearlyPlan: "",
  // storyApi: where subscribers' stories come from (api/stories.mjs). Only used when there is a subscription.
  // samples: true turns the website into a sampler: today's story whole, and the first card of the others with a way to
  // the app. Turn it on, with tools/close-library.mjs, on the day the subscription goes on sale.
  storyApi: "api/stories",
  samples: false
};
