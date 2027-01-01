import {mountScenePicker,sceneId,defaults,draftKey,sceneLabel} from '../ui/gameScenes.js';
import {setLandscape} from '../terrain/seasonLight.js';
import {mountStudio} from '../ui/studio.js';
import {brushAt,drain,footprint} from '../terrain/siteBrush.js';
import {mountPlantBuilder} from '../ui/plantBuilder.js';
import {settleLand} from '../build/settleLand.js';
import {sharedRelax} from '../core/sharedRelax.js';
import {mountRelax} from '../ui/builderRelax.js';
import {mountLandBuilder} from '../ui/landBuilder.js';
import {WFCLandBuilder,districts} from '../terrain/WFCLandBuilder.js';
import {mountArchitectureStyles} from '../ui/architectureStyles.js';
import {harbours} from '../build/harbourStyle.js';
import {editTarget,placeSpan} from './editFace.js';
import {applyRecipe} from '../build/applyRecipe.js';
/**
 * app.js — 入口：建网格和世界、切场景、输入、撤销、存档、学习面板。
 *
 * 对应原作 Placemaker.Maker：每一笔拖动是一条 Action，撤销 / 重做走同一个快照路径。
 */

import { makeSoftGround } from '../badnorth/soft-ground.js';
import * as THREE from 'three';
import {GRIDS as baseGrids,PARIS_GRIDS} from '../core/builderGrids.js';
import { decorateCells, buildCellIndex } from '../core/spatial.js';
import { World, MAX_LEVEL } from '../core/world.js';
import { PALETTES, withPaletteColors } from '../core/palette.js';
import { View } from './view.js';
import { SCENES, buildScene } from './scenes.js';
import { adoptBadNorth, badNorthHousesOf } from '../badnorth/island.js';
import { applyBadNorthTheme, BN_PAL } from '../badnorth/theme.js';
import { Battle } from '../badnorth/battle.js';
import {mixStyles,brush,stamp,encodeWorkshop as encodeWorld,decodeWorkshop as decodeWorld} from '../build/workshopFinishes.js';
import { peekGridRadius } from './save.js';
import { CellSelection } from '../core/cell-selection.js';
import { mountLearnPanel } from '../ui/learnpanel.js';
import { replaySnapshots, replayDelay } from '../core/snapshot-replay.js';
import { mountEnvironmentPanel } from '../ui/environment-panel.js';
import { mountWalkthrough } from '../ui/walkthrough.js';
import { toggleSplice } from '../build/splice.js';
import { caveLightReport } from '../light/cave-light.js';

// 两种网格（共用全部管线）：
//   quad   Townscaper：三角点阵 → 合并 → 细分 → 松弛，全是四边形（1147881669350891521）
//   mixed  第三个项目：三角点阵 → 合并 → 不细分 → 松弛，三角格 + 方格（1447494168448753667）
const LEVEL = 0.5;           // 一层的高度

const canvas = document.getElementById('view');
const paletteEl = document.getElementById('palette');
const toolsEl = document.getElementById('tools');
const toastEl = document.getElementById('toast');
const helpEl = document.getElementById('helpcard');
const sceneEl = document.getElementById('scenes');

const params0 = new URLSearchParams(location.search);
const GRIDS=sceneId==='apostles'?{...baseGrids,...PARIS_GRIDS}:{...baseGrids};
if (['hex', 'square', 'tri'].includes(params0.get('grid'))) Object.assign(GRIDS, (await import('../core/grid-kinds-c08.js')).PURE_GRIDS);   // r56 C08: pure grid kinds (1670790425232175108), default off
let gridKind = GRIDS[params0.get('grid')] ? params0.get('grid') : sceneId==='apostles'?'parisQuad':'quad';
// 分享链接里没写 ?grid= 时，按存档头里的网格半径判断
if (!params0.get('grid') && location.hash.length > 1) {
  try {
    const r = peekGridRadius(decodeURIComponent(location.hash.slice(1)));
    for (const [k, g] of Object.entries(GRIDS)) if (g.radius === r) gridKind = k;
  } catch (err) { console.warn('分享链接头读取失败：', err.message); }
}
// r56 C06：1301816247479345152 在生成网格上随机撒手工模板补丁（?gems=N，默认关；core/grid-gems-c06.js）
const grid = decorateCells(params0.get('gems') ? (await import('../core/grid-gems-c06.js')).sprinkleGems(GRIDS[gridKind].build(), { count: Math.min(12, Number(params0.get('gems')) || 4), seed: Number(params0.get('gemSeed')) || 11 }) : GRIDS[gridKind].build());
const adjust=sharedRelax(grid);
const initialPull=Number(params0.get('relax')??82);
adjust(Number.isFinite(initialPull)?initialPull/100:.82);
const index = buildCellIndex(grid);
const world = new World(grid);
mixStyles(world);
world.palette = PALETTES.town;
const view = new View(canvas, world, grid, index, { levelHeight: LEVEL });
// 逐帧覆盖验收入口：浏览器测试要能直接开关调试层（flow / flowunit 等）并读回统计，
// 不用去点面板里的复选框。只读句柄，不改变任何默认行为。
globalThis.reaView = view;

let stage='wfc-home';
let scene = 'town';
let seed = 7;
let tool = 'build';
let colorIndex = 0;
let paletteName = 'town';
const undoStack = [], redoStack = [];
// 1120036868966502401 缺口 ②：选中态要**逐条**跟着撤销栈走，所以两条平行账本（不把 id 塞进快照，
// 快照仍是 world.snapshot() 原格式，snapshot-replay / game-ui 的 undoDepth 口径都不受影响）。
const undoSel = [], redoSel = [];
const selection = new CellSelection();

/* ---- 界面 ---------------------------------------------------------------- */
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => toastEl.classList.remove('show'), 1700);
}

let syncStyle;
function buildPalette() {
  syncStyle?.(world.styleChoice??'auto');
  paletteEl.replaceChildren();
  brush(world).colors.forEach((hex, i) => {
    const b = document.createElement('button');
    b.className = 'swatch' + (i === colorIndex ? ' active' : '');
    b.style.background = hex;
    b.title = `颜色 ${i + 1}`;
    // 选色只选颜色：建造继续建造（用这个颜色），刷色继续刷色；只有拆除会切回建造
    b.onclick = () => { colorIndex = i; if (tool === 'erase') setTool('build'); refreshPalette(); };
    paletteEl.appendChild(b);
  });
}
const refreshPalette = () => [...paletteEl.children].forEach((el, i) => el.classList.toggle('active', i === colorIndex));

function setTool(t) {
  tool = t;
  for (const b of toolsEl.querySelectorAll('.tool[data-tool]')) b.classList.toggle('active', b.dataset.tool === t);
  canvas.style.cursor = t === 'erase' ? 'not-allowed' : t === 'select' ? 'pointer' : 'crosshair';
}
// HUD 上那排工具按钮原先只有 title、没有 onclick（点不动）；加「选择」格时一并接上，
// 否则选中态只有键盘 S 一个入口。
for (const b of toolsEl.querySelectorAll('.tool[data-tool]')) b.onclick = () => setTool(b.dataset.tool);

/* ---- 选中态（1120036868966502401 缺口 ②：接真编辑器） ---------------------
 * 原片（frame-0300 / 0445 / 0620）那块白格网补丁是跟着「正在编辑的对象」跑的，画面里还有
 * 红色（跨多格）和蓝色（单格）两种选择轮廓；第 94–98 轮把「选中态 → 包围盒 → 补丁窗口」
 * 做完在 view.setGridWindowForSelection，但选中态一直靠外部手灌。
 * 这里补上编辑器自己的一层：点选 = 单格，Shift/⌘ 点 = 加减（多选），Esc/点空 = 取消；
 * 选中态进撤销栈旁路（undoSel/redoSel），撤销/重做后补丁跟着回位；世界变了先 prune 再算窗口。
 */
