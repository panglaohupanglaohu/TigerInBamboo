import json,sys
a=json.load(open(sys.argv[1] if len(sys.argv)>1 else 'trace.json'))
for t in a[::max(1,len(a)//18)]:
 print(' '.join(str(round(x,2)) if type(x)==float else str(x) for x in [t['on'],t['r'],t['ground'],t['s'],*t['c']['local'],t['c']['stair'],t['c']['authored'],t['c']['lake'],t['mesh']]))
