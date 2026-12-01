/**
 * r57-build-layers.js — 第 57 批 build 组显示层工厂（主线程，可 import three）。
 * FACTORIES[name](host) → { refresh(world), update(dt), dispose(), count }
 * 几何/规则全部来自 src/build/*.js、src/life/*.js 的纯函数，这里只把结果搭成 three 网格。
 */
import * as THREE from 'three';
import { BUILD } from '../core/palette.js';
import { worldBuildModules, planBuild, createBuild, stepBuild, isOpenTop, passIndexOf, INTERIOR, FOAM } from '../build/build-anim.js';
import { candleSpotsFromWorld, makeCandles, paintCandle, MEASURED as CANDLE } from '../life/candle-props.js';
import { findWorldYards, worldBackyard, cellPitch } from '../build/backyard.js';
import { worldWireSpans, MEASURED as WIRE } from '../life/italian-wires.js';
import { worldCaps, capPlan, MEASURED as CAP } from '../build/light-cap.js';
import { worldStilts, legShade, reflectionRamp, MEASURED as STILT } from '../build/stilts.js';
import { worldFrames, STAGE, RATIO } from '../build/timber-frame.js';

const rgb = (c) => new THREE.Color(c[0] / 255, c[1] / 255, c[2] / 255);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const setT = (mesh, i, x, y, z, sx, sy, sz, ry = 0, rz = 0) => {
  _q.setFromEuler(_e.set(0, ry, rz)); _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)); mesh.setMatrixAt(i, _m);
};
const instanced = (geo, n, mat) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); m.count = n; m.frustumCulled = false; return m; };
function groupLayer(host, name) {
  const g = new THREE.Group(); g.name = name; host.scene.add(g);
  const clear = () => { for (const o of [...g.children]) { g.remove(o); o.geometry?.dispose?.(); if (o.material && !o.material.userData.keep) o.material.dispose?.(); } };
  return { g, clear, dispose: () => { clear(); host.scene.remove(g); } };
}

