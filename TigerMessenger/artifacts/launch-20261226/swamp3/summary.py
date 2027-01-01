import json
def read(name):return json.load(open(name+'.json'))
for f in ('bank','after-bank'):
 a=read(f)['rows']
 diffs=[abs(t['r']-t['s']) for t in a]
 print(f,len(a),sum(v>.1 for v in diffs),max(diffs))
for f in ('trace','after-trace'):
 a=[x for x in read(f) if x['on']]
 print(f,len(a),max(abs(t['r']-t['s']) for t in a))
print('old-location',read('replay')[-1])
