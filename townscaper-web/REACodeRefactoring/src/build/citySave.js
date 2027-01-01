import {encodeWorld,decodeWorld} from '../world/save.js';
import {harbours} from './harbourStyle.js';
import {PALETTES} from '../core/palette.js';

export const cityKey=id=>'apostles-cities-v2:'+id;

export function packCity(id,world){
 const styles={},finishes=[];
 for(const [key,f] of world.finishes){
   if(/^style-/.test(f.id))styles[f.id]=f.palette;
   finishes.push([key,f.id,f.color]);
 }
 return JSON.stringify({id,layout:world.grid.kind,data:encodeWorld(world,'fusion'),styles,finishes,decks:[...world.decks]});
}

export function unpackCity(id,world,raw){
 if(!raw.startsWith('{'))return decodeWorld(raw,world); // original game save
 const entry=JSON.parse(raw);
 if(entry.id!==id||entry.layout!==world.grid.kind)throw Error('存档地块不匹配');
 const finishes=new Map(entry.finishes.map(([key,name,color])=>{
   const palette=name===''?PALETTES.town:entry.styles[name]??harbours[name];
   if(!palette?.colors?.length)throw Error('未找到保存的风格');
   return [key,{id:name,color,palette}];
 }));
 const decks=new Map(entry.decks);
 decodeWorld(entry.data,world);
 for(const [name,p] of Object.entries(entry.styles))if(/^style-\d+-\d+$/.test(name))harbours[name]=p;
 world.finishes=finishes;world.decks=decks;
}
