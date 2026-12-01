/**
 * stepped-terrain-mesh.js — 原版 REACode/src/terrainmesh.js buildTerrainMesh 的 three 包装（第 58 批 c3）。
 * 算法在 src/terrain/stepped-terrain.js；这里只把平铺数组装成 BufferGeometry（position/color/aGlow + 法线）。
 * 颜色经 new THREE.Color(hex)，与原版逐字节一致。1447488323845509121 / 1063115611289645057。
 */
import * as THREE from 'three';
import { buildSteppedTerrain, LAND } from '../terrain/stepped-terrain.js';

export { LAND };

export function buildTerrainMesh({ town = null, topOf = null, grid, levelHeight = 0.5, softSlopes = true }) {
  const d = buildSteppedTerrain({ town, topOf, grid, levelHeight, softSlopes, color: (h) => new THREE.Color(h) });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(d.position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(d.color, 3));
  geometry.setAttribute('aGlow', new THREE.Float32BufferAttribute(d.glow, 1));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return { geometry, surfaceAt: d.surfaceAt, stats: d.stats };
}
