/**
 * island.js — Bad North 的小岛，写进共享 World（之后的网格 / 平滑 / 植被 / 导航全走共享管线）。
 *
 * 依据：
 *   REACode/BADNORTH-REA.md (2)：岛是"叠层岩板"，高度量化成台阶；一座岛约 80–150 格。
 *   官网 summer1 截图：一座主台地 + 两三级矮台 + 一圈沙滩 + 一根孤立石柱 + 海里一两块礁石，
 *   台地上几座白墙绿顶的小屋，崖脚一团树。
 *   917405214638006273 "a heuristic for deliberately generating navigable levels"：
 *     画面是一个个"能走上去"的台阶（黄色的可走连线）。→ 生成后检查：每块台地都要能从海滩走上去
 *     （相邻台阶差 ≤ 2 层，用 navgraph 验证），走不到的台地削低一档。
 */

import { fbm, makeRng } from '../core/noise.js';
import { buildNav } from '../world/navgraph.js';
import { generateTerrain } from '../terrain/generate.js';   // 与「融合」同一台地形生成器
import { carveBadNorthCaves, cavesFromUrl } from './island-caves.js';   // 第 56 批 C02：洞穴变体（默认关）
import { carveBadNorthFalls, fallsFromUrl } from './island-falls.js';   // 1007587812462530561：落崖河变体（默认关）
import { planCaveLight, caveLightFromUrl } from '../light/cave-light.js';   // 906416813810049025：洞内暗一档 + 洞口渐变

// 与 scenes.js FUSION_TERRAIN + generateFusion 完全同参（改那边记得同步这里）
const BN_FUSION_TERRAIN = (seed) => ({ seed, rivers: 1, caves: 1, towers: 2, softSlopes: true, softRelax: true, setback: 2, shoreSoft: 4, riverRelax: true, gateSteps: 2, steepen: 1.5 });
export function bnSoftFromUrl() {
  try { return new URLSearchParams(globalThis.location?.search || '').get('bnsoft') !== '0'; } catch { return true; }
}

