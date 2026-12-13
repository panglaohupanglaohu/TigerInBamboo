#!/usr/bin/env python3
"""监工脚本：把阶段任务发给本地 Qwen4(8081)，只应用 Qwen4 输出的 FILE / PATCH 块，跑检查，失败原样回传。
监工不写业务代码。用法: supervise.py <task-name> [--rounds N] [--feedback file]
任务文件: tasks/<name>.md (说明) + tasks/<name>.json {allowed:[...], context:[{path, ranges?:[[a,b]], grep?:regex}], test:"shell cmd"}"""
import json, re, subprocess, sys, time, shutil, urllib.request, argparse
from pathlib import Path
ROOT=Path('/Users/panglaohu/Downloads/TigerInBamboo'); HERE=ROOT/'artifacts/qwen4-evolution'
API='http://127.0.0.1:8081/v1/chat/completions'; MODEL='qwen4-35b-a3b-ultra'
FILE_RE=re.compile(r'<<<FILE\s+([^\n>]+?)(?:>>>)?\s*\n(.*?)\n?<<<END>>>',re.S)  # 容忍 Qwen4 漏写 >>>
PATCH_RE=re.compile(r'<<<PATCH\s+([^\n>]+?)(?:>>>)?\s*\n(.*?)<<<END>>>',re.S)
SR_RE=re.compile(r'<<<SEARCH>>>\n(.*?)\n?<<<REPLACE>>>\n(.*?)\n?(?=<<<SEARCH>>>|$)',re.S)
SYSTEM=("你是本地 Qwen4 编码代理，在 TigerInBamboo 仓库（《竹虎溪涧图》three.js 场景 + node 静态服务）里做功能开发。监工只负责验收和回传错误，不替你写实现。\n"
"输出协议（严格遵守，路径相对仓库根）：\n"
"1) 新建或整体替换小文件：<<<FILE 路径>>>\\n完整文件内容\\n<<<END>>>\n"
"2) 修改已有文件：<<<PATCH 路径>>>\\n<<<SEARCH>>>\\n原文（必须与提供的文件内容逐字一致且唯一）\\n<<<REPLACE>>>\\n新内容\\n<<<END>>>  一个 PATCH 块里可以有多组 SEARCH/REPLACE。\n"
"不要用 markdown 代码围栏包裹块内容。先写简短中文 PLAN（≤8 行），然后输出块，最后写 DONE。不要编造仓库里不存在的接口、文件或函数。你没有任何工具可调用（不能执行 bash/grep），监工已把需要的代码附在消息里；思考要简短，把 token 留给代码输出。")
def chat(msgs,max_tokens=14000):
    body=json.dumps({'model':MODEL,'messages':msgs,'max_tokens':max_tokens,'temperature':0.2}).encode()
    req=urllib.request.Request(API,data=body,headers={'Content-Type':'application/json'});t=time.time()
    with urllib.request.urlopen(req,timeout=1800) as r: d=json.loads(r.read().decode())
    m=d['choices'][0]['message'];return m.get('content') or '',m.get('reasoning_content') or '',d,round(time.time()-t,1)
def ctx(spec):
    out=[]
    for c in spec.get('context',[]):
        p=ROOT/c['path']
        if c.get('optional') and not p.exists(): continue
        lines=p.read_text(encoding='utf-8',errors='replace').split('\n')
        if 'between' in c:
            a=next(i for i,l in enumerate(lines) if re.search(c['between'][0],l));b=next((i for i,l in enumerate(lines) if i>a and re.search(c['between'][1],l)),len(lines)-1)
            out.append(f"\n## FILE {c['path']} 第{a+1}-{b+1}行（节选，SEARCH 必须逐字取自这里）\n"+'\n'.join(lines[a:b+1]))
        elif 'ranges' in c:
            for a,b in c['ranges']: out.append(f"\n## FILE {c['path']} 第{a}-{b}行（节选，SEARCH 必须逐字取自这里）\n"+'\n'.join(lines[a-1:b]))
        elif 'grep' in c:
            sel=[f"{i+1}: {l[:c.get('cut',2000)]}" for i,l in enumerate(lines) if re.search(c['grep'],l)]
            out.append(f"\n## GREP {c['path']} /{c['grep']}/\n"+'\n'.join(sel))
        else: out.append(f"\n## FILE {c['path']}（全文）\n"+'\n'.join(lines))
    return ''.join(out)
