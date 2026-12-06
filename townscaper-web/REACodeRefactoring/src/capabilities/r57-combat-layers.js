/**
 * r57-combat-layers.js — 第 57 批 combat 组显示层工厂（主线程，可 import three）。
 * FACTORIES[name](host) → { refresh(world), update(dt), dispose(), count }
 *
 * 全部不依赖 DOM：贴图一律由纯软件光栅（rasterBadge / DecalField.renderToBuffer）写进 DataTexture，Node 里可直接测。
 * 宿主 World 可以是库里的 World，也可以是只有 grid/solid/rock 的游戏副本（层高统一 top × levelHeight）。
 */
import * as THREE from 'three';
import { ballisticShots, bindChainHost, badgeAnchors, decalCells } from './r57-combat.js';
import { buildLUT, integrate, MEASURED as BALLISTIC } from '../core/ballistic-lut.js';
import { buildChain, MEASURED as BIND, DERIVED as BIND_D } from '../core/bind-chain.js';
import { ClockCell, Pace, Refiner, convexHull, MEASURED as CLOCK } from '../core/job-clock.js';
import { BADGE, rasterBadge, layoutBadges, spriteScaleForPixels } from '../badnorth/order-badge.js';
import { worldBloodField, densityAt, BloodField } from '../badnorth/blood-field.js';
import { DecalField } from '../core/decal-field.js';

const cellsOf = (w) => w.grid?.cells ?? w.cells;
const topOf = (w, id) => { const m = w.solid[id]; return m === 0 ? 0 : 32 - Math.clz32(m); };
const builtOf = (w, id) => { const t = topOf(w, id); return t > 0 && !!w.rock && ((w.rock[id] >> (t - 1)) & 1) === 0; };
const lhOf = (host) => host.levelHeight ?? 0.5;
/** 能力 match 用的是 w.grid.cells；游戏副本可能只有 cells，统一包一层 */
const asCapWorld = (w) => (w.grid ? w : { grid: { cells: cellsOf(w) }, solid: w.solid, rock: w.rock ?? new Uint16Array(w.solid.length) });

/** sRGB 数值 → 线性（顶点色/混合在帧缓冲的 sRGB 空间里才是"乘这么多"） */
const srgbColor = new THREE.Color();
const linear = (r, g, b) => { srgbColor.setRGB(r, g, b, THREE.SRGBColorSpace); return [srgbColor.r, srgbColor.g, srgbColor.b]; };

function disposeObj(o) {
  o.traverse?.((x) => { x.geometry?.dispose?.(); const m = x.material; if (m) { m.map?.dispose?.(); m.dispose?.(); } });
}

