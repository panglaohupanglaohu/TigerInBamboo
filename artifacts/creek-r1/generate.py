import json,time,subprocess,urllib.request,hashlib
from pathlib import Path
D=Path(__file__).resolve().parent
def status():
 return json.load(urllib.request.urlopen('http://localhost:8931/api/evolution/strata',timeout=8))
for key,file,lo,hi,task in [('snow','interactive/atmosphere.js',212,217,'修改半球光。this.snowCover 是0至1雪量，dayF白天1夜0，twi晨昏1。雪天卯时地面灰褐，要明亮冷白有蓝灰暗部反光，保留暖日照。雪量零或深夜时保留原效果。_c1 是已声明可复用的THREE.Color，禁止每帧分配。'),('family','main.js',212,307,'只输出3个替换行，用换行分隔。1. 常规跟随轨迹不足时tdx/tdz符号应与有轨迹时一致，避免换侧。2. cub._speedCur平滑目标改为实际步进速度（step在块外不可用，需由moveLen、speed、dt推算，注意零和门槛）。3. cub._gaitCyc改为实际行程驱动，保留gaitRate和1.25，停下不空踩。不要声明变量。')]:
 s=status()
 assert not s['paused'] and not s['busy'] and not s['lanes'][1]['busy']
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
