  m.customProgramCacheKey = () => 'tiger-v3-ear';
  return m;
}


/** White tapered whiskers (ivory core + ink shell), rooted on the skin surface, carried by the head bone. */
function buildWhiskers(skinGeo, headBone, headRest) {
  const K = TIGER_V3_K, pos = skinGeo.attributes.position;
  const surfaceZ = (x, y) => { let best = -Infinity; for (let i = 0; i < pos.count; i++) { const px = pos.getX(i) / K, py = pos.getY(i) / K; if (Math.abs(px - x) < .03 && Math.abs(py - y) < .03) best = Math.max(best, pos.getZ(i) / K); } return best; };
  const group = new THREE.Group(); group.name = 'tiger-v3-whiskers';
  const core = new THREE.MeshBasicMaterial({ color: '#F7F2E6', fog: false });
  const ink = new THREE.MeshBasicMaterial({ color: INK.line, fog: false, side: THREE.BackSide });
  const toBone = headRest.clone().invert();
  const specs = [];
  // three rows on each whisker pad: long, sweeping out and back, drooping slightly
  for (const sd of [1, -1]) {
    // 五缕主须：长短错落、弓形各异——上排扬、中排平、下排垂
    [[.105, 1.99, .44, .30], [.15, 1.992, .50, .16], [.115, 1.962, .42, .02], [.165, 1.958, .46, -.10], [.13, 1.93, .34, -.24]]
      .forEach(([x, y, len, rise]) => specs.push({ sd, x, y, len, rise, r: .0055 }));

  }
  for (const w of specs) {
    const z0 = surfaceZ(w.x, w.y); if (!Number.isFinite(z0)) continue;
    const a = new THREE.Vector3(w.sd * w.x, w.y, z0 - .01);
    const out = new THREE.Vector3(w.sd * .9, w.rise * .45, .12).normalize();
    const pts = [a, a.clone().addScaledVector(out, w.len * .35).add(new THREE.Vector3(0, .045, .02)),
      a.clone().addScaledVector(out, w.len * .68).add(new THREE.Vector3(0, -.01, -.03)),
      a.clone().addScaledVector(out, w.len).add(new THREE.Vector3(0, -.12, -.14))].map(p => p.multiplyScalar(K));
    const curve = new THREE.CatmullRomCurve3(pts);
    for (const [mat, extra] of [[core, 0], [ink, .0009]]) {
      const g = new THREE.TubeGeometry(curve, 14, 1, 5, false), p = g.attributes.position;
      for (let i = 0; i <= 14; i++) {
        const u = i / 14, c = curve.getPointAt(u), rad = ((w.r * K) * (1 - .85 * u) + extra * K);
        for (let j = 0; j <= 5; j++) { const k = i * 6 + j; _v.fromBufferAttribute(p, k).sub(c).normalize().multiplyScalar(rad).add(c); p.setXYZ(k, _v.x, _v.y, _v.z); }
      }
      g.applyMatrix4(toBone); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; if (mat === ink) m.userData.isOutline = true; group.add(m);
    }
  }
  headBone.add(group);
  return group;
}

