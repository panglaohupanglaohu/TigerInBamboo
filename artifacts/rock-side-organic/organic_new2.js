// ── 回滚开关：主石台侧面去规则三角面，改自然风化岩面（2026-12-25）──
// 来源：主石台由 detail 2 二十面体斜切平面生成，之后虽细分，但侧面仍保留大块共面区域；
//       flatShading 下这些共面小三角连成排列整齐的大三角/菱形折面，像低多边形晶体。
// ROCK_SIDE_ORGANIC = false → 侧面保持原规则折面（回滚）。
// ROCK_SIDE_ORGANIC = true  → 只动侧壁。位移与侧面权重都只由“世界位置”决定（邻域平均法向也按位置取样），
//       因此原本几乎重合但未焊接的重复顶点得到几乎相同的位移，表面不会被撕开；
//       沿邻域平均法向叠加小幅、连续的起伏（大小不一的风化块面与浅凹），不做横向错动，幅度 ≤ .12。
//       朝上的顶面与石包顶权重为 0，不位移。之后重算 aCun。
//       侧面着色改用按位置邻域平均的平滑法线 aSmoothN × 侧面权重 aSide，不再显示逐三角面的明暗拼接。
const ROCK_SIDE_ORGANIC = true;

function organicRockSides(slab, boulder) {
  if (!ROCK_SIDE_ORGANIC) return;
  const hash3 = (x, y, z) => {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  const sm = t => t * t * (3 - 2 * t);
  const noise3 = (x, y, z) => {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const fx = sm(x - ix), fy = sm(y - iy), fz = sm(z - iz);
    const L = (a, b, t) => a + (b - a) * t;
    const c = (dx, dy, dz) => hash3(ix + dx, iy + dy, iz + dz);
    return L(L(L(c(0,0,0), c(1,0,0), fx), L(c(0,1,0), c(1,1,0), fx), fy),
             L(L(c(0,0,1), c(1,0,1), fx), L(c(0,1,1), c(1,1,1), fx), fy), fz);
  };
  const fbm = (x, y, z) => .55 * noise3(x, y, z) + .3 * noise3(x * 2.07 + 5.2, y * 2.07 + 1.3, z * 2.07 + 9.1) + .15 * noise3(x * 4.13 + 2.2, y * 4.13 + 7.7, z * 4.13 + 3.9);
  const sstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

  const process = (mesh, isBoulder) => {
    mesh.updateWorldMatrix(true, false);
    const geo = mesh.geometry, pos = geo.attributes.position, index = geo.index;
    const mw = mesh.matrixWorld, inv = mw.clone().invert();
    const N = pos.count;
    const p = new THREE.Vector3();
    const W = new Float64Array(N * 3);
    for (let i = 0; i < N; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mw);
      W[i*3] = p.x; W[i*3+1] = p.y; W[i*3+2] = p.z;
    }
    // 面积加权面法线 → 顶点
    const FN = new Float64Array(N * 3); // per vertex accumulated
    const triCount = index ? index.count / 3 : N / 3;
    const VI = k => index ? index.getX(k) : k;
    for (let t = 0; t < triCount; t++) {
      const a = VI(t*3), b = VI(t*3+1), c = VI(t*3+2);
      const ux = W[b*3]-W[a*3], uy = W[b*3+1]-W[a*3+1], uz = W[b*3+2]-W[a*3+2];
      const vx = W[c*3]-W[a*3], vy = W[c*3+1]-W[a*3+1], vz = W[c*3+2]-W[a*3+2];
      const cx = uy*vz - uz*vy, cy = uz*vx - ux*vz, cz = ux*vy - uy*vx;
      for (const q of [a, b, c]) { FN[q*3] += cx; FN[q*3+1] += cy; FN[q*3+2] += cz; }
    }
    // 位置邻域平均法向：半径 R 内按距离加权，结果只取决于位置 → 近重合顶点得到同一法向
    const R = .16, cell = R;
    const grid = new Map();
    const key = (x, y, z) => Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell);
    // 用唯一位置代表，避免重复顶点重复计权
    const reps = [];
    const seen = new Set();
    for (let i = 0; i < N; i++) {
      const k = Math.round(W[i*3] * 1e4) + ',' + Math.round(W[i*3+1] * 1e4) + ',' + Math.round(W[i*3+2] * 1e4);
      if (seen.has(k)) continue;
      seen.add(k); reps.push(i);
    }
    for (const i of reps) { const k = key(W[i*3], W[i*3+1], W[i*3+2]); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i); }
    const nbNormal = (x, y, z) => {
      let sx = 0, sy = 0, sz = 0;
      const gx = Math.floor(x / cell), gy = Math.floor(y / cell), gz = Math.floor(z / cell);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
        const arr = grid.get((gx + a) + ',' + (gy + b) + ',' + (gz + c));
        if (!arr) continue;
        for (const j of arr) {
          const dx = W[j*3] - x, dy = W[j*3+1] - y, dz = W[j*3+2] - z;
          const d = Math.hypot(dx, dy, dz);
          if (d > R) continue;
          const l = Math.hypot(FN[j*3], FN[j*3+1], FN[j*3+2]) || 1;
          const w = 1 - d / R + 1e-3;
          sx += FN[j*3] / l * w; sy += FN[j*3+1] / l * w; sz += FN[j*3+2] / l * w;
        }
      }
      const l = Math.hypot(sx, sy, sz) || 1;
      return [sx / l, sy / l, sz / l];
    };

    const amp = isBoulder ? .07 : .08;
    const nmInv = new THREE.Matrix3().getNormalMatrix(mw).invert();
    const nv = new THREE.Vector3();
    const smN = new Float32Array(N * 3), sd = new Float32Array(N);
    let moved = 0, maxD = 0;
    for (let i = 0; i < N; i++) {
      const x = W[i*3], y = W[i*3+1], z = W[i*3+2];
      const [nx, ny, nz] = nbNormal(x, y, z);
      // 侧面权重：邻域法向越平越是侧壁；朝上顶面为 0
      const w = 1 - sstep(.48, .74, ny);
      sd[i] = w;
      nv.set(nx, ny, nz).applyMatrix3(nmInv).normalize();
      smN[i*3] = nv.x; smN[i*3+1] = nv.y; smN[i*3+2] = nv.z;
      if (w <= 0) continue;
      const wx = x + .6 * (fbm(x * .45 + 3.1, y * .45, z * .45) - .5) * 2;
      const wy = y + .4 * (fbm(x * .45, y * .45 + 7.3, z * .45 + 1.7) - .5) * 2;
      const wz = z + .6 * (fbm(x * .45 + 8.8, y * .45 + 2.6, z * .45 + 4.4) - .5) * 2;
      const big = (fbm(wx * .5 + 1.7, wy * .45 + 4.2, wz * .5 + 2.9) - .5) * 2;
      const lump = (fbm(wx * 1.1 + 4.4, wy * 1.0 + 2.2, wz * 1.1 + 8.1) - .5) * 2;
      const pit = (fbm(wx * 2.2 + 1.1, wy * 2.0 + 6.6, wz * 2.2 + 3.5) - .5) * 2;
      const blocky = Math.tanh(lump * 1.8);
      let d = amp * (1.0 * big + .8 * blocky + .35 * pit) * w;
      d = Math.max(-.12, Math.min(.12, d));
      p.set(x + nx * d, y + ny * d, z + nz * d).applyMatrix4(inv);
      pos.setXYZ(i, p.x, p.y, p.z);
      moved++; maxD = Math.max(maxD, Math.abs(d));
    }
    pos.needsUpdate = true;
    geo.deleteAttribute('normal'); geo.computeVertexNormals();
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    geo.setAttribute('aSmoothN', new THREE.BufferAttribute(smN, 3));
    geo.setAttribute('aSide', new THREE.BufferAttribute(sd, 1));
    return [moved, +maxD.toFixed(3), N];
  };

  const stats = [process(slab, false)];
  if (boulder) stats.push(process(boulder, true));

  const bake = mesh => {
    if (!mesh || !mesh.geometry.attributes.aCun) return;
    const geo = mesh.geometry; geo.computeVertexNormals();
    const pos = geo.attributes.position, nor = geo.attributes.normal;
    const nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    const p = new THREE.Vector3(), n = new THREE.Vector3();
    const world = [];
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
      world.push([p.x, p.y, p.z, n.x, n.y, n.z]);
    }
    const cnt = world.length, cell = .42, grid = new Map();
    const key = (x, y, z) => Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell);
    for (let i = 0; i < cnt; i++) { const k = key(world[i][0], world[i][1], world[i][2]); let arr = grid.get(k); if (!arr) grid.set(k, arr = []); arr.push(i); }
    const cav = new Float32Array(cnt), R = .40;
    for (let i = 0; i < cnt; i++) {
      const [x, y, z, nxx, nyy, nzz] = world[i];
      let sum = 0, wsum = 0;
      const gx = Math.floor(x / cell), gy = Math.floor(y / cell), gz = Math.floor(z / cell);
      for (let aa = -1; aa <= 1; aa++) for (let bb = -1; bb <= 1; bb++) for (let cc = -1; cc <= 1; cc++) {
        const arr = grid.get((gx + aa) + ',' + (gy + bb) + ',' + (gz + cc));
        if (!arr) continue;
        for (const j of arr) {
          const w = world[j];
          const dx = w[0] - x, dy = w[1] - y, dz = w[2] - z;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > R * R || d2 < 1e-8) continue;
          if (w[3] * nxx + w[4] * nyy + w[5] * nzz < .55) continue;
          const wgt = 1 - Math.sqrt(d2) / R;
          sum += (dx * nxx + dy * nyy + dz * nzz) * wgt;
          wsum += wgt;
        }
      }
      cav[i] = wsum > 0 ? sum / wsum : 0;
    }
    geo.setAttribute('aCun', new THREE.BufferAttribute(cav, 1));
  };
  bake(slab); bake(boulder);
  console.log('[sideOrganic]', JSON.stringify(stats));
}
