import json,time,subprocess,urllib.request,hashlib
from pathlib import Path
D=Path(__file__).resolve().parent
def status():
 return json.load(urllib.request.urlopen('http://localhost:8931/api/evolution/strata',timeout=8))
for key,file,lo,hi,task in [('plumage','bird.js',1,8,'为雪竹溪边宋画禽鸟设计低饱和但可辨识的羽色。只输出JSON数组，顺序黑头蜡嘴雀、山斑鸠、楔尾伯劳、鹌鹑，四行各为八个"#rrggbb"字符串，对应背、腹、头顶、翼、尾、嘴、腿、翼斑。尊重物种特征。')]:
 s=status()
 assert not s['paused'] and not s['queue']['running'] and not s['lanes'][1]['busy']
 f=Path('frontend/js')/file
 src=f.read_text().splitlines()
 prompt='你为竹虎溪涧图第一轮演化编写JS候选。仅输出替换代码，不加解释、注释或markdown。'+task+'\n'+'\n'.join(src[lo-1:hi])
 data=dict(model='Glimmer-1.5',id_slot=1,messages=[dict(role='user',content=prompt)],temperature=.15,top_p=.7,max_tokens=1800,chat_template_kwargs=dict(reasoning_effort='low'))
 (D/(key+'.json')).write_text(json.dumps(dict(request=data,base=hashlib.sha256(f.read_bytes()).hexdigest()),ensure_ascii=False))
 p=subprocess.Popen(['curl','-sf','--max-time','300','-H','Content-Type: application/json','-d',json.dumps(data),'http://127.0.0.1:8081/v1/chat/completions'],stdout=subprocess.PIPE)
 try:
  while True:
   try: out=p.communicate(timeout=5)[0];break
   except subprocess.TimeoutExpired:
    if status()['paused']: raise RuntimeError('paused')
 finally:
  if p.poll()==None:p.kill()
 r=json.loads(out);a=r['choices'][0]
 (D/(key+'.txt')).write_text(a['message']['content'])
 print(key,r['model'],r['usage'],a['finish_reason'],flush=True)
 time.sleep(2)