def apply(content,allowed,bak):
    res=[]
    for rel,body in FILE_RE.findall(content):
        rel=rel.strip()
        if rel not in allowed: res.append({'path':rel,'ok':False,'err':'不在本阶段允许写入的路径'});continue
        body=re.sub(r'^```[\w-]*\n','',body.strip('\n'));body=re.sub(r'\n```\s*$','',body)
        d=ROOT/rel
        if d.exists(): shutil.copy2(d,bak/rel.replace('/','__'))
        d.parent.mkdir(parents=True,exist_ok=True);d.write_text(body+'\n',encoding='utf-8');res.append({'path':rel,'ok':True,'mode':'file','bytes':len(body)})
    for rel,body in PATCH_RE.findall(content):
        rel=rel.strip()
        if rel not in allowed: res.append({'path':rel,'ok':False,'err':'不在本阶段允许写入的路径'});continue
        d=ROOT/rel;text=d.read_text(encoding='utf-8')
        if not (bak/rel.replace('/','__')).exists(): shutil.copy2(d,bak/rel.replace('/','__'))
        for s,r in SR_RE.findall(body):
            n=text.count(s)
            if n!=1: res.append({'path':rel,'ok':False,'err':f'SEARCH 匹配 {n} 次（必须恰好 1 次）','search_head':s[:200]});continue
            text=text.replace(s,r);res.append({'path':rel,'ok':True,'mode':'patch','search_head':s[:80]})
        d.write_text(text,encoding='utf-8')
    return res
def run_test(cmd):
    p=subprocess.run(cmd,shell=True,cwd=ROOT,capture_output=True,text=True,timeout=900,env={'PATH':'/Users/panglaohu/.local/node-v22.11.0-darwin-arm64/bin'+':/usr/bin:/bin:/usr/local/bin:/opt/homebrew/bin','HOME':'/Users/panglaohu'})
    return p.returncode,(p.stdout+'\n'+p.stderr)[-6000:]
def main():
    ap=argparse.ArgumentParser();ap.add_argument('task');ap.add_argument('--rounds',type=int,default=4);ap.add_argument('--feedback');ap.add_argument('--start',type=int,default=1)
    ap.add_argument('--apply-only');
    a=ap.parse_args()
    if a.apply_only:
        spec=json.loads((HERE/'tasks'/(a.task+'.json')).read_text());rd=Path(a.apply_only);bak=rd/'backup';bak.mkdir(exist_ok=True)
        applied=apply((rd/'response.md').read_text(),set(spec['allowed']),bak);(rd/'applied.json').write_text(json.dumps(applied,ensure_ascii=False,indent=1))
        code,log=run_test(spec['test']);(rd/'test.log').write_text(log);print(json.dumps(applied,ensure_ascii=False));print('exit',code);print(log[-3000:]);return
    spec=json.loads((HERE/'tasks'/(a.task+'.json')).read_text());desc=(HERE/'tasks'/(a.task+'.md')).read_text()
    allowed=set(spec['allowed']);feedback=Path(a.feedback).read_text() if a.feedback else ''
    summary=[]
    for rnd in range(a.start,a.start+a.rounds):
        rd=HERE/'rounds'/f'{a.task}-r{rnd:02d}';rd.mkdir(parents=True,exist_ok=True);bak=rd/'backup';bak.mkdir(exist_ok=True)
        user=desc+'\n\n# 允许写入的路径\n'+'\n'.join(sorted(allowed))+'\n\n# 当前相关代码（每轮从磁盘重新读取）\n'+ctx(spec)
        if feedback: user+='\n\n# 上一轮监工验收结果（原样回传，请据此修复，只输出需要的块）\n'+feedback
        (rd/'prompt.md').write_text(user)
        print(f'[{time.strftime("%H:%M:%S")}] {a.task} r{rnd} prompt {len(user)} chars',flush=True)
        try: content,reason,raw,lat=chat([{'role':'system','content':SYSTEM},{'role':'user','content':user}],spec.get('max_tokens',14000))
        except Exception as e: print('chat error',e);(rd/'error.txt').write_text(str(e));break
        (rd/'response.md').write_text(content);(rd/'reasoning.md').write_text(reason);(rd/'raw.json').write_text(json.dumps(raw,ensure_ascii=False)[:200000])
        fin=raw['choices'][0].get('finish_reason');usage=raw.get('usage')
        applied=apply(content,allowed,bak);(rd/'applied.json').write_text(json.dumps(applied,ensure_ascii=False,indent=1))
        code,log=run_test(spec['test']) if any(x['ok'] for x in applied) or not applied else (1,'未应用任何块')
        (rd/'test.log').write_text(log)
        rec={'round':rnd,'latency':lat,'finish':fin,'usage':usage,'applied':applied,'test_exit':code};summary.append(rec)
        print(json.dumps(rec,ensure_ascii=False)[:1500],flush=True);print(log[-1500:],flush=True)
        bad=[x for x in applied if not x['ok']]
        if code==0 and not bad and applied: print('STAGE PASS');break
        fb=[]
        if fin=='length': fb.append('你的输出被截断（finish_reason=length）。请缩短：只输出必要的块，PLAN 更短。')
        if not applied: fb.append('没有解析到任何 FILE/PATCH 块，请严格按协议输出。')
        for x in bad: fb.append('块应用失败：'+json.dumps(x,ensure_ascii=False))
        fb.append(f'检查命令: {spec["test"]}\n退出码: {code}\n输出(末尾):\n{log[-3500:]}')
        feedback='\n'.join(fb)
    (HERE/'rounds'/f'{a.task}-summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=1))
main()
