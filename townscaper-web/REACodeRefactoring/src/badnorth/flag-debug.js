/**
 * flag-debug.js — 军旗 / 风场调试叠加层（片 926890207298899969 与 926834721392340992 的画面形制）。
 *
 * 依据（两片都是**调试视图**，不是成品渲染）：
 *   926890207298899969（389f，"I build a custom mesh for the flag using a bezier curve along virtual wind particles"）
 *     - f0050 原尺寸：旗面是一条**竖直拉出的带子**，上面覆**白色竖线框**（11 根竖线 = SEG 10 → 11 列顶点）、
 *       带内 3 个**白点** = 三个虚拟风粒子、右上角**红线** = 风矢；相机绕旗走，条带本身随贝塞尔动。
 *     - 全片在「旗子近景」与「白色体块地形」之间硬切（f0020–0029 / f0104–0116 / f0277–0287）。
 *   926834721392340992（776f，"I built a wind system to get them flapping just right"）
 *     - f0460 起出现**黑点节点 + 灰三角连线 + 红色风曲线**（风场/导航场网格），f0700 三面旗鼓包相位互不相同。
 *
 * 本仓此前**没有任何调试叠加层入口**（`grep -rn "flagdebug|windDebug"` 零命中），两片的 note 都挂着
 * 「仍缺调试叠加层」。本模块只做只读可视化：不碰旗面几何、不碰风场取值、不碰碰撞。
 *
 * 叠加层四件（分别对应片内可数的东西）：
 *   1. `wire`   —— 旗面条带线框：每面旗 (SEG+1) 根竖线 + 上下两条走线（各 SEG 段）= 31 段；
 *   2. `dots`   —— 三个虚拟风粒子（白点）；
 *   3. `wind`   —— 旗杆顶的红色风矢（方向 = atmosphere.sample，长度固定，不随阵风抖）；
 *   4. `field`  —— 风场格点：黑点 + 相邻格点灰连线 + 红色短矢（片 776 的地面网格）。
 */

import * as THREE from 'three';

const VERT = '#ffffff';
const WIND = '#e8563f';
const GRID = '#16161a';
const EDGE = '#8e8e96';

export class FlagDebugOverlay {
  constructor({ seg = 10, parent } = {}) {
    this.seg = seg;
    this.group = new THREE.Group();
    this.group.name = 'flagDebug';
    this.group.renderOrder = 30;
    this.perFlag = new Map();
    this.field = null;
    this.visible = true;
    parent?.add(this.group);
  }

  get flagCount() { return this.perFlag.size; }

