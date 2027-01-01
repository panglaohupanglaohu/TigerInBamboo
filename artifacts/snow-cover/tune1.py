
p='environment.js'; s=open(p).read()
R=[("float upS = smoothstep(.30, .80, fnS.y);","float upS = smoothstep(.22, .66, fnS.y);"),
("float patchS = smoothstep(.40, .60, fieldS);","float patchS = smoothstep(.33, .53, fieldS);"),
("coverS *= 1. - .55 * ridgeS;","coverS *= 1. - .30 * ridgeS;"),
("vec3 snowLit = vec3(.905, .925, .945);","vec3 snowLit = vec3(.95, .96, .975);"),
("vec3 snowShadeS = vec3(.70, .745, .80);","vec3 snowShadeS = vec3(.76, .80, .85);")]
for a,b in R:
    assert s.count(a)==1,a
    s=s.replace(a,b)
open(p,'w').write(s); print('ok')