/** 球状眼球：虹膜球面凸出眼眶，随头骨。点睛高光一点，炯炯有神。 */
function buildEyes(skinGeo, headBone, headRest) {
  const K = TIGER_V3_K, pos = skinGeo.attributes.position;
  const surf = (x, y) => {
    let bestZ = -Infinity, bx = 0, by = 0, bz = 0, found = false;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i) / K, py = pos.getY(i) / K;
      if (Math.abs(px - x) < .025 && Math.abs(py - y) < .025) {
        const pz = pos.getZ(i) / K;
        if (pz > bestZ) { bestZ = pz; bx = px; by = py; bz = pz; found = true; }
      }
    }
    return found ? new THREE.Vector3(bx, by, bz) : null;
  };
  const group = new THREE.Group(); group.name = 'tiger-v3-eyes';
  const toBone = headRest.clone().invert();
  const R = 0.054;   // 眼球半径（ref）
  // 眨眼 / 注视：两只眼共用同一组 uniform 对象，drive 每帧写入
  const shared = {
    uBlink: { value: 0 },
    uGaze: { value: new THREE.Vector2(0, 0) },
    uLid: { value: new THREE.Color(PAL.coat) },
  };
  group.userData.uniforms = shared;
  group.userData.eyes = [];
  for (const sd of [1, -1]) {
    const c = surf(sd * 0.17, 2.315);
    if (!c) continue;
    // 球心略陷进脸面，前 1/3 凸出成球冠
    const center = new THREE.Vector3(c.x, c.y, c.z - R * 0.28);
    const geo = new THREE.SphereGeometry(1, 28, 20);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
    mat.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, {
        uAmber: { value: new THREE.Color(INK.eye) }, uAmberDeep: { value: new THREE.Color('#8A5A14') },
        uInk: { value: new THREE.Color(INK.ink) }, uSd: { value: sd },
      });
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEp;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEp=position;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uAmber;uniform vec3 uAmberDeep;uniform vec3 uInk;uniform float uSd;uniform float uBlink;uniform vec2 uGaze;uniform vec3 uLid;varying vec3 vEp;')
        .replace('#include <map_fragment>', `
          vec3 q=normalize(vEp);
          vec3 col=uInk;                                  // 半球后侧隐入眼眶墨床
          if(q.z>0.){
            vec2 d=q.xy;
            // 眼球外转注视：虹膜中心略向颞侧偏移（解剖常量，保留）
            d.x-=uSd*0.018;
            // 主动注视：uGaze 由 drive 每帧写入（头转七成，眼补三成）
            d+=uGaze;
            float r=length(d);
            float lim=smoothstep(.66,.60,r);              // 虹膜盘
            vec3 iris=mix(uAmber,uAmberDeep,smoothstep(.12,.62,r)*.85);   // 辐辏渐深
            iris*= .82+.18*smoothstep(-.2,.5,q.y);        // 下略暗上略亮
            float pupil=smoothstep(.34,.28,r);            // 圆瞳，炯炯
            pupil*=1.-.25*uBlink;                         // 眼睑压下时瞳孔微挤
            iris=mix(iris,uInk,pupil);
            // 缘环墨
            iris=mix(iris,uInk,smoothstep(.52,.62,r)*(1.-pupil)*.55);
            col=mix(col,iris,lim);
            // 点睛：上内一点高光，神气所在（闭合时随眼睑一起没入）
            vec2 hl=vec2(uSd*0.10,0.16);
            col=mix(col,vec3(1.,.98,.92),smoothstep(.085,.045,length(d-hl))*(1.-uBlink));
            // 眼睑：自上而下扫过的皮色墨盖，uBlink=0 时只余上缘一线睑缘
            float edge=mix(.78,-.55,uBlink);
            float lid=smoothstep(edge,edge+.22,q.y);
            col=mix(col,uLid,lid*.94);
            col=mix(col,uInk,smoothstep(edge-.03,edge+.04,q.y)*(1.-smoothstep(edge+.04,edge+.15,q.y))*.6);
          }
          diffuseColor.rgb=col*diffuse;`);
    };
    mat.customProgramCacheKey = () => 'tiger-v3-eyeball';
    const eye = new THREE.Mesh(geo, mat);
    eye.frustumCulled = false;
    // 压扁成微凸球冠 + 嵌进脸面
    eye.scale.set(R * K, R * K, R * 0.62 * K);
    // 朝向：+z 朝前，微向外转 12°、上扬 4°
    eye.quaternion.setFromEuler(new THREE.Euler(-0.05, sd * 0.10, 0, 'YXZ'));
    eye.position.copy(center).multiplyScalar(K);
    eye.applyMatrix4(toBone);
    headBone.add(eye);
    group.userData.eyes.push({ mesh: eye, mat, sd });
  }
  return group;
}

