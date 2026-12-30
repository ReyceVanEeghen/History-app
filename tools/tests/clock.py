# The strip behind the phone's clock: on every page that scrolls, nothing may show in it. Needs serve.py on 8765.
from playwright.sync_api import sync_playwright
from PIL import Image
import io
U="http://localhost:8765/"
def strip(g,h):
    im=Image.open(io.BytesIO(g.screenshot(clip=dict(x=0,y=0,width=390,height=h)))).convert("RGB");return len(im.getcolors(9999))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome");bad=0
    for w,h,inset in((393,852,59),(440,956,62),(320,568,20)):
        c=b.new_context(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,reduced_motion="reduce",service_workers="block");c.route("**/*",lambda r:r.continue_() if "localhost" in r.request.url else r.abort())
        c.add_init_script("if(!location.hash.includes('fresh'))localStorage['bs-prefs']='{\"eras\":[],\"themes\":[],\"sections\":[]}'");g=c.new_page();s=c.new_cdp_session(g);s.send("Emulation.setSafeAreaInsetsOverride",dict(insets=dict(top=inset,bottom=34 if inset>20 else 0)))
        for path,box in(("#you","#you"),("#home","#home"),("#explore","#explore"),("#saved","#saved"),("#s-rome","#section"),("privacy.html",None),("terms.html",None),("support.html",None)):
            g.goto(U+path);g.reload();g.wait_for_timeout(700);top=g.evaluate("s=>{const n=s?document.querySelector(s+' h1, '+s+' button, '+s+' a'):document.querySelector('main p');return Math.round(n.getBoundingClientRect().top)}",box)
            for y in(0,137,400):
                g.evaluate("([s,y])=>{(s?document.querySelector(s):document.scrollingElement).scrollTop=y}",[box,y]);g.wait_for_timeout(120);n=strip(g,inset-1)
                if n>1 or (y==0 and top<inset): bad+=1;print("FAIL",w,path,"scrolled",y,"colours in the strip",n,"first thing at",top)
        g.goto(U+"#you");g.wait_for_timeout(500);g.evaluate("document.querySelector('#you').scrollTop=400");g.wait_for_timeout(200);g.screenshot(path=f"/tmp/clock{w}.png");c.close()
    print("clock strip:",bad,"problems");b.close()