const selectionStats = { windows: 0, prunes: 0, prunedCells: 0, undoRestores: 0 };
const cellById = (id) => grid.cells[id] ?? null;
const selectionApi = {
  ids: () => selection.ids(),
  get size() { return selection.size; },
  has: (id) => selection.has(id),
  set: (ids) => { selection.set(ids); return refreshSelection({ prune: true, toastIt: true }); },
  toggle: (id) => { selection.toggle(id); return refreshSelection({ prune: true, toastIt: true }); },
  clear: () => clearSelection(),
  window: () => (view.gridWindow ? { ...view.gridWindow } : null),
  bounds: () => (view.gridWindowSel ? { ...view.gridWindowSel } : null),
  stats: () => ({ ...selectionStats, undoDepth: undoStack.length, redoDepth: redoStack.length }),
};

/** 选中态 → 补丁窗口。等距档没开时没有格距可对齐，只留选中态（不抛错，窗口保持 null）。 */
function applySelectionWindow() {
  if (!(view.gridRegular && view.gridLatticeStep > 0)) return null;
  const sel = selection.toSelection(cellById);
  if (!sel) { if (view.gridWindow) view.setGridWindowForSelection(null); return null; }
  view.setGridWindowForSelection(sel);
  selectionStats.windows++;
  return view.gridWindow;
}
/** 世界变了以后：先把已经没有顶层（top<=0）的格子剔掉。 */
function pruneSelection() {
  const r = selection.prune((id) => { const c = cellById(id); return !!c && world.top(c) > 0; });
  if (r.removed.length) { selectionStats.prunes++; selectionStats.prunedCells += r.removed.length; }
  return r;
}
function refreshSelection({ prune = false, toastIt = false } = {}) {
  if (prune) pruneSelection();
  const rect = applySelectionWindow();
  if (toastIt) toast(selection.empty ? '取消选中' : `选中 ${selection.size} 格`);
  return rect;
}
function clearSelection() { selection.clear(); return refreshSelection(); }

function buildSceneBar() {
  const relaxed=scene==='terrain'&&(!terrainOpts.reach||!!landReport);
  if(!!world.relaxedLand!==relaxed){world.relaxedLand=relaxed;view.worldMesh.invalidate();}
  showLand(scene,landReport);
  showRelax(scene);
  sceneEl.replaceChildren();
  // 网格切换（换网格要重建世界：带着场景名重新载入页面）
  const gsw = document.createElement('div');
  gsw.className = 'gridswitch';
  for (const [k, g] of Object.entries(GRIDS)) {
    const b = document.createElement('button');
    b.className = k === gridKind ? 'active' : '';
    b.textContent = g.name;
    b.title = g.note ? `${g.note} 的网格` : g.name;
    b.onclick = () => { if (k !== gridKind && protectScene('切换网格')) location.href = `${location.pathname}?gameScene=${sceneId}&grid=${k}&scene=${scene}&relax=${Math.round(grid.relaxation.strength*100)}`; };
    gsw.appendChild(b);
  }
  sceneEl.appendChild(gsw);
  const wb = document.createElement('button');
  wb.className = 'scene walkbtn';
  wb.innerHTML = '<b>▶ 完整管线示例</b><small>一步加一层，12 步</small>';
  wb.onclick = () => walk.open();
  sceneEl.appendChild(wb);
  for (const [k, s] of Object.entries(SCENES)) {
    const b = document.createElement('button');
    b.dataset.builderScene=k;
    b.className = 'scene' + (k === scene ? ' active' : '');
    b.innerHTML = `<b>${s.name}</b><small>${s.note}</small>`;
    b.onclick = () => loadScene(k,true);
    sceneEl.appendChild(b);
  }
  if (scene !== 'badnorth') {
    const cb = document.createElement('button');
    cb.className = 'scene carrybn';
    cb.innerHTML = `<b>⇢ 带入北境</b><small>当前${SCENES[scene]?.name ?? ''}岛：地形 + 建筑原样守岛</small>`;
    cb.title = '不重新生成：把现在这座岛（含房子）直接带进北境开战';
    cb.onclick = carryToBadNorth;
    sceneEl.appendChild(cb);
  }
}

let terrainOpts = {},landOptions=params0.has("reach")?{}:defaults,landReport=null;
const showRelax=mountRelax({grid,world,index,view,adjust,snapshot(){
  if(!world.solid.some(Boolean))throw Error('请先建造地形或建筑');
  return {v:1,gridKind,camera:currentSaveMeta().ui.camera,sunAngle:+document.querySelector('#slope-sun').value,style:world.palette?.harbour?world.palette:null,strength:grid.relaxation.strength,
    gems:params0.get('gems')?Math.min(12,Number(params0.get('gems'))||4):0,seed:Number(params0.get('gemSeed'))||11,
    softTops:!!world.softTops,relaxedLand:!!world.relaxedLand,decks:Array.from(world.decks??[]),
    code:encodeWorld(world,scene,{palette:true,state:currentSaveMeta().state})};
 },save(){
 const url=new URL(location.href);url.searchParams.set('relax',Math.round(grid.relaxation.strength*100));
 history.replaceState(null,'',url);scheduleHash();
}});
const updatePlants=mountPlantBuilder(world,before=>{
 pushUndo(before);view.worldMesh.invalidate();view.changed();scheduleHash();
});
const showLand=mountLandBuilder((next,options)=>{
 if(replaying)return;
 if(!protectScene('生成'+document.querySelector('#land-builder select').selectedOptions[0].text+'地形'))return;
 endStroke();seed=next;landOptions=options;
 loadScene('terrain',true,true);return true;
},id=>{
 stage=id;
 document.body.dataset.stage=id;
 view.updateHover(null,tool);preview.visible=false;
 if(id==='plant-builder')updatePlants();
});
const seasonPicker=document.querySelector('#land-season');
const sunDial=document.querySelector('#slope-sun');
sunDial.oninput=()=>view.setSunAngle(+sunDial.value);
seasonPicker.onchange=()=>{setLandscape(view,seasonPicker.value);scheduleHash();};
function frameScene(){
 view.frameTown();
 if(scene==='terrain'){
  view.distance*=1.29;view.updateCamera();
  document.getElementById('environment-panel').open=false;
 }
}
function populate(name){
 landReport=null;
 if(name==='terrain'&&(!terrainOpts.reach||landOptions.plan))landReport=WFCLandBuilder(world,{seed,...landOptions});
 else buildScene(world,name,seed,terrainOpts);
}
// 带入北境：当前岛的地形 + 建筑原样保留，只换北境主题与玩法层（island.js adoptBadNorth）
function carryToBadNorth() {
  if (replaying || scene === 'badnorth') return;
  pushUndo(world.snapshot());
  sceneStart = undoStack.length;
  scene = 'badnorth';
  const r = adoptBadNorth(world);
  view.changed();
  buildSceneBar();
  setTimeout(syncBadNorth, 0);
  scheduleHash();
  refreshSelection({ prune: true });
  window.dispatchEvent(new CustomEvent('scenechange', { detail: 'badnorth' }));
  toast(`已带入北境：地形 + ${r.houses} 座建筑`);
}

function protectScene(action){
 if(!world.solid.some(Boolean))return true;
 if(!confirm(action+'将替换当前地形、植被和建筑。确认后可在场景保存中恢复替换前的版本，继续吗？'))return false;
 try{localStorage.setItem(draftKey+':before',snapshotDraft());return true;}
 catch(e){alert('备份失败，已取消操作。'+e.message);return false;}
}
function loadScene(name, record, confirmed=false) {
  if(replaying||record&&!confirmed&&!protectScene('切换示例'))return;
  if (record) pushUndo(world.snapshot());
  sceneStart = undoStack.length;
  scene = name;
  populate(name);
  view.changed();
  frameScene();
  buildSceneBar();
  setTimeout(syncBadNorth, 0);   // 在学习面板按场景重置图层之后再套北境
  scheduleHash();
  refreshSelection({ prune: true });   // 换场景后旧选中多半已不存在：剔掉并让补丁跟着走
  window.dispatchEvent(new CustomEvent('scenechange', { detail: name }));
}