// ---- 蒙皮完整性锁（tiger-skin-8）----
// 回滚开关：把 scaleLock / rateLimit 置 false 即回到 g13 的原始驱动分支。
const TIGER_V3_INTEGRITY = {
  scaleLock: true,        // 骨长基准锁：杜绝"跑一会儿越拉越长 / 越压越扁"
  scaleDriftMax: 0.22,    // 相对绑定姿态允许的最大缩放偏差
  rateLimit: true,        // 逐帧角增量限幅：杜绝扑食落地后头/背翻转
  rateMax: 0.42,          // 单帧最大转角（rad ≈ 24°）
};
const _aimLast = new WeakMap();     // rest 矩阵 → 上一帧已应用的骨骼局部旋转

function bone(root, name) { return root.getObjectByName(name) || root.getObjectByName(name.replace(/\./g, '')); }

/** Set a bone's transform from a desired tiger-local matrix. */
function setBoneTigerLocal(bone, tigerInv, desired) {
  bone.parent.updateWorldMatrix(true, false);
  _m.copy(tigerInv).multiply(bone.parent.matrixWorld).invert().multiply(desired);
  if (RIG_FIX_ON) {
    // 一帧脏数据（NaN/Inf）绝不写入：否则该骨骼之后的所有帧都被污染，整只虎撕成碎片
    const e = _m.elements;
    for (let i = 0; i < 16; i++) if (!Number.isFinite(e[i])) return;
  }
  _m.decompose(bone.position, bone.quaternion, _v2);
  if (RIG_FIX_ON) {
    // 蒙皮只接受均匀缩放：非均匀分量把网格压扁（幼虎贴地）或单向拉长（母虎细长柱）
    const s = _v2;
    let avg;
    if (SKIN_FIX_ON) {
      // 列长度即真实缩放：decompose 在含剪切/负分量时给出错误三轴，正是细长柱与压扁的成因
      const e = _m.elements;
      const colLen = i => Math.hypot(e[i * 4], e[i * 4 + 1], e[i * 4 + 2]);
      const lens = [colLen(0), colLen(1), colLen(2)].filter(v => Number.isFinite(v) && v > 1e-6);
      avg = lens.length ? lens.reduce((a, v) => a + v, 0) / lens.length : (Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.z)) / 3;
    } else avg = (Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.z)) / 3;
    let k = Number.isFinite(avg) && avg > 0 ? avg : 1;
    // 累积漂移锁：以绑定姿态骨长为唯一基准。误差若只跟"上一帧"比，
    // 每次扑食/落地都会把偏差乘进去，几十次后就是细长柱与压扁贴地。
    if (TIGER_V3_INTEGRITY.scaleLock) {
      const rs = bone.userData.v3RestScale;
      if (rs) {
        const ref = (Math.abs(rs.x) + Math.abs(rs.y) + Math.abs(rs.z)) / 3;
        if (Number.isFinite(ref) && ref > 1e-6) {
          const lo = ref * (1 - TIGER_V3_INTEGRITY.scaleDriftMax), hi = ref * (1 + TIGER_V3_INTEGRITY.scaleDriftMax);
          if (!(k >= lo && k <= hi)) {
            k = THREE.MathUtils.clamp(k, lo, hi);
            const st = bone.userData.v3Drift || (bone.userData.v3Drift = { n: 0 });
            if (++st.n === 1 && typeof console !== 'undefined')
              console.warn('[tigerV3] bone scale drift clamped:', bone.name, k.toFixed(3), 'ref', ref.toFixed(3));
          }
        }
      }
    }
    k = THREE.MathUtils.clamp(k, BONE_SCALE_MIN, BONE_SCALE_MAX);
    s.set(k, k, k);
  }
  bone.updateMatrixWorld(true);
}
function tigerLocal(obj, tigerInv, out = new THREE.Matrix4()) { obj.updateWorldMatrix(true, false); return out.copy(tigerInv).multiply(obj.matrixWorld); }

