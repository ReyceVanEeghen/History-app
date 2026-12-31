# Tests

They drive a real Chrome against the files in this repo. Photographs are stand-ins, so nothing is fetched from Wikimedia.

    cd tools/tests
    pip install playwright          # Chrome must be installed
    npm i axe-core                  # only for accessibility.py
    python3 serve.py &              # the app on port 8765 with the live site's security headers
    python3 screens.py              # every screen, saving, sharing, offline, dead links (about 5 minutes)
    python3 flow.py                 # first open to finished profile, at three sizes, and the reminder step in the phone app
    python3 search_related.py       # search with misspellings, other names and dates; the next-topic link
    python3 security.py             # damaged saved data, a hostile article in the reader, speed
    python3 accessibility.py        # axe on every screen, sideways scrolling at nine widths
    python3 fit.py                  # every card of every topic fits on two phone sizes
    python3 day.py                  # the daily topic changes at midnight and never repeats early
    python3 desktop.py              # pictures of the wide layout, in shots/

`node tools/tests/pages.mjs` checks the plain web pages: links, addresses, sitemap and what the buttons say.

`node tools/tests/rehearse.mjs` rehearses the move to an own address and launch day on a copy. Run it after every merge.

`node tools/tests/live.mjs` reads the real website from outside and compares it with these files. `.github/workflows/website.yml` runs both on GitHub.

`node tools/check.mjs` checks the library itself. After changing topics run `node tools/build-related.mjs`, `node tools/build-sections.mjs`, then `node tools/build-pages.mjs`.
