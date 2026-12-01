/** Conservative terminal berth and straight approach reservation using shared 3D SAT.
 * Sweeps the fixed-orientation padded hull along its straight 14-unit path.
 *
 * 第 53 批（G5，974325184525201409「our beautiful viking raid planner」/ REACode boxtest.planRaid）：
 *   · 地形岸礁：航道（泊位以外那段）的俯视矩形不得压到任何陆地格（礁石、石柱、别处海岸）——凸多边形 SAT；
 *   · 车道 × 角度：原版每个站位试多条车道/±0.35 rad；这里同一个登陆点先试正对岸的方向，被占/被礁挡就试偏 ±0.35；
 * 本轮补岸礁后两段与动态避让（本地近似，原片避让机制未公开）：
 *   · 离港段：seawayBox 由 0.8–14.74 延到 19.94（'out' 走到 ~19.2 + 半个船长），出港压陆地同样拒线；
 *   · 母船航线：corridorBlocked 给任意两点（母船 → 泊位外沿）做同一套岸礁检测，battle.js 发船时只在
 *     航线干净的候选里挑最近滩，全压陆地就退回标准直线走廊；
 *   · 动态避让 steerBoat：在航船把高优先级船当障碍，先试直线、再按侧偏表找干净走廊，全堵则停船等让。
 * Still no time-parameterized swept test between moving hulls —— steerBoat 是让行/侧让，不是扫掠。
 */
import{makeBox,obbOverlap,obbFootprintXZ,convexOverlapXZ,convexDepthXZ,clipAreaXZ}from'../core/obb.js';
export const LANE_ANGLES=Object.freeze([0,-.35,.35]);
export function berthBox(stop,dir){return makeBox([stop[0],0,stop[1]],[.74,.2,.26],[0,-Math.atan2(dir[1],dir[0]),0]);}
export function approachBox(stop,dir){return makeBox([stop[0]+dir[0]*7,0,stop[1]+dir[1]*7],[7+.74,.2,.26],[0,-Math.atan2(dir[1],dir[0]),0]);}
/** 泊位之外的航道（从船尾 0.8 处到 19.94，含整段离港）——用于地形检测；泊位本身靠岸，允许擦到海岸格。 */
export function seawayBox(stop,dir){const a=.8,b=19.94,m=(a+b)/2;return makeBox([stop[0]+dir[0]*m,0,stop[1]+dir[1]*m],[(b-a)/2,.2,.26],[0,-Math.atan2(dir[1],dir[0]),0]);}
export function seawayBlocked(world,stop,dir,{except=[]}={}){
 const lane=obbFootprintXZ(seawayBox(stop,dir));
 return world.cells.some(c=>c.pts&&!except.includes(c)&&world.top(c)>0&&convexOverlapXZ(lane,c.pts));
}
/** 任意两点之间的走廊盒（俯视长条）：母船航线、侧偏候选的岸礁检测共用。
 * pad 只沿 a→b 方向伸过 b，不回伸 a（近端由调用方挑在安全水域）。 */
