import {mountSurfaceControls} from '../ui/builderSurface.js';
import {mountPublish} from '../ui/publish.js';
import {parcelPlan} from './placePlan.js';
import {lanternLight} from './lanternLight.js';
import {district,districts,parisPlans,cityKey,packCity,unpackCity} from './archipelago.js';
import {installTerraces,terraceStreet} from './terraces.js';
import {mountStudio} from './styleStudio.js';
import {harbours,mountStyles} from './harbourStyle.js';
import {mountEditor} from './builderEdit.js';
import {View} from '../world/view.js';
import {World} from '../core/world.js';
import {gridKind,parcelGrid} from './parcelGrid.js';
import {buildCellIndex} from '../core/spatial.js';
import {PALETTES} from '../core/palette.js';
import {recipes} from './WFCBuildingBuilder.js';
import {applyRecipe} from './applyRecipe.js';

const canvas=document.querySelector('#view');
let recipe=Object.hasOwn(recipes,location.hash.slice(1))?location.hash.slice(1):'morris',seed=11,style='nyhavn';
const id=new URLSearchParams(location.search).get('city');
const embedded=new URLSearchParams(location.search).has('embedded')&&parent!==window;
const lake=embedded&&id==='morris-lake'?parent.document.querySelector('#game').contentWindow.__tmLakeBuilder:null;
function lakeTown(){
 const world=new World(parcelGrid('legacy'));
 installTerraces(world);
 world.recipe='morris';world.allowed=lake.allowed;world.heightLimit=lake.maxLevel;
 return {world,style:'',name:'莫西斯湖'};
}
const town=lake?lakeTown():Object.hasOwn(districts,id)?district(id):null;
if(town){recipe=town.world.recipe;style=town.style;}
let layout=lake?'legacy':gridKind(recipe);
const world=town?.world??new World(parcelGrid(layout));
if(!town)installTerraces(world);
world.pickRoofs=true;
world.palette=PALETTES.town;
const view=new View(canvas,world,world.grid,buildCellIndex(world.grid),{levelHeight:.5});
const lightEaves=lanternLight(view.scene,view.material,view.nightUniform);
const daylight=document.querySelector('#daylight');
daylight.onchange=()=>{view.setTimeOfDay(daylight.value);view.changed();};
view.decor.setLayer("wires",false); // Shared street mesh owns the spans in both editor and game.
document.querySelector('#rim').onchange=e=>view.setDebug('backlit',e.target.checked);
const select=document.querySelector('#harbour');
const palette=id=>harbours[id]||PALETTES.town;
world.palette=palette(style);
world.finishes??=new Map();
world.finishAt=(cell,level)=>world.finishes.get(cell.id+':'+level);
function setStyle(id){
 select.value=id;
 world.brush={id,palette:palette(id)};
 document.querySelectorAll('#paints button').forEach((b,i)=>b.style.background=world.brush.palette.colors[i]);
}
mountStyles(select,id=>{setStyle(id);editor.styleSelected();});
setStyle(style);
function useGrid(next){
 if(layout===next)return;
 // Terrain caches adjacency by grid identity. Never mutate a previous grid.
 const grid=parcelGrid(next);
 world.grid=view.grid=view.birds.grid=grid;
 Object.assign(view.index,buildCellIndex(grid));
 const {solid,rock,color,river}=new World(grid);
 Object.assign(world,{solid,rock,color,river,_regions:null,_regionsVersion:-1});
 world.touch();layout=next;
 view.worldMesh.prev=null;view.worldMesh.invalidate();view.refreshGridGeometry();
}
function draw(){
 useGrid(gridKind(recipe));
 world.finishes.clear();world.decks.clear();
 const base=['edinburgh','venice','bohemia','karlsruhe','carcassonne'].includes(recipe)?recipe:'nyhavn';
 if(style!==base){style=base;world.palette=palette(base);setStyle(base);}
 seed=applyRecipe(world,recipe,seed);
 if(recipe==='oldCity')terraceStreet(world);

 describe();view.changed();editor.frame();view.vegetation.clouds=false;
}
function describe(){
 world.recipe=recipe;
 document.querySelector('#fan-views').hidden=recipe!=='karlsruhe';
 const cells=world.cells.filter(c=>world.top(c)>0);
 const svg=document.querySelector('svg');
 const extent=Math.max(1,...cells.map(c=>Math.max(Math.abs(c.cx),Math.abs(c.cz))))+1;
 svg.setAttribute('viewBox',[-extent,-extent,2*extent,2*extent].join(' '));
 svg.innerHTML=cells.map(({pts,n})=>'<polygon stroke="#fffaf0" stroke-width=".035" fill="'+({3:'#db8056',4:'#6ca4a0',6:'#e8bd62'})[n]+'" points="'+pts.map(p=>p.x+','+p.z).join(' ')+'"/>').join('');
 document.querySelector('#stats').textContent=[3,4,6].map(n=>n+' 边 '+cells.filter(c=>c.n===n).length).join(' · ')+'　种子 '+seed+'　已建 '+cells.length+' 格';
 document.querySelector('aside b').textContent=({karlsruhe:'扇城 · 九条放射街',carcassonne:'卡尔卡松 · 双城墙'})[recipe]||'实际建造地块';
 for(const b of document.querySelectorAll('[data-id]'))b.setAttribute('aria-pressed',b.dataset.id===recipe);
 }
