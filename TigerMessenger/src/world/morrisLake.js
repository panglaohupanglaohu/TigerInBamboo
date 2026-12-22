import * as T from 'three';
import {styleMat} from '../style/materials.js';
import {morrisWaterGeometry} from './morrisPreservedRegions.js';
import {installMorrisTownscaper} from './morrisTownscaper.js?v=viewport-r5';
import {installMorrisCastlePatrol} from './morrisCastlePatrolRoute.js?v=reacode-refactor-r1';
// A homothetic shoreline gives exactly 4/5 of the island's projected area.
// 2026-12-19 用户要求：湖面缩小到原先的 2/3（新岸线比 sqrt(.8*2/3)），湖面高程降低；
// 并在周边三分之一的岸线上隆起高山——以 MOUNTAIN_CENTER 为中心的 120° 扇区，山体
// 从新湖岸一直占满到接近岛缘（峰高随方位角起伏，山口与山峰交替）；扇区两侧各 18°
// 过渡。其余 240° 岸带抬升为加宽的花园草甸，环湖步道仍在山脚下的低环上。
export function createMorrisLakeTerrain(R,edge){
 const ratio=Math.sqrt(.8*2/3),waterY=2,bedY=-16;
 const MOUNTAIN_CENTER=Math.PI,MOUNTAIN_WIDTH=Math.PI*2/3,MOUNTAIN_BLEND=Math.PI/10;
 const u=(x,z)=>Math.hypot(x,z)/edge(Math.atan2(z,x));
 const inLake=(x,z)=>u(x,z)<=ratio;
 const onBank=(x,z,margin=0)=>{const a=Math.atan2(z,x),r=Math.hypot(x,z);return r>edge(a)*ratio+margin&&r<edge(a)-margin;};
 const peakH=a=>15+6*Math.sin(3*a+1.2)+3.5*Math.sin(7*a+2.9)+1.5*Math.sin(13*a+.7);
 const shoreTop=waterY+1.2;
 // 角度差折到 [-PI,PI] 后的扇区权重：核心 1，过渡带平滑到 0
 const angDist=(a,b)=>{let d=a-b;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return Math.abs(d);};
 const mountainMask=a=>{
  const d=angDist(a,MOUNTAIN_CENTER);
  const half=MOUNTAIN_WIDTH/2;
  if(d>=half+MOUNTAIN_BLEND)return 0;
  if(d<=half)return 1;
  return 1-T.MathUtils.smoothstep(d,half,half+MOUNTAIN_BLEND);
 };
 const bandInner=ratio+.02,bandOuter=.97;
 // 2026-12-19 用户要求基座与山体融合：扇区内在水下补出山脚的潜没延伸——床面从新岸线内侧
 // 约 12 米处就开始向岸边抬升，到岸线处只没于水下约 1 米（不再是直到岸线都 -16 的平底）。
 // 水线位置不变（仍在 ratio 附近），湖面面积不变；只是近岸水体变浅，入水基座得以插入河床。
 const apronInner=ratio*.75;
 const elevation=(x,z)=>{
  const q=u(x,z);if(q>=1)return null;
  const a=Math.atan2(z,x);let y;
  if(q<bandInner){
   const base=T.MathUtils.lerp(bedY,shoreTop,T.MathUtils.smoothstep(q,ratio,bandInner));
   const m=mountainMask(a);
   if(m>0){
    // 扇区剖面全程连续：深床 →（apronInner..ratio）水下围裙爬升到没水 1.1 米
    // →（ratio..bandInner）继续升到岸线台肩。与非扇区剖面按权重混合，边界无断崖。
    let ap;
    if(q<apronInner)ap=bedY;
    else if(q<ratio)ap=T.MathUtils.lerp(bedY,waterY-1.1,T.MathUtils.smoothstep(q,apronInner,ratio));
    else ap=T.MathUtils.lerp(waterY-1.1,shoreTop,T.MathUtils.smoothstep(q,ratio,bandInner));
    y=T.MathUtils.lerp(base,ap,m);
   }else y=base;
  }else{
   const t=Math.min(1,(q-bandInner)/(bandOuter-bandInner));
   const base=T.MathUtils.lerp(shoreTop,3.8,T.MathUtils.smoothstep(t,0,.55));
   const up=T.MathUtils.smoothstep(t,0,.45),down=T.MathUtils.smoothstep(t,.45,.93);
   y=base+mountainMask(a)*peakH(a)*up*(1-down);
  }
  return Math.hypot(x,R+y,z)-R;
 };
 const height=(x,z,h=elevation(x,z))=>Math.sqrt(Math.max(1,(R+(h??-.75))**2-x*x-z*z))-R;
 const points=[];let length=0;
 for(let i=0;i<=720;i++){const a=i/720*Math.PI*2,r=edge(a)*.951,x=Math.cos(a)*r,z=Math.sin(a)*r;if(i)length+=Math.hypot(x-points[i-1].x,z-points[i-1].z);points.push({x,z,h:elevation(x,z),s:length});}
 const at=s=>{s=T.MathUtils.clamp(s,0,length);let j=1;while(j<points.length-1&&points[j].s<s)j++;const a=points[j-1],b=points[j],d=b.s-a.s,t=(s-a.s)/d;return{x:T.MathUtils.lerp(a.x,b.x,t),z:T.MathUtils.lerp(a.z,b.z,t),h:T.MathUtils.lerp(a.h,b.h,t),s,tx:(b.x-a.x)/d,tz:(b.z-a.z)/d};};
 const nearest=(x,z)=>{let best={distance:Infinity};for(const p of points){const distance=Math.hypot(x-p.x,z-p.z);if(distance<best.distance)best={...p,distance};}return best;};
 const route={points,branch:[],length,patrolLength:length,at,patrolAt:at,nearest,isBridge:()=>false,isPatrolBridge:()=>false,branchAt:()=>at(length/4),branchReport:{length:0},bridge:{...at(0),k:0},shoulder:2,report:{revision:'lakeside-loop',marks:{eastEnd:length/4}}};
 return{elevation,height,inLake,onBank,waterY,lakeRatio:ratio,route,stream:[],bridgeSightline:()=>false};
}
export function installMorrisLake({root,terrain,edge}){
 // 水面比岸线比略大：平面切进陡峭的岸坡，水线恰好落在地形穿越水面高程处；
 // 否则水缘到岸之间会露出一圈低于水面的湖床（living bank 停用后必须自焊）。
 const geometry=morrisWaterGeometry(edge,Math.min(1,terrain.lakeRatio+.04),terrain.preservation,terrain.waterY);
 const water=new T.Mesh(geometry,styleMat('morris.lake.water','MeshStandardMaterial',{color:0x578e9c,roughness:.32,metalness:.12,side:T.DoubleSide}));water.name='morris-flat-inner-lake-80-percent';water.position.y=terrain.waterY;water.receiveShadow=true;root.add(water);
 // Empty compatibility anchors keep existing camera tours working, without a castle or bridge mesh.
 const castle=new T.Group(),bridge=new T.Group();castle.position.set(0,terrain.waterY,0);bridge.position.set(edge(0)*.951,3.8,0);
 const a=Math.PI/2,r=edge(a)*.955,musicCourt={x:0,z:r,routeS:terrain.route.length/4};
 const townscaper=installMorrisTownscaper({root,terrain,water,edge});
 const supports=[townscaper.mesh];
 const castlePatrol=installMorrisCastlePatrol({root,terrain,edge,town:townscaper.town,scale:3,supports});
 castlePatrol.update();
 return{water,castle,bridge,musicCourt,townscaper,supports,castlePatrol,report:{lakeAreaRatio:.8*2/3,waterPlaneY:terrain.waterY,castleRemoved:!townscaper.seededCastle,townscaperCastle:townscaper.seededCastle,castlePatrol:castlePatrol.status(),musicCourt},update(){castlePatrol.update();townscaper.update();}};
}