export function corridorBox(a,b,{pad=0,halfWidth=.3}={}){
 const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
 if(len<1e-9)return null;
 const dir=[dx/len,dz/len],m=(len+pad)/2;
 return makeBox([a[0]+dir[0]*m,0,a[1]+dir[1]*m],[m,.2,halfWidth],[0,-Math.atan2(dir[1],dir[0]),0]);
}
/** 走廊压陆地判定：与 seawayBlocked 同一套凸多边形 SAT；except 里放泊位贴岸的那个格。 */
export function corridorBlocked(world,a,b,{except=[],halfWidth=.3,pad=0}={}){
 const box=corridorBox(a,b,{pad,halfWidth});
 if(!box)return false;
 const lane=obbFootprintXZ(box);
 return world.cells.some(c=>c.pts&&!except.includes(c)&&world.top(c)>0&&convexOverlapXZ(lane,c.pts));
}
/** 2D 两线段最小距离平方（动态避让的距离场）。 */
function segSegDist2(px,pz,qx,qz,ax,az,bx,bz){
 const ux=qx-px,uz=qz-pz,vx=bx-ax,vz=bz-az,wx=px-ax,wz=pz-az;
 const A=ux*ux+uz*uz,B=ux*vx+uz*vz,C=vx*vx+vz*vz,D=ux*wx+uz*wz,E=vx*wx+vz*wz;
 let sN,sD=A*C-B*B,tN,tD=sD;
 if(sD<1e-12){sN=0;sD=1;tN=E;tD=C;}
 else{sN=B*E-C*D;if(sN<0){sN=0;tN=E;tD=C;}else if(sN>sD){sN=sD;tN=E+B;tD=C;}}
 if(tN<0){tN=0;if(-D<0)sN=0;else if(-D>A)sN=sD;else{sN=-D;sD=A;}}
 else if(tN>tD){tN=tD;if((-D+B)<0)sN=0;else if((-D+B)>A)sN=sD;else{sN=-D+B;sD=A;}}
 const sc=Math.abs(sN)<1e-12?0:sN/sD,tc=Math.abs(tN)<1e-12?0:tN/tD;
 const dx=wx+sc*ux-tc*vx,dz=wz+sc*uz-tc*vz;
 return dx*dx+dz*dz;
}
/** 动态避让（本地近似，原片避让机制未公开——不是时间参数化扫掠，是让行 + 侧让）。
 * 障碍序：卸货中的船（'unload'，占着泊位）挡所有船；离港（'out'）先于进港（'in'）走；同态按数组序先发先行
 * —— 所以最多只有一艘等，不会互等死锁。
 * 每个候选侧偏 s 把「当前位置 → 前方 reach 一段」整体平移 perp·s（perp = 行进方向左手），
 * 要求它跟每条障碍航线段相距 ≥ clear，且（world 存在且未到泊位跟前时）不压陆地；全堵就 hold。
 * @param me  本条船（{x,z,stop,dir,state}）
 * @param others  全部船（含 me；靠 i 跳过自己）
 * @param i  me 在 others 里的下标
 * @returns {{offset:number,hold:boolean}} offset=建议侧偏（左手为正），hold=true=本帧停船等让。 */