/* ---- 撤销 ---------------------------------------------------------------- */
function pushUndo(s) {
  undoStack.push(s);
  undoSel.push(selection.snapshot());          // 这一笔之前「选中了谁」也一起记，撤销时回位
  if (undoStack.length > 60) { undoStack.shift(); undoSel.shift(); sceneStart = Math.max(0, sceneStart - 1); }
  redoStack.length = 0;
  redoSel.length = 0;
  refreshUndo();
}
function refreshUndo() {
  document.getElementById('undo').disabled = !undoStack.length;
  document.getElementById('redo').disabled = !redoStack.length;
}
/* 1260586697538113537: history footage. Snapshot timing is local; not recovered
 * per-action animation/splash metadata. Keep history intact and support cancellation. */
let sceneStart = 0, replaying = false, replayAbort = null;
async function replay() {
  if (replaying) { replayAbort.abort(); return; }
  endStroke();
  const frames = undoStack.slice(sceneStart).concat([world.snapshot()]);
  if (frames.length < 2) { toast('先盖几块再回放'); return; }
  clearTimeout(scheduleHash.t);
  replaying = true; replayAbort = new AbortController(); mode = null; pointers.clear();
  const button = document.getElementById('replay');
  button.textContent = '■'; button.title = '停止回放并恢复（Esc）';
  toast(`回放 ${frames.length - 1} 步 · 再次点击停止`);
  // 回放帧 = 整笔快照，单笔拖动可超 worldmesh 的 40 格差分上限（超限=该帧特效被静默吞掉）；
  // 回放期放宽到 600，帧内错拍交给 view.editFx 队列，结束恢复原上限
  const fxLimit0 = view.worldMesh.editFxLimit;
  view.worldMesh.editFxLimit = Math.max(fxLimit0 || 0, 600);
  try {
    await replaySnapshots(world, frames, { apply: () => view.changed(), wait: signal => replayDelay(+(params.get('replayMs') ?? 380) || 380, signal), signal: replayAbort.signal });
  } catch (err) { console.error('回放失败', err); toast('回放失败，已恢复当前岛'); }
  finally {
    view.worldMesh.editFxLimit = fxLimit0;
    replaying = false; replayAbort = null; button.textContent = '⟲';
    button.title = '回放建造过程'; refreshUndo(); scheduleHash();
  }
}

function swapHistory(source,dest){
  const target=source.pop(),current=world.snapshot();
  if(target.layout){
    current.layout=layoutState();
    Object.assign(world,target.layout);
    buildPalette();
  }
  dest.push(current);
  world.restore(target);view.worldMesh.invalidate();
}
function layoutState(){
  const {palette,relaxedLand,softTops,styleChoice,brushPalette}=world;
  return {palette,relaxedLand,softTops,styleChoice,brushPalette};
}
function undo() {
  if (replaying || !undoStack.length) return;
  redoSel.push(selection.snapshot());
  swapHistory(undoStack,redoStack);resetBuilderBar();
  if(world.river.some(Boolean))drain(world);
  updatePlants();
  selection.restore(undoSel.pop());
  selectionStats.undoRestores++;
  view.changed(); refreshSelection({ prune: true }); refreshUndo(); scheduleHash();
}
function redo() {
  if (replaying || !redoStack.length) return;
  undoSel.push(selection.snapshot());
  swapHistory(redoStack,undoStack);
  if(world.river.some(Boolean))drain(world);
  updatePlants();
  selection.restore(redoSel.pop());
  selectionStats.undoRestores++;
  view.changed(); refreshSelection({ prune: true }); refreshUndo(); scheduleHash();
}

/* ---- 编辑 ---------------------------------------------------------------- */
let stroke = null;
function beginStroke() { stroke = { snap: world.snapshot(), edits: new Set(), changed: false }; }
function endStroke() {
  if (stroke?.changed) {
    if(stroke.brush){
      if(stroke.brush.plants){
        updatePlants();
        const code=world.plants?.[stroke.root];
        if(code&&stroke.edits.size===1){
          const n=(code>>8)+1;
          const label=['','松树 · '+(n+2)+' 层松冠','灌木 · '+n+' 丛','桃花林 · '+n+' 株','松石组合 · '+(n+2)+' 层松冠'][code&7];
          document.querySelector('#plant-builder output').textContent+=' ｜ '+label+(n===8?' · 已长满':'');
        }
      }
      else {
        drain(world);view.worldMesh.invalidate();view.changed();
        document.querySelector('#land-builder output').textContent='本次修改 '+stroke.edits.size+' 格 · Z 撤销';
      }
    }
    pushUndo(stroke.snap);
    scheduleHash();
    // 编辑完了：选中的对象可能变高/变矮/被拆掉 → 先 prune 再把补丁收到新包围盒上
    if (selection.size) refreshSelection({ prune: true });
  }
  stroke = null;
}

function applyAt(hit, t) {
  if(stroke?.brush){
    if(brushAt(world,hit?.cell,stroke.brush,stroke)){
      stroke.changed=true;
      view.changed();
    }
    return;
  }
  if(stage!=='wfc-home')return;
  hit=editTarget(world,hit,t);
  if (!hit || !stroke) return;
  const cell = hit.cell;
  if(world.parisSite&&(world.parisSite.cells[cell.id].locked||hit.span?.path.some(c=>world.parisSite.cells[c.id].locked))){
    toast('保留铁路、桥头与道路通行');return;
  }
  const key = `${cell.id}:${t}`;
  if (stroke.edits.has(key)) return;
  const top = world.top(cell);
  const level = Math.max(1, Math.min(MAX_LEVEL, hit.level || top || 1));
  if(hit.span){
    placeSpan(world,hit,colorIndex);
    for(const part of hit.span.path){stamp(world,part,hit.level,colorIndex);stroke.edits.add(part.id+':build');}
    view.updateHover(null,t);
  }else if (t === 'build') {
    // 点到的那层是空的就填它（拱、悬空），否则往上叠一层；新方块用当前颜色
    const target = !world.isSolid(cell, level) ? level : Math.min(MAX_LEVEL, top + 1);
    if (target < 1 || world.isSolid(cell, target)) return;
    world.setSolid(cell, target, true);
    if(world.color[cell.id]<0)world.color[cell.id]=colorIndex;
    stamp(world,cell,target,colorIndex);
  } else if (t === 'erase') {
    // 建筑工具只拆建筑，保留地表与河道。
    const target = world.isSolid(cell, level) ? level : top;
    if (!world.isBuilt(cell,target)) return;
    world.setSolid(cell, target, false);
    world.finishes.delete(cell.id+':'+target);
  } else if (t === 'splice') {
    // 1584623053061099520 嵌入房子工具（?tool=splice 或 I 键）：点裸露岩顶嵌入 / 再点移除；走同一快照撤销栈与存档尾段
    if (!toggleSplice(world, cell)) return;
  } else {
    if(!world.isBuilt(cell,level))return;
    stamp(world,cell,level,colorIndex);
    view.worldMesh.invalidate();
    world.touch();
  }
  stroke.edits.add(key);
  stroke.changed = true;
  view.changed();
}

