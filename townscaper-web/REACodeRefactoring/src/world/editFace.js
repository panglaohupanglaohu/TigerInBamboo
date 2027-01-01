// The refined ray entry is within one binary-search step of a prism face.
// An exposed edge is a wall only if the ray enters it before crossing the lid.
export function wallEdge(cell,level,point,height,world){
  const topGap=Math.abs(level*height-point.y);
  let edge=-1, distance=Math.min(.0001,topGap);
  for(let i=0;i<cell.pts.length;i++){
    const a=cell.pts[i],b=cell.pts[(i+1)%cell.pts.length];
    const dx=b.x-a.x,dz=b.z-a.z;
    const gap=Math.abs(dx*(point.z-a.z)-dz*(point.x-a.x))/Math.hypot(dx,dz);
    if(gap>=distance)continue;
    const neighbor=world.cells[cell.edgeNeighbors[i]];
    if(neighbor&&world.isSolid(neighbor,level))continue;
    distance=gap;edge=i;
  }
  return edge;
}

export function editTarget(world,hit,mode){
  if(mode!=='build'||!(hit?.edge>=0))return hit;
  const cell=world.cells[hit.cell.edgeNeighbors[hit.edge]];
  if(!cell||world.isSolid(cell,hit.level))return null;
  const span=skySpan(world,hit,cell);
  return span?{cell,level:hit.level,span}:{cell,level:hit.level};
}

// Cross only shared edges. Constrain the search to a narrow corridor in
// front of the picked face, so a corner of the source cannot catch the span.
export function skySpan(world,{cell,level,edge},first){
  if(level<3||!world.isBuilt(cell,level))return null;
  const a=cell.pts[edge],b=cell.pts[(edge+1)%cell.pts.length];
  const x=(a.x+b.x)/2,z=(a.z+b.z)/2;
  let u=b.z-a.z,v=a.x-b.x;
  const len=Math.hypot(u,v);
  if((x-cell.cx)*u+(z-cell.cz)*v<0){u=-u;v=-v;}
  u/=len;v/=len;
  const queue=[{path:[first],forward:0}],seen=new Set([cell.id,first.id]);
  let best=null;
  for(const {path,forward} of queue){
    const last=path.at(-1);
    for(const id of last.edgeNeighbors){
      if(id<0||seen.has(id))continue;
      const c=world.cells[id],dx=c.cx-x,dz=c.cz-z;
      const t=dx*u+dz*v,lateral=Math.abs(dx*v-dz*u);
      if(t<=forward+.04||lateral>.68||t>5)continue;
      if(world.isSolid(c,level)){
        if(t<.75||!world.isBuilt(c,level)||cell.edgeNeighbors.includes(id))continue;
        const score=path.length+2*lateral;
        if(!best||score<best.score)best={path,end:c,score};
      }else if(path.length<6){
        seen.add(id);queue.push({path:[...path,c],forward:t});
      }
    }
  }
  return best;
}

export function placeSpan(world,hit,color){
  for(const c of hit.span.path){
    world.setSolid(c,hit.level,true);
    if(world.color[c.id]<0)world.color[c.id]=color;
  }
}
