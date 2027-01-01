import * as T from '../../../../frontend/assets/vendor/three/three.module.js';
import assert from 'node:assert/strict';
for(let i=0;i<360;i++){
 const yaw=i*Math.PI/180, q=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,yaw));
 const toe=new T.Vector3(0,-1,0).applyQuaternion(q);
 assert(toe.distanceTo(new T.Vector3(Math.sin(yaw),0,Math.cos(yaw)))<1e-10);
 const pt=new T.Vector3(.2,.6,0).applyQuaternion(q),s=Math.sin(yaw),c=Math.cos(yaw);
 assert(Math.abs(pt.x-(c*.2-s*.6))<1e-10&&Math.abs(pt.z-(-s*.2-c*.6))<1e-10);
}
console.log('360 yaw checks OK');