/* ---- 指针 ---------------------------------------------------------------- */
const preview=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({
 color:0xfff4b7,transparent:true,opacity:.94,depthTest:false,depthWrite:false
}));
preview.name='site-brush';preview.visible=false;preview.renderOrder=999;preview.frustumCulled=false;
view.scene.add(preview);
function readBrush(e){
 const plants=stage==='plant-builder',key=plants?'plant':'land';
 return {plants,mode:!plants&&e.shiftKey?'lower':document.getElementById(key+'-brush').value,
  erase:plants&&e.shiftKey,radius:+document.getElementById(key+'-radius').value,
  density:+document.querySelector('#plant-builder input[type=range]').value,
  seed:+document.querySelector('#plant-builder input[type=number]').value};
}
function showFootprint(hit,brush){
 preview.visible=false;
 if(!hit?.cell)return;
 const region=footprint(world,hit.cell,brush.radius),lines=[];
 for(const [c] of region){
   const y=world.top(c)*LEVEL+.025;
   c.pts.forEach((a,i)=>{
     if(region.has(world.cells[c.edgeNeighbors[i]]))return;
     const b=c.pts[(i+1)%c.n];lines.push(a.x,y,a.z,b.x,y,b.z);
   });
 }
 preview.geometry.dispose();
 preview.geometry=new THREE.BufferGeometry();
 preview.geometry.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));
 preview.material.color.set(brush.erase||brush.mode==='lower'?0xff9165:brush.plants?0xbeff96:0xfff4b7);
 preview.visible=true;
}
const pointers = new Map();
let mode = null, lastX = 0, lastY = 0, rightStart = null, pinch = 0;
const ndc = (e) => {
  const r = canvas.getBoundingClientRect();
  return [((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1];
};
const pickAt = (e) => view.pick(...ndc(e));
const activeTool = (e) => (e.shiftKey ? (tool === 'build' ? 'erase' : tool) : tool);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (replaying) return;
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, e);
  lastX = e.clientX; lastY = e.clientY;
  preview.visible=false;
  if (pointers.size === 2) {
    endStroke();
    mode = 'orbit';
    const [a, b] = [...pointers.values()];
    pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    return;
  }
  if (e.button === 2) { mode = 'right'; rightStart = { x: e.clientX, y: e.clientY, stage, id:e.pointerId }; return; }
  if (e.button === 1 || (e.button === 0 && e.altKey)) { mode = 'pan'; return; }
  if (scene === 'badnorth' && e.button === 0 && battle.onPointer(pickAt(e))) { mode = null; return; }
  if(stage==='scene-save'){mode='orbit';return;}
  if(stage==='land-builder'||stage==='plant-builder'){
    mode='stroke';beginStroke();stroke.brush=readBrush(e);
    stroke.flow=world.riverFlow?.version===world.version?world.riverFlow:null;
    const ground=pickAt(e);
    const hit=stroke.brush.plants?plantHit(e,ground):ground;
    if(stroke.brush.plants&&hit?.cell){
      stroke.root=hit.cell.id;
      stroke.origin=[e.clientX,e.clientY];
      if(!stroke.brush.erase&&world.plants?.[stroke.root])stroke.brush.radius=0;
    }
    applyAt(hit);return;
  }
  if (tool === 'select') {
    // 点选：无修饰 = 单选（替换），Shift/⌘/Ctrl = 加减（多选）。点空 = 取消（多选时点空不清）。
    const hit = pickAt(e);
    const additive = e.shiftKey || e.metaKey || e.ctrlKey;
    mode = 'select';
    if (!hit?.cell) { if (!additive) clearSelection(); return; }
    if (additive) selection.toggle(hit.cell.id); else selection.set([hit.cell.id]);
    refreshSelection({ prune: true, toastIt: true });
    return;
  }
  mode = 'stroke';
  beginStroke();
  applyAt(pickAt(e), activeTool(e));
});
canvas.addEventListener('pointermove', (e) => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, e);
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  lastX = e.clientX; lastY = e.clientY;
  if (mode === 'right') {
    if (Math.hypot(e.clientX - rightStart.x, e.clientY - rightStart.y) <= 4) return;
    mode = 'orbit';
  }
  if (mode === 'orbit') {
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinch > 0) { view.distance = clamp((view.distance * pinch) / Math.max(d, 1), 6, 90); pinch = d; view.updateCamera(); }
      return;
    }
    view.yaw -= dx * 0.006;
    view.pitch = clamp(view.pitch + dy * 0.005, 0.1, 1.45);
    view.updateCamera();
    return;
  }
  if (mode === 'pan') {
    const s = view.distance * 0.0016;
    view.target.addScaledVector(new THREE.Vector3().setFromMatrixColumn(view.camera.matrixWorld, 0), -dx * s);
    view.target.addScaledVector(new THREE.Vector3().setFromMatrixColumn(view.camera.matrixWorld, 2), dy * s * 0.9);
    view.updateCamera();
    return;
  }
  const hit = pickAt(e);
  if(mode==='stroke'&&stroke?.brush){
    if(stroke.origin&&Math.hypot(e.clientX-stroke.origin[0],e.clientY-stroke.origin[1])<4)return;
    const steps=Math.min(80,Math.ceil(Math.hypot(dx,dy)/5));
    for(let i=1;i<steps;i++)applyAt(pickAt({clientX:lastX-dx*(1-i/steps),clientY:lastY-dy*(1-i/steps)}));
  }
  if (mode === 'stroke') applyAt(hit, activeTool(e));
  if(stage!=='wfc-home'){
    if(stage!=='scene-save')showFootprint(hit,stroke?.brush??readBrush(e));
    return;
  }
  // 选择工具不该出现「建造幽灵块」（那是 build 的预览），点到空处就收起来
  view.updateHover(tool === 'select' ? null : hit, activeTool(e));
});
// Plant crowns can project several plots away from their roots. Query
// the batch on planting and removal, leaving normal ground picks alone.
function plantHit(e,ground){
  const mesh=view.vegetation.group.getObjectByName('WFCPlantBuilder');
  if(!mesh?.visible||!view.vegetation.group.visible)return ground;
  const ray=new THREE.Raycaster(),xy=ndc(e),hits=[];
  ray.setFromCamera(new THREE.Vector2(...xy),view.camera);
  view.mixedPersp?.fixRay(ray,...xy);
  if(ground?.point)ray.far=ray.ray.origin.distanceTo(ground.point)+.04;
  THREE.Mesh.prototype.raycast.call(mesh,ray,hits);
  const first=hits.sort((a,b)=>a.distance-b.distance)[0];
  if(!first)return ground;
  const plot=mesh.userData.plots.findLast(p=>p.first<=first.faceIndex);
  return plot?{cell:world.cells[plot.id]}:ground;
}
function removeAt(e){
  if(stage==='scene-save')return;
  const plants=stage==='plant-builder',ground=pickAt(e);
  const hit=plants?plantHit(e,ground):ground;
  if(!hit?.cell)return;
  beginStroke();
  if(stage!=='wfc-home'){
    stroke.brush={plants,mode:'remove',erase:true,radius:0};
    stroke.flow=world.riverFlow?.version===world.version?world.riverFlow:null;
  }
  applyAt(hit,'erase');
  if(!stroke.changed&&stage==='land-builder'&&world.plants?.[hit.cell.id])
    toast('请先在自然植被页移除这株植物');
  endStroke();
}
function endPointer(e) {
  pointers.delete(e.pointerId);
  if(mode==='stroke'&&stroke?.brush&&!stroke.changed){
    if(stroke.brush.plants&&(world.plants?.[stroke.root]>>8)>=7)toast('本格已长满');
    else if(stroke.brush.plants)toast(stroke.brush.erase?'这里没有可清除的植被':'请在空草坪或沙滩上点种，避开房屋和河道');
    else toast('此处无法继续修改，请选择裸露地面');
  }
  if (mode==='right'&&e.type==='pointerup'&&e.button===2&&rightStart?.id===e.pointerId&&
      rightStart.stage===stage&&Math.hypot(e.clientX-rightStart.x,e.clientY-rightStart.y)<=4) {
    removeAt(e);
  } else if (mode === 'stroke') endStroke();
  if (pointers.size === 0) mode = null;
  pinch = 0;
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('pointerleave', () => { preview.visible=false;if (!mode) view.updateHover(null, tool); });
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  view.distance = clamp(view.distance * Math.exp(e.deltaY * 0.0011), 6, 90);
  view.updateCamera();
}, { passive: false });

