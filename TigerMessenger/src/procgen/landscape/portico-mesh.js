import {eaves} from './eaves.js';
export function timberMesh(T, parts) {
  if(parts.some(p=>p.round)){
    const frame=new T.Group(),round=parts.filter(p=>p.round);
    const posts=new T.InstancedMesh(new T.CylinderGeometry(.5,.5,1,16),new T.MeshLambertMaterial(),round.length);
    posts.name='yingzao-columns';
    round.forEach(({a,b,width,color},i)=>{
      posts.setMatrixAt(i,new T.Matrix4().makeScale(width,b[1]-a[1],width).setPosition(a[0],(a[1]+b[1])/2,a[2]));
      posts.setColorAt(i,new T.Color(color));
    });
    return frame.add(posts,timberMesh(T,parts.filter(p=>!p.round)));
  }
  const up = new T.Vector3(0, 1, 0), n = parts.length;
  const im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial(), n);
  const m4 = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color();
  for (let i = 0; i < n; i++) {
    const p = parts[i], a = new T.Vector3(...p.a), b = new T.Vector3(...p.b);
    const d = b.clone().sub(a), L = d.length(), w = p.width || 0.15;
    if (Math.abs(d.x) < 1e-6 && Math.abs(d.z) < 1e-6) d.set(0, 1, 0); else d.normalize();
    q.setFromUnitVectors(up, d);
    m4.compose(a.clone().add(b).multiplyScalar(0.5), q, new T.Vector3(w, p.depth?L:L+w*.05, p.depth??w));
    im.setMatrixAt(i, m4); im.setColorAt(i, c.set(p.color));
  }
  im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
  return im;
}

export function porticoMesh(T, {parts,roof}, style, ink) {
  const G = new T.Group(), up = new T.Vector3(0, 1, 0);
  const m4 = new T.Matrix4(), q = new T.Quaternion();
  G.add(timberMesh(T, parts));
  const R = roof.length, C = 17, v = (r, cl) => new T.Vector3(...roof[r][cl]);
  const pos = [], idx = [];
  for (let r = 0; r < R; r++) for (let cl = 0; cl < C; cl++) {
    const i = r * C + cl; pos.push(v(r, cl).x, v(r, cl).y, v(r, cl).z);
    if (r < R - 1 && cl < C - 1) { const j = i + C; idx.push(i, i + 1, j, i + 1, j + 1, j); }
  }
  const rg = new T.BufferGeometry();
  rg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  rg.setIndex(idx); rg.computeVertexNormals();
  G.add(new T.Mesh(rg, new T.MeshLambertMaterial({ color: ink?.tile ?? (style === 'east' ? 0x515c5d : 0xb84c2c), side: T.DoubleSide })));
  const wp = [], wc = ink?.rib ?? (style === 'east' ? 0x384344 : 0x8a3520);
  for (let r = 0; r < R; r++) {
    for (let cl = 0; cl < C - 1; cl++) {
      const a = v(r, cl), b = v(r, cl + 1), d = b.clone().sub(a), L = d.length();
      if (L < 1e-6) continue; d.normalize();
      q.setFromUnitVectors(up, d);
      m4.compose(a.clone().add(b).multiplyScalar(0.5), q, new T.Vector3(0.04, L + 0.02, 0.04));
      wp.push(m4.clone());
    }
  }
  const rim = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ color: wc }), wp.length);
  wp.forEach((mat, i) => rim.setMatrixAt(i, mat));
  rim.instanceMatrix.needsUpdate = true; G.add(rim);
  const sp = [];
  wp.length = 0;
  for (let r = 0; r < R; r++) sp.push(v(r, 8));
  for (let i = 0; i < sp.length - 1; i++) {
    const d = sp[i + 1].clone().sub(sp[i]), L = d.length();
    if (L < 1e-6) continue; d.normalize();
    q.setFromUnitVectors(up, d);
    m4.compose(sp[i].clone().add(sp[i + 1]).multiplyScalar(0.5), q, new T.Vector3(0.1, L + 0.05, 0.1));
    wp.push(m4.clone());
  }
  for (const cl of [0, 16]) {
    for (let r = 0; r < R - 1; r++) {
      const a = v(r, cl), b = v(r + 1, cl);
      const d = b.clone().sub(a), L = d.length();
      if (L < 1e-6) continue; d.normalize();
      q.setFromUnitVectors(up, d);
      m4.compose(a.clone().add(b).multiplyScalar(0.5), q, new T.Vector3(0.1, L + 0.05, 0.1));
      wp.push(m4.clone());
    }
  }
  const rm = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ color: ink?.edge ?? (style === 'east' ? 0x162a2e : 0x6b2218) }), wp.length);
  wp.forEach((mat, i) => rm.setMatrixAt(i, mat));
  rm.instanceMatrix.needsUpdate = true; G.add(rm);
  if (style === 'east') eaves(T,G,roof,ink);
  return G;
}
