import * as T from "three";import fs from "fs";import {seatCity} from '../../../src/world/apostleCity.js';
import {parisCity} from '../../../src/world/parisCity.js';
let d=JSON.parse(fs.readFileSync("paris-data.json"));let V=a=>new T.Vector3(...a),r=i=>V(d.rail[i].slice(1)),Y=r(42).normalize(),Z=Y.clone().cross(r(43).sub(r(41))).normalize(),X=Z.clone().cross(Y);
console.log(d.points.map(V).filter(p=>p.distanceTo(r(42))<78).map(p=>[160*p.dot(X)/p.dot(Y),160*p.dot(Z)/p.dot(Y),p.length()-160].map(Math.round)).filter((p,i)=>i%6===0))
