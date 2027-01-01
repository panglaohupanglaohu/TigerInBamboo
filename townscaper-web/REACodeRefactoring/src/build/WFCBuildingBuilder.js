// Mixed planning mesh. Shared edges, not bounding boxes, define adjacency.
// The renderer adapter below projects solved parcels onto existing editable voxels.
export const recipes = {
  carcassonne: {radius:4,pitch:1,colors:[1,4,6],towers:1},
  karlsruhe: {radius:4,pitch:1,colors:[1,2,4,7],towers:1},
  bohemia: {radius:3,pitch:.71,colors:[1,3,0,4,2,5,6,8],towers:1},
  edinburgh: {radius:4,pitch:.87,colors:[7,1,2,6,9,4,10,13,5],towers:1},
  venice: {radius:3,pitch:.88,colors:[7,4,2,5,9,0,1,8],towers:1},
  morris: {radius:3, pitch:1.03, colors:[7,12,5,1,3,0], towers:1},
  apostles: {radius:2, pitch:.79, colors:[7,6,10,8], towers:0},
  oldCity: {radius:3, pitch:.92, colors:[7,11,6,9], towers:1},
};
function random(seed){
  let n=seed>>>0;
  return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
}
export function parcels(radius,seed){
  const cells=[],edges=new Map(),rng=random(seed),points=new Map();
  function point(x,z){
    const key=Math.round(x*1000)+','+Math.round(z*1000);
    if(!points.has(key))points.set(key,{key,x:x+.13*(rng()-.5),z:z+.13*(rng()-.5)});
    return points.get(key);
  }
  for(let q=-radius;q<=radius;q++)for(let r=-radius;r<=radius;r++){
    const ring=Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r));
    if(ring>radius)continue;
    const x=Math.sqrt(3)*(q+r/2),z=1.5*r;
    const v=Array.from({length:6},(_,i)=>point(x+Math.sin(Math.PI*i/3),z+Math.cos(Math.PI*i/3)));
    const mode=(q-r+radius*3)%3;
    const faces=mode===0?[v]:mode===1?[v.slice(0,4),[v[3],v[4],v[5],v[0]]]:
      [[v[0],v[1],v[2]],[v[2],v[3],v[4]],[v[4],v[5],v[0]],[v[0],v[2],v[4]]];
    for(const pts of faces){
      const id=cells.length,neighbors=[];
      cells.push({id,q,r,ring,pts,neighbors});
      pts.forEach((a,i)=>{
        const k=[a.key,pts[(i+1)%pts.length].key].sort().join('|');
        if(edges.has(k)){
          const j=edges.get(k);
          neighbors.push(j); cells[j].neighbors.push(id);
        }else edges.set(k,id);
      });
    }
  }
  return cells;
}
// 0 public deck, 1–3 occupied floors above the deck. No isolated tall walls.
function compatible(a,b){return !a || !b || Math.abs(a-b)<=1;}
export function solve(cells,domains,seed,relation=compatible){
  const rng=random(seed);
  let budget=2000;
  function collapse(d,queue){
    if(--budget<0||d.some(v=>!v.length))return null;
    while(queue.length){
      const i=queue.pop();
      for(const j of cells[i].neighbors){
        const ok=d[j].filter(b=>d[i].some(a=>relation(a,b)));
        if(!ok.length)return null;
        if(ok.length!==d[j].length){d[j]=ok;queue.push(j);}
      }
    }
    let min=Infinity,ties=[];
    d.forEach((v,i)=>{
      if(v.length<2||v.length>min)return;
      if(v.length<min){min=v.length;ties=[];}
      ties.push(i);
    });
    if(!ties.length)return d.map(v=>v[0]);
    const i=ties[Math.floor(rng()*ties.length)],choices=d[i].slice();
    while(choices.length){
      const next=d.slice();
      next[i]=choices.splice(Math.floor(rng()*choices.length),1);
      const result=collapse(next,[i]);
      if(result)return result;
    }
    return null;
  }
  return collapse(domains.slice(),cells.map(c=>c.id));
}
function inside(pts,x,z){
  return pts.every((a,i)=>{
    const b=pts[(i+1)%pts.length];
    return (b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x)<=1e-8;
  });
}
export function WFCBuildingBuilder({recipe='morris',seed=19,plots,grid,allowed,radius=recipes[recipe].radius,pitch=recipes[recipe].pitch}){
  const {colors,towers}=recipes[recipe];
  const cells=parcels(radius,seed);
  const domains=cells.map(({q,r,ring})=>{
    if(recipe==='edinburgh'){
      if(ring===radius||r===0||Math.abs(r)===2&&q%2===0)return [0];
      if(q===-3&&r===1)return [3];
      return Math.abs(r)===1?[2,3]:[1,2];
    }
    if(recipe==='venice'){
      if(ring===radius||ring===0||r===0)return [0];
      if(q===0&&r===1-radius)return [3];
      return [1,2];
    }
    if(ring===radius||ring<radius-1||r===0)return [0];
    if(towers&&q===0&&r===1-radius)return [3];
    return [1,2];
  });
  const tiles=solve(cells,domains,seed);
  if(!tiles)throw Error('WFC: no compatible parcels');
  const shapes={3:0,4:0,6:0},columns=[];
  for(const cell of grid.cells){
    if(!allowed(cell))continue;
    const {cx:x,cz:z}=cell;
    let chosen;
    for(const [px,pz] of plots){
      const u=(x-px)/pitch,v=(z-pz)/pitch;
      if(Math.hypot(u,v)>radius*2+1)continue;
      const p=cells.find(c=>inside(c.pts,u,v));
      if(!p)continue;
      shapes[p.pts.length]++;
      const gate=p.r===0&&p.ring===radius-1;
      
      chosen={cell,level:1+tiles[p.id],gate,
        color:colors[Math.abs(p.q*7+p.r*3+seed+Math.round(px))%colors.length]};
      break;
    }
    if(chosen)columns.push(chosen);
  }
  return {columns,shapes};
}