  /** 为一面旗准备线框/白点/风矢；已存在则复用。 */
  attach(flagGroup, cloth) {
    if (this.perFlag.has(flagGroup.uuid)) return this.perFlag.get(flagGroup.uuid);
    const seg = this.seg;
    const wireGeo = new THREE.BufferGeometry();
    wireGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((seg + 1 + seg * 2) * 2 * 3), 3));
    const wire = new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: VERT, transparent: true, opacity: 0.9, depthWrite: false }));
    wire.frustumCulled = false;

    const dotGeo = new THREE.BufferGeometry();
    dotGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 3), 3));
    const dots = new THREE.Points(dotGeo, new THREE.PointsMaterial({ color: VERT, size: 0.035, sizeAttenuation: true, depthWrite: false }));

    const windGeo = new THREE.BufferGeometry();
    windGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * 3), 3));
    const wind = new THREE.LineSegments(windGeo, new THREE.LineBasicMaterial({ color: WIND, depthWrite: false }));

    this.group.add(wire, dots, wind);
    const rec = { flagGroup, cloth, wire, dots, wind };
    this.perFlag.set(flagGroup.uuid, rec);
    return rec;
  }

  /** 每帧：从旗面几何直接抄顶点，线框永远贴着真实条带（不是另建一份）。 */
  updateStrip(flagGroup) {
    const rec = this.perFlag.get(flagGroup.uuid);
    if (!rec) return null;
    const seg = this.seg, src = rec.cloth.geometry.attributes.position;
    const pos = rec.wire.geometry.attributes.position;
    let k = 0;
    const put = (a, b) => {
      pos.setXYZ(k++, a.x, a.y, a.z);
      pos.setXYZ(k++, b.x, b.y, b.z);
    };
    const top = (i) => new THREE.Vector3(src.getX(i * 2), src.getY(i * 2), src.getZ(i * 2));
    const bot = (i) => new THREE.Vector3(src.getX(i * 2 + 1), src.getY(i * 2 + 1), src.getZ(i * 2 + 1));
    for (let i = 0; i <= seg; i++) put(top(i), bot(i));                  // (SEG+1) 根竖线
    for (let i = 0; i < seg; i++) { put(top(i), top(i + 1)); put(bot(i), bot(i + 1)); }   // 上下两条走线
    pos.needsUpdate = true;
    rec.wire.geometry.computeBoundingSphere();
    return { vertical: seg + 1, horizontal: seg * 2, segments: pos.count / 2 };
  }

  updateParticles(flagGroup, P) {
    const rec = this.perFlag.get(flagGroup.uuid);
    if (!rec) return 0;
    const pos = rec.dots.geometry.attributes.position;
    for (let i = 0; i < 3; i++) {
      const p = P[i] || { x: 0, y: 0, z: 0 };
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    pos.needsUpdate = true;
    rec.dots.geometry.computeBoundingSphere();
    return 3;
  }

  updateWind(flagGroup, origin, dir, len = 0.12) {
    const rec = this.perFlag.get(flagGroup.uuid);
    if (!rec) return 0;
    const pos = rec.wind.geometry.attributes.position;
    pos.setXYZ(0, origin.x, origin.y, origin.z);
    pos.setXYZ(1, origin.x + dir.x * len, origin.y + dir.y * len, origin.z + dir.z * len);
    pos.needsUpdate = true;
    rec.wind.geometry.computeBoundingSphere();
    return 1;
  }

  /**
   * 风场格点（片 776）：在 `bounds` 方块内按 n×n 采 `sampler(x,y,z)`，画黑点 + 邻接灰线 + 红短矢。
   * 只读采样，不改风场。
   */
  setField(sampler, { center, half = 1.2, y = 0.5, n = 14, arrow = 0.06, heightAt = null, lift = 0.03 } = {}) {
    this.clearField();
    const pts = [], edges = [], arrows = [];
    const at = [];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const x = center.x - half + (2 * half * i) / (n - 1);
        const z = center.z - half + (2 * half * j) / (n - 1);
        const y2 = heightAt ? (heightAt(x, z) ?? y) + lift : y;
        const p = new THREE.Vector3(x, y2, z);
        at.push(p);
        pts.push(x, y2, z);
        const v = sampler(x, y2, z) || { x: 1, y: 0, z: 0 };
        arrows.push(x, y2, z, x + v.x * arrow, y2 + v.y * arrow, z + v.z * arrow);
      }
    }
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const a = at[i * n + j];
        if (i + 1 < n) { const b = at[(i + 1) * n + j]; edges.push(a.x, a.y, a.z, b.x, b.y, b.z); }
        if (j + 1 < n) { const b = at[i * n + j + 1]; edges.push(a.x, a.y, a.z, b.x, b.y, b.z); }
      }
    }
    const g = new THREE.Group();
    const dotGeo = new THREE.BufferGeometry();
    dotGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
    const dots = new THREE.Points(dotGeo, new THREE.PointsMaterial({ color: GRID, size: 0.05, sizeAttenuation: true, depthWrite: false }));
    const edgeGeo = new THREE.BufferGeometry();
    edgeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(edges), 3));
    const edgeLines = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: EDGE, transparent: true, opacity: 0.55, depthWrite: false }));
    const arrowGeo = new THREE.BufferGeometry();
    arrowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arrows), 3));
    const arrowLines = new THREE.LineSegments(arrowGeo, new THREE.LineBasicMaterial({ color: WIND, depthWrite: false }));
    for (const o of [dots, edgeLines, arrowLines]) o.frustumCulled = false;
    g.add(dots, edgeLines, arrowLines);
    this.group.add(g);
    this.field = { dots: n * n, edges: edges.length / 6, arrows: arrows.length / 6, n, group: g };
    return this.field;
  }

  clearField() {
    if (!this.field) return;
    this.group.remove(this.field.group);
    this.field.group.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    this.field = null;
  }

  setVisible(on) {
    this.visible = !!on;
    this.group.visible = this.visible;
    return this.visible;
  }

  stats() {
    const seg = this.seg;
    const first = this.perFlag.values().next().value;
    return {
      visible: this.visible,
      flags: this.perFlag.size,
      perFlag: { vertical: seg + 1, horizontal: seg * 2, segments: seg + 1 + seg * 2 },
      wireSegments: first ? first.wire.geometry.attributes.position.count / 2 : 0,
      particles: first ? first.dots.geometry.attributes.position.count : 0,
      windArrows: first ? first.wind.geometry.attributes.position.count / 2 : 0,
      field: this.field ? { dots: this.field.dots, edges: this.field.edges, arrows: this.field.arrows, n: this.field.n } : null,
      colors: { wire: VERT, wind: WIND, grid: GRID, edge: EDGE },
    };
  }
}
