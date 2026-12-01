// 学习工坊旧资料（learn/architecture.js 的分层、learn/pipeline.js 的泳道）按重构后的「7 分支 × 27 能力线」重新归组。
// 只换分组口径，不改原登记：条目内容、来源视频、加入管线动作都保持原样。
import {BRANCHES} from '../../../townscaper-web/REACodeRefactoring/src/core/capability-tree.js?v=maturity-r1';
import {buildCapabilityLineage} from '../../../townscaper-web/REACodeRefactoring/src/core/capability-lineage.js';

const TREE_LINES=new Set(BRANCHES.flatMap(b=>b.lines));
export {BRANCHES};
const PATHS=/(?:src|engine)\/[\w./-]+\.(?:js|mjs|css|glsl)/g;
export const shortLine=name=>String(name||'').split(/[：:]/)[0];
export const linePaths=text=>[...String(text||'').matchAll(PATHS)].map(m=>m[0]);

/** 模块 → 能力线：优先用能力树同一套归属（来源帖子投票 + import 推断），没有源码目录时退回演进模型的 moduleIndex */
export function buildLineIndex(evolution,{modules=[],alignment=[]}={}){
 const lines=new Map(evolution.families.filter(f=>TREE_LINES.has(f.id)).map(f=>[f.id,{id:f.id,name:f.name}])),owner=new Map();
 if(modules.length){try{for(const l of buildCapabilityLineage(evolution,{modules,alignment}).lines)if(l.kind==='line'&&lines.has(l.id))for(const p of l.modules||[])if(!owner.has(p))owner.set(p,l.id);}catch(error){console.warn('能力线归属回退到演进模型：',error);}}
 for(const [path,entry]of Object.entries(evolution.moduleIndex||{})){if(owner.has(path))continue;const line=(entry.families||[]).find(f=>lines.has(f));if(line)owner.set(path,line);}
 const clips=new Map(evolution.events.map(e=>[String(e.id),(e.families||[]).filter(f=>lines.has(f))]));
 return {lines,owner,clips,basis:modules.length?'tree-owner':'module-index'};
}

/** 条目先按来源帖子归线，再按实现位置里的模块路径归线；多条线时放在第一条，其余记在 also */
export function groupByLine(items,index,{clipOf=()=>null,pathsOf=()=>[]}={}){
 const buckets=new Map(),unassigned=[];
 for(const item of items){
  const clip=clipOf(item),ids=[...new Set([...(clip==null?[]:index.clips.get(String(clip))||[]),...pathsOf(item).map(p=>index.owner.get(p)).filter(Boolean)])];
  if(!ids.length){unassigned.push({item,also:[]});continue;}
  const [first,...also]=ids;if(!buckets.has(first))buckets.set(first,[]);buckets.get(first).push({item,also});
 }
 const branches=BRANCHES.map(b=>({id:b.id,name:b.name,does:b.does,lines:b.lines.filter(id=>buckets.has(id)).map(id=>({id,name:index.lines.get(id)?.name||id,items:buckets.get(id)}))})).filter(b=>b.lines.length);
 return {branches,unassigned,lineCount:buckets.size,assigned:items.length-unassigned.length};
}
