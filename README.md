# History Lane

A scroll-and-swipe history feed. Scroll down for a new topic, swipe sideways for the photographs inside it, save the ones you like.

The name lives in `topics.js` (`APP_NAME`), the `<title>` of `index.html` and `manifest.webmanifest`. The logo is drawn in code by `buildEmblem` in `app.js`.

## Files

- `index.html`: the page.
- `styles.css`: the whole look. The six colours and the font at the top are the design system.
- `topics.js`: the content. Each topic is six written cards, each tied to a Wikipedia article; add a topic by copying a block.
- `photos.js`: each card's photograph, its author and its licence. Made by `node tools/build-photos.mjs`; run that after changing `topics.js`.
- `app.js`: the app logic.
- `config.js`: account keys, the links used when sharing, and the contact address for the legal pages.
- `privacy.html`, `terms.html`: the privacy policy and terms, linked from the You page.
- `sw.js`: the offline copy. Keeps the app, and the cards and photographs already seen, so it opens without a connection.

## Where the photos and text come from

The words on the cards are written for the app. The photographs are from Wikimedia Commons. `tools/build-photos.mjs` looks each one up once and writes its address, author and licence into `photos.js`, so a card needs nothing from Wikipedia to appear. The tool only accepts freely licensed pictures and lists any card left without one; give such a card another article to borrow from in `PHOTOS` at the bottom of `topics.js`.

Every card shows a credit line (author and licence) that opens the photograph's own page. "Read more" opens the Wikipedia article in a sheet inside the app. Wikipedia text is CC BY-SA 4.0 and the sheet says so.

Free licences still carry conditions, usually naming the author and the licence, which the credit line does. Before a commercial release, read through the list the tool prints under "Worth a look" and spot-check the credits.

## Badges

A badge is earned by finishing every topic in an era (or every topic of one kind of story), not by finishing one topic. Finishing a topic shows how far along its era is. Keep at least three topics in every era so each badge takes some work.

## Sharing and reminders

Share sends a message that names the card or topic, a link that opens it, and, once `downloadUrl` is set in `config.js`, a link to get the app.

The daily reminder is a real notification when the app runs inside a Capacitor shell with the Local Notifications plugin. In a browser nothing can be scheduled without a server, so the reminder is a repeating calendar event with an alert.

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

Still to do: "Forgot password". It needs an email, so it waits until a custom sender address is connected in Supabase (Authentication > Emails > SMTP Settings). Before an App Store release it also needs `contactEmail` in `config.js` and a native shell (Capacitor) around the site.
