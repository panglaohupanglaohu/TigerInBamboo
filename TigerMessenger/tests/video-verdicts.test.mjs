// P7 逐视频裁决规则：JS（src/scene-authoring/video-verdicts.js）与后端（backend/video_verdicts.py）同一输入逐字节同输出；
// 导入工具闭环；没有任何生成脚本自动写裁决 / 采用（⑧ 只由用户点击产生）。
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';
import {normalizeVerdict,applyVerdict,mergeVerdicts,adoptionsFrom,summarize,createVerdictStore,SOURCE,LOCAL_KEY} from '../src/scene-authoring/video-verdicts.js';
import {importVerdicts} from '../tools/refactor/import-video-verdicts.mjs';
const ROOT=new URL('../../',import.meta.url).pathname,TM=new URL('../',import.meta.url).pathname;
const V='839067977781768193',W='777501038274281472';
const clicks=[{video:V,verdict:'adopt',caps:['b.x','a.y','b.x'],note:'n',at:100,by:'user'},{video:W,verdict:'discuss',caps:['a.y'],at:120,by:'user'},{video:V,verdict:'reject',at:90,by:'user'},
 {video:W,verdict:'adopt',caps:['a.y','c.z'],at:130,by:'user'},{video:V,verdict:'adopt',caps:['q'],at:99,by:'auto'},{video:'12',verdict:'adopt',caps:['a'],at:1,by:'user'},{video:V,verdict:'adopt',caps:[],at:200,by:'user'},
 {video:V,verdict:'clear',at:300,by:'user'},{video:V,verdict:'discuss',note:'x'.repeat(2100),at:400,by:'user'},{video:V,verdict:'adopt',caps:['a b'],at:500,by:'user'},{video:V,verdict:'adopt',caps:['b.x'],at:'600',by:'user'}];
