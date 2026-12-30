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

    @discardableResult
    private func tap(_ label: String, wait: TimeInterval = 15) -> Bool {
        let e = item(label)
        guard e.waitForExistence(timeout: wait) else { XCTFail("not found: \(label)"); shoot("missing-\(label)"); return false }
        if e.isHittable { e.tap() } else { e.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() }
        sleep(2)
        return true
    }

    func testRunThrough() throws {
        app.launch()
        XCTAssertTrue(item("Pick what I like").waitForExistence(timeout: 60), "the welcome screen did not come up")
        sleep(4)
        shoot("01-welcome")
        tap("Pick what I like")
        for name in ["Ancient Rome", "Murder Mysteries", "Pirates"] { let e = item(name); if e.waitForExistence(timeout: 5) { e.tap() } }
        shoot("02-pick")
        tap("Next")
        sleep(2)
        shoot("03-ready")
        for label in ["Start reading", "Start", "Go to", "Take me"] where item(label).exists { item(label).tap(); break }
        sleep(4)
        shoot("04-home")
        tap("Explore")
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
        tap("Home")
        sleep(3)
        let hero = app.webViews.links.matching(NSPredicate(format: "label CONTAINS[c] %@", "free for everyone")).firstMatch
        if hero.waitForExistence(timeout: 5) { hero.tap() } else { XCTFail("no story of the day") }
        sleep(6)
        shoot("11-today")
        for i in 0..<3 { app.swipeLeft(); sleep(3); shoot("12-today-card-\(i + 1)") }
        tap("Saved")
        shoot("13-saved")
        tap("Profile")
        sleep(2)
        shoot("14-profile")
    }

    // A pretend purchase against the store file on the Mac. RevenueCat's own server also has to accept it, so this
    // only records what the app shows; the real proof is the sandbox purchase in LAUNCH.md.
    func testPurchase() throws {
        try XCTSkipIf(store == nil, "no StoreKit test session")
        app.launch()
        if item("Skip, show me everything").waitForExistence(timeout: 60) { tap("Skip, show me everything") }
        sleep(3)
        tap("Profile")
        app.swipeUp()
        if tap("See the subscription") {
            sleep(8)
            shoot("20-paywall")
            let buy = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH[c] 'Try it free' OR label BEGINSWITH[c] 'Subscribe'")).firstMatch
            if buy.isEnabled { buy.tap(); sleep(12) }
            shoot("21-after-buying")
        }
    }
}
