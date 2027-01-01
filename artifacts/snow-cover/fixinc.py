
B=chr(96)
p='environment.js'; s=open(p).read()
old="    "+B+").replace('#include <dithering_fragment>', TERRACE_SNOW_COVER ? "+B
assert s.count(old)==1, s.count(old)
s=s.replace(old,"    "+B+").replace('#include <roughnessmap_fragment>', TERRACE_SNOW_COVER ? "+B)
s=s.replace("diffuseColor.rgb = vec3(1., 0., 0.);","diffuseColor.rgb = mix(diffuseColor.rgb, snowC, clamp(coverS, 0., .94));")
s=s.replace("vec3 snowLit = vec3(1., 0., 0.);","vec3 snowLit = vec3(.905, .925, .945);")
old2="    "+B+" : '#include <dithering_fragment>');"
assert s.count(old2)==1
s=s.replace(old2,"    "+B+" : '#include <roughnessmap_fragment>');")
open(p,'w').write(s)
p='aviary/oldPine.js'; s=open(p).read()
print('pine dither', s.count('#include <dithering_fragment>'))
i=s.index('if(PINE_SNOW_COVER){\nbark.customProgramCacheKey')
j=s.index('const leafMat=',i)
s=s[:i]+s[i:j].replace('#include <dithering_fragment>','#include <roughnessmap_fragment>')+s[j:]
i=s.index('const snowLeafMat=')
j=s.index('export function pineNeedles(',i)
s=s[:i]+s[i:j].replace('#include <dithering_fragment>','#include <aomap_fragment>')+s[j:]
open(p,'w').write(s)
p='aviary/oldPlum.js'; s=open(p).read()
print('plum dither', s.count('#include <dithering_fragment>'))
s=s.replace('#include <dithering_fragment>','#include <roughnessmap_fragment>')
open(p,'w').write(s)
