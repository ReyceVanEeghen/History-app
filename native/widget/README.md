# Home-screen widget

Shows today's story on the iPhone home screen, small and medium sizes. `native/scripts/project.rb` has already added it to the Xcode project, so there is nothing to set up except your team, under Signing & Capabilities for the `HistoryLaneWidget` target.

- `HistoryLaneWidget.swift` is the whole widget.
- `topics.json` is the list it reads. `npm run sync` rewrites it from `topics.js`, in the order the days go through the stories, so the widget and the app name the same one. New stories reach it with a new app version.

Tapping the widget opens the app.
