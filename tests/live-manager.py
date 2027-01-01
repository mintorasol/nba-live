import importlib.util, tempfile, unittest, sys
from pathlib import Path
from urllib.parse import urlsplit,parse_qs
spec=importlib.util.spec_from_file_location("manager",Path(__file__).resolve().parents[1]/"live-manager"/"manager.py"); mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
class Fake:
 def __init__(self):
  self.t=1_800_000_000; self.calls=[]; self.status={"A":"live","B":"live","wrong":"live"}; self.final=False; self.error=False
 def request(self,url,**kw):
  q=parse_qs(urlsplit(url).query); path=urlsplit(url).path.rsplit("/",1)[-1]; self.calls.append((path,q))
  def item(i): return {"id":i,"snippet":{"channelId":"other" if i=="wrong" else "channel","title":i},"status":{"lifeCycleStatus":self.status[i]}}
  if path=="transition":
   if self.error: raise RuntimeError("network")
   i=q["id"][0];self.status[i]="complete";return item(i)
  if path=="liveBroadcasts":
   ids=q.get("id",list(self.status))
   return {"items":[item(i) for i in ids if i in self.status and ("id" in q or self.status[i]=="live")]}
  raise AssertionError(path)
 def sports(self,league,event): return {"label":"Away vs Home","final":self.final,"status":"Final" if self.final else "In progress"}
class Tests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory(); self.f=Fake()
  self.m=mod.Manager(self.tmp.name,lambda:self.f.t,self.f.request,self.f.sports)
  self.m.auth={"channel_id":"channel","name":"Owner","access_token":"test","refresh_token":"test","expires":self.f.t+99999}
  self.m.refresh()
 def tearDown(self): self.tmp.cleanup()
 def arm(self,i="A",seconds=60): return self.m.arm({"id":i,"mode":"time","due":self.f.t+seconds,"confirmed":True})
 def test_no_poll_and_exact_end(self):
  self.assertEqual([i["id"] for i in self.m.view()["live"]],["A","B"])
  self.arm(); self.arm("B",300); n=len(self.f.calls)
  for _ in range(5): self.m.tick();self.m.view()
  self.assertEqual(len(self.f.calls),n)
  self.f.t+=61;self.m.tick()
  self.assertEqual(self.f.status["A"],"complete");self.assertEqual(self.f.status["B"],"live")
  self.assertEqual(len(self.f.calls)-n,2);self.assertEqual(self.m.state["jobs"]["A"]["status"],"completed")
 def test_cancel(self):
  self.arm();self.m.cancel("A");self.f.t+=100;self.m.tick();self.assertEqual(self.f.status["A"],"live")
 def test_wrong_channel(self):
  self.arm();self.m.auth["channel_id"]="other";self.f.t+=100;self.m.tick();self.assertEqual(self.f.status["A"],"live");self.assertEqual(self.m.state["jobs"]["A"]["status"],"blocked")
 def test_restart(self):
  self.arm(); n=mod.Manager(self.tmp.name,lambda:self.f.t,self.f.request,self.f.sports);n.auth=self.m.auth
  self.f.t+=61;n.tick();self.assertEqual(self.f.status["A"],"complete")
 def test_late(self):
  self.arm();self.f.t+=1000;self.m.tick();self.assertEqual(self.f.status["A"],"live");self.assertEqual(self.m.state["jobs"]["A"]["status"],"blocked")
 def test_final(self):
  j=self.m.arm({"id":"A","mode":"final","league":"nba","event":"123","match":"Away vs Home","delay":2,"confirmed":True})
  n=len(self.f.calls);self.m.tick();self.assertIsNone(j["due"]);self.assertEqual(len(self.f.calls),n)
  self.f.final=True;self.f.t+=31;self.m.tick();self.assertEqual(j["due"],self.f.t+120)
  self.f.t+=119;self.m.tick();self.assertEqual(self.f.status["A"],"live")
  self.f.t+=2;self.m.tick();self.assertEqual(self.f.status["A"],"complete")
 def test_retry_and_already_completed(self):
  self.arm();self.f.error=True;self.f.t+=61;self.m.tick();self.assertEqual(self.m.state["jobs"]["A"]["status"],"retry")
  self.f.status["A"]="complete";self.f.t+=31;self.m.tick();self.assertEqual(self.m.state["jobs"]["A"]["status"],"completed")
 def test_confirmation(self):
  with self.assertRaises(ValueError): self.m.arm({"id":"A","mode":"time","due":self.f.t+60})
  with self.assertRaises(ValueError): self.arm("wrong")
 def test_quota_day(self):
  self.assertEqual(mod.pacific_day(0),"1969-12-31")
 def test_end_now(self):
  self.m.end_now({"id":"B","confirmed":True});self.assertEqual(self.f.status["B"],"complete");self.assertEqual(self.f.status["A"],"live")
if __name__=="__main__":unittest.main()
