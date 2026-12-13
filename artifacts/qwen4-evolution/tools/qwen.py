import json,time,urllib.request,re
API='http://127.0.0.1:8081/v1/chat/completions';MODEL='qwen4-35b-a3b-ultra'
def chat(msgs,max_tokens=12000,temperature=0.2):
    body=json.dumps({'model':MODEL,'messages':msgs,'max_tokens':max_tokens,'temperature':temperature}).encode()
    req=urllib.request.Request(API,data=body,headers={'Content-Type':'application/json'});t=time.time()
    with urllib.request.urlopen(req,timeout=1800) as r: d=json.loads(r.read().decode())
    m=d['choices'][0]['message'];return m.get('content') or '',m.get('reasoning_content') or '',d,round(time.time()-t,1)
def extract_json(s):
    s=re.sub(r'^```(json)?\s*|\s*```$','',s.strip())
    a=s.find('{');b=s.rfind('}')
    try: return json.loads(s[a:b+1])
    except Exception:
        import json_repair
        j=json_repair.loads(s[a:])
        if isinstance(j,dict) and j: j['_json_repaired']=True; return j
        raise
