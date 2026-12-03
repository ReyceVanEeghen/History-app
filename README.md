# History Lane

A scroll-and-swipe history feed. Scroll down for a new topic, swipe sideways for the photographs inside it, save the ones you like.

The name lives in `topics.js` (`APP_NAME`), the `<title>` of `index.html` and `manifest.webmanifest`. The logo is drawn in code by `buildEmblem` in `app.js`.

## Files

- `index.html`: the page.
- `styles.css`: the whole look. The six colours and the font at the top are the design system.
- `topics.js`: the content. Each topic lists Wikipedia article titles; add a topic by copying a block.
- `app.js`: the app logic.
- `sw.js`: the offline copy. Keeps the app, and the cards and photographs already seen, so it opens without a connection.

## Where the photos and text come from

Each card loads its photo, description and source link from Wikipedia's public summary API when it comes on screen. Nothing is stored on a server. Saved topics and chosen eras are kept in the visitor's own browser.

Wikipedia text is CC BY-SA and each card links back to its article. Images have their own licences, which vary by image. Check them before using this commercially.

## Run and deploy

There is no build step. Open `index.html` through any static server, or import this repository on Vercel and deploy with the default settings.

## Accounts (sign-in, saved topics, reading log)

Accounts are off until `config.js` names a Supabase project. While they are off, everything is kept on the device and nobody is asked to sign in.

To turn them on:

1. Create a project at supabase.com.
2. In the SQL editor, run `supabase/schema.sql`. It creates one table, `progress`, where each person can only read and write their own row.
3. In Authentication > Sign In / Providers > Email, turn off "Confirm email". People then sign up and sign in with an email and password and no email is sent.
4. In Project Settings > API, copy the project URL and the `anon` (publishable) key into `config.js`. Never use the `service_role` key.

With accounts on, tapping Save while signed out opens the account sheet (create an account, or sign in). After signing in, saved topics, badges and the reading log are combined with the account's copy and kept in step from then on.

People can delete their account from the You page; that calls the `delete_my_account` function in `supabase/schema.sql`.

Still to do: "Forgot password". It needs an email, so it waits until a custom sender address is connected in Supabase (Authentication > Emails > SMTP Settings).
