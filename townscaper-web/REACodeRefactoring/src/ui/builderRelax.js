import {bindParis} from '../terrain/parisSite.js';
import {mountSurfaceControls} from '../ui/builderSurface.js';
import {mountPublish} from "./publish.js";
import {buildCellIndex} from '../core/spatial.js';

export function mountRelax({grid,world,index,view,adjust,save,snapshot}){
 const bar=document.createElement('div');
 bar.id='grid-relax';
 bar.innerHTML='<label>共享网格松弛 <input aria-label="共享网格松弛" type="range" min="0" max="100" step="1"></label><output></output><button type="button">对照原网格</button><button type="button" aria-pressed="false">显示网格</button>';
 const slider=bar.querySelector('input'),status=bar.querySelector('output');
 const [compare,lines]=bar.querySelectorAll('button');
 const display=()=>{compare.textContent=+slider.value?'对照原网格':'恢复松弛';status.textContent=Math.round(grid.relaxation.strength*100)+'%';status.title=grid.relaxation.moved+' 个顶点已移动';};
 slider.value=Math.round(grid.relaxation.strength*100);display();
 function update(value){
   adjust(value/100);
   if(world.parisSite)bindParis(world);
   Object.assign(index,buildCellIndex(grid));
   const arr=view.gridFlatArr;arr.length=0;
   for(const c of grid.cells)c.pts.forEach((p,i)=>{
     const j=c.edgeNeighbors[i];if(j>=0&&j<c.id)return;
     const q=c.pts[(i+1)%c.n];arr.push(p.x,.015,p.z,q.x,.015,q.z);
   });
   world.touch();
   if(world.riverFlow)world.riverFlow.version=world.version;
   view.worldMesh._rvIndex=index;view.worldMesh._rvBakeKey=null;
   view.worldMesh.prev=null;view.worldMesh.invalidate();
   view.refreshGridGeometry();view.changed();display();
 }
 let frame=0;
 slider.oninput=()=>{
   cancelAnimationFrame(frame);
   frame=requestAnimationFrame(()=>{update(+slider.value);save();});
 };
 let previous=+slider.value||80;
 compare.onclick=()=>{
   if(+slider.value){previous=+slider.value;slider.value=0;}
   else slider.value=previous;
   slider.oninput();
 };
 lines.onclick=()=>{
   const show=!view.gridLines.visible;
   view.setGridRegular(false);view.setDebug('grid',show);
   lines.setAttribute('aria-pressed',String(show));
 };
 mountSurfaceControls(bar,view);
 mountPublish(document.querySelector('#publish-scene'),snapshot);
 bar.onkeydown=e=>e.stopPropagation();
 return scene=>{
   const target=document.querySelector(scene==='terrain'?'#land-builder':'#wfc-home');
   (document.querySelector('#studio-grid')??target.parentElement).append(bar);
   bar.hidden=scene==='badnorth';
 };
}
