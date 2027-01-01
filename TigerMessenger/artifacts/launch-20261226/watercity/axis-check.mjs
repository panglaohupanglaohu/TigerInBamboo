import * as T from "three";import fs from "fs";import {seatCity} from '../../../src/world/apostleCity.js';
import {parisCity} from '../../../src/world/parisCity.js';
let d=JSON.parse(fs.readFileSync("paris-data.json"));let V=a=>new T.Vector3(...a),r=i=>V(d.rail[i].slice(1)),Y=r(42).normalize(),Z=Y.clone().cross(r(43).sub(r(41))).normalize(),X=Z.clone().cross(Y);
const parent=new T.Group(),states=[];
for(const [id,s,b] of [['back-left',-48,-36],['back-right',26,-42],['front-left',-52,36],['front-right',56,38],['bay-1',-14,39],['bay-2',12,36]]){
const i=42+s/2,p=r(i),lat=p.clone().cross(r(i+1).sub(r(i-1))).normalize(),water=p.addScaledVector(lat,b).setLength(160.36),y=water.clone().normalize(),x=lat.addScaledVector(y,-lat.dot(y)).normalize(),z=x.clone().cross(y);
states.push(seatCity({id,buildingScale:1.13,parent,parentInv:new T.Matrix4(),frame:new T.Matrix4().makeBasis(x,y,z).setPosition(water).multiply(new T.Matrix4().makeRotationY(id==="back-right"?Math.PI/2:0)),water,Y:y,Rw:160.36,blockedAt:()=>false,rockMat:new T.MeshStandardMaterial(),hoverMat:new T.MeshBasicMaterial()}))
}
const qa=parisCity({parent,states,origin:r(42),tangent:X,railPoints:d.points.map(V),protectedBoxes:[],plazaMargin:()=>Infinity,waterAt:p=>p.clone().setLength(160.36)});
for(const id of ['paris-star','paris-quays','paris-louvre']){
const st=seatCity({id,parent,parentInv:new T.Matrix4(),...qa.siteFor(id),rockMat:new T.MeshStandardMaterial(),hoverMat:new T.MeshBasicMaterial()});
console.log(st.summary);
const {default:assert}=await import('node:assert/strict');
for(const c of st.world.cells)if(!st.maxLevelAt(c))console.log('drop',id,Math.round(c.cx*1.36),Math.round(-c.cz*1.36));
if(id==='paris-star'){
 const before=st.world.snapshot();
 st.reload(fs.readFileSync('radial/editor-save.json','utf8'));
 const ids=new Set([...st.world.finishes].map(([k,v])=>{assert.equal(v.id,'jiangnan');return k.split(':')[0]}));
 assert.equal(ids.size,1);
 for(const c of st.world.cells)if(!ids.has(String(c.id))){
   assert.equal(st.world.solid[c.id],before.solid[c.id]);assert.equal(st.world.color[c.id],before.color[c.id]);
 }
 console.log('Game reload, local replacement only',...ids);
}
 fs.writeFileSync("axis/"+id+".json",JSON.stringify(st.world.cells.filter(c=>st.maxLevelAt(c)===0).map(c=>c.id)));
}
