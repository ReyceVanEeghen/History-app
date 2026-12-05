# Home-screen widget

Shows today's topic on the iPhone home screen, small and medium sizes. It has not been compiled yet: it was written on a machine without Xcode, so expect to fix a small error or two on the first build.

Files here:

- `HistoryLaneWidget.swift` is the whole widget.
- `topics.json` is the list it reads. `npm run sync` rewrites it from `topics.js`, so run that first.

## Adding it in Xcode (about five minutes, once)

1. `cd native && npm run ios` to open the project.
2. File > New > Target, choose **Widget Extension**, press Next.
3. Name it `HistoryLaneWidget`. Untick **Include Live Activity**, **Include Control** and **Include Configuration App Intent**. Press Finish, then Activate if asked.
4. Xcode creates a `HistoryLaneWidget` folder with its own Swift files. Delete the Swift files it made (move to bin). Keep `Info.plist` and `Assets`.
5. Drag `HistoryLaneWidget.swift` and `topics.json` from this folder into that `HistoryLaneWidget` group. In the box that appears choose **Reference files in place** (not copy), and tick only the **HistoryLaneWidget** target.
6. Select the project, then the HistoryLaneWidget target, General: set Minimum Deployments to iOS 17.0. Under Signing & Capabilities pick the same team as the app.
7. Run the app on your phone, go to the home screen, press and hold, tap Edit > Add Widget, and search for History Lane.

Because the files are referenced in place, later `npm run sync` runs update the widget's topic list by themselves. The widget must be rebuilt (a new app version) to pick up new topics.

Tapping the widget opens the app. Today's topic in the widget matches the app's because both count days from 1 January 2026 through the same list in the same order.
