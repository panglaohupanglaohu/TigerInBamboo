import {listSceneObjects,getSceneObject,describeSceneObject} from './scene-objects.js';
import {setGroup,setCaptureMode,isCaptureMode} from '../ui/uiLayers.js?v=ui-layers-r6-joystick';
import {validateRecipe,effectiveSettings} from './pipeline-model.js';
import {createVersionStore} from './store.js';
import {playtestSceneId} from './playtest-target.js?v=playtest-r1';

/** Studio-edit + capture-clean CSS: hide play HUD chrome while framing in the workshop. */
const STUDIO_EDIT_CSS=`
body.studio-edit #hud,
body.studio-edit #viking-boarding-hud,
body.studio-edit #rescue-campaign,
body.studio-edit #touch-controls,
body.studio-edit #learnpanel,
body.studio-edit #controls-dock,
body.studio-edit #topleft-stack,
body.studio-edit #quest-panel,
body.studio-edit #minimap-panel,
body.studio-edit #compass,
body.studio-edit #hint-panel,
body.studio-edit #toast,
body.studio-edit #intro,
body.studio-edit #startup-progress,
body.studio-edit #journal-panel,
body.studio-edit #npc-hint,
body.studio-edit #bubble,
body.studio-edit #bubble-crosshair,
body.studio-edit #tm-ui-dock,
body.studio-edit #shot-harness-panel,
body.studio-edit #storyboard-panel,
body.studio-edit #storyboard-toggle,
body.studio-edit #tm-perf-probe{display:none!important}
`;

function grabCanvasPng(){
 const tm=globalThis.__tm;
 const canvas=tm?.renderer?.domElement||document.querySelector('canvas');
 if(!canvas||typeof canvas.toDataURL!=='function')throw Error('无可用 canvas');
 if(tm?.renderer&&tm.scene&&tm.camera){
  try{tm.renderer.render(tm.scene,tm.camera);}catch{}
 }
 return canvas.toDataURL('image/png');
}

