import json,time
from playwright.sync_api import sync_playwright
U="http://localhost:8765/"
def stub(r):
    u=r.request.url
    if "localhost" in u or u.startswith(("data","blob")):return r.continue_()
    if "page/html" in u:return r.fulfill(body="""<html><head><meta http-equiv=refresh content="0;url=https://evil.test"></head><body onload="top.X=1"><p id=s>Article <a href="javascript:top.X=1">bad</a><a href="./Rome">Rome</a><a href="./%E0%A4%A">broken</a></p><img src=x onerror="top.X=1"><form action=https://evil.test><input></form><iframe src=https://evil.test></iframe><script>top.X=1</script></body></html>""",content_type="text/html",headers={"access-control-allow-origin":"*"})
    r.fulfill(status=404,headers={"access-control-allow-origin":"*"})
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    c=b.new_context(viewport={"width":390,"height":844},service_workers="block");c.route("**/*",stub)
    pg=c.new_page();err=[];con=[];pg.on("pageerror",lambda e:err.append(str(e)));pg.on("console",lambda m:con.append(m.text) if "ontent Security" in m.text else 0)
    # broken storage
    for bad in ['5','"x"','{"a":1}','[1,null,{}]','{"eras":3}','null','{bad']:
        pg.goto(U);pg.evaluate("b=>['prefs','saved','done','days','known','seen','daily','reminder','session','dirty','phone-only','music'].forEach(k=>localStorage.setItem('bs-'+k,b))",bad)
        n=len(err);pg.goto(U);pg.wait_for_timeout(700);
        pg.evaluate("location.hash='#you'");pg.wait_for_timeout(300);vis=pg.evaluate("document.body.innerText.length")
        print("storage",bad,"errors",err[n:],"text",vis)
    pg.evaluate("localStorage.clear();localStorage.setItem('bs-prefs','{\"eras\":[],\"themes\":[]}')")
    t=time.time();pg.goto("about:blank");pg.goto(U+"#feed");pg.wait_for_selector(".topic.on");print("start s",round(time.time()-t,2))
    print("nav",pg.evaluate("(()=>{const n=performance.getEntriesByType('navigation')[0];return [n.domInteractive|0,n.domContentLoadedEventEnd|0,document.querySelectorAll('*').length]})()"))
    cd=c.new_cdp_session(pg);cd.send("Emulation.setCPUThrottlingRate",{"rate":4})
    t=time.time();pg.goto("about:blank");pg.goto(U+"#feed");pg.wait_for_selector(".topic.on");print("start 4x slower cpu s",round(time.time()-t,2))
    pg.evaluate("location.hash='#explore'");pg.wait_for_timeout(1500)
    for q in ["r","roman","ww2","zzzz",""]:
        print("explore",q,pg.evaluate("q=>{const s=document.getElementById('search');s.value=q;const t=performance.now();s.dispatchEvent(new Event('input'));document.body.offsetHeight;return [Math.round(performance.now()-t)+'ms',document.querySelectorAll('#explore-list li').length,document.getElementById('explore-count').textContent]}",q))
    for i in range(6):pg.evaluate("document.getElementById('explore').scrollTop=1e7");pg.wait_for_timeout(400)
    print("after scrolling",pg.locator("#explore-list li").count())
    # reader
    pg.evaluate("location.hash='#feed'");pg.wait_for_timeout(800);pg.keyboard.press("ArrowRight");pg.wait_for_timeout(900)
    pg.locator(".topic.on [aria-label='About this card']").click();pg.click("#info-read");pg.wait_for_timeout(1500)
    f=pg.frames[-1];print("reader html",f.evaluate("document.documentElement.outerHTML").replace("\n","")[-420:] if len(pg.frames)>1 else "no frame");print("ran?",pg.evaluate("window.X"))
    print("errors",err);print("csp",con[:8]);b.close()