export function generateBadNorth(world, seed = 7, { caves = cavesFromUrl(), falls = fallsFromUrl() } = {}) {
  world.reset();
  const rng = makeRng(seed * 53 + 1);
  const cells = world.cells;
  const R = 5.4;
  const ox = (rng() - 0.5) * 0.8, oz = (rng() - 0.5) * 0.8;
  const ang = rng() * Math.PI;
  // 1. 高度。默认与「融合」同一台地形生成器、同一组参数（scenes.js generateFusion / fusion-terrain）：
  //    generateTerrain + softSlopes/softRelax（缓坡省连成坡面）+ setback/shoreSoft（层层退台、海岸全坡）
  //    + riverRelax + gateSteps + steepen，world.softTops 由 terrainmesh 连成连续坡面
  //    （1447488323845509121 soft slopes + sharp cliffs）。北境只在其上加玩法层：石柱、礁石、可走性、小屋。
  //    `?bnsoft=0` 回旧版「椭圆 + 0/1/2/4/6 方块台阶」做 A/B。
  const softOn = bnSoftFromUrl();
  if (softOn) {
    generateTerrain(world, { ...BN_FUSION_TERRAIN(seed) });
    world.softTops = true;
  } else {
    for (const c of cells) {
      const x = c.cx - ox, z = c.cz - oz;
      const u = x * Math.cos(ang) + z * Math.sin(ang), v = -x * Math.sin(ang) + z * Math.cos(ang);
      const d = Math.hypot(u / 1.15, v / 0.85) / R;
      const n = fbm(c.cx * 0.22 + seed, c.cz * 0.22 - seed, { octaves: 3, freq: 1.4, seed });
      const e = 1 - d + (n - 0.5) * 0.55;
      if (e < 0.06) continue;
      const lv = e < 0.16 ? 1 : e < 0.38 ? 2 : e < 0.58 ? 4 : 6;
      world.fill(c, lv, { rock: true });
    }
    world.slopeMask = null; world.softTops = false;
  }
  // 2. 孤立石柱（截图左边那根）+ 海里的礁石
  const coast = cells.filter((c) => world.top(c) === 0 && c.edgeNeighbors.some((id) => id >= 0 && world.top(cells[id]) >= 1));
  if (coast.length) world.fill(coast[(rng() * coast.length) | 0], 6, { rock: true });
  for (let k = 0; k < 2; k++) {
    const far = cells.filter((c) => world.top(c) === 0 && Math.hypot(c.cx - ox, c.cz - oz) > R * 1.15 && Math.hypot(c.cx - ox, c.cz - oz) < R * 1.45);
    if (far.length) world.fill(far[(rng() * far.length) | 0], 1, { rock: true });
  }
  // 3. 可走性：每块台地都要能从沙滩走上去（917405214638006273）
  //    片子里的调试层就是「每格一个点、黄线连邻格」的可走图（view.setDebug('navwalk') 画的同一份数据）。
  //    起点：沙滩（1 层）；三角网格上常常整圈直接从 0 跳到 2 层、一格沙滩都没有，
  //    这时退到「最低的那圈岸格」，否则整段启发式会被 break 掉（mixed 网格实测 3/5 个 seed 就是这种情况）。
  // r64：融合地形（softTops）会在主岛外长出零星小陆块；beach[0] 落在 19 格小陆块上时，
  //   291 格的主岛整片判为「走不到」被削平（appQuad seed1 实测削 226 格、0 座小屋）。
  //   软地形下起点只在最大连通陆块上找；旧椭圆台阶岛只有一块陆地，保持原逻辑不变。
  const mainLand = () => {
    const comp = new Int32Array(cells.length).fill(-1), sizes = [];
    for (const c0 of cells) {
      if (world.top(c0) <= 0 || comp[c0.id] >= 0) continue;
      const k = sizes.length, stack = [c0]; comp[c0.id] = k; let n = 0;
      while (stack.length) {
        const c = stack.pop(); n++;
        for (const id of c.edgeNeighbors) if (id >= 0 && comp[id] < 0 && world.top(cells[id]) > 0) { comp[id] = k; stack.push(cells[id]); }
      }
      sizes.push(n);
    }
    if (!sizes.length) return null;
    const best = sizes.indexOf(Math.max(...sizes));
    return (c) => comp[c.id] === best;
  };
  const shoreStart = () => {
    const inMain = world.softTops ? mainLand() : null;
    const shore = cells.filter((c) => world.top(c) > 0 && (!inMain || inMain(c)) && c.edgeNeighbors.some((id) => id >= 0 && world.top(cells[id]) === 0));
    if (!shore.length) return null;
    const beach = shore.filter((c) => world.top(c) === 1);
    if (beach.length) return beach[0];
    const low = Math.min(...shore.map((c) => world.top(c)));
    return shore.find((c) => world.top(c) === low) || null;
  };
  const navFix = { passes: 0, lowered: 0, unreachableAfter: 0, start: null };
  for (let pass = 0; pass < 6; pass++) {
    const beach = shoreStart();
    if (!beach) break;
    navFix.start = world.top(beach);
    const nav = buildNav(world, { start: beach });
    let fixed = 0;
    for (const c of cells) {
      const t = world.top(c);
      if (t >= 2 && !Number.isFinite(nav.tree.time[c.id])) { world.fill(c, t - 2, { rock: true }); fixed++; }
    }
    navFix.passes = pass + 1;
    navFix.lowered += fixed;
    if (fixed) {
      const after = buildNav(world, { start: beach });
      navFix.unreachableAfter = cells.filter((c) => world.top(c) >= 2 && !Number.isFinite(after.tree.time[c.id])).length;
    } else {
      navFix.unreachableAfter = 0;
    }
    if (!fixed) break;
  }
  world.bnNavFix = navFix;
  world.bnCaves = caves > 0 ? carveBadNorthCaves(world, seed, { count: caves }) : null;
  // 1007587812462530561：落崖河（默认关，`?waterfall=1|2`）—— 标 river 不改体素，
  // 台缘每一级台阶因此变成「河格 → 更低」，Waterfalls.refresh() 就会在那里挂帘 + 白沫。
  world.bnFalls = falls > 0 ? carveBadNorthFalls(world, seed, { count: falls }) : null;
  // 906416813810049025：洞内光照按「离洞口多远」压暗（?cavelight=0 关档做 A/B）
  world.caveLight = world.bnCaves?.length && caveLightFromUrl() ? planCaveLight(world) : null;
  // 4. 小屋：台地上（≥2 层）四周平的格子，挑 3–5 个，彼此隔开；墙色 -1 = 主题的白墙
  const flat = cells.filter((c) => { const g = world.ground(c); return g >= 2 && world.top(c) === g && c.edgeNeighbors.every((id) => id >= 0 && world.ground(cells[id]) === g); });
  const houses = [], houseIds = new Set();
  for (let tries = 0; tries < 200 && houses.length < 4 + ((rng() * 2) | 0); tries++) {
    const c = flat[(rng() * flat.length) | 0];
    if (!c || houses.some((h) => Math.hypot(h.cx - c.cx, h.cz - c.cz) < 2.2)) continue;
    const g = world.ground(c);
    world.setSolid(c, g + 1, true);
    world.color[c.id] = -1; houseIds.add(c.id);
    // 有的小屋多一格（L 形 / 长条）
    if (rng() < 0.5) { const o = cells[c.edgeNeighbors[(rng() * c.n) | 0]]; if (o && world.top(o) === g) { world.setSolid(o, g + 1, true); world.color[o.id] = -1; houseIds.add(o.id); } }
    houses.push(c);
  }
  // 5. 可走性终检（r398）：小屋在第 3 步之后 setSolid 抬了一层，会把已经保证过的可走性重新打穿 ——
  //    seed23 实测：房子落在塔顶 452（5→6，top≠ground ⇒ walk=0），切断 164/450 唯一的桥，
  //    两块顶层台地又走不到，而 navFix.unreachableAfter 是房子之前算的，记 0（台账假绿）。
  //    房子是装饰、可走性是硬约束：这里只对**不是房子**的格按原规则补削（一次一道崖），最多 6 轮，
  //    轮数单独记 postHousePasses（不并进 step-3 的 passes），最后把 unreachableAfter 改成终态读数。
  navFix.postHouseLowered = 0;
  navFix.postHousePasses = 0;
  navFix.unreachableVoid = 0;
  navFix.postHouseRemoved = 0;
  // r399：`world.fill(c, t-2)` 是「整列重写」，对挖过洞的列会把 f+1/f+2 的洞腔一起填实 ——
  //   实测 quad seed7 的洞格 8/9（顶 4 = f+3）被这一削变成顶 2 的实心列，洞没了。
  //   判据：列里有内部空洞时 top 与 ground 相等（洞顶岩也是 rock），`top > ground` 那一条挡不住，
  //   必须直接看「实心位是不是连续的一段」。洞格不进这道削平（洞顶是第二层可走面，削平等于删机制）。
  const hasVoid = (c) => { const m = world.solid[c.id]; return m !== 0 && ((1 << world.top(c)) - 1) !== m; };
  // r399 的第二个改法：r398 把「房子当桥」的账记到**远处台地**头上（把台地削平），既删了洞、又不是病根。
  //   病根是房子抬了一层后 walk=0，桥断在房子那一格（quad/23：164/450 唯一通道是 452，而 452 被抬成 6）。
  //   房子是装饰：这里先把「卡在断桥位置上」的房子摘掉（撤销那层抬升、墙色回默认），摘不到才回退削台地。
  const unhouse = (c) => {
    const t = world.top(c);
    if (!(t > world.ground(c))) return false;
    world.setSolid(c, t, false);
    world.color[c.id] = 0;
    navFix.postHouseRemoved++;
    return true;
  };
  for (let pass = 0; pass < 6; pass++) {
    const beach = shoreStart();
    if (!beach) break;
    const nav = buildNav(world, { start: beach });
    const walkable = cells.filter((c) => nav.walk[c.id] && nav.hgt[c.id] >= 2 && !Number.isFinite(nav.tree.time[c.id]));
    navFix.unreachableVoid = walkable.filter((c) => hasVoid(c)).length;
    if (!walkable.length) { navFix.unreachableAfter = 0; break; }
    // ① 先摘「挡路的小屋」：被卡住的台地，只要有一个邻格是抬起来的房子，就拆那一格
    let unhoused = 0;
    for (const c of walkable) for (const id of c.edgeNeighbors) {
      if (id < 0 || !houseIds.has(id)) continue;
      if (unhouse(cells[id])) unhoused++;
    }
    if (unhoused) { navFix.postHousePasses = pass + 1; continue; }
    // ② 摘不动才回退削台地（洞格除外）
    const broken = walkable.filter((c) => !hasVoid(c));
    navFix.unreachableAfter = broken.length;
    if (!broken.length) break;
    let fixed = 0;
    for (const c of broken) {
      const t = world.top(c);
      if (world.top(c) > world.ground(c)) continue;   // 房子占着的格（抬起来的 top > ground）不动
      world.fill(c, t - 2, { rock: true }); fixed++;
    }
    navFix.postHousePasses = pass + 1;
    navFix.postHouseLowered += fixed;
    navFix.lowered += fixed;
    if (!fixed) break;
  }
  // 终态复算：拆房那一支走 continue 会把上一轮的读数留在账上，收尾用真实 nav 再量一次
  const beachEnd = shoreStart();
  if (beachEnd) {
    const navEnd = buildNav(world, { start: beachEnd });
    const left = cells.filter((c) => navEnd.walk[c.id] && navEnd.hgt[c.id] >= 2 && !Number.isFinite(navEnd.tree.time[c.id]));
    navFix.unreachableVoid = left.filter((c) => hasVoid(c)).length;
    navFix.unreachableAfter = left.length - navFix.unreachableVoid;
  }
  // 6. 小屋保底（r64）：融合地形是每格一级的缓坡，「四周全平」的格子很少（小网格常 0–2 个），
  //    再被第 5 步拆掉挡路的房子，岛上可能一座都不剩 —— 进攻方没有目标、守方无处可守。
  //    软地形下存活小屋 < MIN_HOUSES 时用放宽候选补位：本格平顶、邻格不高于本格且最多低一级，
  //    每放一座都用 buildNav 复核：不新增走不到的格，且门口（某个邻格）可走、可达；不满足就撤销。
  const MIN_HOUSES = 3;
  if (world.softTops) {
    const alive = () => houses.filter((h) => world.top(h) > world.ground(h));
    let beachH = shoreStart();
    const unreached = (nav) => cells.filter((c) => nav.walk[c.id] && nav.hgt[c.id] >= 1 && !Number.isFinite(nav.tree.time[c.id])).length;
    navFix.fallbackHouses = 0;
    if (beachH && alive().length < MIN_HOUSES) {
      let nav = buildNav(world, { start: beachH }), base = unreached(nav);
      const ok = (c) => {
        const g = world.ground(c);
        if (g < 1 || world.top(c) !== g || hasVoid(c) || houseIds.has(c.id) || world.river?.[c.id]) return false;
        if (!nav.walk[c.id] || !Number.isFinite(nav.tree.time[c.id])) return false;
        return c.edgeNeighbors.every((id) => id >= 0 && !houseIds.has(id) && world.ground(cells[id]) <= g && world.ground(cells[id]) >= g - 1);
      };
      const cand = cells.filter(ok).sort((a, b) => world.ground(b) - world.ground(a) || a.id - b.id);
      // 同高的候选按种子洗一遍，避免总落在 id 小的一角
      for (let i = cand.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; if (world.ground(cand[i]) === world.ground(cand[j])) [cand[i], cand[j]] = [cand[j], cand[i]]; }
      for (const c of cand) {
        if (alive().length >= MIN_HOUSES) break;
        if (houses.some((h) => world.top(h) > world.ground(h) && Math.hypot(h.cx - c.cx, h.cz - c.cz) < 2.2)) continue;
        const g = world.ground(c), col = world.color[c.id];
        world.setSolid(c, g + 1, true); world.color[c.id] = -1;
        const navT = buildNav(world, { start: beachH });
        const door = c.edgeNeighbors.some((id) => id >= 0 && navT.walk[id] && Number.isFinite(navT.tree.time[id]));
        if (door && unreached(navT) <= base) { houses.push(c); houseIds.add(c.id); nav = navT; base = unreached(navT); navFix.fallbackHouses++; }
        else { world.setSolid(c, g + 1, false); world.color[c.id] = col; }
      }
    }
  }
  world.touch();
  world.bnHouses = houses.filter((h) => world.top(h) > world.ground(h));   // 被拆掉的房子不再算数
  return { houses: world.bnHouses.length, removedHouses: navFix.postHouseRemoved, falls: world.bnFalls?.channels.length ?? 0, soft: !!world.softTops };
}

