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
}
