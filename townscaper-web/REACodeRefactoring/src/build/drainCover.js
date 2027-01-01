import {hash01} from '../core/noise.js';

// One clear strip of paving separates the cover from doors and waterfront rails.
export function planCovers(world,tops,yard){
  const sites=new Map();
  const paved=id=>id>=0&&tops[id]===1&&!yard[id]&&world.isBuilt(world.cells[id],1);
  for(const c of world.cells){
    if(!paved(c.id)||!c.edgeNeighbors.every(paved))continue;
    if(!c.edgeNeighbors.some(id=>world.cells[id].edgeNeighbors.some(n=>n>=0&&world.isBuilt(world.cells[n],2))))continue;
    let r=.21;
    c.pts.forEach((a,i)=>{
      const b=c.pts[(i+1)%c.pts.length],dx=b.x-a.x,dz=b.z-a.z;
      r=Math.min(r,.83*Math.abs(dx*(c.cz-a.z)-dz*(c.cx-a.x))/Math.hypot(dx,dz));
    });
    if(r<.145)continue;
    const key=Math.floor(c.cx/5)+','+Math.floor(c.cz/5);
    const score=r+.04*hash01(c.id*137);
    if(!sites.has(key)||sites.get(key).score<score)sites.set(key,{c,r,score});
  }
  const selected=new Map();
  for(const site of [...sites.values()].sort((a,b)=>b.score-a.score)){
    const {c,r}=site;
    if([...selected.keys()].some(id=>Math.hypot(c.cx-world.cells[id].cx,c.cz-world.cells[id].cz)<5))continue;
    selected.set(c.id,r);
  }
  return selected;
}

export function drawCover(w,c,y,r){
  const up=[0,1,0],dark=w.c('#483938'),stone=w.c('#b59e88'),iron=w.c('#935b50');
  const point=(a,s,h)=>[c.cx+Math.cos(a)*r*s,y+h,c.cz+Math.sin(a)*r*s];
  const step=Math.PI/6;
  const disc=(s,h,color)=>w.poly(Array.from({length:12},(_,i)=>point(i*step,s,h)),up,color);
  disc(1,.001,dark);
  for(let i=0;i<12;i++){
    for(const [inner,outer,tint] of [[.754,.98,stone],[.45,.712,iron]]){
      const a=i*step+.017,b=(i+1)*step-.017;
      w.quad(point(a,inner,.002),point(a,outer,.002),point(b,outer,.002),point(b,inner,.002),up,tint,.91+.15*hash01(i+11*c.id));
    }
  }
  disc(.43,.002,iron);
  for(let i=0;i<12;i++){
    const [x,h,z]=point(i*step,.137,.003);
    w.poly(Array.from({length:6},(_,j)=>[x+r*.022*Math.cos(j*step*2),h,z+r*.022*Math.sin(j*step*2)]),up,dark);
  }
}
