from playwright.sync_api import sync_playwright
import datetime as D
U="http://localhost:8765/"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    def mk():
        c=b.new_context(viewport=dict(width=390,height=844),service_workers="block",reduced_motion="reduce",timezone_id="America/Los_Angeles");c.route("**/*",lambda r:r.continue_() if "localhost" in r.request.url else r.abort());c.add_init_script("localStorage['bs-prefs']='{\"eras\":[],\"themes\":[]}'");return c,c.new_page()
    get="(document.querySelector('.hero')?.getAttribute('href')||'').split('#t-')[1]||null"
    ids=[];c,g=mk();g.clock.install(time=D.datetime(2026,12,23,20,0,tzinfo=D.timezone.utc))
    for d in range(0,40):
        g.clock.set_system_time(D.datetime(2026,12,23,20,0,tzinfo=D.timezone.utc)+D.timedelta(days=d));g.goto(U+"?%d"%d);g.clock.run_for(1500);g.wait_for_timeout(60);ids.append(g.evaluate(get))
    print("40 days,",len(set(ids)),"different topics, missing:",ids.count(None),ids[:5]);c.close()
    a=[]
    for _ in range(2):
        c,g=mk();g.clock.install(time=D.datetime(2026,12,23,20,0,tzinfo=D.timezone.utc));g.goto(U);g.clock.run_for(1500);g.wait_for_timeout(200);a.append(g.evaluate(get));c.close()
    print("two phones, same day:",a)
    c,g=mk();g.clock.install(time=D.datetime(2026,12,24,7,58,tzinfo=D.timezone.utc));g.goto(U);g.clock.run_for(2000);g.wait_for_timeout(200);x=g.evaluate(get);g.clock.run_for(240000);g.wait_for_timeout(1500);g.clock.run_for(3000);g.wait_for_timeout(300);g.evaluate("document.dispatchEvent(new Event(\"visibilitychange\"))");g.wait_for_timeout(1500);g.clock.run_for(3000);g.wait_for_timeout(400);print("looked at again after midnight in LA:",x,"->",g.evaluate(get));b.close()
