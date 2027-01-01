import {placementMenu} from './placementMenu.js';
import {editTarget,editColumn} from '../vendor/apostle-cities.js';
import {installTerraces,packCity,unpackCity} from '../vendor/apostle-cities.js';
import {seedMorrisQuays} from '../vendor/townscaper-rea-refactoring/src/build/morrisQuays.js';
import {createTrailEditor} from '../scene-authoring/trail-editor.js';
import {createPorticoPreview} from '../scene-authoring/portico-preview.js';
import {readPorticoDraft,porticoSites} from '../scene-authoring/portico-draft.js';
import {gardenLanding,mountainLanding} from '../scene-authoring/garden-landing.js';
import {createViewportOrbit} from '../scene-authoring/viewport-orbit.js';
import {resolveObjectHit,describeSceneObject} from '../scene-authoring/scene-objects.js';
import {styleMat} from '../style/materials.js';
import {validateRecipe,effectiveSettings,DEFAULT_SETTINGS} from '../scene-authoring/pipeline-model.js';
import {resolveSceneVersion} from '../scene-authoring/store.js';
import {mountSceneWorkbench} from '../scene-authoring/workbench.js?v=wb-r3';
import {createCapabilityRuntime} from '../scene-authoring/capability-runtime.js?v=cap-r2';
import {createObjectEditor} from '../scene-authoring/object-edits.js?v=sys-r1';
import {createGenericScene} from '../scene-authoring/generic-scene.js?v=viewport-r1';
import {getSceneObject} from '../scene-authoring/scene-objects.js';
import * as T from 'three';
// Morris lake construction on REACodeRefactoring (src/vendor/townscaper-rea-refactoring, unchanged):
// one grid, one voxel World; WorldMesh (terrain + buildings + baked AO/bounce), shore, outline,
// birds, vegetation, atmosphere, decor, effects and sound run in MorrisTownStage.
import {buildQuadGrid} from '../vendor/townscaper-rea-refactoring/src/core/grid.js';
import {decorateCells,buildCellIndex,pointInQuad} from '../vendor/townscaper-rea-refactoring/src/core/spatial.js';
import {World,MAX_LEVEL} from '../vendor/townscaper-rea-refactoring/src/core/world.js';
import {PALETTES,BUILD} from '../vendor/townscaper-rea-refactoring/src/core/palette.js';
import {installSceneStyle} from '../style/runtime.js?v=style-r1';
import {encodeWorld,decodeWorld} from '../vendor/townscaper-rea-refactoring/src/world/save.js';
import {MorrisTownStage} from './morrisTownStage.js?v=reacode-refactor-r2';
import {mountMorrisTownMenu} from './morrisTownscaperMenu.js?v=viewport-r2';
import {createMorrisTownLighting} from './morrisTownscaperLighting.js?v=reacode-refactor-r2';
import {migrateLegacyTown} from './morrisTownscaperLegacy.js?v=reacode-refactor-r1';
import {morrisViewer} from './morrisViewer.js';
import {onUiLayersChange,setGroup,isGroupOpen} from '../ui/uiLayers.js?v=ui-layers-r6-joystick';
import {P} from '../core/params.js';
const STORAGE='morris-townscaper-refactor-v1',SAVES='morris-townscaper-refactor-saves-v1';
const LEGACY_STORAGE='morris-townscaper-rea-v1',LEGACY_SAVES='morris-townscaper-saves-v1';
export const MORRIS_TOWN_GRID_RADIUS=28,MORRIS_TOWN_SCALE=3;
// Flat lake surface in town units: polar strips out to the shoreline, minus protected sites (~12k triangles instead of the ~82k grid).
function lakeSurfaceGeometry({edge,ratio,isProtected,scale,segments=256,rings=24}){
 const pos=[],at=(a,t)=>{const r=edge(a)*ratio*t;return[Math.cos(a)*r,Math.sin(a)*r];};
 for(let i=0;i<segments;i++){const a0=i/segments*Math.PI*2,a1=(i+1)/segments*Math.PI*2;for(let j=0;j<rings;j++){const t0=j/rings,t1=(j+1)/rings,p00=at(a0,t0),p01=at(a0,t1),p10=at(a1,t0),p11=at(a1,t1);
  for(const tri of j===0?[[p00,p11,p01]]:[[p00,p11,p01],[p00,p10,p11]]){const cx=(tri[0][0]+tri[1][0]+tri[2][0])/3,cz=(tri[0][1]+tri[1][1]+tri[2][1])/3;if(isProtected?.(cx,cz))continue;for(const [x,z]of tri)pos.push(x/scale,0,z/scale);}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g;}
export function installMorrisTownscaper({root,terrain,water,edge}){
 const scale=MORRIS_TOWN_SCALE,grid=decorateCells(buildQuadGrid({radius:MORRIS_TOWN_GRID_RADIUS,hexSize:1})),index=buildCellIndex(grid),world=new World(grid);world.palette=PALETTES.town;
 installTerraces(world);
 world.finishes=new Map();
 world.finishAt=(cell,h)=>world.finishes.get(cell.id+':'+h);
 const detailsKey=STORAGE+':details',lakeId='morris-lake';
 const snapshot=()=>({...world.snapshot(),finishes:new Map(world.finishes),decks:new Map(world.decks)});
 const restore=s=>{world.restore(s);world.finishes=new Map(s.finishes);world.decks=new Map(s.decks);stage.worldMesh.invalidate();};
 // 2026-12-19 用户要求：建筑基座入水并与山体融合——深度以层高的倍数传给 plinth 剖面。
 // 逐格自适应深度（单位：层高 L）：床面在可达范围内就连进河床（嵌入 0.5 场景米），
 // 深水区封顶 2.6L（约 3.9 场景米）并以褪色收尾。床面高程用地形笛卡尔高度。
 world.deepPlinth=(c)=>{
  const cx=c.pts.reduce((a,p)=>a+p.x,0)/c.pts.length*scale,cz=c.pts.reduce((a,p)=>a+p.z,0)/c.pts.length*scale;
  const bed=terrain.height?.(cx,cz);
  if(bed==null||!Number.isFinite(bed))return 1.6;
  const need=(terrain.waterY-bed+0.5)/(scale*0.5);
  return Math.min(2.6,Math.max(1.0,need));
 };
 // Anchor: town units -> island-local (lake surface, x3). The stage renders in its own untilted scene.
 const anchor=new T.Group();anchor.name='morris-townscaper-local-frame';anchor.position.y=water.position.y;anchor.scale.setScalar(scale);root.add(anchor);
 // 与 morrisLake 一致：台面水面外延进岸坡，遮住低于水面的床面环。
 const waterGeometry=edge?lakeSurfaceGeometry({edge,ratio:Math.min(1,terrain.lakeRatio+.04),isProtected:terrain.isProtected,scale}):water.geometry.clone().scale(1/scale,1/scale,1/scale);water.visible=false;
 const stage=new MorrisTownStage({world,grid,index,waterGeometry,anchor});globalThis.__tmMorrisStage=stage;   // 天气（积雪）从这里调 stage.snowUniform
 // Invisible copy in the game scene: patrol / hoof support raycasts keep hitting the real town surface.
 const mesh=new T.Mesh(stage.worldMesh.geometry,styleMat('morris.townscaper.pick-proxy','MeshBasicMaterial',{visible:false}));mesh.name='morris-user-townscaper-castle';mesh.userData.authoringPickProxy=true;mesh.userData.authoringLabel='湖上建筑与地形';mesh.userData.authoringKind='体素合并网格（只读）';anchor.add(mesh);
 stage.onGeometry=g=>{mesh.geometry=g;stage.focusPoint=null;};
 const withinLake=cell=>cell.pts.every(p=>terrain.inLake(p.x*scale,p.z*scale));
 const allowed=cell=>withinLake(cell)&&cell.pts.every(p=>!terrain.isProtected?.(p.x*scale,p.z*scale));
 const clip=()=>{for(const c of grid.cells)if(!allowed(c)&&world.solid[c.id]){world.solid[c.id]=0;world.rock[c.id]=0;world.river[c.id]=0;}world.touch();};
 const undo=[],redo=[];let pickingObject=false,pickCallback=null,pickDown=null,inspectingObject=false,active=false,color=0,mode='build',scene='town',storageError='',restoredSave=false,migrated=false,seededCastle=false,manualTime=null;
 const rebuild=()=>stage.update(0);
 const encode=()=>encodeWorld(world,scene);
 const load=str=>{scene=decodeWorld(str,world);world.finishes.clear();world.decks.clear();clip();};
 // Edit targets: the lake (default) or one of the Twelve Apostles masses (apostlesReacode.js, morrisViewer.apostles).
 // Every edit path below goes through `target`: world / anchor / allowed / pickRay / updateHover / rebuild / undo / redo.
 // 2026-12-19 用户要求：湖面建筑不要特别高。新建造限 4 层（约 6 米，高山峡谷湖泊中的低层水镇）；既有存档中的更高建筑保留不动。
// 2026-12-20 用户定夺：4 层硬顶冻住了改造前的老塔楼（点顶部无反应），放宽到 8 层（约 12 米，仍非高塔）；
// ?morrisMaxLevel=12 可自定义，0=恢复原始 12 层不限。
const MORRIS_TOWN_MAX_LEVEL=(()=>{const q=new URLSearchParams(globalThis.location?.search||'').get('morrisMaxLevel');if(q===null)return 8;const v=Number(q);return Number.isFinite(v)&&v>0?Math.min(12,Math.round(v)):8;})();
const morrisTarget={id:'morris',kind:'morris',name:'莫西斯湖',world,anchor,snapshot,restore,allowed,maxLevel:()=>MORRIS_TOWN_MAX_LEVEL,clip,pickRay:r=>stage.pickRay(r),updateHover:(h,m)=>stage.updateHover(h,m),rebuild:()=>rebuild(),undo,redo,setEditing(){}};
 let target=morrisTarget;
 const versionId=new URLSearchParams(location.search).get('sceneVersion');
 let pinnedVersion=null;
 if(versionId){try{pinnedVersion=resolveSceneVersion(localStorage,'morris-lake',versionId);}catch(e){storageError=e.message;}}
 // 2026-12-19 湖面缩到 2/3：clip() 会裁掉新岸线外的建筑。首次加载前把当前存档
 // 原样存进方案列表备份一次，用户可随时读回大湖时代的完整小镇。
 try{if(!localStorage.getItem('tm.morris.reshape-backup-v1')){
  const cur=localStorage.getItem(STORAGE);
  if(cur){const rows=JSON.parse(localStorage.getItem(SAVES)||'[]');if(Array.isArray(rows)){rows.unshift({id:'reshape-'+Date.now(),name:'湖面改造前备份 · 大湖时代',time:Date.now(),data:cur});localStorage.setItem(SAVES,JSON.stringify(rows));}}
  localStorage.setItem('tm.morris.reshape-backup-v1','1');
 }}catch(e){console.warn('改造前备份失败',e);}
 const preview=versionId||new URLSearchParams(location.search).get('morrisTown');
 let disk,details;
 try{disk=localStorage.getItem(STORAGE);details=localStorage.getItem(detailsKey);}catch{}
 try{const saved=pinnedVersion?.data||new URLSearchParams(location.search).get('morrisTown')||localStorage.getItem(STORAGE);if(saved){load(saved);restoredSave=true;}}catch{storageError='存档无法读取';pinnedVersion=null;world.reset();}
 if(restoredSave&&!preview&&details){
  try{
   const entry=JSON.parse(details);
   if(entry.base===disk){
    const probe=new World(grid);
    unpackCity(lakeId,probe,entry.raw);
    world.finishes=probe.finishes;world.decks=probe.decks;
   }
  }catch{storageError='建筑风格存档读取失败';}
 }
 if(!versionId&&!restoredSave){try{const legacy=localStorage.getItem(LEGACY_STORAGE);if(legacy&&migrateLegacyTown(legacy,world)){clip();restoredSave=migrated=true;localStorage.setItem(STORAGE,encode());disk=localStorage.getItem(STORAGE);}}catch{storageError='旧版存档无法迁移';world.reset();}}
 // Named saves from the original REACode menu move to v5 once; the old list is kept untouched as a backup.
 try{if(!localStorage.getItem(SAVES)){const old=JSON.parse(localStorage.getItem(LEGACY_SAVES)||'[]');if(Array.isArray(old)&&old.length){const probe=new World(grid);const rows=[];for(const r of old){try{if(r&&typeof r.data==='string'&&migrateLegacyTown(r.data,probe)){rows.push({id:r.id,name:r.name,time:r.time,data:encodeWorld(probe,'town'),migratedFrom:'reacode-v3'});}}catch{}}localStorage.setItem(SAVES,JSON.stringify(rows));}}}catch{}
 // Only seed an empty lake. Explicit preview never writes to storage at startup.
 const quays=!restoredSave&&!versionId&&!storageError ? seedMorrisQuays(world,allowed) : null;
 seededCastle=!!quays?.count;
 let mountain=null;
 rebuild();
 if(versionId){const banner=document.createElement('p');banner.id='scene-version-status';banner.style.cssText='position:fixed;top:4px;left:30%;z-index:250;background:#f4e9cf;color:#25483e;padding:8px';banner.textContent=pinnedVersion?'莫里斯固定版本 · '+versionId:'固定版本加载失败 · '+storageError+'（当前显示本机工作区）';document.body.append(banner);}
 const panel=document.createElement('section');panel.id='morris-townscaper';panel.style.cssText='position:fixed;left:14px;bottom:65px;z-index:230;background:#f4e9cfee;color:#25483e;padding:10px;border-radius:10px;max-width:340px;font:13px system-ui';
 const toggle=document.createElement('button');toggle.textContent='Townscaper · 开始建城';panel.append(toggle);const body=document.createElement('div');body.hidden=true;panel.append(body);
 const info=document.createElement('div');info.textContent='左键划动建造 · Shift/右键删单层 · 右键拖动旋转（REACode 重构版）';body.append(info);
 function button(label,fn){const b=document.createElement('button');b.textContent=label;b.style.margin='3px';b.onclick=fn;body.append(b);return b;}
 const status=document.createElement('div');status.textContent=storageError||(migrated?'旧版存档已迁移到重构版网格':'');body.append(status);
 // Keep the original v5 record readable by scene versions. Pair the optional
 // per-storey styles and platforms with the exact version they decorate.
 function writeLake(){
  if(preview)throw Error('预览模式，请先返回本机工作区');
  if(storageError)throw Error(storageError);
  if(localStorage.getItem(STORAGE)!==disk||localStorage.getItem(detailsKey)!==details)throw Error('其他页面已修改存档，请先备份');
  const base=encode();
  const next=world.finishes.size||world.decks.size?JSON.stringify({base,raw:packCity(lakeId,world)}):null;
  if(next!==details){
   if(next===null)localStorage.removeItem(detailsKey);
   else localStorage.setItem(detailsKey,next);
  }
  try{localStorage.setItem(STORAGE,base);}
  catch(error){
   if(details===null)localStorage.removeItem(detailsKey);
   else localStorage.setItem(detailsKey,details);
   throw error;
  }
  disk=base;details=next;
 }
 globalThis.__tmLakeBuilder={
  read:()=>packCity(lakeId,world),
  allowed:id=>!!grid.cells[id]&&allowed(grid.cells[id]),
  maxLevel:MORRIS_TOWN_MAX_LEVEL,
  save(raw,expected){
   if(expected!==this.read())throw Error('湖区已变化，请先备份');
   const probe=new World(grid);
   unpackCity(lakeId,probe,raw);
   for(const cell of grid.cells){
    if(probe.solid[cell.id]&&!allowed(cell))throw Error('建筑超出湖区或进入保护区');
    if(probe.top(cell)>Math.max(world.top(cell),MORRIS_TOWN_MAX_LEVEL))throw Error('超过湖区限高');
   }
   const old=snapshot();
   try{
    restore({...probe.snapshot(),finishes:probe.finishes,decks:probe.decks});
    rebuild();writeLake();
   }catch(error){restore(old);rebuild();throw error;}
   undo.push(old);if(undo.length>60)undo.shift();redo.length=0;
  }
 };
 const persist=()=>{if(target!==morrisTarget){const ok=target.persist();status.textContent=ok?'已保存到本机（'+target.name+'）':'本机存储不可用';return ok;}rebuild();try{if(versionId){status.textContent='固定版本预览：修改仅留在本次编辑；请保存实验快照';return false;}writeLake();status.textContent='已保存到本机';return true;}catch(error){status.textContent='保存失败：'+error.message;return false;}};
 const remember=()=>{target.undo.push(target.snapshot());if(target.undo.length>60)target.undo.shift();target.redo.length=0;};
 for(const tool of ['build','erase','paint','rock'])button({build:'建造',erase:'拆除',paint:'涂色',rock:'岩石'}[tool],()=>{mode=tool;status.textContent={build:'建造',erase:'拆除',paint:'涂色',rock:'岩石'}[tool];});
 button('撤销',()=>{const t=target;if(t.undo.length){t.redo.push(t.snapshot());t.restore(t.undo.pop());persist();}});button('重做',()=>{const t=target;if(t.redo.length){t.undo.push(t.snapshot());t.restore(t.redo.pop());persist();}});
 button('清空',()=>{if(target.kind==='apostles'&&!confirm('恢复十二门徒全部城区的初始布局？'))return;remember();if(target!==morrisTarget){target.reset();status.textContent='已恢复初始布局（'+target.name+'）';return;}world.reset();world.finishes.clear();world.decks.clear();persist();});
 button('导出',()=>{const blob=new Blob([target===morrisTarget?encode():target.encode()],{type:'text/plain'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=target===morrisTarget?'morris-castle.town':target.id.replace(':','-')+'.town';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 const importText=text=>{if(target!==morrisTarget){status.textContent='请直接在所选场景中编辑';return false;}const snap=snapshot();try{try{load(text);}catch{if(!migrateLegacyTown(text,world))throw Error('format');clip();}undo.push(snap);if(undo.length>60)undo.shift();redo.length=0;persist();return true;}catch{restore(snap);rebuild();return false;}};
 const input=document.createElement('input');input.type='file';input.accept='.town,.txt';input.hidden=true;body.append(input);button('导入',()=>input.click());input.onchange=async()=>{if(!importText(await input.files[0].text()))status.textContent='无法导入：存档不匹配';input.value='';};
 const colors=document.createElement('div');body.append(colors);world.palette.colors.forEach((hex,i)=>{const b=document.createElement('button');b.title=`颜色 ${i+1}`;b.style.cssText=`background:${hex};width:21px;height:21px;margin:2px;border:1px solid #fff`;b.onclick=()=>{color=i;status.textContent=`颜色 ${i+1}`;};colors.append(b);});
 const saveToggle=document.createElement('button');saveToggle.textContent='保存菜单';saveToggle.style.margin='3px';panel.insertBefore(saveToggle,body);
 const saveMenu=document.createElement('div');saveMenu.hidden=true;saveMenu.style.cssText='border-top:1px solid var(--panel-line);margin-top:8px;padding-top:8px';panel.append(saveMenu);
 const saveName=document.createElement('input');saveName.type='text';saveName.placeholder='城堡名称';saveName.maxLength=60;saveName.setAttribute('aria-label','城堡名称');for(const event of ['keydown','keyup'])saveName.addEventListener(event,e=>e.stopPropagation());saveName.style.cssText='width:95%;box-sizing:border-box;margin-bottom:6px';saveMenu.append(saveName);
 const saveList=document.createElement('select');saveList.setAttribute('aria-label','已保存的城堡');saveList.style.cssText='width:95%;display:block;margin:6px 0';
 const saveStatus=document.createElement('div');saveStatus.setAttribute('role','status');
 const readSaves=()=>{const rows=JSON.parse(localStorage.getItem(SAVES)||'[]');if(!Array.isArray(rows)||rows.some(r=>!r||typeof r.id!=='string'||typeof r.name!=='string'||typeof r.data!=='string'||!Number.isFinite(r.time)))throw Error('invalid saves');return rows;};
 function refreshSaves(selected){try{const rows=readSaves();saveList.replaceChildren();for(const row of rows){const option=document.createElement('option');option.value=row.id;option.textContent=row.name+' · '+new Date(row.time).toLocaleString();saveList.append(option);}if(!rows.length){const option=document.createElement('option');option.value='';option.textContent='暂无已保存方案';saveList.append(option);}if(selected)saveList.value=selected;}catch{saveStatus.textContent='无法读取本机方案，仍可导出当前城堡';}}
 function saveButton(label,action){const b=document.createElement('button');b.textContent=label;b.style.margin='3px';b.onclick=action;saveMenu.append(b);return b;}
 saveButton('保存新方案',()=>{try{const rows=readSaves(),time=Date.now(),id=globalThis.crypto?.randomUUID?.()||String(time)+'-'+Math.random().toString(36).slice(2),name=saveName.value.trim()||'未命名城堡';rows.unshift({id,name,time,data:encode()});localStorage.setItem(SAVES,JSON.stringify(rows));refreshSaves(id);saveStatus.textContent='已保存「'+name+'」到本机';}catch{saveStatus.textContent='保存失败，本机空间不可用；请导出当前城堡';}});
 saveMenu.append(saveList);
 saveButton('读取选中方案',()=>{const row=(()=>{try{return readSaves().find(r=>r.id===saveList.value);}catch{return null;}})();if(!row){saveStatus.textContent='请先保存或选择一个方案';return;}if(importText(row.data)){saveName.value=row.name;saveStatus.textContent='已读取「'+row.name+'」，可用撤销恢复';}else saveStatus.textContent='读取失败，当前城堡已保留';});
 saveButton('导出当前城堡',()=>[...body.querySelectorAll('button')].find(b=>b.textContent==='导出').click());
 saveButton('导入城堡文件',()=>input.click());
 const storageHint=document.createElement('div');storageHint.textContent='方案保存在当前浏览器；导出文件可备份或转移。';storageHint.style.cssText='font-size:12px;margin-top:6px';saveMenu.append(saveStatus,storageHint);
 saveToggle.onclick=()=>{saveMenu.hidden=!saveMenu.hidden;if(!saveMenu.hidden)refreshSaves();};
 toggle.onclick=()=>{if(!active&&target===morrisTarget&&morrisViewer.apostles&&(selectedBuild==='apostles'||selectedBuild.startsWith('apostle:'))){selectTarget(selectedBuild);return;}active=!active;target.setEditing(active);if(active){manualTime='day';stage.setTimeOfDay('day');menu.syncLighting('day');}else{manualTime=null;menu.restoreCamera();target.updateHover(null);}body.hidden=!active;toggle.textContent=active?'Townscaper · 结束建造':'Townscaper · 开始建城';if(!active){stage.updateHover(null);saveMenu.hidden=target!==morrisTarget;if(!saveMenu.hidden)refreshSaves();}};document.body.append(panel);
 // 建城菜单可收起：右上角「－」收成一个小按钮「建城菜单 ▸」，再点展开；状态记在本机
 {const KEY='tm.morris.panel.collapsed';const fold=document.createElement('button');fold.type='button';fold.id='morris-townscaper-fold';
  const apply=c=>{for(const ch of panel.children)if(ch!==fold)ch.style.display=c?'none':'';fold.textContent=c?'建城菜单 ▸':'－';fold.title=c?'展开建城菜单':'收起建城菜单';fold.setAttribute('aria-expanded',String(!c));
   fold.style.cssText=c?'margin:0;padding:6px 12px;border:0;border-radius:8px;background:transparent;color:#25483e;font:600 13px/1 system-ui;cursor:pointer':'position:absolute;top:6px;right:6px;margin:0;width:24px;height:24px;padding:0;border:0;border-radius:6px;background:rgba(37,72,62,.12);color:#25483e;font:700 15px/24px system-ui;cursor:pointer';
   panel.style.padding=c?'2px':'10px 38px 10px 10px';try{localStorage.setItem(KEY,c?'1':'0');}catch{}};
  let collapsed=false;try{collapsed=localStorage.getItem(KEY)==='1';}catch{}
  fold.onclick=e=>{e.stopPropagation();collapsed=!collapsed;apply(collapsed);};panel.append(fold);apply(collapsed);}
 const menu=mountMorrisTownMenu({panel,body,world,stage,anchor,getWorld:()=>target.world,getAnchor:()=>target.anchor,isMorris:()=>target===morrisTarget,setColor:i=>color=i,setTool:key=>{
   mode=key;
   status.textContent=({deck:'点屋顶改露台，点侧墙接回廊',basin:'点围合院落切换水院与花园',replace:'选地基风格后点整栋换样',paint:'点击墙面逐层刷色',build:'点屋顶加层，点侧墙延伸',erase:'点击拆除一层',rock:'添加岩石'})[key];
 },setTime:m=>{manualTime=m;},getScene:()=>scene,setScene:s=>{scene=s;},remember,persist,clip,allowed,activate(){if(!active)toggle.click();},returnToPlayer(){setGroup(null);}});
 // Build target dropdown (bottom-left panel): 莫西斯湖 / 十二门徒 · <mass>; the apostles appear once they are built.
 const targetRow=document.createElement('label');targetRow.style.cssText='display:block;margin:0 0 6px';targetRow.textContent='场景选择 ';
 const targetSelect=document.createElement('select');targetSelect.id='morris-town-target';targetSelect.setAttribute('aria-label','场景选择');targetSelect.style.cssText='max-width:220px';targetRow.append(targetSelect);panel.insertBefore(targetRow,panel.firstChild);
 const entry=new URLSearchParams(location.search);
 const parisTarget=()=>{const id='apostle:'+entry.get('district');return morrisViewer.apostles?.target(id)?.state.city?id:'apostles';};
 let listed='',selectedBuild=entry.get('tour')==='paris'?parisTarget():target.id,buildGroupOpen=false;
 const sceneSave=document.createElement('button');sceneSave.id='build-save-scene';sceneSave.type='button';sceneSave.textContent='保存当前场景';targetRow.after(sceneSave);
 const sceneNote=document.createElement('p');sceneNote.id='build-scene-status';sceneNote.setAttribute('role','status');sceneNote.style.cssText='font-size:12px;max-width:290px;line-height:1.5';sceneSave.after(sceneNote);
 const placement=placementMenu(sceneSave,targetSelect,sceneNote,()=>morrisViewer.apostles);
 sceneSave.onclick=()=>{const ed=(morrisViewer.buildEditors||[]).find(e=>e.id===selectedBuild);try{const ok=ed?ed.save():persist();sceneNote.textContent=ok===true?'已保存当前场景到本机':ed?'保存未完成，请查看场景保存提示或导出备份':status.textContent;}catch(error){sceneNote.textContent='保存失败：'+error.message;}};
 // 「鼠标编辑」显式开关：编辑器的 editToggle 能力存在时显示；关 = 场景点击纯浏览不编辑
 const editToggle=document.createElement('button');editToggle.id='build-edit-toggle';editToggle.type='button';editToggle.style.display='none';editToggle.style.marginLeft='6px';sceneSave.after(editToggle);
 const syncEditToggle=()=>{const ed=(morrisViewer.buildEditors||[]).find(e=>e.id===selectedBuild);const cap=ed?.editToggle;editToggle.style.display=cap?'':'none';if(cap)editToggle.textContent='鼠标编辑：'+(cap.isOn()?'开':'关');};
 editToggle.onclick=()=>{const ed=(morrisViewer.buildEditors||[]).find(e=>e.id===selectedBuild);const cap=ed?.editToggle;if(!cap)return;const on=cap.set(!cap.isOn());editToggle.textContent='鼠标编辑：'+(on?'开':'关');sceneNote.textContent=on?'鼠标编辑已开：左键加块 · 右键删块 · 编辑面板里可切「山体地形」捏山':'鼠标编辑已关：场景里点击只做镜头操作，不再编辑';};
 const refreshTargets=()=>{const list=[{id:'morris',name:'莫西斯湖'},...(morrisViewer.apostles?[{id:'apostles',name:'十二门徒 · 六城联编'},...morrisViewer.apostles.list().filter(t=>morrisViewer.apostles.target(t.id).state.city)]:[]),...(morrisViewer.fusionTargets||[]).map(t=>({id:t.id,name:t.name}))],editors=(morrisViewer.buildEditors||[]).filter(e=>!(morrisViewer.fusionTargets||[]).some(t=>t.replaces===e.id)),key=[...list,...editors].map(t=>t.id).join('|');if(key===listed)return;listed=key;targetSelect.replaceChildren();
  const add=(parent,t)=>{const o=document.createElement('option');o.value=t.id;o.textContent=t.name;parent.append(o);};for(const t of list)add(targetSelect,t);
  if(editors.length){const g=document.createElement('optgroup');g.label='场景编辑器';for(const t of editors)add(g,t);targetSelect.append(g);}
  targetSelect.value=selectedBuild;
  if(buildGroupOpen&&morrisViewer.apostles&&selectedBuild==='apostles'&&target!==morrisViewer.apostles.root)selectTarget(parisTarget());
 };
 const selectTarget=id=>{
  // 融合目标顶替旧编辑器（高山圣城：山形笔刷 → 融合建造），旧 id 进来也落到融合目标
  {const rep=(morrisViewer.fusionTargets||[]).find(t=>t.replaces===id);if(rep)id=rep.id;}
  const editors=morrisViewer.buildEditors||[],editor=editors.find(t=>t.id===id);
  for(const ed of editors)if(ed!==editor)ed.close?.();
  if(editor){placement.hidden=true;menu.cityMode(false);if(active)toggle.click();selectedBuild=id;menu.hud.dataset.buildScene=id;targetSelect.value=id;menu.hud.classList.add('native-build-target');body.hidden=true;toggle.hidden=true;saveToggle.hidden=true;saveMenu.hidden=true;
   let ft=null;try{ft=editor.frameTarget?.();}catch(error){console.warn('[build-menu] frameTarget 计算失败',error);}if(ft?.root){try{frameRootBox(ft,editor.sceneId||editor.id);}catch(error){console.warn('[build-menu] 编辑器自定义取景失败，回落场景取景',error);if(editor.sceneId)frameScene(editor.sceneId);}}else if(editor.sceneId)frameScene(editor.sceneId);editor.open();syncEditToggle();sceneNote.textContent='正在编辑：'+editor.name+'。在场景或编辑面板中用鼠标操作，完成后保存当前场景。';return;}
  const fusion=(morrisViewer.fusionTargets||[]).find(t=>t.id===id);const focus=morrisViewer.apostles?.target(id)?.state;
  // District choices move the camera. All districts share selection, undo and save.
  const next=fusion||(id==='morris'?morrisTarget:id==='apostles'||focus?.city?morrisViewer.apostles?.root:morrisViewer.apostles?.target(id));if(!next){targetSelect.value=selectedBuild;return;}
  if(next!==target){stroke=null;target.updateHover(null);target.setEditing(false);target=next;target.setEditing(active);}
  selectedBuild=id;menu.hud.dataset.buildScene=id;menu.hud.classList.remove('native-build-target');toggle.hidden=false;saveToggle.hidden=target!==morrisTarget;if(target!==morrisTarget)saveMenu.hidden=true;editToggle.style.display='none';
  if(!active)toggle.click();body.hidden=false;menu.cityMode(next.kind==='apostles',focus?.style);status.textContent='正在编辑：'+target.name;targetSelect.value=id;
  placement.hidden=next.kind!=='apostles';
  sceneSave.textContent=next.kind==='apostles'?'保存十二门徒全城':'保存当前场景';
  if(id==='apostles')frameScene('apostles');else if(focus?.city)frameRootBox({root:focus.rock,box:new T.Box3().setFromObject(focus.rock)},id);else if(target.sceneId){try{frameScene(target.sceneId,{preserveCamera:true});}catch(error){console.warn('[build-menu] 融合目标取景失败',error);}}else menu.view.frameTown();
  sceneNote.textContent='左键点选/划动建造，Shift或右键点击删块；右键拖动旋转，中键平移，滚轮缩放。改动会自动保存，也可点击保存当前场景。';
 };
 targetSelect.onchange=()=>{try{selectTarget(targetSelect.value);}catch(error){sceneNote.textContent='无法进入场景：'+error.message;}};
 for(const ev of['pointerdown','focus'])targetSelect.addEventListener(ev,()=>refreshTargets());
 for(const ev of['keydown','keyup'])targetSelect.addEventListener(ev,e=>e.stopPropagation());
 refreshTargets();
 const offLayers=onUiLayersChange(({group,captureMode})=>{if(captureMode)return;const opening=group==='build'&&!buildGroupOpen;buildGroupOpen=group==='build';if(group==='build'){refreshTargets();if(opening){const fold=document.getElementById('morris-townscaper-fold');if(fold?.getAttribute('aria-expanded')==='false')fold.click();try{selectTarget(selectedBuild);}catch(error){sceneNote.textContent=error.message;}}}else{if(active)toggle.click();for(const ed of morrisViewer.buildEditors||[])ed.close?.();menu.restoreCamera();morrisViewer.planetCamera=null;morrisViewer.orbitInput=null;restorePlanetFog();morrisViewer.returnToPlayer?.();}});
 // A restored build tab may already be open before this listener mounts.
 if(isGroupOpen('build'))queueMicrotask(()=>{
   if(!isGroupOpen('build')||buildGroupOpen)return;
   buildGroupOpen=true;refreshTargets();
   if(morrisViewer.apostles&&selectedBuild==='apostles'&&target!==morrisViewer.apostles.root)selectTarget(parisTarget());
 });
 const ray=new T.Raycaster(),ndc=new T.Vector2(),inv=new T.Matrix4();let down=null,stroke=null;
 const isCanvas=e=>e.target===morrisViewer.renderer?.domElement;
 function pick(e){const camera=morrisViewer.camera;if(!camera)return null;const rect=e.target.getBoundingClientRect();ndc.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(ndc,camera);if(target.pickWorldRay)return target.pickWorldRay(ray.ray);const a=target.anchor;a.updateWorldMatrix(true,false);const local=ray.ray.clone().applyMatrix4(inv.copy(a.matrixWorld).invert());local.direction.normalize();const hit=target.pickRay(local);return hit&&target.allowed(hit.cell)?hit:null;}
 // REACodeRefactoring/src/world/app.js applyAt(): build fills the clicked empty level or stacks; erase removes one voxel; paint recolours the column.
 function apply(hit,erase=false){if(!hit||!stroke)return;
  // 融合目标（citadelFusion）：点在侧墙上 → hit.place 是贴墙的同层空格，盖房 / 岩石落在那一格
  if(hit.place&&!erase&&(mode==='build'||mode==='rock'))hit={...hit,cell:hit.place.cell,level:hit.place.level,place:null};const world=hit.world||target.world,maxLevel=hit.maxLevel||target.maxLevel,cell=hit.cell,tool=erase?'erase':mode,key=(hit.leaf?.id||'')+cell.id+':'+tool;if(stroke.edits.has(key))return;
  target.capture?.(stroke.snapshot,hit.leaf);
  if(hit.leaf?.state.city&&tool!=='rock'){
    const resolved=editTarget(world,hit,tool);
    if(!resolved||!hit.leaf.allowed(resolved.cell))return;
    const style=hit.leaf.state.style;
    const brush=menu.brush()||{id:style,palette:world.palette};
    const result=editColumn(world,resolved,tool,color,brush,style,maxLevel);
    if(result.error){status.textContent=result.error;return;}
    stroke.edits.add(key);stroke.changed=true;
    hit.leaf.state.wm.invalidate();target.rebuild(hit);status.textContent=result;return;
  }
  const top=world.top(cell),level=Math.max(1,Math.min(MAX_LEVEL,hit.level||top||1));
  if(tool==='build'||tool==='rock'){const lv=!world.isSolid(cell,level)?level:Math.min(MAX_LEVEL,top+1);if(lv<1||world.isSolid(cell,lv)||lv>maxLevel(cell))return;
   // rock: a terrain voxel (terrain pipeline: cliffs / strata / turf); build: a Townscaper house voxel in the chosen colour
   if(tool==='rock')world.setSolid(cell,lv,true,{rock:true});else{world.setSolid(cell,lv,true);if(lv>=2||world.ground(cell)>0)world.color[cell.id]=color;}}
  else if(tool==='erase'){const target=world.isSolid(cell,level)?level:top;if(!target)return;world.setSolid(cell,target,false);
   world.finishes?.delete(cell.id+':'+target);world.decks?.delete(cell.id+':'+target);
   if(!world.ground(cell))world.river[cell.id]=0;}
  else{
   let changed=false;
   if(world.finishes)for(let h=1;h<=top;h++){
    const finish=world.finishAt(cell,h);
    if(finish&&finish.color!==color){world.finishes.set(cell.id+':'+h,{...finish,color});changed=true;}
   }
   if(!changed&&world.color[cell.id]===color)return;
   world.color[cell.id]=color;world.touch();
  }
  stroke.edits.add(key);stroke.changed=true;target.rebuild(hit);}
 const onDown=e=>{if(!active||inspectingObject||pickingObject||!isCanvas(e))return;if(e.button===2){down={x:e.clientX,y:e.clientY};return;}if(e.button!==0||e.altKey)return;stroke={snapshot:target.capture?[]:target.snapshot(),edits:new Set(),changed:false};apply(pick(e),e.shiftKey);e.preventDefault();e.stopImmediatePropagation();};
 const onMove=e=>{if(!active||inspectingObject||pickingObject||!isCanvas(e))return;const hit=pick(e);target.updateHover(hit,e.shiftKey?'erase':mode==='rock'?'build':mode);if(stroke){apply(hit,e.shiftKey);e.preventDefault();e.stopImmediatePropagation();}};
 const finish=()=>{if(stroke?.changed){target.undo.push(stroke.snapshot);if(target.undo.length>60)target.undo.shift();target.redo.length=0;persist();}stroke=null;};
 const onUp=e=>{if(inspectingObject||pickingObject)return;if(stroke){finish();e.preventDefault();e.stopImmediatePropagation();return;}if(!active||!down||!isCanvas(e))return;const start=down;down=null;if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>5)return;stroke={snapshot:target.capture?[]:target.snapshot(),edits:new Set(),changed:false};apply(pick(e),true);finish();e.preventDefault();e.stopImmediatePropagation();};
 const onCancel=()=>{finish();down=null;stage.updateHover(null);};
 const context=e=>{if(active&&isCanvas(e))e.preventDefault();};
 window.addEventListener('pointerdown',onDown,true);window.addEventListener('pointerup',onUp,true);window.addEventListener('pointermove',onMove,true);window.addEventListener('pointercancel',onCancel,true);window.addEventListener('blur',onCancel);window.addEventListener('contextmenu',context,true);
 // Render hooks read by main.js: the town is drawn after the main pass; near the lake the main pass stays direct so depth is shared.
 const center=new T.Vector3();
 morrisViewer.townOverlayActive=camera=>!!camera&&stage.visible&&!morrisViewer.planetCamera?.scene&&!morrisViewer.planetCamera?.object&&camera.position.distanceTo(root.getWorldPosition(center))<1400;
 morrisViewer.renderTownOverlay=({renderer,camera})=>{if(morrisViewer.townOverlayActive(camera))stage.renderOverlay({renderer,camera});};
 // Entering Morris Lake: the main pass uses the build-time (REACodeRefactoring) lighting as well, with hysteresis at the shore.
 const lighting=createMorrisTownLighting({group:anchor,world});waterGeometry.computeBoundingSphere();
 const lakeRadius=()=>waterGeometry.boundingSphere.radius*anchor.getWorldScale(new T.Vector3()).x;let inLake=false;
 const updateInLake=camera=>{if(!camera||!stage.visible||morrisViewer.planetCamera?.scene||morrisViewer.planetCamera?.object)return inLake=false;const d=camera.position.distanceTo(root.getWorldPosition(center)),r=lakeRadius();inLake=(target===morrisTarget&&((!!morrisViewer.applyTownCamera&&!morrisViewer.planetCamera)||active))||d<(inLake?r*2.1:r*1.8);return inLake;};
 morrisViewer.isInMorrisLake=()=>inLake;
 morrisViewer.beginTownRender=({scene,renderer,camera})=>updateInLake(camera)?lighting.beginRender({scene,renderer}):null;
 let last=performance.now()/1000,lastMode=null,targetPoll=0;
 const autoMode=()=>P.timeOfDay<.2||P.timeOfDay>.85?'night':P.timeOfDay>.65?'dusk':'day';
 const authoringSettings=()=>({waves:stage.waves.visible,reflection:stage.reflection.visible,time:stage.timeOfDay,outline:stage.outline.ink.visible,grid:stage.gridLines.visible,vegetation:stage.vegetation.group.visible,birds:stage.birds.visible,fog:stage.atmosphere.fog.visible,snow:stage.atmosphere.snow.visible,fire:stage.effects.fire.visible});
 const applyAuthoringSettings=settings=>{for(const [k,v]of Object.entries(settings)){if(k==='time')menu.view.setTimeOfDay(v);else stage.setDebug(k,v);}};
 if(pinnedVersion?.settings){try{applyAuthoringSettings(pinnedVersion.settings);}catch{storageError='固定版本参数无法读取';}}
 else if(pinnedVersion?.recipe){try{validateRecipe(pinnedVersion.recipe);applyAuthoringSettings(effectiveSettings(pinnedVersion.recipe,pinnedVersion.recipe.baseline||DEFAULT_SETTINGS));}catch{storageError='固定版本管线参数无法读取';}}
 morrisViewer.sceneVersion=()=>({requested:versionId,loaded:pinnedVersion?.id||null,data:encode(),settings:authoringSettings()});
 let objectMarker=null;const clearObjectFocus=(restoreCamera=true)=>{inspectingObject=false;if(objectMarker){objectMarker.removeFromParent();objectMarker.geometry.dispose();objectMarker.material.dispose();objectMarker=null;}if(restoreCamera)menu.restoreCamera();};
 const focusObject=(object,localBounds=object.userData.authoringBounds,{frame=true}={})=>{object.updateWorldMatrix(true,true);const stored=localBounds,bounds=stored?new T.Box3(new T.Vector3().fromArray(stored.min),new T.Vector3().fromArray(stored.max)).applyMatrix4(object.matrixWorld):new T.Box3().setFromObject(object);if(bounds.isEmpty())throw Error('该对象暂缺可定位的几何边界');clearObjectFocus(frame);inspectingObject=true;target.updateHover(null);anchor.updateWorldMatrix(true,false);const center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3()),scale=anchor.getWorldScale(new T.Vector3()).x;if(frame){menu.view.target.copy(anchor.worldToLocal(center));menu.view.distance=Math.max(6,size.length()/scale*1.7);menu.view.pitch=.16;menu.view.updateCamera();}const markerBounds=stored?new T.Box3(new T.Vector3().fromArray(stored.min),new T.Vector3().fromArray(stored.max)):bounds.clone().applyMatrix4(object.matrixWorld.clone().invert());objectMarker=new T.Box3Helper(markerBounds,0x87e6cb);objectMarker.name='workshop-object-selection';objectMarker.material.depthTest=false;objectMarker.renderOrder=1000;object.add(objectMarker);};
 const setObjectPicking=(on,callback=null)=>{pickingObject=on;pickCallback=callback;pickDown=null;};
 const pickObjectDown=e=>{if(!pickingObject||e.button!==0||!isCanvas(e))return;pickDown={x:e.clientX,y:e.clientY};e.preventDefault();e.stopImmediatePropagation();};
 const pickObjectUp=e=>{if(!pickingObject||e.button!==0||!pickDown||!isCanvas(e))return;const start=pickDown;pickDown=null;e.preventDefault();e.stopImmediatePropagation();if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>6)return;try{
  const rect=e.target.getBoundingClientRect(),picker=new T.Raycaster();picker.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),morrisViewer.camera);let sceneRoot=anchor;while(sceneRoot.parent)sceneRoot=sceneRoot.parent;sceneRoot.updateWorldMatrix(true,true);
  const hit=picker.intersectObject(sceneRoot,true).find(h=>{if(!h.object.isMesh)return false;for(let o=h.object;o;o=o.parent)if(!o.visible)return false;const material=Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex||0]:h.object.material;return material?.visible!==false||h.object.userData.authoringPickProxy;});
  const row=hit&&resolveObjectHit(hit);if(!row){pickCallback?.(null,'未选中物件，请点击实体表面。');return;}focusObject(row.object,row.bounds,{frame:false});pickingObject=false;pickCallback?.(describeSceneObject(row));
 }catch(error){pickCallback?.(null,error.message);}};
 window.addEventListener('pointerdown',pickObjectDown,true);window.addEventListener('pointerup',pickObjectUp,true);
 // 能力执行接口：场景工坊的改造 Worker 只经此处预览 / 对照 / 放弃 / 确认写入（scene-authoring/capability-runtime.js）
 const capabilities=createCapabilityRuntime({world,grid,stage,allowed,load,encode,rebuild,remember:()=>{selectTarget('morris');remember();},persist:()=>{selectTarget('morris');persist();},frame:ids=>{let x=0,z=0,y=0,n=0;for(const id of ids){const c=grid.cells[id];if(!c)continue;x+=c.cx;z+=c.cz;const m=world.solid[id];y+=m?(32-Math.clz32(m))*.5:0;n++;}if(!n)return;let r=0;for(const id of ids){const c=grid.cells[id];if(c)r=Math.max(r,Math.hypot(c.cx-x/n,c.cz-z/n));}menu.view.target.set(x/n,y/n,z/n);menu.view.distance=Math.max(9,r*2.6+8);menu.view.pitch=.5;menu.view.updateCamera();},pickAt:e=>{selectTarget('morris');return pick(e);}});
 // 物件编辑：植物合批后按顶点区间改；首次用到时创建并重放本机保存的改动（湖岸植物登记在本函数之后完成）
 // 风格：莫里斯风格包 + 本场景覆盖（style/runtime.js）。风格包数值 = 原样时外观不变
 let styleRuntime=null;try{styleRuntime=installSceneStyle({sceneId:'morris-lake',world,BUILD,rebuild});}catch(e){console.warn('风格包未套用',e);}
 // 系统工坊 · 球系统工坊：同一个实景窗口看整颗星球（绕星球中心的轨道镜头；场景工坊 open 时切回小镇镜头）
 let planetFog;const sceneRootOf=()=>{let r=anchor;while(r.parent)r=r.parent;return r;};const restorePlanetFog=()=>{if(planetFog!==undefined){sceneRootOf().fog=planetFog;planetFog=undefined;}};
 // 系统工坊 · 场景选择：游戏里登记的各个场景（main.js 的 __tmSceneTargets）都能选；镜头飞到场景上方，未接入编辑插件的只能查看
 const removeFog=()=>{const r=sceneRootOf();if(planetFog===undefined){planetFog=r.fog;r.fog=null;}};
 const sceneTargets=()=>{try{return globalThis.__tmSceneTargets?.()||[];}catch{return [];}};
 const EDIT_KIND={apostles:'morris-target',citadel:'editor:citadel',crystal:'editor:crystal'};
 const listScenes=()=>[{id:'morris-lake',label:'莫西斯湖 · 湖上建筑群',edit:'workbench'},...sceneTargets().map(t=>({id:t.id,label:t.label,edit:EDIT_KIND[t.id]||'generic',plugin:'generic'})),...(sceneTargets().some(t=>t.id==='crystal')?[]:(morrisViewer.buildEditors||[]).filter(e=>e.id==='editor:crystal').map(e=>({id:'crystal',label:'水晶城',edit:'editor:crystal'})))];
 // 通用场景编辑插件：其余场景按需接入（物件登记 / 编辑 / 预览 / 存档回放）；有存档的场景在启动后自动回放
 const genericScenes=new Map();
 const sceneAdapter=id=>{if(id==='morris-lake')return null;if(genericScenes.has(id))return genericScenes.get(id);const t=sceneTargets().find(x=>x.id===id);if(!t?.root)return null;
  const g=createGenericScene({id,label:t.label,root:t.root,camera:morrisViewer.camera,canvas:document.querySelector('canvas'),setCameraApply:(apply,orbit)=>{menu.view.updateCamera();morrisViewer.planetCamera={object:id};morrisViewer.orbitInput=orbit||null;removeFog();morrisViewer.applyTownCamera=apply;}});genericScenes.set(id,g);return g;};
 {let tries=0;const replay=setInterval(()=>{const list=sceneTargets();if(!list.length&&++tries<60)return;clearInterval(replay);for(const t of list){try{if(localStorage.getItem('tm.scene-objects.edits.v1:'+t.id))sceneAdapter(t.id);}catch{}}},2000);}
// 场景取景框：根对象里可能挂着散到整颗星球上的东西（高山圣城的树冠 / 云 / 悬崖交通），整体包围盒会偏到别处。
 // 先定锚点（根对象位置 → 方向 × 中位半径 → 各网格中心的中位数），只取锚点附近的网格算取景框。
 const sceneBox=t=>{t.root.updateWorldMatrix(true,true);const parts=[];t.root.traverse(o=>{if(!o.isMesh||!o.geometry||o.visible===false)return;o.geometry.boundingBox||o.geometry.computeBoundingBox();const b=o.geometry.boundingBox?.clone().applyMatrix4(o.matrixWorld);if(b&&!b.isEmpty()&&isFinite(b.min.x))parts.push(b);});
  const all=new T.Box3();for(const b of parts)all.union(b);if(parts.length<2)return all;
  const cs=parts.map(b=>b.getCenter(new T.Vector3())),med=a=>{const v=[...a].sort((x,y)=>x-y);return v[v.length>>1];};
  const pos=t.root.getWorldPosition(new T.Vector3()),dir=t.dir?.clone?.()||new T.Vector3();
  const anchor=pos.length()>20?pos:dir.lengthSq()>.5?dir.normalize().multiplyScalar(med(cs.map(c=>c.length()))):new T.Vector3(med(cs.map(c=>c.x)),med(cs.map(c=>c.y)),med(cs.map(c=>c.z)));
  const span=parts.map(b=>b.getSize(new T.Vector3()).length());
  for(const r of [45,70,100,140]){const box=new T.Box3();let n=0;parts.forEach((b,i)=>{if(cs[i].distanceTo(anchor)<=r&&span[i]<=r*2.2){box.union(b);n++;}});if(n>=Math.min(8,parts.length*.2))return box;}
  return all;};
 const frameScene=(id,{preserveCamera=false}={})=>{if(preserveCamera&&(morrisViewer.planetCamera?.scene===id||morrisViewer.planetCamera?.object===id)){const row=listScenes().find(x=>x.id===id);if(row)return {...row,preserved:true};}if(id==='morris-lake'){morrisViewer.planetCamera=null;restorePlanetFog();selectTarget('morris');menu.view.frameTown();return {id,edit:'workbench'};}
  const row=listScenes().find(x=>x.id===id);if(!row)throw Error('找不到场景 '+id);const t=sceneTargets().find(x=>x.id===id);
  if(!t){const ed=(morrisViewer.buildEditors||[]).find(e=>e.id===row.edit);if(ed){ed.open();return {...row,camera:false};}throw Error('这个场景没有可定位的对象');}
  if(id==='apostles'&&morrisViewer.apostles?.states.some(s=>s.city)){
   const box=new T.Box3();
   for(const st of morrisViewer.apostles.states)box.expandByObject(st.rock);
   if(morrisViewer.apostles.states.paris)box.expandByObject(morrisViewer.apostles.states.paris.root);
   return {...row,...frameRootBox({...t,box},id)};
  }
  return {...row,...frameRootBox(t,id)};};
 // 取景盒落到轨道镜头的共用实现：frameScene（场景目标）与编辑器自定义 frameTarget 都走这里
 const frameRootBox=(t,id)=>{const camera=morrisViewer.camera;if(!camera)throw Error('游戏镜头未就绪');clearObjectFocus(false);menu.view.updateCamera();
  const box=t.box||sceneBox(t),c=box.isEmpty()?(t.dir?.clone?.()||t.root.getWorldPosition(new T.Vector3()).normalize()).multiplyScalar(160):box.getCenter(new T.Vector3());
  const up=c.clone().normalize(),side=new T.Vector3(0,1,0).cross(up);if(side.lengthSq()<1e-4)side.set(1,0,0);side.normalize();
  const d=Math.max(45,Math.min(260,box.isEmpty()?90:box.getSize(new T.Vector3()).length()*.75));
  // 场景镜头：绕场景中心环绕（右键拖动旋转、滚轮远近），初始视角与原来一致
  const st={yaw:0,pitch:Math.atan2(.72,.7),dist:Math.hypot(.72,.7)*d},dirV=new T.Vector3();
  const apply=()=>{dirV.copy(side).applyAxisAngle(up,st.yaw).multiplyScalar(Math.cos(st.pitch)).addScaledVector(up,Math.sin(st.pitch));camera.position.copy(c).addScaledVector(dirV,st.dist);camera.up.copy(up);camera.lookAt(c);camera.fov=40;camera.far=Math.max(camera.far,st.dist*8);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);};
  apply();const orbit=createViewportOrbit({camera,target:c,minDistance:12,maxDistance:900});morrisViewer.orbitInput=orbit;
  morrisViewer.planetCamera={scene:id};removeFog();morrisViewer.applyTownCamera=orbit.apply;return {id,distance:Math.round(d)};};
 const framePlanet=({yaw=.6,pitch=.35,distance=720}={})=>{const camera=morrisViewer.camera;if(!camera)throw Error('游戏镜头未就绪');clearObjectFocus(false);menu.view.updateCamera();removeFog();const v={yaw:+yaw||0,pitch:Math.max(-1.45,Math.min(1.45,+pitch||0)),distance:Math.max(220,Math.min(2400,+distance||720))};morrisViewer.planetCamera=v;const apply=()=>{const cp=Math.cos(v.pitch);camera.position.set(Math.sin(v.yaw)*cp*v.distance,Math.sin(v.pitch)*v.distance,Math.cos(v.yaw)*cp*v.distance);camera.up.set(0,1,0);camera.lookAt(0,0,0);camera.fov=30;camera.far=Math.max(camera.far,v.distance*3);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);};apply();morrisViewer.applyTownCamera=apply;
  // 整颗星球：右键 / 中键拖动绕球心旋转，滚轮远近；同步给工坊的镜头按钮
  const notify=()=>{try{window.parent!==window&&window.parent.postMessage({type:'tm.planet.camera',yaw:v.yaw,pitch:v.pitch,distance:v.distance},location.origin);}catch{}};
  morrisViewer.orbitInput={drag(dx,dy){v.yaw-=dx*.006;v.pitch=Math.max(-1.45,Math.min(1.45,v.pitch+dy*.005));apply();notify();},wheel(dy){v.distance=Math.max(220,Math.min(2400,v.distance*Math.exp(dy*.001)));apply();notify();}};
  return {...v};};
 let objectEditor=null;const objectEdits=()=>{if(!objectEditor){try{objectEditor=createObjectEditor({sceneId:'morris-lake',getRow:id=>{try{return getSceneObject(id);}catch{return null;}},camera:()=>morrisViewer.camera});}catch(e){console.warn('物件编辑未就绪',e);return null;}}return objectEditor;};
 setTimeout(objectEdits,0);
 const shoreSource=()=>{
   const restored=new World(grid);
   restored.palette=world.palette;
   if(decodeWorld(encode(),restored)!==scene)throw Error('副本场景不匹配');
   return {...terrain.shoreSource(),scales:{plotSize:scale,hexSize:scale,voxelSize:1},
    town:{grid,index,scale,world,restored,allowed,
     bankFree:terrain.bankFree??((x,z)=>terrain.onBank(x,z,.4)&&!terrain.isProtected(x,z)&&terrain.route.nearest(x,z).distance>terrain.route.shoulder)}};
  };
 // Saved planning drafts stay visible in the running game. They are read-only
 // copies: editing still happens through the shore preview, which hides the
 // copy for its site while open and rebuilds it from localStorage on close.
 const livePorticoSites=porticoSites.filter(id=>id!=='moon-lake');
 const bakedPorticos=new Map(),bakedFailures=new Map();
 function buildingSite(siteId){
  if(siteId==='apostles-mountain')return mountainLanding(morrisViewer.apostles?.states);
  return gardenLanding(T,sceneTargets().find(t=>t.id===siteId),sceneRootOf());
 }
 let previewSite=null;
 function syncBakedPortico(siteId){
  // Moon Lake's miniature portico remains available only in the draft editor.
  if(siteId==='moon-lake'||previewSite===siteId)return true;
  let draft;
  try{draft=readPorticoDraft(siteId);}catch(e){console.warn('亭廊草稿无法读取',siteId,e);return false;}
  const hash=draft&&JSON.stringify(draft);
  if(!draft||bakedPorticos.get(siteId)?.draftHash===hash){
   if(!draft){bakedPorticos.get(siteId)?.dispose();bakedPorticos.delete(siteId);}
   return true;
  }
  bakedPorticos.get(siteId)?.dispose();bakedPorticos.delete(siteId);
  try{
   let preview;
   if(siteId==='moon-lake'||siteId==='moss'||siteId==='apostles'||siteId==='apostles-mountain'){
    const site=buildingSite(siteId);
    preview=createPorticoPreview(T,site.root,null,null,site);
   }else preview=createPorticoPreview(T,root,terrain,shoreSource().town);
   preview.show('bays',draft.plots,draft.finish,{upperRed:draft.upperRed,upperGold:draft.upperGold,method:draft.method,layout:draft.layout,anchor:draft.anchor,helpers:false});
   preview.draftHash=hash;
   bakedPorticos.set(siteId,preview);
   return true;
  }catch(e){
   if((bakedFailures.get(siteId)??0)<2)console.warn('亭廊草稿暂未复原',siteId,e.message);
   bakedFailures.set(siteId,(bakedFailures.get(siteId)??0)+1);
   return false;
  }
 }
 {let tries=0;const bake=setInterval(()=>{
   if(bakedPorticos.size>=livePorticoSites.length||++tries>60){clearInterval(bake);return;}
   for(const id of livePorticoSites)if(!bakedPorticos.has(id))syncBakedPortico(id);
  },2000);}
 let shoreOrbit=null,trailEditor=null,savedShoreCamera=null,porticoTrial=null;
 function shoreView({mode,layout,anchor,options,dx,dy,zoom,pan,mask,heights,plots,finish,upperRed,upperGold,method,siteId='morris-lake',u,v:pickY}){
  const v=morrisViewer,c=v.camera;
  function saveCamera(){
   if(savedShoreCamera)return;
   const {applyTownCamera,orbitInput,planetCamera}=v;
   const {position,quaternion,up,fov,near,far}=c.clone(false);
   savedShoreCamera=()=>{
    Object.assign(v,{applyTownCamera,orbitInput,planetCamera});
    c.position.copy(position);c.quaternion.copy(quaternion);c.up.copy(up);
    Object.assign(c,{fov,near,far});c.updateProjectionMatrix();c.updateMatrixWorld(true);
   };
  }
  const mountain=siteId==='apostles-mountain';
  const locationId=mountain?'apostles':siteId;
  if(mode==='trail.exit'||mode==='close'){
   trailEditor?.dispose();trailEditor=null;
   if(mode==='trail.exit')return true;
  }
  if(mode?.startsWith('trail.')){
   if(!mountain||!c)throw Error('请先进入十二门徒山地营造');
   saveCamera();
   if(mode==='trail.open')trailEditor??=createTrailEditor(T,sceneRootOf(),v);
   const message=trailEditor.command(mode,u,pickY);
   return {message,dirty:trailEditor.dirty,recoverable:trailEditor.recoverable};
  }
  if(mode==='close'){
   porticoTrial?.dispose();porticoTrial=null;previewSite=null;
   if(savedShoreCamera)savedShoreCamera();
   savedShoreCamera=null;shoreOrbit=null;
   for(const id of livePorticoSites)syncBakedPortico(id);
   return true;
  }
  const build=['east','west','bays'].includes(mode);
  if(build&&previewSite&&previewSite!==siteId){
   const old=previewSite;
   porticoTrial.dispose();porticoTrial=null;previewSite=null;syncBakedPortico(old);
  }
  if(!trailEditor&&!build&&(mode?.startsWith('bay.')||['walk','orbit','eaves','move'].includes(mode))&&
     (mode!=='move'||siteId!=='morris-lake')){
   if(!porticoTrial||previewSite!==siteId)throw Error('SHORE_REOPEN');
   if(v.orbitInput!==shoreOrbit||v.planetCamera?.scene!== (locationId==='morris-lake'?undefined:locationId)){
    v.planetCamera=locationId==='morris-lake'?null:{scene:locationId};
    v.orbitInput=shoreOrbit;v.applyTownCamera=shoreOrbit.apply;shoreOrbit.apply();
   }
  }
  if(mode==='walk'||mode==='orbit'||mode==='eaves'){
   if(!porticoTrial)throw Error('请先选择亭廊或拱廊');
   if(mode==='walk'){
    const start=performance.now();
    v.applyTownCamera=()=>porticoTrial.walk(c,(performance.now()-start)/1000);
   }else if(mode==='eaves')v.applyTownCamera=()=>porticoTrial.eaves(c);
   else v.applyTownCamera=v.orbitInput.apply;
   v.applyTownCamera();return true;
  }
  if(mode==='move'){
   if(!savedShoreCamera)return false;
   if(dx||dy)v.orbitInput.drag(dx,dy,pan?1:2);
   if(zoom)v.orbitInput.wheel(zoom);
   return true;
  }
  if(!c)throw Error('游戏镜头尚未就绪');
  if(mode==='bay.helpers'&&porticoTrial)return porticoTrial.helpers(options.visible);
  if(mode==='bay.solve'&&porticoTrial)return porticoTrial.solve(options);
  if(mode==='bay.fit'&&porticoTrial){
   const orbit=v.orbitInput,{center,distance}=porticoTrial.framing();
   orbit.target.copy(center);
   orbit.state.pitch=.65;
   orbit.state.distance=Math.min(260,distance*porticoTrial.scale());
   orbit.apply();return true;
  }
  if(mode==='bay.pick')return porticoTrial?.pick(c,u,pickY)??-1;
  if(mode==='bay.frame'&&porticoTrial){
   const orbit=v.orbitInput;
   orbit.target.copy(porticoTrial.target());
   orbit.state.pitch=1.42;
   orbit.state.distance=porticoTrial.scale()*(porticoTrial.rise()+32);
   orbit.apply();
   return true;
  }
  if(!build&&(siteId!=='morris-lake'||!['lake','bank'].includes(mode)))throw Error('当前场景不支持此视图');
  const garden=siteId==='moon-lake'||siteId==='moss'||siteId==='apostles'||siteId==='apostles-mountain';
  const previousRise=porticoTrial?.rise()??0;
  function fitFloors(){
   const rise=porticoTrial.rise();
   if(rise===previousRise)return;
   const orbit=v.orbitInput,scale=porticoTrial.scale();
   orbit.target.addScaledVector(porticoTrial.up(),(rise-previousRise)*.61*scale);
   // Keep user orbit and relative zoom when the highest ridge changes.
   const distance=h=>Math.max(20,14+h*1.8);
   orbit.state.distance=Math.min(260,Math.max(2*scale,orbit.state.distance*distance(rise)/distance(previousRise)));
   orbit.apply();
  }
  let receipt;
  if(build){
   bakedPorticos.get(siteId)?.dispose();bakedPorticos.delete(siteId);
   const existing=!!porticoTrial;
   if(!existing&&garden){
    const site=buildingSite(siteId);
    porticoTrial=createPorticoPreview(T,site.root,null,null,site);
   }
   porticoTrial??=createPorticoPreview(T,root,terrain,shoreSource().town);
   try{receipt=porticoTrial.show(mode,plots??heights??mask,finish,{upperRed,upperGold,method,layout,anchor});previewSite=siteId;}
   catch(e){if(!existing){porticoTrial.dispose();porticoTrial=null;}throw e;}
   if(existing&&v.orbitInput===shoreOrbit){fitFloors();return receipt;}
  }else{
   porticoTrial?.dispose();porticoTrial=null;previewSite=null;
   if(!bakedPorticos.has(siteId))syncBakedPortico(siteId);
  }
  saveCamera();
  const local=(x,y,z)=>root.localToWorld(new T.Vector3(x,y,z)),lake=mode==='lake';
  c.position.copy(build?porticoTrial.eye():lake?local(20,103,128):local(-14,8,52));
  const scale=build?porticoTrial.scale():1;
  if(build)c.up.copy(porticoTrial.up());else c.up.set(0,1,0).transformDirection(root.matrixWorld);
  c.fov=46;c.near=.1*scale;c.far=Math.max(c.far,1000);
  const orbit=createViewportOrbit({camera:c,target:build?porticoTrial.target():lake?local(0,3,0):local(10,4.55,64),minDistance:2*scale,maxDistance:260,panRadius:120*scale});
  // Generic planet scene framing suppresses the Morris water and town pass.
  shoreOrbit=orbit;v.planetCamera=garden?{scene:locationId}:null;v.orbitInput=orbit;v.applyTownCamera=orbit.apply;orbit.apply();
  if(build)fitFloors();
  return receipt??true;
 }
 globalThis.__tmViewWorkshopScene=id=>{
   if(!listScenes().some(row=>row.id===id))return false;
   if(!isGroupOpen('build'))setGroup('build');
   if(active)toggle.click();
   frameScene(id);
   return true;
 };
 globalThis.__tmEditApostles=()=>{
   if(!morrisViewer.apostles?.root)return false;
   selectedBuild=parisTarget();
   refreshTargets();
   if(!buildGroupOpen)setGroup('build');
   if(target!==morrisViewer.apostles.root||!active||targetSelect.value!==selectedBuild)selectTarget(selectedBuild);
   return target===morrisViewer.apostles.root;
 };
 const authoring=mountSceneWorkbench({
  shoreSource,shoreView,
  capabilities,objectEdits,styleRuntime:()=>styleRuntime,editorHud:menu.hud,focusObject,clearObjectFocus,setObjectPicking,settings:authoringSettings,apply:applyAuthoringSettings,id:'morris-lake',name:'莫西斯湖',play:id=>{morrisViewer.planetCamera=null;morrisViewer.orbitInput=null;restorePlanetFog();// 游玩检验跟随工坊的当前场景：非莫西斯湖场景先把玩家放到该场景（main.js __tmPlaytestAt），否则玩家仍在莫西斯湖，看到的是莫西斯湖
 const placed=id&&id!=='morris-lake'?globalThis.__tmPlaytestAt?.(id)||{placed:false,id,reason:'游戏未提供场景落点'}:{placed:false,id:'morris-lake'};menu.restoreCamera();morrisViewer.returnToPlayer?.();return placed;},open:()=>{morrisViewer.planetCamera=null;restorePlanetFog();selectTarget('morris');menu.view.frameTown();},framePlanet,listScenes,frameScene,sceneAdapter,openSceneEditor:id=>{const keep=morrisViewer.planetCamera?.scene===id||morrisViewer.planetCamera?.object===id,previous=keep?{camera:morrisViewer.planetCamera,apply:morrisViewer.applyTownCamera,orbit:morrisViewer.orbitInput}:null;const restore=()=>{if(previous){morrisViewer.planetCamera=previous.camera;morrisViewer.applyTownCamera=previous.apply;morrisViewer.orbitInput=previous.orbit;previous.apply?.();}};const row=listScenes().find(x=>x.id===id);if(!row||row.edit==='view'||row.edit==='workbench')throw Error('这个场景没有构建面板');if(row.edit==='morris-target'){selectTarget(id);if(keep)restore();else menu.view.frameTown();return {...row,preserved:!!keep};}const rep=(morrisViewer.fusionTargets||[]).find(t=>t.replaces===row.edit);if(rep){selectTarget(rep.id);return {...row,preserved:false,fusion:rep.id};}const ed=(morrisViewer.buildEditors||[]).find(e=>e.id===row.edit);if(!ed)throw Error('构建面板未加载');if(!keep&&sceneTargets().some(x=>x.id===id))frameScene(id);ed.open();restore();return {...row,preserved:!!keep};},planetState:()=>globalThis.__tmPlanetWorkshop||null,encode,restore:data=>{selectTarget('morris');if(!importText(data))throw Error('存档无法恢复');},validate:data=>{const probe=new World(grid);try{const mode=decodeWorld(data,probe);return {passed:encodeWorld(probe,mode)===data,message:'编码往返不一致',scope:'codec-only'};}catch{return {passed:false,message:'场景编码无效'};}}});
 return{quays,shoreSource,selectTarget,get target(){return target;},town:world,world,grid,index,mesh,stage,anchor,birds:stage.birds,undo,redo,seededCastle,migrated,mountain,encode,
  update(){const now=performance.now()/1000,dt=Math.min(.05,Math.max(0,now-last));last=now;const m=manualTime??(inLake?'day':autoMode());if(m!==lastMode){lastMode=m;stage.setTimeOfDay(m);lighting.setMode(m);menu.syncLighting(m);}stage.update(dt);if(++targetPoll%30===0)refreshTargets();menu.update(false);},
  dispose(){for(const p of bakedPorticos.values())p.dispose();bakedPorticos.clear();setObjectPicking(false);window.removeEventListener('pointerdown',pickObjectDown,true);window.removeEventListener('pointerup',pickObjectUp,true);clearObjectFocus();morrisViewer.sceneVersion=null;document.getElementById('scene-version-status')?.remove();authoring.dispose();offLayers();menu.dispose();lighting.dispose();if(morrisViewer.beginTownRender)morrisViewer.beginTownRender=null;morrisViewer.isInMorrisLake=null;stage.dispose();anchor.removeFromParent();panel.remove();if(morrisViewer.renderTownOverlay)morrisViewer.renderTownOverlay=null;morrisViewer.townOverlayActive=null;window.removeEventListener('pointerdown',onDown,true);window.removeEventListener('pointerup',onUp,true);window.removeEventListener('pointermove',onMove,true);window.removeEventListener('pointercancel',onCancel,true);window.removeEventListener('blur',onCancel);window.removeEventListener('contextmenu',context,true);}};
}