const HEX=/^#[0-9a-f]{6}$/i;
async function waitTmScene(ms=45000){for(let t=0;t<ms;t+=250){if(globalThis.__tm?.scene)return globalThis.__tm.scene;await new Promise(r=>setTimeout(r,250));}throw Error('游戏场景尚未就绪');}
function checkStyle(o){
 if(typeof o!=='object'||Array.isArray(o)||JSON.stringify(o).length>200000)throw Error('风格覆盖无效');
 if(o.walls!==undefined&&(!Array.isArray(o.walls)||o.walls.length!==15||!o.walls.every(c=>HEX.test(c))))throw Error('墙面色槽须为 15 个 #rrggbb');
 if(o.build!==undefined)for(const v of Object.values(o.build))if(!HEX.test(v))throw Error('建筑颜色无效');
 if(o.roles!==undefined)for(const r of Object.values(o.roles)){if(r.color!==undefined&&!HEX.test(r.color))throw Error('角色颜色无效');if(r.roughness!==undefined&&!(r.roughness>=0&&r.roughness<=1))throw Error('粗糙度无效');if(r.colorMap!==undefined)for(const [a,b]of Object.entries(r.colorMap))if(!HEX.test(a)||!HEX.test(b))throw Error('颜色表无效');}
 return o;
}
export function mountPipelineBridge(plugin){
 if(window.parent===window)return ()=>{};
 const style=document.createElement('style');style.textContent=STUDIO_EDIT_CSS;document.head.append(style);
 const baseline=plugin.settings(),store=createVersionStore(localStorage);let current=null;
 // 当前作用的场景：莫西斯湖走场景编辑插件；其余场景走通用场景插件（generic-scene.js）
 let activeScene=plugin.id;const gs=()=>activeScene===plugin.id?null:plugin.sceneAdapter?.(activeScene)||null;const edits=()=>{const g=gs();return g?g.objectEditor:plugin.objectEdits?.();};
 let quarter=null,quarterRequest=0;
 const clearQuarter=()=>{
  quarterRequest++;
  if(!quarter)return;
  quarter.dispose();quarter=null;
  window.parent.postMessage({type:'tm.quarter.closed'},location.origin);
 };
 function reply(id,result,error){window.parent.postMessage({type:'tm.pipeline.reply',id,result,error},location.origin);}
 const listener=e=>{if(e.origin!==location.origin||e.source!==window.parent||e.data?.type!=='tm.pipeline.command')return;const {id,action,payload}=e.data;
 if(['open','play','scenes.focus','scenes.editor','camera.planet','cap.preview','objects.picking','objects.select'].includes(action))clearQuarter();
 try{let result;switch(action){
 case 'shore.view':result=plugin.shoreView(payload);break;
 case 'shore.audit':{
  if(!plugin.shoreSource)throw Error('缺少单层极坐标地形与水位');
  result=import('./shore-run.js').then(({runShore})=>runShore(plugin.shoreSource(),payload?.depth,plugin.id,payload?.rounds,payload?.offset));
  break;
 }
 case 'quarter.preview':{
  if(!['apostles','morris-lake'].includes(activeScene)||activeScene!==payload?.id||!document.body.classList.contains('studio-edit'))throw Error('请先进入对应实景');
  const retainedOrbit=payload.keepView===true && payload.fusion===true ? quarter?.fusionOrbit : null;
  clearQuarter();
  const epoch=quarterRequest;
  result=import('../system-workshop/tidal-candidate.js').then(({previewQuarter})=>{
   if(epoch!==quarterRequest)throw Error('实景已切换');
   quarter=previewQuarter(activeScene,payload.compact===true,plugin,clearQuarter,payload.fusion===true,payload.shapeMode,retainedOrbit,payload.reliefOnly===true,payload.coast===true);
   return {sites:quarter.sites};
  });
  break;
 }
 case 'quarter.show':{
  if(!quarter||activeScene!==payload?.id)throw Error('候选已关闭，请重新预览');
  quarter.show(payload.on===true);result={showing:payload.on===true};break;
 }
 case 'quarter.revert':clearQuarter();result={closed:true};break;
 // 海面统一（world/seaStyle/seaStyle.js）：只接受样式数值，不接受代码；莫西斯湖与圣城海湾不动
 case 'sea.state':case 'sea.preview':case 'sea.compare':case 'sea.revert':case 'sea.commit':case 'sea.reset':case 'sea.cost':{
  const sea=globalThis.__tmSeaStyle;if(!sea)throw Error('海面统一模块还没加载（刷新游戏后再试）');
  const style=payload?.style&&typeof payload.style==='object'?JSON.parse(JSON.stringify(payload.style)):undefined;
  result=action==='sea.state'?sea.state():action==='sea.preview'?sea.preview(style||{}):action==='sea.compare'?sea.compare(!!payload?.on):action==='sea.revert'?sea.revert():action==='sea.commit'?sea.commit(style):action==='sea.reset'?sea.reset():sea.frameCost(Math.min(5000,Math.max(300,+payload?.ms||1000)));break;}
 // 天气（world/weatherStyle/weatherStyle.js）：只接受样式数值
 case 'weather.state':case 'weather.preview':case 'weather.compare':case 'weather.revert':case 'weather.commit':case 'weather.reset':{
  const wx=globalThis.__tmWeatherStyle;if(!wx)throw Error('天气模块还没加载（刷新游戏后再试）');
  const style=payload?.style&&typeof payload.style==='object'?JSON.parse(JSON.stringify(payload.style)):undefined;
  result=action==='weather.state'?wx.state():action==='weather.preview'?wx.preview(style||{}):action==='weather.compare'?wx.compare(!!payload?.on):action==='weather.revert'?wx.revert():action==='weather.commit'?wx.commit(style):wx.reset();break;}
 case 'objects.list':{const g=gs();result=g?g.list():listSceneObjects();break;}
 case 'objects.select':{if(typeof payload?.id!=='string'||payload.id.length>128)throw Error('对象ID无效');document.getElementById('start-btn')?.click();setCaptureMode(true);document.body.classList.add('studio-edit');const g=gs();if(g){g.setObjectPicking(false);const row=g.get(payload.id);g.focusObject(row);result=g.describe(row);break;}const row=getSceneObject(payload.id);plugin.setObjectPicking(false);plugin.focusObject(row.object,row.bounds);result=describeSceneObject(row);break;}
 case 'objects.clear':{const g=gs();if(g){g.setObjectPicking(false);g.clearObjectFocus();result={cleared:true};break;}plugin.setObjectPicking(false);plugin.clearObjectFocus();edits()?.drag(null,false);result={cleared:true};break;}
 // 物件编辑（object-edits.js）：只接受固定操作与数值，不接受代码
 case 'objects.edit':{const ed=edits();if(!ed)throw Error('此场景未接入物件编辑');if(typeof payload?.id!=='string'||payload.id.length>128)throw Error('对象ID无效');const op={};for(const k of ['dx','dy','dz','ry','s'])if(payload[k]!==undefined){if(!Number.isFinite(payload[k])||Math.abs(payload[k])>200)throw Error('编辑数值无效');op[k]=payload[k];}if(payload.hidden!==undefined)op.hidden=!!payload.hidden;if(payload.reset)op.reset=true;result=ed.edit(payload.id,op);break;}
 case 'objects.edit.get':{const ed=edits();result=ed&&typeof payload?.id==='string'?ed.get(payload.id):null;break;}
 // 风格（style/runtime.js）：覆盖只接受颜色 / 数值，不接受代码
 case 'style.get':{const st=plugin.styleRuntime?.();if(!st)throw Error('此场景未接入风格包');result=st.state();break;}
 case 'style.preview':{const st=plugin.styleRuntime?.();if(!st)throw Error('此场景未接入风格包');result=st.preview(checkStyle(payload?.overrides||{}));break;}
 case 'style.compare':result=plugin.styleRuntime?.().compare(!!payload?.on);break;
 case 'style.save':result=plugin.styleRuntime?.().save();break;
 case 'style.revert':result=plugin.styleRuntime?.().revert();break;
 case 'style.reset':result=plugin.styleRuntime?.().reset();break;
 case 'camera.planet':{if(typeof plugin.framePlanet!=='function')throw Error('此场景插件不支持星球镜头');document.getElementById('start-btn')?.click();setGroup(null);document.body.classList.add('studio-edit');setCaptureMode(true);result=plugin.framePlanet(payload||{});break;}
 case 'objects.rename':{const g=gs();if(!g)throw Error('莫西斯湖的物件名来自场景代码，暂不能改名');if(typeof payload?.id!=='string'||payload.id.length>128)throw Error('对象ID无效');result=g.rename(payload.id,String(payload.name||'').slice(0,40));break;}
 case 'gscene.style.get':{const g=gs();if(!g)throw Error('当前场景用莫西斯湖的风格面板');result=g.style.state();break;}
 case 'gscene.style.preview':{const g=gs();if(!g)throw Error('当前不是通用插件场景');const o=payload?.colors;if(!o||typeof o!=='object'||Object.keys(o).length>500)throw Error('风格改动无效');result=g.style.preview(o);break;}
 case 'gscene.style.compare':result=gs()?.style.compare(!!payload?.on);break;
 case 'gscene.style.save':{const g=gs();if(!g)throw Error('当前不是通用插件场景');result=g.style.save();break;}
 case 'gscene.style.revert':result=gs()?.style.revert();break;
 case 'gscene.style.reset':result=gs()?.style.reset();break;
 case 'gscene.drafts.list':{const g=gs();result=g?{scene:activeScene,rows:g.drafts.list()}:null;break;}
 case 'gscene.drafts.save':{const g=gs();if(!g)throw Error('当前不是通用插件场景');result=g.drafts.save(String(payload?.goal||'').slice(0,120));break;}
 case 'gscene.drafts.restore':{const g=gs();if(!g)throw Error('当前不是通用插件场景');result=g.drafts.restore(String(payload?.id||''));break;}
 case 'gscene.drafts.finalize':{const g=gs();if(!g)throw Error('当前不是通用插件场景');result=g.drafts.finalize(String(payload?.id||''));break;}
 case 'gscene.drafts.remove':{const g=gs();if(!g)throw Error('当前不是通用插件场景');result=g.drafts.remove(String(payload?.id||''));break;}
 case 'scenes.status':{const id=String(payload?.id||activeScene);if(id===plugin.id){result={scene:id,label:plugin.name,plugin:'workbench',checks:[{name:'场景编辑插件',passed:true,detail:'体素建造 / 物件 / 风格 / 草稿 / 定稿'},{name:'物件登记',passed:listSceneObjects().length>0,detail:listSceneObjects().length+' 个对象'}]};break;}const g=plugin.sceneAdapter?.(id);if(!g)throw Error('这个场景还没有根对象，无法接入');result=g.status();break;}
 case 'scenes.list':result=plugin.listScenes?.()||[{id:plugin.id,label:plugin.name,edit:'workbench'}];break;
 // Read the requested scene, never fall back to the editor's active scene or change its camera.
 case 'scenes.sample':{
  const id=payload?.id;
  if(!plugin.listScenes?.().some(s=>s.id===id))throw Error('场景尚未登记');
  const adapter=id===plugin.id?null:plugin.sceneAdapter?.(id);
  if(payload.layer==='object'){
   const ed=id===plugin.id?plugin.objectEdits?.():adapter?.objectEditor;
   if(!ed)throw Error('场景没有物件适配器');
   result={scene:id,rows:ed.layout().map(r=>({...r,outOfScope:false}))};
  }else if(payload.layer==='gscene'&&adapter){
   const state=adapter.style.state();
   if(state.previewing)throw Error('请先处理该场景正在预览的风格候选');
   result={scene:state.scene,rows:state.materials};
  }else if(payload.layer==='relief'&&(id==='old-port'||id==='moss')){
   result=import('../world/rea/reliefCandidate.js?v=relief-r3').then(async m=>{
    await waitTmScene();
    const r=m.probeRelief({id});
    if(!r.ok)throw Error(r.reason||'地貌采样失败');
    return {scene:r.scene,site:{ok:true,scene:r.scene,label:r.label,n:r.n,cell:r.cell,h:r.h,cls:r.cls,seed:r.seed,source:'probe'}};
   });
  }else if(payload.layer==='building'&&(id==='citadel'||id==='crystal')){
   result=import('../world/rea/buildingCandidate.js?v=building-r3').then(async m=>{
    const s=await waitTmScene();
    const r=m.probeBuilding({scene:s,id});
    if(!r.ok)throw Error(r.reason||'建筑采样失败');
    return {scene:r.id,site:{ok:true,source:'probe',scene:{id:r.id,label:r.label},field:r.field,terrain:r.terrain,mountainSig:r.mountainSig}};
   });
  }else if(payload.layer==='lightlife'&&adapter){
   result=import('../world/rea/lightlifeCandidate.js?v=light-r66').then(async m=>{
    await waitTmScene();
    const r=m.probeLightLife({id,sampleOnly:true});
    if(!r.ok)throw Error(r.reason);
    return {scene:r.id,site:r.site};
   });
  }else throw Error('场景没有此采样层');
  break;
 }
 case 'scenes.focus':{if(typeof plugin.frameScene!=='function')throw Error('此插件不支持场景切换');const id=String(payload?.id||'');if(!/^[\w:-]{1,64}$/.test(id))throw Error('场景 id 无效');document.getElementById('start-btn')?.click();setGroup(null);document.body.classList.add('studio-edit');setCaptureMode(true);if(id!==plugin.id){activeScene=plugin.sceneAdapter?.(id)?id:plugin.id;}else activeScene=plugin.id;result={...plugin.frameScene(id,{preserveCamera:payload?.preserveCamera===true}),active:activeScene};break;}
 case 'scenes.editor':{const id=String(payload?.id||'');if(!/^[\w:-]{1,64}$/.test(id))throw Error('场景 id 无效');result=plugin.openSceneEditor?.(id);break;}
 case 'planet.state':result=plugin.planetState?.()||null;break;
 // 场景战役（world/rea/sceneBattle.js）：Bad North 玩法层；probe 只采样不交战，preview 按计划开战，commit 采用并持久化
 case 'battle.supported':{result=import('../world/rea/sceneBattle.js').then(m=>({scenes:m.BATTLE_SCENES}));break;}
 case 'battle.probe':{const id=String(payload?.id||activeScene);result=import('../world/rea/sceneBattle.js').then(m=>{if(!globalThis.__tm?.scene)throw Error('游戏场景尚未就绪');return m.probeSceneBattle({scene:globalThis.__tm?.scene,camera:globalThis.__tm?.camera,id,scale:payload?.scale,gridRadius:payload?.gridRadius});});break;}
 case 'battle.preview':{const plan=payload?.plan&&typeof payload.plan==='object'?structuredClone(payload.plan):null;result=import('../world/rea/sceneBattle.js').then(m=>{if(!globalThis.__tm?.scene)throw Error('游戏场景尚未就绪');const r=m.deploySceneBattle({scene:globalThis.__tm?.scene,camera:globalThis.__tm?.camera,id:String(payload?.id||activeScene),plan});if(!r.ok)throw Error(r.reason||'战斗部署失败');return r;});break;}
 case 'battle.compare':{result=import('../world/rea/sceneBattle.js').then(m=>m.compareSceneBattle(!!payload?.on));break;}
 case 'battle.revert':{result=import('../world/rea/sceneBattle.js').then(m=>({stopped:m.stopSceneBattle()}));break;}
 case 'battle.commit':{const plan=payload?.plan&&typeof payload.plan==='object'?structuredClone(payload.plan):null;result=import('../world/rea/sceneBattle.js').then(m=>m.commitSceneBattle(String(payload?.id||activeScene),plan));break;}
 case 'battle.unadopt':{result=import('../world/rea/sceneBattle.js').then(m=>m.unadoptSceneBattle(String(payload?.id||activeScene)));break;}
 case 'battle.state':{result=import('../world/rea/sceneBattle.js').then(m=>m.battleSnapshot());break;}
 // 山形管线（world/rea/mountainCandidate.js）：probe 采高度网格与掩码，preview 换 low poly 山体，revert 恢复，commit 存本机
 // 表现层（world/rea/fxOverlay.js）：fx 工坊验证过的计划画成实景线层（前线/镜头/尾迹），不写存档
 case 'fx.preview':{const plan=payload?.plan&&typeof payload.plan==='object'?structuredClone(payload.plan):null;result=import('../world/rea/fxOverlay.js').then(m=>{if(!globalThis.__tm?.scene)throw Error('游戏场景尚未就绪');const r=m.previewSceneFx({scene:globalThis.__tm.scene,id:String(payload?.id||activeScene),plan});if(!r.ok)throw Error(r.reason||'fx 预览失败');return r;});break;}
 case 'fx.compare':{result=import('../world/rea/fxOverlay.js').then(m=>m.compareSceneFx(!!payload?.on));break;}
 case 'fx.revert':{result=import('../world/rea/fxOverlay.js').then(m=>m.revertSceneFx());break;}
 case 'fx.state':{result=import('../world/rea/fxOverlay.js').then(m=>m.fxState());break;}
 // R37–R40 表现层实景能力（world/rea/fxLive.js）：火粒子 / 走廊样板 / 崖面层带 / 弹道 + fx.camera 路径真实驱动镜头；只存本机草稿，不改存档
 case 'fx.live.preview':{const plan=payload?.plan&&typeof payload.plan==='object'?structuredClone(payload.plan):null;result=import('../world/rea/fxLive.js?v=fxe-r3').then(m=>{if(!globalThis.__tm?.scene)throw Error('游戏场景尚未就绪');return m.previewSceneFxLive({scene:globalThis.__tm.scene,id:String(payload?.id||activeScene),plan});});break;}
 case 'fx.live.compare':{result=import('../world/rea/fxLive.js?v=fxe-r3').then(m=>m.compareSceneFxLive(!!payload?.on));break;}
 case 'fx.live.revert':{result=import('../world/rea/fxLive.js?v=fxe-r3').then(m=>m.revertSceneFxLive());break;}
 case 'fx.live.commit':{const plan=payload?.plan&&typeof payload.plan==='object'?structuredClone(payload.plan):null;result=import('../world/rea/fxLive.js?v=fxe-r3').then(m=>m.commitSceneFxLive({id:String(payload?.id||activeScene),plan}));break;}
 case 'fx.live.state':{result=import('../world/rea/fxLive.js?v=fxe-r3').then(m=>m.fxLiveState());break;}
 case 'fx.live.focus':{const layer=String(payload?.layer||'fire');if(!['fire','hallway','sediment','projectiles'].includes(layer))throw Error('未知层 '+layer);result=import('../world/rea/fxLive.js?v=fxe-r3').then(m=>m.focusSceneFxLive({layer,distance:Number(payload?.distance)||9}));break;}
 case 'fx.camera.fly':{const plan=payload?.plan&&typeof payload.plan==='object'?structuredClone(payload.plan):null;result=import('../world/rea/fxLive.js?v=fxe-r3').then(m=>m.startCameraFlight({id:String(payload?.id||activeScene),plan,seconds:payload?.seconds==null?null:Number(payload.seconds),autoRestore:!!payload?.autoRestore}));break;}
 case 'fx.camera.stop':{result=import('../world/rea/fxLive.js?v=fxe-r3').then(m=>m.stopCameraFlight());break;}
 case 'fx.camera.state':{result=import('../world/rea/fxLive.js?v=fxe-r3').then(m=>m.cameraFlightState());break;}
 case 'mountain.probe':{const id=String(payload?.id||activeScene);result=import('../world/rea/mountainCandidate.js?v=mountain-r34').then(m=>{if(!globalThis.__tm?.scene)throw Error('游戏场景尚未就绪');return m.probeMountain({scene:globalThis.__tm.scene,id});});break;}
 case 'mountain.preview':{const plan=payload?.plan;if(!plan||typeof plan!=='object'||!Array.isArray(plan.h)||plan.h.length>400000)throw Error('山形计划无效');result=import('../world/rea/mountainCandidate.js?v=mountain-r34').then(m=>{if(!globalThis.__tm?.scene)throw Error('游戏场景尚未就绪');const r=m.previewMountain({scene:globalThis.__tm.scene,id:String(payload?.id||activeScene),plan});if(!r.ok)throw Error(r.reason||'山形预览失败');return r;});break;}
 case 'mountain.compare':{result=import('../world/rea/mountainCandidate.js?v=mountain-r34').then(m=>m.compareMountain(!!payload?.on));break;}
 case 'mountain.revert':{result=import('../world/rea/mountainCandidate.js?v=mountain-r34').then(m=>m.revertMountain());break;}
 case 'mountain.commit':{const plan=payload?.plan;if(!plan||!Array.isArray(plan.h))throw Error('山形计划无效');result=import('../world/rea/mountainCandidate.js?v=mountain-r34').then(m=>{const r=m.commitMountain(String(payload?.id||activeScene),plan);if(!r.ok)throw Error(r.reason);return r;});break;}
 case 'mountain.state':{result=import('../world/rea/mountainCandidate.js?v=mountain-r34').then(m=>m.mountainState());break;}
 // R25–R28 山形验收：走一圈检验 / 固定机位 / 实景换配色 / 当前计划 / 回原山形 / 采用状态（与 main.js 同一个 ?v，保证是同一份模块状态）
 case 'mountain.walk':{result=import('../world/rea/mountainCandidate.js?v=mountain-r34').then(m=>m.walkCheck({placePlayer:!!payload?.placePlayer,readPlayer:!!payload?.readPlayer}));break;}
 case 'mountain.camera':{const view=String(payload?.view||'front');if(!/^(front|side|top|oblique|eye|free)$/.test(view))throw Error('没有这个机位');result=import('../world/rea/mountainCandidate.js?v=mountain-r34').then(m=>m.cameraView({view}));break;}
 case 'mountain.palette':{const p=payload?.palette;if(p!=null&&![0,1,2].includes(Number(p)))throw Error('没有这套配色');result=import('../world/rea/mountainCandidate.js?v=mountain-r34').then(m=>m.paletteMountain(p==null?null:Number(p)));break;}
 case 'mountain.current':{result=import('../world/rea/mountainCandidate.js?v=mountain-r34').then(m=>m.currentMountain());break;}
 case 'mountain.unadopt':{result=import('../world/rea/mountainCandidate.js?v=mountain-r34').then(m=>m.unadoptMountain(String(payload?.id||activeScene)));break;}
 case 'mountain.adopted':{result=import('../world/rea/mountainCandidate.js?v=mountain-r34').then(m=>m.adoptedState(String(payload?.id||activeScene)));break;}
 // R57–R60 建筑管线（world/rea/buildingCandidate.js）：probe 采高度网格（圣城复用山形采样，山形候选在预览时用候选高度）；preview 加一组独立网格；revert 删掉；commit 只记 tm.building.adopted.v1:<场景>，不改已有建筑和存档
 case 'building.probe':{const id=String(payload?.id||activeScene);result=import('../world/rea/buildingCandidate.js?v=building-r3').then(m=>{if(!globalThis.__tm?.scene)throw Error('游戏场景尚未就绪');return m.probeBuilding({scene:globalThis.__tm.scene,id});});break;}
 case 'building.preview':{const layout=payload?.layout;if(!layout||typeof layout!=='object'||!Array.isArray(layout.placements)||layout.placements.length>2000)throw Error('建筑群计划无效');result=import('../world/rea/buildingCandidate.js?v=building-r3').then(m=>{if(!globalThis.__tm?.scene)throw Error('游戏场景尚未就绪');const r=m.previewBuilding({scene:globalThis.__tm.scene,id:String(payload?.id||activeScene),layout:structuredClone(layout)});if(!r.ok)throw Error(r.reason||'建筑预览失败');return r;});break;}
 case 'building.compare':{result=import('../world/rea/buildingCandidate.js?v=building-r3').then(m=>m.compareBuilding(!!payload?.on));break;}
 case 'building.revert':{result=import('../world/rea/buildingCandidate.js?v=building-r3').then(m=>m.revertBuilding());break;}
 case 'building.commit':{const layout=payload?.layout;if(!layout||!Array.isArray(layout.placements))throw Error('建筑群计划无效');result=import('../world/rea/buildingCandidate.js?v=building-r3').then(m=>{const r=m.commitBuilding(String(payload?.id||activeScene),structuredClone(layout));if(!r.ok)throw Error(r.reason);return r;});break;}
 case 'building.unadopt':{result=import('../world/rea/buildingCandidate.js?v=building-r3').then(m=>m.unadoptBuilding(String(payload?.id||activeScene)));break;}
 case 'building.adopted':{result=import('../world/rea/buildingCandidate.js?v=building-r3').then(m=>({record:m.adoptedBuilding(String(payload?.id||activeScene))}));break;}
 case 'building.camera':{const view=String(payload?.view||'oblique');if(!/^(oblique|top|free)$/.test(view))throw Error('没有这个机位');result=import('../world/rea/buildingCandidate.js?v=building-r3').then(m=>m.buildingCamera({view}));break;}
 case 'building.state':{result=import('../world/rea/buildingCandidate.js?v=building-r3').then(m=>m.buildingState());break;}
 // REA 地形候选（world/rea/reaTerrainCandidate.js）：库的方法重建地形——采样→细胞网格层化→台地几何
 // 轨道 / 桥采样时天然排除，净空保留；probe 只审不画，preview 藏原地形换候选，revert 拆回原样
 // 十二门徒地形候选（world/rea/apostlesLookProbe.js，R29–R32）：只读采样与检查；view 只动编辑镜头。外观切换走网址参数重载，这里不写任何存档 / localStorage
 case 'apostles.look.state':{result=import('../world/rea/apostlesLookProbe.js?v=apt-r1').then(m=>m.sampleApostleState());break;}
 case 'apostles.look.probe':{result=import('../world/rea/apostlesLookProbe.js?v=apt-r1').then(m=>m.probeApostlesLook());break;}
 case 'apostles.look.checks':{result=import('../world/rea/apostlesLookProbe.js?v=apt-r1').then(m=>m.checkApostlesSurface());break;}
 case 'apostles.look.view':{const view=String(payload?.view||''),massId=typeof payload?.massId==='string'&&/^[\w-]{1,32}$/.test(payload.massId)?payload.massId:undefined;result=import('../world/rea/apostlesLookProbe.js?v=apt-r1').then(m=>m.setApostleView(view,{massId}));break;}
 // R48 地貌候选（world/rea/reliefCandidate.js，地形管线重做旧港湾等场景）：probe 只采样；preview 藏原地形、贴候选；compare / revert 对照与拆回；不写任何存档 / localStorage、不改默认
 case 'relief.probe':{const id=String(payload?.id||activeScene||'old-port'),terrain=typeof payload?.terrain==='string'?payload.terrain:null;result=import('../world/rea/reliefCandidate.js?v=relief-r3').then(async m=>{const s=await waitTmScene();return m.probeRelief({scene:s,id,terrain});});break;}
 case 'relief.preview':{const id=String(payload?.id||activeScene||'old-port');result=import('../world/rea/reliefCandidate.js?v=relief-r3').then(async m=>{const s=await waitTmScene();return m.previewRelief({scene:s,id,plan:payload?.plan,lines:payload?.lines!==false});});break;}
 case 'relief.compare':{result=import('../world/rea/reliefCandidate.js?v=relief-r3').then(m=>m.compareRelief({on:payload?.on!==false}));break;}
 case 'relief.revert':{result=import('../world/rea/reliefCandidate.js?v=relief-r3').then(m=>m.revertRelief());break;}
 case 'relief.state':{result=import('../world/rea/reliefCandidate.js?v=relief-r3').then(m=>m.reliefState());break;}
 case 'relief.view':{const id=String(payload?.id||activeScene||'old-port'),view=String(payload?.view||'oblique');result=import('../world/rea/reliefCandidate.js?v=relief-r3').then(m=>m.reliefView({camera:globalThis.__tm?.camera,id,view}));break;}
 // R66–R70 光影与生命（world/rea/lightlifeCandidate.js）：probe 采网格；preview 克隆几何体改顶点色 + 可撤的生命图层（风 / 烟 / 小动物）；compare / revert；camera 固定机位。不写存档 / localStorage
 case 'lightlife.probe':{const id=String(payload?.id||activeScene);result=import('../world/rea/lightlifeCandidate.js?v=light-r66').then(async m=>{await waitTmScene();return m.probeLightLife({id});});break;}
 case 'lightlife.preview':{const plan=payload?.plan;if(!plan||typeof plan!=='object'||plan.persist!==false||JSON.stringify(plan).length>8000000)throw Error('光影候选无效');const p=structuredClone(plan);result=import('../world/rea/lightlifeCandidate.js?v=light-r66').then(async m=>{const s=await waitTmScene();const r=m.previewLightLife({scene:s,id:String(payload?.id||activeScene),plan:p});if(!r.ok)throw Error(r.reason||'光影预览失败');return r;});break;}
 case 'lightlife.compare':{result=import('../world/rea/lightlifeCandidate.js?v=light-r66').then(m=>m.compareLightLife(!!payload?.on));break;}
 case 'lightlife.revert':{result=import('../world/rea/lightlifeCandidate.js?v=light-r66').then(m=>m.revertLightLife());break;}
 case 'lightlife.state':{result=import('../world/rea/lightlifeCandidate.js?v=light-r66').then(m=>m.lightLifeState());break;}
 case 'lightlife.camera':{const pose=String(payload?.pose||'front');if(!/^(front|side|top|oblique|free)$/.test(pose))throw Error('没有这个机位');result=import('../world/rea/lightlifeCandidate.js?v=light-r66').then(m=>m.cameraPose({pose,id:String(payload?.id||activeScene)}));break;}
 // R-A4 通用默认加载钩子（world/rea/defaultsHook.js）：读 tm.defaults.v1 本场景记录 → 逐层核对/调度；defaults.state 查结果，defaults.apply 重跑
 case 'defaults.state':{result=Promise.resolve(globalThis.__tmDefaultsHook||{status:'never-run',results:{}});break;}
 case 'defaults.apply':{const id=String(payload?.id||activeScene||'');result=import('../world/rea/defaultsHook.js?v=defaults-r2').then(m=>m.applyDefaultsForScene(id));break;}
 case 'terrain.rea.probe':{const id=String(payload?.id||activeScene);result=import('../world/rea/reaTerrainCandidate.js').then(m=>{if(!globalThis.__tm?.scene)throw Error('游戏场景尚未就绪');return m.probeReaTerrain({scene:globalThis.__tm?.scene,camera:globalThis.__tm?.camera,id,scale:payload?.scale,gridRadius:payload?.gridRadius,levelHeight:payload?.levelHeight});});break;}
 case 'terrain.rea.preview':{const id=String(payload?.id||activeScene);result=import('../world/rea/reaTerrainCandidate.js').then(m=>{if(!globalThis.__tm?.scene)throw Error('游戏场景尚未就绪');return m.previewReaTerrain({scene:globalThis.__tm?.scene,camera:globalThis.__tm?.camera,id,scale:payload?.scale,gridRadius:payload?.gridRadius,levelHeight:payload?.levelHeight});});break;}
 case 'terrain.rea.revert':{result=import('../world/rea/reaTerrainCandidate.js').then(m=>m.revertReaTerrain());break;}
 case 'terrain.rea.state':{result=import('../world/rea/reaTerrainCandidate.js').then(m=>m.reaTerrainState());break;}
 case 'objects.layout':{const ed=edits();if(!ed)throw Error('此场景未接入物件编辑');result={scene:activeScene,rows:ed.layout()};break;}
 case 'objects.preview':{const ed=edits();if(!ed)throw Error('此场景未接入物件编辑');const next=payload?.edits;if(!next||typeof next!=='object'||Object.keys(next).length>2000)throw Error('候选改动无效');for(const [id,e]of Object.entries(next)){if(id.length>128||!e||typeof e!=='object')throw Error('候选改动无效');for(const k of ['dx','dy','dz','ry','s'])if(e[k]!==undefined&&(!Number.isFinite(e[k])||Math.abs(e[k])>200))throw Error('编辑数值无效');}result=ed.previewEdits(next);break;}
 case 'objects.preview.compare':result=edits()?.compare(!!payload?.on);break;
 case 'objects.preview.revert':result=edits()?.revertPreview();break;
 case 'objects.preview.commit':{const ed=edits();if(!ed)throw Error('此场景未接入物件编辑');result=ed.commitPreview();break;}
 case 'objects.undo':result=edits().undo();break;
 case 'objects.redo':result=edits().redo();break;
 case 'objects.drag':{const ed=edits();if(!ed)throw Error('此场景未接入物件编辑');result=ed.drag(payload?.id,!!payload?.enabled);break;}
 case 'objects.picking':{if(typeof payload?.enabled!=='boolean')throw Error('选择模式参数无效');if(payload.enabled){document.getElementById('start-btn')?.click();setCaptureMode(true);document.body.classList.add('studio-edit');}(gs()||plugin).setObjectPicking(payload.enabled,(row,error)=>window.parent.postMessage({type:'tm.scene-object.selected',row,error},location.origin));result={enabled:payload.enabled};break;}
 case 'capture':{const recipe=structuredClone(validateRecipe(payload));result={scene:plugin.id,goal:recipe.goal,snapshot:{data:plugin.encode(),settings:plugin.settings(),recipe,objects:plugin.objectEdits?.()?.snapshot()||{},style:plugin.styleRuntime?.()?.snapshot()||{},locks:{geometry:true}}};break;}
 case 'connect':result={scene:plugin.id,baseline,worker:false,capabilities:plugin.capabilities?.actions||[]};break;
 case 'open':activeScene=plugin.id;
  document.getElementById('start-btn')?.click();
  setGroup('build');
  document.body.classList.add('studio-edit');
  // Workshop framing must be menu-free (strategy 1)
  setCaptureMode(true);
  plugin.open();
  result={opened:true,captureMode:isCaptureMode()};
  break;
 case 'play':{
  // 游玩检验跟随工坊「当前场景」：payload.id 缺省 / 非法时回落莫西斯湖（与进入编辑相同）
  const id=playtestSceneId(payload?.id);
  setGroup(null);
  document.body.classList.remove('studio-edit');
  setCaptureMode(false);
  const placed=plugin.play?.(id);
  result={playing:true,scene:id,placed:placed||null,captureMode:isCaptureMode()};
  break;}
 case 'captureClean':{
  const on=payload===undefined?true:!!payload;
  setCaptureMode(on);
  // Keep studio-edit chrome CSS in sync when still framing
  if(on)document.body.classList.add('studio-edit');
  result={captureMode:isCaptureMode()};
  break;}
 case 'screenshot':{
  setCaptureMode(true);
  const png=grabCanvasPng();
  // Stay clean while still in studio-edit (series of shots); caller may send captureClean:false
  if(!document.body.classList.contains('studio-edit')){
   /* leave capture on for series; parent turns off via captureClean */
  }
  result={png,via:'canvas',captureMode:true};
  break;}
 case 'apply':current=structuredClone(validateRecipe(payload));plugin.apply(effectiveSettings(current,baseline));result={settings:plugin.settings(),geometryUnchanged:true};break;
 case 'baseline':plugin.apply(baseline);result={settings:plugin.settings()};break;
 case 'save':{if(!current)throw Error('先预览当前管线');const data=plugin.encode(),validation=plugin.validate(data);if(!validation.passed)throw Error(validation.message);const row=store.save(plugin.id,data,current.goal,validation,{...current,baseline},plugin.settings());window.parent.dispatchEvent(new CustomEvent('tm.experiments.changed',{detail:{id:row.id}}));result={id:row.id,validation,scope:'编码往返；通行与性能待实测'};break;}
 default:if(action.startsWith('cap.')&&plugin.capabilities){result=plugin.capabilities.handle(action,payload);break;}throw Error('未知管线操作');}
 if(result&&typeof result.then==='function'){result.then(r=>reply(id,r),err=>reply(id,null,err.message));return;}
 reply(id,result);
 }catch(err){reply(id,null,err.message);}};
 window.addEventListener('message',listener);return()=>{
  clearQuarter();
  style.remove();
  document.body.classList.remove('studio-edit');
  try{setCaptureMode(false);}catch{}
  window.removeEventListener('message',listener);
 };
}
