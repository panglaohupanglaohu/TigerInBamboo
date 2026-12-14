import {renderCapabilityEvolution} from '../../../townscaper-web/REACodeRefactoring/src/ui/capability-evolution.js';
import {renderCapabilityLineage} from '../../../townscaper-web/REACodeRefactoring/src/ui/capability-lineage.js';
import {renderCapabilityMap} from '../../../townscaper-web/REACodeRefactoring/src/ui/capability-map.js';
import {renderCapabilityTree} from '../../../townscaper-web/REACodeRefactoring/src/ui/capability-tree.js?v=maturity-r3';
import {buildCapabilityEvolution} from '../../../townscaper-web/REACodeRefactoring/src/core/capability-evolution.js';
import {decoratePhaseCards} from './learning-phase-status.js?v=phase-r2';
import {mountGrowthPanel} from './scene-growth-panel.js';
import {onCatalogChange,loadCatalog} from '../system-workshop/catalog-view.js?v=code-r2';
import {renderCodeLibrary} from './code-library-view.js';
import {renderReacodeLedger} from './reacode-ledger-view.js?v=ledger-r1';
import {renderRefactorFiles} from './refactor-file-list.js';
import {renderRoadmap,renderModuleInventory} from './learning-roadmap.js';
import {makeVideoSummary,makeVideoPreview} from './learning-video-card.js';
import {diffLearningPipelines,indexLearningMethods} from './learning-diff.js';
import {createLearningCache} from './learning-cache.js';
import {decodeLearningSnapshot} from './learning-snapshot.js';
import {mountLearningProgress} from './learning-progress.js';
import {scanPipelineText} from './capability-scanner.js';
import {renderTechConstellation} from '../system-workshop/tech-constellation.js?v=star-r8';
import {renderAssetRadar,loadRadar} from '../system-workshop/asset-radar-view.js?v=radar-r9';
import {BRANCHES,buildLineIndex,groupByLine,shortLine,linePaths} from './learning-line-groups.js';
import {renderLearningFlow,renderVideoWalk,renderRebuilt} from './learning-flow.js?v=flow-r8';
import {createVerdictStore} from './video-verdicts.js?v=verdict-r1';
// Reuse current REACodeRefactoring data; never copy the stale sidebar snapshot.
export function mountLearningWorkshop({growth,getUsage=()=>({present:false,adapters:[]}),onAddCapability=()=>{},onLocateCapability=()=>{},onAddCode=null,getCapabilities=()=>[],onUseCombination=()=>{},getExecutables=()=>[],getExperience=()=>({}),getDemand=()=>[],onUseExecutable=null,onUseGoal=null,experienceStore=null}={}){
 const host=document.getElementById('learning-workshop'),root=new URL('../townscaper-web/REACodeRefactoring/',location.href);const VIEWS=[['flow','学习管线'],['video','逐个视频'],['rebuilt','重构出的能力'],['map','能力地图'],['tree','能力树'],['lineage','队列与闭环'],['roadmap','需求与能力组合'],['radar','✦ 智能体资产雷达'],['evolution','时间线与能力演进'],['pipeline','方法登记·按能力线'],['videos','视频与笔记'],['ledger','REACode 全集·标注重构'],['code','重构库模块明细'],['architecture','模块职责·按能力线'],['inventory','源码归类与差距'],['files','全目录重构状态']];
 // r63：一条学习管线、四个阶段。首屏是「视频 → 初学 REACode → 重构能力 → 能力树」连线视图；其余视图按它属于哪一段归位，不再有「总览 / 补学嫁接 / 代码对账」这类交叉页签
 const STAGES=[['flow','学习管线','视频（看到的效果）→ 初学 REACode（第一次学会）→ 重构能力（重新构造出来的能力）→ 能力树（可执行能力接系统工坊）。点任一节点顺着连线双向追溯；「逐个视频」一页看一条完整链条。',['flow','video'],['pipeline']],
  ['sources','视频来源','① 看到的效果：作者原帖视频、时间线与演进、登记的方法。',['videos','evolution','pipeline'],['pipeline','snapshot']],
  ['study','初学 REACode','② 第一次学会：REACode 原版全集逐文件标注、源码归类与差距、全目录状态。',['ledger','inventory','files'],['pipeline','files','coverage']],
  ['rebuild','重构能力','③ 重新构造出来的能力：能做什么、能跑的演示、效果截图；代码模块与职责是它的实现细节。',['rebuilt','code','architecture'],['pipeline','catalog']],
  ['tree','能力树','④ 7 分支 × 27 能力线：可执行能力接入系统工坊，补学队列、需求组合与智能体资产也在这里。',['tree','map','lineage','roadmap','radar'],['pipeline','maturity','catalog','consumers']]];
 const stageOf=id=>STAGES.find(s=>s[3].includes(id))||STAGES[0],lastView=Object.fromEntries(STAGES.map(s=>[s[0],s[3][0]]));
 let treeJev=null,treeMaturity=null,radarData=null,radarSystem='all',fileStatus=null,consumersAt=null,lineCache=null;
 let loaded=false,mode=VIEWS.some(v=>v[0]===new URLSearchParams(location.search).get('learningView'))?new URLSearchParams(location.search).get('learningView'):'flow',catalog=[],data=null,lastUpdate=0,codeCatalog=null,lineageLine=new URLSearchParams(location.search).get('lineageLine'),lineageConsumer=new URLSearchParams(location.search).get('lineageScene'),sceneConsumers=[];
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const link=(text,path)=>{const a=el('a',text);a.href=new URL(path,root).href;a.target='_blank';a.rel='noopener';return a;};
 const title=el('div',undefined,'learning-heading');title.append(el('small','学习工坊'));const back=el('button','返回系统工坊 →');back.onclick=()=>activate(false);title.append(back);host.append(title);
 const cache=createLearningCache(),cacheStatus=el('p','','muted');cacheStatus.id='learning-cache-status';host.append(cacheStatus);
 const progress=mountLearningProgress(host,root,{load:async()=>{
  let raw,next,cachedAt=null,stale=false;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{const response=await fetch(new URL('../../../api/workshop/learning-snapshot',import.meta.url),{cache:'no-store',signal:controller.signal});if(!response.ok)throw Error('快照 HTTP '+response.status);raw=await response.json();next=await decodeLearningSnapshot(raw);}
  catch(error){if(loaded)throw error;const saved=await cache.read();if(!saved)throw error;raw=saved.snapshot;next=saved.data;cachedAt=saved.cachedAt;stale=true;}
  finally{clearTimeout(timer);}
  const nextCatalog=scanPipelineText('window.PIPELINE = '+JSON.stringify(next.pipeline)+';');
  let baseline=data;if(!baseline&&!stale){try{baseline=(await cache.read())?.data||null;}catch{}}
  const updates=baseline?await diffLearningPipelines(baseline.pipeline,next.pipeline):{added:[],changed:[],removed:[],conflicts:(await indexLearningMethods(next.pipeline)).conflicts,unchangedCount:0};updates.baselineId=baseline?.snapshotId||null;updates.baselineUpdatedAt=baseline?.sourceUpdatedAt||null;
  return {learn:next.learn,map:next.coverage,progress:next.progress,snapshotId:next.snapshotId,stale,updates,commit(){
   const previous={data,catalog,loaded};
   try{data=next;catalog=nextCatalog;loaded=true;render();}
   catch(error){({data,catalog,loaded}=previous);if(loaded)render();throw error;}
   lastUpdate=stale?0:Date.now();host.dataset.snapshotId=next.snapshotId;
   if(stale)cacheStatus.textContent='离线旧资料 · 缓存保存于 '+cachedAt;else{cacheStatus.textContent='正在保存学习缓存…';cache.write(raw).then(()=>cacheStatus.textContent='已缓存上次成功学习资料；场景存档独立保存。').catch(error=>cacheStatus.textContent='学习缓存未保存：'+error.message+'；当前资料仍可用。');}
  }};
 },onError:()=>{if(!loaded)stats.textContent='资料尚未加载，请在上方重试刷新。';}});
 const nav=el('nav',undefined,'learning-tabs'),search=el('input');nav.setAttribute('aria-label','学习流程');search.type='search';search.placeholder='搜索模块、方法、笔记或帖子 ID';search.setAttribute('aria-label','搜索学习工坊');const stats=el('span','正在读取能力库…','muted'),content=el('div',undefined,'learning-content');
 // 全页统一口径：六个数字全部取 catalog/learning-pipeline.json 的 counts，四段视图里的数字都与它同源
 const metrics=el('div',undefined,'learning-metrics');metrics.setAttribute('aria-label','学习管线口径');
 const metricCells=new Map([['sources','① 视频','videos'],['original','② REACode 原版文件','ledger'],['rounds','② 学习轮次','flow'],['rebuilt','③ 重构能力','rebuilt'],['lines','④ 能力线','tree'],['executables','④ 可执行能力','tree']].map(([id,label,view])=>{const b=el('button',undefined,'learning-metric');b.dataset.metric=id;b.append(el('b','—'),el('span',label));b.onclick=()=>{mode=view;render();};metrics.append(b);return [id,b];}));
 const practiceCell=el('span','','learning-metric-note learning-practice-total');metrics.append(practiceCell);
 const sub=el('div',undefined,'learning-subtabs'),stageNote=el('p','','learning-stage-note'),subNav=el('div',undefined,'learning-subviews'),fresh=el('small','','learning-freshness');subNav.setAttribute('aria-label','阶段内视图');sub.append(stageNote,subNav,fresh);
 host.append(metrics,nav,sub,search,stats,content);
 const progressSection=host.querySelector('#learning-progress');for(const node of [metrics,nav,sub,search,stats,content])host.insertBefore(node,progressSection);
 let fileRender=null,evolutionState=null,model=null,modelError=null,flowQuery='';
 const panel=growth&&mountGrowthPanel({...growth,host,getExperience,onTrace:id=>{
   flowFocus={type:'cap',id};flowQuery='';mode='flow';render();content.scrollIntoView({block:'start'});
 }});
 if(panel)sub.before(host.querySelector('#scene-growth'));
 const verdictStore=createVerdictStore({catalogUrl:new URL('./catalog/video-verdicts.json',import.meta.url).href});
 const qs=new URLSearchParams(location.search);let flowGroup=['branch','line','round'].includes(qs.get('learningGroup'))?qs.get('learningGroup'):'branch',flowPhase=['still','motion'].includes(qs.get('learningPhase'))?qs.get('learningPhase'):'all',walkVideo=qs.get('video'),flowFocus=(f=>f==='all'?null:f&&f.includes(':')?{type:f.slice(0,f.indexOf(':')),id:f.slice(f.indexOf(':')+1)}:undefined)(qs.get('learningFocus'));
 const viewName=Object.fromEntries(VIEWS),stageTabs=[],tabs=[];
 for(const [i,[sid,name,note,views]]of STAGES.entries()){const b=el('button'),no=el('span','◎①②③④'[i],'learning-stage-no');no.setAttribute('aria-hidden','true');b.append(no,name);b.dataset.learningStage=sid;b.title=note;b.onclick=()=>{mode=lastView[sid];render();};stageTabs.push([sid,b]);nav.append(b);
  for(const id of views){const v=el('button',viewName[id]);v.dataset.learningView=id;v.dataset.stage=sid;v.onclick=()=>{mode=id;render();};tabs.push([id,v]);subNav.append(v);}}
 const day=s=>s?String(s).slice(0,10):null,ageDays=s=>s?Math.floor((Date.now()-Date.parse(s))/864e5):null;
 const SOURCES={pipeline:['学习管线模型',()=>model?.generatedAt],snapshot:['学习快照',()=>data?.sourceUpdatedAt],maturity:['成熟度目录',()=>treeMaturity?.generatedAt],catalog:['源码目录',()=>codeCatalog?.generatedAt],consumers:['场景消费',()=>consumersAt],coverage:['原版对照',()=>data?.coverage?.updatedAt],files:['全目录状态',()=>fileStatus?.generatedAt]};
 function renderMeta(stage){
  const C=model?.counts,basis='catalog/learning-pipeline.json · '+(day(model?.generatedAt)||'未加载');
  const values={sources:[C?.videos,`作者原帖视频（REA-agent/gifs/README.md）· 缩略图 ${C?.videosWithThumb??'—'} · ${basis}`],
   original:[C?.reacodeFiles,`REACode 全目录逐文件（其中 ${C?.reacodeFilesLinked??'—'} 个直接关联到视频或重构能力）· ${basis}`],
   rounds:[C?.rounds,'STUDY-INDEX 学习轮次 · '+basis],
   rebuilt:[C?.rebuilt,`重新构造出来的能力（${C?.rebuiltWithDemo??'—'} 个有演示页、${C?.rebuiltInTree??'—'} 个已落到能力树）· ${basis}`],
   lines:[C?.lines,`${C?.branches??'—'} 个分支 × ${C?.lines??'—'} 条能力线 · ${basis}`],
   executables:[C?.capabilities,`系统工坊可执行能力（${C?.capabilitiesWithVideo??'—'} 个能反查到来源视频）· ${basis}`]};
  practiceCell.textContent=C?(C.practiced?`系统工坊实践检验：✓ ${C.practicePass} 通过 · ◐ ${C.practiceNoTarget??0} 已执行但本场景无目标 · ✗ ${C.practiceFail} 未过 · 共 ${C.capabilities} 个可执行能力`:`系统工坊实践检验：尚未运行（tests/capability-practice-browser.mjs）`):(modelError?'学习管线模型未加载：'+modelError:'');
  practiceCell.dataset.pass=C?.practicePass??'';practiceCell.dataset.total=C?.capabilities??'';
  for(const [id,[value,basis]]of Object.entries(values)){const b=metricCells.get(id);b.firstChild.textContent=value??'—';b.title=basis+'。点击查看对应视图。';}
  fresh.replaceChildren('数据日期：');let stale=false;
  for(const key of stage[4]){const [label,get]=SOURCES[key],at=get(),age=ageDays(at),item=el('span',label+' '+(day(at)||'未加载'));item.dataset.source=key;if(age>7){item.className='stale';item.title=age+' 天前生成';stale=true;}fresh.append(item);}
  fresh.dataset.state=stale?'stale':'current';if(stale)fresh.append(el('em','⚠ 有资料超过 7 天未重算，步骤见 docs/CAPABILITY_PIPELINE_GUIDE.md §5.2'));
 }
 const dialog=document.createElement('dialog'),close=el('button','关闭视频'),video=el('video'),caption=el('p');video.controls=true;video.loop=true;video.playsInline=true;close.onclick=()=>dialog.close();dialog.onclose=()=>{video.pause();video.removeAttribute('src');video.load();};dialog.append(close,video,caption);host.append(dialog);
 function play(id){caption.textContent='原始来源 / '+id;video.src=new URL('../REA-agent/gifs/'+id+'.mp4',location.href).href;video.onerror=()=>caption.textContent='本地视频未找到：'+id+'。请在原素材目录恢复文件；此状态不计为已观看。';dialog.showModal();video.play().catch(()=>{});}
 function actions(row,entry){
  const usage=getUsage(entry),state=el('p',usage.code?.length?'已有能力代码，可在场景中执行':usage.present?'已在当前场景管线':'可加入当前场景管线 · 尚待执行适配');row.append(state);
  const add=el('button',usage.present?'定位场景中的此能力 →':'＋ 加入当前场景管线');add.onclick=()=>{if(usage.present)onLocateCapability(entry.id);else onAddCapability(entry);activate(false);};row.append(add);
  for(const adapter of usage.adapters){const locate=el('button','查看场景适配：'+adapter.name);locate.onclick=()=>{onLocateCapability(adapter.id);activate(false);};row.append(locate);}
  // 学习 → 场景：这条方法若已有能力代码（REACodeRefactoring/src/capabilities），直接显示可执行入口与执行经验
  for(const code of usage.code||[]){const x=code.exp,b=el('button',(code.present?'⚙ 定位能力代码：':'⚙ 加入能力代码：')+code.name);b.onclick=()=>{code.present?onLocateCapability(code.id):onAddCode?.(code.id);activate(false);};row.append(b,el('small',x.runs?`场景经验：执行 ${x.runs} 次 · 验证通过 ${x.passed} · 不通过 ${x.failed} · 写入 ${x.committed}${x.lastFailure?' · 最近失败：'+x.lastFailure:''}`:'场景经验：尚未执行','muted'));}
 }
 function lineIndex(){if(lineCache?.data!==data||lineCache?.code!==codeCatalog)lineCache={data,code:codeCatalog,index:buildLineIndex(buildCapabilityEvolution(data.learn,data.pipeline),{modules:codeCatalog?.modules||[],alignment:codeCatalog?.alignment||[]})};return lineCache.index;}
 function render(){
  const stage=stageOf(mode);lastView[stage[0]]=mode;host.dataset.learningStage=stage[0];host.dataset.learningView=mode;
  for(const [sid,b]of stageTabs){const on=sid===stage[0];b.classList.toggle('primary',on);b.setAttribute('aria-pressed',String(on));}
  for(const [id,b]of tabs){b.hidden=!stage[3].includes(id);b.classList.toggle('primary',mode===id);b.setAttribute('aria-pressed',String(mode===id));}
  subNav.hidden=stage[3].length<2;stageNote.textContent=stage[2];renderMeta(stage);
  if(['flow','video','rebuilt'].includes(mode)){fileRender?.abort();fileRender=null;host.classList.remove('learning-map-mode');for(const n of [cacheStatus,stats,progressSection,search])if(n)n.hidden=true;content.classList.remove('learning-video-grid');content.replaceChildren();
   if(!model){content.append(el('p',modelError?'学习管线模型未加载：'+modelError+'（运行 node tools/refactor/build-learning-pipeline.mjs）':'正在加载学习管线…','muted'));return;}
   renderFlowView();return;}
  for(const n of [stats,search])n.hidden=false;
  if(!loaded&&mode!=='code'&&mode!=='ledger'&&mode!=='radar')return;fileRender?.abort();fileRender=null;host.classList.toggle('learning-map-mode',mode==='map'||mode==='tree');for(const n of [cacheStatus,stats,progressSection])if(n)n.hidden=mode==='map'||mode==='tree';content.replaceChildren();content.classList.toggle('learning-video-grid',mode==='videos');search.hidden=['evolution','lineage','map','tree'].includes(mode);const q=search.value.trim().toLowerCase(),match=value=>JSON.stringify(value).toLowerCase().includes(q);
  if(mode==='radar'){for(const n of [cacheStatus,stats,progressSection])if(n)n.hidden=true;search.hidden=true;host.classList.add('learning-map-mode');
   const draw=()=>renderAssetRadar(content,radarData,{system:radarSystem,onTree:d=>{mode='tree';render();},onWorkshop:d=>{radarSystem=d.targetSystem;activate(false);window.dispatchEvent(new CustomEvent('tm.system.focus',{detail:{tier:d.targetSystem==='multi'?'scene':d.targetSystem}}));}});
   if(radarData)draw();else{content.append(el('p','正在加载智能体资产雷达…','muted'));loadRadar(new URL('./catalog/asset-capability-radar.json',import.meta.url)).then(d=>{radarData=d;if(mode==='radar')draw();}).catch(e=>{content.replaceChildren(el('p','雷达数据未生成：'+e.message+'（运行 tools/refactor/build-asset-radar.mjs）'));});}
   return;}
  if(mode==='ledger'){stats.textContent='REACode 是最大全集：逐文件标注 ✓重构（优先用）/ 游戏在用 / 原版独有可直引 / 原版更新待跟进';fileRender=new AbortController();renderReacodeLedger(content,{query:q,signal:fileRender.signal});return;}
  if(mode==='code'){stats.textContent='实际源码、导出接口、依赖组合与迁移差异';fileRender=new AbortController();renderCodeLibrary(content,{query:q,signal:fileRender.signal,onUse:async d=>{if(await onUseCombination(d)===false)throw Error('当前场景尚未提供这组执行接口；请先返回系统工坊选择适用场景。');activate(false);}});return;}
  stats.textContent=data.arch.layers.reduce((n,l)=>n+l.modules.length,0)+' 条模块职责 · '+data.learn.items.length+' 条学习记录（登记不等于验收）';
  const focusClip=id=>{mode='evolution';evolutionState={family:'all',phase:'all',priority:'all',query:id};render();host.querySelector('.learning-tabs')?.scrollIntoView({block:'start'});};
  const lineGroups=(groups,idx,unit,itemMatch,row)=>{
   const wrap=el('div',undefined,'learning-lines');
   const card=(id,name,entries)=>{const rows=entries.filter(r=>!q||itemMatch(r.item)||match(name));if(!rows.length)return null;const d=el('details',undefined,'learning-card learning-line-card'),s=el('summary'),[head,...rest]=String(name).split(/[：:]/);d.dataset.line=id;d.open=!!q;s.append(el('strong',head),el('span',rest.join('：'),'muted'),el('b',rows.length+' '+unit,'learning-line-count'));d.append(s);
    for(const r of rows){const n=row(r.item);if(r.also.length)(n.querySelector('.learning-method-copy')||n).append(el('small','亦属：'+r.also.map(a=>shortLine(idx.lines.get(a)?.name||a)).join('、'),'learning-lane-tag'));d.append(n);}return d;};
   for(const b of groups.branches){const sec=el('section',undefined,'learning-branch'),h=el('h2',b.name);sec.dataset.branch=b.id;h.append(el('small',b.does));sec.append(h);for(const l of b.lines){const c=card(l.id,l.name,l.items);if(c)sec.append(c);}if(sec.querySelector('.learning-card'))wrap.append(sec);}
   if(groups.unassigned.length){const sec=el('section',undefined,'learning-branch learning-unassigned'),h=el('h2','未归线');sec.dataset.branch='unassigned';h.append(el('small','来源帖子未归入任何能力线，实现位置也不在能力线的模块里'));sec.append(h);const c=card('unassigned','未归线：暂无对应能力线',groups.unassigned);if(c){sec.append(c);wrap.append(sec);}}
   content.append(wrap);
  };
  if(mode==='tree'){
   renderCapabilityTree(content,{evolution:buildCapabilityEvolution(data.learn,data.pipeline),modules:codeCatalog?.modules||[],alignment:codeCatalog?.alignment||[],executables:getExecutables(),experience:getExperience(),demand:getDemand(),consumers:sceneConsumers,jev:treeJev,maturity:treeMaturity,line:lineageLine,
    onState:s=>{lineageLine=s.line;panel?.annotate();},onUse:onUseExecutable?x=>{onUseExecutable(x);}:null,onUseGoal:onUseGoal?g=>{onUseGoal(g);}:null,onOpenLine:id=>{lineageLine=id;mode='map';render();}});
   panel?.annotate();
   renderTechConstellation(content,{evolution:buildCapabilityEvolution(data.learn,data.pipeline),modules:codeCatalog?.modules||[],alignment:codeCatalog?.alignment||[],executables:getExecutables(),experience:getExperience(),demand:getDemand(),consumers:sceneConsumers,jev:treeJev},{onPick:id=>{const row=content.querySelector(`.ctree [data-line="${CSS.escape(id)}"]`);row?.click();row?.scrollIntoView({block:'center',behavior:'smooth'});}});
  }else if(mode==='map'){
   renderCapabilityMap(content,{evolution:buildCapabilityEvolution(data.learn,data.pipeline),modules:codeCatalog?.modules||[],alignment:codeCatalog?.alignment||[],executables:getExecutables(),experience:getExperience(),demand:getDemand(),consumers:sceneConsumers,consumer:lineageConsumer,line:lineageLine,
    onState:s=>{lineageLine=s.line;lineageConsumer=s.consumer;},onFocus:focusClip,onUse:onUseExecutable?x=>{onUseExecutable(x);}:null,onDetail:()=>{mode='lineage';render();}});
  }else if(mode==='lineage'){
   stats.textContent='由作者时间线、源码依赖、可执行能力与本机执行经验计算；原库 done / partial 状态不因此改变';
   const focus=id=>{mode='evolution';evolutionState={family:'all',phase:'all',priority:'all',query:id};render();host.querySelector('.learning-tabs')?.scrollIntoView({block:'start'});};
   renderCapabilityLineage(content,{evolution:buildCapabilityEvolution(data.learn,data.pipeline),modules:codeCatalog?.modules||[],alignment:codeCatalog?.alignment||[],executables:getExecutables(),experience:getExperience(),demand:getDemand(),consumers:sceneConsumers,consumer:lineageConsumer,line:lineageLine,onState:s=>{lineageLine=s.line;lineageConsumer=s.consumer??lineageConsumer;},onFocus:focus,
    onUse:onUseExecutable?x=>{onUseExecutable(x);}:null,onStage:id=>{if(id==='pipeline'&&!getDemand().length){activate(false);return true;}return false;}});
   if(experienceStore){const bar=el('div',undefined,'exp-tools'),msg=el('span',`本机经验 ${experienceStore.read().length} 条 · 导出文件可在另一台机器导入复算`,'muted'),dl=el('button','⇩ 导出经验'),up=el('label','⇧ 导入经验'),inp=document.createElement('input');
    dl.onclick=()=>{const blob=new Blob([JSON.stringify(experienceStore.export(),null,1)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='tm-experience-'+new Date().toISOString().slice(0,10)+'.json';a.click();URL.revokeObjectURL(a.href);};
    inp.type='file';inp.accept='application/json';inp.hidden=true;inp.onchange=async()=>{if(!inp.files?.[0])return;try{const r=experienceStore.import(JSON.parse(await inp.files[0].text()));msg.textContent='已导入 '+r.added+' 条（共 '+r.total+'）· 队列已按合并经验重算';}catch(e){msg.textContent='导入失败：'+e.message;}render();};
    up.append(inp);bar.append(dl,up,msg);content.append(bar);}
  }else if(mode==='evolution'){
   const params=new URLSearchParams(location.search);
   stats.textContent='与 REACodeRefactoring 使用同一份作者时间线、演进关系和已有审核记录';
   renderCapabilityEvolution(content,{learn:data.learn,pipeline:data.pipeline,root,query:q||params.get('evolutionQuery')||'',family:params.get('evolutionFamily'),phase:params.get('evolutionPhase'),priority:params.get('evolutionPriority'),clip:evolutionState?null:params.get('evolutionClip'),...evolutionState,onState:state=>{evolutionState=state;},counterpart:new URL('pipeline.html',root).href,onPlay:play,onActions:(card,event)=>{
    const methods=catalog.filter(c=>c.provenance.records.some(r=>r.id===event.id));
    if(!methods.length)return;const d=el('details');d.append(el('summary','系统管线接入状态（独立于作者时间线）'));
    for(const entry of methods){const row=el('div');row.append(el('strong',entry.name));actions(row,entry);d.append(row);}card.append(d);
   }});
   decoratePhaseCards(content,buildCapabilityEvolution(data.learn,data.pipeline),{onFocus:id=>{const s=content.querySelector('.evolution-toolbar input[type=search]');if(!s)return;s.value=id;s.dispatchEvent(new Event('input',{bubbles:true}));content.querySelector('.evolution-events')?.scrollIntoView({behavior:'smooth',block:'start'});}});
  }else if(mode==='files'){
   fileRender=new AbortController();renderRefactorFiles(content,{query:q,signal:fileRender.signal});
  }else if(mode==='roadmap'){
   renderRoadmap(content,{coverage:data.coverage,capabilities:getCapabilities(),query:q,root,snapshotId:data.snapshotId,onUse:d=>onUseCombination(d)});
  }else if(mode==='inventory'){
   renderModuleInventory(content,{coverage:data.coverage,capabilities:getCapabilities(),query:q,root});
  }else if(mode==='architecture'){
   const idx=lineIndex(),mods=data.arch.layers.flatMap(layer=>layer.modules.map(([name,description])=>({layer,name,description,path:layer.dir+'/'+name})));
   const flow=el('div',undefined,'learning-flow');for(const [name,path,description]of data.arch.flow){const card=el('div',undefined,'learning-step');card.append(el('strong',name),link(path,path),el('p',description));flow.append(card);}content.append(el('h3','原版运行数据流（旧架构图，仅作对照）','learning-legacy-title'),flow);
   const groups=groupByLine(mods,idx,{pathsOf:m=>[m.path]});
   lineGroups(groups,idx,'个模块',m=>match([m.name,m.description])||match([m.layer.name,m.layer.dir]),m=>{const row=el('div',undefined,'learning-module');row.append(link(m.name,m.path),el('p',m.description),el('small','原分层：'+m.layer.name+' · '+m.layer.dir+'/','learning-lane-tag'));const related=el('button','查看相关管线能力 →');related.onclick=()=>{mode='pipeline';search.value=m.path;render();};row.append(related);return row;});
   stats.textContent=`${mods.length} 条模块职责 · ${groups.assigned} 条归入 ${groups.lineCount} 条能力线 · 未归线 ${groups.unassigned.length} · 归属：${idx.basis==='tree-owner'?'与能力树同一套模块归属':'演进模型 moduleIndex（源码目录未加载）'}`;
  }else if(mode==='pipeline'){
   const idx=lineIndex(),methods=data.pipeline.lanes.flatMap(lane=>lane.groups.flatMap(([group,items])=>items.map(item=>({lane,group,item}))));
   const legacy=el('details',undefined,'learning-legacy');legacy.append(el('summary',`原管线泳道 ${data.pipeline.lanes.length} 条（旧分组，仅作对照）`));for(const lane of data.pipeline.lanes){const p=el('p');p.append(el('strong',lane.name),' · '+lane.groups.reduce((n,[,items])=>n+items.length,0)+' 条 · '+(lane.note||''));legacy.append(p);}content.append(legacy);
   const groups=groupByLine(methods,idx,{clipOf:m=>m.item.id,pathsOf:m=>linePaths(m.item.where)});
   lineGroups(groups,idx,'条方法',m=>match(m.item)||match([m.lane.name,m.group]),({lane,group,item})=>{const row=el('div',undefined,'learning-module learning-method-with-preview'),body=el('div',undefined,'learning-method-copy');row.append(makeVideoPreview({id:item.id,name:item.name},root),body);body.append(el('strong',item.name),el('p',(item.where||'未标实现位置')+' · 库登记：'+item.status),el('small','原泳道：'+lane.name+' › '+group,'learning-lane-tag'));if(item.id){body.append(el('code',item.id));const button=el('button','▶ 来源视频');button.onclick=()=>play(item.id);body.append(button);}const entry=catalog.find(c=>c.provenance.records.some(r=>r.lane===lane.key&&r.group===group&&r.name===item.name&&r.toggle===item.toggle));if(entry)actions(body,entry);return row;});
   stats.textContent=`${methods.length} 条登记方法 · ${groups.assigned} 条归入 ${groups.lineCount} 条能力线 · 未归线 ${groups.unassigned.length} · 按来源帖子与实现位置归线；登记不等于验收`;
  }else{
   for(const item of data.learn.items.filter(match)){const card=el('details',undefined,'learning-card learning-video-card');card.append(makeVideoSummary(item,root),el('p',item.text),el('p',item.note||item.learned||''),el('code',item.where||'未标实现位置'));const button=el('button','▶ 播放本地原视频');button.onclick=()=>play(item.id);card.append(button);const methods=catalog.filter(c=>c.provenance.records.some(r=>r.id===item.id));for(const entry of methods){const row=el('div',undefined,'learning-module');row.append(el('strong',entry.name));actions(row,entry);card.append(row);}
    // 从这条视频长出来的可执行能力（能力 meta.learn 写了这条视频 ID）：直接一键进系统工坊管线
    const grown=getExecutables().filter(x=>(x.learn||[]).map(String).includes(String(item.id)));for(const x of grown){const row=el('div',undefined,'learning-module learning-grown');row.append(el('strong','⚙ '+x.name),el('small',' '+x.id+(x.origin==='video'?' · 视频生长':'')));if(onUseExecutable){const b=el('button','＋ 加入管线');b.className='learning-grown-add';b.dataset.cap=x.id;b.onclick=e=>{e.preventDefault();onUseExecutable(x);};row.append(b);}card.append(row);}
    if(!methods.length&&!grown.length)card.append(el('p','这条学习记录尚未登记为可插入管线的方法。'));content.append(card);}
  }
  if(!content.textContent)content.append(el('p','没有匹配记录。'));
 }
 function setUrl(){const u=new URL(location.href);for(const k of ['learningView','video','learningFocus','learningGroup','learningPhase'])u.searchParams.delete(k);if(mode!=='flow')u.searchParams.set('learningView',mode);if(mode==='video'&&walkVideo)u.searchParams.set('video',walkVideo);if(mode==='flow'){u.searchParams.set('learningFocus',flowFocus?flowFocus.type+':'+flowFocus.id:'all');if(!flowFocus&&flowGroup!=='branch')u.searchParams.set('learningGroup',flowGroup);if(!flowFocus&&flowPhase!=='all')u.searchParams.set('learningPhase',flowPhase);}history.replaceState(null,'',u.pathname+u.search+u.hash);}
 const runCap=onUseExecutable?cap=>{const x=getExecutables().find(e=>e.id===cap.id)||{id:cap.id,name:cap.name,tier:cap.tier};onUseExecutable(x);}:null;
 function renderFlowView(){
  const opts={model,repoRoot:new URL('../../',root).href,refRoot:root.href,onRun:runCap};
  // 默认全景（不聚焦）：285 个视频一起看；点节点才进聚焦
  if(flowFocus===undefined)flowFocus=null;
  const toFocus=(f,q)=>{flowFocus=f;if(q!==undefined)flowQuery=q;mode='flow';render();host.querySelector('.lf')?.scrollIntoView({block:'start'});};
  if(mode==='flow')renderLearningFlow(content,{...opts,focus:flowFocus,query:flowQuery,group:flowGroup,phase:flowPhase,onGroup:g=>{flowGroup=g;render();},onPhase:ph=>{flowPhase=ph;render();},onFocus:toFocus,onWalk:id=>{walkVideo=id||walkVideo;mode='video';render();}});
  else if(mode==='video'){const r=renderVideoWalk(content,{...opts,verdicts:verdictStore,videoId:walkVideo,onNav:id=>{walkVideo=id;render();host.scrollIntoView({block:'start'});},onFocus:toFocus});walkVideo=r.id;}
  else renderRebuilt(content,{...opts,query:flowQuery,onFocus:toFocus});
  panel?.annotate();
  setUrl();
 }
 search.oninput=render;
 // 统一口径和数据日期跟着目录加载：只刷新顶栏，不重画当前视图
 const refreshMeta=()=>renderMeta(stageOf(mode));
 onCatalogChange(c=>{codeCatalog=c;refreshMeta();if(['code','lineage','map','architecture','pipeline'].includes(mode)&&!host.hidden)render();});
 // P7 逐视频裁决：catalog 里已写回的 + 本机未写回的；⑧ 只由用户点击产生
 verdictStore.load().then(()=>{if(mode==='video'&&model&&!host.hidden)render();});
 // 场景消费清单（tools/refactor/scan-scene-consumers.mjs 生成）：能力网的场景诊断用
 fetch(new URL('./catalog/learning-pipeline.json',import.meta.url),{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(d=>{model=d;refreshMeta();panel?.setModel(d);if(['flow','video','rebuilt'].includes(mode)&&!host.hidden)render();}).catch(e=>{modelError=e.message;refreshMeta();if(['flow','video','rebuilt'].includes(mode)&&!host.hidden)render();});
 // R23 九级成熟度（tools/refactor/build-capability-maturity.mjs 生成）：没有这份文件时树照常显示，只是不标级别
 fetch(new URL('./catalog/capability-maturity.json',import.meta.url),{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(Array.isArray(d?.rows)){treeMaturity=d;refreshMeta();if(mode==='tree'&&loaded&&!host.hidden)render();}}).catch(()=>{});
 fetch(new URL('./catalog/reacode-file-status.json',import.meta.url),{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(Number.isFinite(d?.total)){fileStatus={total:d.total,generatedAt:d.generatedAt};refreshMeta();}}).catch(()=>{});
 fetch(new URL('./catalog/capability-tree-jev.json',import.meta.url),{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(d?.assignments){treeJev=d;if(mode==='tree'&&loaded&&!host.hidden)render();}}).catch(()=>{});
 fetch(new URL('./catalog/scene-consumers.json',import.meta.url),{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(d?.schemaVersion===1){sceneConsumers=d.consumers;consumersAt=d.generatedAt||null;refreshMeta();if(['lineage','map'].includes(mode)&&loaded&&!host.hidden)render();}}).catch(()=>{});
 loadCatalog().then(c=>{codeCatalog=c;refreshMeta();if(['lineage','map','architecture','pipeline'].includes(mode)&&loaded&&!host.hidden)render();}).catch(()=>{});
 // 系统工坊左栏「下一步 → 学习工坊」：直接打开那条能力线
 window.addEventListener('tm.learning.lineage',e=>{mode='map';if(e.detail?.line)lineageLine=e.detail.line;if(e.detail?.consumer)lineageConsumer=e.detail.consumer;activate(true);});
 let expTimer=0;window.addEventListener('tm:experience',()=>{if(!loaded)return;clearTimeout(expTimer);expTimer=setTimeout(()=>{if(!host.hidden&&['tree','map','lineage','evolution'].includes(mode))render();},600);});
 async function ensure(){if(loaded&&Date.now()-lastUpdate<60000)return;return progress.refresh();}
 const sceneTab=document.getElementById('scene-workshop-tab'),learnTab=document.getElementById('learning-workshop-tab');
 function activate(learning){for(const id of ['save-recipe','export','connection'])document.getElementById(id).hidden=learning;host.hidden=!learning;for(const node of document.querySelectorAll('#system-workshop,body>.intro,body>main'))node.hidden=learning;document.getElementById('system-tab')?.setAttribute('aria-pressed',String(!learning));learnTab.setAttribute('aria-pressed',String(learning));sceneTab.setAttribute('aria-selected',String(!learning));learnTab.setAttribute('aria-selected',String(learning));document.title=learning?'学习工坊 · 学习管线':'系统工坊 · 编辑管线';history.replaceState(null,'',learning?'#learning':'#scene');if(learning){render();ensure();}}
 window.addEventListener('tm.learning.radar',()=>{mode='radar';activate(true);});
 window.addEventListener('tm.learning.roadmap',()=>{mode='roadmap';search.value='';activate(true);});
 sceneTab.onclick=()=>activate(false);learnTab.onclick=()=>activate(true);activate(location.hash==='#learning');
 return {setScenes:panel?.setScenes,async openSource(query,section='pipeline'){activate(true);await ensure();mode=section;search.value=query;render();},refresh:render,showScene:()=>activate(false)};
}
