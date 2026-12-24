import sys
from playwright.sync_api import sync_playwright
T=open('tall.jpg','rb').read();W=open('wide.jpg','rb').read();U="http://localhost:8765/"
def rt(r):
    u=r.request.url
    r.fulfill(body=W if len(u)%2 else T,content_type="image/jpeg",headers={"access-control-allow-origin":"*"}) if "wikimedia" in u else r.continue_() if "localhost" in u else r.abort()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    for w,h in((1440,900),(1024,600)):
        c=b.new_context(viewport=dict(width=w,height=h),service_workers="block",reduced_motion="reduce");c.route("**/*",rt);g=c.new_page();e=[];g.on("pageerror",lambda x:e.append(str(x)))
        S=lambda n:(g.wait_for_timeout(700),g.screenshot(path=f"shots/d{w}-{n}.png"))
        g.goto(U);S("welcome");g.click("#welcome-go");S("pick")
        g.evaluate("localStorage['bs-prefs']='{\"eras\":[],\"themes\":[]}'");g.goto(U+"#t-petra");g.reload();g.wait_for_timeout(1500);S("cover");g.keyboard.press("ArrowRight");S("card")
        for i in range(6):g.keyboard.press("ArrowRight");g.wait_for_timeout(300)
        S("quiz");g.evaluate("location.hash='#explore'");S("explore");g.evaluate("location.hash='#you'");S("you");g.evaluate("localStorage.removeItem('x')");g.goto(U+"#feed");g.reload();S("greet");print(w,e);c.close()
    b.close()
