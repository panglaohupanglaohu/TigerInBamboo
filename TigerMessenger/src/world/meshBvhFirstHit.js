import * as THREE from 'three';
import { MeshBVH } from '../../vendor/jsm/libs/three-mesh-bvh.module.js';

// Large static meshes get a lazily built indirect BVH (geometry untouched), shared across
// callers. Returns the same closest hit as raycaster.intersectObject(mesh,false)[0], bit for bit;
// anything it can't mirror exactly (instanced, skinned, morphs, multi-material, custom drawRange) falls back.
const meshBvhs=new WeakMap(),_bvhInverse=new THREE.Matrix4(),_bvhRay=new THREE.Ray();
export function meshFirstHit(raycaster,mesh,minIndexCount=1536){
  const g=mesh.geometry,material=mesh.material,position=g.attributes.position,index=g.index;
  if(mesh.isInstancedMesh||mesh.isSkinnedMesh||!material||Array.isArray(material)||g.morphAttributes?.position||position.isInterleavedBufferAttribute||
    g.drawRange.start!==0||g.drawRange.count!==Infinity||(index?index.count:position.count)<minIndexCount)return raycaster.intersectObject(mesh,false)[0];
  if(!mesh.layers.test(raycaster.layers))return undefined;
  let entry=meshBvhs.get(g);
  if(!entry||entry.position!==position||entry.index!==index||entry.pv!==position.version||entry.iv!==index?.version){
    entry={bvh:new MeshBVH(g,{indirect:true}),position,index,pv:position.version,iv:index?.version};meshBvhs.set(g,entry);
  }
  _bvhInverse.copy(mesh.matrixWorld).invert();_bvhRay.copy(raycaster.ray).applyMatrix4(_bvhInverse);
  // Pick by world distance, ties by triangle index: the order Mesh.raycast's stable sort yields.
  let best;for(const hit of entry.bvh.raycast(_bvhRay,material)){
    hit.point.applyMatrix4(mesh.matrixWorld);hit.distance=raycaster.ray.origin.distanceTo(hit.point);
    if(hit.distance<raycaster.near||hit.distance>raycaster.far)continue;
    if(!best||hit.distance<best.distance||hit.distance===best.distance&&hit.faceIndex<best.faceIndex)best=hit;
  }
  if(best)best.object=mesh;
  return best;
}