/** Rotate bone (tiger-local rest matrix R) so its +Y axis points from `from` toward `to`; returns matrix. */
function aimMatrix(rest, from, to, out = new THREE.Matrix4()) {
  const restDir = _aimV.set(0, 1, 0).transformDirection(rest);
  const rq = new THREE.Quaternion().setFromRotationMatrix(rest);
  const dir = _aimV2.copy(to).sub(from);
  const len = dir.length();
  // 退化守卫：from==to 时 normalize(0) 会把 NaN 灌进整条骨骼链 → 网格碎成黑/白片
  if (!Number.isFinite(len) || len < 1e-5) { out.copy(rest); return out; }
  dir.multiplyScalar(1 / len);
  const dot = THREE.MathUtils.clamp(restDir.dot(dir), -1, 1);
  let q;
  if (dot < -0.9995) {
    // 反平行：setFromUnitVectors 的旋转轴在此处不确定，帧间抖动即 180° 翻转（背脊竖黑片/白碎片的成因）
    _aimX.set(Math.abs(restDir.y) < 0.9 ? 0 : 1, Math.abs(restDir.y) < 0.9 ? 1 : 0, 0);
    _aimY.crossVectors(restDir, _aimX).normalize();
    _aimZ.crossVectors(restDir, _aimY).normalize();
    _aimM.makeBasis(_aimY, _aimZ, restDir.clone().negate());
    q = new THREE.Quaternion().setFromRotationMatrix(_aimM);
  } else {
    q = new THREE.Quaternion().setFromUnitVectors(restDir, dir);
  }
  if (RIG_FIX_ON) {
    // 摆角限幅：只削奇异点附近的突变，正常步态（<83°）不受影响
    const ang = 2 * Math.acos(THREE.MathUtils.clamp(Math.abs(q.w), -1, 1));
    if (ang > AIM_MAX) q.slerp(_IDENT_Q, 1 - AIM_MAX / ang);
  }
  if (RIG_FIX_ON && TIGER_V3_INTEGRITY.rateLimit) {
    // 逐帧角增量限幅：扑食落地的目标点跳变会让骨骼一帧转过大角度，
    // 反复几次后头/背翻转成黑白糊团。只削突变，正常步态（<24°/帧）不受影响。
    const last = _aimLast.get(rest);
    if (last) {
      const ang = 2 * Math.acos(Math.min(1, Math.abs(last.dot(q))));
      if (ang > TIGER_V3_INTEGRITY.rateMax) q.slerp(last, 1 - TIGER_V3_INTEGRITY.rateMax / ang);
    }
    _aimLast.set(rest, q.clone());
  }
  return out.compose(from, q.multiply(rq), new THREE.Vector3(1, 1, 1));
}