export const FACTORIES = {
  /**
   * 816332161036984320 阻力弹道查找表：发射点 → 最近岸格的竖直面里画 90°→0° 每 5° 一条弧（buildLUT），
   * 每条弧从表尾按同一阻力继续积分到目标高度；落点离目标最近的低弧加亮，一颗弹丸沿它循环飞。
   * 世界缩放 k：让 45° 附近的最远射程 ≈ 目标距离 × 1.25（目标总在扇面内）。
   */
  ballisticlut(host) {
    const group = new THREE.Group(); group.name = 'r57-ballistic-lut';
    host.scene.add(group);
    const lineMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false });
    const ballMat = new THREE.MeshBasicMaterial({ color: '#ffd36b', toneMapped: false });
    let shots = [], balls = [];
    const continueTo = (pts, yStop, { speed, drag, g }) => {
      const out = pts.slice();
      let [x, y, vx, vy] = out[out.length - 1];
      const dt = 1 / 120;
      for (let i = 0; i < 2400 && y > yStop; i++) {
        vx += -drag * vx * dt; vy += (-drag * vy - g) * dt; x += vx * dt; y += vy * dt;
        if (i % 6 === 5 || y <= yStop) out.push([x, y, vx, vy]);
      }
      return out;
    };
    return {
      refresh(w) {
        for (const o of [...group.children]) { group.remove(o); o.geometry?.dispose(); }
        shots = []; balls = [];
        const cells = cellsOf(w), lh = lhOf(host);
        const params = { speed: BALLISTIC.startSpeed, drag: BALLISTIC.drag, g: 9.81 };
        const lut = buildLUT({ ...params, spacing: 0.08 });
        const maxR = Math.max(...lut.table.map((t) => t[t.length - 1][0]));
        for (const s of ballisticShots(asCapWorld(w))) {
          const F = cells[s.from], T = cells[s.to];
          const dx = T.cx - F.cx, dz = T.cz - F.cz, L = Math.hypot(dx, dz);
          const ux = dx / L, uz = dz / L, k = (L * 1.25) / maxR;
          const y0 = s.h0 * lh + 0.05, y1 = s.h1 * lh;
          const yStop = (y1 - y0) / k;
          const arcs = lut.table.map((t) => continueTo(t, yStop, params));
          const land = (a) => a[a.length - 1][0] * k;
          // 查表：从低角往上找落点夹住目标的相邻两条（优先低弧直射，够不着才用高弧），再在两角之间二分细化
          // （表负责"挑哪一档"，细化负责"落准"）；一档都夹不住时退回落点最近的那条
          let best = 0, be = Infinity;
          arcs.forEach((a, i) => { const e = Math.abs(land(a) - L); if (e < be) { be = e; best = i; } });
          let angle = lut.angles[best], arc = arcs[best];
          for (let i = arcs.length - 2; i >= 0; i--) {
            const hiA = lut.angles[i], loA = lut.angles[i + 1];
            const rHi = land(arcs[i]), rLo = land(arcs[i + 1]);
            if ((rHi - L) * (rLo - L) > 0) continue;
            let a0 = loA, a1 = hiA;
            for (let it = 0; it < 24; it++) {
              const m = (a0 + a1) / 2, r = land(continueTo(integrate({ ...params, angleDeg: m }), yStop, params));
              if ((r - L) * (rLo - L) > 0) a0 = m; else a1 = m;
            }
            angle = (a0 + a1) / 2;
            arc = continueTo(integrate({ ...params, angleDeg: angle }), yStop, params);
            be = Math.abs(land(arc) - L);
            break;
          }
          const pos = [], col = [];
          [...arcs, arc].forEach((a, i) => {
            const hi = i === arcs.length, c = hi ? [1, 0.85, 0.42] : [0.45, 0.78, 0.84];
            for (let j = 1; j < a.length; j++) {
              for (const p of [a[j - 1], a[j]]) { pos.push(F.cx + ux * p[0] * k, y0 + p[1] * k, F.cz + uz * p[0] * k); col.push(...c); }
            }
          });
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
          const lines = new THREE.LineSegments(geo, lineMat); lines.frustumCulled = false; group.add(lines);
          const path = arc.map((p) => new THREE.Vector3(F.cx + ux * p[0] * k, y0 + p[1] * k, F.cz + uz * p[0] * k));
          const ball = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), ballMat);
          ball.position.copy(path[0]); group.add(ball);
          balls.push({ ball, path, t: 0 });
          shots.push({ ...s, angle, landErr: be, k });
        }
      },
      update(dt = 1 / 60) {
        for (const b of balls) {
          b.t = (b.t + Math.min(0.1, dt) * 30) % b.path.length;   // 每秒 30 个等弧长样点
          const i = Math.floor(b.t), f = b.t - i, a = b.path[i], c = b.path[Math.min(b.path.length - 1, i + 1)];
          b.ball.position.lerpVectors(a, c, f);
        }
      },
      dispose() { host.scene.remove(group); disposeObj(group); lineMat.dispose(); ballMat.dispose(); },
      get count() { return shots.length; },
      get shots() { return shots; },
    };
  },

  /**
   * 1724449858369568780 bool → Select → LerpTowards → Compose → Event：最高建筑顶立一根杆，
   * 标牌高度 = Event 发出的 Vector2.y 线性映射到杆上（onFalse 在顶、onTrue 在底）。
   * 到位后停 DERIVED.toggleAt（≈1.52s，片子里按钮被按下前的空档）再翻 bool。
   */
  bindchain(host) {
    const group = new THREE.Group(); group.name = 'r57-bind-chain';
    host.scene.add(group);
    const poleMat = new THREE.MeshBasicMaterial({ color: '#4a4f5c' });
    const plateMat = new THREE.MeshBasicMaterial({ color: '#f1c45b' });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 8), poleMat);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.04), plateMat);
    group.add(pole, plate); group.visible = false;
    const H = 1.6, span = BIND.onFalse - BIND.onTrue;
    let base = 0, chain = null, state = false, hold = 0, events = 0;
    const place = (v) => { plate.position.y = base + 0.12 + ((v[1] - BIND.onTrue) / span) * (H - 0.24); events++; };
    return {
      refresh(w) {
        const c = bindChainHost(asCapWorld(w));
        group.visible = !!c; if (!c) return;
        base = topOf(w, c.id) * lhOf(host);
        pole.scale.y = H; pole.position.set(c.cx, base + H / 2, c.cz);
        plate.position.set(c.cx + 0.2, 0, c.cz);
        chain = buildChain({ onEvent: place }); state = false; hold = 0; events = 0;
        place([BIND.composeIn0, BIND.onFalse]);
      },
      update(dt = 1 / 60) {
        if (!chain) return;
        const d = Math.min(0.1, dt);
        if (chain.settled) {
          hold += d;
          if (hold >= BIND_D.toggleAt) { hold = 0; state = !state; chain.toggle(state); }
        }
        chain.tick(d);
      },
      dispose() { host.scene.remove(group); disposeObj(group); },
      get count() { return events; },
      get chain() { return chain; },
    };
  },

  /**
   * 1670064751181791233 共享时钟 + deadline 消费：主线程 update(dt) 把累计时间写进 ClockCell，
   * Pace 按"秒数 × stepPerSec + 小数结转"给出本帧步数，Refiner 每步拆一个最大三角形。
   * 线框铺在岛凸包上（最高层之上，深度测试关闭，片子里是 1px 定宽调试线）；拆满 maxSteps 后换代重来。
   */
  jobclock(host, { stepPerSec = CLOCK.stepPerSec, maxSteps = 240 } = {}) {
    const mat = new THREE.LineBasicMaterial({ color: new THREE.Color().setRGB(...CLOCK.line.map((v) => v / 255), THREE.SRGBColorSpace), transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, toneMapped: false });
    const mesh = new THREE.LineSegments(new THREE.BufferGeometry(), mat);
    mesh.name = 'r57-job-clock'; mesh.renderOrder = 9; mesh.frustumCulled = false;
    host.scene.add(mesh);
    let hull = [], refiner = null, clock = new ClockCell({ shared: true }), pace = null, t = 0, y = 0, edges = 0;
    const rebuild = () => {
      const pos = [];
      for (const [a, b] of refiner.edges()) { const p = refiner.verts[a], q = refiner.verts[b]; pos.push(p[0], y, p[1], q[0], y, q[1]); }
      mesh.geometry.dispose();
      mesh.geometry = new THREE.BufferGeometry();
      mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      edges = pos.length / 6;
    };
    const restart = () => { refiner = new Refiner(hull); clock.reset(t); pace = new Pace(clock, { stepPerSec }); rebuild(); };
    return {
      refresh(w) {
        const land = cellsOf(w).filter((c) => topOf(w, c.id) > 0);
        mesh.visible = land.length >= 3;
        if (!mesh.visible) { refiner = null; edges = 0; return; }
        hull = convexHull(land.map((c) => [c.cx, c.cz]));
        y = Math.max(...land.map((c) => topOf(w, c.id))) * lhOf(host) + 0.06;
        restart();
      },
      update(dt = 1 / 60) {
        if (!refiner) return;
        t += Math.max(0, dt);
        clock.write(t);                    // 主线程：每帧写一次
        const n = pace.advance();          // job 侧：读同一格时间
        let changed = false;
        for (let i = 0; i < n; i++) { if (refiner.splitOnce()) { clock.bumpStep(); changed = true; } }
        if (refiner.step >= maxSteps) restart();
        else if (changed) rebuild();
      },
      dispose() { host.scene.remove(mesh); mesh.geometry.dispose(); mat.dispose(); },
      get count() { return edges; },
      get clock() { return clock; },
      get refiner() { return refiner; },
    };
  },

  /**
   * 827561690896162816 小队命令旗：岸格上方的 Sprite（sizeAttenuation:false → 永远同一屏幕像素尺寸），
   * 贴图来自纯软件 rasterBadge；有相机时把锚点投到屏幕跑 layoutBadges，竖向避让量写进 sprite.center（纯屏幕位移）。
   */
  orderbadge(host) {
    const group = new THREE.Group(); group.name = 'r57-order-badge';
    host.scene.add(group);
    const SCALE = 2;
    const tex = {};
    for (const st of ['order', 'rally', 'routed']) {
      const r = rasterBadge(st, { scale: SCALE });
      const flipped = new Uint8Array(r.data.length), row = r.width * 4;
      for (let y = 0; y < r.height; y++) flipped.set(r.data.subarray(y * row, (y + 1) * row), (r.height - 1 - y) * row);
      const t = new THREE.DataTexture(flipped, r.width, r.height, THREE.RGBAFormat);
      t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
      tex[st] = { t, w: r.width / SCALE, h: r.height / SCALE };
    }
    const STATES = ['order', 'order', 'rally', 'order', 'routed', 'order'];
    let items = [];
    const v = new THREE.Vector3();
    const sizeSprites = () => {
      const cam = host.camera, vh = host.viewportHeight?.() ?? 800;
      for (const it of items) {
        const { w, h } = tex[it.state];
        let sy;
        if (cam?.isOrthographicCamera) sy = (h * (cam.top - cam.bottom)) / (cam.zoom * vh);
        else sy = spriteScaleForPixels(h, vh, cam?.fov ?? 50);
        it.sprite.scale.set((sy * w) / h, sy, 1);
      }
    };
    return {
      refresh(w) {
        for (const it of items) { group.remove(it.sprite); it.sprite.material.dispose(); }
        items = [];
        const cells = cellsOf(w), lh = lhOf(host);
        badgeAnchors(asCapWorld(w)).forEach((id, i) => {
          const c = cells[id], state = STATES[i % STATES.length];
          const mat = new THREE.SpriteMaterial({ map: tex[state].t, sizeAttenuation: false, depthTest: false, depthWrite: false, transparent: true, toneMapped: false });
          const sprite = new THREE.Sprite(mat); sprite.renderOrder = 20;
          sprite.position.set(c.cx, topOf(w, id) * lh + 0.35, c.cz);
          sprite.center.set(0.5, -(0.45 * BADGE.h) / tex[state].h);
          group.add(sprite);
          items.push({ id, state, sprite, extra: 0 });
        });
        sizeSprites();
      },
      update() {
        if (!items.length) return;
        sizeSprites();
        const cam = host.camera;
        if (!cam) return;
        const vh = host.viewportHeight?.() ?? 800, vw = host.viewportWidth?.() ?? vh;
        cam.updateMatrixWorld?.();
        const squads = items.map((it, i) => {
          v.copy(it.sprite.position).project(cam);
          return { i, state: it.state, x: (v.x * 0.5 + 0.5) * vw, y: (-v.y * 0.5 + 0.5) * vh };
        });
        for (const s of layoutBadges(squads)) {
          const it = items[s.i], { h } = tex[it.state];
          it.extra = Math.max(0, (s.y - BADGE.h * 1.45) - s.by);
          it.sprite.center.y = -(0.45 * BADGE.h + it.extra) / h;
        }
      },
      dispose() { host.scene.remove(group); for (const it of items) it.sprite.material.dispose(); for (const k in tex) tex[k].t.dispose(); },
      get count() { return items.length; },
      get items() { return items; },
    };
  },

  /**
   * 912691357440978945 血迹密度场：worldBloodField 在岛包围盒上叠出密度，裸露地面顶按格心扇形三角化，
   * 顶点色 = factor(密度)（逐顶点采样，格与格之间连续），MultiplyBlending 乘到地面上。
   * 第 58 批：不再一次性铺满——同参数的场按 battleSeconds（片子 23.3s）把每滩排时间落下，update(dt) 推进
   * field.advance（主盘 2.4s 渗开、0.335s 上色、卫星滴错开鼓出；原版无淡出），每 1/15s 重算顶点色；
   * 几何按终态染血格建，放够久后颜色与静态版逐值相同。host.animate=false 退回静态终态；host.battleSeconds 可改时长。
   */
  bloodfield(host) {
    const battleSeconds = host.battleSeconds ?? 23.3, recolorHz = 15;
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    mesh.name = 'r57-blood-field'; mesh.renderOrder = 3; mesh.frustumCulled = false;
    host.scene.add(mesh);
    const f = new BloodField(1, 1);
    const animate = host.animate !== false;
    let stained = 0, result = null, timed = null, xz = [], acc = 0, settled = true;
    const recolor = () => {
      const col = mesh.geometry.getAttribute('color');
      if (!col || !timed) return;
      const a = col.array;
      for (let v = 0; v < xz.length; v += 2) { const c = linear(...f.factor(densityAt(timed, xz[v], xz[v + 1]))); a[v / 2 * 3] = c[0]; a[v / 2 * 3 + 1] = c[1]; a[v / 2 * 3 + 2] = c[2]; }
      col.needsUpdate = true;
    };
    return {
      refresh(w) {
        result = worldBloodField(asCapWorld(w));
        timed = animate ? worldBloodField(asCapWorld(w), { battleSeconds }) : null;
        const pos = [], col = [], lh = lhOf(host);
        stained = 0; xz = []; acc = 0;
        // 没有陆地（空场景 / 纯海）→ 没有血迹场：清空几何，不推进动画
        if (!result.field) { timed = null; settled = true; mesh.geometry.dispose(); mesh.geometry = new THREE.BufferGeometry(); return; }
        if (!timed?.field) timed = null;
        settled = !timed;
        const colorAt = (x, z) => linear(...f.factor(densityAt(result, x, z)));
        for (const c of cellsOf(w)) {
          const t = topOf(w, c.id);
          if (!t || builtOf(w, c.id)) continue;
          const ds = c.pts.map((p) => densityAt(result, p.x, p.z));
          if (Math.max(result.cellDensity[c.id], ...ds) <= 0.012) continue;
          stained++;
          const y = t * lh + 0.012, cc = colorAt(c.cx, c.cz);
          for (let i = 0; i < c.pts.length; i++) {
            const p = c.pts[i], q = c.pts[(i + 1) % c.pts.length];
            pos.push(c.cx, y, c.cz, q.x, y, q.z, p.x, y, p.z);
            col.push(...cc, ...colorAt(q.x, q.z), ...colorAt(p.x, p.z));
            xz.push(c.cx, c.cz, q.x, q.z, p.x, p.z);
          }
        }
        mesh.geometry.dispose();
        mesh.geometry = new THREE.BufferGeometry();
        mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        mesh.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        if (timed) { timed.field.advance(0); recolor(); }
      },
      update(dt = 0) {
        if (settled || !timed) return;
        acc += dt;
        if (acc < 1 / recolorHz) return;
        const active = timed.field.advance(acc); acc = 0;
        recolor();
        if (!active && timed.field.time >= battleSeconds) settled = true;
      },
      dispose() { host.scene.remove(mesh); mesh.geometry.dispose(); mat.dispose(); },
      get count() { return stained; },
      get result() { return result; },
      get timed() { return timed; },
      get time() { return timed ? timed.field.time : Infinity; },
      get settled() { return settled; },
    };
  },

  /**
   * 1427721874490933250 逐格持续叠贴花：1 世界单位 = 1 格 = 16px，16×16 格一张 DataTexture 平铺（世界 xz 平面投影）。
   * 每 1/12 秒（"on twos" 的定格手感）step 一次再软件重画（pad=2 出血）；maxDecals 900 淘汰最老的。
   */
  decalboil(host, { tiles = 16, tilePx = 16, fps = 12, maxDecals = 900, warmup = 100 } = {}) {
    const field = new DecalField({ cols: tiles, rows: tiles, tilePx, stampSize: 24, scale: 0.55, maxDecals });
    for (let i = 0; i < warmup; i++) field.step();
    const buf = { width: field.w, height: field.h, data: new Uint8ClampedArray(field.w * field.h * 4) };
    field.renderToBuffer({ pad: 2, out: buf, wrap: true });
    const tex = new THREE.DataTexture(buf.data, field.w, field.h, THREE.RGBAFormat);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.88, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    mesh.name = 'r57-decal-boil'; mesh.renderOrder = 2; mesh.frustumCulled = false;
    host.scene.add(mesh);
    let acc = 0, cellsN = 0;
    return {
      refresh(w) {
        const cells = cellsOf(w), pos = [], uv = [], lh = lhOf(host);
        const ids = decalCells(asCapWorld(w));
        cellsN = ids.length;
        for (const id of ids) {
          const c = cells[id], y = topOf(w, id) * lh + 0.01;
          for (let i = 0; i < c.pts.length; i++) {
            const p = c.pts[i], q = c.pts[(i + 1) % c.pts.length];
            pos.push(c.cx, y, c.cz, q.x, y, q.z, p.x, y, p.z);
            uv.push(c.cx / tiles, c.cz / tiles, q.x / tiles, q.z / tiles, p.x / tiles, p.z / tiles);
          }
        }
        mesh.geometry.dispose();
        mesh.geometry = new THREE.BufferGeometry();
        mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        mesh.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      },
      update(dt = 1 / 60) {
        acc += Math.min(0.25, Math.max(0, dt));
        if (acc < 1 / fps) return;
        acc %= 1 / fps;
        field.step();
        field.renderToBuffer({ pad: 2, out: buf, wrap: true });
        tex.needsUpdate = true;
      },
      dispose() { host.scene.remove(mesh); mesh.geometry.dispose(); mat.dispose(); tex.dispose(); },
      get count() { return cellsN; },
      get field() { return field; },
    };
  },
};
