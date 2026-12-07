// 实践检验的「专用目标场景」：莫西斯湖可编辑范围里没有这些体素能力能作用的对象（两根高柱、离岸水格、悬空块、河标……），
// 单跑只会得到 no-target（执行成功但没有效果）。这里为每个能力登记一个确定性的目标场景（R 原代码雕出来的 World），
// 实践时在它上面再跑一次：体素必须真变（候选编码 ≠ 目标场景编码、本步 applied），才记为「目标场景通过」。
// 只做场景，不改能力代码；场景用 cap.preview 挂进实景（不写本机存档），放弃候选后游戏回原样。
import { rea } from './rea.js';

const load = () => Promise.all([
  import(rea('src/core/grid.js')), import(rea('src/core/spatial.js')), import(rea('src/core/world.js')),
  import(rea('src/world/save.js')), import(rea('src/capabilities/ops.js')),
]).then(([g, s, w, sv, ops]) => ({ buildQuadGrid: g.buildQuadGrid, decorateCells: s.decorateCells, World: w.World, encodeWorld: sv.encodeWorld, setVoxel: ops.setVoxel }));

// 合成小镇：西侧岩盘 + 穿盘岩墙（悬垂 / 薄檐 / 隧道）、两座隔一格的岩塔（石拱）、东侧铺地内院 + 楼群（拼装 / 后院 / 高脚 / 木构 / 灯塔…）、
// 镇中心高岩塔（薄檐）。与 tests/voxel-caps-browser.mjs 的小镇相同。ring=true 时南边水上再加一圈第 3 层悬空、切开缺口的楼环（悬空块支撑要落腿）——
// 楼环单独成场景：放进通用小镇会被高脚柱当成现成悬水楼（只出显示层、不改体素），放到岩礁上又会被算作有支撑。
async function townWorld({ ring = false } = {}) {
  const m = await load(), grid = m.decorateCells(m.buildQuadGrid({ radius: 28, hexSize: 1 })), w = new m.World(grid);
  const near = (x, z) => grid.cells.reduce((b, c) => { const d = (c.cx - x) ** 2 + (c.cz - z) ** 2; return d < b.d ? { c, d } : b; }, { d: 1e9 }).c;
  const set = (c, h, rock) => { for (let lv = 1; lv <= h; lv++) m.setVoxel(w, c.id, lv, true, { rock }); };
  for (const c of grid.cells) if (Math.hypot(c.cx + 8, c.cz) <= 7) set(c, 5, true);
  for (const c of grid.cells) if (Math.abs(c.cx + 10) <= 0.55 && Math.hypot(c.cx + 8, c.cz) <= 6.5) set(c, 7, true);
  for (const [x, z] of [[-5.6, 3.2], [-3.4, 3.2]]) set(near(x, z), 8, true);
  for (const c of grid.cells) {
    const r = Math.hypot(c.cx - 6, c.cz);
    if (r <= 2.5) m.setVoxel(w, c.id, 1, true, { rock: false });
    else if (r <= 4.5) set(c, 2 + (c.id % 2), false);
  }
  set(near(3.4, 0), 6, true);
  // 悬空楼环：build/loop-support.js makeDemoTown 同一规则（只填一层、整片切开一道缺口）
  if (ring) for (const c of grid.cells) {
    const dx = c.cx - 4, dz = c.cz + 12, d = Math.hypot(dx, dz);
    if (d >= 1.15 && d <= 2.1 && Math.abs(Math.atan2(dz, dx)) >= 0.42) m.setVoxel(w, c.id, 3, true, { rock: false });
  }
  return { world: w, encode: () => m.encodeWorld(w, 'town') };
}

// 河网岛：R 地形生成（带 2 条河）+ 填洼成湖 + 每 9 块高地加两层楼、每 13 块挖一个洞——旧河网重建在这里会抛错，联合重建要保住建筑 / 洞穴 / 湖。
// 与 REACodeRefactoring/tests/r58-terra-depfill-rivers.mjs 的 quad 夹具同参数。
async function riverWorld() {
  const m = await load(), [{ generateTerrain }, { fillTerrainDepressions }] = await Promise.all([import(rea('src/terrain/generate.js')), import(rea('src/terrain/drainage.js'))]);
  const w = new m.World(m.decorateCells(m.buildQuadGrid({ radius: 28, hexSize: 1 })));
  generateTerrain(w, { seed: 7, basins: 1, rivers: 2 });
  fillTerrainDepressions(w, { lakes: 'water' });
  const land = w.cells.filter((c) => w.ground(c) >= 3);
  for (let i = 0; i < land.length; i += 9) { const c = land[i], g = w.ground(c); w.setSolid(c, g + 1, true); w.setSolid(c, g + 2, true); }
  for (let i = 4; i < land.length; i += 13) { const c = land[i]; if (w.isBuilt(c, w.ground(c) + 1)) continue; w.setSolid(c, 1, false); }
  return { world: w, encode: () => m.encodeWorld(w, 'town') };
}

export const PRACTICE_TARGET_SCENES = {
  town: { label: '实践目标场景 · 合成小镇', build: () => townWorld() },
  loop: { label: '实践目标场景 · 合成小镇 + 水上缺口悬空楼环', build: () => townWorld({ ring: true }) },
  river: { label: '实践目标场景 · 河网岛', build: riverWorld },
};
export const PRACTICE_TARGETS = Object.fromEntries([
  ...['terrain.arch', 'terrain.ledge', 'terrain.overhang', 'terrain.seastack', 'terrain.tunnel', 'build.assembly', 'build.lighthouse', 'build.backyard',
    'build.lsystem-dragon', 'build.multitile-tower', 'build.stilts', 'build.timberframe'].map((id) => [id, 'town']),
  ['build.loop-support', 'loop'], ['terrain.river-joint-rebuild', 'river'],
]);

/** 能力 id → { scene, label, data（编码后的世界）, allowed（全放行：目标场景没有保护区） }；没登记的能力返回 null。 */
export async function practiceTarget(id) {
  const scene = PRACTICE_TARGETS[id];
  if (!scene) return null;
  const { world, encode } = await PRACTICE_TARGET_SCENES[scene].build();
  return { scene, label: PRACTICE_TARGET_SCENES[scene].label, data: encode(), allowed: new Array(world.grid.cells.length).fill(1) };
}
