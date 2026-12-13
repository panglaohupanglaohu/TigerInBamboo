// 水墨兔装配：把生物管线的灰兔皮换成宣纸留白 + 淡墨罩染 + 焦墨耳尖 + 墨线描边
// 设计语言与湖沼虎一致：纸 = 留白、墨分浓淡（焦浓重淡）、笔势提按顿挫、点睛唯一亮色
// 形：雪兔 Lepus timidus —— 白毛、耳尖焦墨、杏仁墨眼
import * as THREE from "../assets/vendor/three/three.module.js";

const INK = {
  paper: 0xf4efe4,   // 宣纸暖白（兔毛留白处即纸色）
  ink: 0x241f1b,     // 焦墨（耳尖/眼）
  inkLight: 0x6f655c,// 淡墨（罩染/晕染）
  wash: 0x9a9085,    // 更淡的墨晕
  flesh: 0xd9a08c,   // 耳内赭粉
  nose: 0xc98a8a,    // 鼻粉
};

// —— rabbit-6 配色唯一真源：外观层一律取此表，杜绝别处再存一套死常量 ——
export const RABBIT_PALETTE = {
  paper: INK.paper, flesh: INK.flesh, nose: INK.nose,
  ink: INK.ink, eye: INK.ink,
};

// —— rabbit-6 回滚开关：置 false 即跳过淡墨腹线（回到旧的全洗白腹面）——
const BELLY_LINE = true;

// ---------- 蒙皮水墨材质（皮） ----------
// —— rabbit-4 回滚开关：置 false 即回到旧行为（fog:false + .9+.1 假光照，不注入 uLightDir）——
const FOG_LIGHT = true;
// 主光方向（世界空间，已归一化）。来源：沿用本文件既有假光照向量 (-.35,.75,.55)，
// 与虎/场景日照同法；environment.js 未暴露日照方向同步点，故此处固定，不做每帧同步。
const LIGHT_DIR = new THREE.Vector3(-0.35, 0.75, 0.55).normalize();

