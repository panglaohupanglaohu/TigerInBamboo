/**
 * watervol-still.js — SDF 叠层浅水的静层（「先静后动」拆分，见 STILL-MOTION.md 第③节）。
 * 海岸距离场（waterDistance）→ R×R RGBA 纹理（r = 距离归一、a = 是否水）、一张覆盖包围盒的共享水平面、
 * 每层的阈值 / 颜色 / 高度规格。同一 world + index + 层数 ⇒ 逐位相同；不依赖时钟。
 */
import * as THREE from 'three';
import { waterDistance } from './land-distance.js';

const SHALLOW = '#bfe6e0', DEEP = '#2f6c78';

/** 第 i 层（共 layers 层）的规格：阈值、颜色（线性 rgb）、层号、离海面的高度。 */
export function volumeLayerSpec(i, layers) {
  const t = i / (layers - 1);
  const col = new THREE.Color().lerpColors(new THREE.Color(SHALLOW), new THREE.Color(DEEP), t);
  return Object.freeze({ limit: 0.25 + t * 1.6, col: Object.freeze([col.r, col.g, col.b]), layer: i, y: 0.004 + i * 0.0015 });
}

/** 距离场 → 冻结套件 { texture, geometry, box:[minX,minZ,w,d], layers:[spec] }。 */
export function buildVolumeKit(field, layers) {
  const {R,minX,minZ,width,depth,distance,land,maxDistance}=field;
  const data=new Uint8Array(R*R*4);
  for(let i=0;i<R*R;i++){data[i*4]=Math.round(distance[i]/maxDistance*255);data[i*4+3]=land[i]?0:255;}
  const texture=new THREE.DataTexture(data,R,R,THREE.RGBAFormat);
  texture.magFilter=texture.minFilter=THREE.LinearFilter;texture.needsUpdate=true;
  const maxX=minX+width,maxZ=minZ+depth;
  const geometry = new THREE.PlaneGeometry(maxX - minX, maxZ - minZ).rotateX(-Math.PI / 2).translate((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  const specs = [];
  for (let i = 0; i < layers; i++) specs.push(volumeLayerSpec(i, layers));
  return Object.freeze({ texture, geometry, box: Object.freeze([minX, minZ, maxX - minX, maxZ - minZ]), layers: Object.freeze(specs) });
}

/** world → { field, kit }；没有水（field 为空）时 kit 为 null。 */
export function buildWaterVolume(world, index, layers) {
  const field = waterDistance(world, index);
  return Object.freeze({ field, kit: field ? buildVolumeKit(field, layers) : null });
}
