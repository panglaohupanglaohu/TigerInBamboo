
p='environment.js'; s=open(p).read()
a="float coverS = upS * max(max(patchS, .42 + .30 * smoothstep(.30, .70, fieldS)), cavS * smoothstep(.30, .52, fieldS) * .92);"
assert s.count(a)==1
s=s.replace(a,"float coverS = upS * max(max(patchS, .62 + .34 * smoothstep(.30, .70, fieldS)), cavS * .95);")
B=chr(96)
old="\n      #include <dithering_fragment>\n    "+B+" : '#include <roughnessmap_fragment>');"
print('trail', s.count(old))
s=s.replace(old,"\n    "+B+" : '#include <roughnessmap_fragment>');")
open(p,'w').write(s)
