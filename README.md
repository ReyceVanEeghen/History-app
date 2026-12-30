# History Lane

A scroll-and-swipe history feed. Scroll down for a new topic, swipe sideways for the photographs inside it, save the ones you like.

The name lives in `topics.js` (`APP_NAME`), the `<title>` of `index.html` and `manifest.webmanifest`. The logo is drawn in code by `buildEmblem` in `app.js`.

## Files

- `index.html`: the page.
- `styles.css`: the whole look. The six colours and the font at the top are the design system.
- `sections.js`: the sections on Explore and which stories are in each, best first. Made by `node tools/build-sections.mjs`; do not edit by hand.
- `cases.js`: the case files (timeline, people, evidence, theories, status, sources) of the 80 crime and missing-person stories. Loaded only when one is opened.
- `lib.js`, `words.json`, `api/_data/words.json`: made from `topics.js` by `tools/build-lib.mjs`; do not edit by hand. `lib.js` is what the page loads: every story's name and first card. `words.json` is the text of the other cards.
- `api/stories.mjs`: hands out story text to the phone app. The story of the day is open to anyone; the rest needs a RevenueCat id with an active subscription. It reads `RC_SECRET_KEY` and `RC_ENTITLEMENT` from Vercel's environment variables and refuses everyone while they are missing.
- `topics.js`: the content. Each topic is six written cards, each tied to a Wikipedia article; add a topic by copying a block.
- `photos.js`: each card's photograph: its file on Wikimedia Commons, size, author and licence. Chosen once and fixed, so a picture never changes under a card.
- `tools/build.sh`: run `sh tools/build.sh` after any change to the content. It makes every generated file, copies the app into `native/` and runs the checks.
- `tools/licences.mjs`: counts the photograph licences and fails on any a paid app may not use.
- `tools/close-library.mjs`: for the day the subscription goes on sale. Turns the website into a sampler.
- `app.html`: the page about the iPhone app, made by `tools/build-pages.mjs`, like the pages in `t/` (stories) and `s/` (sections). Their buttons follow `downloadUrl` and `samples` in `config.js`.
- `store.js`: labels the App Store button with where the visitor came from, once `appleProvider` is set. Keeps and sends nothing.
- `tools/set-domain.mjs`: moves the website to its own address, and back.
- `tools/check.mjs`: run `node tools/check.mjs` after any change to the content. It fails on duplicates, missing quiz questions, missing or unlicensed photographs and text that is too long.
- `app.js`: the app logic.
- `config.js`: account keys, the links used when sharing, and the contact address for the legal pages.
- `privacy.html`, `terms.html`: the privacy policy and terms, linked from the profile page.
- `sw.js`: the offline copy. Keeps the app, and the cards and photographs already seen, so it opens without a connection.

## Where the photos and text come from

The words on the cards are written for the app. The photographs are from Wikimedia Commons. A row in `photos.js` is all a card needs to show its picture; the app works out the address from it. `tools/build-photos.mjs` can look up rows for new articles.

The About button on a card shows the author and licence, and opens the photograph's own page or the full Wikipedia article inside the app. Wikipedia text is CC BY-SA 4.0 and the sheet says so.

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
5. In `vercel.json`, add the project URL to `connect-src` in the Content-Security-Policy line. Until it is there the browser blocks every sign-in on the live site.

With accounts on, tapping Save while signed out opens the account sheet (create an account, or sign in). After signing in, the profile, interests, saved topics, badges and reading log are combined with the account's copy and kept in step from then on.

People can delete their account from their profile; that calls the `delete_my_account` function in `supabase/schema.sql`.

"Forgot your password?" is built but hidden, because it has to send an email. To show it:

1. In Supabase, connect a sender address of your own (Authentication > Emails > SMTP Settings), so the email comes from you and not from Supabase.
2. In Authentication > URL Configuration, add the address in `siteUrl` to the allowed redirect URLs. The link in the email opens there and asks for the new password.
3. Set `resetEmails: true` in `config.js`.

"Confirm email" can stay off. If you turn it on later, the app already handles it.

People are asked to make an account the first time they tap Save, and can choose "Save on this phone only" instead. Apple can reject an app that insists on an account for something that works without one, so keep that choice.

## The phone app

The `native/` folder is the Capacitor shell: an Xcode project for iPhone that packs this same app. The website does not use it and Vercel ignores it (`.vercelignore`).

Inside the shell the app gets a tap you can feel on Save and on earning a badge, the phone's own share sheet, a real daily notification, the crest as its icon and launch screen, and every file packed in, so it opens with no connection (photographs still need one the first time). It is set to iPhone, portrait only. The typeface and GSAP are served from `assets/`, so the app talks to nobody but Wikimedia and, when signed in, Supabase.

To build it you need a Mac with Xcode 26 or later, Node 24 or later, and a paid Apple Developer account.

1. Set `contactEmail` in `config.js`. It appears on the privacy, terms and help pages, which Apple checks.
2. `cd native && npm install && npm run ios`. This copies the app into `native/www`, updates the Xcode project and opens it.
3. In Xcode, pick your team under Signing & Capabilities, then run it on your own phone and try Save, Share and the reminder.
4. Product > Archive, then upload to App Store Connect. Use `privacy.html` as the privacy policy URL and `support.html` as the support URL.

The Home Screen widget, the privacy file and the screen-by-screen test are added to the Xcode project by `native/scripts/project.rb`. Pushing to the `ios-proof` branch builds the app on one of GitHub's Macs, runs it on simulators and leaves the pictures on `ios-proof-results`.

Run `npm run sync` in `native/` after any change to the app's files. The bundle id is `co.vaneeghen.historylane` (`native/capacitor.config.json` and the Xcode project); change it before the first upload if you want another, because it cannot be changed afterwards.

## Subscription

On in the phone app (`native/app-config.json`) and off on the website. With it on, today's topic is whole for everyone; every other topic shows its first card and then a card offering the subscription. The sheet takes its price, period and any free trial from the store, never from this code. Restore purchases is on the sheet and on your profile.

To switch it on:

1. In App Store Connect, sign the Paid Apps agreement and add bank and tax details, then create an auto-renewable subscription (one group, one monthly product) with its price and, if you want one, a free trial.
2. In RevenueCat, create a project, add the iOS app with its bundle id and App Store Connect key, create an entitlement called `member`, attach the product to it, and put the product in the default offering as the Monthly package.
3. Put RevenueCat's public Apple key (starts `appl_`) in `native/app-config.json`. The website keeps its own, empty setting in `config.js`. Never put the secret key (`sk_`) in a file: it goes in Vercel as `RC_SECRET_KEY`, with `RC_ENTITLEMENT` set to `member`, and the site must be deployed again before Vercel uses them. `api/stories.mjs` calls RevenueCat's REST API v1, so make a **V1** secret key. In RevenueCat, Project settings > General, leave sandbox testing access on Anybody: Apple's reviewer buys in the sandbox, and with it off the stories stay locked for them.
4. `cd native && npm run sync`, then test a purchase on a real iPhone with a sandbox Apple account before submitting. Submit the subscription product for review together with the app version.

5. On launch day, make the repository private, put the App Store address in `downloadUrl` in `config.js`, run `node tools/close-library.mjs`, check with `node tools/tests/pages.mjs` and push. Until then every story is free on the website.

Set `paywallPreview: true` to see the lock and the sheet in a browser with a sample price. Keep it false on the live site.
