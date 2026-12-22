// Use the visible hill at the coast, not the whale's pools underneath it.
export function gardenLanding(T,target,scene) {
 if(!target)throw Error('未找到构筑场景');
 if(target.id==='apostles')return apostlesLanding(T,target,scene);
 const moon=target.id==='moon-lake';
 const stones=scene.getObjectByName('saihoji-shore-stones');
 const root=moon?target.root:stones?.parent;
 const ground=scene.getObjectByName(moon?'hills':'planet-surface');
 const water=moon?root.children.find(o=>o.geometry?.type==='ShapeGeometry'):scene.getObjectByName('planet-v8-curved-ocean');
 const path=moon?root.children.find(o=>o.geometry?.type==='RingGeometry'):root?.getObjectByName('mossy-terrain');
 if(!water||!ground||!path)throw Error('水面或岸边承托未就绪');
 root.updateWorldMatrix(true,true);ground.updateWorldMatrix(true,false);water.updateWorldMatrix(true,false);
 const down=new T.Vector3(0,-1,0).transformDirection(root.matrixWorld);
 const ray=new T.Raycaster();
 function height(mesh,x,z){
  ray.set(root.localToWorld(new T.Vector3(x,5,z)),down);
  ray.far=25;
  const hit=ray.intersectObject(mesh,!mesh.isMesh)[0];
  return hit?root.worldToLocal(hit.point).y:null;
 }
 // Leave room for another row across the narrow part of the crescent.
 const scale=moon ? .115 : .76;
 const yaw=-Math.atan2(1.1,.7);
 const candidates=moon?[{x:2.32*Math.sin(yaw),z:2.32*Math.cos(yaw),yaw,end:3.92-2.32}]:
  [-1,1].flatMap(side=>[0,-3,3,-6,6].map(x=>({x,z:side*14.5,yaw:side<0?0:Math.PI,end:8.5})));
 for(const site of candidates){
  const cos=Math.cos(site.yaw),sin=Math.sin(site.yaw);
  const at=(x,z)=>[site.x+scale*(cos*x+sin*z),site.z+scale*(cos*z-sin*x)];
  const shore=site.end/scale;
  const bank=height(path,...at(0,shore));
  if(bank===null)continue;
  if(!moon){
   if([-1,0,1].some(x=>height(stones,...at(x,shore))!==null))continue;
   const sea=height(water,...at(0,shore));
   if(sea===null||bank<=sea)continue;
  }
  const samples=[];
  for(const x of [-6,0,6])for(const z of [-3,0,3])samples.push(height(water,...at(x,z)));
  if(samples.includes(null))continue;
  const floor=Math.max(Math.max(...samples)+1.28*scale,bank+.48*scale);
  const drop=(floor-bank)/scale;
  const length=shore-Math.ceil(drop/.19)*.32;
  if(length<4)continue;
  const bed=(x,z)=>{
   const y=(moon?null:height(path,...at(x,z)))??height(ground,...at(x,z));
   if(y===null)throw Error('未找到木桩落点');
   return (y-floor)/scale;
  };
  const canBuild=(i,j)=>{
   for(const x of [-1.92,0,1.92])for(const z of [-3,0,3]){
    const point=at(i*3+x,j*6+z);
    const y=height(water,...point);
    if(y===null||y>floor-.35*scale||floor-y>3*scale)return false;
    if(!moon&&(height(path,...point)!==null||height(stones,...point)!==null))return false;
    const bottom=height(ground,...point);
    if(bottom===null||bottom>=y)return false;
   }
   return true;
  };
  return {root,scale,origin:[site.x,site.z],yaw:site.yaw,floor,bed,length,drop,canBuild,
   i:moon?'月湖环径':'苔庭海岸',cells:[]};
 }
 throw Error('未找到有岸边承托的完整水面');
}

import {morrisViewer} from '../world/morrisViewer.js';

