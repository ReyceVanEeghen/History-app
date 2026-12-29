from playwright.sync_api import sync_playwright
W=open('wide.jpg','rb').read();U="http://localhost:8765/"
def rt(r):
    u=r.request.url
    r.fulfill(body=W,content_type="image/jpeg",headers={"access-control-allow-origin":"*"}) if "wikimedia" in u else r.continue_() if "localhost" in u else r.abort()
JS="""async()=>{const bad=[];let n=0;for(const t of TOPICS){location.hash='#t-'+t.id;await new Promise(r=>setTimeout(r,45));let s=document.getElementById('t-'+t.id);if(!s){bad.push(t.id+' missing');continue}
for(let k=0;k<40&&!s.querySelector('.save');k++){await new Promise(r=>setTimeout(r,25));s=document.getElementById('t-'+t.id)}if(!s.querySelector('.save')){bad.push(t.id+' not drawn');continue}
const bar=s.querySelector('.save').getBoundingClientRect().top;const top=s.getBoundingClientRect().top;
s.querySelectorAll('.slide').forEach((c,i)=>{const x=c.querySelector('.text')||c.querySelector('.ask-box')||c.querySelector('[class*=ask]');if(!x)return;n++;const r=x.getBoundingClientRect();if(r.top<top+50||r.bottom>bar+8||x.scrollHeight>x.clientHeight+2||x.scrollWidth>x.clientWidth+2)bad.push(t.id+' '+i+' '+Math.round(r.top-top)+' '+Math.round(bar-r.bottom))})}return [n,bad]}"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    for w,h in((320,568),(390,844)):
        c=b.new_context(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,service_workers="block",reduced_motion="reduce");c.route("**/*",rt);c.add_init_script("localStorage['bs-prefs']='{\"eras\":[],\"themes\":[]}'");g=c.new_page();g.set_default_timeout(900000);g.goto(U+"#t-pompeii");g.wait_for_timeout(1500);n,x=g.evaluate(JS);print(w,h,"boxes measured",n,"problems",len(x),x[:8]);c.close()
    # offline
    c=b.new_context(viewport=dict(width=390,height=844));g=c.new_page();c.add_init_script("localStorage['bs-prefs']='{\"eras\":[],\"themes\":[]}'");g.goto(U);g.evaluate("navigator.serviceWorker.ready.then(()=>1)");g.wait_for_timeout(2500);g.reload();g.wait_for_timeout(1000);c.set_offline(True);g.goto(U+"#explore");g.wait_for_timeout(300);g.reload();g.wait_for_timeout(1500);print("offline:",g.locator("#explore h1").inner_text());g.goto(U+"privacy.html");print("offline privacy:",g.locator("h1").inner_text());b.close()