export function steerBoat(me,others,i,{clear=.9,ahead=2.6,side=[0,.55,-.55,1.1,-1.1],world=null,except=[],berthClear=0}={}){
 const st=me.state;let fx,fz,rem=Infinity;
 if(st==='out'){fx=me.dir[0];fz=me.dir[1];}
 else if(st==='in'){const dx=me.stop[0]-me.x,dz=me.stop[1]-me.z;rem=Math.hypot(dx,dz);if(rem<1e-6)return{offset:0,hold:false};fx=dx/rem;fz=dz/rem;}
 else return{offset:0,hold:false};
 const reach=st==='in'?Math.min(ahead,rem+.4):ahead,px=-fz,pz=fx;
 const obstacles=[];
 for(let j=0;j<others.length;j++){
  if(j===i)continue;const o=others[j];
  if(!o||!o.state||o.delay>0)continue;   // 第 58 批：boatSchedule 候发船停在母船上，不是航道障碍
  const blocks=o.state==='unload'||(o.state==='out'?st!=='out'||j<i:st==='in'&&j<i);
  if(!blocks)continue;
  // 障碍航线段：泊位船是 stop±dir·.7 的定轴；在航船向前伸 ahead
  let oa,ob;
  if(o.state==='unload'){oa=[o.x-o.dir[0]*.7,o.z-o.dir[1]*.7];ob=[o.x+o.dir[0]*.7,o.z+o.dir[1]*.7];}
  else{let ofx=0,ofz=0;if(o.state==='out'){ofx=o.dir[0];ofz=o.dir[1];}else{const dx=o.stop[0]-o.x,dz=o.stop[1]-o.z,l=Math.hypot(dx,dz);if(l>1e-6){ofx=dx/l;ofz=dz/l;}}
   oa=[o.x,o.z];ob=[o.x+ofx*ahead,o.z+ofz*ahead];}
  obstacles.push([oa,ob]);
 }
 if(!obstacles.length&&!world)return{offset:0,hold:false};
 const clear2=clear*clear;
 // 进港贴岸的最后 1.2 不再查岸礁：泊位走廊是规划期验过的，近岸岸线角点会把侧偏全部误杀成 hold
 const terrain=st==='out'?null:world&&rem>1.2?world:null;
 // 第 58 批 berthClear（boatSchedule 开时 .8）：岸礁只查到泊位外沿 rem−berthClear 为止——泊位区（0.8 以内）是规划期 seawayBox
 // 已放行的贴岸段，旧口径（rem>1.2 才查、查到 reach=2.6）会把泊位旁的邻岸格算进来，实测四边岛单船空海面停 50s（hold 死锁）
 const tReach=berthClear>0?Math.min(reach,rem-berthClear):reach;
 for(const s of side){
  const ax=me.x+px*s,az=me.z+pz*s,bx=ax+fx*reach,bz=az+fz*reach;
  let blocked=false;
  for(const[oa,ob]of obstacles)if(segSegDist2(ax,az,bx,bz,oa[0],oa[1],ob[0],ob[1])<clear2){blocked=true;break;}
  if(blocked)continue;
  if(terrain&&tReach>1e-3&&corridorBlocked(terrain,[ax,az],[ax+fx*tReach,az+fz*tReach],{except,halfWidth:.3}))continue;
  return{offset:s,hold:false};
 }
 return{offset:me.avoid||0,hold:true};
}
export function planLanding(world,boats,{random=Math.random,angles=LANE_ANGLES,terrain=true}={}){
 const cells=world.cells,landings=cells.filter(c=>{const t=world.top(c);return t>=1&&t<=2&&t===world.ground(c)&&c.edgeNeighbors.some(id=>id>=0&&world.top(cells[id])===0);});
 if(!landings.length)return null;
 const start=Math.min(landings.length-1,Math.max(0,Math.floor(random()*landings.length)));
 const reserved=boats.map(b=>berthBox(b.stop,b.dir)),approaches=boats.map(b=>approachBox(b.stop,b.dir));   // 离港也走同一条航道，所以整段航道一直占着
 for(let k=0;k<landings.length;k++){
  const land=landings[(start+k)%landings.length];
  for(const id of land.edgeNeighbors){if(id<0||world.top(cells[id])!==0)continue;const sea=cells[id],dx=sea.cx-land.cx,dz=sea.cz-land.cz,len=Math.hypot(dx,dz);if(len<1e-9)continue;
   for(const da of angles){
    const c=Math.cos(da),s=Math.sin(da),dir=[(dx*c-dz*s)/len,(dx*s+dz*c)/len],stop=[sea.cx+dir[0]*.25,sea.cz+dir[1]*.25],box=berthBox(stop,dir);
    if(reserved.some(other=>obbOverlap(box,other)))continue;
    const approach=approachBox(stop,dir);
    if(approaches.some(other=>obbOverlap(approach,other)))continue;
    if(terrain&&seawayBlocked(world,stop,dir,{except:[land]}))continue;
    return{land,dir,stop,from:[stop[0]+dir[0]*14,stop[1]+dir[1]*14],lane:da};
   }
  }
 }return null;
}
/* -------- 第 58 批（nav 组，REACode src/boxtest.js 余项：时间参数化扫掠调度 / 船体岸礁接触 / 原版二维规划）--------
 * ① boatTrack：复刻 battle.js 长船运动（进港 1-(1-t)² 缓动 inDur 秒 → 泊位卸货 ≥4s → 离港 16/14 格/秒到 t=1.2），
 *    给定已在航船的当前状态预测其往后每一时刻的位姿；
 * ② scheduleDeparture：候选船按出发延迟 d∈{0,step,…,maxDelay} 逐个试，整段生命期（进港+卸货+离港）每 dt 取样，
 *    船体俯视矩形与每条已在航船同一时刻的矩形做凸多边形 SAT（贴边不算，原版 satDepth>EPS 口径），
 *    取第一个全程无冲突的 d（全不行取冲突最少的）——这是「船只到达时间错开」，不是 steerBoat 的现场让行；
 * ③ hullReef：船体俯视矩形压陆地格的最大穿透（convexDepthXZ），泊位贴岸格 except；
 * ④ planRaid2D / auditRaid：原版 planRaid（5 车道 × {-.35,0,.35}、aspect 7.6、halfWidth .14、stepT .022、
 *    AABB 宽相 + SAT 窄相）在 XZ 凸多边形上重做，可选 world 时加岸礁拒绝；auditRaid 用 Sutherland–Hodgman 裁剪面积对账。 */
