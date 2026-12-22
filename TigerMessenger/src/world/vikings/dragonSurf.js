import {riderScale} from './dragonJourney.js';
import * as T from 'three';
import {createDragonCavalry,animateDragonCavalry} from './dragonSoldier.js?v=cav-r1';
import {dragonBannerTexture} from './dragonBanner.js';
import {officialOceanLevelAt} from '../waterV8/officialOcean.js';

const V=T.Vector3, up=new V(0,1,0);
export const ranks=['pike','foot','foot','bow','bow','pike','pike','foot','foot','bow','bow','foot','foot','pike','pike','bow','bow','pike'];
import {wedge as slot} from './dragonRoutes.js';
export {slot};
function frame(dir,forward){
  const right=dir.clone().cross(forward).normalize();
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right,dir,right.clone().cross(dir)));
}

export function createSurf(scene){
  const group=new T.Group();group.name='dragon-wave-riders';scene.add(group);
  const riders=ranks.map((role,i)=>{
    const r=createDragonCavalry(i===0?"standard":role); r.scale.setScalar(1.36*riderScale);
    r.userData.cavalry.horse.userData.horse.phase=i*2.399;
    group.add(r);return r;
  });
  const staff=new T.Mesh(new T.CylinderGeometry(.053,.078,6.6,9),new T.MeshStandardMaterial({color:0x682914}));
  staff.position.set(.63,4.2,0);group.add(staff);
  const tip=new T.Mesh(new T.OctahedronGeometry(.18),new T.MeshStandardMaterial({color:0xffce54}));
  tip.scale.y=2;for(const m of [staff,tip])m.scale.multiplyScalar(riderScale);group.add(tip);
  const fabric=new T.PlaneGeometry(4.6,2.3,32,8);
  const flag=new T.Mesh(fabric,new T.MeshBasicMaterial({map:dragonBannerTexture(),side:T.DoubleSide,alphaTest:.45}));
  flag.scale.setScalar(riderScale);flag.frustumCulled=false;group.add(flag);
  const count=6400, foam=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xedffff}),count);
  foam.frustumCulled=false;group.add(foam);
  // Two torn foam sheets per horse, curved away from the forefeet.
  const strips=42,verts=4*(strips+1),geo=new T.BufferGeometry(),indices=[];
  const xyz=new T.BufferAttribute(new Float32Array(18*2*verts*3),3);
  const colors=new T.BufferAttribute(new Float32Array(xyz.count*4),4);
  for(let j=0;j<xyz.count;j+=4){
    colors.setXYZW(j,.21,.69,.76,.12);colors.setXYZW(j+1,.65,.96,1,.83);
    colors.setXYZW(j+2,.95,1,1,.93);colors.setXYZW(j+3,1,1,1,.03);
    if((j+4)%verts)for(let i=j;i<j+3;i++)indices.push(i,i+4,i+1,i+1,i+4,i+5);
  }
  geo.setAttribute('position',xyz);geo.setAttribute('color',colors);geo.setIndex(indices);
  const wakes=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false}));
  wakes.frustumCulled=false;group.add(wakes);
  const local=new V();
  function spray(r,i,phase,drive){
    for(let side=0;side<2;side++)for(let j=0;j<=strips;j++){
      const t=j/strips,s=side?1:-1;
      const pulse=.5+.5*Math.sin(phase+side*2-13*t);
      const height=drive*Math.sin(Math.PI*t**.62)**1.6*(.68+.87*pulse)*(.88+.24*Math.sin(83*t+i+time*14)+.21*Math.cos(124*t+time*9+side));
      for(let k=0;k<4;k++){
        const u=[0,.46,.84,1.12][k];
        local.set(s*(.14+t*(1.72+.19*Math.sin(17*t+phase))+u*(.34+height*.55)),.07+u*height,1.55-6.7*t-u*.28).multiplyScalar(riderScale).applyQuaternion(r.quaternion).add(r.position);
        xyz.setXYZ((i*2+side)*verts+j*4+k,local.x,local.y,local.z);
      }
    }
  }
  const particles=[],dummy=new T.Object3D();
  let seq=0,time=0;
  const rand=()=>((seq=(Math.imul(seq,1664525)+1013904223)>>>0)/4294967296);
  function splash(p,q,radius){
    const normal=p.clone().normalize();
    p.copy(normal).multiplyScalar((radius??160+officialOceanLevelAt(normal))+.055);

    for(let i=0;i<18;i++){
      const v=new V((rand()-.5)*8,1.8+rand()*5.4,1.8-rand()*4.6).applyQuaternion(q);
      particles.push({p,v,normal,t:time,size:.018+rand()**2*.063});
    }
  }
  function update(dt,point,z,drive=1,yaw=0){
    time+=dt;
    riders.forEach((r,i)=>{
      const [x,d]=(point.slot??slot)(i,z,yaw/Math.PI),dir=point(x,z+d);
      r.position.copy(dir).multiplyScalar((point.radius??160+officialOceanLevelAt(dir))-.04);
      r.quaternion.copy(frame(dir,point(x,z+d+.5).sub(dir)));
      if(yaw)r.rotateY(yaw);
      const h=r.userData.cavalry.horse.userData.horse,old=h.phase;
      animateDragonCavalry(r,drive,dt,time);
      spray(r,i,h.phase,drive);
      if(dt>0&&drive>.3)for(const s of [-1,1])for(let j=0;j<Math.min(5,Math.ceil(dt*110));j++){
        const p=new V((.22+rand()*.4)*s,.08,1.12-rand()*1.5).multiplyScalar(riderScale).applyQuaternion(r.quaternion).add(r.position);
        const v=new V(s*(1.4+rand()*4.2),2+rand()*5.9,1+rand()*4).multiplyScalar(drive).applyQuaternion(r.quaternion);
        particles.push({p,v,normal:dir,t:time,size:.018+rand()*.06});
      }
      r.updateMatrixWorld(true);
      for(const [leg,offset] of [0,.08,.26,.34].entries()){
        if(Math.floor(old/(2*Math.PI)+offset)!==Math.floor(h.phase/(2*Math.PI)+offset))
          splash(h.knees[leg].localToWorld(new V(0,-.7,.1)),r.quaternion.clone(),point.radius);
      }
    });
    xyz.needsUpdate=true;
    const lead=riders[yaw>Math.PI/2?17:0],q=lead.quaternion;
    group.userData.lead=lead===riders[0]?0:17;
    for(const [mesh,h] of [[staff,4.2],[tip,7.63],[flag,6.14]]){
      mesh.position.set(.67,h+.07*Math.sin(time*13),0).multiplyScalar(riderScale).applyQuaternion(q).add(lead.position);
      mesh.quaternion.copy(q);
    }
    const {uv,position}=fabric.attributes;
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i),v=uv.getY(i),a=9*u-time*7+v*.6;
      position.setXYZ(i,u*3.95,2.82*(v-.5)+u*(.16*Math.sin(a)-.16),u*(-2.6+.42*Math.cos(a)));
    }
    position.needsUpdate=true;
    while(particles.length&&time-particles[0].t>.64)particles.shift();
    let n=0;
    for(const s of particles){
      const t=time-s.t;
      dummy.position.copy(s.p).addScaledVector(s.v,t).addScaledVector(s.normal,-7*t*t);
      if(dummy.position.lengthSq()<s.p.lengthSq()||n>=count)continue;
      dummy.scale.set(.86,1.32+Math.abs(s.v.dot(s.normal)-14*t)*.38,.86).multiplyScalar(s.size*(1-t/.78));
      dummy.quaternion.setFromUnitVectors(up,local.copy(s.v).addScaledVector(s.normal,-14*t).normalize());dummy.updateMatrix();foam.setMatrixAt(n++,dummy.matrix);
    }
    foam.count=n;foam.instanceMatrix.needsUpdate=true;
  }
  return {group,riders,flag,foam,update,reset(){particles.length=0;},dispose(){
    group.removeFromParent();flag.material.map.dispose();
    for(const m of [staff,tip,flag,foam,wakes]){m.geometry.dispose();m.material.dispose();m.dispose?.();}
  }};
}

