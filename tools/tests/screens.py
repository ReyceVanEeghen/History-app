import sys,json
from playwright.sync_api import sync_playwright
T=open('tall.jpg','rb').read();W=open('wide.jpg','rb').read();U="http://localhost:8765/"
res=[];errs=[];live=[]
def ok(n,c,x=""):res.append((bool(c),n,x));print("PASS" if c else "FAIL",n,x if not c else "")
def stub(r):
    u=r.request.url
    if "wikimedia.org" in u:r.fulfill(body=T if hash(u.split('/')[-1][-20:])%2 else W,content_type="image/jpeg",headers={"access-control-allow-origin":"*"})
    elif "wikipedia.org" in u:
        if "page/html" not in u:live.append(u)
        if "page/html" in u:r.fulfill(body="<html><body><p>Article <a href='/wiki/Rome'>Rome</a></p></body></html>",content_type="text/html",headers={"access-control-allow-origin":"*"})
        else:r.fulfill(status=404,headers={"access-control-allow-origin":"*"})
    else:r.continue_()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    def ctx(w=390,h=844,touch=True,**k):
        c=b.new_context(viewport={"width":w,"height":h},has_touch=touch,is_mobile=touch,device_scale_factor=k.pop("dsf",1),service_workers="block",**k);c.route("**/*",stub);pg=c.new_page();pg.on("pageerror",lambda e:errs.append(str(e)));return c,pg
    PREF="localStorage.setItem('bs-prefs','{\"eras\":[],\"themes\":[]}')"
    # first visit
    c,pg=ctx();pg.goto(U);pg.wait_for_selector("#welcome-go:visible");pg.wait_for_timeout(2600);pg.screenshot(path="shots/welcome.png")
    pg.click("#welcome-go");ok("pick screen: eras",pg.locator(".choice").count()>=28);pg.wait_for_timeout(700);pg.screenshot(path="shots/pick.png");pg.locator(".choice").nth(3).click();pg.click("#onboard-next");ok("pick screen: kinds",pg.locator("#onboard-count").inner_text()=="Step 2 of 3");pg.click("#onboard-next");ok("ready screen",pg.locator("#choices .row").count()==3);pg.click("#onboard-next");pg.wait_for_timeout(1600)
    ok("feed opens after picks",pg.locator("#feed .topic.on").count()==1);pg.screenshot(path="shots/cover.png")
    ok("daily leads",pg.evaluate("document.querySelector('.topic.on .chapter-today')!==null"))
    cur=".topic.on "
    for i in range(1,8):
        pg.keyboard.press("ArrowRight");pg.wait_for_timeout(650)
        if i in(1,2):pg.screenshot(path=f"shots/card{i}.png")
    ok("right key reaches question",pg.locator(cur+".pager").inner_text()=="One question",pg.locator(cur+".pager").inner_text());pg.screenshot(path="shots/quiz.png")
    tid=pg.evaluate("document.querySelector('.topic.on').dataset.id")
    right=pg.evaluate("window.QUIZ[document.querySelector('.topic.on').dataset.id][1]")
    wrong=pg.locator(cur+".answer").filter(has_not_text=right).first;wrong.click();ok("wrong answer handled","Not that one" in pg.locator(cur+".ask-note").inner_text())
    pg.locator(cur+".answer").filter(has_text=right).click();ok("right answer finishes topic",pg.evaluate("JSON.parse(localStorage['bs-done']).includes('%s')"%tid))
    ok("daily marked read",pg.evaluate("!!localStorage['bs-read']"));pg.wait_for_timeout(300)
    pg.click(cur+".save");pg.wait_for_timeout(600);ok("save kept",pg.evaluate("JSON.parse(localStorage['bs-saved']).length")==1);pg.wait_for_timeout(1300);ok("profile offered after first save",pg.locator("#profile-form").is_visible());pg.click("#profile-close");pg.wait_for_timeout(300)
    pg.keyboard.press("ArrowDown");pg.wait_for_timeout(1000);t2=pg.evaluate("document.querySelector('.topic.on').dataset.id");ok("down key next topic",t2!=tid)
    pg.keyboard.press("ArrowUp");pg.wait_for_timeout(1000);ok("up key back",pg.evaluate("document.querySelector('.topic.on').dataset.id")==tid)
    pg.keyboard.press("ArrowDown");pg.wait_for_timeout(900);pg.keyboard.press("ArrowRight");pg.wait_for_timeout(700)
    pg.click(cur+"[aria-label='About this card']");pg.wait_for_timeout(500);ok("about sheet",pg.locator("#info-read").is_visible() and pg.locator("#info-credit").inner_text().startswith("Photograph"),pg.locator("#info-credit").inner_text());pg.screenshot(path="shots/about.png")
    pg.click("#info-read");pg.wait_for_timeout(700);ok("article reader",pg.locator("#reader-frame").is_visible());pg.click("#reader-close")
    pg.click(cur+"[aria-label='About this card']");rep=pg.get_attribute("#info-report","href");pg.keyboard.press("Escape");ok("escape shuts sheet",not pg.evaluate("document.getElementById('info').open"))
    pg.evaluate("navigator.share=undefined");pg.click(cur+"[aria-label='Share']");pg.wait_for_timeout(300);ok("share answers",pg.locator("#toast").is_visible(),"")
    # explore
    pg.click(".tabs [data-tab=explore]");pg.wait_for_timeout(500);n=pg.evaluate("TOPICS.length");ok("explore counts all",pg.locator("#explore-count").inner_text()==f"{n:,} topics");ok("filter visible",pg.locator("#era-chips").bounding_box()["height"]>=40)
    m=pg.locator(".row-era").nth(1).inner_text();ok("row shows era",not m.isdigit() and len(m)>3,m);pg.screenshot(path="shots/explore.png")
    pg.locator(".chip",has_text="The Vikings").click();v=pg.evaluate("TOPICS.filter(t=>t.era=='The Vikings').length");ok("era filter",pg.locator("#explore-list li").count()==v);pg.fill("#search","zzzz");ok("empty search message",pg.locator("#explore-empty").is_visible());pg.screenshot(path="shots/empty.png")
    pg.fill("#search","samurai");pg.wait_for_timeout(200);ok("other eras offered",pg.locator("#explore-wide").is_visible());pg.click("#explore-wide");ok("other eras shown",pg.locator("#explore-list li").count()>5)
    first=lambda q:(pg.fill("#search",q),pg.wait_for_timeout(150),pg.locator("#explore-list li").count(),(pg.locator("#explore-list li").first.inner_text() if pg.locator("#explore-list li").count() else ""))[2:]
    for q,want in(("ww2","World War II"),("WWI","World War I"),("glyndwr","Wales"),("jack the ripper",""),("egypt pyramids",""),("civilization",""),("pompeii","Pompeii")):
        n,x=first(q);ok("search: "+q,n>=1 and want in x,(n,x[:80]))
    pg.fill("#search","");pg.locator(".chip",has_text="All eras").click();pg.fill("#search","titanic");ok("search finds",pg.locator("#explore-list li").count()>=1);pg.locator("#explore-list a").first.click();pg.wait_for_timeout(900)
    ok("explore opens topic",pg.evaluate("'#t-'+document.querySelector('.topic.on').dataset.id==location.hash"))
    pg.click(".tabs [data-tab=you]");pg.wait_for_timeout(500);ok("you: stats",pg.locator("#stats li").count()==4);ok("you: saved shown",pg.locator("#saved-list li").count()==1);ok("you: three badges first",pg.locator("#badge-near li").count()==3)
    h=pg.evaluate("document.getElementById('you').scrollHeight/784");ok("you page under 3 screens",h<3,h);pg.screenshot(path="shots/you.png");pg.evaluate("document.getElementById('you').scrollTop=700");pg.wait_for_timeout(200);pg.screenshot(path="shots/you2.png")
    pg.click("#badge-all summary");pg.wait_for_timeout(200);pg.locator("#badge-list .badge").nth(2).click();pg.wait_for_timeout(500);ok("badge opens explore",pg.evaluate("location.hash")=="#explore");c.close()
    # links
    ids=pg.evaluate("1") if False else None
    for name,pre in(("new person",""),("returning person",PREF)):
        c,pg=ctx();c.add_init_script("try{%s}catch(e){}"%pre) if pre else None
        pg.goto(U+"#t-pompeii");pg.wait_for_timeout(2600);ok("link, "+name,pg.evaluate("(document.querySelector('.topic.on')||{dataset:{}}).dataset.id")=="pompeii" and pg.locator("#splash").count()==0);c.close()
    c,pg=ctx();c.add_init_script(PREF);pg.goto(U);pg.wait_for_timeout(2200);ok("greeting shows",pg.locator("#greet-title").is_visible());pg.screenshot(path="shots/greet.png");pg.evaluate("location.hash='#t-everest'");pg.wait_for_timeout(1400);ok("link over greeting",pg.locator("#splash").count()==0 and pg.evaluate("document.querySelector('.topic.on').dataset.id")=="everest");
    pg.evaluate("location.hash='#t-nope'");pg.wait_for_timeout(500);ok("dead link explained",pg.locator("#toast").is_visible() and pg.evaluate("location.hash")=="#feed");pg.goto(U+"#%E0%A4%A");pg.wait_for_timeout(300);c.close()
    # focus stays on visible card
    c,pg=ctx(1280,800,False);c.add_init_script(PREF);pg.goto(U+"#t-pompeii");pg.wait_for_timeout(2300);pg.screenshot(path="shots/desktop.png");seen=set()
    for _ in range(14):
        pg.keyboard.press("Tab");seen.add(pg.evaluate("(()=>{const a=document.activeElement,s=a.closest('.topic');return s?s.dataset.id:'-'})()"))
    ok("tab stays in topic",seen<= {"pompeii","-"},seen);ok("mouse arrows",pg.locator(cur+".step.next").is_visible());pg.click(cur+".step.next");pg.wait_for_timeout(700);ok("arrow moves",pg.locator(cur+".pager").inner_text()=="1 of 6");c.close()
    # small screens: text never cut or over the bar
    for w,h in((320,568),(375,667),(390,844),(430,932),(768,1024)):
        c,pg=ctx(w,h);c.add_init_script(PREF);pg.goto(U+"#t-pompeii");pg.wait_for_timeout(1900)
        bad=pg.evaluate("""async()=>{const out=[],T=TOPICS,f=document.getElementById('feed');for(let i=0;i<T.length;i+=%d){location.hash='#t-'+T[i].id;await new Promise(r=>setTimeout(r,110));const s=document.getElementById('t-'+T[i].id);if(!s||!s.querySelector('.slides'))continue;s.querySelectorAll('.slide').forEach((n,k)=>{n.querySelectorAll('.text > *').forEach(e=>{if(window.gsap)gsap.killTweensOf(e);e.style.transform='none'});const x=n.querySelector('.text');if(!x)return;const r=x.getBoundingClientRect(),q=s.getBoundingClientRect();if(x.scrollHeight>x.clientHeight+(n.matches('.cover')?15:2)||(!n.matches('.ask')&&r.height>q.height*.62)||r.top<q.top+(n.matches('.ask')?0:20))out.push(T[i].id+'#'+k+' '+Math.round(r.height)+'/'+Math.round(q.height)+' scroll '+(x.scrollHeight-x.clientHeight))})}return out}"""%(1 if w==390 else 9))
        ok(f"text fits {w}x{h}",len(bad)==0,str(len(bad))+" "+str(bad[:4]));c.close()
    # broken photographs, reduced motion, offline words
    c,pg=ctx(reduced_motion="reduce");c.unroute("**/*");c.route("**/*",lambda r:r.abort() if "wiki" in r.request.url else r.continue_());c.add_init_script(PREF);pg.goto(U+"#t-pompeii");pg.wait_for_timeout(4200);ok("photo failure backdrop",pg.locator(cur+".cover .blank").count()==1);pg.keyboard.press("ArrowRight");pg.wait_for_timeout(2500);pg.screenshot(path="shots/broken.png");ok("words without photos",pg.locator(cur+".slide.now h3").is_visible());c.close()
    # help pages
    c,pg=ctx();
    for f in("privacy","terms","support"):
        pg.goto(U+f+".html");pg.wait_for_timeout(200);t=pg.inner_text("body");ok(f+" free build text",not any(x in t for x in("RevenueCat","Supabase","subscription opens","Delete my account","If you sign in")),"")
    pg.goto(U+(rep or "support.html"));pg.wait_for_timeout(300);ok("report prefilled",len(pg.input_value("#report-where"))>5);c.close();b.close()
ok("no live lookups while browsing",len(live)==0,str(live[:3]))
print(sum(r[0] for r in res),"of",len(res),"pass; page errors:",len(errs),errs[:5]);
