
p="environment.js"; s=open(p).read()
B=chr(96)
old="replace('#include <roughnessmap_fragment>', TERRACE_SNOW_COVER ? "+B+"\n      {\n"
assert s.count(old)==1
s=s.replace(old, "replace('#include <roughnessmap_fragment>', TERRACE_SNOW_COVER ? "+B+"\n      #include <roughnessmap_fragment>\n      {\n")
open(p,'w').write(s)
print('ok')
