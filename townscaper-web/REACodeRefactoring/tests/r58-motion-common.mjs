// 第 58 批 c1：birds / butterflies / waterfall 测试共用的"原版 mesa 世界"（R World + 原版网格）。
import { loadThree, classicWorld } from './r58-c1-helpers.mjs';
export async function mesaWorld(seed = 7) {
  const THREE = await loadThree();
  const { world, grid } = classicWorld({ radius: 19, hexSize: 0.46 });
  const { generateMesaClassic } = await import('../src/terrain/mesa-classic.js');
  const { houses } = generateMesaClassic(world, { seed, radius: 19, hexSize: 0.46, towers: 4, caves: 3, houses: 6 });
  return { THREE, world, grid, houses };
}
/** 两个 InstancedMesh 的实例矩阵最大差。 */
export function matDiff(a, b) {
  if (a.count !== b.count) return Infinity;
  let d = 0;
  for (let i = 0; i < a.count * 16; i++) d = Math.max(d, Math.abs(a.instanceMatrix.array[i] - b.instanceMatrix.array[i]));
  return d;
}
