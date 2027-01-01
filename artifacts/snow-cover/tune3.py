
B=chr(96)
p='oldPine.js'; s=open(p).read()
a='s.fragmentShader.replace("#include <aomap_fragment>",'+B+'#include <aomap_fragment>'
print(s.count(a))
s=s.replace(a,'s.fragmentShader.replace("#include <color_fragment>",'+B+'#include <color_fragment>')
open(p,'w').write(s)
p='oldPlum.js'; s=open(p).read()
a='float upS=smoothstep(.05,.68,vSnowN.y);'
print('plum',s.count(a))
s=s.replace(a,'float upS=smoothstep(-.25,.55,vSnowN.y);')
b='float coverS=upS*smoothstep(.30,.54,bandS*.74+brkS*.26);'
print('plum2',s.count(b))
s=s.replace(b,'float coverS=upS*smoothstep(.26,.50,bandS*.74+brkS*.26);')
open(p,'w').write(s)