function inkCoatMaterial(isOutline = false, tail = false) {
  const m = new THREE.MeshBasicMaterial({
    color: isOutline ? INK.ink : 0xffffff,
    fog: FOG_LIGHT,   // rabbit-4：接入场景雾（MeshBasicMaterial 自带 fog chunk，<fog_fragment> 未被注入破坏）
    side: isOutline ? THREE.BackSide : THREE.FrontSide,
  });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uPaper: { value: new THREE.Color(INK.paper) },
      uInk: { value: new THREE.Color(INK.ink) },
      uInkLight: { value: new THREE.Color(INK.inkLight) },
      uWash: { value: new THREE.Color(INK.wash) },
      uOutline: { value: 0.008 }, // 兔小距远，描边要阔到可在半米外读出线质
      uTail: { value: tail ? 1.0 : 0.0 }, // 绒尾专用：底色压淡墨，与体白拉开
      uLightDir: { value: LIGHT_DIR.clone() }, // rabbit-4：世界空间主光方向（来源见 LIGHT_DIR 注释）
    });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        uniform float uOutline;
        varying vec3 vRestP; varying vec3 vRestN; varying vec3 vViewN; varying vec3 vWorldN;
        float rnH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float rnN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rnH(i),rnH(i+vec2(1,0)),f.x),mix(rnH(i+vec2(0,1)),rnH(i+vec2(1,1)),f.x),f.y);}`)
      .replace("#include <skinning_vertex>", `#include <skinning_vertex>
        vRestP = position; vRestN = normal;
        #ifdef USE_SKINNING
        vViewN = normalize(normalMatrix * objectNormal);
        #else
        vViewN = normalize(normalMatrix * normal);
        #endif
        // rabbit-4：世界空间法线（modelMatrix 为 three.js 内置且必被上传），供方向光点乘
        vWorldN = normalize( ( modelMatrix * vec4( objectNormal, 0.0 ) ).xyz );
        ${isOutline ? `
        // 提按顿挫：线宽沿体长起伏，脊背重按、腹面提笔
        float press = .3 + 1.5 * rnN(position.zy * 22.0 + position.x * 8.0) * rnN(position.xz * 30.0 + 7.0);
        #ifdef USE_SKINNING
        transformed += normalize(objectNormal) * uOutline * press;
        #else
        transformed += normalize(normal) * uOutline * press;
        #endif` : ""}`);
    if (isOutline) {
      // rabbit-4：远处墨线不死黑 —— 随雾深向淡墨晕过渡，再交给标准 <fog_fragment> 混合
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\n        uniform vec3 uWash;")
        .replace("#include <map_fragment>", `
        #ifdef USE_FOG
          #ifdef FOG_EXP2
            float rFF = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
          #else
            float rFF = smoothstep( fogNear, fogFar, vFogDepth );
          #endif
          diffuseColor.rgb = mix( diffuseColor.rgb, uWash, rFF * .35 );
        #endif`);
      return;
    }
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform vec3 uPaper; uniform vec3 uInk; uniform vec3 uInkLight; uniform vec3 uWash;
        uniform float uTail; uniform vec3 uLightDir;
        varying vec3 vRestP; varying vec3 vRestN; varying vec3 vViewN; varying vec3 vWorldN;
        float rH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float rN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rH(i),rH(i+vec2(1,0)),f.x),mix(rH(i+vec2(0,1)),rH(i+vec2(1,1)),f.x),f.y);}`)
      .replace("#include <map_fragment>", `
        // 绑定空间：x ±0.1 体宽，y 0.05~0.24 背高，z -0.17(臀)~0.25(吻)
        vec3 p = vRestP; vec3 n = normalize(vRestN);
        vec2 q = p.zy * 30.0;                       // 兔体小，噪声频率拉高
        float grain = rN(q * 1.1 + p.x * 40.0) * .6 + rN(q * 2.9 + 11.0) * .4;   // 洇化颗粒
        float tone  = rN(q * .7 + 5.0) * .55 + rN(q * 2.1) * .45;                // 浓淡
        // 笔势：背毛自脊向后拖，顺 z 低频、横 x 高频 → 丝状飞白
        float streak = rN(vec2(p.x * 900.0 + p.y * 300.0, p.z * 40.0)) * .65
                     + rN(vec2(p.x * 1600.0, p.z * 80.0)) * .35;
        float fr = 1.0 - abs(normalize(vViewN).z);   // 形体转折

        // 纸：全身底色即宣纸（白兔留白），带纤维细粒
        vec3 paper = uPaper * (.97 + .045 * rN(q * 26.0));

        // 淡墨罩染：脊背一线最浓，向体侧渐淡；臀胯积墨、头颈轻
        float dorsal = smoothstep(.05, .9, n.y)                          // 朝上表面
                     * smoothstep(-.03, .04, p.y - .12)                  // 背线以上
                     * (.55 + .45 * smoothstep(.06, -.12, p.z));         // 臀厚背浓、颈前渐轻
        dorsal *= .6 + .4 * tone;
        vec3 col = mix(paper, uWash, smoothstep(.1, .6, dorsal + (grain - .5) * .3) * .95);
        col = mix(col, uInkLight, smoothstep(.4, .9, dorsal * tone * 1.6) * .7); // 脊心积重墨
        // 脊线一笔：弓背最高处一笔焦墨拖出拱形（水墨兔的定形之笔）
        float spineStroke = smoothstep(.75, .98, n.y) * smoothstep(.05, .12, p.y - .1)
                          * smoothstep(.14, .02, abs(p.z - .02)) * 2.2;
        spineStroke = clamp(spineStroke, 0., 1.) * (1. - smoothstep(.6, .85, streak) * .5); // 飞白断笔
        col = mix(col, uInk, spineStroke * .5);

        // 飞白丝：背脊区干笔拖出毛丝，扫过处露纸
        float dry = smoothstep(.62, .8, streak) * smoothstep(.2, .6, dorsal);
        col = mix(col, paper, dry * .55);
        col = mix(col, uInkLight, smoothstep(.68, .85, streak) * dorsal * .5);      // 干笔焦丝

        // 腹线一笔：胸腹与体侧交界先落淡墨，再洗白 → 洗白后仍残留一道定形线
        ${BELLY_LINE ? `float bellyEdge = 1.0 - smoothstep(0.0, 0.12, abs(n.y + 0.30));
        bellyEdge *= .85 + .3 * grain;
        col = mix(col, uWash, bellyEdge * .38);` : ""}

        // 腹/颊/腿内侧留白更净：下转面墨尽
        col = mix(col, paper, smoothstep(-.1, -.6, n.y) * .85);

        ${tail ? `// 绒尾：底色压淡墨与体白拉开冷暖，轮廓边缘留白成绒球
        col = mix(col, uWash * (.93 + .12 * grain), uTail * .5 * (1. - smoothstep(.3, .85, fr)));
        col = mix(col, paper, uTail * smoothstep(.45, .92, fr) * .5);` : ""}

        // 转折处淡墨晕一笔（兼作体积）
        col = mix(col, uWash, smoothstep(.55, 1.0, fr) * .18);

        ${FOG_LIGHT ? `// rabbit-4：方向光（世界空间主光，与 vWorldN 直接点乘，无需 viewMatrix）
        vec3 L = normalize(uLightDir);
        float l = dot(normalize(vWorldN), L);
        float lit = smoothstep(-.35, .45, l);
        col *= .74 + .26 * lit;
        col = mix(col, uWash, smoothstep(.1, .5, -l) * .12);` : `// 旧假光照（FOG_LIGHT=false 回滚分支）：与虎同法，仅 10% 调制
        float l = dot(normalize(vViewN), normalize(vec3(-.35, .75, .55)));
        col *= .9 + .1 * smoothstep(-.2, .2, l);`}
        diffuseColor.rgb = col * diffuse;`);
  };
  m.customProgramCacheKey = () => "rabbit-ink-" + (isOutline ? "line" : tail ? "fillTail" : "fill") + (FOG_LIGHT ? "-foglight" : "-legacy");
  return m;
}

// ---------- 耳：叶形长耳几何（基窄、中阔、尖圆微曲） ----------
// 在耳骨局部空间构建：+y 沿耳向上，+z 朝前（杯面）
function buildEarGeometry(len) {
  const g = new THREE.SphereGeometry(1, 14, 12);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // 球体 y∈[-1,1] → t∈[0,1] 自耳根至耳尖
    const t = (v.y + 1) / 2;
    // 叶形宽度包线：根窄(0.45) → 2/3 处最阔(1) → 尖圆(0.12)
    const w = t < 0.66
      ? 0.45 + 0.55 * Math.sin((t / 0.66) * Math.PI * 0.5)
      : Math.max(0.12, Math.cos(((t - 0.66) / 0.34) * Math.PI * 0.5));
    // 厚度：中叶稍隆，边缘薄（杯状）
    const cup = 0.16 + 0.1 * Math.sin(t * Math.PI);
    // 耳身后弯：只在尖梢略见弧度（弯多则成羚羊角）
    const bend = t * t * t * len * 0.09;
    const x = v.x * len * 0.30 * w;
    const y = t * len;
    const z = v.z * len * cup * w - bend + Math.abs(v.x) * len * 0.06; // 边缘略前卷成杯
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

// 耳面着色：外白内粉、尖染焦墨（雪兔黑耳尖）、缘勾墨线
function earMaterial(inner = false) {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uPaper: { value: new THREE.Color(INK.paper) },
      uInk: { value: new THREE.Color(INK.ink) },
      uInkLight: { value: new THREE.Color(INK.inkLight) },
      uFlesh: { value: new THREE.Color(INK.flesh) },
      uLen: { value: 1 },
    });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        varying vec3 vEP; varying vec3 vEVN;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vEP = position; vEVN = normalize(normalMatrix * normal);`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform vec3 uPaper; uniform vec3 uInk; uniform vec3 uInkLight; uniform vec3 uFlesh;
        varying vec3 vEP; varying vec3 vEVN;
        float eH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float eN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(eH(i),eH(i+vec2(1,0)),f.x),mix(eH(i+vec2(0,1)),eH(i+vec2(1,1)),f.x),f.y);}`)
      .replace("#include <map_fragment>", `
        // 耳长 0.13 上下：t 自下而上
        float t = clamp(vEP.y / 0.13, 0., 1.);
        float grain = eN(vEP.xy * 240.0) * .5 + eN(vEP.zy * 310.0 + 7.0) * .5;
        vec3 paper = uPaper * (.97 + .04 * grain);
        ${inner ? `
        // 耳内：赭粉晕染，根浓尖淡，缘留一线纸白
        vec3 col = mix(uFlesh * (.92 + .08 * grain), paper, smoothstep(.55, .95, t));
        col = mix(col, paper, smoothstep(.75, 1., abs(vEP.x) / 0.04) * .6);
        ` : `
        // 耳背：纸白为底罩淡墨，耳尖一撮焦墨（雪兔黑耳尖），墨中见飞白
        vec3 col = mix(paper, uInkLight, .28 + .2 * grain);              // 通体淡墨罩（白身之上要读得出）
        float tip = smoothstep(.5, .88, t + (grain - .5) * .2);
        float dryK = smoothstep(.6, .85, eN(vec2(vEP.x * 700.0, vEP.y * 130.0)));
        col = mix(col, uInk, tip * (1. - dryK * .45));
        // 耳缘勾墨一线（重：这是白兔耳的定形线）
        float rim = smoothstep(.55, .95, abs(vEP.x) / max(0.012, 0.045 * (1. - t * .6)));
        col = mix(col, uInk, rim * .8);
        `}
        float l = dot(normalize(vEVN), normalize(vec3(-.35, .75, .55)));
        col *= .92 + .08 * smoothstep(-.2, .2, l);
        diffuseColor.rgb = col * diffuse;`);
  };
  m.customProgramCacheKey = () => "rabbit-ear-" + (inner ? "in" : "out");
  return m;
}

// ---------- 眼：杏仁墨眼 + 点睛高光 ----------
function eyeMaterial() {
  const m = new THREE.MeshBasicMaterial({ color: INK.ink, fog: false });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `
      // 墨眼微泛琥珀暖光，非死黑
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.28, .16, .08), .3);`);
  };
  m.customProgramCacheKey = () => "rabbit-eye";
  return m;
}

/**
 * 水墨兔装配：换皮、描边、藏壳层
 * @param {BioEntityMesh} entity
 */
export function applyInkRabbit(entity) {
  // 1. 壳层灰皮毛全部藏掉（糊住形体的元凶）
  for (const shell of entity._shells ?? []) shell.visible = false;

  // 2. 基础皮 → 水墨材质
  entity.skin.material = inkCoatMaterial(false);
  entity.skin.castShadow = true;

  // 3. 墨线描边：同几何复制一层 BackSide 蒙皮，沿法线膨胀
  const lineMesh = new THREE.SkinnedMesh(entity.skin.geometry, inkCoatMaterial(true));
  lineMesh.bind(entity.skeleton, entity.skin.bindMatrix);
  lineMesh.frustumCulled = false;
  lineMesh.castShadow = false;
  entity.add(lineMesh);
  entity._inkOutline = lineMesh;
}

/** 重建外观件：叶形双耳（焦墨尖）、杏仁墨眼、粉鼻人字、绒尾
 *  返回需要每帧微调的对象（暂不需要） */
export function buildInkRabbitDetails(entity) {
  const B = entity.boneMap;
  const earLen = entity.species.anatomicalRef.earLength ?? 0.13;
  const earGeo = buildEarGeometry(earLen);
  const outMat = earMaterial(false), inMat = earMaterial(true);

  for (const [key, s] of [["Ear_L", -1], ["Ear_R", 1]]) {
    const bone = B.get(key);
    if (!bone) continue;
    // 清掉旧的棍形耳
    for (const c of [...bone.children]) bone.remove(c);
    const outer = new THREE.Mesh(earGeo, outMat);
    outer.position.set(s * 0.008, 0, -0.004);
    outer.rotation.z = -s * 0.16;           // 双耳微外撇
    outer.rotation.x = -0.06;               // 整体略后仰
    outer.castShadow = true;
    // 墨线扩边：背面墨底微放大，任何角度耳廓都有墨线剪影
    const edge = new THREE.Mesh(earGeo, new THREE.MeshBasicMaterial({ color: INK.ink, fog: false, side: THREE.BackSide }));
    edge.scale.set(1.1, 1.04, 1.35);
    edge.position.z = -0.002;
    outer.add(edge);
    bone.add(outer);
    const inner = new THREE.Mesh(earGeo, inMat);
    inner.scale.set(0.62, 0.82, 0.5);
    inner.position.set(s * 0.008, earLen * 0.06, -0.004 + earLen * 0.045);
    inner.rotation.z = -s * 0.16;
    inner.rotation.x = -0.1;
    bone.add(inner);
  }

  const head = B.get("Head");
  if (head) {
    for (const c of [...head.children]) if (c.isMesh) head.remove(c); // 清旧眼鼻（耳骨是 Head 的子节点，不可动）
    for (const s of [-1, 1]) {
      // 杏仁墨眼：微横椭，斜置贴颅侧
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 14, 10), eyeMaterial());
      eye.scale.set(0.72, 1, 0.88);
      eye.position.set(s * 0.031, 0.01, 0.02);
      eye.rotation.y = s * 0.5;
      head.add(eye);
      // 点睛：高光一点（炯炯的来源）
      const hl = new THREE.Mesh(
        new THREE.SphereGeometry(0.0042, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xfffaf0, fog: false })
      );
      hl.position.set(s * 0.0265, 0.0165, 0.0295);
      head.add(hl);
    }
    // 粉鼻：小而圆
    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.007, 10, 8),
      new THREE.MeshBasicMaterial({ color: INK.nose, fog: false })
    );
    nose.scale.set(1.15, 0.75, 0.8);
    nose.position.set(0, -0.004, 0.047);
    head.add(nose);
    // 人字唇线：鼻下两撇弯墨
    const lipMat = new THREE.MeshBasicMaterial({ color: INK.ink, fog: false });
    for (const s of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 5; i++) {
        const t = i / 5;
        pts.push(new THREE.Vector3(
          s * (0.002 + t * 0.011),
          -0.011 - Math.sin(t * Math.PI) * 0.004 - t * 0.004,
          0.046 - t * 0.006
        ));
      }
      const lip = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 6, 0.0009, 4), lipMat);
      head.add(lip);
    }
    // 须：三笔淡墨长须，自吻侧散出（上扬、平出、下垂）
    const whiskMat = new THREE.MeshBasicMaterial({ color: INK.inkLight, fog: false, transparent: true, opacity: 0.85 });
    for (const s of [-1, 1]) {
      for (let w = 0; w < 3; w++) {
        const tilt = (w - 1) * 0.35; // 上扬/平/垂
        const pts = [];
        for (let i = 0; i <= 6; i++) {
          const t = i / 6;
          pts.push(new THREE.Vector3(
            s * (0.018 + t * 0.05),
            -0.002 + tilt * 0.02 * t + t * t * 0.008 * (w === 2 ? -1 : 1) * 0.4,
            0.038 - t * 0.012
          ));
        }
        const whisk = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 6, 0.00045, 4), whiskMat);
        head.add(whisk);
      }
    }
  }

  // 绒尾：纸白墨缘的圆球（比原来大，看得见的兔尾）
  const tailBone = B.get("Tail3") ?? B.get("Tail1");
  if (tailBone) {
    for (const c of [...tailBone.children]) if (c.isMesh) tailBone.remove(c); // Tail4/5 是 Tail3 的子骨，不可动
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), inkCoatMaterial(false, true));
    pom.scale.set(1, 0.9, 1.1);
    pom.castShadow = true;
    tailBone.add(pom);
  }
}

export { INK as RABBIT_INK };
