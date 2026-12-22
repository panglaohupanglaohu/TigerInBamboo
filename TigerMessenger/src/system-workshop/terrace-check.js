import * as T from 'three';
import { createCourierMeshCollision } from '../world/courierMeshCollision.js';
import { buildSurfaceIndex } from '../world/rea/apostles-surface-checks.js?v=apt-r1';

// Use the rendered triangles in their planetary frame, but keep this BVH
// separate from the playable scene and its persistent collider registry.
export function checkTerrace(st,plan,mesh,add,repair=true,palette) {
  const {geometry:g}=mesh, {cells}=st.grid;
  const center=id=>{
    const cell=cells[id], level=st.world.ground(cell);
    const pts=cell.pts.map(p=>g.userData.shape.at(p,level));
    return {cx:pts.reduce((s,p)=>s+p[0],0)/pts.length,cz:pts.reduce((s,p)=>s+p[1],0)/pts.length,id};
  };
  const surface=buildSurfaceIndex({position:g.attributes.position.array,index:g.index?.array});
  mesh.updateWorldMatrix(true,false);
  const proxy=new T.Mesh(g,mesh.material);
  proxy.matrixWorld.copy(mesh.matrixWorld);
  proxy.userData.courierSolid=true;
  const collision=createCourierMeshCollision({scene:proxy});
  const point=new T.Vector3();
  const at=(x,y,z)=>point.set(x,y,z).applyMatrix4(proxy.matrixWorld);
  let walls=0;
  const conflicts=new Set();
  const lanes=new Set(plan.streets.flat());
  function scan(locate){
    let samples=0, blocked=0;
    for(const street of plan.streets) {
      for(let i=0;i<street.length;i++){
        const a=locate(street[i]),b=locate(street[i+1]??a.id);
        const steps=Math.max(1,Math.ceil(Math.hypot(a.cx-b.cx,a.cz-b.cz)*st.S/.14));
        for(let k=0;k<steps;k++){
          const x=T.MathUtils.lerp(a.cx,b.cx,k/steps),z=T.MathUtils.lerp(a.cz,b.cz,k/steps);
          const y=surface.heightsAt(x,z).at(-1);
          samples++;
          if(!Number.isFinite(y)||Math.abs(y+st.bendU(x,z)-st.world.ground(a)*st.L)*st.S>.35) blocked++;
          else if(collision.measure(at(x,y,z),{includeFloors:true})) blocked++;
          else continue;
          const dist=id=>Math.hypot(cells[id].cx-x,cells[id].cz-z);
          const id=plan.lots.reduce((m,j)=>dist(j)<dist(m)?j:m);
          if(dist(id)*st.S<2) conflicts.add(id);
        }
      }
    }
    return {samples,blocked};
  }
  // Replay the original grid-centre coordinates on every bake. A moved street
  // centre must never hide a collision found on the original route.
  const original=scan(id=>cells[id]);
  const current=scan(center);
  const counts={...current,originalSamples:original.samples,originalBlocked:original.blocked};
  if(repair && conflicts.size){
    for(const id of conflicts){
      plan.world.solid[id]=st.world.solid[id];
      plan.world.color[id]=st.world.color[id];
    }
    plan.blocks=plan.blocks.map(group=>group.filter(id=>!conflicts.has(id))).filter(group=>group.length);
    plan.lots=plan.blocks.flat();
    plan.world.touch();
    return {...counts,retry:true};
  }
  for(const id of plan.lots){
    const a=cells[id],b=cells[a.edgeNeighbors.find(j=>lanes.has(j))];
    const h=st.world.ground(b)*st.L;
    for(let k=1;k<=16;k++){
      const x=T.MathUtils.lerp(b.cx,a.cx,k/16),z=T.MathUtils.lerp(b.cz,a.cz,k/16);
      if(collision.measure(at(x,h-st.bendU(x,z),z))){walls++;break;}
    }
  }
  const reserved=new Set([...lanes,...plan.lots]);
  const shrubs=[],trees=[];
  const hash=i=>((Math.imul(i,2654435761)>>>0)/4294967296);
  for(const c of cells){
    const h=st.world.ground(c);
    if(h<2||reserved.has(c.id)||st.world.river[c.id]||st.maxLevelAt(c)<h+1||st.world.rock[c.id]!==2**h-1)continue;
    const edge=c.edgeNeighbors.some(j=>st.world.ground(cells[j])!==h);
    const t=hash(c.id+13);
    if(t>(edge ? .64 : .18))continue;
    const x=c.cx,z=c.cz,y=surface.heightsAt(x,z).at(-1);
    if(!Number.isFinite(y)||Math.abs(y+st.bendU(x,z)-h*st.L)>.1)continue;
    if(t<.085&&!c.edgeNeighbors.some(j=>reserved.has(j)))trees.push([x,y,z,1.45+3*t]);
    else for(let i=0;i<3;i++){
      const u=x+.18*Math.cos(i*2.1+5*t),v=z+.18*Math.sin(i*2.1+5*t);
      const w=surface.heightsAt(u,v).at(-1);
      if(Math.abs(w-y)<.08)shrubs.push([u,w,v,1.7+hash(c.id+i)*1.45]);
    }
  }
  function scatter(name,geometry,points,colors){
    const n=geometry.attributes.normal, shades=[];
    for(let i=0;i<n.count;i++){
      const v=.53+.68*Math.max(0,-.45*n.getX(i)+.76*n.getY(i)+.46*n.getZ(i));
      shades.push(v,v,v);
    }
    geometry.setAttribute('color',new T.Float32BufferAttribute(shades,3));
    const m=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({vertexColors:true}),points.length);
    m.name='astra-'+name;
    m.raycast=()=>{};
    m.userData.courierSolid=false;
    const matrix=new T.Matrix4(),color=new T.Color();
    points.forEach(([x,y,z,s],i)=>{
      m.setMatrixAt(i,matrix.makeRotationY(i*2.4).scale(new T.Vector3(s,s,s)).setPosition(x,y-.014,z));
      m.setColorAt(i,color.set(colors[i%colors.length]));
    });
    add(st.group,m,true,st.world);
  }
  scatter('scrub',st.veg.shrubs.geometry.clone(),shrubs,palette?.scrub??['#938741','#a7a356','#657541','#768744','#b69a55']);
  scatter('grove',st.veg.crowns[0].m.geometry.clone(),trees,palette?.grove??['#395c38','#51743b','#496636']);
  scatter('trunks',new T.CylinderGeometry(.021,.035,.27,6).translate(0,.135,0),trees,['#60452f']);
  return {...counts,walls,trees:trees.length,shrubs:shrubs.length};
}