export const BOAT_HULL=Object.freeze({half:.74,width:.26,unload:4,outSpeed:16/14,outEnd:1.2,inDur:9});
/** 船体俯视矩形（逆时针四点）；bs = boatScale。 */
export function hullFootprint(x,z,dir,bs=1,{half=BOAT_HULL.half,width=BOAT_HULL.width}={}){
 const l=Math.hypot(dir[0],dir[1])||1,ux=dir[0]/l,uz=dir[1]/l,hx=half*bs,hz=width*bs;
 const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t])=>({x:x+ux*hx*s-uz*hz*t,z:z+uz*hx*s+ux*hz*t}));
 let a=0;for(let i=0;i<4;i++){const p=pts[i],q=pts[(i+1)%4];a+=p.x*q.z-q.x*p.z;}
 return a<0?pts.reverse():pts;
}
/** 预测一条船从「现在」起 τ 秒后的位置；返回 null = 已离场。b 用 battle.js 字段（from/stop/dir/state/t/wait/inDur）。 */
export function boatTrack(b,{unload=BOAT_HULL.unload}={}){
 const inDur=b.inDur||BOAT_HULL.inDur,state=b.state||'in',t0=b.t||0,delay=Math.max(0,b.delay||0);
 const inLeft=state==='in'?delay+(1-t0)*inDur:0,unLeft=state==='out'?0:state==='unload'?Math.max(0,unload-(b.wait||0)):unload;
 const outT0=state==='out'?t0:0,outLeft=(BOAT_HULL.outEnd-outT0)*14;
 const life=inLeft+unLeft+outLeft;
 const at=(tau)=>{
  if(tau>life)return null;
  if(tau<delay)return{x:b.from[0],z:b.from[1],phase:'wait'};
  if(tau<inLeft){const k=state==='in'?Math.min(1,t0+Math.max(0,tau-delay)/inDur):1,e=1-(1-k)*(1-k);
   return{x:b.from[0]+(b.stop[0]-b.from[0])*e,z:b.from[1]+(b.stop[1]-b.from[1])*e,phase:'in'};}
  if(tau<inLeft+unLeft)return{x:b.stop[0],z:b.stop[1],phase:'unload'};
  const k=outT0+(tau-inLeft-unLeft)/14;return{x:b.stop[0]+b.dir[0]*k*16,z:b.stop[1]+b.dir[1]*k*16,phase:'out'};
 };
 return{at,life};
}
/** 时间参数化扫掠：a、b 两条预测轨迹在 [0,horizon] 每 dt 取样，返回首个冲突时刻与冲突样本数。
 * clear=0 即原版 satDepth>EPS（贴边不算）；clear>0 要求船体间隙 ≥ clear（与 steerBoat 中线段 .9 的让行距离同量级）。 */
