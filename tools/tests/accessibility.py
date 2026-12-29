import json,os
from playwright.sync_api import sync_playwright
A=open(os.environ.get('AXE','node_modules/axe-core/axe.min.js')).read();U="http://localhost:8765/"
JPG=open('tall.jpg','rb').read()
def stub(r):
    u=r.request.url
    if "localhost" in u or u.startswith(("data","blob")):return r.continue_()
    if "wikimedia" in u:return r.fulfill(body=JPG,content_type="image/jpeg",headers={"access-control-allow-origin":"*"})
    r.fulfill(status=404,headers={"access-control-allow-origin":"*"})
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    for w,h in((390,844),(1280,800)):
        c=b.new_context(viewport={"width":w,"height":h},service_workers="block",bypass_csp=True);c.route("**/*",stub);pg=c.new_page()
        def run(n):
            pg.wait_for_timeout(900);pg.evaluate(A);r=pg.evaluate("axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']})")
            print(w,n,"passes",len(r["passes"]),"violations",[(v["id"],v["impact"],len(v["nodes"]),v["nodes"][0]["html"][:130],(v["nodes"][0].get("failureSummary")or"")[-160:]) for v in r["violations"]])
        pg.goto(U);pg.wait_for_timeout(2500);run("welcome");pg.click("#welcome-go");run("pick");pg.click("#onboard-next");run("ready");pg.click("#onboard-next")
        pg.evaluate("location.hash='#you'");run("no profile");pg.click("#me-edit");run("make profile");pg.fill("#profile-name","Reyce");pg.locator(".face-pick").nth(3).click();pg.click("#profile-go");pg.wait_for_timeout(1500);run("welcome moment");pg.click("#award-see");run("profile");pg.click("#erase");run("erase");pg.click("#erase-cancel")
        pg.evaluate("localStorage.setItem('bs-prefs','{\"eras\":[],\"themes\":[]}')");pg.goto(U);pg.wait_for_timeout(2500);run("home");pg.evaluate("location.hash='#s-egypt'");run("section");pg.evaluate("location.hash='#t-osage-murders'");pg.wait_for_timeout(1500);run("case cover");pg.locator(".topic.on .hint.ghost",has_text="Case file").first.click();run("case file");pg.keyboard.press("Escape");pg.evaluate("location.hash='#saved'");run("saved");pg.evaluate("location.hash='#feed'");pg.wait_for_timeout(1500);run("cover")
        pg.keyboard.press("ArrowRight");run("card")
        for i in range(6):pg.keyboard.press("ArrowRight");pg.wait_for_timeout(500)
        run("quiz");pg.evaluate("location.hash='#explore'");run("explore");pg.evaluate("location.hash='#you'");run("you")
        for f in("support.html","privacy.html","terms.html"):pg.goto(U+f);run(f)
        # sideways overflow
        c.close()
    for w in(320,360,390,430,600,768,1024,1440,1920):
        c=b.new_context(viewport={"width":w,"height":568 if w==320 else 900},service_workers="block");c.route("**/*",stub);pg=c.new_page()
        pg.goto(U);pg.evaluate("localStorage.setItem('bs-prefs','{\"eras\":[],\"themes\":[]}')");o=[]
        for u in("","#feed","#explore","#s-egypt","#saved","#you","support.html","privacy.html","terms.html"):
            pg.goto("about:blank");pg.goto(U+u);pg.wait_for_timeout(500);o.append(pg.evaluate("document.documentElement.scrollWidth-innerWidth"))
        print("overflow",w,o);c.close()
    b.close()
