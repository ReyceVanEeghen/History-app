# serves the app with the same headers vercel.json sends, so tests run under the real security policy
import http.server,json,re,os
R=os.path.abspath(os.path.join(os.path.dirname(__file__),"..",".."));H=json.load(open(R+"/vercel.json"))["headers"]
class S(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a):super().__init__(*a,directory=R)
    def end_headers(s):
        for h in H:
            if re.fullmatch(h["source"],s.path.split("?")[0]):
                for x in h["headers"]:s.send_header(x["key"],x["value"].replace("; upgrade-insecure-requests",""))
        super().end_headers()
    def log_message(s,*a):pass
http.server.ThreadingHTTPServer(("",8765),S).serve_forever()
