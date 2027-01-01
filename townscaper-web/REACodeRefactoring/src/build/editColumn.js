import {basin,switchBasin} from './neighbourhood.js';
import {placeSpan} from '../world/editFace.js';
import {MAX_LEVEL} from '../core/world.js';

// Both editors pass a resolved face and the local plot's construction limit.
export function editColumn(world,hit,mode,color,brush,style,limit=()=>world.heightLimit??MAX_LEVEL){
   const fail=error=>({error});
   const {cell}=hit,top=world.top(cell),level=hit.level||top||1;
   // The first constructed level above water or rock owns the style.
   function baseLevel(c){
     let lv=1;
     while(lv<=MAX_LEVEL&&world.isRock(c,lv))lv++;
     return lv;
   }
   function grow(c,lv){
     const base=baseLevel(c);
     let finish=world.finishAt(c,base);
     if(!finish&&lv>base){
       // Earlier saves may have only upper-floor finishes.
       for(let i=base+1;i<=world.top(c);i++){
         if(!world.isBuilt(c,i))continue;
         finish=world.finishAt(c,i)??{id:style,palette:world.palette,color:Math.max(0,world.color[c.id])};
         break;
       }
       finish??={...brush,color};
       if(world.isBuilt(c,base))world.finishes.set(c.id+':'+base,finish);
     }
     finish??={...brush,color};
     world.finishes.set(c.id+':'+lv,finish);
     if(lv>base&&world.top(c)<=base)world.color[c.id]=finish.color;
   }
   if(mode==='basin'){
     const area=basin(world,cell);
     if(area&&!area.h&&area.cells.some(c=>limit(c)<1))return fail('院落超出建造边界');
     if(area)switchBasin(world,cell);
     if(!area)return fail('请点院内水面或地面，四周须有连续的房屋围合');
     return (area.h?'已恢复水院':'已生成花园')+' · '+area.cells.length+' 格';
   }
   if(mode==='deck'){
     if(level<2||!world.isBuilt(cell,level))return fail('请点二层以上的屋顶或侧墙');
     const side=hit.edge>=0;
     const dest=side?world.neighbor(cell,hit.edge):cell;
     if(dest&&world.allowed&&!world.allowed(dest.id))return fail('湖岸保护区不能建造');
     const h=side?level:world.deckAt(cell,level)&&world.deckAt(cell,level)!=='street'?level+1:level;
     if(!dest||h>limit(dest))return fail('已到建造边界');
     const extend=side||h!==level;
     if(extend){
       if(world.isSolid(dest,h))return fail('这一层已有建筑');
       const source=world.finishAt(dest,1)??world.finishAt(cell,level)??{id:style,palette:world.palette,color:Math.max(0,world.color[cell.id])};
       world.finishes.set(dest.id+':'+h,source);
       world.setSolid(dest,h,true);
     }
     world.decks.set(dest.id+':'+h,extend?'arcade':'terrace');
     world.touch();
     return '第 '+h+' 层 · '+(extend?'回廊已接好':'已改为露台');
   }
   if(mode==='replace'){
     if(!world.isBuilt(cell,level))return fail('请点地基或建筑');
     for(let lv=baseLevel(cell);lv<=top;lv++){
       if(world.isBuilt(cell,lv))world.finishes.set(cell.id+':'+lv,{...brush,color});
     }
     world.touch();
     return (top===baseLevel(cell)?'已指定地基 · ':'已换样 · ')+brush.palette.name+' · 可继续点选';
   }
   if(hit.span){
     if(hit.span.path.some(c=>level>limit(c)))return fail("连廊超出建造边界");
     for(const c of hit.span.path)grow(c,level);
     placeSpan(world,hit,color);
   }
   else if(mode==='build'){
     const next=world.isSolid(cell,level)?top+1:level;
     if(next>limit(cell))return fail('已到最高层');
     grow(cell,next);
     world.setSolid(cell,next,true);
     return (next===baseLevel(cell)?'已铺地基':'已加建至第 '+next+' 层')+' · '+world.finishAt(cell,next).palette.name;
   }else if(mode==='erase'){
     if(!top)return fail('这里已经是水面');
     const removed=world.isSolid(cell,level)?level:top;
     world.decks.delete(cell.id+':'+removed);
     world.finishes.delete(cell.id+':'+removed);
     world.setSolid(cell,removed,false);
     if(!world.ground(cell))world.river[cell.id]=0;
   }else{
     if(!top||!world.topIsBuilt(cell))return fail('请选择房屋');
     const old=world.finishAt(cell,level);
     if(level<2||!world.isBuilt(cell,level))return fail('请点要刷色的墙面');
     world.finishes.set(cell.id+':'+level,{...(old||{id:style,palette:world.palette}),color});
     world.touch();
   }
   if(hit.span){return '已连接第 '+level+' 层 · 跨 '+hit.span.path.length+' 格';}
   return ({erase:'已拆除',paint:'已刷色'})[mode]+' · 当前 '+world.top(cell)+' 层';
}
