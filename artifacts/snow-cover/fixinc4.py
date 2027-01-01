
for p in ['aviary/oldPine.js','aviary/oldPlum.js']:
    s=open(p).read()
    n=0
    for inc in ['roughnessmap_fragment','aomap_fragment']:
        tok='\n  #include <'+inc+'>\n'
        # only the trailing duplicate inside snow replacement (indented two spaces, preceded by closing brace line)
        c=s.count(tok); print(p, inc, c)
    s=s.replace('\n  #include <roughnessmap_fragment>\n','\n').replace('\n  #include <aomap_fragment>\n','\n')
    open(p,'w').write(s)
