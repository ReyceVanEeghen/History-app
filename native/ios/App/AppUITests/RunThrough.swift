import StoreKitTest
import XCTest

// Opens the real app on a simulator, goes through it the way a new reader would, and photographs every screen.
// The pictures come out of the test result and are the source for the App Store screenshots.
final class RunThrough: XCTestCase {
    let app = XCUIApplication()
    var store: SKTestSession?

    override func setUpWithError() throws {
        continueAfterFailure = true
        store = try? SKTestSession(configurationFileNamed: "HistoryLane")
        store?.resetToDefaultState()
        store?.clearTransactions()
        store?.disableDialogs = true
    }

    private func shoot(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = name
        a.lifetime = .keepAlways
        add(a)
    }

    private func item(_ label: String) -> XCUIElement {
        app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH[c] %@ AND (elementType == %d OR elementType == %d)", label, XCUIElement.ElementType.button.rawValue, XCUIElement.ElementType.link.rawValue)).firstMatch
    }

    // Clear of the bar at the bottom, so a tap lands on it and not on the bar.
    private func onScreen(_ e: XCUIElement) -> Bool {
        let f = e.frame, h = app.frame.height
        return e.isHittable && f.midY > 60 && f.midY < h - 110
    }

    // What a screen reader would find there, for the log, when something is missing.
    private func labels() -> String {
        let q = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "elementType == %d OR elementType == %d", XCUIElement.ElementType.button.rawValue, XCUIElement.ElementType.link.rawValue))
        return q.allElementsBoundByIndex.prefix(40).map { String($0.label.prefix(40)) }.joined(separator: " | ")
    }

    @discardableResult
    private func tap(_ label: String, wait: TimeInterval = 15) -> Bool {
        let e = item(label)
        guard e.waitForExistence(timeout: wait) else { XCTFail("not found: \(label). There: \(labels())"); shoot("missing-\(label)"); return false }
        for _ in 0..<8 where !onScreen(e) { app.swipeUp(velocity: .slow); sleep(1) }
        if e.isHittable { e.tap() } else { e.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() }
        sleep(2)
        return true
    }

    private func bar(_ label: String) { // the bar at the bottom of the screen
        let e = item(label)
        if e.waitForExistence(timeout: 15) { e.tap(); sleep(2) } else { XCTFail("not found: \(label). There: \(labels())") }
    }

    func testA_RunThrough() throws {
        app.launch()
        XCTAssertTrue(item("Pick what I like").waitForExistence(timeout: 60), "the welcome screen did not come up")
        sleep(4)
        shoot("01-welcome")
        tap("Pick what I like")
        for name in ["Missing Persons", "Murder Mysteries"] {
            let e = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", name)).firstMatch
            if e.waitForExistence(timeout: 5) { e.tap(); sleep(1) } else { XCTFail("not found: \(name)") }
        }
        shoot("02-pick")
        tap("Next")
        if item("Next").waitForExistence(timeout: 3) { tap("Next") } // a busy simulator can lose the first tap
        shoot("03-ready")
        for label in ["Start reading", "Start", "Go to", "Take me"] where item(label).exists { item(label).tap(); break }
        sleep(4)
        shoot("04-home")
        bar("Explore")
        sleep(4)
        shoot("05-explore")
        tap("Ancient Rome")
        sleep(4)
        shoot("06-section")
        tap("Start reading")
        sleep(6)
        shoot("07-story")
        app.swipeLeft()
        sleep(4)
        shoot("08-card")
        app.swipeLeft()
        sleep(3)
        shoot("09-gate")
        if tap("See the subscription") {
            sleep(8)
            shoot("10-paywall")
            tap("Not now")
        }
        bar("Home")
        sleep(3)
        let hero = app.webViews.links.matching(NSPredicate(format: "label CONTAINS[c] %@", "free for everyone")).firstMatch
        if hero.waitForExistence(timeout: 5) { hero.tap() } else { XCTFail("no story of the day") }
        sleep(6)
        shoot("11-today")
        for i in 0..<3 { app.swipeLeft(); sleep(3); shoot("12-today-card-\(i + 1)") }
        bar("Saved")
        shoot("13-saved")
        bar("Profile")
        sleep(2)
        shoot("14-profile")
    }

    // A pretend purchase against the store file on the Mac. RevenueCat's own server also has to accept it, so this
    // only records what the app shows; the real proof is the sandbox purchase in LAUNCH.md.
    func testB_Purchase() throws {
        try XCTSkipIf(store == nil, "no StoreKit test session")
        app.launch()
        if item("Skip, show me everything").waitForExistence(timeout: 60) { tap("Skip, show me everything") }
        sleep(3)
        bar("Profile")
        if tap("See the subscription") {
            sleep(8)
            shoot("20-paywall")
            print("PAYWALL SAYS: " + app.webViews.staticTexts.allElementsBoundByIndex.suffix(14).map { $0.label }.joined(separator: " / "))
            let buy = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH[c] 'Try it free' OR label BEGINSWITH[c] 'Subscribe'")).firstMatch
            if buy.waitForExistence(timeout: 10), buy.isEnabled { buy.tap(); sleep(12) }
            shoot("21-after-buying")
        }
    }

    // Only in the build made with HL_YEARLY=1: both plans on the sheet, then a pretend purchase of the yearly one.
    func testC_Yearly() throws {
        try XCTSkipIf(store == nil, "no StoreKit test session")
        app.launch()
        if item("Skip, show me everything").waitForExistence(timeout: 60) { tap("Skip, show me everything") }
        sleep(3)
        bar("Profile")
        guard tap("See the subscription") else { return }
        sleep(8)
        shoot("30-plans")
        let all = app.webViews.descendants(matching: .any)
        let year = all.matching(NSPredicate(format: "label BEGINSWITH '$24.99 a year'")).firstMatch
        guard year.waitForExistence(timeout: 10) else { return XCTFail("no yearly plan on the sheet") }
        year.tap()
        sleep(2)
        shoot("31-yearly-chosen")
        XCTAssertTrue(all.matching(NSPredicate(format: "label CONTAINS 'then $24.99 a year. It renews every year'")).firstMatch.exists, "the terms did not follow the plan")
        let buy = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH[c] 'Try it free'")).firstMatch
        if buy.waitForExistence(timeout: 10), buy.isEnabled { buy.tap(); sleep(12) }
        shoot("32-after-yearly")
        XCTAssertTrue(store?.allTransactions().contains { $0.productIdentifier == "historylane_yearly" } ?? false, "the pretend store has no yearly purchase")
    }

    // Scrolled right down, the strip behind the clock stays clear on every page that scrolls.
    func testD_Clock() throws {
        app.launch()
        if item("Skip, show me everything").waitForExistence(timeout: 60) { tap("Skip, show me everything") }
        sleep(3)
        for name in ["Profile", "Explore", "Home"] {
            bar(name)
            app.swipeUp(velocity: .slow)
            sleep(2)
            shoot("40-clock-\(name.lowercased())")
        }
    }

    private func openSheet() -> XCUIElement {
        bar("Profile")
        tap("See the subscription")
        sleep(6)
        return app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH[c] 'Try it free' OR label BEGINSWITH[c] 'Subscribe for'")).firstMatch
    }

    private func says(_ text: String, within: TimeInterval = 12) -> Bool {
        app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS[c] %@", text)).firstMatch.waitForExistence(timeout: within)
    }

    // Against Apple's pretend store: the buyer backs out, then restores a purchase made elsewhere, then the plan runs out.
    @MainActor
    func testE_CancelRestoreExpire() async throws {
        guard let store else { throw XCTSkip("no StoreKit test session") }
        app.launch()
        if item("Skip, show me everything").waitForExistence(timeout: 60) { tap("Skip, show me everything") }
        sleep(3)

        try await store.setSimulatedError(.generic(.userCancelled), forAPI: .purchase)
        let buy = openSheet()
        XCTAssertTrue(buy.waitForExistence(timeout: 10), "no buy button")
        buy.tap()
        sleep(6)
        shoot("50-backed-out")
        XCTAssertTrue(buy.exists, "backing out should leave the sheet open")
        XCTAssertFalse(says("did not go through", within: 1), "backing out is not an error")
        XCTAssertTrue(store.allTransactions().isEmpty, "backing out bought something")
        try await store.setSimulatedError(nil, forAPI: .purchase)

        _ = try await store.buyProduct(identifier: "historylane_monthly")
        tap("Restore purchases")
        sleep(10)
        shoot("51-restored")
        XCTAssertTrue(says("You are subscribed"), "restore did not open the app")

        try store.expireSubscription(productIdentifier: "historylane_monthly")
        app.terminate()
        app.launch()
        sleep(8)
        bar("Profile")
        sleep(6)
        shoot("52-ran-out")
        print("AFTER EXPIRY: " + (says("You are subscribed", within: 2) ? "still open" : "locked again"))
    }
}
