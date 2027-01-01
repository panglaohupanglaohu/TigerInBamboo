import * as T from "three";import fs from "fs";import {seatCity} from '../../../src/world/apostleCity.js';
import {parisCity} from '../../../src/world/parisCity.js';
let d=JSON.parse(fs.readFileSync("paris-data.json"));let V=a=>new T.Vector3(...a),r=i=>V(d.rail[i].slice(1)),Y=r(42).normalize(),Z=Y.clone().cross(r(43).sub(r(41))).normalize(),X=Z.clone().cross(Y);
const parent=new T.Group(),states=[];
for(const [id,s,b] of [['back-left',-48,-36],['back-right',26,-42],['front-left',-52,36],['front-right',56,38],['bay-1',-14,39],['bay-2',12,36]]){
const i=42+s/2,p=r(i),lat=p.clone().cross(r(i+1).sub(r(i-1))).normalize(),water=p.addScaledVector(lat,b).setLength(160.36),y=water.clone().normalize(),x=lat.addScaledVector(y,-lat.dot(y)).normalize(),z=x.clone().cross(y);
states.push(seatCity({id,buildingScale:1.13,parent,parentInv:new T.Matrix4(),frame:new T.Matrix4().makeBasis(x,y,z).setPosition(water).multiply(new T.Matrix4().makeRotationY(id==="back-right"?Math.PI/2:0)),water,Y:y,Rw:160.36,blockedAt:()=>false,rockMat:new T.MeshStandardMaterial(),hoverMat:new T.MeshBasicMaterial()}))
}
const qa=parisCity({parent,states,origin:r(42),tangent:X,railPoints:d.points.map(V),protectedBoxes:[],plazaMargin:()=>Infinity,waterAt:p=>p.clone().setLength(160.36)});
console.log(qa.report)
const rail=d.points.map(V).filter(p=>p.distanceTo(r(42))<100)
for(const mesh of qa.root.children){
 const a=mesh.geometry.attributes.position,pt=new T.Vector3();
 let min=100,where;
 for(let i=0;i<a.count;i++){
  pt.fromBufferAttribute(a,i);
  if(pt.length()<163)continue;
  for(const q of rail){
   const dd=pt.distanceToSquared(q);
   if(dd<min){min=dd;where=[X,Z].map(v=>Math.round(160*pt.dot(v)/pt.dot(Y)))}
  }
 }
 console.log(mesh.name,Math.sqrt(min).toFixed(2),where)
}
for(const {id,name,a,b} of qa.report.landmarks){
 const st=states.find(s=>s.id===id);
 const distances=st.world.cells.filter(c=>st.world.top(c)>1).map(c=>{
  const p=st.group.localToWorld(new T.Vector3(c.cx,0,c.cz));return Math.hypot(160*p.dot(X)/p.dot(Y)-a,160*p.dot(Z)/p.dot(Y)-b)
 });
 console.log(name,Math.min(...distances).toFixed(2))
}
const st=states[1],all=st.world.cells.filter(c=>st.world.top(c)).map(c=>st.group.localToWorld(new T.Vector3(c.cx,0,c.cz)));
console.log('fan',...[X,Z].map(v=>{let a=all.map(p=>160*p.dot(v)/p.dot(Y));return[Math.min(...a),Math.max(...a)]}),Math.min(...all.map(p=>Math.min(...rail.map(q=>q.distanceTo(p))))))
const {default:assert}=await import('node:assert/strict')
assert.equal(qa.report.landmarks.filter(m=>m.connected).length,6)
assert(qa.report.railVertexDistance>4)
assert(Math.abs(qa.support(qa.landing)-161.415)<1e-6)
const f=states[1],axis=f.group.localToWorld(new T.Vector3(1,0,0)).sub(f.group.localToWorld(new T.Vector3())).normalize();
console.log('fan axis',axis.dot(Z))