export function sweptConflicts(ta,tb,{dt=.1,horizon=Math.min(ta.life,tb.life),bs=1,dirA=[1,0],dirB=[1,0],eps=1e-6,clear=0}={}){
 let first=-1,count=0;
 for(let tau=0;tau<=horizon;tau+=dt){
  const pa=ta.at(tau),pb=tb.at(tau);if(!pa||!pb||pa.phase==='wait'||pb.phase==='wait')continue;   // 候发船在母船上，不占海面
  const cl=pa.phase==='unload'||pb.phase==='unload'?0:clear;   // 泊位船之间只要求不相交（泊位由 planLanding 预留，可贴边）
  if(Math.hypot(pa.x-pb.x,pa.z-pb.z)>2*(BOAT_HULL.half+BOAT_HULL.width)*bs+cl)continue;   // 宽相：外接圆
  const d=convexDepthXZ(hullFootprint(pa.x,pa.z,dirA,bs),hullFootprint(pb.x,pb.z,dirB,bs));
  if(d>eps-cl){count++;if(first<0)first=tau;}
 }
 return{first,count};
}
/** 出发延迟调度：cand = 待发船（from/stop/dir/inDur）；boats = 已在航船（battle.js 当前状态）。 */
export function scheduleDeparture(cand,boats,{step=.5,maxDelay=20,dt=.1,bs=1,clear=.4}={}){
 let best={delay:0,conflicts:Infinity,first:-1},checks=0,conflicts0=0;
 for(let d=0;d<=maxDelay+1e-9;d+=step){
  const tc=boatTrack({...cand,state:'in',t:0,delay:d});
  let n=0,first=-1;
  for(const b of boats){
   if(!b||!b.state)continue;
   const tb=boatTrack(b);checks++;
   const r=sweptConflicts(tc,tb,{dt,bs,clear:clear*bs,horizon:Math.min(tc.life,tb.life),dirA:cand.dir,dirB:b.dir});
   n+=r.count;if(r.first>=0&&(first<0||r.first<first))first=r.first;
  }
  if(d===0)conflicts0=n;
  if(n<best.conflicts)best={delay:d,conflicts:n,first};
  if(n===0)break;
 }
 return{...best,conflicts0,checks};
}
/** 船体压陆地：返回最大穿透（≤0 = 没压）与压到的格数。 */
export function hullReef(world,x,z,dir,bs=1,{except=[]}={}){
 const hull=hullFootprint(x,z,dir,bs);let depth=-Infinity,cells=0;
 for(const c of world.cells){
  if(!c.pts||except.includes(c)||!(world.top(c)>0))continue;
  if(Math.abs(c.cx-x)>3*bs+2||Math.abs(c.cz-z)>3*bs+2)continue;
  const d=convexDepthXZ(hull,c.pts);
  if(d>depth)depth=d;if(d>1e-6)cells++;
 }
 return{depth,cells};
}
function mulberry32(a){return()=>{a|=0;a=(a+0x6d2b79f5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
/** 原版 planRaid 的 XZ 版：route = [{x,z}]；world 可选（岸礁拒绝）；fixedT = 旧「每 k 硬塞一格」对照。 */
export function planRaid2D(route,{maxBoxes=40,aspect=7.6,halfWidth=.14,seed=5,stepT=.022,lanes=5,laneSpan=1.5,angles=[-.35,0,.35],world=null,fixedT=false}={}){
 const rnd=mulberry32(seed),boxes=[];let rejected=0,stations=0,broadphaseSaved=0,reef=0;
 const at=(t)=>{const f=t*(route.length-1),i=Math.min(route.length-2,Math.max(0,Math.floor(f))),u=f-i,p=route[i],q=route[i+1];
  return{x:p.x+(q.x-p.x)*u,z:p.z+(q.z-p.z)*u,dir:Math.atan2(q.z-p.z,q.x-p.x)};};
 const aabb=(P)=>{let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(const p of P){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z);}return[x0,x1,z0,z1];};
 const order=[];for(let l=0;l<lanes;l++)order.push(l%2===0?(lanes-1)/2-l/2:(lanes-1)/2+(l+1)/2);
 const ts=[];if(fixedT)for(let k=0;k<maxBoxes;k++)ts.push((k+.5)/maxBoxes);else for(let t=.02;t<.995;t+=stepT)ts.push(t);
 for(const t of ts){
  if(boxes.length>=maxBoxes)break;
  const p=at(t);stations++;let placed=false;
  for(const lane of(fixedT?[(lanes-1)/2]:order)){
   for(const da of(fixedT?[0]:angles)){
    const off=(lane/Math.max(1,lanes-1)-.5)*laneSpan,a=p.dir+da,hx=halfWidth*aspect*(.9+rnd()*.2);
    const cx=p.x-Math.sin(p.dir)*off,cz=p.z+Math.cos(p.dir)*off;
    // 原版 makeBox 的绕 Y 旋转约定：局部 +X = (cos a, −sin a)（与 atan2(dz,dx) 的路径方向互为镜像）——照搬以便逐格对账
    const poly=hullFootprint(cx,cz,[Math.cos(a),-Math.sin(a)],1,{half:hx,width:halfWidth}),bb=aabb(poly);
    let ok=true;
    for(const b of boxes){if(bb[1]<b.bb[0]||b.bb[1]<bb[0]||bb[3]<b.bb[2]||b.bb[3]<bb[2]){broadphaseSaved++;continue;}if(convexDepthXZ(poly,b.poly)>1e-9){ok=false;break;}}
    if(ok&&world&&world.cells.some(c=>c.pts&&world.top(c)>0&&convexDepthXZ(poly,c.pts)>1e-9)){reef++;ok=false;}
    if(ok){boxes.push({poly,bb,hx,hz:halfWidth,group:boxes.length%4});placed=true;break;}
   }
   if(placed)break;
  }
  if(!placed)rejected++;
 }
 return{boxes,rejected,stations,broadphaseSaved,reef,aspect};
}
/** 对账：任意两格裁剪面积 > 1e-6 记坏（不信 SAT 自己），coveredArea = Σ 4·hx·hz。 */
export function auditRaid(boxes){
 let checked=0,bad=0,covered=0;
 for(let i=0;i<boxes.length;i++){covered+=4*boxes[i].hx*boxes[i].hz;for(let j=i+1;j<boxes.length;j++){checked++;if(clipAreaXZ(boxes[i].poly,boxes[j].poly)>1e-6)bad++;}}
 return{boxes:boxes.length,checked,bad,coveredArea:+covered.toFixed(2)};
}
