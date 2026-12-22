"""Local candidate only. Run with task ID, target path and prompt on stdin."""
import fcntl, sys, json, urllib.request, hashlib, subprocess, re
from pathlib import Path
base=Path(__file__).resolve().parent
lock=(base/'config.json').open()
fcntl.flock(lock,fcntl.LOCK_EX)
cfg=json.load(lock)
url=cfg['provider']
if url!='http://127.0.0.1:8081/v1' or cfg['model']!='Glimmer-1.5':raise ValueError('local Glimmer required')
task,target=sys.argv[1:]
if not re.fullmatch(r'[A-Za-z0-9-]+',task):raise ValueError('task')
f=Path(target)
def write(kind,data):
 with (base/(task+'.'+kind)).open('x') as out:out.write(data if isinstance(data,str) else json.dumps(data,ensure_ascii=False,indent=2))
client=urllib.request.build_opener(urllib.request.ProxyHandler({}))
if cfg['model'] not in [x['id'] for x in json.load(client.open(url+'/models',timeout=5))['data']]:raise RuntimeError('model unavailable')
baseline=dict(target=target,sha256=hashlib.sha256(f.read_bytes()).hexdigest() if f.exists() else None,head=subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip())
req={k:cfg[k] for k in ('model','temperature','max_tokens','reasoning_effort')}
req.update(stream=False,messages=[dict(role='system',content='只输出可审查的ES模块源码，禁止命令、联网、外部依赖和解释。'),dict(role='user',content=task+' '+json.dumps(baseline)+' '+sys.stdin.read())])
write('request.json',req)
r=client.open(urllib.request.Request(url+'/chat/completions',json.dumps(req).encode(),{'Content-Type':'application/json'}),timeout=240).read().decode()
write('response.json',r)
response=json.loads(r)
a=response['choices'][0]
if response['model']!=cfg['model'] or a['finish_reason']!='stop':raise RuntimeError('incomplete or wrong model')
write('candidate.txt',a['message']['content'])
