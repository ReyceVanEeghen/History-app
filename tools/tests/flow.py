import sys
from playwright.sync_api import sync_playwright
import os
D=os.path.dirname(os.path.abspath(__file__))+"/";T=open(D+'tall.jpg','rb').read();W=open(D+'wide.jpg','rb').read();U="http://localhost:8765/"
res=[];errs=[]
def ok(n,c,x=""):res.append(bool(c));print("PASS" if c else "FAIL",n,x if not c else "")
def stub(r):
    u=r.request.url
    if "wikimedia.org" in u:r.fulfill(body=T if len(u)%2 else W,content_type="image/jpeg",headers={"access-control-allow-origin":"*"})
    elif "localhost" in u:r.continue_()
    else:r.abort()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    for w,h in((390,844),(320,568),(1440,900)):
        t=w<1000;c=b.new_context(viewport=dict(width=w,height=h),has_touch=t,is_mobile=t,service_workers="block",device_scale_factor=2 if w==390 else 1);c.route("**/*",stub);g=c.new_page();g.on("pageerror",lambda e:errs.append(str(e)))
        s=lambda n:g.screenshot(path=f"{D}shots/flow{w}-{n}.png");ls=lambda k:g.evaluate("k=>JSON.parse(localStorage.getItem('bs-'+k))",k);wide=lambda n:ok(f"{w} nothing sideways: {n}",g.evaluate("(()=>{const a=document.getElementById('app');return document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.view:not([hidden]),dialog[open]')].every(e=>e.matches('.feed')||e.scrollWidth<=e.clientWidth+1)})()"))
        g.goto(U);g.wait_for_timeout(2600);s("1welcome");wide("welcome");ok(f"{w} no sign-in offered while logins are off",not g.locator("#welcome-in").is_visible())
        g.click("#welcome-go");g.wait_for_timeout(900);s("2eras");wide("eras");ok(f"{w} three steps",g.inner_text("#onboard-count")=="Step 1 of 3")
        for n in("Ancient Rome","The Vikings","Ancient Egypt"):g.locator(".choice",has_text=n).click()
        g.wait_for_timeout(400);s("3chosen");ok(f"{w} count on button",g.inner_text("#onboard-next")=="Next (3 chosen)")
        g.click("#onboard-next");g.wait_for_timeout(700);g.locator(".choice",has_text="Shipwrecks").click();g.wait_for_timeout(300);s("4kinds");wide("kinds")
        g.click("#onboard-next");g.wait_for_timeout(1000);s("5ready");wide("ready")
        n=g.evaluate("TOPICS.filter(t=>['Ancient Rome','The Vikings','Ancient Egypt'].includes(t.era)||t.theme=='Shipwrecks').length");ok(f"{w} true count",g.inner_text("#onboard-lede").startswith(f"{n} topics match"),g.inner_text("#onboard-lede"));ok(f"{w} three real topics",g.locator("#choices .row").count()==3)
        r2=g.locator("#choices .row-title").all_inner_texts()
        g.click("#onboard-back");ok(f"{w} back keeps picks",g.locator('.choice[aria-pressed="true"]').count()==1);g.click("#onboard-next");g.wait_for_timeout(300);g.click("#onboard-next");g.wait_for_timeout(1800);s("6feed")
        ok(f"{w} feed opens on the promised topic",g.evaluate("TOPICS.find(t=>t.id==document.querySelector('.topic.on').dataset.id).title")==r2[0])
        for i in range(3):g.keyboard.press("ArrowRight");g.wait_for_timeout(700)
        ok(f"{w} save tip once","Tap Save" in g.inner_text("#toast"));s("7tip")
        g.click(".topic.on .save");g.wait_for_timeout(500);ok(f"{w} saved at once",len(ls("saved"))==1);g.wait_for_timeout(1300);ok(f"{w} profile offered",g.locator("#profile-form").is_visible());s("8make");wide("make")
        g.click("#profile-close");ok(f"{w} still saved after not now",len(ls("saved"))==1 and ls("profile") is None);g.wait_for_timeout(200)
        g.keyboard.press("ArrowDown");g.wait_for_timeout(1200);g.click(".topic.on .save");g.wait_for_timeout(1700);ok(f"{w} not asked twice",not g.locator("#profile-form").is_visible())
        g.click(".tabs [data-tab=you]");g.wait_for_timeout(600);s("9empty");wide("no profile");g.click("#me-edit");g.wait_for_timeout(600)
        g.click("#profile-go");ok(f"{w} name needed",g.locator("#profile-error").is_visible());g.fill("#profile-name","  Reyce   Van Eeghen ");g.locator(".face-pick").nth(8).click();g.wait_for_timeout(300);s("10filled");g.click("#profile-go");g.wait_for_timeout(1900)
        ok(f"{w} welcome moment",g.inner_text("#award-title")=="Welcome, Reyce Van Eeghen.");s("11welcome");ok(f"{w} kept",ls("profile")=={"name":"Reyce Van Eeghen","pic":"Elizabeth I"},ls("profile"))
        g.click("#award-see");g.wait_for_timeout(700);s("12profile");wide("profile");ok(f"{w} name on profile",g.inner_text("#me-name")=="Reyce Van Eeghen" and "December 2026" in g.inner_text("#me-since"),g.inner_text("#me-since"))
        g.screenshot(path=f"{D}shots/flow{w}-x.png");g.evaluate("(()=>{const y=document.getElementById('you');y.scrollTop=y.scrollHeight})()");g.wait_for_timeout(500);s("13foot")
        g.click("#reset");g.wait_for_timeout(500);ok(f"{w} editing is two steps",g.inner_text("#onboard-count")=="Step 1 of 2" and g.locator('.choice[aria-pressed="true"]').count()==3);g.click("#onboard-next");g.click("#onboard-next");g.wait_for_timeout(500);ok(f"{w} back on the profile",g.locator("#you").is_visible() and "Saved." in g.inner_text("#toast"))
        g.click("#me-edit");g.fill("#profile-name","<img src=x onerror=alert(1)>");g.click("#profile-go");g.wait_for_timeout(400);ok(f"{w} name is only text",g.inner_text("#me-name").startswith("<img") and g.locator("#me-name img").count()==0);wide("long name")
        g.click("#me-edit");g.fill("#profile-name","Reyce");g.click("#profile-go");g.reload();g.wait_for_timeout(600);g.goto(U+"?a#feed");g.wait_for_timeout(2400);ok(f"{w} greeted by name","Reyce" in g.inner_text("#greet-title"),"");s("14greet");g.keyboard.press("Enter");g.wait_for_timeout(700)
        g.click(".tabs [data-tab=you]");g.wait_for_timeout(300);g.click("#erase");g.wait_for_timeout(500);s("15erase");g.click("#erase-cancel");ok(f"{w} kept on second thoughts",ls("profile")["name"]=="Reyce");g.click("#erase");g.click("#erase-go");g.wait_for_timeout(2800);ok(f"{w} erased, back at the start",g.locator("#welcome-go").is_visible() and ls("profile") is None and ls("saved") is None,"");c.close()
    # damaged profile, inside the phone app (reminder step), no photographs
    c=b.new_context(viewport=dict(width=390,height=844),service_workers="block",reduced_motion="reduce");c.route("**/*",lambda r:r.continue_() if "localhost" in r.request.url else r.abort());g=c.new_page();g.on("pageerror",lambda e:errs.append(str(e)))
    c.add_init_script("""window.sent=[];window.Capacitor={Plugins:{LocalNotifications:{requestPermissions:async()=>({display:'granted'}),cancel:async()=>{},schedule:async x=>{sent.push(x)}}}};if(!localStorage['bs-prefs']){localStorage['bs-prefs']='{"eras":[],"themes":[]}';localStorage['bs-profile']='{"name":{"a":1},"pic":4}'}""")
    g.goto(U+"#you");g.wait_for_timeout(900);ok("damaged profile ignored",g.inner_text("#me-name")=="Your profile")
    g.click("#me-edit");g.fill("#profile-name","Ana");g.locator(".face-pick").nth(2).click();g.click("#profile-go");g.wait_for_timeout(300);ok("phone app offers the reminder",g.locator("#remind-form").is_visible());g.screenshot(path=D+"shots/flow-remind.png");g.fill("#remind-time","07:45");g.click("#remind-go");g.wait_for_timeout(500);ok("reminder set",g.evaluate("sent[0].notifications[0].schedule.on.hour")==7 and g.locator("#award-title").is_visible());g.keyboard.press("Escape");g.wait_for_timeout(300);ok("initials when a photograph cannot load",g.inner_text("#me-art")=="A",g.inner_text("#me-art"));g.screenshot(path=D+"shots/flow-initials.png");c.close();b.close()
print(sum(res),"of",len(res),"errors:",errs)
