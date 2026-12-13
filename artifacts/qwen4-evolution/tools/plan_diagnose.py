#!/usr/bin/env python3
# 监工：把每个资产的真实源码切片交给 Qwen4，由 Qwen4 诊断原设计缺陷并给出进化规划。监工不写诊断。
import json,sys,re
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent));from qwen import chat,extract_json
ROOT=Path('/Users/panglaohu/Downloads/TigerInBamboo');OUT=Path(__file__).parent.parent/'plan'
def sl(path,a=None,b=None):
    L=(ROOT/path).read_text(encoding='utf-8').split('\n');a=a or 1;b=b or len(L)
    return f"\n### {path} 第{a}-{b}行\n"+'\n'.join(L[a-1:b])
ASSETS={
 'tiger-model':('斑阑·虎 —— 3D模型/材质/配色/骨骼',['model','material','color','skeleton'],[('frontend/assets/swampTiger/moebiusTiger.js',),('frontend/assets/swampTiger/swampTigerV2.js',),('frontend/js/tiger.js',1,232)]),
 'tiger-motion':('斑阑·虎 —— 动作（步态/姿态/呼吸/扑击）',['motion','skeleton'],[('frontend/js/bio/FelineLocomotionController.js',),('frontend/js/tiger.js',448,660),('frontend/assets/swampTiger/tigerCoralGait.js',)]),
 'tiger-habit':('斑阑·虎 —— 习性（巡逻/捕猎/休息/领地/环境交互）',['habit'],[('frontend/js/tiger.js',121,447),('frontend/js/tiger.js',661,749),('frontend/js/agentMind.js',)]),
 'rabbit':('母亲·雪兔 —— 模型/材质/配色/骨骼/动作/习性',['model','material','color','skeleton','motion','habit'],[('frontend/js/rabbit.js',),('frontend/js/bio/BioEntityMesh.js',),('frontend/js/rabbitInk.js',1,120)]),
 'pheasant':('锦鸡群 —— 模型/材质/配色/骨骼/动作/习性',['model','material','color','skeleton','motion','habit'],[('frontend/js/bird.js',64,534),('frontend/js/bio/GoldenPheasant.js',1,120)]),
 'bamboo':('竹林 —— 模型/材质/配色/动作(风摆/积雪)/与虎交互',['model','material','color','motion','habit'],[('frontend/js/bamboo.js',)]),
 'environment':('溪涧环境 —— 地形/山石/溪水/雾/雪/光照',['model','material','color','motion'],[('frontend/js/environment.js',1,330)]),
 'tiger-skin':('斑阑·虎 —— V3 蒙皮外皮（当前实际可见的虎：GLB 网格/材质/配色/骨骼绑定/IK）',['model','material','color','skeleton','motion'],[('frontend/assets/swampTiger/tigerSkinV3.js',)]),
 'plants-dialog':('芦苇水草 + 母女对话系统',['model','material','motion','habit'],[('frontend/js/plants.js',),('frontend/js/dialog.js',1,180)]),
}
SYS=("你是本机 Qwen4，担任《竹虎溪涧图》(tiger.html, three.js 程序化场景) 的资产进化架构师。监工给你某个资产的真实源码，"
"你要像资深技术美术+动画+游戏AI工程师一样，找出【原来哪里设计得不对或不够好】，每条必须引用源码证据（函数名+原文片段），"
"并给出可落地的代码进化方案（改哪个文件、哪个函数、怎么改）与肉眼可见的效果。思考要简短，把 token 留给正文。只输出一个 JSON 对象，不要 markdown 围栏。")
FMT='''输出 JSON 结构：
{"asset":"<id>","name":"<中文名>","summary":"<一句话总评原设计>",
 "issues":[{"id":"<asset>-1","dimension":"model|material|color|skeleton|motion|habit","title":"<缺陷标题>",
   "evidence":{"file":"<相对仓库路径>","function":"<函数/方法名>","quote":"<逐字引用的一小段原代码，≤160字符>"},
   "why_wrong":"<为什么不对：解剖/美术/动画/行为学依据>","goal":"<进化目标>",
   "change":{"file":"<文件>","function":"<函数>","approach":"<具体改法：参数/算法/结构>"},
   "visible_effect":"<进化后在画面中肉眼能看到什么>","priority":1-3,"risk":"<风险与回滚点>"}],
 "first_generation":"<建议第一代先进化哪一条 issue id 及理由>"}
要求：issues 4~7 条，覆盖本资产列出的每个维度至少 1 条；evidence.quote 必须真实存在于给你的代码中。'''
def main():
    only=sys.argv[1:] or list(ASSETS)
    for aid in only:
        name,dims,slices=ASSETS[aid]
        code=''.join(sl(*s) for s in slices)
        user=f"资产 id: {aid}\n资产: {name}\n需覆盖维度: {', '.join(dims)}\n\n{FMT}\n\n# 真实源码\n{code}"
        (OUT/f'{aid}.prompt.md').write_text(user)
        print(aid,'prompt chars',len(user),flush=True)
        for attempt in range(3):
            c,r,raw,lat=chat([{'role':'system','content':SYS},{'role':'user','content':user}],max_tokens=int(min(18000,31500-len(user)/2.4)))
            (OUT/f'{aid}.raw.md').write_text(c);(OUT/f'{aid}.reasoning.md').write_text(r)
            u=raw.get('usage',{});fin=raw['choices'][0].get('finish_reason')
            try:
                j=extract_json(c);
                # 校验引用是否真实
                for it in j.get('issues',[]):
                    q=(it.get('evidence') or {}).get('quote','');f=(it.get('evidence') or {}).get('file','')
                    q2=q.strip().rstrip('…').rstrip('.')[:60]
                    it['_quote_verified']=bool(q2) and (ROOT/f).exists() and q2 in (ROOT/f).read_text(encoding='utf-8')
                j['_meta']={'latency':lat,'finish':fin,'usage':u,'attempt':attempt+1}
                (OUT/f'{aid}.json').write_text(json.dumps(j,ensure_ascii=False,indent=1))
                print(aid,'ok',lat,'s',fin,u.get('completion_tokens'),'issues',len(j.get('issues',[])),'verified',sum(x['_quote_verified'] for x in j['issues']),flush=True);break
            except Exception as e:
                print(aid,'parse fail',e,fin,flush=True)
main()
