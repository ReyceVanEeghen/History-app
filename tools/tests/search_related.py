from playwright.sync_api import sync_playwright
W=open('wide.jpg','rb').read();U="http://localhost:8765/"
def rt(r):
    u=r.request.url
    r.fulfill(body=W,content_type="image/jpeg",headers={"access-control-allow-origin":"*"}) if "wikimedia" in u else r.continue_() if "localhost" in u else r.abort()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    for w,h in((320,568),(390,844)):
        c=b.new_context(viewport=dict(width=w,height=h),service_workers="block",reduced_motion="reduce",has_touch=True,is_mobile=True);c.route("**/*",rt);g=c.new_page();e=[];g.on("pageerror",lambda x:e.append(str(x)))
        c.add_init_script("localStorage['bs-prefs']='{\"eras\":[],\"themes\":[]}'");g.goto(U+"#t-petra");g.wait_for_timeout(1200)
        bad=g.evaluate("""async()=>{const bad=[];const L=TOPICS.map(t=>[t,(QUIZ[t.id].join('')+BY(t)).length]).sort((a,b)=>b[1]-a[1]).slice(0,60).map(x=>x[0]);function BY(t){return (TOPICS.find(x=>x.id==RELATED[t.id][0])||{}).title}
        for(const t of L){location.hash='#t-'+t.id;await new Promise(r=>setTimeout(r,150));const s=document.getElementById('t-'+t.id),q=s.querySelector('.ask');[...q.querySelectorAll('.answer')].find(x=>x.innerText.includes(QUIZ[t.id][1])).click();const x=q.querySelector('.text').getBoundingClientRect(),T=s.getBoundingClientRect(),bar=s.querySelector('.save').getBoundingClientRect().top;if(x.top-36<T.top+14||x.bottom>bar)bad.push([t.id,Math.round(x.top-T.top),Math.round(bar-x.bottom)])}return bad}""")
        print(w,"after answering, longest 60, overflow:",len(bad),bad[:6]);g.evaluate("document.querySelectorAll('.topic.on .slides')[0].scrollLeft=1e5");g.wait_for_timeout(500);g.screenshot(path=f"shots/next{w}.png");print(e)
        if w==390:
            g.click(".topic.on .read-next");g.wait_for_timeout(600);print("next opens",g.evaluate("document.querySelector('.topic.on').dataset.id"));g.click(".topic.on [aria-label='About this card']");g.wait_for_timeout(300);g.screenshot(path="shots/near.png");g.click("#info-list a");g.wait_for_timeout(500)
            g.evaluate("location.hash='#explore'")
            for q in["cleopatra","cleopatria","napolean","ghengis khan","constantinople","istanbul","ceylon","1920s","19th century","1912","titanic 1912","18th century pirates","pyrimids","shakespear","tutankamun","roman food","2nd century","xqzvw","moon landing","mussolini","3rd century bc","1800s"]:
                print(q,"->",g.evaluate("q=>{const s=document.getElementById('search');s.value=q;const t=performance.now();s.dispatchEvent(new Event('input'));return [document.getElementById('explore-count').textContent,[...document.querySelectorAll('.row-title')].slice(0,3).map(x=>x.textContent),Math.round(performance.now()-t)+'ms']}",q))
        c.close()
    b.close()
