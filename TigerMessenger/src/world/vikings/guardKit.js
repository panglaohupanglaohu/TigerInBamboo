import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Three coloured batches retain the battle renderer's head pose and team tints.
export function guardKit(){
 const steel=0x909ca9, dark=0x392d32, brass=0xeac076, leather=0x704437;
 const box=(w,h,d)=>new T.BoxGeometry(w,h,d);
 const band=(a,b,h)=>new T.CylinderGeometry(a,b,h,12);
 const bead=(r)=>new T.SphereGeometry(r,10,6);
 const disc=(r,d)=>new T.CylinderGeometry(r,r,d,16).rotateX(Math.PI/2);
 const pieces=[];
 function add(g,x,y,z,tint=0xffffff){
   const n=g.attributes.position.count,c=new T.Color(tint),colors=new Float32Array(n*3);
   for(let i=0;i<n;i++)c.toArray(colors,i*3);
   g.setAttribute('color',new T.BufferAttribute(colors,3));
   pieces.push(g.translate(x,y,z));
 }
 function finish(){
   const merged=mergeGeometries(pieces);
   pieces.splice(0).forEach(g=>g.dispose());
   return merged;
 }
 for(const side of [-1,1]){
   add(box(.024,.037,.032),side*.017,.022,0,dark);
   add(box(.026,.015,.042),side*.017,.0075,.005,leather);
   add(band(.012,.011,.045).rotateZ(side*.22),side*.038,.087,.004);
   add(bead(.016),side*.033,.107,0,brass);
   add(bead(.011),side*.043,.066,.009,leather);
 }
 add(band(.030,.044,.045),0,.049,0);
 add(band(.034,.028,.049),0,.093,0);
 add(band(.033,.034,.011),0,.069,0,dark);
 add(box(.015,.012,.006),0,.069,.033,brass);
 add(band(.026,.036,.011),0,.116,0,brass);
 const body=finish();
 add(bead(.031),0,.139,0,0xf2bc91);
 add(band(.031,.016,.025),0,.122,.003,leather);
 add(new T.SphereGeometry(.036,12,5,0,Math.PI*2,0,Math.PI/2),0,.147,0,steel);
 add(band(.037,.038,.007),0,.148,0,brass);
 add(box(.006,.022,.005),0,.139,.032,steel);
 add(bead(.005),0,.182,0,brass);
 for(const side of [-1,1]){
   add(box(.005,.005,.005),side*.012,.14,.028,dark);
   add(box(.007,.024,.018),side*.03,.135,.009,steel);
 }
 const head=finish();
 add(disc(.042,.009),.011,.077,.049,dark);
 add(disc(.039,.01),.011,.077,.05);
 add(box(.006,.076,.002),.011,.077,.056,leather);
 add(box(.076,.006,.002),.011,.077,.056,leather);
 add(bead(.012),.011,.077,.057,brass);
 for(let i=0;i<8;i++)add(bead(.0026),.011+.035*Math.cos(i*Math.PI/4),.077+.035*Math.sin(i*Math.PI/4),.056,brass);
 return {body,head,shield:finish()};
}
