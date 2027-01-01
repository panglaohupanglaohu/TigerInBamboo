import * as T from 'three';
import {span} from './parisHills.js';

// The local tangent plane is a camera reference only. Project every mesh
// vertex onto the same sphere used by parisCity.point; do not fit a disc
// around the railway or slide the districts away from their real sites.
export function parisWorkshop(city,site){
 const {point,chart,R}=city;
 const up=point(0,0).normalize();
 const axis=point(1,0).projectOnPlane(up).normalize();
 const scale=site.scale*span;
 const frame=new T.Matrix4().makeBasis(axis,up,axis.clone().cross(up))
   .scale(new T.Vector3(scale,scale,scale)).setPosition(point(0,0));
 const inv=frame.clone().invert();
 const project=(x,h,z)=>point(x*site.scale,-z*site.scale,h*2);
 function bend(mesh){
   const g=mesh.geometry,p=g.attributes.position;
   for(let i=0;i<p.count;i++){
     const v=project(p.getX(i),p.getY(i),p.getZ(i)).applyMatrix4(inv);
     p.setXYZ(i,v.x,v.y,v.z);
   }
   p.needsUpdate=true;
   if(g.attributes.normal)g.computeVertexNormals();
   g.computeBoundingBox();g.computeBoundingSphere();
 }
 function local(p,out){
   const [x,z]=chart(p);
   return out.set(x/site.scale,0,-z/site.scale);
 }
 return {R,up,scale,frame,project,bend,local,city};
}