// Track the formation centre. Use the course tangent even while the horses
// turn, so a reversal never swings the entire camera through the hillside.
export function followSurf(surf,point,distance,cam,dt,opts){
 const near=opts.mode==='dragon',lead=surf.riders[surf.group?.userData.lead??0];
 const centre=near?lead.position.clone():surf.riders.reduce((sum,r)=>sum.add(r.position),new V()).multiplyScalar(1/surf.riders.length);
 const up=centre.clone().normalize(),at=centre.addScaledVector(up,near?2:1);
 const front=point(0,distance+.5).sub(point(0,distance)).normalize().applyAxisAngle(up,opts.yaw);
 const half=Math.atan(Math.tan(cam.fov*Math.PI/360)*Math.min(1,cam.aspect));
 const radius=(near?10:Math.max(31,(point.compact?16:25)/Math.sin(half)))*opts.zoom*(opts.mode==='overview'?1.2:1);
 const eye=p=>at.clone().addScaledVector(up,radius*Math.sin(p)).addScaledVector(front,radius*Math.cos(p));
 const state=surf.camera??={timer:0,lift:0};
 state.timer-=dt;
 if(opts.sight&&(state.timer<=0||state.course!==point)){
  const ignore=m=>{for(let o=m;o;o=o.parent)if(o===surf.group)return true;return false;};
  let best=Infinity;
  for(const pitch of [opts.pitch,Math.max(opts.pitch,1),Math.max(opts.pitch,1.4)]){
   const pos=eye(pitch);
   const count=(near?[0]:[0,15,16,17]).filter(i=>opts.sight(surf.riders[i].position.clone().addScaledVector(up,1.4),pos,ignore)!=null).length;
   if(count<best){best=count;state.goal=pitch-opts.pitch;}
   if(!best)break;
  }
  if(state.course!==point||state.goal>state.lift)state.lift=state.goal;
  state.course=point;state.timer=.25;
 }
 state.lift+=((state.goal||0)-state.lift)*(1-Math.exp(-dt*4));
 cam.up.copy(up);cam.position.copy(eye(Math.min(1.43,opts.pitch+state.lift)));
 cam.lookAt(at);cam.updateMatrixWorld(true);return true;
}