function jsRun(){const norm=clicks.map(normalizeVerdict);let d=null;for(const n of norm)if(n)d=applyVerdict(d,n);return {norm,doc:d,adoptions:adoptionsFrom(d,{adoptions:[{capability:'keep',by:'user',source:'other'}]})};}
test('规则：只收 by=user 的合法点击；采用至少一个能力；新的覆盖旧的；撤销删除',()=>{
 const {norm,doc}=jsRun();
 assert.deepEqual(norm.map(n=>n&&n.verdict),['adopt','discuss','reject','adopt',null,null,null,'clear','discuss',null,null]);
 assert.deepEqual(norm[0].caps,['a.y','b.x']);assert.deepEqual(norm[1].caps,[]);assert.equal(norm[8].note.length,2000);
 assert.deepEqual(Object.keys(doc.verdicts),[V,W].sort());assert.equal(doc.verdicts[V].verdict,'discuss');assert.equal(doc.verdicts[W].verdict,'adopt');
 assert.deepEqual(summarize(doc,285),{adopt:1,reject:0,discuss:1,decided:2,total:285});
});
test('adoptions：其他来源原样保留，本来源一个能力一条、by=user',()=>{
 const {adoptions}=jsRun();assert.deepEqual(adoptions.adoptions,[{capability:'keep',by:'user',source:'other'},{capability:'a.y',videos:[W],at:130,by:'user',source:SOURCE},{capability:'c.z',videos:[W],at:130,by:'user',source:SOURCE}]);
});
test('JS 与后端 Python 同一输入同输出（对拍）',()=>{
 const py=`import json,sys\nsys.path.insert(0,${JSON.stringify(ROOT)})\nfrom backend.video_verdicts import normalize_verdict,apply_verdict,adoptions_from\nclicks=json.load(sys.stdin)\nnorm=[normalize_verdict(c) for c in clicks]\nd=None\nfor n in norm:\n  d=apply_verdict(d,n) if n else d\nprint(json.dumps({'norm':norm,'doc':d,'adoptions':adoptions_from(d,{'adoptions':[{'capability':'keep','by':'user','source':'other'}]})},ensure_ascii=False))`;
 const out=JSON.parse(execFileSync('python3',['-c',py],{input:JSON.stringify(clicks)}).toString());
 assert.equal(JSON.stringify(out),JSON.stringify(jsRun()));
});
test('本机存储：后端写不回存本机；撤销留墓碑盖掉 catalog 旧裁决；写回成功后清本机',async()=>{
 const mem=new Map(),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
 const catalog={schemaVersion:1,verdicts:{[V]:{video:V,verdict:'adopt',caps:['a.y'],note:'',at:10,by:'user'}}};
 let ok=false;const posts=[];const fetchImpl=async(u,o)=>{if(o?.method!=='POST'){return {ok:true,json:async()=>catalog};}posts.push(JSON.parse(o.body));return {ok,status:ok?200:501};};
 const s=createVerdictStore({catalogUrl:'c',storage,fetchImpl});await s.load();
 assert.equal(s.get(V).verdict,'adopt');assert.ok(s.inCatalog(V));
 assert.equal((await s.decide({video:V,verdict:'adopt',caps:[]})).ok,false);assert.equal(posts.length,0);
 const r=await s.decide({video:V,verdict:'clear'});assert.equal(r.persisted,'local');assert.match(r.reason,/501/);
 assert.equal(s.get(V),null);assert.equal(JSON.parse(mem.get(LOCAL_KEY)).verdicts[V].verdict,'clear');assert.equal(posts[0].by,'user');
 assert.equal(createVerdictStore({catalogUrl:'c',storage,fetchImpl}).localCount(),1,'刷新后本机墓碑还在');
 ok=true;const r2=await s.decide({video:V,verdict:'discuss'});assert.equal(r2.persisted,'catalog');assert.equal(s.localCount(),0);assert.equal(s.get(V).verdict,'discuss');
});
test('导入工具：导出 JSON → catalog；拒收不合法 / 非用户 / 键与 video 不符',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'p7-'));
 const exp={verdicts:{[V]:{video:V,verdict:'adopt',caps:['b.x'],at:5,by:'user'},[W]:{video:W,verdict:'adopt',caps:['b.x'],at:5,by:'script'},'123456':{video:'654321',verdict:'reject',at:5,by:'user'}}};
 const r=importVerdicts(exp,tmp);assert.equal(r.applied,1);assert.deepEqual(r.rejected.sort(),['123456',W].sort());assert.equal(r.adoptions,1);
 assert.equal(importVerdicts({verdicts:{[V]:{video:V,verdict:'clear',at:6,by:'user'}}},tmp).adoptions,0);
 assert.deepEqual(JSON.parse(fs.readFileSync(path.join(tmp,'video-verdicts.json'),'utf8')).verdicts,{});fs.rmSync(tmp,{recursive:true});
});
test('不自动标注：catalog 里的裁决 / 本来源采用全是 by=user；生成脚本不写这两份文件',()=>{
 const cat=path.join(TM,'src/scene-authoring/catalog');
 const vv=fs.existsSync(path.join(cat,'video-verdicts.json'))?JSON.parse(fs.readFileSync(path.join(cat,'video-verdicts.json'),'utf8')):{verdicts:{}};
 for(const r of Object.values(vv.verdicts))assert.equal(normalizeVerdict(r)?.by,'user');
 const ad=fs.existsSync(path.join(cat,'adoptions.json'))?JSON.parse(fs.readFileSync(path.join(cat,'adoptions.json'),'utf8')):{adoptions:[]};for(const a of ad.adoptions||[])assert.equal(a.by,'user');
 assert.deepEqual(JSON.stringify(adoptionsFrom(mergeVerdicts(null,vv),ad).adoptions.filter(a=>a.source===SOURCE)),JSON.stringify((ad.adoptions||[]).filter(a=>a.source===SOURCE)),'本来源采用必须能由裁决表重算出来');
 const writers=[];const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(/\.(m?js|py)$/.test(e.name)){const t=fs.readFileSync(p,'utf8');if(t.split('\n').some(l=>/write\w*\(\s*[^,)]*(adoption|verdict|vpath|apath)|(vpath|apath|adoption\w*|verdict\w*)\.write_text\(/i.test(l)))writers.push(path.relative(ROOT,p));}}};
 walk(path.join(TM,'tools'));walk(path.join(ROOT,'backend'));
 assert.deepEqual(writers.sort(),['TigerMessenger/tools/refactor/import-video-verdicts.mjs','backend/video_verdicts.py']);
});
