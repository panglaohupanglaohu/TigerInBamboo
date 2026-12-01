// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/multitile.js → R src/build/multitile-ao.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
/**
 * multitile.js — 一块地块占多格（multi tiles）+ 顶点体素 AO 的占位模型。
 *
 * 原文（x.com/OskSta/status/793545297376972801, 2016-11-01）：
 *
 *   "I got multi tiles and voxel AO working. Would you play a game that takes
 *    place on a building like this? Maybe if it was infinitely tall?"
 *
 * 两条技术点，原文并列给了，但它们是**不同的东西**，必须在代码里分开：
 *
 *   ① multi tiles —— 一个模块（墙/塔/平台）一次占掉 w×d×h 个网格单元。
 *      这意味着"点一下删一格"这个直觉在这里是错的：删中间那格，
 *      要么整个模块消失，要么模块被劈成两段。本文件把两种语义都实现，
 *      并把"劈成几段"当可测量的事实吐出来（carve() 的 parts）。
 *
 *   ② voxel AO —— 面朝上的格子，四个角各自看三个邻居（两个正交边 + 对角），
 *      相邻有实心体就压暗。注意经典规则：**两条正交边都有东西时，
 *      对角那格不计**（否则墙角会出现"过黑"的黑角）。
 *
 * 画面（512×512, 14.7s）：
 *   - 一块约 6×6 格的平台先落在下方（等距投影，平台顶面约 410×150px，
 *     反推格距 ≈ 68px）；建筑块从上往下飞入拼装。
 *   - 拼装完的墙体上，窗/檐/腰线按固定间距重复 —— 这是"模块"存在的直接证据，
 *     单个体素不会有这种节拍。
 *   - 凹角（墙脚落在平台上、两片墙相交的内侧）能看出**灰阶下沉**，
 *     平台顶面平涂约 rgb(196,205,196)，内凹角落到约 rgb(168,180,172)，
 *     比值 ≈ 0.86 —— 落在 4 档 AO 的第 1 档附近。
 *     分辨率只有 512，这个数只能当**估计值**，代码里 AO_STEP 用它做锚。
 */

/** AO 四档的乘子。0=开阔，3=三面被围。锚来自片子的 0.86 内凹角比值。 */
export const AO_STEP = [1.0, 0.86, 0.745, 0.645];

/** 模块目录。w/d 是**格数**不是像素：这就是 multi tile 的全部含义。 */
export const MODULES = {
  slab: { w: 6, d: 6, h: 1, tag: '平台' },
  wall3: { w: 3, d: 1, h: 2, tag: '三格墙' },
  wall1: { w: 1, d: 1, h: 2, tag: '单格墙' },
  tower: { w: 2, d: 2, h: 4, tag: '方塔' },
  arch: { w: 2, d: 1, h: 3, tag: '拱' },
};

const key = (x, y, z) => x + ',' + y + ',' + z;

