
import re
for p in ['environment.js','aviary/oldPine.js','aviary/oldPlum.js']:
    s=open(p).read()
    for inc in ['roughnessmap_fragment','aomap_fragment']:
        # snow block replaced the include; restore it at the start of the replacement text
        pat = '#include <'+inc+'>",'
        out=[]; i=0
        while True:
            k=s.find(pat,i)
            if k<0: out.append(s[i:]); break
            out.append(s[i:k+len(pat)])
            j=k+len(pat)
            # skip spaces
            m=j
            while s[m] in ' ': m+=1
            q=s[m]
            if q in ('"',"'","`") and not s[m+1:].startswith('#include <'+inc+'>'):
                out.append(s[j:m+1]+'#include <'+inc+'>\n')
                i=m+1
            else:
                i=j
        s=''.join(out)
    open(p,'w').write(s)
    print(p, s.count('#include <roughnessmap_fragment>'), s.count('#include <aomap_fragment>'))