export const FACTORIES = {
  /** 818857408848130048 / 802496920790777856：分趟回放整岛的建造；盖板前是 #232222 敞口黑盒，最后一趟才出白岸线。 */
  'build-anim'(host) {
    const L = host.levelHeight ?? 0.5, G = groupLayer(host, 'r57-build-anim');
    let st = null, mesh = null, interior = null, hold = 0, n = 0;
    const mat = new THREE.MeshBasicMaterial({ vertexColors: false });
    return {
      refresh(world) {
        G.clear();
        const { modules } = worldBuildModules(world), plan = planBuild(modules), p = cellPitch(world) * 0.92;
        n = plan.order.length;
        if (!n) { st = null; return; }
        let x0 = Infinity, x1 = -Infinity;
        for (const m of modules) { x0 = Math.min(x0, m.x); x1 = Math.max(x1, m.x); }
        const foamW = Math.max(0.03, FOAM.widthRatio * (x1 - x0));
        mesh = instanced(new THREE.BoxGeometry(1, 1, 1), n, mat);
        const col = { plate: new THREE.Color(BUILD.path), wall: new THREE.Color(BUILD.plaster), deck: new THREE.Color(BUILD.roof), trim: new THREE.Color(BUILD.roofTrim), foam: new THREE.Color(FOAM.color) };
        plan.order.forEach((m, i) => {
          const c = world.cells[m.cell];
          if (m.kind === 'plate') setT(mesh, i, c.cx, m.z * L - 0.03, c.cz, p, 0.06, p);
          else if (m.kind === 'wall') setT(mesh, i, c.cx, (m.z - 0.5) * L, c.cz, p * 0.98, L * 0.98, p * 0.98);
          else if (m.kind === 'deck') setT(mesh, i, c.cx, m.z * L + 0.03, c.cz, p, 0.06, p);
          else if (m.kind === 'trim') setT(mesh, i, c.cx, m.z * L - 0.05, c.cz, p * 1.06, 0.05, p * 1.06);
          else {
            const a = c.pts[m.edge], b = c.pts[(m.edge + 1) % c.n], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
            const ox = mx - c.cx, oz = mz - c.cz, ol = Math.hypot(ox, oz) || 1;
            setT(mesh, i, mx + (ox / ol) * foamW / 2, m.z * L + 0.01, mz + (oz / ol) * foamW / 2, Math.hypot(b.x - a.x, b.z - a.z), 0.03, foamW, -Math.atan2(b.z - a.z, b.x - a.x));
          }
          mesh.setColorAt(i, col[m.kind]);
        });
        mesh.instanceColor.needsUpdate = true; mesh.instanceMatrix.needsUpdate = true;
        // 敞口黑盒：每根楼列顶面一块 INTERIOR 色板，盖板那趟提交前可见
        const decks = plan.order.filter((m) => m.kind === 'deck');
        interior = instanced(new THREE.BoxGeometry(1, 1, 1), decks.length, new THREE.MeshBasicMaterial({ color: new THREE.Color(INTERIOR) }));
        decks.forEach((m, i) => { const c = world.cells[m.cell]; setT(interior, i, c.cx, m.z * L - 0.02, c.cz, p * 0.96, 0.02, p * 0.96); });
        G.g.add(mesh, interior);
        st = createBuild(plan, { mode: 'rebuild', duration: 3 }); hold = 0;
        mesh.count = 0; interior.visible = false;
      },
      update(dt = 1 / 60) {
        if (!st) return;
        stepBuild(st, Math.min(dt, 0.1));
        mesh.count = st.popped;
        interior.visible = isOpenTop(st) && passIndexOf(st) >= 1;
        if (st.cursor >= n && (hold += dt) > 2) { st = createBuild(st.plan, { mode: st.mode, duration: st.duration }); hold = 0; }
      },
      dispose() { G.dispose(); mat.dispose(); },
      get count() { return n; },
    };
  },

  /** 1022855252574437376：屋顶蜡烛精灵，贴图由原版 paintCandle 画（辉光叠加 + 两层焰 + 渐隐烛杆）。 */
  candles(host) {
    const L = host.levelHeight ?? 0.5, G = groupLayer(host, 'r57-candles');
    let tex = null, list = [], t = 0;
    const paint = () => {
      const cv = document.createElement('canvas'); cv.width = 64; cv.height = 160;
      const ctx = cv.getContext('2d'), [c] = makeCandles({ spots: [[32, 150]], scale: 3, seed: 23 });
      c.x = 32; c.tilt = 0;
      paintCandle(ctx, c, { t: 0, scale: 3 });
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; return tx;
    };
    return {
      refresh(world) {
        G.clear(); tex ??= paint();
        const spots = candleSpotsFromWorld(world, { levelHeight: L, count: CANDLE.count });
        const cs = makeCandles({ spots: spots.map((s) => [s.x, s.z]), seed: 23 }), h = cellPitch(world) * 0.9;
        list = spots.map((s, i) => {
          const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }); mat.userData.keep = false;
          const sp = new THREE.Sprite(mat); sp.center.set(0.5, 10 / 160);
          sp.position.set(s.x, s.y, s.z); sp.scale.set(h * 0.4, h, 1); mat.rotation = (cs[i].tilt * Math.PI) / 180;
          G.g.add(sp); return { sp, phase: cs[i].phase, h };
        });
      },
      update(dt = 1 / 60) {
        t += dt;
        // 每根独立闪烁相位（片中 11 根不同步呼吸）
        for (const c of list) { const k = 1 + 0.06 * Math.sin(t * 9 + c.phase) + 0.03 * Math.sin(t * 23 + c.phase * 2); c.sp.scale.set(c.h * 0.4 * k, c.h * k, 1); }
      },
      dispose() { G.dispose(); tex?.dispose(); },
      get count() { return list.length; },
    };
  },

  /** 1238474550511308800：封闭院子的草地、小路、树、长椅（小屋由能力 run 写进 World）。 */
  backyard(host) {
    const L = host.levelHeight ?? 0.5, G = groupLayer(host, 'r57-backyard');
    let n = 0;
    return {
      refresh(world) {
        G.clear(); n = 0;
        for (const y of findWorldYards(world)) {
          const by = worldBackyard(world, y.cells, { index: host.index });
          const gy = Math.min(...y.cells.map((id) => world.top(world.cells[id]))) * L + 0.012, s = by.step;
          const lawn = [], { plan } = by;
          for (let i = 0; i < by.w * by.h; i++) if (plan.interior[i] && !plan.path[i] && !plan.shed[i]) lawn.push({ x: by.x0 + ((i % by.w) + 0.5) * s, z: by.z0 + (((i / by.w) | 0) + 0.5) * s });
          const flat = (pts, color, dy) => { const m = instanced(new THREE.BoxGeometry(1, 1, 1), pts.length, new THREE.MeshBasicMaterial({ color: new THREE.Color(color) })); pts.forEach((p, i) => setT(m, i, p.x, gy + dy, p.z, s, 0.01, s)); m.instanceMatrix.needsUpdate = true; G.g.add(m); };
          flat(lawn, BUILD.lawn, 0); flat(by.points.path, BUILD.path, 0.002);
          const crown = instanced(new THREE.SphereGeometry(0.5, 8, 6), by.points.tree.length, new THREE.MeshBasicMaterial({ color: new THREE.Color(BUILD.tree) }));
          const trunk = instanced(new THREE.BoxGeometry(1, 1, 1), by.points.tree.length, new THREE.MeshBasicMaterial({ color: new THREE.Color(BUILD.trunk) }));
          by.points.tree.forEach((p, i) => { setT(crown, i, p.x, gy + s * 2.2, p.z, s * 2.2, s * 2.4, s * 2.2); setT(trunk, i, p.x, gy + s * 0.6, p.z, s * 0.3, s * 1.2, s * 0.3); });
          const bench = instanced(new THREE.BoxGeometry(1, 1, 1), by.points.bench.length, new THREE.MeshBasicMaterial({ color: new THREE.Color(BUILD.door) }));
          by.points.bench.forEach((p, i) => setT(bench, i, p.x, gy + s * 0.25, p.z, s * 0.9, s * 0.5, s * 0.45));
          G.g.add(crown, trunk, bench); n++;
        }
      },
      update() {},
      dispose() { G.dispose(); },
      get count() { return n; },
    };
  },

  /** 1259838941299183619：楼间双股垂线 + 近墙托架 + 小牌。 */
  'italian-wires'(host) {
    const L = host.levelHeight ?? 0.5, G = groupLayer(host, 'r57-italian-wires');
    let n = 0;
    return {
      refresh(world) {
        G.clear();
        const spans = worldWireSpans(world, { levelHeight: L }); n = spans.length;
        const pos = [];
        for (const sp of spans) for (const s of sp.strands) for (let i = 1; i < s.length; i++) pos.push(...s[i - 1], ...s[i]);
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        G.g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: rgb(WIRE.wire), transparent: true, opacity: WIRE.wireAlpha })));
        const k = (sp) => sp.span / WIRE.spanPx;
        const tags = instanced(new THREE.BoxGeometry(1, 1, 1), spans.length, new THREE.MeshBasicMaterial({ color: rgb(WIRE.tag) }));
        const brk = instanced(new THREE.BoxGeometry(1, 1, 1), spans.length, new THREE.MeshBasicMaterial({ color: rgb(WIRE.bracket) }));
        spans.forEach((sp, i) => {
          const s = k(sp), [tx, ty, tz] = sp.tag, [ax, ay, az] = sp.route.A;
          setT(tags, i, tx, ty - WIRE.tagH * s / 2, tz, WIRE.tagW * s * 0.55, WIRE.tagH * s, WIRE.tagW * s * 0.2);
          setT(brk, i, ax, ay, az, WIRE.bracketW * s, 5 * s, WIRE.bracketW * s);
        });
        G.g.add(tags, brk);
      },
      update() {},
      dispose() { G.dispose(); },
      get count() { return n; },
    };
  },

  /** 1331905048801144836：临水孤柱的灯笼顶 / 炮塔顶 + 每层柱脚红箍环。 */
  'light-cap'(host) {
    const L = host.levelHeight ?? 0.5, G = groupLayer(host, 'r57-light-cap');
    let n = 0;
    const mats = Object.fromEntries(['wall', 'accent', 'roof', 'glass', 'rail'].map((k) => [k, new THREE.MeshBasicMaterial({ color: rgb(CAP.col[k]), side: THREE.DoubleSide })]));
    for (const m of Object.values(mats)) m.userData.keep = true;
    return {
      refresh(world) {
        G.clear();
        const caps = worldCaps(world), W = cellPitch(world) * 0.8; n = caps.length;
        for (const cp of caps) {
          const c = world.cells[cp.cell], y0 = cp.top * L;
          for (const p of capPlan(cp.kind, W)) {
            const h = Math.max(0.005, (p.y1 - p.y0) * W);
            const geo = p.shape === 'ball' ? new THREE.SphereGeometry(p.r0 * W * 1.6, 10, 8) : new THREE.CylinderGeometry(p.r1 * W, p.r0 * W, h, 20, 1, p.shape === 'rail');
            const m = new THREE.Mesh(geo, p.shape === 'rail' ? new THREE.MeshBasicMaterial({ color: rgb(CAP.col.rail), wireframe: true }) : mats[p.mat]);
            m.position.set(c.cx, y0 + (p.shape === 'ball' ? p.y1 * W : (p.y0 * W + h / 2)), c.cz); G.g.add(m);
          }
          // 柱脚箍环：每层底部一圈外翻（collarW 1.18W、collarH 0.14W）
          const g0 = world.ground(c);
          for (let lv = g0 + 1; lv <= cp.top; lv++) {
            const m = new THREE.Mesh(new THREE.CylinderGeometry(CAP.collarW / 2 * W, CAP.collarW / 2 * W, CAP.collarH * W, 20), mats.accent);
            m.position.set(c.cx, (lv - 1) * L + CAP.collarH * W / 2, c.cz); G.g.add(m);
          }
        }
      },
      update() {},
      dispose() { G.dispose(); for (const m of Object.values(mats)) m.dispose(); },
      get count() { return n; },
    };
  },

  /** 1209519206233968641：水上楼底的深色高脚柱（上 legTop → 下 legCore）+ 入水倒影。 */
  'stilt-legs'(host) {
    const L = host.levelHeight ?? 0.5, G = groupLayer(host, 'r57-stilt-legs');
    let n = 0;
    return {
      refresh(world) {
        G.clear();
        const st = worldStilts(world, { levelHeight: L, pitch: cellPitch(world) });
        const posts = st.flatMap((s) => s.posts.map((p) => ({ ...p, floorY: s.floorY, waterY: s.waterY }))); n = posts.length;
        const geo = new THREE.BoxGeometry(1, 1, 1), top = rgb(legShade(0)), bot = rgb(legShade(1)), cols = [];
        const py = geo.getAttribute('position');
        for (let i = 0; i < py.count; i++) { const c = py.getY(i) > 0 ? top : bot; cols.push(c.r, c.g, c.b); }
        geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
        const legs = instanced(geo, n, new THREE.MeshBasicMaterial({ vertexColors: true }));
        const ramp = reflectionRamp(legShade(1), STILT.water, STILT.reflLen);
        const refl = instanced(new THREE.BoxGeometry(1, 1, 1), n * ramp.length, new THREE.MeshBasicMaterial({ color: 0xffffff }));
        posts.forEach((p, i) => {
          const len = p.floorY - p.waterY;
          setT(legs, i, p.x, p.waterY + len / 2, p.z, p.w, len, p.w);
          // 倒影：水面上贴一串由柱色爬到水色的短条（片中 6px，按柱宽同比缩到世界单位）
          const k = p.w / STILT.legW;
          ramp.forEach((r, j) => { const dy = (STILT.reflLen * k) / ramp.length; setT(refl, i * ramp.length + j, p.x, p.waterY + 0.004, p.z + (r.dy * k) - dy / 2, p.w, 0.004, dy); refl.setColorAt(i * ramp.length + j, new THREE.Color(r.css)); });
        });
        if (refl.instanceColor) refl.instanceColor.needsUpdate = true;
        G.g.add(legs, refl);
      },
      update() {},
      dispose() { G.dispose(); },
      get count() { return n; },
    };
  },

  /** 1257213678056857600：悬空楼底的木构架，按 STAGE（墩 → 柱 → 梁撑）循环演出。 */
  'timber-frame'(host) {
    const L = host.levelHeight ?? 0.5, G = groupLayer(host, 'r57-timber-frame');
    let n = 0, t = 0, parts = [];
    const wood = new THREE.MeshBasicMaterial({ color: new THREE.Color('#2a3140') }), pier = new THREE.MeshBasicMaterial({ color: new THREE.Color('#8e8f93') });
    wood.userData.keep = pier.userData.keep = true;
    return {
      refresh(world) {
        G.clear(); parts = [];
        const frames = worldFrames(world, { levelHeight: L, pitch: cellPitch(world) * 0.9 }); n = frames.length;
        const box = new THREE.BoxGeometry(1, 1, 1);
        const add = (mat, stage, x, y, z, sx, sy, sz, ry = 0, rz = 0) => { const m = new THREE.Mesh(box, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(0, ry, rz); m.userData.stage = stage; G.g.add(m); parts.push(m); };
        for (const fr of frames) {
          const f = fr.frame, sy = fr.sy, b = fr.baseY, ph = f.span * RATIO.pierH * 0.3;
          add(pier, STAGE.PIER, fr.x, b + ph / 2, fr.z, f.w * 1.02, ph, f.w * 1.02);
          for (const p of f.posts) add(wood, STAGE.POSTS, fr.x + p.x, b + (p.h * sy) / 2, fr.z + p.z, p.w, p.h * sy, p.w);
          for (const bm of f.beams) {
            if (bm.kind === 'deck') add(wood, STAGE.BEAMS, fr.x, b + bm.y * sy + bm.h / 2, fr.z, bm.w, bm.h, bm.w);
            else for (const s of [-1, 1]) { add(wood, STAGE.BEAMS, fr.x, b + bm.y * sy - bm.h / 2, fr.z + s * (f.w / 2 - bm.h / 2), bm.w, bm.h, bm.h); add(wood, STAGE.BEAMS, fr.x + s * (f.w / 2 - bm.h / 2), b + bm.y * sy - bm.h / 2, fr.z, bm.h, bm.h, bm.w); }
          }
          for (const br of f.braces) for (const s of [-1, 1]) {
            const ax = br.a.x, ay = br.a.y * sy, bx = br.b.x, by = br.b.y * sy, len = Math.hypot(bx - ax, by - ay);
            add(wood, STAGE.BEAMS, fr.x + (ax + bx) / 2, b + (ay + by) / 2, fr.z + s * (f.w / 2 - f.posts[0].w / 2), len, br.w, br.w, 0, Math.atan2(by - ay, bx - ax));
          }
          for (const bl of f.balusters) add(wood, STAGE.BEAMS, fr.x + bl.x, b + (bl.h * sy) / 2, fr.z + f.w / 2, bl.w, bl.h * sy, bl.w);
          for (const r of f.rails) add(wood, STAGE.BEAMS, fr.x, b + r.y * sy, fr.z + f.w / 2, r.w, r.h, r.h);
        }
      },
      update(dt = 1 / 60) {
        t += dt;
        const stage = Math.floor(t / 0.8) % (STAGE.BEAMS + 2);   // 0 墩 → 1 柱 → 2 梁撑 → 停一拍
        for (const m of parts) m.visible = m.userData.stage <= Math.min(stage, STAGE.BEAMS);
      },
      dispose() { G.dispose(); wood.dispose(); pier.dispose(); },
      get count() { return n; },
    };
  },
};
