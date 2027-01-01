import {mountSceneLoadout} from '../system-workshop/scene-loadout.js';
import {mountWorkshopFlow} from './workshop-flow.js';
import {mountGuide} from './workshop-guide.js';
let setWorkshopStep;
import {mountObjectBrowser} from './object-browser.js?v=sys-r15';
import {mountTidalPanel} from '../system-workshop/tidal-panel.js';
import {mountCapabilityLibrary,classifyCapability,LAYERS,layerInsertionIndex} from './capability-library.js?v=cap-r2';
import {mountSourceService} from './source-service.js';
import {mountLearningWorkshop} from './learning-workshop.js?v=maturity-r17';
import {BUILDING_SCENES} from './scene-growth.js';
import {scanPipelineText,registerScannedCapabilities} from './capability-scanner.js';
import {CAPABILITIES,makeRecipe,validateRecipe,registerCodeCapabilities,codeMetaOf} from './pipeline-model.js';
import {mountAgentPanel} from './agent-panel.js?v=cap-r1';
import {mountStylePanel} from './style-panel.js?v=style-r1';
import {experienceFor} from './agent/orchestrator.js?v=cap-r1';
import {experienceStore} from './agent/runtime.js?v=sys-r15';
import {mountSystemTabs} from '../system-workshop/system-tabs.js?v=sys-r19';
import {FOCUS_LAYERS,sceneForFocus} from '../system-workshop/layer-focus.js?v=focus-r1';
import {buildRecentAdditions,SCENE_NAMES} from '../system-workshop/recent-additions.js?v=recent-r1';
import {readRows as readExperienceRows} from './agent/experience.js';
import {renderNodeDetail} from '../system-workshop/catalog-view.js?v=code-r2';
import {mountCapabilitySidebar,makeDropZone} from '../system-workshop/capability-sidebar.js?v=cap-detail-r1';
import {mountReacodeShelf} from '../system-workshop/reacode-shelf.js?v=rea-r1';
import {toast,toneOf} from './ui-toast.js?v=refresh-r10';
import {mountScenePicker} from '../system-workshop/scene-picker.js?v=shortcuts-r2';
import {playtestSceneId,sceneShortName} from './playtest-target.js?v=playtest-r1';
import {stillFirstSteps,loadPhaseIndex} from './still-first.js?v=still-r1';
// 能力代码库：直接加载 REACodeRefactoring/src/capabilities/registry.js（学习工坊新增的能力代码，刷新即可用）
let codeLibraryError='',agentPanel=null;const initialTier=location.hash.slice(1);
try{const reg=await import(new URL('../townscaper-web/REACodeRefactoring/src/capabilities/registry.js',location.href).href);registerCodeCapabilities(CAPABILITIES,reg.describeCapabilities());}catch(e){codeLibraryError=e.message;}
const $=id=>document.getElementById(id),KEY='tm.pipeline.recipe.v1';let recipe=makeRecipe(),selected=recipe.nodes[0].id,connected=false,seq=0;const undo=[],redo=[],pending=new Map();let learning;
try{const catalog=JSON.parse(localStorage.getItem('tm.pipeline.catalog.v1')||'[]');registerScannedCapabilities(CAPABILITIES,catalog);}catch{}
// 存档里只要混进一个已下架 / 改名的能力，整条配方就被丢掉——改成：先严格校验，不过就剔掉未知 / 重复节点再校验一次，保住其余节点
let salvageNote='';
try{const saved=localStorage.getItem(KEY);if(saved){const raw=JSON.parse(saved);try{recipe=validateRecipe(structuredClone(raw));}catch(first){if(!Array.isArray(raw?.nodes))throw first;const seen=new Set(),dropped=[];raw.nodes=raw.nodes.filter(n=>{const ok=!!n&&CAPABILITIES.some(c=>c.id===n.id)&&!seen.has(n.id)&&typeof n.enabled==='boolean';if(ok)seen.add(n.id);else dropped.push(n?.id||'?');return ok;});recipe=validateRecipe(raw);salvageNote='已恢复保存的管线；'+dropped.length+' 个失效节点已移除（'+dropped.slice(0,4).join('、')+(dropped.length>4?' 等':'')+'）。';}}}catch(e){$('status').textContent='管线恢复失败：'+e.message;}
function status(message){$('status').textContent=message;}
if(salvageNote)setTimeout(()=>toast(salvageNote,'warn',5200),1200);
function request(action,payload){if(!connected&&action!=='connect')return Promise.reject(Error('游戏尚未连接，请等待场景加载'));const timeout=/^(battle\.(probe|preview)|terrain\.rea\.(probe|preview)|mountain\.(probe|preview|commit)|apostles\.look\.(probe|checks|view)|relief\.(probe|preview)|lightlife\.(probe|preview)|building\.(probe|preview|commit)|scenes\.sample|shore\.audit|quarter\.preview|scenes\.focus)$/.test(action)?90000:10000;return new Promise((resolve,reject)=>{const id=++seq,timer=setTimeout(()=>{pending.delete(id);reject(Error('场景响应超时: '+action));},timeout);pending.set(id,{resolve,reject,timer});$('game').contentWindow.postMessage({type:'tm.pipeline.command',id,action,payload},location.origin);});}
window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==$('game').contentWindow||e.data?.type!=='tm.pipeline.reply')return;const entry=pending.get(e.data.id);if(!entry)return;clearTimeout(entry.timer);pending.delete(e.data.id);e.data.error?entry.reject(Error(e.data.error)):entry.resolve(e.data.result);});
function change(fn){undo.push(structuredClone(recipe));redo.length=0;fn();recipe.discovered=CAPABILITIES.filter(c=>c.scanned&&recipe.nodes.some(n=>n.id===c.id));recipe.code=codeMetaOf(recipe);render();}
function button(text,fn,label){const b=document.createElement('button');b.textContent=text;if(label)b.setAttribute('aria-label',label);b.onclick=e=>{e.stopPropagation();fn();};return b;}
function insertCapability(cap){recipe.nodes.splice(layerInsertionIndex(recipe.nodes,CAPABILITIES,cap),0,{id:cap.id,enabled:true});selected=cap.id;}
const library=mountCapabilityLibrary($('library'),{capabilities:CAPABILITIES,getRecipe:()=>recipe,onAdd:cap=>change(()=>insertCapability(cap)),onSelectLayer:id=>{const node=recipe.nodes.find(n=>classifyCapability(CAPABILITIES.find(c=>c.id===n.id))[0]===id);if(node){selected=node.id;render();}else status('当前管线尚无这一层的节点；选择能力后点＋插入。');}});
function render(){
 if(!recipe.nodes.some(n=>n.id===selected))selected=recipe.nodes[0]?.id;
 $('goal').value=recipe.goal;$('undo').disabled=!undo.length;$('redo').disabled=!redo.length;
 $('library-count').textContent=LAYERS.length+' 类';library.render($('search-capabilities').value||'');
 $('pipeline').replaceChildren();$('pipeline-layer-map').replaceChildren();let railBody,lastLayer;recipe.nodes.forEach((node,i)=>{const cap=CAPABILITIES.find(c=>c.id===node.id)||{id:node.id,name:node.id+'（未登记）',color:'#999',mode:'pending'},el=document.createElement('article');el.className='node'+(selected===node.id?' selected':'')+(!node.enabled?' off':'');el.style.setProperty('--node-color',cap.color);const layerId=classifyCapability(cap)[0],layer=LAYERS.find(l=>l.id===layerId)||LAYERS.find(l=>l.id==='foundation');if(lastLayer!==layerId){lastLayer=layerId;const layerStep=$('pipeline-layer-map').querySelectorAll('button').length+1;const rail=document.createElement('section');rail.className='pipeline-layer';rail.dataset.layer=layerId;const label=document.createElement('h3');label.className='pipeline-layer-label';label.textContent=String(layerStep).padStart(2,'0')+' / '+layer.name;railBody=document.createElement('div');railBody.className='pipeline-layer-nodes';rail.append(label,railBody);$('pipeline').append(rail);const pickLayer=button(String(layerStep).padStart(2,'0')+' '+layer.icon+' '+layer.name,()=>{library.selectLayer(layerId);selected=node.id;render();},'配置'+layer.name+'层');pickLayer.dataset.layer=layerId;pickLayer.setAttribute('aria-pressed',String(recipe.nodes.some(n=>n.id===selected&&classifyCapability(CAPABILITIES.find(c=>c.id===n.id))[0]===layerId)));if(layerStep>1){const connector=document.createElement('span');connector.className='layer-connector';connector.textContent='→';connector.setAttribute('aria-hidden','true');$('pipeline-layer-map').append(connector);}$('pipeline-layer-map').append(pickLayer);}el.dataset.layer=layerId;el.tabIndex=0;el.draggable=true;el.ondragstart=e=>e.dataTransfer.setData('text/plain',node.id);el.ondragover=e=>{if(!window.__tmDrag)e.preventDefault();};el.ondrop=e=>{if(window.__tmDrag)return;e.preventDefault();const id=e.dataTransfer.getData('text/plain'),from=recipe.nodes.findIndex(n=>n.id===id);if(from<0)return;change(()=>{const [n]=recipe.nodes.splice(from,1);recipe.nodes.splice(i,0,n);});};const pick=()=>{selected=node.id;render();};el.onclick=pick;el.onkeydown=e=>{if(e.target===el&&['Enter',' '].includes(e.key)){e.preventDefault();pick();}};const head=document.createElement('div');head.className='node-head';head.textContent=`${String(i+1).padStart(2,'0')} / ${cap.icon}`;const enable=document.createElement('input');enable.type='checkbox';enable.checked=node.enabled;enable.setAttribute('aria-label','启用'+cap.kind);enable.onclick=e=>e.stopPropagation();enable.onchange=()=>change(()=>node.enabled=enable.checked);head.append(enable);const name=document.createElement('h3');const layerName=LAYERS.find(l=>l.id===classifyCapability(cap)[0]).name;name.textContent=cap.scanned||cap.code?cap.name:layerName===cap.kind?cap.kind:layerName+' · '+cap.kind;const sub=document.createElement('p');sub.textContent=cap.mode==='code'?(cap.codeMeta?.kind2==='geometry'?'⚙ 代码 · 改体素（Worker）':'◍ 代码 · 显示层'):cap.mode==='live'?'● 实时接入':cap.mode==='editor'?'◐ 编辑器操作':'○ 配方 / 待接入';const actions=document.createElement('div');actions.className='node-actions';for(const [text,offset]of[['←',-1],['→',1]]){const b=button(text,()=>change(()=>{[recipe.nodes[i],recipe.nodes[i+offset]]=[recipe.nodes[i+offset],recipe.nodes[i]];}),'向'+(offset<0?'前':'后')+'移动'+cap.kind);b.disabled=i+offset<0||i+offset>=recipe.nodes.length;actions.append(b);}actions.append(button('移除',()=>change(()=>{recipe.nodes.splice(i,1);selected=recipe.nodes[0]?.id;}),'移除'+cap.kind));el.append(head,name,sub,actions);railBody.append(el);if(selected===node.id)requestAnimationFrame(()=>{if(!el.isConnected)return;const a=el.getBoundingClientRect(),b=$('pipeline').getBoundingClientRect(),group=el.closest('.pipeline-layer').getBoundingClientRect(),target=a.top-group.top>b.height-80?a:group;$('pipeline').scrollTop+=target.top-b.top-10;});});
 const cap=CAPABILITIES.find(c=>c.id===selected),panel=$('inspector');panel.replaceChildren();if(!cap){panel.textContent='从左侧插入一个能力开始。';return;}
 const title=document.createElement('h2');title.textContent=cap.name;const tag=document.createElement('span');tag.className='tag';tag.textContent=cap.mode==='code'?'代码能力 · 改造 Worker 执行':cap.mode==='live'?'已接入游戏参数':cap.mode==='editor'?'复用现有编辑器':'尚无场景执行适配';const desc=document.createElement('p');desc.textContent=cap.description;panel.append(title,tag,desc);if(cap.provenance?.records?.length){const sourceId=cap.provenance.records[0].id;panel.append(button('在学习工坊查看来源 →',()=>learning.openSource(sourceId==='无帖子ID'?cap.name:sourceId)));}if(cap.legacy)panel.append(button('拆分天气 / 植被 / 动物',()=>change(()=>{const index=recipe.nodes.findIndex(n=>n.id===cap.id),enabled=recipe.nodes[index].enabled;recipe.nodes.splice(index,1,...['weather.atmosphere','vegetation.layers','animals.birds'].filter(id=>!recipe.nodes.some(n=>n.id===id)).map(id=>({id,enabled})));selected='vegetation.layers';})));
 if(cap.code){const node=recipe.nodes.find(n=>n.id===cap.id);agentPanel?.inspect(cap,node,panel,(k,v)=>change(()=>{node.params={...(node.params||{}),[k]:v};}));$('checks').textContent=cap.checks+'。候选必须由你确认才写入。';return;}
 const labels={waves:'岸浪',reflection:'水面倒影',outline:'轮廓描线',grid:'调试网格',vegetation:'现有植被',birds:'现有飞鸟',fog:'环境雾',snow:'风雪与积雪',fire:'已有火焰显示'};
 for(const k of cap.controls||[]){const label=document.createElement('label');label.className='control';label.textContent=labels[k]||'场景时段';let input;if(k==='time'){input=document.createElement('select');for(const [v,t]of [['day','日间'],['dusk','黄昏'],['night','夜间']])input.add(new Option(t,v));input.value=recipe.settings[k];input.onchange=()=>change(()=>recipe.settings[k]=input.value);}else{input=document.createElement('input');input.type='checkbox';input.checked=recipe.settings[k];input.onchange=()=>change(()=>recipe.settings[k]=input.checked);}input.setAttribute('aria-label',labels[k]||'场景时段');label.append(input);panel.append(label);}
 const provenance=cap.provenance;if(provenance){const details=document.createElement('details');details.className='provenance';const summary=document.createElement('summary');summary.textContent='能力来源 / 库与游戏接入';details.append(summary);const note=document.createElement('p');note.textContent=provenance.note;details.append(note);for(const m of provenance.modules){const a=document.createElement('a');a.href=new URL('../townscaper-web/REACodeRefactoring/'+m.path,location.href).href;a.target='_blank';a.textContent='库 / '+m.path;details.append(a);const copy=document.createElement('p');copy.textContent='游戏副本：'+({identical:'与当前库一致',different:'与当前库有差异，不能视为最新实现',absent:'无此文件，不能推定游戏已接入'}[m.gameCopy]);details.append(copy);}for(const m of provenance.gameModules||[]){const a=document.createElement('a');a.href=new URL(m.path,location.href).href;a.target='_blank';a.textContent='游戏既有模块 / '+m.path;details.append(a);}for(const r of provenance.records){const text=document.createElement('p');text.textContent=r.id+' · '+r.project+' / '+r.laneName+' · '+r.name+' · '+(r.where||'未标入口')+'（库登记：'+r.status+'）'+(r.coverageNote?'；'+r.coverageNote:'');details.append(text);}panel.append(details);}const source=document.createElement('code');source.textContent=cap.mode==='live'?'游戏适配入口 / src/world/morrisTownStage.js；当前仅开放节点列出的参数。':cap.mode==='editor'?'游戏编辑入口 / src/world/morrisTownscaper.js':'工坊执行适配尚未连接；能力来源不等于执行入口。';panel.append(source);$('checks').textContent=cap.checks+'：需要观察实景；本页不会将预览标为验收通过。';
}
async function run(action,payload){try{const result=await request(action,payload);if(action==='apply'||action==='baseline')$('codec').textContent='待检查';if(action==='save'){$('codec').textContent='通过（仅编码）';status('实验 '+result.id.slice(0,8)+' 已保存；人工定稿仍在游戏版本面板完成。');}else status(action==='baseline'?'正在对照进入工坊时的原始参数；点击「应用实时能力」可返回当前配方。':'已应用到真实场景。尚未接入的能力只保留在配方中。');return result;}catch(e){status(e.message);}}
$('search-capabilities').oninput=render;
$('scan').onclick=async()=>{const button=$('scan');button.disabled=true;$('scan-status').textContent='正在读取库中的声明记录…';try{const url=new URL('../townscaper-web/REACodeRefactoring/learn/pipeline.js',location.href);const response=await fetch(url,{cache:'no-store'});if(!response.ok)throw Error('来源读取失败 HTTP '+response.status);const entries=scanPipelineText(await response.text());registerScannedCapabilities(CAPABILITIES,entries);localStorage.setItem('tm.pipeline.catalog.v1',JSON.stringify(entries));$('scan-status').textContent='发现 '+entries.length+' 条能力记录，已加入分类能力库；新增方法均待执行适配。';render();}catch(e){$('scan-status').textContent='扫描失败：'+e.message;}finally{button.disabled=false;}};
let goalBefore=recipe.goal;$('goal').onfocus=()=>goalBefore=recipe.goal;$('goal').oninput=()=>recipe.goal=$('goal').value;$('goal').onchange=()=>{if(goalBefore!==recipe.goal){const previous=structuredClone(recipe);previous.goal=goalBefore;undo.push(previous);redo.length=0;$('undo').disabled=false;$('redo').disabled=true;goalBefore=recipe.goal;}};
$('undo').onclick=()=>{if(undo.length){redo.push(structuredClone(recipe));recipe=undo.pop();render();}};$('redo').onclick=()=>{if(redo.length){undo.push(structuredClone(recipe));recipe=redo.pop();render();}};
$('preview').onclick=()=>run('apply',recipe);$('generate').onclick=()=>agentPanel?.generate();$('before').onclick=()=>{
 // 球系统管线：对照的是候选星球 / 海面和原样（同工坊里的「对照原样」）；其余页面照旧对照莫西斯湖原始参数
 if(tabs?.tier==='planet'){const b=[...document.querySelectorAll('#planet-workshop button')].find(x=>/^(对照原样|看候选)$/.test(x.textContent.trim()));if(b){b.click();status(b.textContent.trim()==='看候选'?'实景正在显示原样（对照）；再点一次回到候选。':'实景回到候选。');}else status('球系统管线还没有候选：先在上方管线里执行，再对照。');return;}
 // 原始参数是莫西斯湖场景管线的参数：其余场景（十二门徒 / 圣城 / 通用插件场景）不把莫西斯湖的参数套到实景上
 if(playtestSceneId(window.__tmCurrentScene)!=='morris-lake'){status('「对照原始参数」只作用于莫西斯湖的场景管线参数；当前场景「'+sceneShortName(window.__tmCurrentSceneLabel)+'」请用场景管线 / 风格面板里的「对照」。');return;}
 run('baseline');};
