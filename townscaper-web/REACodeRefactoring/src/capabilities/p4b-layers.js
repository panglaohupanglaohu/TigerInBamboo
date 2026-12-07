/**
 * p4b-layers.js — 能力缺口 P4b 显示层工厂（主线程）。都只读世界：需要「改」的（生长回放 / 猴子 QA）落在副本 World 上。
 *   propanim     world/prop-anim-layer.js PropAnimLayer：院子木箱整套消失 / 长回，系缆桩常驻（片内过冲曲线 + 槽位复用）
 *   towngrowth   world/town-growth.js interleaveGrowth + replayTownGrowth：岛上方 0.35 倍缩微副本逐格整块长出
 *   gamehud      ui/game-ui-c06.js 菜单表 / 工具条表 + playfulJitter 倾角 + icon-ink 等墨量线宽；岛上 straightLineThrough 拓扑直线
 *   slotportrait core/part-random.js sampleSlots → portraitSilhouette 剪影立牌（有 document 时 drawSlotPortrait 整脸贴图）
 *   savestring   world/save.js encodeWorld → decodeWorld 逐格对账（绿 / 红）+ 62 列浅蓝字符条
 *   qamonkey     core/qa-monkey.js monkeyStep 在副本上种子化乱改，画相对原世界的增 / 删 / 换色与访问轨迹
 *   coroutine    core/coroutine.js Scheduler 跑出的每格帧号，30 帧/秒回放分帧进度
 *   islandsnap   world/island-snapshot.js CPU 孪生 64² 快照贴在黑菱形底板上
 *   dustpuffs    badnorth/battle-c04.js BattleC04 dense 扬尘：6 名行人贴墙往返，尘团按体素算 AO
 *   unitconfirm  badnorth/battle-c03.js BattleC03 confirm：薄 Battle 外壳 + 真导航，两队循环演示 Move 单项 / Select·Move·Swap 三项确认
 */
import * as THREE from 'three';
import { World, MAX_LEVEL } from '../core/world.js';
import { PALETTES } from '../core/palette.js';
import { buildCellIndex } from '../core/spatial.js';
import { PropAnimLayer, collectWorldProps } from '../world/prop-anim-layer.js';
import { interleaveGrowth, replayTownGrowth } from '../world/town-growth.js';
import { straightLineThrough, edgeToward } from '../ui/game-ui-c06.js';
import { playfulJitter } from '../core/playful-layout.js';
import { DEFAULT_ICONS, inkBalance } from '../ui/icon-ink.js';
import { partSeed, sampleSlots, portraitSilhouette, silhouetteDiversity } from '../core/part-random.js';
import { slotGeometry, drawSlotPortrait } from '../ui/slot-portrait.js';
import { monkeyRegion, monkeyStep, mulberry32 } from '../core/qa-monkey.js';
import { worldSilhouette, downsampleMask, crispSnapshotCPU, snapshotTexture, snapshotMaterial, createSnapshotPlate, snapshotPlateGeometry, snapshotMetrics } from '../world/island-snapshot.js';
import { BattleC04 } from '../badnorth/battle-c04.js';
import { BattleC03 } from '../badnorth/battle-c03.js';
import { asWorld, builtAnchor, growthSteps, portraitSites, saveRoundTrip, coroutineFrames, islandFrame, dustRoute, confirmSites } from './p4b.js';
import { top } from './ops.js';

const Lh = (host) => host.levelHeight ?? 0.5;
const hasDoc = () => typeof document !== 'undefined' && typeof document.createElement === 'function';
const rgb = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const shade = (c, k) => c.map((v) => v * k);

