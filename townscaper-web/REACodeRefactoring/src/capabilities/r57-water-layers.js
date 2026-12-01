/**
 * r57-water-layers.js — 第 57 批 water 组显示层工厂（主线程，可 import three）。
 * FACTORIES[name](host) → { refresh(world), update(dt), dispose(), count }
 *
 * 七层都只加几何不改体素；数据全部来自 water/ core/ sphere/ 里的纯函数（node 可测），这里只负责搬上 GPU：
 *   cascades     崖上小瀑布：槽口 + 上青下白落水带 + 暗缝 + 基部白扇（1007587828992266240）
 *   icefringe    崖面冰帘：圆头竖条 + 落地那几条脚下的白（1007587825024425984）
 *   tideflat     岛脚瓣状沙裙 + 提亮湿边 + 断续泡沫（1007587817021636609 / 1007587821220229120）
 *   waterline    暗缝 + 外扩 2px 白沫 + 碎沫 + 平涂岛影（1666429884208381953）
 *   distcontour  到岸距离场等值线：叠加晕 + (234,255,250) 2px 芯（902103473365417984）
 *   planetatmo   天上一颗星球精灵，贴图由 renderPlanetPixels 逐段重算（768886648625061889）
 *   skyfilm      倒扣半球天穹，贴图由 skyRGB 每秒重算（1243228419162341379）
 */
import * as THREE from 'three';
import { cascadesForWorld } from '../water/cascades.js';
import { fringesForWorld } from '../water/icefringe.js';
import { apronsForWorld } from '../water/tideflat.js';
import { waterlineForWorld, offsetRing, MEASURED as WL } from '../water/waterline.js';
import { worldContours, MEASURED as DC } from '../core/distcontour.js';
import { renderPlanetPixels } from '../sphere/planet-atmo.js';
import { skyRGB } from '../core/skyfilm.js';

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

/** meshBuf().toArrays() → 带 rgba 顶点色的透明网格（双面、不写深度）。 */
function colorMesh(arr, { renderOrder = 2, opacity = 1, blending = THREE.NormalBlending } = {}) {
  if (!arr || !arr.indices.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(arr.positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(arr.colors, 4));
  geo.setIndex(new THREE.BufferAttribute(arr.indices, 1));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending, fog: false });
  const m = new THREE.Mesh(geo, mat); m.renderOrder = renderOrder;
  return m;
}

/** {positions, indices} + 单色 → 平涂网格。 */
function flatMesh(arr, color, { opacity = 1, renderOrder = 2, polygonOffset = false } = {}) {
  if (!arr || !arr.indices.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(arr.positions, 3));
  geo.setIndex(new THREE.BufferAttribute(arr.indices instanceof Uint32Array ? arr.indices : new Uint32Array(arr.indices), 1));
  const mat = new THREE.MeshBasicMaterial({ color: rgb(color), transparent: opacity < 1, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const m = new THREE.Mesh(geo, mat); m.renderOrder = renderOrder;
  return m;
}

/** 屏幕定宽线：同一组线段在裁剪空间按 offs 像素平移各画一遍（WebGL 的 lineWidth 恒 1px）。 */
function pxLineSet(positions, color, offs, { opacity = 1, additive = false, renderOrder = 3 } = {}) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const res = new THREE.Vector2(typeof innerWidth === 'number' ? innerWidth * (devicePixelRatio || 1) : 1280, typeof innerHeight === 'number' ? innerHeight * (devicePixelRatio || 1) : 720);
  return offs.map(([ox, oy], i) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: rgb(color) }, uOff: { value: new THREE.Vector2(ox, oy) }, uRes: { value: res }, uA: { value: opacity } },
      vertexShader: 'uniform vec2 uOff; uniform vec2 uRes; void main(){ vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); p.xy += uOff * 2.0 / uRes * p.w; p.z -= 0.0004 * p.w; gl_Position = p; }',
      fragmentShader: 'uniform vec3 uColor; uniform float uA; void main(){ gl_FragColor = vec4(uColor, uA); }',
      transparent: opacity < 1 || additive, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const line = new THREE.LineSegments(i ? geo.clone() : geo, mat);
    line.renderOrder = renderOrder;
    return line;
  });
}
const addAll = (group, objs) => { for (const o of objs) if (o) group.add(o); };