// Twelve Apostles bay: no authored pond edge exists, so scan the real coast. The bay
// water is the global ocean; the bed is whatever solid mesh lies underneath (mostly
// planet-surface). Measurements happen in a level tangent frame created at the water
// point (+Y radial, +Z toward the shore fan); the frame is cached on the scene so the
// preview and the baked draft copy share one transform.
//
// 2026-12-19 用户要求：建筑要落在十二门徒的场景上，不是百米外的北岸。扫描以湾心
// 石柱群（bay-1/bay-2）为中心，在柱间环带搜寻可立桩的开阔水面，栈桥接到就近
// 出水的岩架或岸线；只有在湾内确实没有合格水面时才回落到北岸 transect 扫描。
export function apostlesLanding(T,target,scene){
 const ocean=scene.getObjectByName('planet-v8-curved-ocean');
 if(!ocean)throw Error('海面未就绪');
 const rp=target.root.getWorldPosition(new T.Vector3());
 const radial=rp.clone().normalize();
 const east=new T.Vector3(0,1,0).cross(radial).normalize();
 if(east.lengthSq()<.01)east.set(1,0,0);
 const north=radial.clone().cross(east).normalize();
 const meshes=[];
 scene.updateWorldMatrix(true,true);
 const near=new T.Sphere(rp.clone(),170),bs=new T.Sphere();
 scene.traverse(o=>{
  if(!o.isMesh||!o.visible)return;
  if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();
  bs.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
  // Bed-scale objects only: flowers/birds/props never carry a pile or a bridge step,
  // and testing thousands of them per ray makes the compass scan crawl.
  if(bs.intersectsSphere(near)&&bs.radius>=4)meshes.push(o);
 });
 const solid=h=>h.object!==ocean&&!/^apostle-reacode-shore|foam|wave|spray/i.test(h.object.name||'');
 const scale=1;
 // The coastline does not move at runtime; scan once and reuse the anchorage for the
 // preview, draft rebuilds and the baked game copy.
 const cached=scene.getObjectByName('apostles-portico-frame');
 if(cached?.userData.landing)return cached.userData.landing;
 // Radial measurement at a tangent-plane offset from the bay reference: exact on the
 // curved planet, unlike a flat frame (the radius here is only ~160 m).
 const ray=new T.Raycaster();
 function probeAt(a,b){
  const base=rp.clone().addScaledVector(east,a).addScaledVector(north,b);
  const dir=base.normalize();
  ray.set(dir.clone().multiplyScalar(rp.length()+12),dir.clone().negate());ray.far=30;
  const hits=ray.intersectObjects(meshes,false);
  if(!hits.length)return {};
  const water=hits.find(h=>h.object===ocean),bed=hits.find(solid);
  const R=h=>h.point.length()-rp.length();
  return {water:water?R(water):null,bed:bed?R(bed):null,bedName:bed?.object.name??null};
 }
 // Validate one anchor point: frame +Z toward the shore at tangent offset (a,b),
 // then the same contract the garden sites obey (floor / drop / length / bed / canBuild).
 function tryAnchor(a,b,zToward){
  const base=rp.clone().addScaledVector(east,a).addScaledVector(north,b).normalize();
  ray.set(base.clone().multiplyScalar(rp.length()+12),base.clone().negate());ray.far=30;
  const hit=ray.intersectObject(ocean,false)[0];
  if(!hit)return null;
  const frame=new T.Group();frame.name='apostles-portico-frame';
  const up=hit.point.clone().normalize();
  const zAxis=zToward.clone().addScaledVector(up,-zToward.dot(up)).normalize();
  const xAxis=new T.Vector3().crossVectors(up,zAxis).normalize();
  frame.position.copy(hit.point);
  frame.matrixAutoUpdate=false;
  frame.matrix.makeBasis(xAxis,up,zAxis);
  frame.matrix.setPosition(hit.point);
  scene.add(frame);
  frame.updateMatrixWorld(true);
  const fail=()=>{frame.removeFromParent();return null;};
  const down=new T.Vector3(0,-1,0).transformDirection(frame.matrixWorld);
  const probe=(x,z)=>{
   const start=frame.localToWorld(new T.Vector3(x,9,z));
   ray.set(start,down);ray.far=30;
   const hits=ray.intersectObjects(meshes,false);
   if(!hits.length)return {};
   const water=hits.find(h=>h.object===ocean),bed=hits.find(solid);
   const local=h=>frame.worldToLocal(h.point.clone()).y;
   return {water:water?local(water):null,bed:bed?local(bed):null};
  };
  // In the level frame the shore bank is where the bed rises out of the water;
  // relative heights cancel the planet's curvature.
  let shore=0,bank=null;
  for(let z=8;z<=30;z+=1){
   const q=probe(0,z);
   if(q.bed===null||q.water===null)continue;
   if(q.bed>q.water+0.1){shore=z;bank=q.bed;break;}
  }
  if(!shore)return fail();
  const samples=[];
  for(const x of [-6,0,6])for(const z of [-3,0,3])samples.push(probe(x,z).water);
  if(samples.some(v=>v===null))return fail();
  const waterMax=Math.max(...samples);
  // 岩壁直立于水的不算栈桥登陆点：bank 高出水面太多时台阶不可能爬上。
  const waterHere=probe(0,0).water??waterMax;
  if(bank-waterHere>5)return fail();
  const floor=Math.max(waterMax+1.28*scale,bank+.48*scale);
  const drop=(floor-bank)/scale;
  const length=shore-Math.ceil(drop/.19)*.32;
  if(length<4)return fail();
  const bed=(x,z)=>{
   const q=probe(x,z);
   if(q.bed===null)throw Error('未找到木桩落点');
   return (q.bed-floor)/scale;
  };
  // 2026-12-19 用户定规「Townscaper 能建的地方中式就能建」：可建性只看物理事实——
  // 整格在海面之上、床面在水下可立桩、水深在桩长合理范围内（湾内实测 1–3 m，上限放到 8 m
  // 只挡深渊高跷楼）。废掉旧「水面低于地板不超 3 m」预算：它量的是锚点平面框架里的高度差，
  // 行星曲率（R≈160 m）让开阔海面相对甲板每 10 m 再低约 0.3 m，扩建两三排即被误杀——
  // 实测 (-1,4) 格框架落差 3.46 m 几乎全是曲率，物理上桩柱完全立得住。
  const canBuild=(i,j)=>{
   for(const x of [-1.92,0,1.92])for(const z of [-3,0,3]){
    const q=probe(i*3+x,j*6+z);
    if(q.water===null||q.water>=floor-.1*scale)return false;
    if(q.bed===null||q.bed>=q.water)return false;
    if(q.water-q.bed>8*scale)return false;
   }
   return true;
  };
  if(!canBuild(0,0)||!canBuild(-1,0)||!canBuild(1,0))return fail();
  const site={root:frame,scale,origin:[0,0],yaw:0,floor,bed,length,drop,canBuild,
   i:'十二门徒海湾',cells:[]};
  frame.userData.landing=site;
  return site;
 }
 // Bay-first anchorage: the spire cluster (bay-1/bay-2 in the default composition) is
 // what the user means by “在十二门徒的场景上构建”. Candidates ring the cluster
 // centre, closest first; each needs open water under the deck and a shore/rock shelf
 // within bridging reach. morrisViewer.apostles only exists after the mass build
 // completes, which also gates the bake-at-boot retry loop.
 const states=morrisViewer.apostles?.states;
 if(!states?.length)throw Error('十二门徒岩群尚未建成，请稍候再试');
 const local=p=>{const q=p.clone().sub(rp);return{a:q.dot(east),b:q.dot(north)};};
 const bays=states.filter(st=>/^bay/.test(st.id));
 const cluster=(bays.length?bays:states).reduce((acc,st)=>{const q=local(st.center);acc.a+=q.a;acc.b+=q.b;acc.n++;return acc;},{a:0,b:0,n:0});
 const ca=cluster.a/cluster.n,cb=cluster.b/cluster.n;
 const dirs=[];for(let k=0;k<10;k++)dirs.push([Math.cos(k/10*Math.PI*2),Math.sin(k/10*Math.PI*2)]);
 outer:
 for(const r of [0,5,9,13,17,22,27,33,40]){
  for(const [da,db]of r?dirs:[[1,0]]){
   const a=ca+da*r,b=cb+db*r;
   // Cheap reject: the deck centre itself must be open water of pile depth.
   const c=probeAt(a,b);
   if(c.water===null||c.bed===null||c.water-c.bed<0.5||c.water-c.bed>3)continue;
   // Find the nearest shore emergence across the compass; the bridge takes that direction.
   let best=null;
   for(const [xa,xb]of dirs){
    for(let d=9;d<=26;d+=1.5){
     const q=probeAt(a+xa*d,b+xb*d);
     // A sheer wall top (spire crown) is no bridge landing; a sloping shelf or bank is.
     if(q.water!==null&&q.bed!==null&&q.bed>q.water+0.1){if(q.bed-q.water<=5&&(!best||d<best.d))best={d,xa,xb};break;}
     if(q.water===null)break;
    }
   }
   if(!best)continue;
   const zToward=east.clone().multiplyScalar(best.xa).addScaledVector(north,best.xb).normalize();
   const site=tryAnchor(a,b,zToward);
   if(site)break outer;
   // tryAnchor removes its frame on failure; only one frame may survive.
  }
 }
 const cached2=scene.getObjectByName('apostles-portico-frame');
 if(cached2?.userData.landing)return cached2.userData.landing;
 // Fallback: the bay genuinely has no buildable water (custom mass composition).
 // Scan northbound transects for a shoreline, the pre-2026-12-19 behaviour.
 for(const a of [-40,-20,0,20,-60,40]){
  const transect=[];
  for(let b=40;b<=150;b+=2)transect.push({b,...probeAt(a,b)});
  const openWater=p=>p.water!==null&&p.bed!==null&&p.water-p.bed>0.1;
  for(let k=0;k<transect.length;k++){
   const p=transect[k];
   if(p.water===null||p.bed===null)continue;
   if(!(p.bed>p.water+0.1))continue; // first point where the bed stands out of the water
   const bShore=p.b;
   const bAnchor=bShore-15;
   const zone=transect.filter(q=>q.b>=bAnchor-5&&q.b<=bAnchor+9);
   if(zone.length<6||!zone.every(openWater))continue;
   const site=tryAnchor(a,bAnchor,north);
   if(site)return site;
  }
 }
 throw Error('未找到有岸边承托的完整水面');
}

import {mountainSite} from '../procgen/landscape/mountain-site.js';

export function mountainLanding(states){
 if(!states?.length)throw Error('正在加载岩体网格');
 let fallback;
 for(const st of states){
  if(st.spire||!st.rock.visible||!st.group.visible)continue;
  const {world,grid,index,rock,S}=st,version=world.version;
  const buildable=c=>c&&world.rock[c.id]&&world.solid[c.id]===world.rock[c.id]&&!world.river[c.id]
   &&!(world.rock[c.id]&(world.rock[c.id]+1));
  const centres=grid.cells.filter(buildable).sort((a,b)=>world.top(b)-world.top(a)).map(c=>[c.cx,c.cz]);
  const site=mountainSite({root:rock,scale:.36/S,name:st.name,centres,
   free:(x,z)=>buildable(index.cellAt(x,z)),valid:()=>world.version===version});
  if(!site)continue;
  site.anchor=[st.id,...site.origin,site.floor,site.yaw,site.scale].join("/");
  if([-2,-1,0,1,2].every(x=>[0,-1,-2].every(z=>site.canBuild(x,z))))return site;
  fallback??=site;
 }
 if(fallback)return fallback;
 throw Error('岩台没有满足承托和入口要求的连续用地，未改写山体');
}