function solveTwoBone(S, T, L1, L2, pole, outJoint) {
  const d0 = _v.copy(T).sub(S); let d = d0.length();
  // 退化守卫：肩点与落点重合时 u=normalize(0)=0，整条腿骨骼变 NaN → 四肢消失/碎片
  if (!Number.isFinite(d) || d < 1e-5) {
    const u0 = _aimV.set(0, -1, 0);
    return outJoint.copy(S).addScaledVector(u0, L1 * 0.5);
  }
  const u = d0.clone().multiplyScalar(1 / d);
  // 骨长非法（NaN/0/负）时回落到静止长度：否则 h=sqrt(负) → NaN 传遍四肢骨骼
  const l1 = Number.isFinite(L1) && L1 > 1e-4 ? L1 : 0.3, l2 = Number.isFinite(L2) && L2 > 1e-4 ? L2 : 0.3;
  d = Math.min(Math.max(d, Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-4);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const v = pole.clone().addScaledVector(u, -pole.dot(u));
  const vl = v.length();
  // pole 与骨轴平行时 v 退化为零向量：改用稳定正交基，避免肘/膝翻转
  if (vl < 1e-4) {
    _aimX.set(Math.abs(u.y) < 0.9 ? 0 : 1, Math.abs(u.y) < 0.9 ? 1 : 0, 0);
    v.crossVectors(u, _aimX).normalize();
  } else v.multiplyScalar(1 / vl);
  return outJoint.copy(S).addScaledVector(u, a).addScaledVector(v, h);
}

export function upgradeTigerToV3(tiger, opts = {}) {
  if (!tiger.userData.tigerV3Pending) tiger.userData.tigerV3Pending = buildTigerV3(tiger, opts);
  return tiger.userData.tigerV3Pending;
}
async function buildTigerV3(tiger, { url = TIGER_V3_URL, loader = null } = {}) {
  const { GLTFLoader } = await import('../vendor/three/jsm/loaders/GLTFLoader.js');
  const texLoader = new THREE.TextureLoader();
  const [gltf, sideMap, faceMap] = await Promise.all([
    (loader || new GLTFLoader()).loadAsync(url),
    texLoader.loadAsync(new URL('tiger-v3-side.png', BASE).href),
    texLoader.loadAsync(new URL('tiger-v3-face.png', BASE).href),
  ]);
  for (const t of [sideMap, faceMap]) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; }
  const root = gltf.scene; root.name = 'tiger-v3-skin';
  // 鼻镜整形：原网格过大，绕包围盒中心压缩并微移，贴近真实虎鼻比例
  {
    const nose = root.getObjectByName('nose');
    if (nose) {
      nose.geometry.computeBoundingBox();
      const bb = nose.geometry.boundingBox, c = bb.getCenter(new THREE.Vector3());
      const pos = nose.geometry.attributes.position;
      const SX = 0.58, SY = 0.52, SZ = 0.65, DX = 0, DY = -0.05, DZ = 0.02;
      for (let i = 0; i < pos.count; i++) {
        pos.setXYZ(i, c.x + (pos.getX(i) - c.x) * SX + DX, c.y + (pos.getY(i) - c.y) * SY + DY, c.z + (pos.getZ(i) - c.z) * SZ + DZ);
      }
      pos.needsUpdate = true;
      nose.geometry.computeBoundingSphere();
    }
    // 耳朵圆化：尖顶翻折成圆弧形——过高的顶点向外向下翻卷
    for (const nm of ['ear_L', 'ear_R']) {
      const ear = root.getObjectByName(nm);
      if (!ear) continue;
      ear.geometry.computeBoundingBox();
      const bb = ear.geometry.boundingBox;
      const cx = (bb.min.x + bb.max.x) / 2, hw = (bb.max.x - bb.min.x) / 2;
      const y0 = bb.min.y, hh = bb.max.y - bb.min.y;
      const ep = ear.geometry.attributes.position;
      for (let i = 0; i < ep.count; i++) {
        let x = ep.getX(i), y = ep.getY(i), z = ep.getZ(i);
        const nx = (x - cx) / hw, ny = (y - y0) / hh;
        // 虎耳竖立尖三角：整体拉高、上部内收成尖、尖梢微圆——参考照的高立耳
        {
          // ① 以耳根为支点拉高 38%
          y = y0 + (y - y0) * 1.38;
          // ② 上部向内收：ny 越高收得越多，形成三角尖
          const pinch = 1 - 0.52 * ny * ny;
          x = cx + (x - cx) * pinch;
          // ③ 尖梢微圆：最顶端 15% 稍稍回落外展，不成针尖
          if (ny > 0.85) {
            const over = (ny - 0.85) / 0.15;
            const dir = Math.sign((x - cx) / hw) || (x < cx ? -1 : 1);
            x += dir * over * over * hw * 0.06;
            y -= over * over * hh * 0.05;
          }
          // ④ 略向前倾（z+），耳杯更朝前
          z += ny * 0.02;
        }
        ep.setXYZ(i, x, y, z);
      }
      ep.needsUpdate = true;
      ear.geometry.computeBoundingSphere();
    }
  }
  const coat = coatMaterial(sideMap, faceMap), line = coatMaterial(sideMap, faceMap, true);
  const outlines = [];
  root.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    const kind = (o.material?.name || '').replace('tiger_', '');
    if (kind === 'coat') {
      o.material = coat;
      const shell = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, line) : new THREE.Mesh(o.geometry, line);
      if (o.isSkinnedMesh) shell.bind(o.skeleton, o.bindMatrix);
      shell.frustumCulled = false; shell.name = 'tiger-v3-ink-outline'; shell.userData.isOutline = true;
      outlines.push([o, shell]);
    } else o.material = partMaterial(kind === 'ink' ? 'pupil' : kind);
  });
  for (const [o, shell] of outlines) o.parent.add(shell);
  tiger.add(root);

  // ---- old rig handles ----
  const nodes = new Map(); tiger.traverse(n => { if (n.userData.blenderSourceNode) nodes.set(n.userData.blenderSourceNode, n); });
  const oldBody = nodes.get('n1'), oldHead = nodes.get('n8');
  const oldLegs = LEG_IDS.map(id => nodes.get(id)), oldPaws = PAW_IDS.map(id => nodes.get(id));
  const oldRest = OLD.legs.map(p => new THREE.Vector3(...p).add(OLD.sole));
  const hidden = [];
  tiger.traverse(o => { if ((o.isMesh || o.isLine || o.isPoints) && !isUnder(o, root)) hidden.push(o); });
  const hideOld = on => { for (const o of hidden) o.visible = !on; };
  hideOld(true);

  // ---- new rig ----
  const B = n => bone(root, n);
  const names = ['root', 'pelvis', 'spine', 'chest', 'neck0', 'neck1', 'head', 'jaw', 'ear.L', 'ear.R',
    ...['L', 'R'].flatMap(s => ['scap', 'hum', 'rad', 'mc', 'fpaw', 'hip', 'fem', 'tib', 'mt', 'hpaw'].map(b => `${b}.${s}`)),
    ...Array.from({ length: 8 }, (_, i) => `tail${i}`)];
  const bones = {}; for (const n of names) bones[n] = B(n);
  root.updateMatrixWorld(true); tiger.updateWorldMatrix(true, false);
  const tigerInv0 = tiger.matrixWorld.clone().invert();
  const rest = {}; for (const n of names) rest[n] = tigerLocal(bones[n], tigerInv0);
  const restLocal = {}; for (const n of names) restLocal[n] = bones[n].quaternion.clone();
  // 绑定姿态骨长基准：蒙皮缩放锁的参照系（见 setBoneTigerLocal）
  for (const n of names) {
    const b = bones[n]; if (!b) continue;
    const rs = new THREE.Vector3().setFromMatrixScale(rest[n]);
    if (rs.x > 1e-6 && rs.y > 1e-6 && rs.z > 1e-6) b.userData.v3RestScale = rs.clone();
  }
  const P = m => new THREE.Vector3().setFromMatrixPosition(m);
  const legs = ['L', 'R'].flatMap(s => [
    { s, fore: true, g: `scap.${s}`, a: `hum.${s}`, b: `rad.${s}`, c: `mc.${s}`, paw: `fpaw.${s}` },
    { s, fore: false, g: `hip.${s}`, a: `fem.${s}`, b: `tib.${s}`, c: `mt.${s}`, paw: `hpaw.${s}` },
  ]);
  for (const L of legs) {
    L.L1 = P(rest[L.a]).distanceTo(P(rest[L.b])); L.L2 = P(rest[L.b]).distanceTo(P(rest[L.c]));
    // 腰带骨（肩胛/髋）到第一关节的长度：腰带偏移按它归一，转角才不会失控
    L.L0 = Math.max(0.12, P(rest[L.g]).distanceTo(P(rest[L.a])));
    L.pawRest = P(rest[L.paw]); L.cRest = P(rest[L.c]);
    L.old = LEG_SIDE.findIndex((s, i) => s === L.s && (i < 2) === L.fore);
  }
  // body geometry for terrain pitch / roll: paw spans and the pivot between shoulders and hips