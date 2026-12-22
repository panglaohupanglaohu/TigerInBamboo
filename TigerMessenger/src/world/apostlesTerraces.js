import {buildSurfaceIndex} from './rea/apostles-surface-checks.js';
import {terracePlan,terraceSupport} from '../procgen/landscape/terrace-route.js';
import {lintelHeight,yingzao} from '../procgen/landscape/yingzao.js';
import {PLAYER_HEIGHT} from '../core/constants.js';
import {MAX_FLOORS} from '../procgen/landscape/bays.js';
import {buildPavilion} from '../procgen/landscape/pavilion.js';
import {timberMesh} from '../procgen/landscape/portico-mesh.js';

// Local metres on front-left. Only the horizontal alignment is authored.
export const ridgeTrail=[[-10,16,1],[-5,16],[4,16,1.1],[4,9],[13.7,9],[13.7,-8],[9,-8],[9,0],[3,0,2.2]];
export const trailKey='tm.apostles.song-trail.v1';
export function checkLanding(p){
 if(!Array.isArray(p)||![2,3,4].includes(p.length)||!p.every(Number.isFinite)||
    Math.abs(p[0])>26||Math.abs(p[1])>26||p[2]<1||p[2]>2.2||
    (p.length===4&&(!Number.isInteger(p[3])||p[3]<0||p[3]>MAX_FLOORS)))throw Error('无效落点');
}
export function checkTrail(path){
 if(!Array.isArray(path)||path.length<2||path.length>32)throw Error('路线需要 2 到 32 个落点');
 const segments=[];
 for(const [i,p] of path.entries()){
  checkLanding(p);
  if(!i)continue;
  const [x,z]=p,[a,b]=path[i-1];
  if((x!==a&&z!==b)||Math.hypot(x-a,z-b)<(p[2]??1.45)+(path[i-1][2]??1.45)+1)throw Error('请沿横向或纵向再点远一些，留出石阶');
  const rect=[Math.min(a,x),Math.min(b,z),Math.max(a,x),Math.max(b,z)];
  for(const [j,r] of segments.entries()){
   if(j===i-2)continue;
   if(rect[0]<r[2]+3&&rect[2]>r[0]-3&&rect[1]<r[3]+3&&rect[3]>r[1]-3)throw Error('路线过近或交叉，请换个落点');
  }
  if(i>1&&(x-a)*(a-path[i-2][0])+(z-b)*(b-path[i-2][1])<0)throw Error('请转弯或撤销上一段');
  segments.push(rect);
 }
 return path;
}
export function loadTrail(T,rock){
 try{
  const saved=globalThis.localStorage?.getItem(trailKey);
  const route=buildTerraces(T,rock,saved?JSON.parse(saved):undefined);
  route.storageBaseline=saved??null;
  return route;
 }catch(e){console.warn('自建路线无法复原，使用松风原线',e);}
 const fallback=buildTerraces(T,rock);
 fallback.storageBaseline=undefined; // Never overwrite unreadable data with the fallback.
 return fallback;
}
// Fourth coordinate overrides the legacy automatic storey count, including zero.
export const sameLanding=(a,b)=>!!b&&a[0]===b[0]&&a[1]===b[1]&&(a[2]??1.45)===(b[2]??1.45);
export function landingFloors(path,i,follows=path.every((p,j)=>sameLanding(p,ridgeTrail[j]))){
 const [, ,size=1.45,explicit]=path[i];
 if(explicit!==undefined)return explicit;
 if(follows)return i===ridgeTrail.length-1?3:i===4?2:[1,3,5,7].includes(i)?1:0;
 return !i||size<1.4?0:i===path.length-1&&i>2?2:1;
}
export function buildTerraces(T,rock,path=ridgeTrail){
 checkTrail(path);
 const original=path.length===ridgeTrail.length&&path.every((p,i)=>sameLanding(p,ridgeTrail[i]));
 const follows=path.every((p,i)=>sameLanding(p,ridgeTrail[i]));
 const S=rock.userData.reacode.scale,g=rock.geometry;
 const surface=buildSurfaceIndex({position:g.attributes.position.array,index:g.index?.array});
 const height=(x,z)=>surface.heightsAt(x/S,z/S).at(-1)*S;
 const {pads,strips,order}=terracePlan(path,height);
 if(order.some(p=>p.y-height(p.x,p.z)>8)||pads[0].y-height(pads[0].x,pads[0].z)>.65)throw Error('岩面不满足入口或承托条件');
 const root=new T.Group();
 root.name='十二门徒 · 松风栈道';root.scale.setScalar(1/S);
 const boxes=[],rods=[],decks=[];
 // Register extensions with the exact footprint and surface of the rendered slab.
 // Keep the centreline order separate for stairs and route progress.
 function extension(x,y,z,w,h,d){
  box(x,y-h/2,z,w,h,d,cedar);
  decks.push({x,y,z,w,d,s:0,c:1});
 }
 const beam=(a,b,width,color)=>rods.push({a,b,width,color});
 const box=(x,y,z,w,h,d,color)=>boxes.push({x,y,z,w,h,d,color});
 const red=0x963e29,cedar=0x693b2c,gold=0xd9a450,stone=0xb9b09c;
 function pier(x,z,y){
  const foot=height(x,z);
  if(!Number.isFinite(foot)||foot<0||foot>y+.05||y-foot>9)throw Error('柱脚未落岩 '+[x,z,foot,y]);
  const h=y-foot;
  box(x,foot+h/2-.06,z,.19,h+.12,.19,cedar);
  box(x,foot+.04,z,.35,.31,.35,0x827969);
  if(h>1.6)box(x,y-.36,z,.32,.15,.32,red);
 }
 function rail(a,b){
  const n=Math.ceil(Math.hypot(a[0]-b[0],a[2]-b[2])/1.35);
  for(let k=0;k<=n;k++){
   const [x,y,z]=a.map((v,i)=>v+(b[i]-v)*k/n);
   box(x,y+.44,z,.085,.92,.085,red);
   box(x,y+.93,z,.13,.08,.13,gold);
  }
  for(const h of [.17,.8])beam([a[0],a[1]+h,a[2]],[b[0],b[1]+h,b[2]],.075,h>.5?red:cedar);
 }
 for(const [i,p] of pads.entries()){
  const {x,z,y,size:r}=p;
  // The hall's three transverse bays extend beyond the central platform.
  if(original&&i===pads.length-1)for(const side of [-1,1]){
   extension(x,y,z+side*(r+3.52)/2,3.45,.32,3.52-r);
   // Continue the guardrail around the wing, leaving its inside edge open.
   const rim=z+side*(r-.05),end=z+side*3.47;
   rail([x-1.675,y,end],[x+1.675,y,end]);
   for(const dir of [-1,1]){
    const jamb=x+dir*1.675;
    rail([x+dir*(r-.05),y,rim],[jamb,y,rim]);
    rail([jamb,y,rim],[jamb,y,end]);
   }
   for(const dx of [-1.46,1.46])pier(x+dx,z+3.285*side,y-.21);
  }
  box(x,y-.16,z,2*r,.32,2*r,cedar);
  box(x,y-.05,z,2*r+.02,.1,2*r+.02,0xb98258);
  for(const a of [-1,1])for(const b of [-1,1])pier(x+a*(r-.25),z+b*(r-.25),y-.18);
  for(const [s,c] of [[1,0],[-1,0],[0,1],[0,-1]]){
   if(original&&i===pads.length-1&&c)continue;
   if([pads[i-1],pads[i+1]].some(q=>q&&((q.x-x)*s+(q.z-z)*c)>0)||(!i&&((pads[1].x-x)*s+(pads[1].z-z)*c)<0))continue;
   rail([x+(s+c)*(r-.05),y,z+(c-s)*(r-.05)],[x+(s-c)*(r-.05),y,z+(c+s)*(r-.05)]);
  }
 }
 function pavilion(x,y,z,scale,heights,yaw,finish,seed,turn=false,landing){
  const group=new T.Group();group.position.set(x,y,z);group.rotation.y=yaw;
  const method={type:'hall',grade:6};
  // A narrow landing limits the footprint, never the courier headroom.
  const vertical=Math.max(scale,(PLAYER_HEIGHT+.28)/lintelHeight(yingzao(method,heights.length)));
  group.scale.set(scale,vertical,scale);
  const plots=heights.map((h,i)=>[i-(heights.length-1)/2,0,h]);
  const model=buildPavilion(T,group,plots,finish,{trail:{turn,narrow:scale<.56},method,layout:seed?{scheme:'grow',seed}:{scheme:'kiosk'}});
  group.userData={heights,units:model.units};
  // Eaves and hall wings can project beyond the square landing.
  if(landing!==undefined)group.userData.trailLanding=landing;
  group.name=heights.length>1?'山门楼阁':'歇脚亭';root.add(group);
 }
 for(const [i,p] of pads.entries()){
  const {x,y,z,size}=p,last=i===pads.length-1,hall=original&&last;
  p.floors=landingFloors(path,i,follows);
  if(!p.floors)continue;
  const turn=i>0&&!last&&pads[i-1].x!==pads[i+1].x&&pads[i-1].z!==pads[i+1].z;
  const lateral=(pads[i-1]??pads[1]).x!==x;
  // Orient the axial opening along the approach, including user-added
  // pavilions on an otherwise unchanged saved alignment.
  const yaw=hall||(follows&&path[i].length<4?i===1:lateral)?Math.PI/2:0;
  const wings=hall&&p.floors>1;
  const scale=hall?.73:Math.min(.65,size/2.1);
  pavilion(x,y,z,scale,wings?[1,p.floors,1]:[p.floors],yaw,
   hall?'ink':(follows?i===4:last)?'jade':'ink',path[i].length===4&&!wings?1+i%3:0,turn,i);
 }
 // Covered promenade on the long, level east traverse.
 const east=follows?strips[4]:strips.find(t=>!t.s&&t.rows.length>=25&&Math.abs(t.rows[23].y-t.rows[3].y)<.08);
 if(east){
 const mid=east.rows[13];
 for(const dx of [-1,1]){
  extension(mid.x+dx*.99,mid.y,mid.z,.8,.26,6.07);
  for(const dz of [-2.925,-.975,.975,2.925])pier(mid.x+dx*1.3,mid.z+dz,mid.y-.17);
 }
 pavilion(mid.x,mid.y,mid.z,.65,[1,1,1],Math.PI/2,'jade');
 }
 for(const [i,{rows,s,c,a,step}] of strips.entries()){
  const xyz=(p,side)=>[p.x+c*side,p.y,p.z-s*side];
  rows.forEach((p,k)=>{
   const stair=Math.abs(p.y-(rows[k-1]??a).y)>.02||Math.abs(p.y-(rows[k+1]??pads[i+1]).y)>.02;
   const thick=stair?.32:.2;
   box(p.x,p.y-thick/2,p.z,s?step+.004:p.w,thick,s?p.w:step+.004,stair?(k%2?stone:0xa49b8c):(k%2?0xa57553:0xb78862));
   if(stair)box(p.x-s*step*.43,p.y-.038,p.z-c*step*.43,s?.05:p.w,.075,s?p.w:.05,0xdad1b9);
  });
  for(const side of [-1,1]){
   for(let k=0;k<rows.length;k+=6){
    const p=rows[k],q=rows[Math.min(k+6,rows.length-1)];
    const [x,y,z]=xyz(p,side*.73);
    pier(x,z,y-.16);
    if(p===q)break;
    rail(xyz(p,side*.87),xyz(q,side*.87));
    const [X,Y,Z]=xyz(q,side*.73);
    beam([x,y-.28,z],[X,Y-.28,Z],.18,cedar);
    if(y-height(x,z)>1.65)beam([x,y-1.4,z],[X,Y-.29,Z],.115,red);
   }
  }
 }
 const batch=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),boxes.length);
 const m=new T.Matrix4(),color=new T.Color();
 boxes.forEach(({x,y,z,w,h,d,color:v},i)=>{
  batch.setMatrixAt(i,m.makeScale(w,h,d).setPosition(x,y,z));batch.setColorAt(i,color.set(v));
 });
 batch.name='song-stair-deck';root.add(batch,timberMesh(T,rods));
 rock.add(root);root.updateWorldMatrix(true,true);
 const point=p=>root.localToWorld(new T.Vector3(p.x,p.y,p.z));
 const surfaces=order.concat(decks);
 const points=pads.map(point),support=terraceSupport(T,root,surfaces);
 root.userData={path,pads,steps:order.length,points:points.map(v=>v.toArray())};
 const normal=new T.Vector3(0,1,0).transformDirection(root.matrixWorld);
 const walkable=position=>rock.visible&&rock.geometry===g?support(position):null;
 // The guidance ray may see a tread up to five metres below the player.
 // Only align the standing pose when the foot is actually on that tread.
 function footNormal(position){
  const y=walkable(position);
  return y!=null&&Math.abs(position.length()-y)<.05?normal:null;
 }
 return {root,points,pads,order,surfaces,support:walkable,footNormal};
}