$('edit').onclick=async()=>{
 // 球系统管线编辑的是整颗星球：只回到星球轨道镜头，不进入任何场景的编辑
 if(tabs?.tier==='planet'){request('objects.picking',{enabled:false}).catch(()=>{});tabs.refreshCamera();status('球系统管线编辑的是整颗星球：实景已回到星球轨道镜头（右键拖动旋转、滚轮远近）。在上方管线里拖入能力 → 执行 → 定稿。');return;}
 if(!await objectBrowser.clear())return;
 // 进入编辑跟随「当前场景」：莫西斯湖用原编辑；有构建面板的场景（高山圣城 / 水晶城 / 十二门徒）先把镜头移过去再开面板；其余场景进入物件点选编辑
 const id=window.__tmCurrentScene||'morris-lake';if(id==='morris-lake'){
  const result=await run('open');if(!result?.opened)return;
  const dock=$('editor-dock');dock.hidden=false;dock.open=true;
  dock.scrollIntoView({block:'nearest',behavior:'smooth'});
  status('已进入莫西斯湖建造编辑：右侧已展开色板、建造、拆除、刷色和存档。点击实景操作；右键旋转、中键平移、滚轮缩放；「游玩检验」返回玩家视角。');
  return result;
 }
 try{const r=await request('scenes.editor',{id});status('已进入「'+(r?.label||id)+'」的编辑：镜头已对准该场景，构建面板已打开。右键旋转、中键平移、滚轮缩放。');}
 catch(e){try{const r=await request('scenes.focus',{id,preserveCamera:true});await request('objects.picking',{enabled:true});status('「'+(r?.label||id)+'」没有构建面板：已进入物件点选编辑，在实景里点物件，用物件管线编辑。');}catch(e2){status('进入编辑失败：'+e2.message);}}};$('play').onclick=async()=>{const full=$('game');full.requestFullscreen?.().then(()=>full.focus()).catch(()=>{});if(!await objectBrowser.clear()){if(document.fullscreenElement===full)document.exitFullscreen?.().catch(()=>{});return;}
 // 游玩检验跟随「当前场景」：以前只发 play，游戏把镜头还给停在莫西斯湖的玩家，十二门徒 / 圣城等场景都会跳回莫西斯湖
 const id=playtestSceneId(window.__tmCurrentScene),name=sceneShortName(document.querySelector('#scene option:checked')?.textContent?.replace(/（[^）]*）$/,''));
 try{const r=await request('play',{id});const p=r?.placed;status(id==='morris-lake'?'游玩检验：已回到玩家视角（莫西斯湖）。':p?.placed?'游玩检验：玩家已放到「'+(p.label||name)+'」附近（距中心约 '+p.distance+' m），回到玩家视角。':'游玩检验：未能把玩家放到「'+name+'」（'+(p?.reason||'游戏未返回落点')+'），已回到玩家当前位置。');}
 catch(e){status(e.message);}};
