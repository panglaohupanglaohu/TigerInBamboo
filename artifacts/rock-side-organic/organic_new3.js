// ── 回滚开关：主石台侧面去规则三角面，改自然风化岩面（2026-12-25）──
// 来源：主石台由 detail 2 二十面体斜切平面生成，之后虽细分，但侧面仍保留大块共面区域；
//       flatShading 下这些共面小三角连成排列整齐的大三角/菱形折面，像低多边形晶体。
// ROCK_SIDE_ORGANIC = false → 侧面保持原规则折面（回滚）。
// ROCK_SIDE_ORGANIC = true  → 先把同一位置、以及几乎重合但未焊接的重复顶点（距离 < .0015 且彼此不相邻）
//       归成同一个焊接点，得到连续网格；只在侧壁焊接点上做邻域平滑，把笔直的规则折面棱线磨成圆钝转折，
//       再沿邻域平均法向叠加小幅、只由位置决定的连续起伏。不做横向错动。
//       同一焊接点的所有顶点写回同一位置，表面保持连续、不撕开。朝上的顶面与石包顶不位移。之后重算 aCun。
//       侧面着色改用平滑法线 aSmoothN × 侧面权重 aSide，不再显示逐三角面的明暗拼接。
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
    const triCount = index ? index.count / 3 : N / 3;
    const VI = k => index ? index.getX(k) : k;
    // 1) 精确同位置
    const uid = new Int32Array(N);
    const map = new Map();
    const UX = [], UY = [], UZ = [];
    for (let i = 0; i < N; i++) {
      const k = Math.round(W[i*3] * 1e4) + ',' + Math.round(W[i*3+1] * 1e4) + ',' + Math.round(W[i*3+2] * 1e4);
      let u = map.get(k);
      if (u === undefined) { u = UX.length; map.set(k, u); UX.push(W[i*3]); UY.push(W[i*3+1]); UZ.push(W[i*3+2]); }
      uid[i] = u;
    }
    const NU = UX.length;
    const T0 = new Int32Array(triCount * 3);
    for (let t = 0; t < triCount * 3; t++) T0[t] = uid[VI(t)];
    const adj = new Set();
    for (let t = 0; t < triCount; t++) {
      const a = T0[t*3], b = T0[t*3+1], c = T0[t*3+2];
      for (const [q, r] of [[a, b], [b, c], [c, a]]) if (q !== r) adj.add(Math.min(q, r) + ',' + Math.max(q, r));
    }
    // 2) 几乎重合且不相邻的重复点 → 并查集焊接
    const par = new Int32Array(NU);
    for (let u = 0; u < NU; u++) par[u] = u;
    const find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    const tol = .0015;
    const hg = new Map();
    const hk = (x, y, z) => Math.floor(x / tol) + ',' + Math.floor(y / tol) + ',' + Math.floor(z / tol);
    for (let u = 0; u < NU; u++) { const k = hk(UX[u], UY[u], UZ[u]); let a = hg.get(k); if (!a) hg.set(k, a = []); a.push(u); }
    for (let u = 0; u < NU; u++) {
      const x = UX[u], y = UY[u], z = UZ[u];
      const bx = Math.floor(x / tol), by = Math.floor(y / tol), bz = Math.floor(z / tol);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
        const arr = hg.get((bx + a) + ',' + (by + b) + ',' + (bz + c));
        if (!arr) continue;
        for (const v of arr) {
          if (v <= u) continue;
          if (Math.hypot(UX[v] - x, UY[v] - y, UZ[v] - z) > tol) continue;
          if (adj.has(u + ',' + v)) continue;
          const ra = find(u), rb = find(v);
          if (ra !== rb) par[ra] = rb;
        }
      }
    }
    const cid = new Int32Array(NU);
    const cmap = new Map();
    const CX = [], CY = [], CZ = [], CN = [];
    for (let u = 0; u < NU; u++) {
      const r = find(u);
      let c = cmap.get(r);
      if (c === undefined) { c = CX.length; cmap.set(r, c); CX.push(0); CY.push(0); CZ.push(0); CN.push(0); }
      cid[u] = c;
      CX[c] += UX[u]; CY[c] += UY[u]; CZ[c] += UZ[u]; CN[c]++;
    }
    const U = CX.length;
    for (let c = 0; c < U; c++) { CX[c] /= CN[c]; CY[c] /= CN[c]; CZ[c] /= CN[c]; }
    let X = Float64Array.from(CX), Y = Float64Array.from(CY), Z = Float64Array.from(CZ);
    const T = new Int32Array(triCount * 3);
    for (let t = 0; t < triCount * 3; t++) T[t] = cid[T0[t]];
    const nbr = Array.from({ length: U }, () => new Set());
    for (let t = 0; t < triCount; t++) {
      const a = T[t*3], b = T[t*3+1], c = T[t*3+2];
      if (a === b || b === c || a === c) continue;
      nbr[a].add(b); nbr[a].add(c); nbr[b].add(a); nbr[b].add(c); nbr[c].add(a); nbr[c].add(b);
    }
    const NB = nbr.map(s => Array.from(s));
    const normals = () => {
      const nx = new Float64Array(U), ny = new Float64Array(U), nz = new Float64Array(U);
      for (let t = 0; t < triCount; t++) {
        const a = T[t*3], b = T[t*3+1], c = T[t*3+2];
        const ux = X[b]-X[a], uy = Y[b]-Y[a], uz = Z[b]-Z[a];
        const vx = X[c]-X[a], vy = Y[c]-Y[a], vz = Z[c]-Z[a];
        const cx = uy*vz - uz*vy, cy = uz*vx - ux*vz, cz = ux*vy - uy*vx;
        for (const q of [a, b, c]) { nx[q] += cx; ny[q] += cy; nz[q] += cz; }
      }
      for (let u = 0; u < U; u++) { const l = Math.hypot(nx[u], ny[u], nz[u]) || 1; nx[u] /= l; ny[u] /= l; nz[u] /= l; }
      return [nx, ny, nz];
    };
    let [NX, NY, NZ] = normals();
    const side = new Float32Array(U);
    for (let u = 0; u < U; u++) side[u] = 1 - sstep(.48, .74, NY[u]);
    // 邻域平滑：磨圆规则折面棱线
    const iters = isBoulder ? 14 : 12;
    const lam = .55;
    for (let it = 0; it < iters; it++) {
      const nX = Float64Array.from(X), nY = Float64Array.from(Y), nZ = Float64Array.from(Z);
      for (let u = 0; u < U; u++) {
        const w = side[u];
        if (w <= 0 || NB[u].length === 0) continue;
        let ax = 0, ay = 0, az = 0;
        for (const v of NB[u]) { ax += X[v]; ay += Y[v]; az += Z[v]; }
        const k = NB[u].length;
        nX[u] = X[u] + (ax / k - X[u]) * lam * w;
        nY[u] = Y[u] + (ay / k - Y[u]) * lam * w;
        nZ[u] = Z[u] + (az / k - Z[u]) * lam * w;
      }
      X = nX; Y = nY; Z = nZ;
    }
    [NX, NY, NZ] = normals();
    const amp = isBoulder ? .06 : .07;
    let moved = 0, maxD = 0;
    for (let u = 0; u < U; u++) {
      const w = side[u];
      if (w <= 0) continue;
      const x = X[u], y = Y[u], z = Z[u];
      const wx = x + .6 * (fbm(x * .45 + 3.1, y * .45, z * .45) - .5) * 2;
      const wy = y + .4 * (fbm(x * .45, y * .45 + 7.3, z * .45 + 1.7) - .5) * 2;
      const wz = z + .6 * (fbm(x * .45 + 8.8, y * .45 + 2.6, z * .45 + 4.4) - .5) * 2;
      const big = (fbm(wx * .5 + 1.7, wy * .45 + 4.2, wz * .5 + 2.9) - .5) * 2;
      const lump = (fbm(wx * 1.1 + 4.4, wy * 1.0 + 2.2, wz * 1.1 + 8.1) - .5) * 2;
      const pit = (fbm(wx * 2.2 + 1.1, wy * 2.0 + 6.6, wz * 2.2 + 3.5) - .5) * 2;
      let d = amp * (1.0 * big + .8 * Math.tanh(lump * 1.8) + .35 * pit) * w;
      d = Math.max(-.12, Math.min(.12, d));
      X[u] += NX[u] * d; Y[u] += NY[u] * d; Z[u] += NZ[u] * d;
      moved++; maxD = Math.max(maxD, Math.abs(d));
    }
    for (let i = 0; i < N; i++) {
      const c = cid[uid[i]];
      p.set(X[c], Y[c], Z[c]).applyMatrix4(inv);
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    pos.needsUpdate = true;
    geo.deleteAttribute('normal'); geo.computeVertexNormals();
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    [NX, NY, NZ] = normals();
    const nmInv = new THREE.Matrix3().getNormalMatrix(mw).invert();
    const nv = new THREE.Vector3();
    const smN = new Float32Array(N * 3), sd = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const c = cid[uid[i]];
      nv.set(NX[c], NY[c], NZ[c]).applyMatrix3(nmInv).normalize();
      smN[i*3] = nv.x; smN[i*3+1] = nv.y; smN[i*3+2] = nv.z;
      sd[i] = side[c];
    }
    geo.setAttribute('aSmoothN', new THREE.BufferAttribute(smN, 3));
    geo.setAttribute('aSide', new THREE.BufferAttribute(sd, 1));
    return [moved, +maxD.toFixed(3), N, NU, U];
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