/** 建一个空世界。cells: 单元 → 所属模块 id；mods: 模块表。 */
export function createWorld() {
  const cells = new Map();
  const mods = [];
  let nextId = 1;

  function solid(x, y, z) {
    return cells.has(key(x, y, z));
  }

  /** 放置一个模块。整块要么全进、要么全不进（这是 multi tile 的原子性）。 */
  function place(modKey, ox, oy, oz) {
    const m = MODULES[modKey];
    if (!m) return { ok: false, reason: 'unknown module' };
    const blocked = [];
    for (let dx = 0; dx < m.w; dx++) {
      for (let dz = 0; dz < m.d; dz++) {
        for (let dy = 0; dy < m.h; dy++) {
          if (solid(ox + dx, oy + dy, oz + dz)) blocked.push([ox + dx, oy + dy, oz + dz]);
        }
      }
    }
    if (blocked.length) return { ok: false, reason: 'overlap', blocked, cells: blocked.length };
    const id = nextId++;
    const rec = { id, key: modKey, w: m.w, d: m.d, h: m.h, ox, oy, oz, tag: m.tag, cells: m.w * m.d * m.h };
    for (let dx = 0; dx < m.w; dx++) {
      for (let dz = 0; dz < m.d; dz++) {
        for (let dy = 0; dy < m.h; dy++) cells.set(key(ox + dx, oy + dy, oz + dz), id);
      }
    }
    mods.push(rec);
    return { ok: true, id, cells: rec.cells };
  }

  function modAt(x, y, z) {
    const id = cells.get(key(x, y, z));
    return id ? mods.find((m) => m.id === id) : null;
  }

  /** 删一格 → 整个模块消失。返回被牵连的格数（这就是"multi"要付的代价）。 */
  function removeModuleAt(x, y, z) {
    const m = modAt(x, y, z);
    if (!m) return { removed: 0, module: null };
    let removed = 0;
    for (let dx = 0; dx < m.w; dx++) {
      for (let dz = 0; dz < m.d; dz++) {
        for (let dy = 0; dy < m.h; dy++) {
          if (cells.delete(key(m.ox + dx, m.oy + dy, m.oz + dz))) removed++;
        }
      }
    }
    const i = mods.indexOf(m);
    if (i >= 0) mods.splice(i, 1);
    return { removed, module: m };
  }

  /**
   * 只挖掉一格（允许局部雕刻）。剩下的格做连通分量：>1 就是模块被劈开了。
   * 这条是本文件最该被测的东西 —— 现实里"想修一个角"经常把整堵墙拆散。
   */
  function carve(x, y, z) {
    const m = modAt(x, y, z);
    if (!m) return { parts: 0, carved: false };
    cells.delete(key(x, y, z));
    const left = [];
    for (let dx = 0; dx < m.w; dx++) {
      for (let dz = 0; dz < m.d; dz++) {
        for (let dy = 0; dy < m.h; dy++) {
          const k = [m.ox + dx, m.oy + dy, m.oz + dz];
          if (cells.has(key(k[0], k[1], k[2]))) left.push(k);
        }
      }
    }
    // 6 邻接洪泛
    const set = new Set(left.map((c) => key(c[0], c[1], c[2])));
    const seen = new Set();
    let parts = 0;
    for (const c of left) {
      const k0 = key(c[0], c[1], c[2]);
      if (seen.has(k0)) continue;
      parts++;
      const stack = [c];
      seen.add(k0);
      while (stack.length) {
        const [cx, cy, cz] = stack.pop();
        const nb = [
          [cx + 1, cy, cz], [cx - 1, cy, cz], [cx, cy + 1, cz],
          [cx, cy - 1, cz], [cx, cy, cz + 1], [cx, cy, cz - 1],
        ];
        for (const n of nb) {
          const nk = key(n[0], n[1], n[2]);
          if (set.has(nk) && !seen.has(nk)) {
            seen.add(nk);
            stack.push(n);
          }
        }
      }
    }
    return { parts, carved: true, left: left.length, module: m };
  }

  /**
   * 面朝上的格子，四个角的 AO 档位。
   * 角 (dx,dz) ∈ {(0,0),(1,0),(1,1),(0,1)} 判定时用它外侧的两个正交邻居 + 对角。
   */
  function topFaceAO(x, y, z) {
    const out = [];
    const cx = [-1, 1, 1, -1];
    const cz = [-1, -1, 1, 1];
    for (let i = 0; i < 4; i++) {
      const ax = cx[i], az = cz[i];
      const s1 = solid(x + ax, y, z) ? 1 : 0;         // 沿 X 的邻居
      const s2 = solid(x, y, z + az) ? 1 : 0;         // 沿 Z 的邻居
      const cn = solid(x + ax, y, z + az) ? 1 : 0;    // 对角
      // 经典规则：两条正交边都被挡时，对角不算（否则墙角过黑）
      const occ = s1 && s2 ? 3 : s1 + s2 + cn;
      out.push(3 - occ);                              // 0 最亮，3 最暗
    }
    return out;
  }

  /** 遍历所有顶面（上面没东西的格），收集 AO 直方图。 */
  function topFaces() {
    const list = [];
    for (const [k, id] of cells) {
      const [x, y, z] = k.split(',').map(Number);
      if (solid(x, y + 1, z)) continue;
      list.push({ x, y, z, id, ao: topFaceAO(x, y, z) });
    }
    return list;
  }

  return {
    cells, mods, place, modAt, removeModuleAt, carve, topFaceAO, topFaces,
    solid,
    get size() { return cells.size; },
    /** 确定性哈希：用于 undo/seek 的等价性断言。 */
    hash() {
      const arr = [...cells.keys()].sort();
      let h = 2166136261;
      for (const s of arr) for (let i = 0; i < s.length; i++) h = (h ^ s.charCodeAt(i)) * 16777619 >>> 0;
      return h;
    },
  };
}

/** 片子里的那座塔：一层平台 + 四面三格墙 + 一个方塔 + 两个拱。 */
export function buildTower(world) {
  world.place('slab', 0, 0, 0);
  world.place('wall3', 1, 1, 1);
  world.place('wall3', 1, 1, 4);
  world.place('wall1', 1, 1, 2);
  world.place('wall1', 1, 1, 3);
  world.place('tower', 2, 1, 2);
  return world;
}

/** 反测：AO 档位分布 + 单格挖除造成的分片数。 */
export function verify() {
  const w = createWorld();
  buildTower(w);
  const faces = w.topFaces();
  const hist = [0, 0, 0, 0];
  for (const f of faces) for (const a of f.ao) hist[a]++;

  // 分片实验：三格墙（3×1×2）挖一格 vs 挖同一列两格
  const w2 = createWorld();
  w2.place('slab', 0, 0, 0);
  const r = w2.place('wall3', 0, 1, 0);
  const one = w2.carve(1, 1, 0);              // 只挖下层中间 → 上层还连着
  const two = w2.carve(1, 2, 0);              // 再挖上层同一列 → 断了
  const removeOne = w2.removeModuleAt(0, 1, 0);

  return {
    cells: w.size,
    modules: w.mods.length,
    topFaces: faces.length,
    aoHist: hist,
    aoMean: hist.reduce((a, c, i) => a + c * AO_STEP[i], 0) / (hist.reduce((a, b) => a + b, 0) || 1),
    wall3Cells: r.cells,
    carve1Parts: one.parts,
    carve1Left: one.left,
    carve2Parts: two.parts,
    carve2Left: two.left,
    removeCascade: removeOne.removed,
  };
}
