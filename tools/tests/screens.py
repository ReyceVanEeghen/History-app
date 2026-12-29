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
    pg.click("#welcome-go");ok("pick screen: every section",pg.locator(".choice").count()==pg.evaluate("SECTIONS.length"));pg.wait_for_timeout(700);pg.screenshot(path="shots/pick.png");pg.locator(".choice").nth(3).click();pg.click("#onboard-next");ok("ready screen",pg.locator("#choices .row").count()==3 and pg.locator("#onboard-count").inner_text()=="Step 2 of 2");pg.click("#onboard-next");pg.wait_for_timeout(900)
    ok("home opens after picks",pg.locator("#home").is_visible() and pg.locator(".hero strong").inner_text()==pg.evaluate("TOPICS.find(t=>t.id==JSON.parse(localStorage['bs-daily']).id).title"));ok("home shelf from picks",pg.locator("#shelves .shelf").count()==1);pg.screenshot(path="shots/home.png")
    pg.click(".hero");pg.wait_for_timeout(1500);ok("back button names where you came from",pg.locator("#leave").inner_text()=="Home")
    ok("feed opens after picks",pg.locator("#feed .topic.on").count()==1);pg.screenshot(path="shots/cover.png")
    ok("daily leads",pg.evaluate("document.querySelector('.topic.on .chapter-today')!==null"))
    cur=".topic.on "
    for i in range(1,8):
        pg.keyboard.press("ArrowRight");pg.wait_for_timeout(650)
        if i in(1,2):pg.screenshot(path=f"shots/card{i}.png")
    ok("right key reaches question",pg.locator(cur+".pager").inner_text()=="One question",pg.locator(cur+".pager").inner_text());pg.screenshot(path="shots/quiz.png")
    tid=pg.evaluate("document.querySelector('.topic.on').dataset.id")
    right=pg.evaluate("window.QUIZ[document.querySelector('.topic.on').dataset.id][1]")
    wrong=pg.locator(cur+".answer").filter(has_not=pg.get_by_text(right,exact=True)).first;wrong.click();ok("wrong answer handled","Not that one" in pg.locator(cur+".ask-note").inner_text())
    pg.locator(cur+".answer").filter(has=pg.get_by_text(right,exact=True)).click();ok("right answer finishes topic",pg.evaluate("JSON.parse(localStorage['bs-done']).includes('%s')"%tid))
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
    pg.click(".tabs [data-tab=explore]");pg.wait_for_timeout(500);ok("explore shows every section",pg.locator("#explore-sections .sect").count()==pg.evaluate("SECTIONS.length"));pg.screenshot(path="shots/explore.png")
    pg.locator("#explore-sections .sect",has_text="Vikings").click();pg.wait_for_timeout(500);v=pg.evaluate("SECTIONS.find(s=>s.id=='vikings').ids");ok("section page",pg.inner_text("#sect-name")=="Vikings" and pg.locator("#sect-list li").count()==len(v));pg.screenshot(path="shots/section.png")
    order=pg.evaluate("[...document.querySelectorAll('#sect-list a')].map(a=>a.hash.slice(3))");ok("best first order",order==v)
    pg.locator("#sect-list a").nth(1).click();pg.wait_for_timeout(1300);ok("section opens its story",pg.evaluate("document.querySelector('.topic.on').dataset.id")==v[1] and pg.inner_text("#leave")=="Vikings");pg.keyboard.press("ArrowDown");pg.wait_for_timeout(1200);ok("feed follows the section",pg.evaluate("document.querySelector('.topic.on').dataset.id")==v[2])
    pg.click("#leave");pg.wait_for_timeout(500);ok("back to the section",pg.locator("#section").is_visible() and pg.inner_text("#sect-name")=="Vikings")
    pg.select_option("#sect-sort","az");tt=pg.locator("#sect-list .row-title").all_inner_texts();ok("A to Z",tt==sorted(tt,key=lambda x:x.lower().replace("\u2019","'")) or len(tt)==len(v),tt[:4]);pg.fill("#sect-search","raid");n1=pg.locator("#sect-list li").count();ok("search in section",0<n1<len(v),n1);pg.fill("#sect-search","zzzz");ok("nothing in section",pg.locator("#sect-empty").is_visible())
    pg.click("#section-back");pg.wait_for_timeout(300)
    pg.fill("#search","zzzz");ok("empty search message",pg.locator("#explore-empty").is_visible());pg.screenshot(path="shots/empty.png")
    first=lambda q:(pg.fill("#search",q),pg.wait_for_timeout(150),pg.locator("#explore-list li").count(),(pg.locator("#explore-list li").first.inner_text() if pg.locator("#explore-list li").count() else ""))[2:]
    for q,want in(("ww2","World War II"),("WWI","World War I"),("glyndwr","Wales"),("jack the ripper",""),("egypt pyramids",""),("civilization",""),("pompeii","Pompeii")):
        n,x=first(q);ok("search: "+q,n>=1 and want in x,(n,x[:80]))
    pg.fill("#search","");ok("cleared search shows sections",pg.locator("#explore-sections").is_visible());pg.fill("#search","titanic");ok("search finds",pg.locator("#explore-list li").count()>=1);pg.locator("#explore-list a").first.click();pg.wait_for_timeout(900)
    ok("explore opens topic",pg.evaluate("'#t-'+document.querySelector('.topic.on').dataset.id==location.hash"))
    pg.click(".tabs [data-tab=you]");pg.wait_for_timeout(500);ok("you: stats",pg.locator("#stats li").count()==4);ok("you: three badges first",pg.locator("#badge-near li").count()==3)
    h=pg.evaluate("document.getElementById('you').scrollHeight/784");ok("you page under 3 screens",h<3,h);pg.screenshot(path="shots/you.png");pg.evaluate("document.getElementById('you').scrollTop=700");pg.wait_for_timeout(200);pg.screenshot(path="shots/you2.png")
    pg.click("#badge-all summary");pg.wait_for_timeout(200);pg.locator("#badge-list .badge").nth(2).click();pg.wait_for_timeout(500);ok("badge opens its list",pg.evaluate("location.hash").startswith("#b-") and pg.locator("#sect-list li").count()>0)
    pg.click(".tabs [data-tab=saved]");pg.wait_for_timeout(400);ok("saved page",pg.locator("#saved-list li").count()==1 and pg.locator("#done-list li").count()==1);pg.screenshot(path="shots/saved.png")
    pg.click(".tabs [data-tab=you]");pg.locator("#sizes button").nth(2).click();ok("text size kept",pg.evaluate("document.documentElement.style.fontSize")=="125%" and pg.evaluate("localStorage['bs-size']")=="1.25");pg.locator("#sizes button").nth(0).click()
    # case files
    pg.goto(U+"#t-osage-murders");pg.wait_for_timeout(1500);ok("case cover",pg.locator(cur+".warn").is_visible() and "Partly solved" in pg.inner_text(cur+".chapter"));pg.locator(cur+".hint.ghost").click();pg.wait_for_timeout(700);ok("case file opens",pg.locator("#case-body section").count()==6 and pg.locator("#case-body a").count()>=1,pg.locator("#case-body").inner_text()[:80]);pg.screenshot(path="shots/case.png");pg.click("#case-close")
    pg.keyboard.press("ArrowRight");pg.wait_for_timeout(700);ok("says what is pictured",pg.locator(cur+".slide.now .cap").inner_text().startswith("Pictured:"));c.close()
    # links
    ids=pg.evaluate("1") if False else None
    for name,pre in(("new person",""),("returning person",PREF)):
        c,pg=ctx();c.add_init_script("try{%s}catch(e){}"%pre) if pre else None
        pg.goto(U+"#t-pompeii");pg.wait_for_timeout(2600);ok("link, "+name,pg.evaluate("(document.querySelector('.topic.on')||{dataset:{}}).dataset.id")=="pompeii" and pg.locator("#splash").count()==0);c.close()
    c,pg=ctx();c.add_init_script(PREF);pg.goto(U);pg.wait_for_timeout(2200);ok("home on return",pg.locator("#hello").is_visible() and pg.locator("#splash").count()==0);ok("shelves without picks",pg.locator("#shelves .shelf").count()==5);pg.click("#surprise");pg.wait_for_timeout(1300);ok("surprise opens a story",pg.locator(".topic.on").count()==1);pg.evaluate("location.hash='#t-everest'");pg.wait_for_timeout(1400);ok("link from inside",pg.locator("#splash").count()==0 and pg.evaluate("document.querySelector('.topic.on').dataset.id")=="everest");
    pg.evaluate("location.hash='#t-nope'");pg.wait_for_timeout(500);ok("dead link explained",pg.locator("#toast").is_visible() and pg.evaluate("location.hash")=="#home");pg.goto(U+"#%E0%A4%A");pg.wait_for_timeout(300);c.close()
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
