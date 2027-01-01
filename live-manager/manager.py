"""Flagged Out Live Manager. Standard library only; bind loopback, no remote access."""
import base64, hashlib, json, os, re, secrets, threading, time, urllib.parse, urllib.request, urllib.error, webbrowser
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from datetime import datetime, timezone, timedelta

HOST, PORT = "127.0.0.1", 8765
ORIGIN = f"http://{HOST}:{PORT}"
REDIRECT = ORIGIN + "/oauth/callback"
SCOPE = "https://www.googleapis.com/auth/youtube.force-ssl"
YT = "https://www.googleapis.com/youtube/v3/"
SPORT = "https://site.api.espn.com/apis/site/v2/sports/"
LEAGUES = {"nba":"basketball/nba","wnba":"basketball/wnba","ncaam":"basketball/mens-college-basketball","nfl":"football/nfl","ncaaf":"football/college-football"}
HERE = Path(__file__).resolve().parent
DATA = Path(os.environ.get("LOCALAPPDATA", str(Path.home()/".local"/"share"))) / "FlaggedOutLiveManager"
ID = re.compile(r"^[A-Za-z0-9_-]{1,100}$")
EVENT = re.compile(r"^\d{1,15}$")
MAX_LATE = 900
PENDING = {"armed","retry","ending"}
def atomic(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        if os.name != "nt": os.chmod(tmp, 0o600)
        json.dump(value, f, ensure_ascii=False, indent=2)
        f.flush(); os.fsync(f.fileno())
    os.replace(tmp,path)
def read(path, default):
    if not path.exists(): return default
    return json.loads(path.read_text(encoding="utf-8"))
def http_json(url, form=None, token=None, post=False):
    hdr={"Accept":"application/json","User-Agent":"FlaggedOut-LiveManager/3.31"}
    if token: hdr["Authorization"]="Bearer "+token
    body=urllib.parse.urlencode(form).encode() if form is not None else (b"" if post else None)
    if form is not None: hdr["Content-Type"]="application/x-www-form-urlencoded"
    req=urllib.request.Request(url,data=body,headers=hdr,method="POST" if post or form is not None else "GET")
    try:
        with urllib.request.urlopen(req,timeout=12) as r: return json.load(r)
    except urllib.error.HTTPError as e:
        try:
            err=json.loads(e.read()).get("error",{})
            reason=(err.get("errors") or [{}])[0].get("reason","") if isinstance(err,dict) else str(err)
        except Exception: reason=""
        raise RuntimeError(f"HTTP {e.code} {reason}".strip()) from None
def pacific_day(now):
    # US DST: second Sunday in March, first Sunday in November, UTC transition hours.
    d=datetime.fromtimestamp(now,timezone.utc); y=d.year
    march=datetime(y,3,1,10,tzinfo=timezone.utc); nov=datetime(y,11,1,9,tzinfo=timezone.utc)
    start=march+timedelta(days=(6-march.weekday())%7+7)
    end=nov+timedelta(days=(6-nov.weekday())%7)
    return (d+timedelta(hours=-7 if start<=d<end else -8)).date().isoformat()
def game_details(league,event):
    if league not in LEAGUES or not EVENT.fullmatch(str(event)): raise ValueError("Invalid league or match ID.")
    d=http_json(SPORT+LEAGUES[league]+"/summary?"+urllib.parse.urlencode({"event":event}))
    c=(d.get("header",{}).get("competitions") or [{}])[0]
    if str(c.get("id"))!=str(event): raise ValueError("Sports feed did not confirm this match ID.")
    teams={t.get("homeAway"):t.get("team",{}).get("displayName") or t.get("team",{}).get("name") for t in c.get("competitors",[])}
    if not teams.get("home") or not teams.get("away"): raise ValueError("Match teams unavailable.")
    s=c.get("status",{}).get("type",{})
    status=" ".join(str(s.get(k,"")) for k in ("name","description","detail")).lower()
    final=s.get("state")=="post" and s.get("completed") is True and bool(re.search(r"\bfinal\b|status_final",status)) and not re.search(r"cancel|postpon|suspend|abandon|forfeit",status)
    return {"label":teams["away"]+" vs "+teams["home"],"final":final,"status":s.get("description","Unknown")}
class Manager:
    def __init__(self, data=DATA, clock=time.time, request=http_json, sports=game_details):
        self.data=Path(data); self.clock=clock; self.request=request; self.sports=sports
        self.lock=threading.RLock(); self.csrf=secrets.token_urlsafe(32); self.oauth=None
        self.auth=read(self.data/"token.json",{})
        self.state=read(self.data/"state.json",{"jobs":{},"cache":[],"cache_channel":"","last_refresh":None,"usage":{}})
        self.state.setdefault("jobs",{}); self.state.setdefault("usage",{})
        self.next_sports={}; self.notice=""
    def save(self): atomic(self.data/"state.json",self.state)
    def config(self):
        data=read(self.data/"client_secret.json",{})
        c=data.get("installed")
        if not c or not c.get("client_id"): raise ValueError("Copy a Google Desktop OAuth client JSON to the setup folder first.")
        return c
    def token(self):
        if not self.auth.get("refresh_token"): raise ValueError("Connect YouTube first.")
        if self.auth.get("expires",0)>self.clock()+60 and self.auth.get("access_token"): return self.auth["access_token"]
        c=self.config()
        r=self.request("https://oauth2.googleapis.com/token",form={"client_id":c["client_id"],"client_secret":c.get("client_secret",""),"refresh_token":self.auth["refresh_token"],"grant_type":"refresh_token"})
        self.auth.update(access_token=r["access_token"],expires=self.clock()+r.get("expires_in",3600))
        if r.get("refresh_token"): self.auth["refresh_token"]=r["refresh_token"]
        atomic(self.data/"token.json",self.auth)
        return self.auth["access_token"]
    def count(self):
        k=pacific_day(self.clock()); u=self.state["usage"]; u[k]=u.get(k,0)+1
        self.state["usage"]={d:n for d,n in u.items() if d>=k or d==pacific_day(self.clock()-86400)}
        self.save()
    def yt(self, endpoint, params, post=False, token=None):
        token=token or self.token()
        self.count()
        return self.request(YT+endpoint+"?"+urllib.parse.urlencode(params),token=token,post=post)
    def begin(self):
        c=self.config(); verifier=secrets.token_urlsafe(64); state=secrets.token_urlsafe(32)
        self.oauth=(state,verifier,self.clock()+600)
        challenge=base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")
        return "https://accounts.google.com/o/oauth2/v2/auth?"+urllib.parse.urlencode({"client_id":c["client_id"],"redirect_uri":REDIRECT,"response_type":"code","scope":SCOPE,"access_type":"offline","prompt":"consent select_account","state":state,"code_challenge":challenge,"code_challenge_method":"S256"})
    def callback(self, query):
        pending=self.oauth; self.oauth=None
        if not pending or self.clock()>pending[2] or not secrets.compare_digest(query.get("state",[""])[0],pending[0]): raise ValueError("OAuth session expired or invalid.")
        if not query.get("code"): raise ValueError("Google consent was not completed.")
        c=self.config()
        r=self.request("https://oauth2.googleapis.com/token",form={"client_id":c["client_id"],"client_secret":c.get("client_secret",""),"code":query["code"][0],"code_verifier":pending[1],"grant_type":"authorization_code","redirect_uri":REDIRECT})
        if not r.get("refresh_token"): raise ValueError("Google did not return offline access. Reconnect and grant consent.")
        channels=self.yt("channels",{"part":"id,snippet","mine":"true"},token=r["access_token"]).get("items",[])
        if len(channels)!=1: raise ValueError("Select exactly one YouTube channel in Google consent.")
        ch=channels[0]
        if any(j["status"] in PENDING and j["channel"]!=ch["id"] for j in self.state["jobs"].values()): raise ValueError("Pending schedules belong to another channel. Cancel them before switching channels.")
        self.auth={"refresh_token":r["refresh_token"],"access_token":r["access_token"],"expires":self.clock()+r.get("expires_in",3600),"channel_id":ch["id"],"name":ch.get("snippet",{}).get("title",ch["id"])}
        atomic(self.data/"token.json",self.auth)
        self.state["cache"]=[]; self.state["cache_channel"]=ch["id"]; self.state["last_refresh"]=None; self.save()
    def verify(self, item, expected=None):
        return item.get("snippet",{}).get("channelId")==self.auth.get("channel_id") and (expected is None or item.get("id")==expected)
    def normalized(self,item):
        s=item.get("snippet",{}); return {"id":item["id"],"title":s.get("title",item["id"]),"started":s.get("actualStartTime",""),"status":item.get("status",{}).get("lifeCycleStatus","unknown")}
    def refresh(self):
        items=[]; page=None
        while True:
            params={"part":"id,snippet,status","broadcastStatus":"active","maxResults":50}
            if page: params["pageToken"]=page
            r=self.yt("liveBroadcasts",params)
            items.extend(self.normalized(x) for x in r.get("items",[]) if self.verify(x) and x.get("status",{}).get("lifeCycleStatus")=="live")
            page=r.get("nextPageToken")
            if not page: break
        self.state["cache"]=items; self.state["cache_channel"]=self.auth["channel_id"]; self.state["last_refresh"]=self.clock(); self.save()
    def view(self):
        channel=self.auth.get("channel_id","")
        return {"local":True,"connected":bool(channel),"channel":self.auth.get("name",""),"configured":(self.data/"client_secret.json").exists(),"setup_path":str(self.data),"csrf":self.csrf,"live":self.state["cache"] if self.state.get("cache_channel")==channel else [],"jobs":[j for j in self.state["jobs"].values() if j["channel"]==channel],"last_refresh":self.state.get("last_refresh"),"usage":self.state["usage"].get(pacific_day(self.clock()),0),"notice":self.notice,"now":self.clock()}
    def arm(self, body):
        ident=str(body.get("id","")); now=self.clock()
        item=next((x for x in self.state["cache"] if x["id"]==ident),None)
        if not ID.fullmatch(ident) or not item or self.state.get("cache_channel")!=self.auth.get("channel_id"): raise ValueError("Refresh and select a live from your channel.")
        if body.get("confirmed") is not True: raise ValueError("Confirm the exact broadcast before scheduling.")
        if body.get("mode") not in ("time","final"): raise ValueError("Select an end mode.")
        j={"id":ident,"title":item["title"],"channel":self.auth["channel_id"],"mode":body["mode"],"status":"armed","created":now,"due":None,"attempts":0,"message":""}
        if j["mode"]=="time":
            due=body.get("due")
            if not isinstance(due,(int,float)) or not now+5<=due<=now+31*86400: raise ValueError("Choose a future end time within 31 days.")
            j["due"]=due
        else:
            league=str(body.get("league","")); event=str(body.get("event","")); delay=body.get("delay")
            if type(delay)!=int or not 0<=delay<=180: raise ValueError("Delay must be 0–180 minutes.")
            info=self.sports(league,event)
            if body.get("match")!=info["label"]: raise ValueError("Verify the match again and confirm its exact teams.")
            j.update(league=league,event=event,match=info["label"],delay=delay)
            if info["final"]: j["due"]=now+delay*60
        self.state["jobs"][ident]=j; self.save()
        return j
    def cancel(self, ident):
        j=self.state["jobs"].get(ident)
        if not j or j["channel"]!=self.auth.get("channel_id") or j["status"] not in PENDING: raise ValueError("No pending schedule for this live.")
        j.update(status="cancelled",message="Cancelled by you."); self.save()
    def finish(self,j):
        # Always verify the exact selected ID and channel, never use list position or title.
        if not self.auth.get("channel_id") or j["channel"]!=self.auth["channel_id"]: raise ValueError("Channel changed. No live was ended.")
        items=self.yt("liveBroadcasts",{"part":"id,snippet,status","id":j["id"]}).get("items",[])
        if len(items)!=1 or not self.verify(items[0],j["id"]): raise ValueError("Exact live or channel could not be verified. No live was ended.")
        status=items[0].get("status",{}).get("lifeCycleStatus")
        if status=="complete": j.update(status="completed",message="Already ended on YouTube."); self.save(); return
        if status!="live": raise ValueError("Broadcast is not live. No transition sent.")
        j.update(status="ending",message="Sending End Live."); self.save()
        result=self.yt("liveBroadcasts/transition",{"part":"id,status","id":j["id"],"broadcastStatus":"complete"},post=True)
        if result.get("id")!=j["id"] or result.get("status",{}).get("lifeCycleStatus")!="complete":
            raise RuntimeError("YouTube has not confirmed completion; retry verification.")
        j.update(status="completed",message="YouTube confirmed End Live.",ended=self.clock())
        self.state["cache"]=[i for i in self.state["cache"] if i["id"]!=j["id"]]; self.save()
    def end_now(self,b):
        # Explicit confirmation; only cached live, then verify live ownership.
        b={**b,"mode":"time","due":self.clock()+6}
        j=self.arm(b); j["due"]=self.clock(); self.save(); self.execute(j)
    def execute(self,j):
        try: self.finish(j)
        except ValueError as e: j.update(status="blocked",message=str(e)); self.save()
        except Exception as e:
            j["attempts"]=j.get("attempts",0)+1
            j.update(status="retry" if j["attempts"]<5 else "blocked",next_try=self.clock()+30,message=str(e)[:240]); self.save()
    def tick(self):
        now=self.clock()
        for j in list(self.state["jobs"].values()):
            if j["status"] not in PENDING: continue
            if j["channel"]!=self.auth.get("channel_id"): j.update(status="blocked",message="Account changed."); self.save(); continue
            if j["due"] is None:
                if now-self.next_sports.get(j["id"],0)<30: continue
                self.next_sports[j["id"]]=now
                if now-j["created"]>86400: j.update(status="blocked",message="Match monitoring expired; re-arm manually."); self.save(); continue
                try:
                    info=self.sports(j["league"],j["event"])
                    if info["label"]!=j["match"]: raise ValueError("Match identity changed.")
                    if info["final"]: j["due"]=self.clock()+j["delay"]*60; self.save()
                except Exception as e: j["message"]="Awaiting verified final: "+str(e)[:140]; self.save()
            if j["due"] is None or now<j["due"] or now<j.get("next_try",0): continue
            if now-j["due"]>MAX_LATE: j.update(status="blocked",message="Missed scheduled time by over 15 minutes; review and re-arm."); self.save(); continue
            self.execute(j)
    def worker(self):
        while True:
            try:
                with self.lock: self.tick()
            except Exception as e: self.notice="Scheduler error: "+str(e)[:160]
            time.sleep(1)
def handler(manager):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args): pass  # never log OAuth callback codes
        def valid_host(self): return self.headers.get("Host")==f"{HOST}:{PORT}"
        def send_data(self,body,kind="application/json",status=200):
            if kind=="application/json": body=json.dumps(body,ensure_ascii=False).encode()
            self.send_response(status); self.send_header("Content-Type",kind); self.send_header("Content-Length",str(len(body)))
            self.send_header("Cache-Control","no-store"); self.send_header("X-Content-Type-Options","nosniff")
            self.send_header("Referrer-Policy","no-referrer"); self.send_header("X-Frame-Options","DENY")
            self.send_header("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
            self.end_headers(); self.wfile.write(body)
        def redirect(self,path):
            self.send_response(303); self.send_header("Location",path); self.send_header("Cache-Control","no-store"); self.end_headers()
        def do_GET(self):
            if not self.valid_host(): self.send_data({"error":"Loopback only."},status=403); return
            u=urllib.parse.urlsplit(self.path); p=u.path
            if p=="/oauth/callback":
                try:
                    with manager.lock: manager.callback(urllib.parse.parse_qs(u.query)); manager.notice="YouTube connected. Use Refresh Active Lives."
                except Exception as e: manager.notice="Connection failed: "+str(e)[:240]
                self.redirect("/live-manager.html"); return
            if p=="/api/state":
                with manager.lock: self.send_data(manager.view())
                return
            names={"/":"live-manager.html","/live-manager.html":"live-manager.html","/live-manager.js":"live-manager.js","/live-manager.css":"live-manager.css"}
            if p in names:
                f=HERE/names[p]; kind={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8"}[f.suffix]
                self.send_data(f.read_bytes(),kind); return
            self.send_data({"error":"Not found."},status=404)
        def do_POST(self):
            if not self.valid_host() or self.headers.get("Origin")!=ORIGIN or not secrets.compare_digest(self.headers.get("X-FO-CSRF",""),manager.csrf) or not self.headers.get("Content-Type","").startswith("application/json"):
                self.send_data({"error":"Invalid local request."},status=403); return
            try:
                n=int(self.headers.get("Content-Length",0))
                if not 0<n<=16000: raise ValueError("Invalid request size.")
                b=json.loads(self.rfile.read(n)); p=urllib.parse.urlsplit(self.path).path
                with manager.lock:
                    if p=="/api/connect": self.send_data({"url":manager.begin()}); return
                    if p=="/api/refresh": manager.refresh()
                    elif p=="/api/arm": manager.arm(b)
                    elif p=="/api/cancel": manager.cancel(str(b.get("id","")))
                    elif p=="/api/end": manager.end_now(b)
                    elif p=="/api/match": self.send_data(manager.sports(str(b.get("league","")),str(b.get("event","")))); return
                    else: self.send_data({"error":"Not found."},status=404); return
                    self.send_data(manager.view())
            except Exception as e: self.send_data({"error":str(e)[:400]},status=400)
    return Handler
def main():
    DATA.mkdir(parents=True,exist_ok=True)
    m=Manager()
    server=ThreadingHTTPServer((HOST,PORT),handler(m))
    threading.Thread(target=m.worker,daemon=True).start()
    print("Flagged Out V3.31 Live Manager")
    print("OAuth Desktop JSON: "+str(DATA/"client_secret.json"))
    print("Local dashboard: "+ORIGIN+"/live-manager.html")
    print("Keep this programme running; closing it stops Auto End. Ctrl+C to quit.")
    webbrowser.open(ORIGIN+"/live-manager.html")
    try: server.serve_forever()
    except KeyboardInterrupt: pass
    finally: server.server_close()
if __name__=="__main__": main()