/* 第 58 批（approxa）：硬水线真正屏幕定宽（1666429884208381953：相机在推、白沫核始终 2px）。
 * 顶点里存岸线基点 + 前后邻点 + 水法线 + 像素偏移，着色器投到屏幕后按斜接法线平移 aOff 像素；
 * 竖墙（暗缝）按"世界 +y 一单位 = 屏幕几像素"抬 aUp 像素。uRes/uPx 每次绘制前从 renderer 取（onBeforeRender），
 * 与 src/water/waterline.js 的 screenBandVertex 同一算式。 */
const SCREEN_VS = `
attribute vec3 aPrev; attribute vec3 aNext; attribute vec2 aNrm; attribute float aOff; attribute float aUp; attribute vec2 aCorner; attribute float aDist;
uniform vec2 uRes; uniform float uPx;
vec2 toS(vec4 c){ return c.xy / c.w * 0.5 * uRes; }
vec2 nz(vec2 v, vec2 f){ float l = length(v); return l > 1e-5 ? v / l : f; }
void main(){
  mat4 M = projectionMatrix * modelViewMatrix;
  vec4 c = M * vec4(position, 1.0);
  vec2 s = toS(c);
  if (aUp > 0.0) {
    float k = length(toS(M * vec4(position + vec3(0.0, 1.0, 0.0), 1.0)) - s);
    gl_Position = M * vec4(position + vec3(0.0, aUp * uPx / max(k, 1e-4), 0.0), 1.0);
    return;
  }
  if (aDist > 0.0 || aCorner != vec2(0.0)) {   // 第 59 批：碎沫（锚点沿水法线屏幕方向 aDist px + 角点）/ 岛影（整体平移）
    if (aDist > 0.0) s += nz(toS(M * vec4(position + vec3(aNrm.x, 0.0, aNrm.y) * 0.01, 1.0)) - s, vec2(0.0)) * aDist * uPx;
    s += vec2(aCorner.x, -aCorner.y) * uPx;
    gl_Position = vec4(s / (0.5 * uRes) * c.w, c.z, c.w);
    return;
  }
  if (aOff == 0.0 && aUp == 0.0 && aNrm == vec2(0.0)) { gl_Position = c; return; }
  vec2 sp = toS(M * vec4(aPrev, 1.0)), sn = toS(M * vec4(aNext, 1.0));
  vec2 t2r = nz(sn - s, vec2(1.0, 0.0)), t1 = nz(s - sp, t2r), t2 = nz(sn - s, t1);
  vec2 n1 = vec2(-t1.y, t1.x), n2 = vec2(-t2.y, t2.x);
  vec2 m = nz(n1 + n2, n1);
  float sc = 1.0 / max(0.45, dot(m, n1));
  vec2 sw = toS(M * vec4(position + vec3(aNrm.x, 0.0, aNrm.y) * 0.01, 1.0)) - s;
  if (dot(sw, m) < 0.0) m = -m;
  s += m * (aOff * uPx * sc);
  gl_Position = vec4(s / (0.5 * uRes) * c.w, c.z, c.w);
}`;
const _bufSize = new THREE.Vector2();
/** 屏幕定宽带/墙网格（数据来自 waterline.js 的 ringScreenBand / ringScreenWall）。 */
function screenMesh(arr, color, { opacity = 1, renderOrder = 2 } = {}) {
  if (!arr || !arr.indices.length) return null;
  const n = arr.positions.length / 3, geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(arr.positions, 3));
  geo.setAttribute('aPrev', new THREE.Float32BufferAttribute(arr.prev || arr.positions, 3));
  geo.setAttribute('aNext', new THREE.Float32BufferAttribute(arr.next || arr.positions, 3));
  geo.setAttribute('aNrm', new THREE.Float32BufferAttribute(arr.normal || new Float32Array(n * 2), 2));
  geo.setAttribute('aOff', new THREE.Float32BufferAttribute(arr.offPx || new Float32Array(n), 1));
  geo.setAttribute('aUp', new THREE.Float32BufferAttribute(arr.upPx || new Float32Array(n), 1));
  geo.setAttribute('aCorner', new THREE.Float32BufferAttribute(arr.corner || new Float32Array(n * 2), 2));
  geo.setAttribute('aDist', new THREE.Float32BufferAttribute(arr.distPx || new Float32Array(n), 1));
  geo.setIndex(new THREE.BufferAttribute(arr.indices, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: rgb(color) }, uA: { value: opacity }, uRes: { value: new THREE.Vector2(1280, 720) }, uPx: { value: 1 } },
    vertexShader: SCREEN_VS,
    fragmentShader: 'uniform vec3 uColor; uniform float uA; void main(){ gl_FragColor = vec4(uColor, uA); }',
    transparent: opacity < 1, depthWrite: false, side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(geo, mat); m.renderOrder = renderOrder; m.frustumCulled = false;
  m.onBeforeRender = (renderer) => { renderer.getDrawingBufferSize(_bufSize); mat.uniforms.uRes.value.copy(_bufSize); mat.uniforms.uPx.value = renderer.getPixelRatio(); };
  return m;
}

