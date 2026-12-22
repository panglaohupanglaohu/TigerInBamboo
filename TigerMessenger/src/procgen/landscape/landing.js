import {deckPlots} from './bays.js';

export function landing(T, length, bed, drop=0, plots=deckPlots(0)) {
  const g = new T.Group(), pH = 0.3, pY = -pH / 2, dY = 0.005;
  g.name='timber-landing';
  const mW = new T.MeshLambertMaterial({ color: 0x927965 }), mD = new T.MeshLambertMaterial({ color: 0x796450 });
  const mP = new T.MeshLambertMaterial({ color: 0x5C4033 }), mR = new T.MeshLambertMaterial({ color: 0x6B5B3A });
  const I = (geo, mat, ps) => { const m = new T.InstancedMesh(geo, mat, ps.length), d = new T.Object3D(); ps.forEach((p, i) => { d.position.set(...p); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }); m.instanceMatrix.needsUpdate = true; return m; };
  const B = (w, h, d, x, y, z, m) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); };
  const dm = new T.Object3D();
  const occupied=new Set(plots.map(([x,z])=>`${x},${z}`));
  const boxes=[],piles=new Map(),wood=0x5c4033,red=0xa45034;
  function box(x,y,z,w,h,d,color){boxes.push([x,y,z,w,h,d,color]);}
  function rail(x,z,dx,dz){
    const n=Math.ceil(Math.hypot(dx,dz)/1.2)*4;
    for(const y of [-.22,.17,.77,1])
      box(x+dx/2,y,z+dz/2,Math.abs(dx)+.09,.085,Math.abs(dz)+.09,y===1||y<0?red:wood);
    for(let j=0;j<=n;j++){
      const u=x+dx*j/n,v=z+dz*j/n;
      if(j%4===0){
        box(u,.54,v,.13,1.08,.13,red);
        box(u,1.11,v,.17,.08,.17,0xd2a256);
      }else box(u,.47,v,.053,.6,.053,wood);
    }
  }
  for(const [i,j] of plots){
    const x=i*3,z=j*6,left=!occupied.has(`${i-1},${j}`),right=!occupied.has(`${i+1},${j}`);
    const a=x-1.5-(left?.42:0),b=x+1.5+(right?.42:0);
    box((a+b)/2,pY,z,b-a,pH,6,0x927965);
    for(let k=-2;k<=3;k++)box(x+k*.5,dY,z,.035,.01,5.96,0x796450);
    for(const s of [-1,1]){
      const axis=x+s*1.5,outer=s<0?left:right;
      if(s<0||right)box(axis,-.41,z,.26,.22,5.95,wood);
      box((a+b)/2,-.42,z+2*s,b-a,.24,.27,wood);
      for(const dz of [-2,2])piles.set(`${axis},${z+dz}`,[axis,z+dz]);
      if(outer){
        const u=axis+s*.29;
        rail(u,z-2.88,0,5.76);
        for(const dz of [-2.7,2.7])piles.set(`${u},${z+dz}`,[u,z+dz]);
      }
      if(occupied.has(`${i},${j+s}`))continue;
      const edge=z+s*2.88;
      if(i===0&&j===0&&s===1){
        if(left)rail(a+.13,edge,-1.15-a-.13,0);
        if(right)rail(1.15,edge,b-.13-1.15,0);
      }else rail(a,edge,b-a,0);
    }
  }
  const pileMesh=new T.InstancedMesh(new T.BoxGeometry(.30,1,.30),mP,piles.size);
  pileMesh.name='bearing-piles';
  let pi=0;
  for(const [x,z] of piles.values()){
    const bottom=bed(x,z),h=-pH-bottom;
    if(!Number.isFinite(h)||h<=0)throw Error('桩位与岸坡冲突');
    dm.position.set(x,bottom+h/2,z);dm.scale.set(1,h,1);dm.updateMatrix();
    pileMesh.setMatrixAt(pi++,dm.matrix);
  }
  const timber=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),boxes.length);
  const color=new T.Color();
  boxes.forEach(([x,y,z,w,h,d,c],i)=>{
    dm.position.set(x,y,z);dm.scale.set(w,h,d);dm.updateMatrix();
    timber.setMatrixAt(i,dm.matrix);timber.setColorAt(i,color.set(c));
  });
  timber.name='deck-and-rails';g.add(timber,pileMesh);
  B(2.4, pH, length - 3, 0, pY, 3 + (length - 3) / 2, mW);
  const bd = []; for (let z = 3.5; z < length; z += 0.5) bd.push([0, dY, z]);
  g.add(I(new T.BoxGeometry(2.2, 0.01, 0.04), mD, bd));
  const rp = []; for (let z = 3.5; z <= length; z += 1.5) { rp.push([-1.15, 0.5, z], [1.15, 0.5, z]); }
  g.add(I(new T.BoxGeometry(0.06, 1, 0.06), mR, rp));
  B(0.06, 0.06, length - 3, -1.15, 1, 3 + (length - 3) / 2, mR);
  B(0.06, 0.06, length - 3, 1.15, 1, 3 + (length - 3) / 2, mR);
  const pp = []; for (let z = 5; z < length; z += 3) { if (bed(-0.9, z) < -0.31) pp.push([-0.9, z]); if (bed(0.9, z) < -0.31) pp.push([0.9, z]); }
  if (pp.length > 0) {
    const ppI = new T.InstancedMesh(new T.BoxGeometry(0.15, 1, 0.15), mP, pp.length);
    pp.forEach((p, i) => { const h = -pH - bed(p[0], p[1]); dm.position.set(p[0], bed(p[0], p[1]) + h / 2, p[1]); dm.scale.set(1, h, 1); dm.updateMatrix(); ppI.setMatrixAt(i, dm.matrix); });
    ppI.instanceMatrix.needsUpdate = true; g.add(ppI);
  }
  if(drop>0){
    const steps=Math.ceil(drop/.19);
    for(let j=0;j<steps;j++){
      const h=drop*(1-j/steps);
      B(2.4,h,.32,0,h/2-drop,length+(j+.5)*.32,mW);
      B(2.4,.04,.04,0,h-drop-.02,length+(j+1)*.32,mD);
    }
  }
  return g;
}
