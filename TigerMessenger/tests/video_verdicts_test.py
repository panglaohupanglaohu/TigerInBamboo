"""P7 逐视频裁决后端规则（backend/video_verdicts.py）：临时目录，不写真实 catalog。"""
import json,pathlib,sys,tempfile,unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[2]))
from backend.video_verdicts import normalize_verdict,apply_verdict,adoptions_from,record_verdict,SOURCE
V='839067977781768193'
def rec(**k):return {'video':V,'verdict':'adopt','caps':['b.x','a.y','b.x'],'note':'n','at':100,'by':'user',**k}
class VerdictTests(unittest.TestCase):
 def test_normalize_requires_user_click(self):
  self.assertEqual(normalize_verdict(rec()),{'video':V,'verdict':'adopt','caps':['a.y','b.x'],'note':'n','at':100,'by':'user'})
  for bad in [rec(by='auto'),rec(by=None),rec(video='abc'),rec(verdict='maybe'),rec(at=0),rec(at='100'),rec(at=True),rec(caps=[]),rec(caps=['bad cap']),'x',None]:
   self.assertIsNone(normalize_verdict(bad),bad)
  self.assertEqual(normalize_verdict(rec(verdict='reject'))['caps'],[])
 def test_apply_newer_wins_and_clear(self):
  d=apply_verdict(None,normalize_verdict(rec(at=200)))
  self.assertEqual(apply_verdict(d,normalize_verdict(rec(verdict='discuss',at=150)))['verdicts'][V]['verdict'],'adopt')
  self.assertEqual(apply_verdict(d,normalize_verdict(rec(verdict='clear',at=300)))['verdicts'],{})
  self.assertEqual(apply_verdict(d,normalize_verdict(rec(verdict='clear',at=300)),keep_clear=True)['verdicts'][V]['verdict'],'clear')
 def test_adoptions_keep_other_sources(self):
  d=apply_verdict(None,normalize_verdict(rec()));d=apply_verdict(d,normalize_verdict(rec(video='123456',caps=['a.y'],at=500)))
  a=adoptions_from(d,{'adoptions':[{'capability':'z','by':'user','source':'other'},{'capability':'old','by':'user','source':SOURCE}]})['adoptions']
  self.assertEqual([x['capability'] for x in a],['z','a.y','b.x']);self.assertEqual(a[1]['videos'],['123456',V]);self.assertEqual(a[1]['at'],500)
  self.assertTrue(all(x['by']=='user' for x in a))
 def test_record_writes_catalog(self):
  with tempfile.TemporaryDirectory() as t:
   c=pathlib.Path(t);self.assertFalse(record_verdict(c,rec(by='script'))['ok']);self.assertFalse((c/'video-verdicts.json').exists())
   r=record_verdict(c,rec());self.assertTrue(r['ok']);self.assertEqual(r['adoptions'],2)
   self.assertEqual(json.loads((c/'adoptions.json').read_text())['adoptions'][0]['source'],SOURCE)
   r=record_verdict(c,rec(verdict='clear',at=101));self.assertEqual((r['verdicts'],r['adoptions']),(0,0))
if __name__=='__main__':unittest.main()
