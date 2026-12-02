# Backstory

A scroll-and-swipe history feed. Scroll down for a new topic, swipe sideways for the photographs inside it, save the ones you like.

The name is a working title. Change it in `topics.js` (`APP_NAME`) and in the `<title>` of `index.html`.

## Files

- `index.html`: the page.
- `styles.css`: the whole look. The six colours and the font at the top are the design system.
- `topics.js`: the content. Each topic lists Wikipedia article titles; add a topic by copying a block.
- `app.js`: the app logic.

## Where the photos and text come from

Each card loads its photo, description and source link from Wikipedia's public summary API when it comes on screen. Nothing is stored on a server. Saved topics and chosen eras are kept in the visitor's own browser.

Wikipedia text is CC BY-SA and each card links back to its article. Images have their own licences, which vary by image. Check them before using this commercially.

## Run and deploy

There is no build step. Open `index.html` through any static server, or import this repository on Vercel and deploy with the default settings.
