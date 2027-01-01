
p='oldPine.js'; s=open(p).read()
a="float coverS=smoothstep(.30,.78,vSnowA)*smoothstep(.30,.62,nS*.75+gS*.25+.12*vSnowA);"
print(s.count(a))
s=s.replace(a,"float coverS=smoothstep(.22,.70,vSnowA)*(.55+.45*smoothstep(.28,.62,nS*.75+gS*.25+.12*vSnowA));")
b="coverS=max(coverS,smoothstep(.80,.98,vSnowA)*.55*smoothstep(.25,.5,nS));"
s=s.replace(b,"coverS=max(coverS,smoothstep(.70,.95,vSnowA)*.85);")
s=s.replace("diffuseColor.rgb=mix(diffuseColor.rgb,snowC,clamp(coverS,0.,.9));","diffuseColor.rgb=mix(diffuseColor.rgb,snowC,clamp(coverS,0.,.93));")
open(p,'w').write(s)