function getMeta(){
 return {layout,recipe,seed,style,decks:[...world.decks],brush:select.value,finishes:Array.from(world.finishes,([key,f])=>[key,f.id,f.color])};
}
function restoreMeta(m){
 recipe=m.recipe;seed=m.seed;style=m.style||'';
 world.palette=palette(style);
 setStyle(m.brush??style);
 world.decks=new Map(m.decks||[]);
 world.finishes=new Map((m.finishes||[]).map(([key,id,color])=>[key,{id,color,palette:palette(id)}]));
 view.worldMesh.invalidate();describe();
}
const editor=mountEditor({canvas,world,view,getMeta,restoreMeta,describe,useGrid});
mountStudio({view,world,editor,select,setStyle});
for(const b of document.querySelectorAll('[data-id]'))b.onclick=()=>editor.regenerate(()=>{recipe=b.dataset.id;seed=11;draw();});
document.querySelector('#roll').onclick=()=>editor.regenerate(()=>{seed+=12;draw();});
window.onresize=()=>view.resize();
const full=document.querySelector('#full');
full.onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
 catch{document.querySelector('#edit output').textContent='浏览器未允许全屏';}
};
document.onfullscreenchange=()=>{full.textContent=document.fullscreenElement?'退出全屏':'全屏';view.resize();};
if(!town){
 draw();
 const placement=document.createElement('div');
 placement.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-top:6px';
 document.querySelector('#edit').append(placement);
 mountSurfaceControls(placement,view);
 mountPublish(placement,()=>parcelPlan(world,style));
}
else{
 document.body.classList.add('city');
 const back=document.querySelector('header a[href="index.html"]');
 back.href='/TigerMessenger/pipeline.html#scene';
 back.textContent='返回系统工坊';
 document.querySelector('header strong').textContent='十二门徒 · 城区编辑';
 const list=document.querySelector('#city-list'),save=document.querySelector('#publish-city');
 const status=document.querySelector('#edit output');
 list.hidden=!!lake;save.hidden=false;
 if(embedded){
   document.body.classList.add('embedded');
   if(lake)document.querySelector('header strong').textContent='莫西斯湖 · 建筑编辑';
 }
 for(const [key,[name]] of Object.entries(districts))list.add(new Option(parisPlans[key]?.[2]??harbours[name].name,key));
 list.value=id;
 list.onchange=()=>{const next=list.value;list.value=id;location.search='?city='+next+(embedded?'&embedded=1':'');};
 const key=cityKey(id);
 let last,baseline;
 const serialize=()=>packCity(id,world);
 const backup=document.createElement('button');
 backup.hidden=true;backup.textContent='下载建筑备份';save.after(backup);
 backup.onclick=()=>{
   const link=document.createElement('a');
   link.download=id+'.json';
   link.href=URL.createObjectURL(new Blob([serialize()],{type:'application/json'}));
   link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
 };
 try{
   last=lake?lake.read():localStorage.getItem(key);
   if(last)unpackCity(id,world,last);
   baseline=serialize();
   status.textContent=last?'已读取游戏存档':'已载入游戏初始布局';
 }catch{save.disabled=true;status.textContent='无法读取游戏存档，已暂停写入';}
 if(location.port==='8766'){
   save.disabled=true;status.textContent='请从十二门徒编辑游戏入口打开';
   back.href=document.querySelector('#game-editor').href.replace('bay-2',id);
   back.textContent='进入游戏存档 ↗';
 }
 save.onclick=()=>{
   backup.hidden=true;
   try{
     if(lake){
       if(lake!==parent.document.querySelector('#game').contentWindow.__tmLakeBuilder)throw Error('游戏已重新载入，请先下载备份');
       const raw=serialize();
       lake.save(raw,last);last=lake.read();baseline=raw;
       status.textContent='已保存到游戏 · 莫西斯湖（本机）';return;
     }
     if(localStorage.getItem(key)!==last)throw Error('游戏存档已变化，请先下载备份');
     const raw=serialize();
     if(last)localStorage.setItem(key+':backup',last);
     localStorage.setItem(key,raw);last=baseline=raw;
     status.textContent='已保存到游戏 · '+town.name;
   }catch(error){backup.hidden=false;status.textContent='保存失败：'+error.message;}
 };
 window.hasUnsavedCity=()=>!!baseline&&serialize()!==baseline;
 window.addEventListener('keydown',e=>{
   if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'){e.preventDefault();save.click();}
 });
 window.addEventListener('beforeunload',e=>{
   if(window.hasUnsavedCity()){e.preventDefault();e.returnValue=true;}
 });
 describe();view.changed();editor.frame();view.vegetation.clouds=false;
}
let lastBuild;
function tick(){
 view.render(.016);
 const build=view.worldMesh.build;
 if(build&&build!==lastBuild){
   lastBuild=build;
   lightEaves(view.worldMesh.geometry,build.roofStats.lanterns);view.changed();
   document.querySelector('#pieces').textContent='当前结构 '+build.modules+' 种'+(style?' · 立面组合 '+build.facadeVariants.size+' 种':'');
 }
 requestAnimationFrame(tick);
}
tick();