export const FACTORIES = {
  /** 小瀑布：每挂 ribbon / notch / fan 三张网格 + 一条暗缝线 */
  cascades(host) {
    const L = groupLayer(host, 'r57-cascades');
    let items = 0;
    return {
      refresh(world) {
        L.clear();
        const list = cascadesForWorld(world, { levelHeight: Lh(host) });
        items = list.length;
        for (const { mesh } of list) {
          addAll(L.group, [colorMesh(mesh.notch, { renderOrder: 2 }), colorMesh(mesh.ribbon, { renderOrder: 3 }), colorMesh(mesh.fan, { renderOrder: 3 })]);
          if (mesh.slit && mesh.slit.length) {
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.Float32BufferAttribute(mesh.slit, 3));
            const line = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: rgb([150, 170, 178]), transparent: true, opacity: 0.55, depthWrite: false }));
            line.renderOrder = 4; L.group.add(line);
          }
        }
      },
      update() {},
      dispose: L.dispose,
      get count() { return items; },
    };
  },

  /** 冰帘：所有岩崖朝水面合成一张条带网格 + 一张落地白 */
  icefringe(host) {
    const L = groupLayer(host, 'r57-icefringe');
    let items = 0;
    return {
      refresh(world) {
        L.clear();
        const list = fringesForWorld(world, { levelHeight: Lh(host) });
        items = list.reduce((s, f) => s + f.mesh.fringe.items.length, 0);
        for (const { mesh } of list) addAll(L.group, [colorMesh(mesh.strips, { renderOrder: 3 }), colorMesh(mesh.foam, { renderOrder: 2 })]);
      },
      update() {},
      dispose: L.dispose,
      get count() { return items; },
    };
  },

  /** 沙裙：每条岸线环一张沙网格（内沙色 → 外缘湿沙提亮）+ 一张泡沫 */
  tideflat(host) {
    const L = groupLayer(host, 'r57-tideflat');
    let items = 0;
    return {
      refresh(world) {
        L.clear();
        const list = apronsForWorld(world);
        items = list.reduce((s, a) => s + a.mesh.blobs + a.mesh.specks, 0);
        for (const { mesh } of list) addAll(L.group, [colorMesh(mesh.sand, { renderOrder: 1 }), colorMesh(mesh.foam, { renderOrder: 2 })]);
      },
      update() {},
      dispose: L.dispose,
      get count() { return items; },
    };
  },

  /**
   * 水线：平涂岛影 → 白沫 AA → 白沫核 → 碎沫；暗缝在 2D 里压在陆侧 1–3px，
   * 3D 里那一侧被崖面挡住，所以改成贴在岸线上的一条竖带（水面到 2px 高），从侧面看就是"水线处一道暗缝"。
   */
  waterline(host) {
    const L = groupLayer(host, 'r57-waterline');
    let items = 0;
    return {
      refresh(world) {
        L.clear();
        const d = waterlineForWorld(world);
        items = d.rings.length;
        const y = 0.02, p = d.pxToWorld;
        // 第 59 批：默认屏幕定像素（碎沫 / 岛影）；host.waterlineScreen === false 退回世界单位对照
        const screen = host.waterlineScreen !== false;
        if (screen && d.screen.shadow) for (const ring of d.screen.shadow.rings) {
          const tris = THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), []);
          const positions = new Float32Array(ring.length * 3), corner = new Float32Array(ring.length * 2);
          ring.forEach(([x, z], i) => { positions.set([x, d.screen.shadow.y, z], i * 3); corner.set(d.screen.shadow.shiftPx, i * 2); });
          const o = screenMesh({ positions, corner, indices: new Uint32Array(tris.flat()) }, WL.shadow, { opacity: 0.45, renderOrder: 1 });
          if (o) o.name = 'shadow';
          addAll(L.group, [o]);
        }
        if (!screen) for (const ring of d.shadow) {
          const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
          const tris = THREE.ShapeUtils.triangulateShape(contour, []);
          const positions = new Float32Array(ring.length * 3);
          ring.forEach(([x, z], i) => positions.set([x, 0.012, z], i * 3));
          addAll(L.group, [flatMesh({ positions, indices: new Uint32Array(tris.flat()) }, WL.shadow, { opacity: 0.45, renderOrder: 1 })]);
        }
        // 第 58 批：默认屏幕定宽（host.waterlineScreen === false 退回补前的世界宽近似，只作对照）
        if (screen) {
          const name = (o, n) => { if (o) o.name = n; return o; };
          for (const b of d.screen.seam) addAll(L.group, [name(screenMesh(b, WL.seam, { renderOrder: 2 }), 'seam')]);
          for (const b of d.screen.foamAA) addAll(L.group, [name(screenMesh(b, WL.foam, { opacity: 0.55, renderOrder: 3 }), 'foamAA')]);
          for (const b of d.screen.foam) addAll(L.group, [name(screenMesh(b, WL.foam, { renderOrder: 4 }), 'foam')]);
        }
        const seamH = ((WL.seamWidth[0] + WL.seamWidth[1]) / 2) * p;
        if (!screen) for (const ring of d.rings) {
          const r = offsetRing(ring, 0.004), n = r.length, positions = new Float32Array(n * 6), idx = [];
          for (let i = 0; i < n; i++) {
            positions.set([r[i][0], 0, r[i][1], r[i][0], y + seamH, r[i][1]], i * 6);
            const j = (i + 1) % n; idx.push(i * 2, j * 2, j * 2 + 1, i * 2, j * 2 + 1, i * 2 + 1);
          }
          addAll(L.group, [flatMesh({ positions, indices: new Uint32Array(idx) }, WL.seam, { renderOrder: 2 })]);
        }
        if (!screen) for (const b of d.foamAA) addAll(L.group, [flatMesh(b, WL.foam, { opacity: 0.55, renderOrder: 3 })]);
        if (!screen) for (const b of d.foam) { const o = flatMesh(b, WL.foam, { renderOrder: 4 }); if (o) o.name = 'foam'; addAll(L.group, [o]); }
        if (screen) for (const f of d.screen.flecks) { const o = screenMesh(f, WL.foam, { opacity: 0.75, renderOrder: 4 }); if (o) o.name = 'flecks'; addAll(L.group, [o]); }
        if (!screen && d.flecks.length) {
          const positions = new Float32Array(d.flecks.length * 12), idx = [];
          d.flecks.forEach((f, k) => {
            const ux = Math.cos(f.ang) * f.len / 2, uz = Math.sin(f.ang) * f.len / 2, vx = -Math.sin(f.ang) * f.w / 2, vz = Math.cos(f.ang) * f.w / 2;
            positions.set([f.x - ux - vx, y, f.z - uz - vz, f.x + ux - vx, y, f.z + uz - vz, f.x + ux + vx, y, f.z + uz + vz, f.x - ux + vx, y, f.z - uz + vz], k * 12);
            idx.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
          });
          addAll(L.group, [flatMesh({ positions, indices: new Uint32Array(idx) }, WL.foam, { opacity: 0.75, renderOrder: 4 })]);
        }
      },
      update() {},
      dispose: L.dispose,
      get count() { return items; },
    };
  },

  /** 距离等值线：先画叠加晕（±2px 四份，haloGain），再画 2px 芯（结论③：先晕后芯） */
  distcontour(host) {
    const L = groupLayer(host, 'r57-distcontour');
    let items = 0;
    return {
      refresh(world) {
        L.clear();
        const d = worldContours(world, { levelHeight: Lh(host) });
        items = d.lines.length;
        if (!d.segments.length) return;
        addAll(L.group, pxLineSet(d.segments, DC.aa, [[-2, 0], [2, 0], [0, -2], [0, 2]], { opacity: DC.haloGain, additive: true, renderOrder: 3 }));
        addAll(L.group, pxLineSet(d.segments, DC.core, [[0, 0], [1, 0], [0, 1], [1, 1]], { renderOrder: 4 }));
      },
      update() {},
      dispose: L.dispose,
      get count() { return items; },
    };
  },

  /** 星球：一张精灵，贴图 128² 由 renderPlanetPixels(alphaBg) 生成，每 0.5s 推一次经度 */
  planetatmo(host) {
    const L = groupLayer(host, 'r57-planetatmo');
    const S = 128, R = Math.round(S / 2 / 1.25);
    let tex = null, sprite = null, t = 0, acc = 0;
    // 数据行 0 在顶、纹理 v=0 在底：逐行倒着拷（Sprite 的 scale 取长度，负缩放翻不了）
    const paint = () => {
      const px = renderPlanetPixels(S, R, t * 20, { alphaBg: true }), dst = tex.image.data;
      for (let y = 0; y < S; y++) dst.set(px.subarray(y * S * 4, (y + 1) * S * 4), (S - 1 - y) * S * 4);
      tex.needsUpdate = true;
    };
    return {
      refresh() {
        L.clear();
        tex = new THREE.DataTexture(new Uint8Array(S * S * 4), S, S, THREE.RGBAFormat);
        tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
        paint();
        sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
        sprite.scale.set(26, 26, 1);
        sprite.position.set(-70, 55, -110);
        sprite.renderOrder = -1;
        L.group.add(sprite);
      },
      update(dt = 0) {
        if (!tex) return;
        t += dt; acc += dt;
        if (acc >= 0.5) { acc = 0; paint(); }
      },
      dispose: () => { L.dispose(); tex = null; sprite = null; },
      get count() { return sprite ? 1 : 0; },
    };
  },

  /**
   * 阴云天穹：上半球 BackSide，贴图 u 绕一圈（镜像重复 → 无缝），v 从天顶（片子第 0 行）到地平线（第 230 行）。
   * 每秒重算一次；云的平移与演化都在 skyRGB(t) 里，速度是实测 4.45px/s @512。
   */
  skyfilm(host) {
    const L = groupLayer(host, 'r57-skyfilm');
    const W = 128, H = 48, VSPAN = 230 / 512;
    let tex = null, dome = null, t = 0, acc = 0;
    const paint = () => {
      const data = tex.image.data;
      for (let y = 0; y < H; y++) {
        const v = (1 - y / (H - 1)) * VSPAN; // 纹理行 0 = 地平线（球面 uv.y=0）
        for (let x = 0; x < W; x++) {
          const c = skyRGB(x / W, v, t);
          const i = (y * W + x) * 4;
          data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255;
        }
      }
      tex.needsUpdate = true;
    };
    return {
      refresh() {
        L.clear();
        tex = new THREE.DataTexture(new Uint8Array(W * H * 4), W, H, THREE.RGBAFormat);
        tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
        tex.wrapS = THREE.MirroredRepeatWrapping; tex.repeat.set(2, 1);
        paint();
        const far = host.camera?.far ?? 1000;
        const radius = Math.min(400, far * 0.9);
        dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 12, 0, Math.PI * 2, 0, Math.PI / 2),
          new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, fog: false }));
        dome.renderOrder = -10; dome.name = 'skyfilm-dome';
        L.group.add(dome);
      },
      update(dt = 0) {
        if (!tex) return;
        if (host.camera && dome) dome.position.set(host.camera.position.x, 0, host.camera.position.z);
        t += dt; acc += dt;
        if (acc >= 1) { acc = 0; paint(); }
      },
      dispose: () => { L.dispose(); tex = null; dome = null; },
      get count() { return dome ? 1 : 0; },
    };
  },
};