// Remove only plants whose rendered bounds enter the path or a landing.
// Compact instances and matching colours together so collision sees the same gap.
export function clearTrailPlants(T,route,plants){
 const {root,surfaces=route.order}=route;
 plants.updateWorldMatrix(true,true);
 const inv=root.matrixWorld.clone().invert(),m=new T.Matrix4(),world=new T.Matrix4(),box=new T.Box3();
 let count=0;
 plants.traverse(o=>{
  if(!o.isInstancedMesh)return;
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
  let keep=0;
  for(let j=0;j<o.count;j++){
   o.getMatrixAt(j,m);
   box.copy(o.geometry.boundingBox).applyMatrix4(world.multiplyMatrices(inv,o.matrixWorld).multiply(m));
   if(surfaces.some(p=>{
    const x=(p.s?p.d:p.w)/2+.12,z=(p.s?p.w:p.d)/2+.12;
    return box.max.y>=p.y-.3&&box.min.y<=p.y+3.5&&box.min.x<=p.x+x&&box.max.x>=p.x-x&&box.min.z<=p.z+z&&box.max.z>=p.z-z;
   })){count++;continue;}
   if(keep!==j){
    o.setMatrixAt(keep,m);
    if(o.instanceColor)o.instanceColor.copyAt(keep,o.instanceColor,j);
   }
   keep++;
  }
  if(keep===o.count)return;
  o.count=keep;o.instanceMatrix.needsUpdate=true;
  if(o.instanceColor)o.instanceColor.needsUpdate=true;
  o.computeBoundingSphere();
 });
 return count;
}