$('snapshot').onclick=()=>{$('codec').textContent='待检查';try{if(!connected)throw Error('游戏尚未连接，请等待场景加载');const detail={};window.dispatchEvent(new CustomEvent('tm.experiment.save-current',{detail}));if(detail.error||!detail.row)throw Error(detail.error||'草稿保存服务尚未就绪');$('codec').textContent='通过（仅编码）';status('场景草稿 '+detail.row.id.slice(0,8)+' 已保存：当前建筑、实际参数与配方；通行和性能仍需检查。');}catch(error){$('codec').textContent='未保存';status('保存失败：'+error.message);}};
$('open-versions').onclick=()=>{const panel=$('scene-authoring');if(!panel){status('版本面板尚未就绪，请等待游戏连接。');return;}panel.open=true;panel.scrollIntoView({block:'start',behavior:'smooth'});};
$('save-recipe').onclick=()=>{try{localStorage.setItem(KEY,JSON.stringify(recipe));status('管线开发配方已保存，场景定稿未改变。');}catch(e){status('保存失败：'+e.message);}};
$('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(recipe,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='morris-pipeline.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
const objectBrowser=mountObjectBrowser({request});
let probing=false,probe=null;const onConnect=[];
// 一个实景窗口三个工坊共用；球系统候选预览需要带参数重载游戏，重载后重新握手
function startProbe(){clearInterval(probe);probe=setInterval(async()=>{if(connected||probing)return;probing=true;try{const info=await request('connect');connected=true;clearInterval(probe);objectBrowser.load();$('connection').textContent=info.capabilities?.length?'● 游戏已连接 · 能力 Worker 就绪':'● 游戏已连接 / 能力接口缺失';status(codeLibraryError?'真实场景已连接；能力代码库加载失败：'+codeLibraryError:'真实场景已连接。扫描场景能力后，按改造方向生成候选。');if(info.capabilities?.length)agentPanel.scan();for(const f of onConnect){try{f(info);}catch(e){console.warn(e);}}}catch{}finally{probing=false;}},1500);}
// 实景 iframe 的 URL 必须带上会随发布变化的版本号：Pages 的 HTML 有缓存，
// 若 index.html 的地址恒定不变，浏览器会一直用旧副本（旧副本里发布版仍会去 fetch
// 未发布的 src/main.js，页面就报「资源加载失败」）。改 index.html 后同步 bump 这里。
function gameUrl(extra={}){const url=new URL('index.html',location.href);url.searchParams.set('dev','1');url.searchParams.set('authoringEmbed','1');url.searchParams.set('authoringRevision','edit-r2');url.searchParams.set('citadelRuntime','1');for(const [k,v] of Object.entries(extra))url.searchParams.set(k,v);return url.href;}
function reloadGame(extra={}){connected=false;for(const [,p] of pending){clearTimeout(p.timer);p.reject(Error('游戏重新加载'));}pending.clear();$('connection').textContent='○ 游戏重新加载中…';const g=$('game'),url=gameUrl(extra);g.src='about:blank';setTimeout(()=>{g.src=url;},1500);startProbe();} // 先卸到空白页：顺序连换时给上一个 WebGL 场景一拍清理（连续 iframe 重载实测崩过渲染进程）
$('game').src=gameUrl();startProbe();window.addEventListener('beforeunload',()=>clearInterval(probe));render();

const stylePanel=mountStylePanel({host:document.querySelector('.studio-docks'),request,status});
agentPanel=mountAgentPanel({host:document.querySelector('.agent'),request,getRecipe:()=>recipe,capabilities:CAPABILITIES,status,openSource:id=>learning.openSource(id),
 onInsert:cap=>change(()=>{if(!recipe.nodes.some(n=>n.id===cap.id))insertCapability(cap);selected=cap.id;}),onScanned:()=>render(),onExperience:()=>render()});
agentPanel.generate=()=>document.querySelector('.agent-actions .primary')?.click();
const quarters=mountTidalPanel({request,status,focus:id=>scenePicker.focus(id)});
learning=mountLearningWorkshop({
 growth:{request,refresh:()=>scenePicker.refresh(),onQuarter:(id,kind)=>{setWorkshopStep?.('live');learning.showScene();tabs.set('scene');return quarters.preview(id,kind);},onPreview:async item=>{
  const {scene,layer}=item;
  if(views[layer]?.agent.current())throw Error('请先处理该层正在预览的候选');
  await scenePicker.focus(scene);
  // Scene focus may mount a tier and start an automatic scan on its Worker.
  if(!await waitFor(()=>views[layer] && !views[layer].isBusy?.(),90000))throw Error('等待工坊加载或扫描超时');
  if(window.__tmCurrentScene!==scene)throw Error('目标场景已切换，请重新选择');
  if(views[layer].agent.current())throw Error('请先处理该层正在预览的候选');
  const result=await views[layer].generate(item);
  if(!result?.previewed||result.preview?.ok===false)throw Error(result?.preview?.reason||'预览未得到回执');
  learning.showScene();
  setWorkshopStep?.('compose');
  tabs.set(layer==='object'?'object':'scene');
  status(`已复用「${item.recipe.name}」预览 · 未写入，可对照或放弃`);
 }},
 getCapabilities:()=>[...CAPABILITIES.filter(c=>c.code),...objectCaps,...planetCaps,...gsceneCaps],
 // 学习工坊「能力成长」：系统里真正能执行的能力、它们的执行经验、管线里放了却不能执行的节点
 getExecutables:()=>[...CAPABILITIES.filter(SCENE_EXEC).map(c=>({id:c.id,name:c.name,tier:'scene',clips:sceneClips(c),modules:(c.provenance?.modules||[]).map(m=>m.path)})),...gsceneCaps.map(c=>({...c,tier:'scene'})),...battleCaps.map(c=>({...c,tier:'scene'})),...mountainCaps.map(c=>({...c,tier:'scene',modules:(c.sources||[]).filter(x=>x.includes('REACodeRefactoring/')).map(x=>x.split('REACodeRefactoring/')[1])})),...fxCaps.map(c=>({...c,tier:'scene',modules:(c.sources||[]).filter(x=>x.includes('REACodeRefactoring/')).map(x=>x.split('REACodeRefactoring/')[1])})),...apostlesCaps.map(c=>({...c,tier:'scene'})),...lightlifeCaps.map(c=>({...c,tier:'scene'})),...reliefCaps.map(c=>({...c,tier:'scene'})),...buildingCaps.map(c=>({...c,tier:'scene'})),...planetCaps.map(c=>({...c,tier:'planet'})),...objectCaps.map(c=>({...c,tier:'object'}))],
 experienceStore:experienceStore('tm.capability.experience.v1'),
 getExperience:()=>{const out={},store=experienceStore('tm.capability.experience.v1'),rows=store.read();
  for(const c of [...CAPABILITIES.filter(SCENE_EXEC),...planetCaps,...objectCaps,...gsceneCaps,...battleCaps,...mountainCaps,...fxCaps,...apostlesCaps,...reliefCaps,...lightlifeCaps]){const e=store.summary(c.id,rows);if(e.runs||e.committed)out[c.id]=e;}return out;},
 getDemand:()=>{const out=recipe.nodes.map(n=>CAPABILITIES.find(c=>c.id===n.id)).filter(c=>c&&!SCENE_EXEC(c)).map(c=>({id:c.id,name:c.name,clips:sceneClips(c),reason:'场景管线里已有这个节点，但没有执行适配'})),seen=new Set(out.map(d=>d.id));
  for(const k of['planet','object','gscene','battle','mountain','fx','apostles-terrain','relief','lightlife']){let pipe=null;try{pipe=JSON.parse(localStorage.getItem('tm.'+k+'.pipeline.v2')||'null');}catch{}for(const n of pipe?.nodes||[]){if(!n.pending||seen.has(n.id))continue;seen.add(n.id);out.push({id:String(n.id),name:n.name||String(n.id),clips:[],reason:'「'+k+'」管线里有这个节点，但还没有执行适配'});}}return out;},
 // 能力树「目标路径」：切到系统工坊对应场景，把这条路径上的能力整组放进它的专用管线
 onUseGoal:async g=>{setWorkshopStep?.('compose');learning.showScene();const scene={mountain:'citadel'}[g.id],view={mountain:'mountain'}[g.id];if(!scene)return status('这个目标还没有专用管线。');tabs.set('scene');const sel=$('scene');if(window.__tmCurrentScene!==scene){if(![...sel.options].some(o=>o.value===scene))return status('游戏场景列表还没加载完，稍后再点。');sel.value=scene;sel.dispatchEvent(new Event('change'));}for(let i=0;i<200&&!views[view];i++)await new Promise(r=>setTimeout(r,100));if(!views[view])return status('专用管线还没挂载，请稍后重试。');const sf=stillFirstSteps(g.needs,await loadPhaseIndex());for(const n of sf.steps)dropInto('scene',n.id);const ns=sf.phases.filter(p=>p==='still').length;status('已把「'+g.name+'」的 '+g.needs.length+' 个能力按先静后动放进管线（静 '+ns+' → 动 '+(sf.steps.length-ns)+'）：点 ▶ 执行管线。');},
 // 学习工坊里的「加入管线」全部走系统工坊同一条全能路由（跨层切工坊、子管线等挂载、排队串行、结果浮动提示），先切回系统工坊让人看到落点
 onUseExecutable:x=>{learning.showScene();return routeActivate({id:x.id,name:x.name,tier:x.tier});},
 onUseCombination:async d=>{
  learning.showScene();
  // 先静后动：一组能力进管线前，静态能力排在动态能力前面（同层保持原顺序）
  d={...d,steps:stillFirstSteps(d.steps,await loadPhaseIndex()).steps};
  if(d.steps.length&&(d.tier!=='scene'||d.steps.every(st=>sceneRoutable(st.id)))&&!d.steps.every(step=>gsceneCaps.some(cap=>cap.id===step.id))){await routeActivate({set:d.steps,name:d.name,tier:d.tier});const goal=d.name+'：'+d.contract+'；验收：'+d.accept;if(d.tier!=='scene'&&views[d.tier]?.setGoal)views[d.tier].setGoal(goal);else if(d.tier==='scene')change(()=>{recipe.goal=goal;});return true;}
  setWorkshopStep?.("compose");tabs.set(d.tier);const generic=d.tier==='scene'&&d.steps.length&&d.steps.every(step=>gsceneCaps.some(cap=>cap.id===step.id));
  if(generic&&!views.gscene){status('请先选择书店镇等通用场景，再加入材质组合。');return false;}
  if(d.tier!=='scene'){for(let i=0;i<100&&!views[d.tier];i++)await new Promise(r=>setTimeout(r,50));if(!views[d.tier]){status('工坊尚未加载，请重试。');return false;}}
  dropSet(d.tier,{set:d.steps,name:d.name});const goal=d.name+'：'+d.contract+'；验收：'+d.accept;
  if(generic)views.gscene.setGoal(goal);else if(d.tier!=='scene')views[d.tier].setGoal(goal);else change(()=>{recipe.goal=goal;});return true;
 },
 getUsage:entry=>({code:CAPABILITIES.filter(c=>c.code&&c.sourceVideos?.some(id=>entry.provenance?.records?.some(e=>e.id===id))).map(c=>({id:c.id,name:c.name,present:recipe.nodes.some(n=>n.id===c.id),exp:experienceFor(c.id)})),present:recipe.nodes.some(n=>n.id===entry.id),adapters:CAPABILITIES.filter(c=>!c.scanned&&recipe.nodes.some(n=>n.id===c.id)&&c.provenance?.records.some(r=>entry.provenance.records.some(e=>e.id!=='无帖子ID'&&e.id===r.id)))}),
 onAddCapability:entry=>{registerScannedCapabilities(CAPABILITIES,[entry]);learning.showScene();if(sceneRoutable(entry.id))return routeActivate({id:entry.id,name:entry.name,tier:'scene'});tabs?.set('scene');change(()=>{if(!recipe.nodes.some(n=>n.id===entry.id))insertCapability(entry);selected=entry.id;});toast('从学习工坊加入：'+entry.name+'（执行适配待接入，只放进配方，未修改场景）','warn',3600);},
 onLocateCapability:id=>{selected=id;render();status('已定位当前场景节点，原配方和参数已保留。');},
 onAddCode:id=>{const cap=CAPABILITIES.find(c=>c.id===id);if(!cap)return toast('能力库里没有「'+id+'」','bad',3200);learning.showScene();if(sceneRoutable(id))return routeActivate({id,name:cap.name,tier:'scene'});tabs?.set('scene');change(()=>{if(!recipe.nodes.some(n=>n.id===id))insertCapability(cap);selected=id;});toast('从学习工坊加入能力代码：'+cap.name+'。点「⚙ 生成候选」在场景副本上执行。','ok');}
});

// 系统工坊：三个工坊（球系统 / 场景 / 物件）共用左栏能力库和一个实景窗口；学习工坊单独
const openSource=id=>learning.openSource(id);
const SCENE_EXEC=c=>['editor','live','code'].includes(c.mode);
const sceneClips=c=>[...new Set([...(c.sourceVideos||[]),...(c.provenance?.records||[]).map(r=>r.id)].map(String).filter(id=>/^\d{16,20}$/.test(id)))];
let tabs=null,planetCaps=[],objectCaps=[],gsceneCaps=[],battleCaps=[],mountainCaps=[],fxCaps=[],apostlesCaps=[],lightlifeCaps=[],reliefCaps=[],buildingCaps=[],currentSceneLabel='';const views={};
const BATTLE_SCENE_IDS=new Set(FOCUS_LAYERS.battle.scenes);const MOUNTAIN_SCENE_IDS=new Set(FOCUS_LAYERS.mountain.scenes);const BUILDING_SCENE_IDS=new Set(BUILDING_SCENES);
const sidebar=mountCapabilitySidebar($('capability-sidebar'),{sceneLayers:LAYERS,getTier:()=>tabs?.tier||initialTier||'scene',
 sources:{scene:()=>[...CAPABILITIES.filter(SCENE_EXEC).map(c=>({id:c.id,name:c.name,description:c.description,group:classifyCapability(c)[0],clips:sceneClips(c),modules:(c.provenance?.modules||[]).map(m=>m.path)})),...gsceneCaps.map(c=>({...c,id:c.id,name:c.name+'（通用场景）',description:c.does,group:c.domain==='atmosphere'?'light':'world'})),...battleCaps.map(c=>({...c,name:c.name+'（战役）',description:c.does,group:'combat',domain:'battle'})),...mountainCaps.map(c=>({...c,name:c.name+'（山形）',description:c.does,group:'terrain',domain:'mountain'})),...fxCaps.map(c=>({...c,name:c.name+'（表现层）',description:c.does,group:{campaign:'combat',camera:'world','water-effects':'water','ui-decoration':'effects',tools:'foundation'}[c.line]||'world',domain:'fx'})),...lightlifeCaps.map(c=>({...c,name:c.name+'（光影与生命）',description:c.does,group:'light',domain:'lightlife'})),...apostlesCaps.map(c=>({...c,name:c.name+'（十二门徒地形）',description:c.does,group:'terrain',domain:'apostles-terrain'})),...reliefCaps.map(c=>({...c,name:c.name+'（地貌管线）',description:c.does,group:'terrain',domain:'relief'})),...buildingCaps.map(c=>({...c,name:c.name+'（建筑）',description:c.does,group:'building',domain:'building'}))],
  planet:()=>planetCaps,object:()=>objectCaps},
 onOpen:item=>{setWorkshopStep?.("compose");if(item.tier==='scene'){if(item.node)renderNodeDetail($('inspector'),item.node,{openSource});else{const n=recipe.nodes.find(x=>x.id===item.id);if(n){selected=n.id;render();}else status(item.name+'：双击或拖进中间的场景管线。');}}else views[item.tier]?.showDetail(item.node||{id:item.id,exec:'code',title:item.name,text:item.desc,date:'',code:[item.id]});},
 onActivate:d=>routeActivate(d),
 // 扫描能力库：新封装的能力代码登记成场景管线可执行节点
 onScan:codeCaps=>{try{registerCodeCapabilities(CAPABILITIES,codeCaps);codeLibraryError='';}catch(e){status('能力代码登记失败：'+e.message);}}});
mountReacodeShelf($('capability-sidebar'),{layers:LAYERS});
function dropSet(tier,d){if(tier==='scene'&&d.set.length&&d.set.every(it=>lightlifeCaps.some(c=>c.id===it.id))){if(!views.lightlife)return status('先连上游戏并选一个场景，再加入光影与生命组合。');return views.lightlife.addSet(d.set,d.name);}if(tier==='scene'&&d.set.length&&d.set.every(it=>buildingCaps.some(c=>c.id===it.id))){if(!views.building)return status('先在「当前场景」里选高山圣城或水晶城，再加入建筑组合。');return views.building.addSet(d.set,d.name);}if(tier==='scene'&&d.set.length&&d.set.every(it=>reliefCaps.some(c=>c.id===it.id))){if(!views.relief)return status('地貌管线面板还在加载，稍等再加。');return views.relief.addSet(d.set,d.name);}if(tier==='scene'&&d.set.length&&d.set.every(it=>apostlesCaps.some(c=>c.id===it.id))){if(!views.apostlesTerrain)return status('先在「当前场景」里选十二门徒，再加入十二门徒地形组合。');return views.apostlesTerrain.addSet(d.set,d.name);}if(tier==='scene'&&d.set.length&&d.set.every(it=>mountainCaps.some(c=>c.id===it.id))){if(!views.mountain)return status('先在「当前场景」里选高山圣城，再加入山形组合。');return views.mountain.addSet(d.set,d.name);}if(tier==='scene'&&d.set.length&&d.set.every(it=>gsceneCaps.some(c=>c.id===it.id))){if(!views.gscene)return status('请先选择书店镇等通用插件场景，再加入材质组合。');return views.gscene.addSet(d.set,d.name);}if(tier==='scene'&&d.set.length&&d.set.every(it=>fxCaps.some(c=>c.id===it.id))){if(!views.fx)return status('先在「当前场景」里选一个可交战场景，再加入表现层组合。');return views.fx.addSet(d.set,d.name);}if(tier==='scene'&&d.set.length&&d.set.every(it=>battleCaps.some(c=>c.id===it.id))){if(!views.battle)return status('请先在「当前场景」里选一个支持战役的场景（十二门徒 / 苔庭 / 高山圣城 / 书店镇）。');return views.battle.addSet(d.set,d.name);}if(tier!=='scene')return views[tier]?.addSet(d.set,d.name);let n=0;const skip=[];for(const it of d.set){const c=CAPABILITIES.find(x=>x.id===it.id);if(c&&SCENE_EXEC(c)){dropInto('scene',it.id);n++;}else skip.push(it.id);}status('能力集合「'+d.name+'」：加入 '+n+' 个节点'+(skip.length?'；跳过 '+skip.length+' 个':'')+'。');}
function dropInto(tier,id){if(tier==='scene'&&lightlifeCaps.some(c=>c.id===id)){if(!views.lightlife)return status('先连上游戏并选一个场景，光影与生命管线会出现在场景管线页。');return views.lightlife.add(id);}if(tier==='scene'&&buildingCaps.some(c=>c.id===id)){if(!views.building)return status('先在「当前场景」里选高山圣城或水晶城，再把建筑能力加入建筑管线。');return views.building.add(id);}if(tier==='scene'&&reliefCaps.some(c=>c.id===id)){if(!views.relief)return status('地貌管线面板还在加载，稍等再加。');return views.relief.add(id);}if(tier==='scene'&&apostlesCaps.some(c=>c.id===id)){if(!views.apostlesTerrain)return status('先在「当前场景」里选十二门徒，再把十二门徒地形能力（软坡 / 库地形色）加入它的管线。');return views.apostlesTerrain.add(id);}if(tier==='scene'&&mountainCaps.some(c=>c.id===id)){if(!views.mountain)return status('先在「当前场景」里选高山圣城，再把山形能力加入它的山形管线。');return views.mountain.add(id);}if(tier==='scene'&&battleCaps.some(c=>c.id===id)){if(!views.battle)return status('先在「当前场景」里选一个支持战役的场景（十二门徒 / 苔庭 / 高山圣城 / 书店镇）。');return views.battle.add(id);}if(tier==='scene'&&fxCaps.some(c=>c.id===id)){if(!views.fx)return status('先在「当前场景」里选一个可交战场景（十二门徒 / 苔庭 / 高山圣城 / 书店镇），再把表现层能力加入它的管线。');return views.fx.add(id);}if(tier==='scene'&&gsceneCaps.some(c=>c.id===id)){if(!views.gscene)return status('先在「当前场景」里选一个通用插件场景（例如书店镇），再把这个能力拖进它的场景管线。');return views.gscene.add(id);}if(tier==='scene'){const c=CAPABILITIES.find(x=>x.id===id);if(!c||!SCENE_EXEC(c))return status('这个能力还不能在场景管线里执行。');change(()=>{if(!recipe.nodes.some(n=>n.id===id))insertCapability(c);else recipe.nodes.find(n=>n.id===id).enabled=true;selected=id;});status('已加入场景管线：'+c.name);}else views[tier]?.add(id);}
// R4–R6 全能路由：侧栏的拖放 / 双击 / ＋加入 都走这里——跨层自动切工坊，场景子层（战役 / 山形 / 表现层）自动切直达页签并等它挂载，结果用浮动提示回报
const SUB_LISTS=()=>[gsceneCaps,battleCaps,mountainCaps,fxCaps,lightlifeCaps,apostlesCaps,reliefCaps,buildingCaps];
const sceneRoutable=id=>{const c=CAPABILITIES.find(x=>x.id===id);return (!!c&&SCENE_EXEC(c))||SUB_LISTS().some(l=>l.some(x=>x.id===id));};
const FOCUS_OF={battle:()=>battleCaps,mountain:()=>mountainCaps,fx:()=>fxCaps};
const focusFor=ids=>{for(const [k,l] of Object.entries(FOCUS_OF)){const caps=l();if(ids.length&&ids.every(id=>caps.some(c=>c.id===id)))return k;}return null;};
const TIER_CN={planet:'球系统',scene:'场景',object:'物件'};
const waitFor=async(ok,ms)=>{const end=Date.now()+ms;while(Date.now()<end&&!ok())await new Promise(r=>setTimeout(r,60));return ok();};
// 子管线的「家」：当前场景跑不了这类能力（建筑 / 十二门徒地形 / 通用场景 / 光影与生命）就自动切到能跑的场景，等子管线挂载后再加入
const SCENE_HOME={building:{caps:()=>buildingCaps,scenes:BUILDING_SCENES,name:'建筑'},apostlesTerrain:{caps:()=>apostlesCaps,scenes:['apostles'],name:'十二门徒地形'},gscene:{caps:()=>gsceneCaps,scenes:null,name:'通用场景'},lightlife:{caps:()=>lightlifeCaps,scenes:null,name:'光影与生命'}};
async function ensureSceneHome(ids){
  for(const [key,h] of Object.entries(SCENE_HOME)){const caps=h.caps();if(!(ids.length&&ids.every(id=>caps.some(c=>c.id===id))))continue;
    const sel=$('scene'),cur=window.__tmCurrentScene,home=s=>h.scenes?h.scenes.includes(s):s!=='morris-lake';if(views[key]&&home(cur))return true;   // 莫西斯湖是体素场景、没有 REA 根对象：通用子管线（光影与生命 / 通用场景）挂在上面也跑不了，要切走
    if(!(connected&&sel.options.length>1)){toast('「'+h.name+'」能力已排队：游戏连上后自动切到能跑的场景再加入…','ok',3000);if(!await waitFor(()=>connected&&sel.options.length>1,120000)){toast('游戏两分钟还没连上，「'+h.name+'」能力没加入；连上后再点一次「＋ 加入」','warn',4200);return false;}}
    const opts=[...sel.options].map(o=>o.value),ok=s=>s&&s!=='morris-lake'&&opts.includes(s);
    const target=h.scenes?(h.scenes.includes(cur)?cur:h.scenes.find(ok)):(ok(cur)?cur:opts.find(ok));
    if(target&&target!==cur){$('status').textContent='切换场景中…';sel.value=target;sel.dispatchEvent(new Event('change'));toast('「'+h.name+'」能力在「'+(sel.selectedOptions[0]?.textContent||target)+'」上跑：已自动切过去，子管线挂载中…','ok',2600);}
      // 选择框一改 __tmCurrentScene 就变了，但游戏里的场景要等 scenes.focus 返回（状态变成「实景切到」）才真正就绪
      if(target&&target!==cur){await waitFor(()=>/^(实景切到|切换场景失败)/.test($('status').textContent),45000);if(/^切换场景失败/.test($('status').textContent)){toast($('status').textContent+'：「'+h.name+'」能力这次没加入','bad',4200);return false;}}
    if(!await waitFor(()=>!!views[key]&&home(window.__tmCurrentScene),45000)){toast('「'+h.name+'」子管线没挂上（场景 '+(window.__tmCurrentScene||'?')+'），这次没加入；等场景加载完再点一次','warn',4200);return false;}return true;}
  return true;
}
// 加入操作排队串行：连续点 / 拖好几个要不同场景的能力时，不再互相抢着切场景（之前后一个会把前一个的场景切走，前一个静默丢失）
let routeChain=Promise.resolve();
function routeActivate(d){const run=routeChain.then(()=>routeActivateNow(d)).catch(e=>{console.error(e);toast('加入「'+(d.name||d.id)+'」失败：'+e.message,'bad',4200);});routeChain=run;return run;}
async function routeActivateNow(d){
  setWorkshopStep?.("compose");
  const ids=d.set?d.set.map(x=>x.id):[d.id];
  let target=d.tier||d.into||'scene';
  if(target!=='scene'&&!d.set&&sceneRoutable(d.id))target='scene';
  let before=$('status').textContent;
  if(tabs&&target!==tabs.tier){tabs.set(target);toast('跨层能力：已切到「'+TIER_CN[target]+'管线」','ok',2200);if(target!=='scene')await waitFor(()=>!!views[target],5000);}
  if(tabs&&target==='scene'){
    const f=focusFor(ids);
    if(f&&tabs.focus!==f){tabs.set(f);toast('已切到「'+({battle:'战役',mountain:'山形',fx:'表现层'})[f]+'管线」直达页，自动选可运行的场景…','ok',2400);await waitFor(()=>!!views[f],8000);}
    else if(!f&&tabs.focus){tabs.set('scene');}
  }
  if(target==='scene'&&await ensureSceneHome(ids)===false)return;
  before=$('status').textContent;
  if(d.set)dropSet(target,d);else dropInto(target,d.id);
  const after=$('status').textContent,changed=after&&after!==before;
  toast(changed?after:('已加入「'+(d.name||d.id)+'」→ '+TIER_CN[target]+'管线'),changed?toneOf(after):'ok');
  const region=document.querySelector('.pipe-region');
  if(region&&(!changed||toneOf(after)==='ok')){region.classList.remove('magnet-landed');void region.offsetWidth;region.classList.add('magnet-landed');if(region.getBoundingClientRect().top<0||region.getBoundingClientRect().top>innerHeight*.6)region.scrollIntoView({behavior:'smooth',block:'start'});}
}
// r63 实践检验：能力树里的可执行能力，在系统工坊走「＋ 加入管线」同一条路由（跨层切工坊、自动切场景、等子管线挂载），
// 再单独执行一次（改造 Worker 生成候选 + 验证 Worker 验证 + 实景预览），随后放弃候选让场景回原样。tests/capability-practice-browser.mjs 逐个调用
const PRACTICE_VIEW=[['gscene',()=>gsceneCaps],['battle',()=>battleCaps],['mountain',()=>mountainCaps],['fx',()=>fxCaps],['lightlife',()=>lightlifeCaps],['apostlesTerrain',()=>apostlesCaps],['relief',()=>reliefCaps],['building',()=>buildingCaps],['planet',()=>planetCaps],['object',()=>objectCaps]];
// 登记整链：山形擂台各代 + 高山圣城山体 v2（mountain.anchor 只在「保护带放开轨道 → 锚定 → 隆起…着色」整链里用，stepParams = 随代码发布的默认参数）
const PRACTICE_CHAINS={mountain:()=>Promise.all([import('../system-workshop/mountain/arena.js?v=arena-r28').then(m=>m.ARENA_GENERATIONS),
  import('../world/rea/mountainV2Recipe.js').then(m=>{const r=m.v2Recipe();return[{id:'citadel.mountain.v2',label:'高山圣城山体 v2：建筑锚定 + 山适配建筑',steps:r.map(s=>s.id),stepParams:Object.fromEntries(r.map(s=>[s.id,s.params])),
    ruleExempt:'圣城 v2 整链含台地 / 栈道（断层墙 = 竖崖、台面 = 平台），与擂台台地分支同口径豁免竖崖占比与山坡/方台。'}];}).catch(()=>[])]).then(([a,b])=>[...a,...b])};
// 子管线在当前场景没有作用对象时，实践检验换到这些场景再试（实测：小动物要可走地面，书店镇 / 苔庭没有，圣城 / 十二门徒有）
const PRACTICE_SCENES={lightlife:['citadel','apostles']};
async function practiceCapability(id,{hold=false}={}){
  const release=fn=>{if(hold){window.__tmPracticeRelease=async()=>{window.__tmPracticeRelease=null;try{await fn();}catch{}};}else return fn().catch(()=>{});};
  const t0=performance.now(),done=(pass,detail,extra={})=>({id,pass,detail:String(detail).slice(0,300),ms:Math.round(performance.now()-t0),scene:window.__tmCurrentScene||null,...extra});
  const sceneCap=CAPABILITIES.find(c=>c.id===id&&SCENE_EXEC(c)),hit=sceneCap?null:PRACTICE_VIEW.find(([,l])=>l().some(c=>c.id===id));
  if(!sceneCap&&!hit)return done(false,'系统工坊里没有这个可执行能力（左栏能力表里找不到 id）',{stage:'lookup'});
  const cap=sceneCap||hit[1]().find(c=>c.id===id),tier=hit&&['planet','object'].includes(hit[0])?hit[0]:'scene';
  try{await routeActivateNow({id,name:cap.name,tier});}catch(e){return done(false,'加入管线失败：'+e.message,{stage:'route'});}
  const stepOf=c=>(c?.report||[]).find(r=>r.id===id),verdict=(c,where)=>{const vs=c?.verification?.status,st=stepOf(c);const bad=vs==='fail'||(st&&/error|fail/.test(String(st.status)));
    return done(!bad,'执行 + 验证 '+(vs||'?')+(st?' · 本步 '+st.status+(st.error?'：'+st.error:''):'')+' · '+(c?.verification?.summary||''),{stage:'run',verification:vs||null,step:st?.status||null,pipeline:where,...(bad?{failed:(c?.verification?.checks||[]).filter(k=>k.status==='fail').map(k=>(k.name||k.label||k.id)+'：'+String(k.detail||'').slice(0,140))}:{})});};
  if(hit){const key=hit[0];if(!await waitFor(()=>!!views[key],20000))return done(false,'「'+key+'」子管线没挂载（场景 '+(window.__tmCurrentScene||'?')+'）',{stage:'mount'});
    const v=views[key];if(v.pipeline&&!v.pipeline.nodes?.some(n=>n.id===id))v.add?.(id,{},{quiet:true});
    const node=v.pipeline?.nodes?.find(n=>n.id===id);
    if(v.pipeline&&!node)return done(false,'没落进「'+key+'」管线：'+$('status').textContent,{stage:'route'});if(node?.pending)return done(false,'落进管线但是待完成节点（没有执行适配）',{stage:'route'});
    // requires 前置能力一并带上（按依赖序），和用户在管线里先放前置能力再执行等价
    const list=hit[1](),order=[],walk=x=>{if(order.includes(x))return;const c=list.find(y=>y.id===x);for(const r of c?.requires||[])walk(r);order.push(x);};walk(id);
    const steps=order.map(x=>({id:x,params:(v.pipeline?.nodes?.find(n=>n.id===x)?.params)||{}}));
    let c;try{c=await v.agent.generate({steps,goal:'实践检验：'+cap.name});}catch(e){return done(false,'执行失败：'+e.message,{stage:'run',pipeline:key});}
    let out=verdict(c,key);
    // 单独（+前置）跑验证不过时，按验证给的诊断补能力（失败检查项的 blame 列表，如「竖崖占比」→ 岩屑坡）再跑一次——和用户看完验证结果后的做法一致；通过记为「按诊断补齐后通过」
    if(!out.pass&&c?.verification?.checks){const fix=c.verification.checks.filter(k=>k.status==='fail').flatMap(k=>k.blame||[]).filter(x=>list.some(y=>y.id===x));
      if(fix.some(x=>!order.includes(x))){const full=[],add=x=>{if(full.includes(x))return;const y=list.find(z=>z.id===x);for(const r of y?.requires||[])add(r);full.push(x);};for(const y of list)if(order.includes(y.id)||fix.includes(y.id))add(y.id);
        try{await v.agent.discard();const c2=await v.agent.generate({steps:full.map(x=>({id:x,params:(v.pipeline?.nodes?.find(n=>n.id===x)?.params)||{}})),goal:'实践检验（按诊断补齐）：'+cap.name});const o2=verdict(c2,key);
          out=o2.pass?{...o2,context:'with-fix',chain:full,detail:('单独执行验证不过；按验证诊断补上 '+fix.filter(x=>!order.includes(x)).join('、')+' 后 '+full.length+' 步：'+o2.detail).slice(0,300)}:{...out,fixChain:full,fixDetail:o2.detail.slice(0,200)};}catch(e){out.fixDetail='补齐后执行失败：'+e.message;}}}
    // 还不过：按这一层擂台登记的整条管线（世代 steps，如山形 g2：保护→隆起→侵蚀→连绵→岩屑坡→着色）跑——链式生产的中间链节单跑是半成品（auto-assemble 同理）；通过记为「按登记整链通过」
    if(!out.pass&&PRACTICE_CHAINS[key]){try{const gens=(await PRACTICE_CHAINS[key]()).filter(g=>g.steps.includes(id)&&g.steps.every(x=>list.some(y=>y.id===x))).sort((a,b)=>(!!a.branch-!!b.branch)||a.steps.length-b.steps.length),g=gens[0];
      if(g){await v.agent.discard().catch(()=>{});const c3=await v.agent.generate({steps:g.steps.map(x=>({id:x,params:(g.stepParams?.[x]&&Object.fromEntries(Object.entries(g.stepParams[x]).filter(([k])=>k in(list.find(y=>y.id===x)?.params||{}))))||(v.pipeline?.nodes?.find(n=>n.id===x)?.params)||{}})),goal:'实践检验（登记整链 '+g.id+'）：'+cap.name});const o3=verdict(c3,key);
        const ex=!o3.pass&&g.ruleExempt&&o3.stage==='run'&&o3.step&&!/error|fail/.test(o3.step)&&(o3.failed||[]).length&&o3.failed.every(f=>(g.steps.includes('mountain.terrace')?/^(竖崖|山坡而非方台)/:/^竖崖/).test(f));
        out=o3.pass?{...o3,context:'with-chain',chain:g.steps,detail:('单独执行验证不过；按擂台登记整链「'+g.label+'」'+g.steps.length+' 步：'+o3.detail).slice(0,300)}:ex?{...o3,pass:true,context:'exempt',chain:g.steps,exempt:g.ruleExempt.slice(0,160),detail:('按登记整链「'+g.label+'」'+g.steps.length+' 步执行成功；不过的只有'+o3.failed.map(f=>f.split('：')[0]).join('、')+'——台地整链（断层墙 = 竖崖、台面 = 平台）登记为擂台豁免（'+g.ruleExempt.slice(0,60)+'…）：'+o3.detail).slice(0,300)}:{...out,chainTried:g.id,chainDetail:o3.detail.slice(0,200),...(g.ruleExempt?{exempt:g.ruleExempt.slice(0,160)}:{})};}}catch(e){out.chainDetail='整链执行失败：'+e.message;}}
    // 本场景没有作用对象（no-target，如书店镇全是建筑格、没有可走地面）：换到登记的有目标场景再跑一次，本步 applied 才记「目标场景通过」
    if(out.step==='no-target'&&PRACTICE_SCENES[key]){for(const sc of PRACTICE_SCENES[key].filter(x=>x!==window.__tmCurrentScene)){const sel=$('scene');if(![...sel.options].some(o=>o.value===sc))continue;
      try{await v.agent.discard().catch(()=>{});sel.value=sc;sel.dispatchEvent(new Event('change'));await waitFor(()=>/^(实景切到|切换场景失败)/.test($('status').textContent)&&window.__tmCurrentScene===sc,90000);
        if(window.__tmCurrentScene!==sc||!await waitFor(()=>!!views[key],20000))continue;const v2=views[key];if(v2.pipeline&&!v2.pipeline.nodes?.some(n=>n.id===id))v2.add?.(id,{},{quiet:true});
        const c4=await v2.agent.generate({steps:order.map(x=>({id:x,params:(v2.pipeline?.nodes?.find(n=>n.id===x)?.params)||{}})),goal:'实践检验（换到 '+sc+'）：'+cap.name}),o4=verdict(c4,key);
        if(o4.pass&&o4.step==='applied'){await release(()=>v2.agent.discard());return {...o4,context:'with-target',target:sc,detail:('原场景没有作用对象；换到'+sc+'执行：'+o4.detail).slice(0,300)};}
        out.targetTried=sc;out.targetDetail=o4.detail.slice(0,200);await v2.agent.discard().catch(()=>{});}catch(e){out.targetDetail='换场景执行失败：'+e.message;}}}
    await release(()=>views[key]?.agent.discard());return out;}
  // 体素改造 Worker 只在莫西斯湖上执行（orchestrator 的执行适配器约束）：代码能力先切到莫西斯湖
  if(sceneCap.code&&window.__tmCurrentScene!=='morris-lake'){const sel=$('scene');if(![...sel.options].some(o=>o.value==='morris-lake'))return done(false,'场景列表里没有莫西斯湖，体素能力无处执行',{stage:'scene'});
    sel.value='morris-lake';sel.dispatchEvent(new Event('change'));await waitFor(()=>/^(实景切到|切换场景失败)/.test($('status').textContent),60000);if(window.__tmCurrentScene!=='morris-lake')return done(false,'切到莫西斯湖失败：'+$('status').textContent,{stage:'scene'});
    if(!recipe.nodes.some(n=>n.id===id))dropInto('scene',id);}
  const node=recipe.nodes.find(n=>n.id===id);if(!node)return done(false,'没落进场景管线：'+$('status').textContent,{stage:'route'});
  if(sceneCap.code){const order=[],walk=x=>{if(order.includes(x))return;const c=CAPABILITIES.find(y=>y.id===x);for(const r of c?.requires||[])walk(r);order.push(x);};walk(id);let c;try{c=await agentPanel.agent.generate({steps:order.map(x=>({id:x,params:recipe.nodes.find(n=>n.id===x)?.params||{}})),goal:'实践检验：'+cap.name});}catch(e){return done(false,'执行失败：'+e.message,{stage:'run',pipeline:'scene'});}let out=verdict(c,'scene');
    // 莫西斯湖可编辑范围里没有作用对象（no-target）：换到登记的专用目标场景再跑一次（practice-targets.js），本步 applied 且体素真变才记「目标场景通过」
    if(out.step==='no-target'){const {practiceTarget}=await import('./agent/practice-targets.js?v=pt-r1'),tg=await practiceTarget(id);
      if(tg){try{await agentPanel.agent.discard();const c2=await agentPanel.agent.generate({steps:order.map(x=>({id:x,params:recipe.nodes.find(n=>n.id===x)?.params||{}})),goal:'实践检验（'+tg.label+'）：'+cap.name,base:tg});
        const o2=verdict(c2,'scene'),changed=c2.data!==tg.data;
        out=o2.pass&&o2.step==='applied'&&changed?{...o2,context:'with-target',target:tg.scene,detail:('莫西斯湖里没有作用对象；在'+tg.label+'上执行：'+o2.detail).slice(0,300)}:{...out,targetTried:tg.scene,targetDetail:(o2.step!=='applied'?'目标场景本步 '+o2.step+'：':changed?'':'目标场景体素没变：')+o2.detail.slice(0,200),...(o2.pass?{}:{targetFailed:o2.failed})};
      }catch(e){out.targetDetail='目标场景执行失败：'+e.message;}}}
    await release(()=>agentPanel.agent.discard());return out;}
  // 编辑器 / 实时能力：没有改造 Worker，按「应用实时能力」把含这个节点的配方送进游戏，游戏回执即为执行成功
  try{const r=await request('apply',recipe);return done(!!r,'应用实时能力：游戏已回执',{stage:'run',pipeline:'scene-live'});}catch(e){return done(false,'应用实时能力失败：'+e.message,{stage:'run',pipeline:'scene-live'});}
}
window.__tmPractice=(id,opt)=>routeChain=routeChain.then(()=>practiceCapability(id,opt)).catch(e=>({id,pass:false,detail:'异常：'+e.message,stage:'exception'}));
window.__tmPracticeReady=()=>connected;
// P3b 实景擂台（tests/registry-live-arena-browser.mjs 逐个调用）：体素代码能力在莫西斯湖（没作用对象时在登记的目标场景）上真生成候选，
// 之后只用不带 focus 的 cap.preview / cap.show 切换「改前 / 改后 / 游戏原样」——镜头不再动、取景高亮清掉，像素差只来自能力本身；最后放弃候选回原样
const arena={};
window.__tmArena={
  async prepare(id){
    const cap=CAPABILITIES.find(c=>c.id===id&&SCENE_EXEC(c));if(!cap?.code)return{ok:false,detail:'不是场景管线里的体素代码能力'};
    await routeActivateNow({id,name:cap.name,tier:'scene'});
    if(window.__tmCurrentScene!=='morris-lake'){const sel=$('scene');sel.value='morris-lake';sel.dispatchEvent(new Event('change'));await waitFor(()=>/^(实景切到|切换场景失败)/.test($('status').textContent)&&window.__tmCurrentScene==='morris-lake',60000);}
    if(window.__tmCurrentScene!=='morris-lake')return{ok:false,detail:'切到莫西斯湖失败：'+$('status').textContent};
    if(!recipe.nodes.some(n=>n.id===id))dropInto('scene',id);if(!recipe.nodes.some(n=>n.id===id))return{ok:false,detail:'没落进场景管线：'+$('status').textContent};
    const order=[],walk=x=>{if(order.includes(x))return;const c=CAPABILITIES.find(y=>y.id===x);for(const r of c?.requires||[])walk(r);order.push(x);};walk(id);
    Object.assign(arena,{id,order,tg:null,cand:null,lake:(await request('cap.state')).data});return{ok:true,order};
  },
  // fallback = 莫西斯湖上没有作用对象（本步 no-target，或显示层计数为 0）时改用的实践目标场景（town / river / loop，与 node 实算记录的场景同一套）
  async apply(fallback){
    const {id,order}=arena,steps=order.map(x=>({id:x,params:recipe.nodes.find(n=>n.id===x)?.params||{}}));
    const stepOf=k=>(k?.report||[]).find(r=>r.id===id),empty=k=>{const st=stepOf(k);if(st?.status==='no-target')return true;const ls=k?.preview?.layers||[];return st?.status==='layer'&&ls.length>0&&ls.every(l=>!l.count);};
    let c=await agentPanel.agent.generate({steps,goal:'实景擂台：'+id});
    if(empty(c)){const pt=await import('./agent/practice-targets.js?v=pt-r1');let tg=await pt.practiceTarget(id);
      if(!tg&&fallback&&pt.PRACTICE_TARGET_SCENES[fallback]){const {world,encode}=await pt.PRACTICE_TARGET_SCENES[fallback].build();tg={scene:fallback,label:pt.PRACTICE_TARGET_SCENES[fallback].label,data:encode(),allowed:new Array(world.grid.cells.length).fill(1)};}
      if(tg){await agentPanel.agent.discard();c=await agentPanel.agent.generate({steps,goal:'实景擂台（'+tg.label+'）：'+id,base:tg});arena.tg=tg;}}
    arena.cand=c;await request('cap.highlight',{cells:[]});const st=stepOf(c),base=arena.tg?arena.tg.data:arena.lake;
    return{step:st?.status||null,applied:st?.applied?.length||0,error:st?.error||null,verification:c.verification?.status||null,
      failed:(c.verification?.checks||[]).filter(k=>k.status==='fail').map(k=>(k.name||k.id)+'：'+String(k.detail||'').slice(0,120)),
      layers:c.layers||[],layerCounts:c.preview?.layers||[],voxelsChanged:c.data!==base,changedCells:c.verification?.changedCells?.length||0,target:arena.tg?.scene||null};
  },
  // base = 能力作用前（莫西斯湖原样或目标场景）；cand = 候选；lake = 游戏原样（放弃后应回到的样子）
  async show(which){const c=arena.cand;if(!c)throw Error('没有候选');
    if(which==='lake')return request('cap.show',{which:'baseline'});
    return request('cap.preview',which==='base'?{data:arena.tg?arena.tg.data:arena.lake,layers:[],focus:[]}:{data:c.data,layers:c.layers||[],focus:[]});},
  // 收尾② 换视角擂台：只动镜头——planet = 游戏自带星球镜头（camera.planet，yaw/pitch/distance）；layers = 对准显示层物体包围盒（cap.frameLayers）
  async camera(spec){if(spec?.planet)return request('camera.planet',spec.planet);if(spec?.layers)return request('cap.frameLayers');if(spec?.reset)return request('open');return{skipped:true};},
  async revert(){await agentPanel.agent.discard();arena.cand=null;const st=await request('cap.state');return{dataBack:st.data===arena.lake,previewing:!!st.previewing};},
};
// 磁吸落点原来只盖 .pipe-region——它在游戏画面下面（约 1270px），页面没滚下去时磁吸层被摆到视口外，松手落空：
// 「有时能拖进、有时拖不进」就是这个。现在拖动一开始就把磁吸层铺满主栏当前可见的部分（游戏画面 + 管线区），滚动时跟着走
function fitMagnet(){const m=document.getElementById('cap-magnet');if(!m||!m.classList.contains('on'))return;const main=document.querySelector('#system-workshop:not([hidden]) .sys-main');if(!main)return;
  const r=main.getBoundingClientRect(),top=Math.max(r.top,58)+8,bottom=Math.min(r.bottom,innerHeight)-8,left=r.left+8,right=Math.min(r.right,innerWidth)-8;
  if(bottom-top<120)return;Object.assign(m.style,{left:left+'px',top:top+'px',width:(right-left)+'px',height:(bottom-top)+'px'});}
document.addEventListener('dragstart',()=>{requestAnimationFrame(()=>requestAnimationFrame(fitMagnet));},true);
// 拖动过程中 rAF 可能被节流：每次 drag 事件也贴一次（只改样式，开销很小），快速甩过去也能接住
document.addEventListener('drag',()=>{if(window.__tmDrag)fitMagnet();},true);
addEventListener('scroll',()=>{if(window.__tmDrag)fitMagnet();},{capture:true,passive:true});
addEventListener('resize',fitMagnet);
let lastDrop=null;
makeDropZone($('pipeline'),{tier:'scene',canAccept:d=>{if(!d.id)return false;if(!d.set&&!Array.isArray(d.set))lastDrop=d;return d.tier&&d.tier!=='scene'?true:sceneRoutable(d.id);},accept:id=>routeActivate(lastDrop?.id===id?{...lastDrop,via:'drop'}:{id,tier:'scene',via:'drop'}),onReject:m=>status(m),onSet:r=>status('能力集合「'+r.name+'」：加入 '+r.added+' 个可执行节点'+(r.skipped.length?'；'+r.skipped.length+' 个还没做好（'+r.skipped.slice(0,4).join('、')+(r.skipped.length>4?' 等':'')+'），先跑做好的':'')+'。')});
const {describePlanetCapabilities}=await import('../system-workshop/planet/capabilities.js?v=contract-r3');
const {describeObjectCapabilities}=await import('../system-workshop/object/capabilities.js?v=contract-r2');
planetCaps=describePlanetCapabilities();objectCaps=describeObjectCapabilities();gsceneCaps=(await import('../system-workshop/gscene/capabilities.js?v=contract-r2')).describeGsceneCapabilities();battleCaps=(await import('../system-workshop/battle/capabilities.js?v=contract-r2')).describeBattleCapabilities();mountainCaps=(await import('../system-workshop/mountain/capabilities.js?v=mountain-r27')).describeMountainCapabilities();fxCaps=(await import('../system-workshop/fx/capabilities.js?v=fx-meta-r1')).describeFxCapabilities();apostlesCaps=(await import('../system-workshop/apostles-terrain/capabilities.js?v=contract-r2')).describeApostlesTerrainCapabilities();try{lightlifeCaps=(await import('../system-workshop/lightlife/capabilities.js?v=light-r66')).describeLightLifeCapabilities();}catch(e){console.warn('光影与生命能力库载入失败',e);}try{reliefCaps=(await import('../system-workshop/relief/capabilities.js?v=relief-r2')).describeReliefCapabilities();}catch(e){status('地貌管线能力登记失败：'+e.message);}buildingCaps=(await import('../system-workshop/building/capabilities.js?v=building-r2')).describeBuildingCapabilities();sidebar.render();mountAssemble();
// R51–R53 / R60 按目标自动拼管线 · 能力契约面板（auto-assemble-panel.js）：只拼计划、显示推理；装入 / 两段连跑由用户点，不点采用、不写默认
let assemblePanel=null;function mountAssemble(){import('../system-workshop/auto-assemble-panel.js?v=assemble-r1').then(m=>{assemblePanel=m.mountAutoAssemblePanel({getLayers:()=>[['mountain',mountainCaps],['building',buildingCaps],['relief',reliefCaps],['apostles-terrain',apostlesCaps],['battle',battleCaps],['fx',fxCaps],['gscene',gsceneCaps],['object',objectCaps],['planet',planetCaps]].map(([id,caps])=>({id,caps})),getViews:()=>({...views,'apostles-terrain':views.apostlesTerrain}),request,status,sceneId:()=>window.__tmCurrentScene,scenes:()=>[...document.querySelectorAll('#scene option')].map(o=>({id:o.value,label:o.textContent}))});}).catch(e=>status('自动拼管线面板挂载失败：'+e.message));}
// R24「最近新增」栏：脚本给的加入日期与九级成熟度（catalog/capability-maturity.json）+ 页面已登记的能力 + 本机经验；点一行去能跑它的地方
let recentMaturity=null,recentOpen=false;
const recentLive=()=>[...CAPABILITIES.filter(SCENE_EXEC).map(c=>({id:c.id,name:c.name,layer:'voxel'})),...[['gscene',gsceneCaps],['battle',battleCaps],['mountain',mountainCaps],['fx',fxCaps],['planet',planetCaps],['object',objectCaps]].flatMap(([layer,list])=>list.map(c=>({id:c.id,name:c.name,layer,line:c.line})))];
function renderRecent(){const host=$('recent-additions');if(!host)return;let exp=[];try{exp=readExperienceRows();}catch{}
 const r=buildRecentAdditions({maturity:recentMaturity,live:recentLive(),experienceRows:exp,limit:recentOpen?500:8});
 const mk=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
 host.replaceChildren();host.dataset.source=r.source;host.dataset.total=r.total;
 const head=mk('div','recent-head');head.append(mk('b','','最近新增'),mk('small','recent-note',`${r.rows.length} / ${r.total} 个可执行能力 · ${r.note}`));
 if(r.total>8){const more=mk('button','recent-more',recentOpen?'收起':'全部 '+r.total);more.type='button';more.onclick=()=>{recentOpen=!recentOpen;renderRecent();};head.append(more);}
 const list=mk('div','recent-list');
 for(const x of r.rows){const b=mk('button','recent-item'+(x.level!=null?' m'+x.level:''));b.type='button';b.dataset.capabilityId=x.id;b.dataset.target=x.target.hash;b.dataset.basis=x.basis;if(x.level!=null)b.dataset.level=x.level;
  b.title=`${x.name}（${x.id}）\n能力线：${x.lineName}\n加入：${x.date||'未知'}（${x.basisLabel}）\n能跑的场景：${x.scenes.map(s=>s.label).join('、')||'—'}\n九级成熟度：${x.levelLabel}\n本机执行 ${x.runs} 次 · 通过 ${x.passed} · 采用 ${x.committed}\n点击 → ${x.target.label}`;
  b.append(mk('span','recent-name',x.name),mk('em','recent-level'+(x.level!=null?' m'+x.level:''),x.level!=null?'L'+x.level:'未评级'),mk('small','recent-line',x.lineName+'线'),mk('small','recent-date',(x.date||'日期未知')+' · '+x.basisLabel),mk('small','recent-scenes','能跑：'+(x.scenes.map(s=>s.label).join('、')||'—')));
  b.onclick=()=>goRecent(x);list.append(b);}
 host.append(head,list);}
function goRecent(x){const t=x.target;$(t.tab)?.click();
 if(t.scene&&!t.focus){const sel=$('scene');if([...sel.options].some(o=>o.value===t.scene)&&sel.value!==t.scene){sel.value=t.scene;sel.dispatchEvent(new Event('change'));}}
 status('最近新增「'+x.name+'」→ '+t.label+(t.scene&&!t.focus?'（'+(SCENE_NAMES[t.scene]||t.scene)+'）':'')+'：'+(t.focus?'当前场景跑不了这一层时会自动切到能跑的场景，管线会自动预装。':'在左栏找到它（已高亮），双击或拖进管线。'));
 setTimeout(()=>{const c=document.querySelector('#capability-sidebar .cap-item[data-capability-id="'+CSS.escape(x.id)+'"]');if(!c)return;c.closest('details')?.setAttribute('open','');c.scrollIntoView({block:'center'});c.classList.add('cap-flash');setTimeout(()=>c.classList.remove('cap-flash'),2400);},700);}
fetch(new URL('./catalog/capability-maturity.json',import.meta.url),{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(Array.isArray(d?.rows))recentMaturity=d;renderRecent();}).catch(()=>renderRecent());
renderRecent();window.addEventListener('tm:experience',()=>renderRecent());
const configureScene=mountSceneLoadout({request,recipe:()=>recipe,caps:CAPABILITIES,views});
let sceneTimer;
const scenePicker=mountScenePicker({request,onConnect,status,onList:rows=>{learning.setScenes(rows);quarters.ready(rows);
 const active=rows.find(r=>r.id===window.__tmCurrentScene);
 if(active&&!document.getElementById('scene-loadout').dataset.scene)configureScene(active);
},onChange:s=>{quarters.select(s.id);if(!connected)return;document.body.dataset.sceneBattle=BATTLE_SCENE_IDS.has(s.id)?'1':'0';document.body.dataset.sceneMountain=MOUNTAIN_SCENE_IDS.has(s.id)?'1':'0';document.body.dataset.sceneBuilding=BUILDING_SCENE_IDS.has(s.id)?'1':'0';document.body.dataset.sceneApostles=s.id==='apostles'?'1':'0';clearTimeout(sceneTimer);
views.lightlife?.syncScene();views.gscene?.syncScene();
sceneTimer=setTimeout(()=>{if(s.id!==window.__tmCurrentScene)return;configureScene(s);objectBrowser.load();views.object?.scan();if(s.plugin==='generic'){currentSceneLabel=s.label;if(views.gscene)views.gscene.refresh();else import('../system-workshop/gscene-workshop.js?v=contract-r1').then(m=>{views.gscene=m.mountGsceneWorkshop({host:$('gscene-workshop'),sideHost:$('viewer-side'),request,openSource,status,sceneLabel:()=>currentSceneLabel});views.gscene.scan();});}
 if(MOUNTAIN_SCENE_IDS.has(s.id)){const label=s.label;if(!views.mountain)import('../system-workshop/mountain-workshop.js?v=mountain-r29t').then(m=>{views.mountain=m.mountMountainWorkshop({host:$('mountain-workshop'),sideHost:$('viewer-side'),request,openSource,status,sceneId:()=>window.__tmCurrentScene,sceneLabel:()=>label});views.mountain.scan();});}
 // R56–R60 建筑管线（building-workshop.js）：高山圣城、水晶城；候选是独立网格，已有建筑与存档不动
 if(BUILDING_SCENE_IDS.has(s.id)){if(views.building){views.building.renderScope?.();views.building.scan();}else import('../system-workshop/building-workshop.js?v=building-r1').then(m=>{m.ensureBuildingPane();views.building=m.mountBuildingWorkshop({host:$('building-workshop'),sideHost:$('viewer-side'),request,openSource,status,sceneId:()=>window.__tmCurrentScene,sceneLabel:()=>document.querySelector('#scene option:checked')?.textContent||''});views.building.scan();});}assemblePanel?.refresh();
 if(BATTLE_SCENE_IDS.has(s.id)){const label=s.label;if(views.battle){views.battle.renderScope?.();}else import('../system-workshop/battle-workshop.js?v=nav-r1').then(m=>{views.battle=m.mountBattleWorkshop({host:$('battle-workshop'),sideHost:$('viewer-side'),request,openSource,status,sceneId:()=>window.__tmCurrentScene,sceneLabel:()=>label});views.battle.scan();});
  if(views.fx){views.fx.renderScope?.();}else import('../system-workshop/fx-workshop.js?v=fxe-r2').then(m=>{views.fx=m.mountFxWorkshop({host:$('fx-workshop'),sideHost:$('viewer-side'),request,openSource,status,sceneId:()=>window.__tmCurrentScene,sceneLabel:()=>label});views.fx.scan();});}
  // R31 / R32 十二门徒地形管线 + 三套方案并排对照（apostles-terrain-workshop.js）：只在十二门徒出现；外观切换走网址参数重载游戏，不写默认
  if(s.id==='apostles'){if(views.apostlesTerrain){views.apostlesTerrain.renderScope?.();}else import('../system-workshop/apostles-terrain-workshop.js?v=contract-r2').then(m=>{views.apostlesTerrain=m.mountApostlesTerrainWorkshop({host:$('apostles-terrain-workshop'),sideHost:$('viewer-side'),request,reloadGame,isConnected:()=>connected,openSource,status,sceneId:()=>window.__tmCurrentScene,sceneLabel:()=>s.label});views.apostlesTerrain.scan();});}
  // R65–R70 光影与生命管线（lightlife-workshop.js）：每个注册了根对象的场景都出现；预览只换顶点色 + 可撤的生命图层，不写默认
  if(views.lightlife){views.lightlife.renderScope?.();views.lightlife.drawCompare?.();}else import('../system-workshop/lightlife-workshop.js?v=light-r70').then(m=>{views.lightlife=m.mountLightLifeWorkshop({host:$('lightlife-workshop'),sideHost:$('viewer-side'),request,openSource,status,sceneId:()=>window.__tmCurrentScene,sceneLabel:()=>window.__tmCurrentSceneLabel});}).catch(e=>console.warn('光影与生命工坊载入失败',e));},1200);}});
// R21 直达页签：当前场景跑不了这一层就切到能跑的场景（等游戏连上、场景列表加载完再切；切场景不改场景数据）
let focusSeq=0;
async function ensureFocusScene(focus){const my=++focusSeq,f=FOCUS_LAYERS[focus],sel=$('scene');
 // 新开页面直接带 #battle 时游戏可能要几分钟才连上：一直等到连上且场景列表加载完（期间用户点别的页签会让 focusSeq 变化而退出）
 while(!(connected&&sel.options.length>1)){if(my!==focusSeq)return;await new Promise(r=>setTimeout(r,200));}
 if(my!==focusSeq||tabs?.focus!==focus)return;
 const target=sceneForFocus(focus,window.__tmCurrentScene,[...sel.options].map(o=>o.value));
 if(target===null)return status(f.title+'：当前场景「'+(window.__tmCurrentSceneLabel||window.__tmCurrentScene)+'」可直接运行。');
 if(target===undefined)return status(f.title+'：游戏场景列表里没有能运行这一层的场景。');
 sel.value=target;sel.dispatchEvent(new Event('change'));status(f.title+'：已切到「'+(sel.selectedOptions[0]?.textContent||target)+'」，管线正在挂载…');}
tabs=mountSystemTabs({learning,initial:initialTier,request,isConnected:()=>connected,onConnect,onTier:()=>sidebar.render(),onFocus:f=>{ensureFocusScene(f);},mount:{
 planet:()=>import('../system-workshop/planet-workshop.js?v=contract-r1').then(m=>{views.planet=m.mountPlanetWorkshop({host:$('planet-workshop'),sideHost:$('viewer-side'),request,reloadGame,onConnect,isConnected:()=>connected,lookAt:(lon,lat)=>tabs.lookAt(lon,lat),openSource,status});if(connected)views.planet.scan();else onConnect.push(()=>views.planet.scan());}),
 object:()=>import('../system-workshop/object-workshop.js?v=contract-r1').then(m=>{const w=views.object=m.mountObjectWorkshop({host:$('object-workshop'),sideHost:$('viewer-side'),request,openSource,status});if(connected)w.scan();else onConnect.push(()=>w.scan());}),
}});
setWorkshopStep=mountWorkshopFlow(tabs);
mountGuide();
$('open-radar-btn')?.addEventListener('click',()=>window.dispatchEvent(new Event('tm.learning.radar')));
window.addEventListener('tm.system.focus',e=>{const t=e.detail?.tier;if(t&&tabs){setWorkshopStep?.("compose");tabs.set(t);}});
// mountSystemTabs 的 set() 在返回前同步触发 onTier→sidebar.render()，那时 tabs 还没赋值、getTier() 落到 hash（#mountain 等直达）会渲染空侧栏；赋值完成后补一次渲染。
sidebar.render();

// Same-origin workshop version panel shares the live recipe; no second goal field.
window.addEventListener('tm.pipeline.capture',event=>{event.detail.recipe=structuredClone(recipe);});
window.addEventListener('tm.pipeline.restore',event=>{try{const restored=structuredClone(validateRecipe(event.detail.recipe));change(()=>{recipe=restored;selected=recipe.nodes[0]?.id;});event.detail.restored=true;}catch(error){event.detail.error=error.message;}});

mountSourceService({capture:()=>request('capture',recipe),beforeSubmit:payload=>localStorage.setItem(KEY,JSON.stringify(payload.snapshot.recipe))});
// R41–R50 地貌管线（relief-workshop.js）：场景管线页一直在（擂台岛不需要游戏）；「在旧港湾上试」切场景、扫描、实景预览候选，不写默认。直达：pipeline.html?relief=old-port#scene
import('../system-workshop/relief-workshop.js?v=relief-r3').then(m=>{views.relief=m.mountReliefWorkshop({host:$('relief-workshop'),request,isConnected:()=>connected,openSource,status});}).catch(e=>status('地貌管线面板加载失败：'+e.message));
