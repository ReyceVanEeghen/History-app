# Called by gate.mjs. A browser pretending to be the phone app, with a pretend App Store.
from playwright.sync_api import sync_playwright
DAY = open("/tmp/gate_day.txt").read()
FAKE = """(who,state)=>{}"""
def fake(who, active, fail_buy="none", trial_used=False):
    return """(()=>{const K=JSON.parse(localStorage.getItem('yy')||'null'),S=window.__s=K||{id:'%s',on:%s,mode:'%s'},keep=()=>localStorage.setItem('yy',JSON.stringify(S));const info=()=>({customerInfo:{entitlements:{active:S.on?{member:{identifier:'member'}}:{}}}});
const real={configure:async()=>{},getCustomerInfo:async()=>info(),getAppUserID:async()=>({appUserID:S.id}),checkTrialOrIntroductoryPriceEligibility:async()=>({historylane_monthly:{status:%d}}),
getOfferings:async()=>({current:{monthly:{product:{identifier:'historylane_monthly',priceString:'$3.99',subscriptionPeriod:'P1M',introPrice:{price:0,periodUnit:'WEEK',periodNumberOfUnits:1}}}}}),
purchasePackage:async()=>{if(S.mode==='cancel')throw{userCancelled:true};if(S.mode==='error')throw new Error('x');S.on=true;S.id='$RCAnonymousID:payer0001';keep();return info()},restorePurchases:async()=>{if(S.mode==='restore'){S.on=true;S.id='$RCAnonymousID:payer0001';keep()}return info()}};
const prefs=window.__prefs={};const P={Purchases:real,Haptics:{impact:async()=>{}},Preferences:{get:async({key})=>({value:localStorage.getItem('zz-'+key)}),set:async({key,value})=>{localStorage.setItem('zz-'+key,value)},remove:async({key})=>{localStorage.removeItem('zz-'+key)}}};
Object.defineProperty(window,'Capacitor',{value:{isNativePlatform:()=>true,getPlatform:()=>'ios',Plugins:P},writable:false});window.capacitorExports={registerPlugin:()=>{}}})()""" % (who, "true" if active else "false", fail_buy, 1 if trial_used else 2)
def t(n, ok, more=""): print("PASS" if ok else "FAIL", n, "" if ok else more)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    def go(who, active, mode="none", path="", used=False, block=False):
        c = b.new_context(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True, reduced_motion="reduce"); c.add_init_script(fake(who, active, mode, used))
        c.add_init_script("if(!localStorage['bs-prefs']&&!localStorage['zz-history-lane'])localStorage['bs-prefs']='{\"eras\":[],\"themes\":[],\"sections\":[]}'")
        c.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); c.route("**/capacitor.js", lambda r: r.fulfill(body="", content_type="text/javascript")); g = c.new_page(); g.errs = []; g.on("pageerror", lambda e: g.errs.append(str(e)))
        if block: c.route("**/api/**", lambda r: r.abort())
        g.goto("http://localhost:8770/" + path); g.wait_for_timeout(2500); return c, g
    slides = "id=>[...document.querySelectorAll('#t-'+id+' .slide:not(.cover):not(.ask):not(.gate)')].map(s=>s.querySelector('.desc').textContent)"
    c, g = go("$RCAnonymousID:nobody001", False, path="#t-" + DAY); s = g.evaluate(slides, DAY)
    t("reader without a subscription: today's story is whole", len(s) == 6 and all(len(x) > 15 and 'moment' not in x and 'connection' not in x for x in s) and "One moment" not in "".join(s), s)
    g.evaluate("location.hash='#t-osage-murders'"); g.wait_for_timeout(1200); s = g.evaluate(slides, "osage-murders"); t("another story: one card, then the offer", len(s) == 1 and g.locator("#t-osage-murders .gate").count() == 1, s)
    g.locator("#t-osage-murders .hint.ghost").first.evaluate("n=>n.click()"); g.wait_for_timeout(900); t("case file asks for the subscription", g.evaluate("document.getElementById('paywall').open"))
    txt = g.locator("#paywall").inner_text(); t("price, trial, renewal, how to cancel, restore, terms and privacy are on the sheet", all(x in txt for x in ["Try it free for 7 days", "$3.99 a month", "renews until you cancel", "Apple account settings", "Restore purchases", "Terms", "Privacy"]), txt)
    print("     sheet: " + " / ".join(txt.split("\n")[:16]))
    g.click("#paywall-buy"); g.wait_for_timeout(2500); g.evaluate("location.hash='#t-osage-murders'"); g.wait_for_timeout(1200); s = g.evaluate(slides, "osage-murders"); t("after buying: the whole story, from the server", len(s) == 6 and all(len(x) > 15 and 'moment' not in x and 'connection' not in x for x in s), s)
    g.locator("#t-osage-murders .hint.ghost").first.evaluate("n=>n.click()"); g.wait_for_timeout(900); t("after buying: the case file opens", "Timeline" in g.locator("#case").inner_text()); t("no page errors", not g.errs, g.errs)
    c.route("**/api/**", lambda r: r.abort()); g.goto("http://localhost:8770/#t-villisca"); g.reload(); g.wait_for_timeout(2500); s = g.evaluate(slides, "villisca"); t("subscriber offline: every story from the copy on the phone", len(s) == 6 and all(len(x) > 15 and 'moment' not in x and 'connection' not in x for x in s), s)
    g.evaluate("sessionStorage.clear();window.__s.on=false"); c.close()
    c, g = go("$RCAnonymousID:nobody001", False, "restore"); g.evaluate("location.hash='#you'"); g.wait_for_timeout(500); g.click("#plan-restore"); g.wait_for_timeout(2500); t("restore purchases opens everything", "You are subscribed" in g.locator("#plan-line").inner_text()); c.close()
    c, g = go("$RCAnonymousID:nobody001", False); g.evaluate("location.hash='#you'"); g.wait_for_timeout(500); g.click("#plan-restore"); g.wait_for_timeout(1200); t("nothing to restore: says so", "No subscription was found" in g.locator("#toast").inner_text(), g.locator("#toast").inner_text()); c.close()
    for m, want in [("cancel", ""), ("error", "You have not been charged")]:
        c, g = go("$RCAnonymousID:nobody001", False, m, "#you"); g.click("#plan-open"); g.wait_for_timeout(700); g.click("#paywall-buy"); g.wait_for_timeout(700); e = g.locator("#paywall-error"); t("purchase " + m, (not e.is_visible()) if not want else want in e.inner_text()); c.close()
    c, g = go("$RCAnonymousID:nobody001", False, path="#you", used=True); g.click("#plan-open"); g.wait_for_timeout(900); t("trial already used: no free trial is promised", "free" not in g.locator("#paywall-buy").inner_text().lower() and "$3.99" in g.locator("#paywall-buy").inner_text(), g.locator("#paywall-buy").inner_text()); c.close()
    c, g = go("$RCAnonymousID:nobody001", False, path="#t-" + DAY, block=True); s = g.evaluate(slides, DAY); t("first open with no connection: says so, does not hang", any("needs a connection" in x for x in s), s); c.close()
    c, g = go("$RCAnonymousID:nobody001", False); g.evaluate("""localStorage.setItem('bs-saved','["pompeii"]');location.hash='#you'"""); g.reload(); g.wait_for_timeout(1500); g.evaluate("location.hash='#you'"); g.wait_for_timeout(1500)
    g.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('bs-')).forEach(k=>localStorage.removeItem(k));sessionStorage.clear()"); g.reload(); g.wait_for_timeout(2500); t("storage cleared by the phone: saved stories come back", "pompeii" in (g.evaluate("localStorage.getItem('bs-saved')") or ""), g.evaluate("JSON.stringify(localStorage)")[:300])
    g.goto("http://localhost:8770/#you"); g.wait_for_timeout(800); g.click("#erase"); g.wait_for_timeout(400); g.click("#erase-go"); g.wait_for_timeout(2500); t("erase everything really erases", not g.evaluate("localStorage.getItem('bs-saved')") and "bs-saved" not in (g.evaluate("localStorage.getItem('zz-history-lane')") or ""), g.evaluate("JSON.stringify(localStorage)")[:900]); c.close(); 
    c = b.new_context(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True, reduced_motion="reduce", service_workers="block"); c.add_init_script("localStorage['bs-prefs']='{\"eras\":[],\"themes\":[],\"sections\":[]}'"); c.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort()); g = c.new_page(); g.errs = []; g.on("pageerror", lambda e: g.errs.append(str(e)))
    g.goto("http://localhost:8771/#t-" + DAY); g.wait_for_timeout(2500); s = g.evaluate(slides, DAY); t("launch-day website: today's story is whole", len(s) == 6 and all(len(x) > 15 and "moment" not in x and "connection" not in x for x in s), s)
    g.evaluate("location.hash='#t-osage-murders'"); g.wait_for_timeout(1200); s = g.evaluate(slides, "osage-murders"); t("launch-day website: another story shows one card and the way to the app", len(s) == 1 and "Get the app" in g.locator("#t-osage-murders").inner_text(), s)
    g.locator("#t-osage-murders .btn", has_text="Get the app").evaluate("n=>n.click()"); g.wait_for_timeout(1500); t("launch-day website: Get the app opens the app page", g.url.endswith("app.html") and "App Store" in g.inner_text("main"), g.url); t("launch-day website: no page errors", not g.errs, g.errs); c.close(); b.close()
