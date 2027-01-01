import json,math
a,b=[json.load(open("upland/"+x+".json"))[7][-1] for x in ('plot','moved')]
for s,t in [(a,b),(b,a)]:
 print([(round(x,1),round(z,1),h)for x,z,h in s if min(math.hypot(x-u,z-v)for u,v,k in t)>.5][:18])
