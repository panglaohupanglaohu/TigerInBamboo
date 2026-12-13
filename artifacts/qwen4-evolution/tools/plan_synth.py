#!/usr/bin/env python3
# 监工：把 Qwen4 自己的各资产诊断 + engine.html 结构 + 约束交给 Qwen4，由 Qwen4 产出总体进化规划与 Evolution 子页面设计。
import json,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent));from qwen import chat,extract_json
H=Path(__file__).parent.parent;P=H/'plan'
diag=[]
for f in sorted(P.glob('*.json')):
    if f.name in('evolution-plan.json',):continue
    j=json.loads(f.read_text());diag.append({'asset':j.get('asset'),'name':j.get('name'),'summary':j.get('summary'),'first_generation':j.get('first_generation'),
      'issues':[{k:i.get(k) for k in('id','dimension','title','goal','visible_effect','priority')}|{'file':(i.get('change') or {}).get('file'),'function':(i.get('change') or {}).get('function')} for i in j.get('issues',[])]})
facts=(H/'tasks'/'facts.md').read_text()
SYS="你是本机 Qwen4，《竹虎溪涧图》资产进化系统的总设计师。思考要简短，把 token 留给正文。只输出一个 JSON 对象，不要 markdown 围栏。"
user=f"""下面是你（Qwen4）此前逐个阅读源码后给出的各资产缺陷诊断（已精简）：
{json.dumps(diag,ensure_ascii=False)}

# 项目事实（监工侦察所得，必须遵守）
{facts}

# 你的任务
设计「AI 驱动页面演化」的完整方案并输出 JSON：
{{"vision":"<一段话：Qwen4 如何驱动 tiger.html 物种与资产进化>",
 "dimensions":[{{"id":"model|material|color|skeleton|motion|habit","name":"中文","fitness":"该维度进化达标的可观测判据"}}],
 "assets":[{{"id":"<资产id>","name":"","files":["<可被进化的文件>"],"roadmap":[{{"gen":1,"issue":"<issue id>","why_first":"","acceptance":"<肉眼/指标验收标准>"}}]}}],
 "mechanism":{{"overlay":"<代际覆盖层如何存储/服务/回滚>","evolve_loop":["<步骤：取诊断→喂代码→Qwen4出补丁→语法检查→自修复→生成diff→预览>"],
   "api":[{{"method":"GET|POST|PUT","path":"/api/evolution/...","body":"","returns":""}}],"safety":"<备份、语法闸门、只允许白名单文件、晋升与回滚>"}},
 "evolution_page":{{"nav":"<engine.html 如何加入 Evolution 子页面入口>","sections":[{{"id":"","title":"","content":"","interactions":""}}]}},
 "ie_bridge":{{"ie_to_evolution":["<Interactive Engine 的哪些状态/指标反哺 Evolution，如何用作适应度或喂给 Qwen4>"],"evolution_to_ie":["<Evolution 产物如何通知/同步给 Interactive Engine>"],"bus":"<共享状态/事件总线设计>"}},
 "scoring":{{"by":"AIDriveAI","items":[{{"name":"","weight":0}}],"pass_line":0}}}}
要求：assets 覆盖诊断里全部资产；api 至少包含 state / evolve(异步任务) / job 进度 / generation 详情含 diff / promote / rollback / score 写入；
evolution_page 必须让用户直接看到进化前后对比（并排实时 tiger.html 预览 + 代码 diff + 世代谱系 + 触发新一轮进化 + 评分面板 + 与 Interactive Engine 的联动面板）。"""
(P/'synth.prompt.md').write_text(user);print('prompt chars',len(user),flush=True)
for attempt in range(3):
    c,r,raw,lat=chat([{'role':'system','content':SYS},{'role':'user','content':user}],max_tokens=16000)
    (P/'synth.raw.md').write_text(c);(P/'synth.reasoning.md').write_text(r)
    fin=raw['choices'][0].get('finish_reason');u=raw.get('usage',{})
    try:
        j=extract_json(c);j['_meta']={'latency':lat,'finish':fin,'usage':u,'attempt':attempt+1}
        (P/'evolution-plan.json').write_text(json.dumps(j,ensure_ascii=False,indent=1));print('ok',lat,fin,u);break
    except Exception as e: print('parse fail',e,fin,u,flush=True)
