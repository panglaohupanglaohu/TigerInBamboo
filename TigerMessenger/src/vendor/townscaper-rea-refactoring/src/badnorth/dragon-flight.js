// Dragon cavalry display only. Everything here uses the battle group's local axes.
import * as THREE from 'three';

const forward = new THREE.Vector3(0,0,1);
const tangent = new THREE.Vector3();
const segments = 24;

// The model origin is the tip, not the middle of the shaft.
export function dragonFlightGeometry() {
  const profile = [[0,-.16],[.008,-.16],[.004,-.128],[.004,-.04],[.016,-.04],[0,0]];
  return new THREE.LatheGeometry(profile.map(([r,z])=>new THREE.Vector2(r,z)),8)
    .rotateX(Math.PI/2);
}

export function flightTrail() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array((segments+1)*3),3)
    .setUsage(THREE.DynamicDrawUsage));
  return geometry;
}

export function drawDragonFlight(mesh, trail, elapsed, sample) {
  const p = trail.geometry.attributes.position;
  const end = sample(elapsed);
  mesh.position.set(end.x,end.y,end.z);
  // lookAt expects a world point. These coordinates are local to the rotated planet stage.
  tangent.fromArray(end.look).sub(mesh.position);
  if (tangent.lengthSq()>1e-12) mesh.quaternion.setFromUnitVectors(forward,tangent.normalize());
  for(let i=0;i<segments;i++){
    const q=sample(elapsed*i/segments);
    p.setXYZ(i,q.x,q.y,q.z);
  }
  p.setXYZ(segments,end.x,end.y,end.z);
  p.needsUpdate=true;
  return end;
}