/* ---- 键盘 ---------------------------------------------------------------- */
const TIMES = ['day', 'dusk', 'night'];
const TIME_NAMES = { day: '白天', dusk: '黄昏', night: '夜晚' };
function cycleTime() {
  const next = TIMES[(TIMES.indexOf(view.timeOfDay) + 1) % TIMES.length];
  view.setTimeOfDay(next);
  toast(`光照：${TIME_NAMES[next]}`);
}
addEventListener('keydown', (e) => {
  if (replaying) { if (e.key === 'Escape') replayAbort.abort(); return; }
  if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement || e.target.isContentEditable) return;
  const k = e.key.toLowerCase();
  if (scene === 'badnorth' && k === ' ') { e.preventDefault(); battle.togglePause(); return; }
  if (scene === 'badnorth' && k >= '1' && k <= '6') { const names = ['summer', 'dawn', 'rain', 'dusk', 'night', 'autumn']; applyBadNorthTheme(view, names[+k - 1]); toast('北境 · ' + names[+k - 1]); return; }
  if(stage!=='wfc-home'&&/^[1-9bepsi]$/.test(k))return;
  if (k >= '1' && k <= '9') { colorIndex = Number(k) - 1; refreshPalette(); if (tool === 'erase') setTool('build'); return; }
  if (k === 'b') setTool('build');
  else if (k === 'e') setTool('erase');
  else if (k === 'p') setTool('paint');
  else if (k === 's') { setTool('select'); toast('选择：点选 / Shift 多选 / Esc 取消'); }
  else if (k === 'escape') { if (!selection.empty) clearSelection(); }
  else if (k === 'i') { setTool('splice'); toast('嵌入房子：点裸露岩顶嵌入 / 再点移除'); }
  else if (k === 'z') undo();
  else if (k === 'y') redo();
  else if (k === 'n') cycleTime();
  else if (k === 'r') document.getElementById('demo').click();
  else if (k === 'c') document.getElementById('clear').click();
  else if (['t','g','f'].includes(k)) document.querySelector('[aria-controls="'+({t:'wfc-home',g:'land-builder',f:'plant-builder'})[k]+'"]').click();
  else if (k === 'h' || k === '?') helpEl.classList.toggle('hidden');
});

/* ---- 地址栏存档 ------------------------------------------------------------ */
/* 1198957499027795969 残差补全：分享串第三可选尾段（save.js meta）——自定义/预设调色板 +
 * 玩法天气状态（光照时段、北境主题、flatRoofs 等世界开关、雪雾/雾参数/风向）一起入档。
 * 编码侧 palette/开关直接读 world；视图侧字段由这里现取现传，不走 world.saveMeta 回落
 * （那是「上次导入的状态」，活动窗口的真实状态以 view/atmosphere 为准）。 */
const bnThemeKey = () => Object.keys(BN_PAL).find((k) => BN_PAL[k] === view.bnTheme) ?? null;
// 分享串 UI 尾段带最近 8 条撤销 + 8 条重做（save.js HISTORY_MAX 上限；整快照入档的体量取舍，
// 更早的步数不随链接走，truncated 位如实记）。
const HISTORY_SHARE = 8;
function historyMeta() {
  const cut = (stack, selStack) => {
    const k = Math.min(HISTORY_SHARE, stack.length);
    return {
      entries: stack.slice(-k).map((snapshot, i) => ({ snapshot, selection: selStack[selStack.length - k + i] ?? [] })),
      truncated: stack.length > k,
    };
  };
  const u = cut(undoStack, undoSel), r = cut(redoStack, redoSel);
  return u.entries.length || r.entries.length
    ? { undo: u.entries, undoTruncated: u.truncated, redo: r.entries, redoTruncated: r.truncated }
    : null;
}
function currentSaveMeta() {
  const a = view.atmosphere;
  return {
    palette: true,
    state: {
      timeOfDay: view.timeOfDay ?? 'day',season:world.season??'summer',
      bnTheme: bnThemeKey(),
      weather: a ? {
        snow: !!a.snow?.visible,
        fog: !!a.fog?.visible,
        fogOpacity: a.fogOpacity?.value ?? .35,
        fogSpeed: a.fogSpeed?.value ?? 1,
        windDeg: Math.round((Math.atan2(a.uWind.value.z, a.uWind.value.x) * 180 / Math.PI + 360) % 360),
      } : null,
    },
    ui: {
      tool,
      colorIndex,
      camera: { target: [view.target.x, view.target.y, view.target.z], yaw: view.yaw, pitch: view.pitch, distance: view.distance },
      selection: selection.ids(),
      history: historyMeta(),
    },
  };
}
/** 读档落进来的视图侧状态：world.palette/世界开关 save.js 已直接回写；这里应用时段/主题/天气。 */
function applySaveMeta(meta) {
  if (!meta) return;
  const st = meta.state;
  if (st) {
    if (scene === 'badnorth' && st.bnTheme) applyBadNorthTheme(view, st.bnTheme);
    else if (st.timeOfDay && st.timeOfDay !== 'bn') view.setTimeOfDay(st.timeOfDay);
    seasonPicker.value=st.season??'summer';
    setLandscape(view,seasonPicker.value);
    const w = st.weather;
    if (w && view.atmosphere) {
      view.setDebug('snow', w.snow);
      view.setDebug('fog', w.fog);
      view.atmosphere.setFogAppearance({ opacity: w.fogOpacity, speed: w.fogSpeed });
      view.atmosphere.setWindDirection(w.windDeg);
    }
  }
  if(meta.palette){
    const saved=Object.values(harbours).find(p=>p.colors.every((hex,i)=>hex===world.palette.colors[i]));
    if(saved)world.palette=saved;
    world.styleChoice??=Object.keys(harbours).find(k=>harbours[k]===world.palette)??'auto';
  }
  if (meta.palette) buildPalette();   // world.palette 已被 decode 换掉，刷新色槽排
  const ui = meta.ui;                 // v5 尾段 4：工具/色槽/镜头/选中态/撤销栈随档回位
  if (ui) {
    if (ui.tool) setTool(ui.tool);
    if (ui.colorIndex != null) { colorIndex = Math.min(ui.colorIndex, world.palette.colors.length - 1); refreshPalette(); }
    if (ui.camera) {
      const c = ui.camera;
      view.target.set(c.target[0], c.target[1], c.target[2]);
      view.yaw = c.yaw;
      view.pitch = clamp(c.pitch, 0.1, 1.45);
      view.distance = clamp(c.distance, 6, 90);
      view.updateCamera();
    }
    if (ui.selection) { selection.set(ui.selection); refreshSelection({ prune: true }); }
    if (ui.history) {
      undoStack.length = 0; redoStack.length = 0; undoSel.length = 0; redoSel.length = 0;
      for (const e of ui.history.undo) { undoStack.push(e.snapshot); undoSel.push(e.selection ?? []); }
      for (const e of ui.history.redo) { redoStack.push(e.snapshot); redoSel.push(e.selection ?? []); }
      sceneStart = 0;               // 入档历史即本岛建造史，回放从栈底放起
      refreshUndo();
    }
  }
}
function scheduleHash() {
  clearTimeout(scheduleHash.t);
  scheduleHash.t = setTimeout(() => {
    try { history.replaceState(null, '', location.pathname + location.search + '#' + encodeWorld(world, scene, currentSaveMeta())); } catch { /* 忽略 */ }
  }, 350);
}

