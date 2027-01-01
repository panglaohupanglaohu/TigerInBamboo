import * as T from 'three';
import {restorePlan} from '../vendor/apostle-cities.js';
import {seatCity} from './apostleCity.js';
import {planKey} from './planKey.js';

export function loadBuilderIsland({states,nearest,waterAt,railPoints,protectedBoxes,plazaMargin,...options}){
 const raw=localStorage.getItem(planKey);
 if(!raw)return;
 const town=restorePlan(JSON.parse(raw));
 const {world,grid}=town;
 const radius=21;
 town.S=radius/Math.max(...grid.verts.map(v=>Math.hypot(v.x,v.z)));
 const axis=nearest.curve.getPointAt(nearest.u).normalize();
 const east=nearest.curve.getTangentAt(nearest.u).projectOnPlane(axis).normalize();
 const north=axis.clone().cross(east);
 // Keep the full editable footprint clear, including cells still under water.
 for(const offset of [138,164,194])for(const side of [-1,1])for(const dx of [-25,25,-70,70]){
   const dir=axis.clone().multiplyScalar(160).addScaledVector(north,side*offset).addScaledVector(east,dx).normalize();
   const water=waterAt(dir);
   if(!water||plazaMargin(dir)<radius+6||states.some(s=>s.center.distanceTo(water)<s.r+radius+4)||
     railPoints.some(p=>p.distanceTo(water)<radius+10)||protectedBoxes.some(e=>e.box.distanceToPoint(water)<radius+4))continue;
   const Y=water.clone().normalize(),X=east.clone().projectOnPlane(Y).normalize(),Z=X.clone().cross(Y);
   const frame=new T.Matrix4().makeBasis(X,Y,Z).setPosition(water);
   const st=seatCity({...options,town,id:'builder',frame,Y,water,Rw:water.length(),blockedAt:()=>false});
   const cells=world.cells.filter(c=>world.top(c));
   const floor=c=>!world.river[c.id]&&(world.top(c)===world.ground(c)||world.top(c)===1);
   const score=c=>(floor(c)?1000:0)+c.cz-Math.abs(c.cx)*.4;
   const c=cells.reduce((a,b)=>score(a)>score(b)?a:b);
   st.landing=st.group.localToWorld(new T.Vector3(c.cx,world.top(c)*st.L-st.bendU(c.cx,c.cz),c.cz));
   st.look=st.center.clone();
   if(st.look.distanceTo(st.landing)<1)st.look.addScaledVector(Z,-2);
   st.persist=()=>{localStorage.setItem(planKey,JSON.stringify(town.pack()));return true;};
   return st;
 }
 throw Error('十二门徒附近未找到空闲水面');
}
