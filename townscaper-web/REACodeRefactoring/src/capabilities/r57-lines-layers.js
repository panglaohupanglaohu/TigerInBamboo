/**
 * r57-lines-layers.js — 第 57 批 lines 组显示层工厂（主线程，可 import three）。
 * FACTORIES[name](host) → { refresh(world), update(dt), dispose(), count }
 *
 * 七层都只加几何不改体素；数据全部来自 core/terrain/build 里的纯函数（node 可测），这里只负责搬上 GPU：
 *   darkcontour  深褐 1px 轮廓 + 背光折缝（1707497006640365880）
 *   rimline      岛顶外缘 2px 白线（837027901853810688 等六帖）
 *   grassedge    崖边草卡，描边强度 = 两次采样之差（1590674061092212738）
 *   grassplot    草地地块：路缘环带 + 1px 深描线 + 1px 暗缝（1178731576982724611）
 *   paintblotch  陆地顶面色斑贴图（1707490932017279035 / 1480635131614355459）
 *   viewmodes    外露体素壳四档上色，setMode 切换（1298689301488775169）
 *   looptint     半边边界环逐环上色（1459169210752507904）
 */
import * as THREE from 'three';
import { worldDarkLines, MEASURED as DARK } from '../core/darkcontour.js';
import { worldRimLoops, MEASURED as RIM } from '../core/rimline.js';
import { buildContrastField, scatterEdgeCards, cardStrengths } from '../core/grassedge.js';
import { worldPlots, MEASURED as PLOT } from '../build/grassplot.js';
import { blotchPixels, worldBlotchUV, PRESETS } from '../terrain/paintblotch.js';
import { worldShellFaces, worldFaceColors, MEASURED as VM } from '../core/viewmodes.js';
import { worldLoopTint, hsvToRgb, TINT } from '../core/looptint.js';

const rgb = (c) => new THREE.Color(`rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`);
const Lh = (host) => host.levelHeight ?? 0.5;

/** 一个 Group 挂到场景上，refresh 时清空重建；返回通用的 dispose / count。 */
function groupLayer(host, name) {
  const group = new THREE.Group(); group.name = name; host.scene.add(group);
  const clear = () => {
    for (const o of [...group.children]) { group.remove(o); o.geometry?.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m?.map?.dispose(); m?.dispose(); }); }
  };
  return { group, clear, dispose: () => { clear(); host.scene.remove(group); } };
}

/**
 * 屏幕定宽粗线：LineBasicMaterial 在 WebGL 里恒 1px，2px 白边就用同一组线段在裁剪空间各挪 (0/1, 0/1) 像素画四遍。
 * 线宽跟屏幕走不跟缩放走——正是 rimline ②「线宽屏幕恒定」。
 */
function pxLines(positions, color, widthPx, { loop = false } = {}) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const out = [];
  const offs = widthPx <= 1 ? [[0, 0]] : [[0, 0], [1, 0], [0, 1], [1, 1]];
  for (const [ox, oy] of offs) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: color }, uOff: { value: new THREE.Vector2(ox, oy) }, uRes: { value: new THREE.Vector2(typeof innerWidth === 'number' ? innerWidth * (devicePixelRatio || 1) : 1280, typeof innerHeight === 'number' ? innerHeight * (devicePixelRatio || 1) : 720) } },
      vertexShader: 'uniform vec2 uOff; uniform vec2 uRes; void main(){ vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); p.xy += uOff * 2.0 / uRes * p.w; p.z -= 0.0004 * p.w; gl_Position = p; }',
      fragmentShader: 'uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, 1.0); }',
      depthWrite: false,
    });
    const line = loop ? new THREE.LineLoop(ox || oy ? geo.clone() : geo, mat) : new THREE.LineSegments(ox || oy ? geo.clone() : geo, mat);
    line.renderOrder = 3;
    out.push(line);
  }
  return out;
}

/** 折线 [[x,z]…] 在高度 y 处 → LineSegments 的成对顶点。 */
function polyPairs(pts, y, closed, into = []) {
  const n = pts.length, m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) { const a = pts[i], b = pts[(i + 1) % n]; into.push(a[0], y, a[1], b[0], y, b[1]); }
  return into;
}