/* ---- 北境（Bad North）：主题 + 玩法层 ------------------------------------- */
const battle = new Battle(view);
view.battle = battle;
// 北境缓坡（softTops）：单位 / 尸体 / 脚印画在连续坡面上，而不是整数层台阶上（逻辑层不变）
view.visualOffset = makeSoftGround(world, view.levelHeight, (x, z) => view.index?.cellAt?.(x, z));
view.onFrame = (dt) => battle.update(dt);
let bnOn = false;
function syncBadNorth() {
  if (scene === 'badnorth') {
    applyBadNorthTheme(view, bnThemeKey() ?? 'summer');   // 分享串带回的主题优先，没有再 summer
    // 北境没有云、海鸥、观光船、彩旗绳（官网截图里都没有）
    for (const k of ['clouds', 'birds', 'boats', 'wires', 'flags', 'butterflies']) view.setDebug(k, false);
    // 等植被 / 导航刷新完（view 里是 450 ms 的防抖）再开局
    // 分享串 / 带入的岛没有 island.js 记下的小屋表：按当前建筑现算，否则开局没有要守的屋
    if (!world.bnHouses) world.bnHouses = badNorthHousesOf(world);
    setTimeout(() => { if (scene === 'badnorth') battle.start(world); }, 600);
    bnOn = true;
  } else if (bnOn) {
    battle.stop();
    applyBadNorthTheme(view, null);
    for (const k of ['birds', 'boats', 'wires', 'flags', 'butterflies']) view.setDebug(k, true);
    bnOn = false;
  }
}

/* ---- 启动 ---------------------------------------------------------------- */
const params = new URLSearchParams(location.search);
terrainOpts = params.get('reach') === '1' ? { reach: true } : {};
let restored = false;
if (location.hash.length > 1) {
  try { scene = decodeWorld(decodeURIComponent(location.hash.slice(1)), world); applySaveMeta(world.saveMeta); restored = true; } catch (err) { console.warn('存档读取失败：', err.message); }
}
if (!restored) { scene = SCENES[params.get('scene')] ? params.get('scene') : (params.has('grow')?'town':'terrain'); populate(scene); }
else if(scene==="terrain")world.softTops=true;
view.changed();
if(!restored||!world.saveMeta?.ui?.camera)frameScene();
buildPalette();
setTimeout(syncBadNorth, 50);
buildSceneBar();
setTool(params.get('tool') === 'splice' ? 'splice' : 'build');
refreshUndo();

mountStudio(toast);
const builderBar=document.querySelector('#wfc-home');
const layoutPalette=id=>harbours[id]||harbours.nyhavn||PALETTES.town;
syncStyle=mountArchitectureStyles(builderBar,id=>{
  if(replaying)return;
  world.styleChoice=id;
  world.brushPalette=id==='auto'&&activeRecipe?layoutPalette(activeRecipe):null;
  view.changed();buildPalette();scheduleHash();
});
syncStyle(world.styleChoice??'auto');
const builderStatus=builderBar.querySelector('output');
let activeRecipe=null,recipeSeed=11;
function resetBuilderBar(){
  activeRecipe=null;
  builderBar.querySelector('#wfc-next').disabled=true;
  builderBar.querySelector('#wfc-next').textContent='换一组布局';
  builderStatus.textContent='选城市生成布局 · 有地形时沿坡增建';
  for(const b of builderBar.querySelectorAll('[data-plan]'))b.setAttribute('aria-pressed','false');
}
function generateRecipe(id,nextSeed){
  if(replaying)return;
  endStroke();
  const before=world.snapshot();
  before.layout=layoutState();
  const label=builderBar.querySelector(`[data-plan="${id}"]`).textContent;
  const replace=builderBar.querySelector('#plan-action').value==='replace';
  if(replace&&!protectScene('重建整景'))return;
  const preserve=!replace&&world.solid.some(Boolean);
  let count;
  try{
    if(preserve){count=settleLand(world,id,nextSeed,true,sceneId==='old-port');recipeSeed=nextSeed;}
    else {
      recipeSeed=applyRecipe(world,id,nextSeed);
      world.finishes.clear();
      world.palette=layoutPalette(id);
      buildPalette();
    }
  }
  catch(e){Object.assign(world,before.layout);world.restore(before);buildPalette();
    builderStatus.textContent=label+' · '+e.message+'（原场景已保留）';
    toast(builderStatus.textContent);return;}
  if((world.styleChoice??'auto')==='auto')world.brushPalette=layoutPalette(id);
  for(const c of world.cells)for(let h=1;h<=world.top(c);h++){
    if(world.isBuilt(c,h)&&(!preserve||!(before.solid[c.id]&(1<<(h-1)))))stamp(world,c,h,Math.max(0,world.color[c.id]));
  }
  buildPalette();
  pushUndo(before);
  updatePlants();
  activeRecipe=id;
  builderBar.querySelector("#plan-action").value="auto";
  if(!preserve)world.relaxedLand=id==='apostles';
  const environment=document.getElementById("environment-panel");
  if(environment)environment.open=false;
  builderBar.querySelector('#wfc-next').disabled=false;
  builderBar.querySelector('#wfc-next').textContent='再建一组';
  for(const b of builderBar.querySelectorAll('[data-plan]'))b.setAttribute('aria-pressed',String(b.dataset.plan===id));
  builderStatus.textContent=preserve?'沿坡新增 '+count+' 格 · 已保留河道和其余植被':'已重建 · 种子 '+recipeSeed+' · '+world.solid.filter(Boolean).length+' 格';
  builderStatus.textContent=label+' · '+builderStatus.textContent;
  toast(builderStatus.textContent);
  view.changed();view.frameTown();view.distance*=id==='apostles'?1.12:1.36;view.yaw=.32;view.updateCamera();
  refreshSelection({prune:true});scheduleHash();
}
for(const b of builderBar.querySelectorAll('[data-plan]'))b.onclick=()=>generateRecipe(b.dataset.plan,b.dataset.plan===activeRecipe?recipeSeed+12:11);
builderBar.querySelector('#wfc-next').onclick=()=>generateRecipe(activeRecipe,recipeSeed+12);
window.addEventListener('scenechange',resetBuilderBar);
const draftStatus=document.querySelector('#scene-save output');
function snapshotDraft(){
   const url=new URL(location.href);
   url.searchParams.set('gameScene',sceneId);
   url.searchParams.set('grid',gridKind);
   url.searchParams.set('relax',Math.round(grid.relaxation.strength*100));
   url.searchParams.set('landPlan',document.querySelector('#land-builder select').value);
   url.searchParams.set('landSeed',document.querySelector('#land-builder input[type=number]').value);
   for(const i of document.querySelectorAll('[data-land-param]'))url.searchParams.set('land_'+i.dataset.landParam,i.value);
   url.hash=encodeWorld(world,scene,currentSaveMeta());
   return url.search+url.hash;
}
mountScenePicker(snapshotDraft);
if(sceneId==='apostles'){
 const focus=document.createElement('select');
 focus.setAttribute('aria-label','巴黎六区定位');
 focus.add(new Option('巴黎六区 · 全景',''));
 districts.forEach(([name],i)=>focus.add(new Option(name,String(i))));
 document.querySelector('#game-scene').parentElement.after(focus);
 const size=document.createElement('span');
 size.textContent=Object.hasOwn(PARIS_GRIDS,gridKind)?'大图':'标准图';
 size.title=GRIDS[gridKind].name+' · 在网格与场景示例中切换';
 focus.after(size);
 focus.onchange=()=>{
   if(!focus.value){frameScene();return;}
   const [,x,z]=districts[+focus.value];
   const r=.73*Math.max(...world.cells.map(c=>Math.hypot(c.cx,c.cz)));
   const cell=index.cellAt(x*r,z*r);
   view.target.set(x*r,cell?world.ground(cell)*.5:0,z*r);
   view.distance=Math.max(10,r*.95);view.updateCamera();
   toast('六区共用原岸线 · 铁路与桥头留空');
 };
}