function layerGroup(host, name) { const g = new THREE.Group(); g.name = name; host.scene.add(g); return g; }
function clearGroup(g) {
  for (const o of [...g.children]) {
    g.remove(o);
    o.traverse((x) => { x.geometry?.dispose(); for (const m of [x.material].flat()) if (m) { m.map?.dispose(); m.dispose(); } });
  }
}
function disposeGroup(g) { clearGroup(g); g.removeFromParent(); }
function colorMesh(P, C, { opacity = 1, depthTest = true, order = 0 } = {}) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: opacity < 1, opacity, depthTest, depthWrite: opacity >= 1 }));
  m.renderOrder = order; return m;
}
function segLines(P, color, { opacity = 1, depthTest = true, order = 0 } = {}) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity, depthTest }));
  l.renderOrder = order; return l;
}
const ring = (c, k) => c.pts.map((p) => [c.cx + (p.x - c.cx) * k, c.cz + (p.z - c.cz) * k]);
/** 格多边形顶面（扇形三角化）。 */
function pushTile(P, C, c, y, k, col) {
  const q = ring(c, k);
  for (let i = 1; i < q.length - 1; i++) for (const v of [q[0], q[i], q[i + 1]]) { P.push(v[0], y, v[1]); C.push(...col); }
}
/** 格多边形棱柱（顶面 + 侧面，侧面压暗）。 */
function pushPrism(P, C, c, y0, y1, k, col) {
  pushTile(P, C, c, y1, k, col);
  const q = ring(c, k), side = shade(col, .78);
  for (let i = 0; i < q.length; i++) {
    const a = q[i], b = q[(i + 1) % q.length];
    for (const [v, y] of [[a, y0], [b, y0], [b, y1], [a, y0], [b, y1], [a, y1]]) { P.push(v[0], y, v[1]); C.push(...side); }
  }
}
const prismVerts = (c) => (c.n - 2) * 3 + c.n * 6;
/** 平面内一个旋转矩形（x/y 为面板坐标，单位已换算），z 为前后层次。 */
function pushRect(P, C, cx, cy, w, h, rotDeg, z, col) {
  const a = -rotDeg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
  const v = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x * cs - y * sn, cy + x * sn + y * cs]);
  for (const i of [0, 1, 2, 0, 2, 3]) { P.push(v[i][0], v[i][1], z); C.push(...col); }
}
/** 有 document 时的文字贴图平面；node 里没有 document 就返回 null（退化为纯几何）。 */
function textPlane(lines, { w, h, px = 32, fg = '#2f2d2b', bg = null, font = 'sans-serif', align = 'center' }) {
  if (!hasDoc()) return null;
  const cv = document.createElement('canvas'), ctx = cv?.getContext?.('2d');
  if (!ctx) return null;
  const W = 512, H = Math.max(32, Math.round(512 * h / w)); cv.width = W; cv.height = H;
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); }
  ctx.fillStyle = fg; ctx.font = `${px}px ${font}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  const x = align === 'center' ? W / 2 : 8;
  lines.forEach((s, i) => ctx.fillText(s, x, (i + .5) * H / lines.length));
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
}
const maxTop = (world) => { let m = 0; for (const c of world.cells) m = Math.max(m, world.top(c)); return m; };

const GROW_STEP = .12, GROW_HOLD = 2, GROW_MINI = .35;
const PROP_CYCLE = 2.4, PROP_ON = 1.6;
const MONKEY_DT = .15, MONKEY_STEPS = 80, MONKEY_SEED = 1;
const CO_FPS = 30, CO_HOLD = 45;
const DUST_WALKERS = 6, DUST_SPEED = 1.2, DUST_PRE = 75;
const PX = .02;   // HUD：1 px ≈ 0.02 世界单位
// world/save.js 的 6 位字符表（模块内常量未导出；与其 ALPHABET 逐字相同）
const SAVE_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
// battle-c03.js #openPopup 的按钮配色 / 图标路径（函数内局部常量，未导出，按原样抄）。
const CONFIRM_BTN = { select: ['#e7a24a', '#b9752a', 'Select'], move: ['#5b8fe0', '#3b65b0', 'Move'], swap: ['#e7a24a', '#b9752a', 'Swap'] };
const CONFIRM_ICON = { move: 'M9 13 L3 4 L15 4 Z', swap: 'M2 4 H14 L11 1 M16 10 H4 L7 13', select: 'M2 2 H6 M2 2 V6 M16 2 H12 M16 2 V6 M2 12 H6 M2 12 V8 M16 12 H12 M16 12 V8' };
const CPX = .007, CONFIRM_HOLD = 1.4, CONFIRM_GAP = .5, CONFIRM_REST = 1.2, SQUAD_SPEED = 1.2;
const SQUAD_SLOTS = [[-.07, -.07], [.07, -.07], [-.07, .07], [.07, .07]];
/** SVG 里只用到 M / L / H / V / Z（绝对坐标）：拆成折线段 [[x0,y0,x1,y1], …]。 */
function svgSegments(d) {
  const out = [], tok = d.match(/[MLHVZ]|-?[\d.]+/g);
  let x = 0, y = 0, sx = 0, sy = 0;
  for (let i = 0; i < tok.length;) {
    const c = tok[i++];
    if (c === 'M') { x = sx = +tok[i++]; y = sy = +tok[i++]; }
    else if (c === 'L') { const nx = +tok[i++], ny = +tok[i++]; out.push([x, y, nx, ny]); x = nx; y = ny; }
    else if (c === 'H') { const nx = +tok[i++]; out.push([x, y, nx, y]); x = nx; }
    else if (c === 'V') { const ny = +tok[i++]; out.push([x, y, x, ny]); y = ny; }
    else if (c === 'Z') { out.push([x, y, sx, sy]); x = sx; y = sy; }
  }
  return out;
}
const OP_COLOR = { stack: '#7ad17f', float: '#6ec6e8', carve: '#f0a64b', drop: '#e0574f', paint: '#c58be0' };

export const FACTORIES = {
  /** 1246074663546916873：道具出现过冲 / 消失塌缩，同 key 回来原槽位长回。 */
  propanim(host) {
    const g = layerGroup(host, 'p4b-prop-anim');
    let layer = null, wrap = null, T = 0, on = true;
    const drop = () => { if (layer) { layer.dispose(); layer = null; } };
    return {
      refresh(w) {
        drop(); T = 0; on = true;
        const world = asWorld(w), L = Lh(host), props = collectWorldProps(world, { L });
        if (!props.length) return;
        const off = props.filter((p) => p.kind !== 'crate');
        wrap = { version: 0 };
        layer = new PropAnimLayer(wrap, { L, capacity: props.length + 8, collect: () => (on ? props : off) });
        g.add(layer.mesh); layer.update(0);
      },
      update(dt) {
        if (!layer) return;
        T += dt;
        const now = (T % PROP_CYCLE) < PROP_ON;
        if (now !== on) { on = now; wrap.version++; }
        layer.update(T);
      },
      dispose() { drop(); disposeGroup(g); },
      get count() { return layer ? layer.life.byKey.size : 0; },
      get stats() { return layer?.probe() ?? null; },
    };
  },

  /** 1215642481162887168：步骤表 interleaveGrowth 后按格分段，每 120ms replayTownGrowth 落一格到副本，长满停 2s。 */
  towngrowth(host) {
    const g = layerGroup(host, 'p4b-town-growth');
    let st = null, T = 0;
    const reset = () => {
      st.scratch.solid.fill(0); st.scratch.color.fill(-1); st.scratch.touch();
      st.applied = 0; st.vert = 0; st.voxels = 0; st.geo.setDrawRange(0, 0);
    };
    const advance = (k) => {
      const { seq, cuts, scratch, cells, L, pos, col, colors } = st;
      for (; st.applied < k; st.applied++) {
        replayTownGrowth(scratch, seq, cuts[st.applied + 1], cuts[st.applied]);
        const c = cells[seq[cuts[st.applied]].id], ci = scratch.color[c.id];
        const base = ci >= 0 ? rgb(colors[ci % colors.length]) : rgb('#f2efe6');
        const P = [], C = [];
        for (let lv = 1; lv <= MAX_LEVEL; lv++) if (scratch.isBuilt(c, lv)) { pushPrism(P, C, c, (lv - 1) * L, lv * L, .96, lv === scratch.top(c) ? base : shade(base, .92)); st.voxels++; }
        pos.set(P, st.vert * 3); col.set(C, st.vert * 3); st.vert += P.length / 3;
      }
      st.geo.setDrawRange(0, st.vert);
      st.geo.attributes.position.needsUpdate = st.geo.attributes.color.needsUpdate = true;
    };
    return {
      refresh(w) {
        clearGroup(g); st = null; T = 0;
        const world = asWorld(w), L = Lh(host), { steps } = growthSteps(world), frame = islandFrame(world);
        if (!steps.length || !frame) return;
        const seq = interleaveGrowth(steps), cuts = [];
        for (let i = 0; i < seq.length; i++) if (!i || seq[i].id !== seq[i - 1].id) cuts.push(i);
        cuts.push(seq.length);
        const cells = world.cells;
        let total = 0; for (const s of seq) if (s.op === 'solid') total += prismVerts(cells[s.id]);
        const rig = new THREE.Group(); rig.name = 'growth-mini';
        rig.position.set(frame.center[0] * (1 - GROW_MINI), (maxTop(world) + 2.5) * L, frame.center[1] * (1 - GROW_MINI));
        rig.scale.setScalar(GROW_MINI); g.add(rig);
        // 「put this whole project on water」：副本下垫一块水面 + 岩石地基（地基不是生长对象，静态）
        const water = new THREE.Mesh(new THREE.CircleGeometry(frame.half * 1.05, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6f9fc0, side: THREE.DoubleSide }));
        water.position.set(frame.center[0], -.03, frame.center[1]); rig.add(water);
        const BP = [], BC = [], sand = rgb('#d9cfae');
        for (const id of frame.cells) { const c = cells[id]; let r = 0; for (let lv = 1; lv <= MAX_LEVEL; lv++) if (world.isRock(c, lv)) r = lv; if (r) pushPrism(BP, BC, c, 0, r * L, 1, sand); else pushTile(BP, BC, c, .01, 1, sand); }
        rig.add(colorMesh(BP, BC));
        const pos = new Float32Array(total * 3), col = new Float32Array(total * 3), geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
        geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(frame.center[0], 0, frame.center[1]), frame.half * 2 + 10);
        rig.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
        const scratch = new World(world.grid); scratch.palette = world.palette;
        st = { seq, cuts, cells, scratch, L, pos, col, geo, colors: world.palette?.colors ?? PALETTES.town.colors, nCells: cuts.length - 1, applied: 0, vert: 0, voxels: 0 };
        advance(1);
      },
      update(dt) {
        if (!st) return;
        T += dt;
        const period = (st.nCells - 1) * GROW_STEP + GROW_HOLD;
        if (T >= period) { T %= period; reset(); }
        advance(Math.min(st.nCells, 1 + Math.floor(T / GROW_STEP)));
      },
      dispose() { disposeGroup(g); st = null; },
      get count() { return st ? st.voxels : 0; },
    };
  },

  /** 1242824460325052417 + 1201179450668441600：倾斜按钮菜单与图标工具条立在岛旁，岛上画光标格的拓扑直线。 */
  gamehud(host) {
    const g = layerGroup(host, 'p4b-game-hud');
    let n = 0;
    return {
      refresh(w) {
        clearGroup(g); n = 0;
        const world = asWorld(w), L = Lh(host), frame = islandFrame(world), cell = builtAnchor(world);
        if (!frame || !cell) return;
        // —— 菜单面板（game-ui-c06 spec：[key, label, group, marginTop]） ——
        const SPEC = [['new', 'New', 0, 0], ['open', 'Open', 0, 0], ['quit', 'Quit', 1, 2], ['save', 'Save to Clipboard', 2, 5], ['load', 'Load from Clipboard', 2, 5], ['undo', 'Undo', 3, 15], ['redo', 'Redo', 3, 15], ['grid', 'Grid', 4, 10]];
        const GROUP = { 0: '#c6f0b5', 1: '#f1b5af', 2: '#f1dfc0', 3: '#f1b5af', 4: '#b4c9e1' }, H = { 0: 60, 1: 36, 2: 36, 3: 65, 4: 45 };
        const PW = 167, PAD = { t: 8, r: 11, b: 10, l: 5 }, CW = PW - PAD.l - PAD.r;
        const board = new THREE.Group(); board.name = 'hud-board';
        const P = [], C = [], ink = rgb('#2f2d2b'), texts = [];
        let y = PAD.t;
        const rects = [];
        for (let i = 0; i < SPEC.length; i++) {
          const [key, label, grp, mt] = SPEC[i];
          y += mt;
          if (key === 'undo') {   // Undo / Redo 双联：各 74 宽，间距 4
            for (const [k2, l2, x0] of [['undo', 'Undo', 0], ['redo', 'Redo', 78]]) rects.push({ key: k2, label: l2, grp, x: PAD.l + x0 + 37, y: y + H[grp] / 2, w: 74, h: H[grp], j: playfulJitter(k2, { seed: 31, width: 74, height: H[grp], gap: 4, maxRot: 2.3, maxDx: 3, maxDy: 1.5 }) });
            y += H[grp]; i++; continue;
          }
          const gap = grp === 2 ? 4 : 10;
          rects.push({ key, label, grp, x: PAD.l + CW / 2, y: y + H[grp] / 2, w: CW, h: H[grp], j: playfulJitter(key, { seed: 31, width: 151, height: H[grp], gap, maxRot: 2.3, maxDx: 3, maxDy: 1.5 }) });
          y += H[grp];
        }
        const PH = y + PAD.b, X = (px) => px * PX, Y = (py) => (PH - py) * PX;
        pushRect(P, C, X(PW / 2), Y(PH / 2), X(PW + 4), PH * PX + 4 * PX, 0, -.004, ink);
        pushRect(P, C, X(PW / 2), Y(PH / 2), X(PW), PH * PX, 0, -.002, rgb('rgb(240,225,182)'));
        for (const r of rects) {
          pushRect(P, C, X(r.x + r.j.dx), Y(r.y + r.j.dy), X(r.w + 4), X(r.h + 4), r.j.rot, 0, ink);
          pushRect(P, C, X(r.x + r.j.dx), Y(r.y + r.j.dy), X(r.w), X(r.h), r.j.rot, .002, rgb(GROUP[r.grp]));
          const t = textPlane([r.label], { w: X(r.w), h: X(r.h), px: 64 });
          if (t) { t.position.set(X(r.x + r.j.dx), Y(r.y + r.j.dy), .004); t.rotation.z = -r.j.rot * Math.PI / 180; texts.push(t); }
        }
        // —— 工具条（38px 格、间距 7；三工具各自底色 + 倾斜，选中格 build 带白三角；下方三格灰底白描边） ——
        const TOOLS = [['build', '#b3708a', -2.6], ['erase', '#5f8f92', 1.8], ['paint', '#8b8b4c', -1.4]];
        const ACTS = ['undo', 'redo', 'close'], balance = new Map(inkBalance({ undo: DEFAULT_ICONS.undo, redo: DEFAULT_ICONS.redo, close: DEFAULT_ICONS.close }).rows.map((r) => [r.name, r]));
        const TX = -38 / 2 - 24, T0 = PAD.t + 19;
        TOOLS.forEach(([, color, tilt], i) => {
          const cy = T0 + i * 45;
          pushRect(P, C, X(TX), Y(cy), X(38), X(38), tilt, 0, rgb(color));
          if (i === 0) { const ax = X(TX + 25), ay = Y(cy); P.push(ax, ay + X(6), .003, ax, ay - X(6), .003, ax - X(7), ay, .003); for (let k = 0; k < 3; k++) C.push(1, 1, 1); }
        });
        const SEP = T0 + 3 * 45 - 4;
        pushRect(P, C, X(TX), Y(SEP), X(30), X(2), 0, 0, ink);
        ACTS.forEach((name, i) => {
          const cy = SEP + 4 + 19 + i * 45, r = balance.get(name), k = r.scale * 22 / 1.55, lw = r.width * 1.2;
          pushRect(P, C, X(TX), Y(cy), X(38), X(38), 0, 0, rgb('#8d8d93'));
          const b = r.bb, ox = (b.x0 + b.x1) / 2, oy = (b.y0 + b.y1) / 2;
          for (const path of DEFAULT_ICONS[name]) for (let s = 1; s < path.length; s++) {
            const [x0, y0] = path[s - 1], [x1, y1] = path[s], ax = TX + (x0 - ox) * k, ay = cy + (y0 - oy) * k, bx = TX + (x1 - ox) * k, by = cy + (y1 - oy) * k;
            const len = Math.hypot(bx - ax, by - ay); if (!len) continue;
            pushRect(P, C, X((ax + bx) / 2), Y((ay + by) / 2), X(len + lw), X(lw), Math.atan2(by - ay, bx - ax) * 180 / Math.PI, .003, [1, 1, 1]);
          }
        });
        board.add(colorMesh(P, C));
        for (const t of texts) board.add(t);
        board.position.set(frame.center[0] + frame.half + 1, L, frame.center[1]);
        g.add(board);
        n = rects.length + TOOLS.length + ACTS.length;
        // —— 岛上：光标格的拓扑直线（game-ui-c06 straightLineThrough），只留连着光标的陆地段 ——
        const line = straightLineThrough(world.grid, cell, edgeToward(cell, [1, 0]), { max: 120 });
        const at = line.cells.indexOf(cell);
        if (at >= 0) {
          let a = at, b = at;
          while (a > 0 && world.isLand(line.cells[a - 1])) a--;
          while (b < line.cells.length - 1 && world.isLand(line.cells[b + 1])) b++;
          const run = line.cells.slice(a, b + 1), LP = [];
          const yOf = (c) => top(world, c.id) * L + .06;
          for (let i = 1; i < run.length; i++) {
            const p = run[i - 1], q = run[i], e = p.edgeNeighbors.indexOf(q.id);
            if (e < 0) continue;
            const m0 = p.pts[e], m1 = p.pts[(e + 1) % p.n], mx = (m0.x + m1.x) / 2, mz = (m0.z + m1.z) / 2, my = Math.max(yOf(p), yOf(q));
            LP.push(p.cx, yOf(p), p.cz, mx, yOf(p), mz, mx, yOf(p), mz, mx, my, mz, mx, my, mz, mx, yOf(q), mz, mx, yOf(q), mz, q.cx, yOf(q), q.cz);
          }
          const yc = yOf(cell), q = ring(cell, .82);
          for (let i = 0; i < q.length; i++) { const u = q[i], v = q[(i + 1) % q.length]; LP.push(u[0], yc, u[1], v[0], yc, v[1]); }
          g.add(segLines(LP, 0xffffff, { order: 4 })); n++;
        }
      },
      update() {},
      dispose() { disposeGroup(g); },
      get count() { return n; },
    };
  },

  /** 958371606350454784 + 1010979395719319552：每个立牌格 partSeed(格 id) 抽一张脸，32² 剪影像素块立在屋顶上。 */
  slotportrait(host) {
    const g = layerGroup(host, 'p4b-slot-portrait');
    let n = 0, stats = null;
    const S = 32, CARD = .8;
    return {
      refresh(w) {
        clearGroup(g); n = 0; stats = null;
        const world = asWorld(w), L = Lh(host), sites = portraitSites(world), masks = [];
        const blue = rgb('#2f5f8c'), dark = rgb('#2a2118'), pole = rgb('#5b4a3a');
        for (const id of sites) {
          const c = world.cells[id], spec = sampleSlots(partSeed(911, id)), mask = portraitSilhouette(spec, S), box = slotGeometry(spec);
          masks.push(mask);
          const card = new THREE.Group(); card.name = `portrait:${id}`;
          const y0 = top(world, id) * L, P = [], C = [], px = CARD / S, X = (u) => (u - .5) * CARD, Y = (v) => CARD + .25 - v * CARD;
          pushRect(P, C, 0, .125, .04, .25, 0, 0, pole);
          pushRect(P, C, 0, .25 + CARD / 2, CARD + .06, CARD + .06, 0, -.004, rgb('#f2efe6'));
          pushRect(P, C, 0, .25 + CARD / 2, CARD, CARD, 0, -.002, blue);
          for (let j = 0; j < S; j++) for (let i = 0; i < S;) {   // 每行连续段合并成一条
            if (!mask[j * S + i]) { i++; continue; }
            let e = i; while (e < S && mask[j * S + e]) e++;
            pushRect(P, C, X((i + e) / 2 / S), Y((j + .5) / S), (e - i) * px, px, 0, 0, dark); i = e;
          }
          card.add(colorMesh(P, C));
          const bx0 = X(box.cx - box.hw), bx1 = X(box.cx + box.hw), by0 = Y(box.top), by1 = Y(box.cy + box.hh);
          card.add(segLines([bx0, by0, .003, bx1, by0, .003, bx1, by0, .003, bx1, by1, .003, bx1, by1, .003, bx0, by1, .003, bx0, by1, .003, bx0, by0, .003], 0xffffff));
          if (hasDoc()) {
            const cv = document.createElement('canvas'), ctx = cv?.getContext?.('2d');
            if (ctx) {
              cv.width = cv.height = 128; drawSlotPortrait(ctx, spec, { x: 0, y: 0, w: 128, h: 128 });
              const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
              const face = new THREE.Mesh(new THREE.PlaneGeometry(CARD, CARD), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
              face.position.set(0, .25 + CARD / 2, .006); card.add(face);
            }
          }
          card.position.set(c.cx, y0, c.cz); g.add(card); n++;
        }
        if (masks.length >= 2) stats = silhouetteDiversity(masks);
      },
      update() {},
      dispose() { disposeGroup(g); },
      get count() { return n; },
      get stats() { return stats; },
    };
  },

  /** 1198957499027795969：encodeWorld → decodeWorld 往返逐格对账，岛上方 62 列浅蓝字符条（高度 = 字符的 6 位值）。 */
  savestring(host) {
    const g = layerGroup(host, 'p4b-save-string');
    let n = 0, info = null;
    return {
      refresh(w) {
        clearGroup(g); n = 0; info = null;
        const world = asWorld(w), L = Lh(host), r = saveRoundTrip(world), frame = islandFrame(world);
        if (!r.cells.length || !frame) return;
        const P = [], C = [], ok = rgb('#7fd17a'), bad = rgb('#e5534b');
        for (const e of r.cells) { const c = world.cells[e.id]; pushTile(P, C, c, top(world, e.id) * L + .03, .86, e.ok ? ok : bad); }
        g.add(colorMesh(P, C, { order: 2 }));
        const COLS = 62, CW = .12, RH = .14, rows = Math.ceil(r.str.length / COLS), BP = [], BC = [], blue = rgb('rgb(129,167,216)');
        for (let i = 0; i < r.str.length; i++) {
          const v = SAVE_ALPHABET.indexOf(r.str[i]), col = i % COLS, rw = Math.floor(i / COLS), h = Math.max(.01, (v + 1) / 64 * RH * .9);
          pushRect(BP, BC, (col + .5) * CW, (rows - rw - 1) * RH + h / 2, CW * .8, h, 0, 0, blue);
        }
        pushRect(BP, BC, COLS * CW / 2, rows * RH / 2, COLS * CW + .2, rows * RH + .2, 0, -.004, rgb('#1d2a3a'));
        const strip = new THREE.Group(); strip.name = 'save-bars';
        strip.add(colorMesh(BP, BC));
        const t = textPlane(Array.from({ length: Math.min(rows, 24) }, (_, k) => r.str.slice(k * COLS, k * COLS + COLS)), { w: COLS * CW, h: Math.min(rows, 24) * RH, px: 14, fg: 'rgb(129,167,216)', bg: '#1d2a3a', font: 'monospace', align: 'left' });
        if (t) { t.position.set(COLS * CW / 2, -Math.min(rows, 24) * RH / 2 - .2, 0); strip.add(t); }
        strip.position.set(frame.center[0] - COLS * CW / 2, (maxTop(world) + 2) * L, frame.center[1] - frame.half);
        g.add(strip);
        n = r.cells.length; info = { chars: r.str.length, cells: n, bad: r.bad };
      },
      update() {},
      dispose() { disposeGroup(g); },
      get count() { return n; },
      get stats() { return info; },
    };
  },

  /** 1344290848180203523：monkeyRegion 28 格里 mulberry32(1) + monkeyStep 每 0.15s 一步改副本，画增删换色与轨迹，80 步重来。 */
  qamonkey(host) {
    const g = layerGroup(host, 'p4b-qa-monkey');
    let st = null, T = 0;
    const draw = () => {
      clearGroup(st.dyn);
      const { orig, scratch, region, L, log, colors } = st, P = [], C = [], RP = [], RC = [];
      for (const c of region) {
        for (let lv = 1; lv <= MAX_LEVEL; lv++) {
          const s = scratch.isSolid(c, lv), o = orig.isSolid(c, lv);
          if (s && !o) pushPrism(P, C, c, (lv - 1) * L, lv * L, .8, rgb(OP_COLOR.stack));
          else if (!s && o) pushPrism(RP, RC, c, (lv - 1) * L - .01, lv * L + .01, 1.04, rgb(OP_COLOR.drop));
        }
        const t = scratch.top(c);
        if (t && scratch.color[c.id] !== orig.color[c.id] && scratch.color[c.id] >= 0) pushTile(P, C, c, t * L + .02, .6, rgb(colors[scratch.color[c.id] % colors.length]));
      }
      log.forEach((e, i) => { const c = scratch.grid.cells[e.cell]; pushTile(P, C, c, scratch.top(c) * L + .035 + i * 1e-4, i === log.length - 1 ? .5 : .25, rgb(OP_COLOR[e.op])); });
      if (P.length) st.dyn.add(colorMesh(P, C, { order: 3 }));
      if (RP.length) st.dyn.add(colorMesh(RP, RC, { opacity: .45, order: 3 }));
      const TP = [], tail = log.slice(-20);
      for (let i = 1; i < tail.length; i++) { const a = scratch.grid.cells[tail[i - 1].cell], b = scratch.grid.cells[tail[i].cell]; TP.push(a.cx, scratch.top(a) * L + .12, a.cz, b.cx, scratch.top(b) * L + .12, b.cz); }
      if (log.length) { const c = scratch.grid.cells[log.at(-1).cell], y = scratch.top(c) * L; TP.push(c.cx, y, c.cz, c.cx, y + 1, c.cz); }
      if (TP.length) st.dyn.add(segLines(TP, 0xffffff, { order: 4 }));
    };
    const reset = () => { st.scratch.restore(st.snap); st.rng = mulberry32(MONKEY_SEED); st.log = []; };
    const advance = (k) => {
      if (st.log.length >= k) return;
      while (st.log.length < k) st.log.push(monkeyStep(st.scratch, st.region, st.rng));
      draw();
    };
    return {
      refresh(w) {
        clearGroup(g); st = null; T = 0;
        const orig = asWorld(w), L = Lh(host), region = monkeyRegion(orig, 28);
        if (!region.length) return;
        const scratch = new World(orig.grid), snap = orig.snapshot();
        scratch.restore(snap); scratch.palette = orig.palette ?? PALETTES.town;
        const inR = new Set(region.map((c) => c.id)), OP = [];
        for (const c of region) for (let e = 0; e < c.n; e++) {
          if (inR.has(c.edgeNeighbors[e])) continue;
          const a = c.pts[e], b = c.pts[(e + 1) % c.n], y = Math.max(orig.top(c), 1) * L + .05;
          OP.push(a.x, y, a.z, b.x, y, b.z);
        }
        g.add(segLines(OP, 0xffe066, { order: 4 }));
        const dyn = new THREE.Group(); dyn.name = 'monkey-diff'; g.add(dyn);
        st = { orig, scratch, snap, region, L, dyn, rng: mulberry32(MONKEY_SEED), log: [], colors: scratch.palette.colors };
        advance(1);
      },
      update(dt) {
        if (!st) return;
        T += dt;
        if (T >= MONKEY_STEPS * MONKEY_DT) { T %= MONKEY_STEPS * MONKEY_DT; reset(); }
        advance(Math.min(MONKEY_STEPS, 1 + Math.floor(T / MONKEY_DT)));
      },
      dispose() { disposeGroup(g); st = null; },
      get count() { return st ? st.log.length : 0; },
      get stats() { return st ? { steps: st.log.length, last: st.log.at(-1) ?? null } : null; },
    };
  },

  /** 863019585162932224：Scheduler 每帧 8 ops 跑嵌套协程 BFS，按记录的帧号 30 帧/秒回放，当前帧那批高亮。 */
  coroutine(host) {
    const g = layerGroup(host, 'p4b-coroutine');
    let st = null, T = 0, shown = 0;
    const show = (f) => {
      if (f === st.f) return;
      st.f = f; const k = Math.min(f, st.frames - 1);
      shown = st.cum[k + 1]; st.geo.setDrawRange(0, st.vcum[k + 1]);
      clearGroup(st.hot);
      if (f < st.frames) {
        const P = [], C = [];
        for (const id of st.byFrame[f]) { const c = st.cells[id]; pushTile(P, C, c, top(st.world, id) * st.L + .045, .7, [1, .95, .55]); }
        if (P.length) st.hot.add(colorMesh(P, C, { order: 3 }));
      }
    };
    return {
      refresh(w) {
        clearGroup(g); st = null; T = 0; shown = 0;
        const world = asWorld(w), L = Lh(host), r = coroutineFrames(world), frames = r.stats.frames, cells = world.cells;
        if (!r.total || !frames) return;
        const byFrame = Array.from({ length: frames }, () => []);
        r.frameOf.forEach((f, id) => { if (f >= 0) byFrame[Math.min(f, frames - 1)].push(id); });
        const P = [], C = [], cum = [0], vcum = [0], A = rgb('#8fb8de'), B = rgb('#5f8fc4');
        byFrame.forEach((ids, f) => {
          for (const id of ids) pushTile(P, C, cells[id], top(world, id) * L + .025, .88, Math.floor(f / 4) % 2 ? B : A);
          cum.push(cum.at(-1) + ids.length); vcum.push(P.length / 3);
        });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
        g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
        const hot = new THREE.Group(); hot.name = 'coroutine-frame'; g.add(hot);
        st = { world, cells, L, frames, byFrame, cum, vcum, geo, hot, f: -1, stats: r.stats };
        show(0);
      },
      update(dt) {
        if (!st) return;
        T += dt;
        const period = (st.frames + CO_HOLD) / CO_FPS;
        if (T >= period) T %= period;
        show(Math.floor(T * CO_FPS));
      },
      dispose() { disposeGroup(g); st = null; },
      get count() { return shown; },
      get stats() { return st ? { frame: st.f, ...st.stats } : null; },
    };
  },

  /** 911913981731885056：worldSilhouette 256² → downsampleMask 64² → 贴图 + crisp 材质，叠在黑菱形底板上，悬在岛上方。 */
  islandsnap(host) {
    const g = layerGroup(host, 'p4b-island-snapshot');
    let n = 0, stats = null;
    const N = 256, M = 64, MINI = .5;
    return {
      refresh(w) {
        clearGroup(g); n = 0; stats = null;
        const world = asWorld(w), L = Lh(host), f = islandFrame(world);
        if (!f) return;
        const truth = worldSilhouette(world, buildCellIndex(world.grid), { size: N, center: f.center, half: f.half });
        const small = downsampleMask(truth, N, M), crisp = crispSnapshotCPU(small, M, N);
        const pixels = new Uint8Array(M * M * 4), land = [226, 222, 206];
        for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
          const a = small[j * M + i], o = ((M - 1 - j) * M + i) * 4;   // 行 j = z 递增；平面躺倒后贴图 v 向 -z，所以翻行
          pixels[o] = land[0] * a; pixels[o + 1] = land[1] * a; pixels[o + 2] = land[2] * a; pixels[o + 3] = Math.round(a * 255);
          if (a >= .5) n++;
        }
        const side = 2 * f.half * MINI, tex = snapshotTexture({ pixels, size: M });
        const map = new THREE.Group(); map.name = 'snapshot-map'; map.rotation.x = -Math.PI / 2;
        const plate = createSnapshotPlate({ size: side });
        const quad = new THREE.Mesh(new THREE.PlaneGeometry(side, side).rotateZ(Math.PI / 4), snapshotMaterial(tex, { crisp: true }));
        quad.renderOrder = 1;
        map.add(plate, quad);
        map.position.set(f.center[0], (maxTop(world) + 4) * L, f.center[1]);
        g.add(map);
        stats = { landTexels: n, iou: snapshotMetrics.iou(crisp, truth), rmse: snapshotMetrics.rmse(crisp, truth), plate: snapshotPlateGeometry(side) };
      },
      update() {},
      dispose() { disposeGroup(g); },
      get count() { return n; },
      get stats() { return stats; },
    };
  },

  /** 823848950553780226：BattleC04 dense 扬尘，6 名行人沿贴墙一层建成地往返，refresh 预跑 2.5s。 */
  dustpuffs(host) {
    const g = layerGroup(host, 'p4b-dust-puffs');
    let battle = null, walkers = [], path = null;
    const drop = () => { if (battle) { battle.dispose(); battle = null; } clearGroup(g); walkers = []; path = null; };
    const place = (u) => {
      const total = path.len, s = u.s % (2 * total), d = s <= total ? s : 2 * total - s;
      let i = 1; while (i < path.cum.length - 1 && path.cum[i] < d) i++;
      const a = path.pts[i - 1], b = path.pts[i], seg = path.cum[i] - path.cum[i - 1] || 1, t = Math.min(1, Math.max(0, (d - path.cum[i - 1]) / seg));
      const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1;
      u.x = a[0] + dx * t - dz / l * u.side; u.z = a[2] + dz * t + dx / l * u.side; u.y = a[1] + (b[1] - a[1]) * t;
      u.mesh.position.set(u.x, u.y, u.z);
    };
    const step = (dt) => {
      for (const u of walkers) { u.s += DUST_SPEED * dt; place(u); }
      battle.update(dt, { units: walkers });
    };
    return {
      refresh(w) {
        drop();
        const world = asWorld(w), L = Lh(host), route = dustRoute(world);
        if (route.length < 2) return;
        const pts = route.map((id) => { const c = world.cells[id]; return [c.cx, top(world, id) * L, c.cz]; }), cum = [0];
        for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
        path = { pts, cum, len: cum.at(-1) };
        battle = new BattleC04({ levelHeight: L, scene: g, index: buildCellIndex(world.grid), town: world });
        battle.setDust(true);
        const body = new THREE.CylinderGeometry(.06, .08, .22, 8).translate(0, .11, 0), mat = new THREE.MeshBasicMaterial({ color: 0x3b3531 });
        walkers = Array.from({ length: DUST_WALKERS }, (_, i) => {
          const mesh = new THREE.Mesh(body, mat); g.add(mesh);
          return { s: i / DUST_WALKERS * 2 * path.len, side: ((i % 3) - 1) * .14, x: 0, y: 0, z: 0, mesh };
        });
        for (const u of walkers) place(u);
        battle.update(0, { units: walkers });
        for (let k = 0; k < DUST_PRE; k++) step(1 / 30);
      },
      update(dt) { if (battle) step(dt); },
      dispose() { drop(); g.removeFromParent(); },
      get count() { return battle ? battle.stats.dust : 0; },
      get stats() { return battle ? { ...battle.stats } : null; },
    };
  },
  unitconfirm(host) {
    const g = layerGroup(host, 'p4b-unit-confirm');
    let S = null, T = 0;
    const drop = () => {
      if (S) { S.c03.cancelPopup(); for (const x of [S.c03.sphereGeo, S.c03.discGeo, S.c03.ringGeo]) x.dispose(); }
      clearGroup(g); S = null;
    };
    const hitAt = (node) => ({ cell: node.cell, point: { x: node.cell.cx, y: node.floor * S.L, z: node.cell.cz } });
    const nodeXYZ = (n) => [n.x ?? n.cell.cx, n.floor * S.L, n.z ?? n.cell.cz];
    const placeSquad = (sq, p) => { sq.members.forEach((u, i) => { u.x = p[0] + SQUAD_SLOTS[i][0]; u.y = p[1]; u.z = p[2] + SQUAD_SLOTS[i][1]; u.mesh.position.set(u.x, u.y, u.z); }); };
    const squadAt = (sq, t) => {
      const w = sq.walk; if (!w) return;
      const d = Math.min(w.len, Math.max(0, (t - w.t0) * SQUAD_SPEED));
      let i = 1; while (i < w.cum.length - 1 && w.cum[i] < d) i++;
      const a = w.pts[i - 1], b = w.pts[i] ?? a, seg = (w.cum[i] ?? 0) - w.cum[i - 1] || 1, k = Math.min(1, Math.max(0, (d - w.cum[i - 1]) / seg));
      placeSquad(sq, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]);
      for (const u of sq.members) u.navFloor = d >= w.len ? w.to.floor : (k < .5 ? w.from.floor : w.to.floor);
      if (d >= w.len) sq.walk = null;
    };
    // 小队真按 c03 写进去的 goal / goalFloor 走：导航图 search 出节点路径，按 1.2 单位/秒走完。
    const walkTo = (sq, t) => {
      const nav = S.nav, from = nav.unitNode(sq.members[0]), to = nav.graph.nodes[nav.graph.at(sq.goal, sq.goalFloor)];
      if (!from || !to) return 0;
      const ids = nav.graph.search(from.id, to.id).path, pts = (ids.length ? ids : [from.id]).map((id) => nodeXYZ(nav.graph.nodes[id])), cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
      sq.walk = { from, to, pts, cum, len: cum.at(-1), t0: t };
      const P = []; for (let i = 1; i < pts.length; i++) P.push(pts[i - 1][0], pts[i - 1][1] + .03, pts[i - 1][2], pts[i][0], pts[i][1] + .03, pts[i][2]);
      if (P.length) { const l = segLines(P, sq.color, { opacity: .85, depthTest: false, order: 30 }); S.paths.add(l); }
      return sq.walk.len / SQUAD_SPEED;
    };
    // 按 c03.pending.options 在 pending.picked 格上方画横排方钮（52px 方钮 / 6px 间距 / 3px 底边，图标走原 SVG 路径）。
    const drawPopup = () => {
      clearGroup(S.popup);
      const P = S.c03.pending; S.shown = P ? [...P.options] : [];
      if (!P) return;
      const { cell, floor } = P.picked, n = P.options.length, bw = 52 * CPX, gap = 6 * CPX, W = n * bw + (n - 1) * gap;
      S.popup.position.set(cell.cx, floor * S.L + .2, cell.cz);
      const F = [], FC = [];
      P.options.forEach((k, i) => {
        const [bg, edge] = CONFIRM_BTN[k], x = -W / 2 + bw / 2 + i * (bw + gap), y = 1.15 * bw / 2 + .06;
        pushRect(F, FC, x, y - 3 * CPX, bw, bw, 0, 0, rgb(edge));
        pushRect(F, FC, x, y, bw, bw, 0, .002, rgb(edge));
        pushRect(F, FC, x, y, bw - 4 * CPX, bw - 4 * CPX, 0, .004, rgb(bg));
        const ox = x - 9 * CPX, oy = y - 2 * CPX;
        const segs = svgSegments(CONFIRM_ICON[k]), toXY = (px, py) => [ox + px * CPX, oy - py * CPX];
        for (const [x0, y0, x1, y1] of segs) {
          const [a0, a1] = toXY(x0, y0), [b0, b1] = toXY(x1, y1), dx = b0 - a0, dy = b1 - a1, l = Math.hypot(dx, dy) || 1;
          pushRect(F, FC, (a0 + b0) / 2, (a1 + b1) / 2, l + 1.8 * CPX, 1.8 * CPX, -Math.atan2(dy, dx) * 180 / Math.PI, .006, [1, 1, 1]);
        }
        if (k === 'move') { for (const [px, py] of [[9, 13], [3, 4], [15, 4]]) { const [vx, vy] = toXY(px, py); F.push(vx, vy, .006); FC.push(1, 1, 1); } }
        const lab = textPlane([CONFIRM_BTN[k][2]], { w: bw * .9, h: bw * .32, px: 64, fg: '#ffffff', font: 'system-ui, sans-serif' });
        if (lab) { lab.position.set(x, y + bw * .2, .008); lab.material.depthTest = false; lab.renderOrder = 33; S.popup.add(lab); }
      });
      S.popup.add(colorMesh(F, FC, { depthTest: false, order: 32 }));
    };
    const fire = (ev) => {
      const { c03, b, sqA, sqB, C } = S;
      if (ev === 'askMove') { b.selected = sqA; b.onPointer(hitAt(C)); }
      else if (ev === 'confirmMove') { c03.confirmAction('move'); S.next.push([T + walkTo(sqA, T) + CONFIRM_GAP, 'askSwap']); }
      else if (ev === 'askSwap') { b.selected = sqA; b.onPointer(hitAt(sqB.home)); }
      else if (ev === 'confirmSwap') { c03.confirmAction('swap'); S.next.push([T + Math.max(walkTo(sqA, T), walkTo(sqB, T)) + CONFIRM_REST, 'reset']); }
      else if (ev === 'reset') { resetCycle(); return; }
      if (ev === 'askMove' || ev === 'askSwap') S.next.push([T + CONFIRM_HOLD, ev === 'askMove' ? 'confirmMove' : 'confirmSwap']);
      // 浏览器里 c03 会往 body 挂一个 fixed 定位的 DOM 弹窗；显示层改用场景内的按钮，DOM 弹窗收掉（pending / 六环保留）。
      if (c03.popup) { c03.popup.remove(); c03.popup = null; }
      drawPopup(); S.events.push(ev);
    };
    const resetCycle = () => {
      const { c03, b, sqA, sqB } = S;
      c03.cancelPopup(); clearGroup(S.paths); b.selected = null; b.scale = 1;
      for (const sq of [sqA, sqB]) { sq.goal = sq.home.cell; sq.goalFloor = sq.home.floor; sq.walk = null; placeSquad(sq, nodeXYZ(sq.home)); for (const u of sq.members) u.navFloor = sq.home.floor; }
      S.cycles++; S.cycleT = T; S.next = [[T, 'askMove']];
    };
    const advance = () => {
      for (;;) {
        S.next.sort((a, b) => a[0] - b[0]);
        if (!S.next.length || S.next[0][0] > T + 1e-9) break;
        fire(S.next.shift()[1]);
      }
      for (const sq of [S.sqA, S.sqB]) squadAt(sq, T);
      const sel = S.b.selected; S.selRing.visible = !!sel && !sel.walk;
      if (S.selRing.visible) { const m = sel.members; S.selRing.position.set(m.reduce((s, u) => s + u.x, 0) / m.length, m[0].y + .02, m.reduce((s, u) => s + u.z, 0) / m.length); }
      if (host.camera) S.popup.quaternion.copy(host.camera.quaternion);
    };
    return {
      refresh(w) {
        drop(); T = 0;
        const world = asWorld(w), L = Lh(host), site = confirmSites(world, { L });
        if (!site) return;
        const nav = site.nav, index = nav.index;
        const b = {
          group: g, running: false, L, world, units: [], squads: [], selected: null, scale: 1,
          view: { camera: host.camera ?? new THREE.PerspectiveCamera(), index, mesh: null, renderer: null },
          navigation: nav,
          // 与 battle.js onPointer 同序：先给 c03（确认弹窗），再「点到小队 → 选中」，否则 pick + plan 下令。
          onPointer(hit) {
            if (!hit?.cell) return false;
            if (S.c03.onPointer(hit)) return true;
            let best = null, bd = .6;
            for (const sq of this.squads) {
              if (!sq.alive) continue;
              const m = sq.members.filter((u) => !u.dead), x = m.reduce((s, u) => s + u.x, 0) / m.length, y = m.reduce((s, u) => s + u.y, 0) / m.length, z = m.reduce((s, u) => s + u.z, 0) / m.length;
              const d = Math.hypot(x - hit.point.x, z - hit.point.z, y - hit.point.y); if (d < bd) { bd = d; best = sq; }
            }
            if (best) { this.selected = best; this.scale = .15; return true; }
            if (this.selected) {
              const picked = this.navigation.pick(hit.cell, hit.point.y), lead = this.selected.members.find((u) => !u.dead && !u.onBoat);
              if (!picked || !lead || !this.navigation.plan(lead, picked.cell, picked.floor)) { S.refused++; return true; }
              this.selected.goal = picked.cell; this.selected.goalFloor = picked.floor;
              this.selected = null; this.scale = 1;
            }
            return true;
          },
        };
        const c03 = new BattleC03(b);
        c03.set('confirm', true);
        // c03 构造时顺带建的火星点云 / 盔饰实例与确认弹窗无关，不挂进显示层。
        for (const o of [c03.sparkPoints, c03.crests]) { c03.group.remove(o); o.geometry.dispose(); o.material.dispose(); }
        const body = new THREE.CylinderGeometry(.045, .055, .2, 8).translate(0, .1, 0), head = new THREE.SphereGeometry(.04, 10, 8).translate(0, .24, 0);
        const squad = (id, home, color) => {
          const mat = new THREE.MeshBasicMaterial({ color }), skin = new THREE.MeshBasicMaterial({ color: '#e9c9a7' });
          const sq = { id, home, goal: home.cell, goalFloor: home.floor, alive: true, color, members: [], walk: null };
          for (let i = 0; i < SQUAD_SLOTS.length; i++) {
            const mesh = new THREE.Group(); mesh.add(new THREE.Mesh(body, mat), new THREE.Mesh(head, skin)); g.add(mesh);
            const u = { x: 0, y: 0, z: 0, dead: false, onBoat: false, navFloor: home.floor, radius: nav.radius, squad: sq, mesh };
            sq.members.push(u); b.units.push(u);
          }
          b.squads.push(sq); return sq;
        };
        const sqA = squad(0, site.A, '#4f7fd8'), sqB = squad(1, site.B, '#d0643a');
        const selRing = new THREE.Mesh(new THREE.RingGeometry(.15, .18, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f3d36b', transparent: true, opacity: .9, depthTest: false }));
        selRing.renderOrder = 30; g.add(selRing);
        const popup = new THREE.Group(), paths = new THREE.Group(); g.add(popup, paths);
        S = { L, nav, b, c03, sqA, sqB, C: site.C, selRing, popup, paths, shown: [], next: [], events: [], cycles: 0, cycleT: 0, refused: 0 };
        resetCycle(); advance();
      },
      update(dt) { if (!S) return; T += dt; advance(); },
      dispose() { drop(); g.removeFromParent(); },
      get count() { return S ? S.shown.length + (S.c03.marker?.visible ? 1 : 0) : 0; },
      get stats() {
        if (!S) return null;
        const { c03, sqA, sqB } = S, m = c03.marker;
        return { ...c03.stats, options: [...S.shown], pending: !!c03.pending, marker: m?.visible ? [m.position.x, m.position.y, m.position.z] : null,
          goals: [sqA, sqB].map((sq) => [sq.goal.id, sq.goalFloor]), homes: [sqA.home.cell.id, sqB.home.cell.id, S.C.cell.id], events: [...S.events], cycles: S.cycles, refused: S.refused };
      },
    };
  },
};
