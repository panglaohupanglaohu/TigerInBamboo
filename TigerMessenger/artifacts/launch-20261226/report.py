import json,glob,collections,pathlib
a=json.load(open('fast/audit-after.json'))
w=json.load(open(glob.glob('../workshop-tests/20261226*/browser.json')[0]))
print('## 12 月 26 日实测记录\n')
print('隔离 Chrome，localhost:8931。走查基于修改前的游戏包 bd30306306db，低分辨率自动定位，短暂等待后按四个方向各走两秒。每次行走连续采样，多个异常采样可能只对应同一处台阶。下沉阈值 12 厘米，悬空阈值 25 厘米。重置列统计脚本检测到的位置跳变，需手动确认是否影响任务。\n')
print('|区域|行走次数|采样|穿插|下沉|悬空|重置|\n|---|---:|---:|---:|---:|---:|---:|')
keys=['walks','samples','clipSamples','sinkSamples','floatSamples','resets']
for r in a['regions'].values():print('|'+r['label']+'|'+'|'.join(str(r[k]) for k in keys)+'|')
print('|总计|'+'|'.join(str(sum(r[k] for r in a['regions'].values())) for k in keys)+'|')
print('\n双工坊浏览器用例',dict(collections.Counter(x['status'] for x in w['cases'])), '。失败编号为', '、'.join(x['id'].split()[0] for x in w['cases'] if x['status']!='PASS'),'。并发负载下的超时须独立复测。')
print('\n### 按位置复核\n\n优先沿水晶城码头、湖沼找虎路线、圣城落点、旧港换乘点、书店镇高架桥复走。把脚下可见物与碰撞面一同录屏。以下按每区每类最大值列出，坐标为游戏世界坐标。\n')
print('|位置|现象|物件|最大差值（米）|坐标|\n|---|---|---|---:|---|')
for r in a['regions'].values():
 for kind,label in [('clip','穿插'),('float','悬空'),('sink','下沉')]:
  cs=[c for c in r['clusters'] if c['kind']==kind]
  if cs:
   c=max(cs,key=lambda x:x['max'])
   print('|'+r['label']+'|'+label+'|'+str(c['mesh'])+'|'+str(c['max'])+'|'+str(c['at'])+'|')
