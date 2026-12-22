import {buildScroll} from "./aviary/scroll.js";
import * as T from "../assets/vendor/three/three.module.js";
import {groundHeight} from "./environment.js";
import {register} from "../assets/baiqin/register.js";
import {types,buildBird,joint} from "./aviary/model.js";
import {bird} from "./aviary/legacy.js";
const CRANE_GONGBI = true;

export class SongBirds {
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
    const {home,away,forage,onStone}=this.scroll.sites.get(id);
    b.root.scale.multiplyScalar(1.55*(.95+.10*((i*31)%17)/16));
    b.root.userData={id,type,source:[x,y],pose,revision};
    if(!distant.has(type)){
      const proxy=new T.Mesh(new T.SphereGeometry(1,7,5),new T.MeshLambertMaterial({color:'#'+types[type][1].slice(0,6)}));
      proxy.scale.set(.27,.29,.64);proxy.position.y=.54;proxy.rotation.x=-.29;distant.set(type,proxy);
    }
    b.proxy=distant.get(type).clone();b.root.add(b.proxy);b.proxy.visible=false;
    return Object.assign(b,{id,type,home,away,pose,forage,onStone:!!onStone,phase:i*2.399,travel:0,angle:this.scroll.yaw+(i%2?1:-1)*(1.12+.32*Math.sin(i))});
  });
  // Keep earlier species available outside the painting register.
  for(let i=0;i<3;i++){
    const b=bird(habitat,i?4:3);
    this.flock.push({...b,phase:i-1,id:i?'crane'+i:'quail'});
  }
  const priority=['BQ065','BQ011','BQ013','BQ004','BQ062','BQ019','BQ054','BQ002','BQ017','BQ018','BQ041','BQ045','BQ048'];
  this.views=[...new Set([...priority,...this.flock.map(b=>b.id)])].map(id=>this.flock.find(b=>b.id===id));
  this.update(0);
 }
 update(dt,tiger,cub,camera){
  this.time+=dt;
  for(const b of this.flock){
    const {root,head,wings,home,phase,pose}=b,pos=root.position,t=this.time+phase;
    if(!home){
      if(b.k===4){
        if(CRANE_GONGBI){
          const hi=phase>0.5?1:0;
          const R=hi?14.6:12.4, speed=hi?.112:.138, baseY=hi?13.4:11.2;
          const a=this.time*speed+phase*1.7+hi*2.4;
          const glide=Math.max(0,Math.sin(t*.38+phase*2.3+hi*1.2));
          const gliding=glide>.55;
          pos.set(2+R*Math.sin(a),baseY+Math.sin(t*.75+hi*2)*.3+(gliding?Math.sin(t*1.15+hi)*.28:0),-2+R*.85*Math.cos(a));
          root.rotation.y=Math.atan2(R*Math.cos(a),-R*.85*Math.sin(a));
          root.rotation.z=gliding?.06*Math.sin(t*1.15+hi):0;
          wings.forEach((w,j)=>{
            const s=j?1:-1;
            w.scale.x=1.74;
            if(gliding){
              w.rotation.z=s*.14;
              if(w.userData.elbow)w.userData.elbow.rotation.z=s*.08;
              if(w.userData.wrist)w.userData.wrist.rotation.z=s*.06;
            }else{
              const flap=Math.sin(t*4.1+phase*1.3+hi*.8);
              w.rotation.z=s*flap*.47;
              if(w.userData.elbow)w.userData.elbow.rotation.z=s*Math.sin(t*4.1+phase*1.3-.6)*.34;
              if(w.userData.wrist)w.userData.wrist.rotation.z=s*Math.sin(t*4.1+phase*1.3-1.15)*.28;
            }
          });
        }else{
          const a=this.time*.135+phase*.092;
          pos.set(2+13*Math.sin(a),11.5+phase*.65+Math.sin(t*.75)*.38,-2+11*Math.cos(a)+phase*1.4);
          root.rotation.y=Math.atan2(13*Math.cos(a),-11*Math.sin(a));
          wings.forEach((w,j)=>{w.scale.x=1.74;w.rotation.z=(j?1:-1)*Math.sin(t*4.1)*.47});
        }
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
    const danger=[tiger,cub].some(p=>p&&Math.hypot(home.x-p.x,home.z-p.z)<(b.forage?3.2:2.25));
    if(danger)b.until=this.time+5+Math.sin(phase);
    const flee=this.time<b.until;
    b.travel=T.MathUtils.clamp(b.travel+(flee?dt:-dt)/(1.1+.16*Math.sin(phase)),0,1);
    const u=b.travel,flight=Math.min(1,u*10,(1-u)*10);
    pos.lerpVectors(home,b.away,u);pos.y+=Math.sin(Math.PI*u)*1.29;
    const far=!!camera && camera.position.distanceToSquared(pos)>3600;
    if(b.proxy.visible!==!!far){
      for(const child of root.children)child.visible=!far;
      b.proxy.visible=!!far;
    }
    root.rotation.y=flight?Math.atan2(b.away.x-home.x,b.away.z-home.z)+(flee?0:Math.PI):b.angle;
    if(far&&!b.forage)continue;
    const beat=t*(b.type==='dove'?26:43);
    const pulse=Math.max(0,Math.sin(t*2.8))**5;
    const feeding=b.forage&&!u;
    if(feeding){
      const hop=Math.max(0,Math.sin(t*3.1));
      pos.x+=.083*Math.sin(t*.76);pos.z+=.054*Math.cos(t*.91);
      pos.y=home.y+groundHeight(pos.x,pos.z)-groundHeight(home.x,home.z)+.017*hop**4;
    }
    const preen=pose==='preen'?Math.max(0,Math.sin(t*.83)):0;
    b.chest.rotation.x=flight?.28:feeding?pulse*1.1:pose==='probe'?.62+.31*pulse:-.09+.07*Math.sin(t*1.53);
    head.rotation.y=flight?0:preen*2.23+.42*Math.sin(t*1.9+Math.sin(t*2.9));
    head.rotation.x=pose==='call'?-.39*pulse:.17*Math.sin(t*2)+preen*.38;
    for(const {pivot,fold,tip,s} of wings){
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
   look.y+=.33;eye.set(look.x+Math.cos(b.root.rotation.y)*5,look.y+1.85,look.z-Math.sin(b.root.rotation.y)*5);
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