export const FACTORIES = {
  darkcontour(host) {
    const g = groupLayer(host, 'lines-darkcontour'); let n = 0;
    const col = rgb(DARK.color);
    return {
      refresh(w) {
        g.clear();
        const { creases, outline } = worldDarkLines(w, { L: Lh(host) });
        const pos = [];
        // 面坐标是 [x, z, 高]（Z 朝上，沿用原模块）→ three 的 (x, 高, z)
        for (const s of [...creases, ...outline]) pos.push(s.a[0], s.a[2], s.a[1], s.b[0], s.b[2], s.b[1]);
        n = creases.length + outline.length;
        if (pos.length) for (const l of pxLines(pos, col, DARK.width)) g.group.add(l);
      },
      update() {}, dispose: g.dispose, get count() { return n; },
    };
  },

  rimline(host) {
    const g = groupLayer(host, 'lines-rimline'); let n = 0;
    const col = rgb(RIM.color);
    return {
      refresh(w) {
        g.clear();
        const loops = worldRimLoops(w, { L: Lh(host) }), pos = [];
        for (const l of loops) polyPairs(l.pts, l.y + 0.006, l.closed, pos);
        n = loops.length;
        if (pos.length) for (const l of pxLines(pos, col, RIM.width)) g.group.add(l);
      },
      update() {}, dispose: g.dispose, get count() { return n; },
    };
  },

  grassedge(host) {
    const g = groupLayer(host, 'lines-grassedge');
    let cards = [], field = null, mesh = null, lastAz = null;
    const grass = new THREE.Color('#7d9a4a'), ink = new THREE.Color('#2a3320'), tmp = new THREE.Color();
    const recolor = (az) => {
      if (!mesh || !field) return;
      const s = cardStrengths(cards, field, { x: Math.cos(az), z: Math.sin(az) }, { elevation: 0.62, gain: 2.6 });
      for (let i = 0; i < cards.length; i++) mesh.setColorAt(i, tmp.copy(grass).lerp(ink, s[i] * 0.85));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      lastAz = az;
    };
    return {
      refresh(w) {
        g.clear(); mesh = null;
        const L = Lh(host);
        field = buildContrastField(w, { cells: w.cells }, { res: 128, levelHeight: L });
        cards = scatterEdgeCards(w, { cells: w.cells }, { levelHeight: L });
        if (!cards.length) return;
        const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5, 0);
        mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), cards.length);
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
        cards.forEach((c, i) => { q.setFromAxisAngle(up, -c.rot); m.compose(new THREE.Vector3(c.x, c.y, c.z), q, new THREE.Vector3(c.w, c.h, 1)); mesh.setMatrixAt(i, m); });
        g.group.add(mesh); recolor(0.6);
      },
      update() {
        const cam = host.camera; if (!cam || !mesh) return;
        const d = new THREE.Vector3(); cam.getWorldDirection(d);
        // 相机朝向的反方向就是"往背景看"的方向；转动超过 2° 才重算（原文"Not too jittery when turning the camera"）
        const az = Math.atan2(d.z, d.x);
        if (lastAz === null || Math.abs(az - lastAz) > 0.035) recolor(az);
      },
      dispose: g.dispose, get count() { return cards.length; },
    };
  },

  grassplot(host) {
    const g = groupLayer(host, 'lines-grassplot'); let n = 0;
    return {
      refresh(w) {
        g.clear();
        const L = Lh(host), plots = worldPlots(w);
        n = plots.length;
        const grassM = new THREE.MeshBasicMaterial({ color: rgb(PLOT.grass), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        const curbM = new THREE.MeshBasicMaterial({ color: rgb(PLOT.curb), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
        const outline = [], seam = [];
        for (const p of plots) {
          const y = p.top * L + 0.01;
          // 草：内缩环为外轮廓、洞的外扩环为孔
          const contour = p.inner.map(([x, z]) => new THREE.Vector2(x, z)), holes = p.holeInner.map((h) => h.map(([x, z]) => new THREE.Vector2(x, z)));
          const tris = THREE.ShapeUtils.triangulateShape(contour, holes), all = [...contour, ...holes.flat()], gp = [];
          for (const t of tris) for (const k of t) gp.push(all[k].x, y, all[k].y);
          const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
          g.group.add(new THREE.Mesh(gg, grassM));
          // 路缘：原环与内缩环一一对应，直接拼四边形环带
          const cp = [];
          const band = (a, b) => { for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; cp.push(a[i][0], y, a[i][1], a[j][0], y, a[j][1], b[j][0], y, b[j][1], a[i][0], y, a[i][1], b[j][0], y, b[j][1], b[i][0], y, b[i][1]); } };
          band(p.outer, p.inner); p.holes.forEach((h, i) => band(h, p.holeInner[i]));
          const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
          g.group.add(new THREE.Mesh(cg, curbM));
          polyPairs(p.outer, y + 0.002, true, outline); p.holes.forEach((h) => polyPairs(h, y + 0.002, true, outline));
          polyPairs(p.inner, y + 0.002, true, seam); p.holeInner.forEach((h) => polyPairs(h, y + 0.002, true, seam));
        }
        if (outline.length) for (const l of pxLines(outline, rgb(PLOT.outline), PLOT.outlineW)) g.group.add(l);
        if (seam.length) for (const l of pxLines(seam, rgb(PLOT.seam), PLOT.seamW)) g.group.add(l);
      },
      update() {}, dispose: g.dispose, get count() { return n; },
    };
  },

  paintblotch(host) {
    const g = groupLayer(host, 'lines-paintblotch'); let n = 0;
    let preset = 'clay';
    const self = {
      refresh(w) {
        g.clear(); n = 0;
        const map = worldBlotchUV(w); if (!map) return;
        const px = blotchPixels(256, PRESETS[preset]);
        const tex = new THREE.DataTexture(px.data, px.size, px.size, THREE.RGBAFormat);
        tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
        const pos = [], uv = [], L = Lh(host);
        for (const c of w.cells) {
          const t = w.top(c); if (t <= 0 || w.topIsBuilt(c)) continue;
          const y = t * L + 0.003; n++;
          for (let i = 1; i < c.pts.length - 1; i++) for (const p of [c.pts[0], c.pts[i], c.pts[i + 1]]) { pos.push(p.x, y, p.z); uv.push(...map.uv(p.x, p.z)); }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.group.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: true, opacity: 0.88, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })));
      },
      /** 'clay'（1707 干笔色斑）/ 'moss'（1480 湿笔苔藓） */
      setPreset(p) { if (PRESETS[p]) { preset = p; if (host.world) self.refresh(host.world); } },
      update() {}, dispose: g.dispose, get count() { return n; },
    };
    return self;
  },

  viewmodes(host) {
    const g = groupLayer(host, 'lines-viewmodes');
    let faces = [], mode = 'aomesh', mesh = null, wire = null;
    const paint = () => {
      if (!mesh) return;
      const col = mesh.geometry.getAttribute('color'); let k = 0;
      for (const f of faces) {
        const c = worldFaceColors(f, mode);
        for (let i = 1; i < f.pts.length - 1; i++) for (const j of [0, i, i + 1]) col.setXYZ(k++, c[j][0] / 255, c[j][1] / 255, c[j][2] / 255);
      }
      col.needsUpdate = true;
      if (wire) wire.visible = mode === 'aomesh';
    };
    const self = {
      refresh(w) {
        g.clear(); mesh = wire = null;
        faces = worldShellFaces(w, { L: Lh(host) });
        const pos = [], edges = [];
        for (const f of faces) {
          for (let i = 1; i < f.pts.length - 1; i++) for (const j of [0, i, i + 1]) pos.push(...f.pts[j]);
          for (let i = 0; i < f.pts.length; i++) edges.push(...f.pts[i], ...f.pts[(i + 1) % f.pts.length]);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
        mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
        g.group.add(mesh);
        // aomesh 档：1px 屏幕定宽网格线（MEASURED.wire）
        const [line] = pxLines(edges, new THREE.Color('#1e2224'), VM.wire); wire = line; g.group.add(wire);
        paint();
      },
      /** 'albedo' | 'shaded' | 'light' | 'aomesh' */
      setMode(m) { if (VM.modes.includes(m)) { mode = m; paint(); } },
      get mode() { return mode; },
      update() {}, dispose: g.dispose, get count() { return faces.length; },
    };
    return self;
  },

  looptint(host) {
    const g = groupLayer(host, 'lines-looptint'); let n = 0, prev = null;
    return {
      refresh(w) {
        g.clear();
        const L = Lh(host), r = worldLoopTint(w, { prev });
        prev = r.tint; n = r.loops.length;
        if (!r.he) return;
        // 顶点高度 = 共享该顶点的陆地格里最高的顶层（线画在台面上）
        const yOf = new Map();
        for (const c of w.cells) { const t = w.top(c); if (t <= 0) continue; for (const p of c.pts) yOf.set(p.id, Math.max(yOf.get(p.id) ?? 0, t * L + 0.008)); }
        const inner = [];
        for (const [a, b] of r.interior) inner.push(a.x, yOf.get(a.id), a.z, b.x, yOf.get(b.id), b.z);
        if (inner.length) for (const l of pxLines(inner, new THREE.Color(TINT.interior), TINT.stroke)) g.group.add(l);
        // 边界环：与内部边同 1px，只换色相（①：环上色是调试信息，不是描边）
        for (const lp of r.loops) {
          const pos = [];
          for (let i = 0; i < lp.verts.length; i++) {
            const a = lp.verts[i], b = lp.verts[(i + 1) % lp.verts.length], pa = lp.pts[i], pb = lp.pts[(i + 1) % lp.pts.length];
            pos.push(pa.x, yOf.get(a), pa.z, pb.x, yOf.get(b), pb.z);
          }
          const [cr, cg, cb] = hsvToRgb(lp.hue.h, lp.hue.s, lp.hue.v);
          for (const l of pxLines(pos, new THREE.Color().setRGB(cr, cg, cb, THREE.SRGBColorSpace), TINT.stroke)) g.group.add(l);
        }
      },
      update() {}, dispose: g.dispose, get count() { return n; },
    };
  },
};