document.querySelector('#draft-save').onclick=()=>{
 try{
   localStorage.setItem(draftKey,snapshotDraft());
   draftStatus.textContent=sceneLabel+' · 草稿已保存到本机';
 }catch(e){draftStatus.textContent='保存失败 · '+e.message;}
};
document.querySelector('#draft-load').onclick=()=>restoreDraft(draftKey);
document.querySelector('#recover-scene').onclick=()=>restoreDraft(draftKey+':before');
function restoreDraft(key){
 try{
   const draft=localStorage.getItem(key);
   if(!draft){draftStatus.textContent=key===draftKey?'还没有本机草稿':'此场景还没有替换前备份';return;}
   if(!protectScene('读取备份'))return;
   const url=new URL(location.href),saved=new URL(location.pathname+draft,location.origin);
   url.search=saved.search;url.searchParams.set('gameScene',sceneId);url.hash=saved.hash;
   clearTimeout(scheduleHash.t);
   history.replaceState(null,'',url);location.reload();
 }catch(e){draftStatus.textContent=e.message;}
};
document.getElementById('undo').onclick = undo;
document.getElementById('redo').onclick = redo;
document.getElementById('replay').onclick = replay;
document.getElementById('exportobj').onclick = async () => { const { downloadOBJ } = await import('../tools/objexport.js'); downloadOBJ(view.worldMesh.geometry, `town-${Date.now() % 1e6}.obj`); };
document.getElementById('exportscene').onclick = async () => { const { downloadSceneOBJ } = await import('../tools/objexport.js'); downloadSceneOBJ(view, `town-scene-${Date.now() % 1e6}`); };
document.getElementById('demo').onclick=()=>{
 if(replaying)return;
 document.querySelector('#land-next').click();
 toast('已预选地形种子 · 当前场景未变');
};
document.getElementById('clear').onclick = () => { if (replaying||!protectScene('清空场景')) return; pushUndo(world.snapshot()); world.reset(); view.changed(); refreshSelection({ prune: true }); scheduleHash(); toast('已清空'); };
document.getElementById('share').onclick = async () => {
  const code = encodeWorld(world, scene, currentSaveMeta());
  const url=location.origin+location.pathname+snapshotDraft();
  try { await navigator.clipboard.writeText(url); toast(`分享链接已复制（${code.length} 字符）`); } catch { toast('复制失败，链接已写入地址栏'); }
  history.replaceState(null, '', '#' + code);
};
document.getElementById('help').onclick = () => helpEl.classList.toggle('hidden');
document.getElementById('helpclose').onclick = () => helpEl.classList.add('hidden');
document.getElementById('timeofday').onclick = cycleTime;
const PALETTE_ORDER = ['town', 'pastel', 'dusk'];
document.getElementById('palettestyle').onclick = () => {
  if (replaying) return;
  paletteName = PALETTE_ORDER[(PALETTE_ORDER.indexOf(paletteName) + 1) % PALETTE_ORDER.length];
  world.styleChoice='';
  world.brushPalette = PALETTES[paletteName];
  view.changed();
  buildPalette();
  toast(`新建配色：${brush(world).name}`);
};
addEventListener('resize', () => view.resize());

let last = performance.now();
requestAnimationFrame(function frame(now) {
  view.render(Math.max(0, Math.min(0.05, (now - last) / 1000)));
  last = now;
  requestAnimationFrame(frame);
});

mountLearnPanel(view, world, { getScene: () => scene, loadScene: (s) => loadScene(s, true) });
const walk = mountWalkthrough({
  view, world,
  // 示例里换场景不进撤销栈；同一个种子 → 地形几步和融合几步是同一座岛
  loadSceneQuiet: (s) => { seed = 7; buildScene(world, s, seed); view.changed(); view.frameTown(); scene = 'fusion'; buildSceneBar(); },
  getGridKind: () => gridKind,
  onExit: () => { scene = 'fusion'; buildSceneBar(); scheduleHash(); },
});
if (params.get('walk')) walk.open();
const setWallPalette=(colors)=>{if(replaying)return;world.palette=withPaletteColors(world.palette,colors);view.changed();buildPalette();};
window.rea = { world, grid, gridKind, view, walk, setWallPalette, selection: selectionApi, setTool, get battle() { return battle; }, loadScene: (s) => loadScene(s, true), get scene() { return scene; }, get replaying() { return replaying; }, encodeWorld, decodeWorld,
  // 906416813810049025：洞内光照（world.caveLight）的只读读数 —— 每条隧道的洞口/洞身系数、被压暗的顶点数
  caveLight: () => ({ plan: world.caveLight, report: caveLightReport(world.caveLight), shadedVerts: view.worldMesh.caveShadeVerts ?? 0, faceRejected: view.worldMesh.caveShadeStats?.rejected ?? 0 }) };

