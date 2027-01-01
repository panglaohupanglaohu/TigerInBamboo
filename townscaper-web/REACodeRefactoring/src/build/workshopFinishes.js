import {bindParis} from '../terrain/parisSite.js';
import {encodeWorld,decodeWorld} from '../world/save.js';
import {PALETTES} from '../core/palette.js';
import {harbours} from './harbourStyle.js';

export function mixStyles(w){
  w.finishes=new Map();
  w.mixedStyles=true;
  w.finishAt=(c,h)=>c&&w.finishes.get(c.id+':'+h);
}
export function brush(w){
  const id=w.styleChoice??'auto';
  return w.brushPalette??(id==='auto'?w.palette:harbours[id]??PALETTES.town);
}
export function stamp(w,c,h,color,palette=brush(w)){
  w.finishes.set(c.id+':'+h,{palette,color,id:Object.keys(harbours).find(k=>harbours[k]===palette)??''});
}
function historyEntries(meta){
  const history=meta?.ui?.history;
  return [...history?.undo??[],...history?.redo??[]].map(e=>e.snapshot);
}
// Keep the legacy bitstream intact. Share palette definitions across undo states.
export function encodeWorkshop(w,scene,meta){
  const code=encodeWorld(w,scene,meta);
  if(!w.mixedStyles)return code;
  const styles=[],ids=new Map();
  const layers=[w,...historyEntries(meta)].map(state=>Array.from(state.finishes??[],([key,f])=>{
    if(!ids.has(f.palette))ids.set(f.palette,styles.push([f.id,f.palette])-1);
    return [key,ids.get(f.palette),f.color];
  }));
  const data={paris:w.parisSite?1:undefined,styles,layers,choice:w.styleChoice,base:w.palette?.harbour?w.palette:null,brush:w.brushPalette};
  const bytes=new TextEncoder().encode(JSON.stringify(data));
  let binary='';
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return code+'~'+btoa(binary);
}
export function decodeWorkshop(code,w){
  const [raw,extra]=code.split('~');
  const data=extra?JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(extra),c=>c.charCodeAt(0)))):null;
  const layers=data?.layers.map(layer=>new Map(layer.map(([key,i,color])=>{
    const [id,palette]=data.styles[i];
    if(!Array.isArray(palette?.colors)||!palette.colors.length||!Number.isInteger(color))throw Error('建筑风格数据无效');
    return [key,{id,palette,color}];
  })));
  const scene=decodeWorld(raw,w);
  if(data?.paris===1)bindParis(w);
  mixStyles(w);
  w.brushPalette=data?.brush;
  w.styleChoice=data?.choice;
  if(data?.base?.colors?.length)w.palette=data.base;
  if(layers)[w,...historyEntries(w.saveMeta)].forEach((state,i)=>state.finishes=layers[i]??new Map());
  return scene;
}