/**
 * 带入北境：保留当前岛（融合/地形/小镇里盖好的地形 + 建筑）一格不动，只套北境玩法层。
 * generateBadNorth 会 world.reset() 重新生成 —— 同种子同参数，所以地形「看起来」被带进来了，房子却全没了。
 * 这里不改任何体素：没有石柱 / 礁石 / 削台 / 洞穴 / 落崖河，也不摘房子；只把每一簇相连的建筑记成一座要守的屋。
 */
export function badNorthHousesOf(world) {
  const cells = world.cells, seen = new Uint8Array(cells.length), houses = [];
  const built = (c) => world.top(c) > world.ground(c);
  const walkNb = (c) => c.edgeNeighbors.some((id) => { if (id < 0) return false; const o = cells[id]; return world.top(o) > 0 && world.top(o) === world.ground(o); });
  for (const s of cells) {
    if (seen[s.id] || !built(s)) continue;
    const group = [s]; seen[s.id] = 1;
    for (let i = 0; i < group.length; i++) for (const id of group[i].edgeNeighbors) {
      if (id < 0 || seen[id] || !built(cells[id])) continue;
      seen[id] = 1; group.push(cells[id]);
    }
    // 守的是「门口能站人」的那一格：优先有可走邻格的，再取最矮的（离地面最近）
    group.sort((a, b) => (walkNb(b) - walkNb(a)) || (world.ground(a) - world.ground(b)));
    houses.push(group[0]);
  }
  return houses;
}

export function adoptBadNorth(world) {
  world.bnNavFix = { passes: 0, lowered: 0, unreachableAfter: 0, start: null, adopted: true };
  world.bnCaves = null; world.bnFalls = null; world.caveLight = null;
  world.bnHouses = badNorthHousesOf(world);
  world.touch();
  return { houses: world.bnHouses.length, adopted: true, soft: !!world.softTops };
}