mountEnvironmentPanel(view, { getScene: () => scene });
// 1120036868966502401（第 161 轮）：`?gridwin=1` 打开「等距格 + 窗口补丁」调试层 ——
// 选中态的补丁窗口要看见就先得有这张格网。**必须放在面板挂载之后**：学习面板/环境面板挂载时
// 会按自己的勾选状态重放一遍 setDebug，提前打开会被它们改回 false（本轮实测：debugState.grid 变回 false，
// 格线几何在、画面上一根都没有）。
if (params.get('gridwin')) { view.setDebug('gridregular', true); view.setDebug('grid', true); }
// 1279107097108635649（第 303 轮）：桩片 f0146–0168 是**整岛**视角看三族分色（基座/铺地自成一族），
// 原来只能去环境面板点复选框，浏览器验收没法直达也读不到读数 —— 补 URL 入口与本页读数
// （`view.worldMesh.build.moduleParts` / `.partColors`）。`?parts=0` 退回「只给墙身分色」。
if (params.get('modules') && params.get('modules') !== '0') {
  view.setDebug('modules', true);
  if (params.get('parts') === '0') view.setDebug('moduleparts', false);
}
// 第 56 批 C03 · 807256278154301441 便宜的群体寻路（紫色螃蟹点沿屋顶/台阶成群走）：默认关，?crabs=1 打开
// 第 56 批 C03 · 793545297376972801 多格 WFC 解写进共享 World（外观交给共享建筑管线）：默认关，?multitile=<种子> 打开
if (params.get('multitile')) import('../build/multitile-world.js').then((m) => { window.rea.multitile = m.buildMultitileTower(world, index, { seed: Number(params.get('multitile')) || 3, size: [5, Number(params.get('mth')) || 8, 5] }); view.changed(); });
// r201 · 807256278154301441 平顶平台档（多层砖塔每层顶面 = 平台 + 临空矮护墙 + 檐下白腰线 + 坐地烟囱）：
// 片内没有一处坡顶/山墙，默认关（默认档几何与本档逐字节无关），?flatroof=1 打开
if (params.get('flatroof') && params.get('flatroof') !== '0') { world.flatRoofs = true; world.touch(); view.worldMesh?.invalidate?.(); }
// 第 61 批 · 1210969316071477248 屋顶瓦带（build/roof-band.js，REACode rooftileband + roofband3d）：默认开，?roofband=0 关（A/B 对照）
if (params.get('roofband') === '0') { world.roofBands = false; world.touch(); view.worldMesh?.invalidate?.(); }
if (params.get('crabs')) import('../life/crab-swarm.js').then((m) => { window.rea.crabs = m.attachCrabSwarm(view, world); });
// 1246074663546916873 道具出现/消失弹簧动画（world/prop-anim-layer.js）：默认关，?propanim=1 打开
if (params.get('propanim')) import('./prop-anim-layer.js').then((m) => { window.rea.propAnim = m.attachPropAnim(view, world); });
// r56 C05·C：1205422438437273601 门窗模板挖洞 —— 第 132 轮起**主场景默认开**（片子里门窗就是 zbuffer 挖洞 + 洞侧壁，
// 不是贴片；本仓门窗在 buildings.js 里只画了玻璃/门板一片薄面，默认关 = 全岛门窗都没有洞深），`?punch=0` 关档；
// 1275089608758484992 教堂高拱龛（?churchDoors=1）；806904557502464000 运河拱桥（?canalBridges=1）——这两项默认仍关
if (params.get('punch') !== '0') import('../render/opening-punch-layer.js').then((m) => { window.rea.punch = m.attachOpeningPunch(view); });
for (const f of ['churchDoors', 'canalBridges']) if (params.get(f)) { world[f] = true; world.touch(); view.worldMesh?.invalidate?.(); }
// 1371460793032716290 Palette.png 热重载（world/palette-png.js，C05 r56）：默认关，?palettePng=[url] 打开，下行 = 墙色槽
if (params.get('palettePng') !== null) import('./palette-png.js').then((m) => { window.rea.palettePng = m.watchPalettePng(params.get('palettePng') || 'palettes/Palette.png', (row) => setWallPalette(world.palette.colors.map((c, i) => row[i] ?? c)), { getColors: () => world.palette.colors, wallRow: +(params.get('paletteRow') ?? 1) }); });
// r56 C05·D：1257213678056857600/1189902695303458816 钢架（?steelFrame=1）；1238474550511308800 后院矮墙拱门（?yardWalls=1）；1246074663546916873 后院真树出现/消失（?yardanim=1）——默认全关
for (const f of ['steelFrame', 'yardWalls']) if (params.get(f)) { world[f] = true; world.touch(); view.worldMesh?.invalidate?.(); }
if (params.get('yardanim')) import('./prop-anim-yard-r56.js').then((m) => { window.rea.yardAnim = m.attachYardPropAnim(view, world); });
// r56 C06：图标工具条/倾斜菜单/实时存档串（?gameui=1）+ 拓扑直线手柄光标/连刷（?topoline=1）——ui/game-ui-c06.js，默认关
if (params.get('gameui') || params.get('topoline')) import('../ui/game-ui-c06.js').then((m) => { window.rea.gameUI = m.mountGameUI({ world, grid, view, setTool, undo, redo, pushUndo, encodeWorld: (w, s) => encodeWorld(w, s, currentSaveMeta()), decodeWorld: (s, w) => { const r = decodeWorld(s, w); applySaveMeta(w.saveMeta); return r; }, getScene: () => scene, scheduleHash, undoDepth: () => undoStack.length, redoDepth: () => redoStack.length }, { toolbar: !!params.get('gameui'), menu: !!params.get('gameui'), savestring: !!params.get('gameui'), topoline: !!params.get('topoline') }); });
// r56 C06：1313837640366596096 完美环飞岛（?flying=1，默认关）：环内整列体素抬高 + 细腿 + 外沿小构件——world/flying-town-c06.js
if (params.get('flying')) import('./flying-town-c06.js').then((m) => { window.rea.flying = m.attachFlyingTown(view, world, grid, { lift: Number(params.get('lift')) || 3, loop: Number(params.get('loop')) || 0 }); });
// r56 C10：1849732997945110651 全局水面泡沫遮罩（?c10=foammask）+ 1664565063552847873 绕岛染料流（?c10=fluid）——world/view-c10.js，默认关
if (params.get('c10')) import('./view-c10.js').then((m) => { window.rea.c10 = m.installC10(view, params.get('c10')); });
// 1768627849529893109（r285）：`?sphere=R` 把 WorldMesh + 海面/岸带整体贴到半径 R 的球上（默认关）。
// `?sea=0` 只贴地形不贴水面/岸带（对照用），`?radialup=0` 退回「vUp = 世界 +Y」的平面口径（对照用）。
// r286：`?props=0` 让附属层（植被/装饰/灯塔）不贴球、逐帧层也不隐藏（对照用）。
if (params.get('sphere')) {
  view.setSphereWrap({ on: true, R: Number(params.get('sphere')) || 12, mode: params.get('sphereMode') || 'sphere',
    sea: params.get('sea') !== '0', radialUp: params.get('radialup') !== '0', props: params.get('props') !== '0' });
}
// 1991099314714902634（545 帧·岸浪）：岸线白带**是分段的**（有浪的岸段亮、段间留缝、缝隙随时间扫过并胀缩），
// 本仓原裙带沿全岸常亮 100% → 第 180 轮起默认分段，`?skirt=plain` 回旧档；强度/漂移可用 uniform 调
if (params.get('skirt') === 'plain') view.skirtMaterial.uniforms.uSkirtBreak.value = 0;
// 1260586697538113537 编辑特效层（撤销/重做/回放的弹出·水花·灰尘·音效错拍）：默认开，?editfx=0 整层关
if (params.get('editfx') === '0') view.setDebug('editfx', false);
// 926903893866541057（第 261 轮）：片内风场是**均匀场**、雪迹同向等距且穿建筑不遮挡。
// `?snow=1` 开雪；`?winduniform=1` 走原作档（均匀场 + 雪穿建筑 + 雪层不做遮挡剔除）。
if (params.get('snow')) view.setDebug('snow', true);
// 926890207298899969（r417）：`?clay=1` = 只有地形的白模档（整片米白几何 + 阴影，无单位/植被/旗绳蝶）。
// 片内 f0020–0029 / f0104–0116 / f0277–0287 三次硬切进这一档；关档沿用 lightonly 的旧口径。
if (params.get('clay')) view.setDebug('clay', params.get('clay') !== '0');
if (params.get('winduniform')) view.setDebug('winduniform', params.get('winduniform') !== '0');
// 1727324352264474664 快速转镜拖抹：拖尾长度档。默认钉子 32px（既有像素账不变）；
// `?whiplen=auto` 改按本帧外圈位移自适应（片内快速转镜的拖影长到画面宽 1/3，慢转几乎为零），`?whiplen=<px>` 钉死。
if (params.get('whiplen') !== null) {
  const wl = params.get('whiplen');
  view.smearCap = wl === 'auto' ? 0 : Math.max(1, Number(wl) || 32);
  if (view.smearStats) view.smearStats.maxPx = view.smearCap === 0 ? 'auto' : view.smearCap;
}

// Keep HUD edits out of the read-only playback; the same button stops it.
document.getElementById('hud').addEventListener('click', e => {
  if (replaying && !e.target.closest('#replay, [data-command="replay"]')) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);

// 1215642481162887168（第 263 轮）：片内小镇是**从空水面逐块长出来**的（330 帧 / 9.94fps / 33s，
// 0000–0002 纯水面，0003 起墙身整块出现，0035 起钢腿码头往外接，0300 才稳定）——本仓原来一次算完，
// 缺的就是这条生长时序。`?grow=1` 起播（数值=每步毫秒，默认 120 ≈ 片内 1–3 帧一块），`?grow=0` 关；
// 回放顺序 = generateTown 的真实写入顺序（src/world/town-growth.js），window.rea.growth 出进度读数。
if (params.get('grow') && params.get('grow') !== '0' && scene === 'town') {
  import('./town-growth.js').then((m) => {
    const step = Number(params.get('grow'));
    window.rea.growth = m.startGrowth({ world, grid, view, seed, schemeIndex: 0, interval: step > 1 ? step : 120 });
  });
}
