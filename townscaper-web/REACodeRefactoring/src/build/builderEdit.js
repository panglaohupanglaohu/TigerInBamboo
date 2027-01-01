import {editColumn} from './editColumn.js';
import {mountBuilderCamera} from './builderCamera.js';
import {editTarget} from '../world/editFace.js';

import {encodeWorld,decodeWorld} from '../world/save.js';

export function mountEditor({canvas,world,view,getMeta,restoreMeta,describe,useGrid}){
 const root=document.querySelector('#edit'),palette=document.querySelector('#paints'),output=root.querySelector('output');
 const back=[],forward=[],key='rea.wfc.local.v1';
 let tool='build',color=0;
 const snapshot=()=>({meta:getMeta(),data:world.snapshot()});
 const sync=message=>{
   root.querySelector('#undo').disabled=!back.length;
   root.querySelector('#redo').disabled=!forward.length;
   output.textContent=message;
   view.updateHover(null,tool);view.changed();
 };
 function record(state){
   back.push(state);if(back.length>40)back.shift();forward.length=0;
   sync('已修改 · 可保存到本机');
 }
 function move(from,to,message){
   if(!from.length)return;
   to.push(snapshot());const s=from.pop();
   useGrid(s.meta.layout);world.restore(s.data);restoreMeta(s.meta);sync(message);
 }
 root.querySelector('#undo').onclick=()=>move(back,forward,'已撤销');
 root.querySelector('#redo').onclick=()=>move(forward,back,'已重做');
 root.querySelector('#save').onclick=()=>{
   try{localStorage.setItem(key,JSON.stringify({meta:getMeta(),data:encodeWorld(world,'town')}));sync('已保存到本机');}
   catch{sync('保存失败，请检查浏览器存储');}
 };
 root.querySelector('#load').onclick=()=>{
   const before=snapshot();
   try{
     const s=JSON.parse(localStorage.getItem(key));
     if(!s)return sync('尚未保存过方案');
     useGrid(s.meta.layout??"legacy");decodeWorld(s.data,world);restoreMeta(s.meta);record(before);frame();sync('已读取本机方案');
   }catch{useGrid(before.meta.layout);world.restore(before.data);restoreMeta(before.meta);sync('无法读取此方案');}
 };
 function choose(id){
   tool=id;
   output.textContent=({basin:'点击完全围合的水面或花园，整院切换',deck:'点屋顶改露台 · 点侧墙外接回廊 · 点平台叠层',replace:'点地基指定风格 · 点建筑整格换样',build:'加建沿用地基风格 · 换样可指定地基',paint:'点击墙面刷色',erase:'点击拆除一层'})[id];
   for(const b of root.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(b.dataset.tool===tool));
 }
 for(const b of root.querySelectorAll('[data-tool]'))b.onclick=()=>choose(b.dataset.tool);
 world.palette.colors.forEach((hex,i)=>{
   const b=document.createElement('button');
   b.style.background=hex;b.title='墙色 '+(i+1);b.setAttribute('aria-label',b.title);
   b.setAttribute('aria-pressed',String(i===color));
   b.onclick=()=>{
     palette.children[color].setAttribute('aria-pressed','false');color=i;b.setAttribute('aria-pressed','true');
     if(tool==='erase')choose('paint');
   };
   palette.append(b);
 });
 const pick=e=>{
   const r=canvas.getBoundingClientRect();
   return view.pick((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height);
 };
 function edit(e,mode){
   const hit=editTarget(world,pick(e),mode);
   if(!hit)return sync('请在可建造水面或建筑上点击');
   if(world.allowed&&!world.allowed(hit.cell.id))return sync("湖岸保护区不能建造");
   const before=snapshot();
   const result=editColumn(world,hit,mode,color,world.brush,before.meta.style);
   if(result.error)return sync(result.error);
   view.worldMesh.invalidate();record(before);describe();
   output.textContent=result;
 }
 const frame=mountBuilderCamera({
   canvas,view,pick,edit,activeTool:()=>tool,
   hover:e=>view.updateHover(pick(e),tool==='replace'?'paint':e.shiftKey?'erase':tool)
 });
 window.addEventListener('keydown',e=>{
   if(document.querySelector("#studio").open)return;
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();root.querySelector(e.shiftKey?'#redo':'#undo').click();}
 });
 choose(tool);sync('点墙扩建 · 绿色预览可连楼 · 右键拆除');
 return {frame,styleSelected(){
   choose(tool==='replace'?'replace':'build');sync(output.textContent);
 },regenerate(fn){const before=snapshot();fn();record(before);}};
}
