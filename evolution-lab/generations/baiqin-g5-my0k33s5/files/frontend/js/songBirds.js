import {TerraceFlights} from "./aviary/flights.js";
import {buildScroll} from "./aviary/scroll.js";
import * as T from "../assets/vendor/three/three.module.js";
import {groundHeight} from "./environment.js";
import {register} from "../assets/baiqin/register.js";
import {types,buildBird,joint} from "./aviary/model.js";
import {residents} from "./aviary/catalog.js";
import {crane} from "./aviary/crane.js";
import {bird} from "./aviary/legacy.js";
export const PLUM_SCALE=true;
const SONGBIRD_MICRO_ALIVE=true; // 回滚：改为 false 恢复原连续正弦头部动作
// 目标体长 / 当前体长（当前含 1.55 倍）。花径 0.072m。
const PLUM_BIRD_K={hwamei:2.1,whiteeye:3.10,willow:3.29,redcap:3.09,leaf:2.88,brow:2.63,rose:2.47,tit:2.51,sparrow:2.39,streak:2.34,
 wax:2.04,creek:2.03,rock:1.80,myna:2.48,dove:2.06,collar:2.16,cheek:2.09,black:2.22,blue:2.04};

import {Chorus} from "./aviary/calls.js";
export class SongBirds {
 chorus=new Chorus();
 constructor(scene,grove,rocks){
  this.time=0;
  const habitat=joint(scene);
  // Share a low-cost distant silhouette across each plumage type.
  const distant=new Map();
  habitat.name="三友百禽";
  this.scroll=buildScroll(habitat,grove,rocks);
  this.pines=[this.scroll.pine];
  this.plums=[this.scroll.plum];
  this.flock=register.map(([id,type,x,y,pose,revision],i)=>{
    const b=buildBird(habitat,type);
    const {home,away,forage,onStone,action,heading}=this.scroll.sites.get(id);
    // 按梅花比例校准：实测梅花花径中位约 0.072m；小型雀鸟体长约 4.5~5.5 朵梅花，中型鸠/八哥/长尾鸟约 8~9.5 朵。PLUM_SCALE=false 回滚到统一 1.55 倍。
    b.root.scale.multiplyScalar((PLUM_SCALE?(PLUM_BIRD_K[type]??1.55):1.55)*(.95+.10*((i*31)%17)/16));
    if(action==="watch"||action==="rest")b.root.scale.multiplyScalar(1.28);
    b.root.userData={id,type,source:[x,y],pose,revision};
    if(!distant.has(type)){
      const proxy=new T.Mesh(new T.SphereGeometry(1,7,5),new T.MeshLambertMaterial({color:'#'+types[type][1].slice(0,6)}));
      proxy.scale.set(.27,.29,.64);proxy.position.y=.54;proxy.rotation.x=-.29;distant.set(type,proxy);
    }
    b.proxy=distant.get(type).clone();b.root.add(b.proxy);b.proxy.visible=false;
    return Object.assign(b,{id,type,home,away,pose:action??pose,forage,onStone:!!onStone,phase:i*2.399,travel:0,angle:onStone?(heading??i*2.39996):this.scroll.yaw+(i%2?1:-1)*(1.12+.32*Math.sin(i))});
  });
  // Keep earlier species available outside the painting register.
  for(const [i,{id}] of residents.entries()){
    const b=id==="quail"?bird(habitat,3):crane(habitat);
    if(PLUM_SCALE&&!i)b.root.scale.multiplyScalar(1.55); // 鹌鹑体长约 5 朵梅花
    this.flock.push({...b,phase:i-1,id});
  }
  const priority=['BQ091','BQ093','BQ065','BQ011','BQ013','BQ004','BQ062','BQ019','BQ054','BQ002','BQ017','BQ018','BQ041','BQ045','BQ048'];
  this.views=[...new Set([...priority,...this.flock.map(b=>b.id)])].map(id=>this.flock.find(b=>b.id===id));
  this.flights=new TerraceFlights(this.flock,this.scroll);
  this.update(0);
 }
 update(dt,tiger,cub,camera){
  this.time+=dt;
  this.scroll.grow(this.time);
  this.flights.update(this.time);
  this.chorus.update(this,camera);
  for(const b of this.flock){
    const {root,head,wings,home,phase,pose}=b,pos=root.position,t=this.time+phase;
    if(!home){
      if(b.k===4){
        const a=this.time*.135+phase*.092;
        pos.set(2+13*Math.sin(a),11.5+phase*.65+Math.sin(t*.75)*.38,-2+11*Math.cos(a)+phase*1.4);
        root.rotation.y=Math.atan2(13*Math.cos(a),-11*Math.sin(a));
        const flap=T.MathUtils.smoothstep(Math.sin(t*.68),-.8,.2);
        wings.forEach(({shoulder,wrist,s})=>{
          shoulder.rotation.z=s*(.105+flap*Math.sin(t*4.1)*.56);
          wrist.rotation.z=s*(-.12+flap*Math.sin(t*4.1-.94)*.38);
        });
      }else{
        const near=[tiger,cub].some(p=>p&&Math.hypot(p.x+7,p.z-4)<3.8);
        b.escape=T.MathUtils.damp(b.escape||0,near?1:0,2.5,dt);
        pos.set(-4.6+.34*Math.sin(t)-b.escape,0,-1.4+.25*Math.cos(t));
        pos.y=groundHeight(pos.x,pos.z);root.rotation.y=t+Math.PI*.5;
        head.rotation.x=.15+Math.max(0,Math.sin(4*t))**5;
        wings.forEach(w=>w.visible=false);
      }
      continue;
    }
    const danger=[tiger,cub].some(p=>p&&Math.hypot(home.x-p.x,home.z-p.z,b.onStone?home.y-p.y:0)<(b.forage?3.2:2.25));
    if(danger){b.launch=0;b.until=Math.max(b.until||0,this.time+5+Math.sin(phase))}
    const flee=this.time<b.until&&this.time>=(b.launch||0);
    const duration=.85+home.distanceTo(b.away)/5.8+.12*Math.sin(phase);
    b.travel=T.MathUtils.clamp(b.travel+(flee?dt:-dt)/duration,0,1);
    const u=b.travel,flight=Math.min(1,u*10,(1-u)*10);
    const along=u*u*(3-2*u),arch=4*u*(1-u);
    pos.lerpVectors(home,b.away,along);
    // Rise before banking, and hold height while crossing the overhang.
    const lift=b.onStone?arch*(1.62-.62*arch):arch;
    pos.y+=lift*(b.onStone?Math.max(1.35,(this.flights.clearance||4)-Math.min(home.y,b.away.y)+.45):1.29);
    pos.z+=arch*arch*(b.bend||0);
    const far=!!camera && camera.position.distanceToSquared(pos)>3600;
    if(b.proxy.visible!==!!far){
      for(const child of root.children)child.visible=!far;
      b.proxy.visible=!!far;
    }
    root.rotation.y=flight?Math.atan2((b.away.x-home.x)*6*u*(1-u),(b.away.z-home.z)*6*u*(1-u)+(b.bend||0)*8*arch*(1-2*u))+(flee?0:Math.PI):b.angle;
    if(far&&!b.forage)continue;
    const beat=t*(b.type==='dove'?26:43);
    const pulse=Math.max(0,Math.sin(t*(2.6+.51*Math.sin(phase))))**5;
    const feeding=(b.forage||(b.onStone&&pose==="feed"))&&!u;
    if(feeding&&b.forage){
      const hop=Math.max(0,Math.sin(t*3.1));
      pos.x+=.083*Math.sin(t*.76);pos.z+=.054*Math.cos(t*.91);
      pos.y=home.y+groundHeight(pos.x,pos.z)-groundHeight(home.x,home.z)+.017*hop**4;
    }
    const preen=pose==='preen'?Math.max(0,Math.sin(t*.83)):0;
    b.chest.rotation.x=flight?.28:feeding?pulse*1.1:pose==='probe'?.62+.31*pulse:-.09+.07*Math.sin(t*1.53);
    head.rotation.y=flight?0:preen*2.23+.42*Math.sin(t*1.9+Math.sin(t*2.9));
    head.rotation.x=pose==='call'?-.39*pulse:.17*Math.sin(t*2)+preen*.38;
    if(!u&&pose==='watch'){b.chest.rotation.x=-.54;head.rotation.x=.24+.1*Math.sin(t)}
    if(!u&&pose==='rest'){b.chest.rotation.x=.08;head.rotation.y=.23*Math.sin(t*.8)}
    if(!u&&pose==='call')b.chest.rotation.x=-.29-.15*pulse;
    if(SONGBIRD_MICRO_ALIVE&&!flight&&!u){
      const cycle=2.4+.7*Math.sin(phase*1.7);
      const ct=(t+phase*1.31)/cycle,idx=Math.floor(ct),frac=ct-idx;
      const k=T.MathUtils.smoothstep(frac,0,.14);
      const pick=n=>(((n*37+Math.floor(phase*13))%5)-2)*.52;
      head.rotation.y+= (pick(idx-1)+(pick(idx)-pick(idx-1))*k)*.85;
      head.rotation.z=(idx%4===0?.38:idx%4===2?-.22:0)*k;
      head.rotation.x+=(idx%3===0?.12:0)*k;
      b.chest.rotation.x+=.03*Math.sin(t*1.53+phase)*(1-k*.5);
    }else if(flight)head.rotation.z=0;
    const stretch=pose==='stretch'&&!u?Math.max(0,Math.sin(t*.87))**2:0;
    for(const {pivot,fold,tip,s} of wings){
      if(stretch>.02&&s===1){
       fold.visible=false;pivot.visible=true;pivot.scale.x=stretch;
       pivot.rotation.z=-.45*stretch;tip.rotation.z=-.55*stretch;continue;
      }
      fold.visible=flight<.55;pivot.visible=flight>0;
      pivot.scale.x=Math.max(.01,flight);
      pivot.rotation.z=s*Math.sin(beat)*.74;
      tip.rotation.z=s*Math.sin(beat-.72)*.4;
    }
  }
 }
 frame(i,eye,look){
  const b=this.views[i];if(!b)return false;
  look.copy(b.root.position);
  if(b.k===4){
   eye.set(look.x+Math.cos(b.root.rotation.y)*2.45,look.y+.65,look.z-Math.sin(b.root.rotation.y)*2.45);
  }else{
   const length=b.type?types[b.type][2]:.22;
   look.y+=b.root.scale.x*.56;
   const yaw=this.scroll.yaw;
   eye.copy(look);eye.z+=(length*1.85+.06)*Math.cos(yaw);
   eye.x+=(length*1.85+.06)*Math.sin(yaw);eye.y+=length*.32;
  }
  return true;
 }
}
