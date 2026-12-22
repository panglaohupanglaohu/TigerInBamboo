import {oldPine} from "./oldPine.js";
import * as T from "../../assets/vendor/three/three.module.js";
import {groundHeight,makeRandom} from "../environment.js";
import {oldPlum} from "./oldPlum.js";
import {joint} from "./model.js";

const wood=new T.MeshStandardMaterial({vertexColors:true,roughness:1});
export const barkMat=wood.clone();
barkMat.onBeforeCompile=shader=>{
 shader.vertexShader="varying vec3 barkPos;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n barkPos=position;");
 shader.fragmentShader=`
 varying vec3 barkPos;
 float hashB(vec3 p){p=fract(p*.1031);p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
 float fleck(vec3 p){
   vec3 b=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   vec2 o=vec2(1,0);
   return mix(mix(mix(hashB(b),hashB(b+o.xyy),f.x),mix(hashB(b+o.yxy),hashB(b+o.xxy),f.x),f.y),
     mix(mix(hashB(b+o.yyx),hashB(b+o.xyx),f.x),mix(hashB(b+o.yxx),hashB(b+1.),f.x),f.y),f.z);
 }\n`+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
 vec3 a=barkPos*vec3(81.,190.,113.);
 float grain=fleck(a)+.48*fleck(a*3.7);
 diffuseColor.rgb*=.44+grain*1.1;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.095,.099,.092),smoothstep(.72,.83,fleck(barkPos*52.)+.12*grain));`);
};
// Both reference silhouettes face the stream. Position by the foot of the
// trunk, not its bounding-box centre, so scaling does not displace the roots.
export function riverTree(parent,pine,foot,yaw,height){
 const root=joint(parent);
 root.name=pine?'苍松':'老梅';
 root.rotation.y=yaw;
 root.scale.setScalar(height/4.1);
 const offset=new T.Vector3(pine?1.36:-.77*(.91+makeRandom(7201)()*.22),0,pine?0:-.15)
   .multiplyScalar(root.scale.x).applyQuaternion(root.quaternion);
 root.position.copy(foot).sub(offset);
 root.position.y=groundHeight(foot.x,foot.z);
 const patch=pine?oldPine(root,1):oldPlum(root,0,barkMat);
 root.userData.foot=foot.clone().setY(root.position.y);
 return patch;
}
