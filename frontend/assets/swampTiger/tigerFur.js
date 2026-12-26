import * as T from '../vendor/three/three.module.js';

// Bind tapered locks to the coat in rest space. The same bone palette drives
// skin and hair, and tips partially follow the stripe map to soften edges.
export function groomTiger(skin, material, cub) {
  const g=skin.geometry, {position,normal,skinIndex,skinWeight}=g.attributes;
  const idx=i=>g.index?g.index.getX(i):i;
  let seed=cub?839:431;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const xyz=[],roots=[],normals=[],bones=[],weights=[],tips=[];
  const p=new T.Vector3(), n=new T.Vector3(), flow=new T.Vector3(), side=new T.Vector3();
  const tri=new T.Triangle();
  const smooth=T.MathUtils.smoothstep;
  for(let i=0;i<(g.index?.count??position.count);i+=3){
    const ids=[idx(i),idx(i+1),idx(i+2)];
    tri.setFromAttributeAndIndices(position,...ids);
    const count=Math.floor(tri.getArea()*(cub?1150:1550)+random());
    for(let j=0;j<count;j++){
      const r=Math.sqrt(random()),s=random(),w=[1-r,r*(1-s),r*s];
      p.set(0,0,0);n.set(0,0,0);
      for(let k=0;k<3;k++){
        p.addScaledVector(side.fromBufferAttribute(position,ids[k]),w[k]);
        n.addScaledVector(side.fromBufferAttribute(normal,ids[k]),w[k]);
      }
      n.normalize();
      const leg=1-smooth(p.y,1.1,2.05), cheek=smooth(Math.abs(p.x),.24,.55)*smooth(p.z,2.45,3.26);
      const mask=smooth(p.y,.09,.39)*(1-smooth(p.z,3.23,3.82)*(1-.6*cheek));
      if(mask<.12)continue;
      const length=(cub ? .089 : .058)*mask*(.55+.75*random())*(1+.55*cheek-.39*leg);
      const jitter=()=>random()-.5;
      flow.set(Math.sign(p.x)*cheek*.55+jitter()*.44,-.43-leg*1.9-cheek*.7+jitter()*.42,-1+leg*.94);
      flow.addScaledVector(n,-flow.dot(n)).normalize();
      side.crossVectors(n,flow).normalize().multiplyScalar(length*(.064+random()*.05));
      flow.multiplyScalar(length).addScaledVector(n,length*((cub ? .68 : .47)+.26*random()));
      const mix=new Map();
      for(let k=0;k<3;k++)for(let t=0;t<4;t++){
        const bone=skinIndex.getComponent(ids[k],t);
        mix.set(bone,(mix.get(bone)||0)+w[k]*skinWeight.getComponent(ids[k],t));
      }
      const joints=[...mix].sort((a,b)=>b[1]-a[1]).slice(0,4);
      const total=joints.reduce((sum,joint)=>sum+joint[1],0);
      for(const sign of [-1,1,0]){
        const tip=sign===0;
        for(const key of ['x','y','z']){
          xyz.push(p[key]+(tip?flow[key]:side[key]*sign-n[key]*.002));
          roots.push(p[key]); normals.push(n[key]);
        }
        tips.push(+tip);
        for(let k=0;k<4;k++){
          bones.push(joints[k]?.[0]??0);
          weights.push((joints[k]?.[1]??0)/total);
        }
      }
    }
  }
  const geo=new T.BufferGeometry();
  for(const [key,data,size] of [['position',xyz,3],['normal',normals,3],['furRoot',roots,3],['furTip',tips,1],['skinWeight',weights,4]])
    geo.setAttribute(key,new T.Float32BufferAttribute(data,size));
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4));
  material.side=T.DoubleSide;
  const compile=material.onBeforeCompile;
  material.customProgramCacheKey=()=> 'tiger-v3-fur';
  material.onBeforeCompile=shader=>{
    compile(shader);
    shader.vertexShader='attribute vec3 furRoot; attribute float furTip; varying float vFurTip;\n'+
      shader.vertexShader.replace('vRestP=position;', 'vRestP=mix(furRoot,position,.48); vFurTip=furTip;');
    shader.fragmentShader='varying float vFurTip;\n'+shader.fragmentShader.replace(
      'diffuseColor.rgb=col*diffuse;', 'diffuseColor.rgb=col*diffuse*mix(.74,1.32,vFurTip);');
  };
  const fur=new T.SkinnedMesh(geo,material);
  fur.name=cub?'cub-fur':'mother-fur';
  fur.bind(skin.skeleton,skin.bindMatrix);
  fur.frustumCulled=false;
  skin.add(fur);
  return fur;
}
