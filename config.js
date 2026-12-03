// History Lane, account settings.
// Leave both values empty and the app keeps everything on the device, with no sign-in.
// Fill them in (Supabase dashboard > Project Settings > API) and tapping Save asks people to sign in,
// and their saved topics, badges and reading log follow their account.
// Use the "anon" / publishable key only. It is designed to be public. Never put the service_role key here.
window.HL_CONFIG = {
  supabaseUrl: "",
  supabaseKey: ""
};
