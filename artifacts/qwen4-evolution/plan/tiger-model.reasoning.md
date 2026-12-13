The user wants a JSON with issues covering model, material, color, skeleton dimensions. Evidence quotes must be verbatim from provided code. Let me pick good ones.

Candidate issues:

1. model: 躯干用 SphereGeometry(1,10,8) 缩放成椭球，头骨 SphereGeometry(1,9,7) — 低分段球体+flatShading 导致轮廓多面化；且 torso/haunch/chest 三个独立球体穿插，没有平滑融合（无 metaball/无 remesh），侧面能看到球体交线。Evidence: `torso.scale.set(1.5 * WAIST_MUL, 1.2 * WAIST_MUL, 2.8);` or `new THREE.SphereGeometry(1, 10, 8)`. Better: quote `const torso = tp(\n    bodyGroup,\n    new THREE.SphereGeometry(1, 10, 8),` — must be ≤160 chars and verbatim. I'll quote `new THREE.SphereGeometry(1, 10, 8),` plus context. Let me quote: "torso.scale.set(1.5 * WAIST_MUL, 1.2 * WAIST_MUL, 2.8);" — that's fine but doesn't show sphere. Use quote: "new THREE.SphereGeometry(1, 10, 8),\n    matBody,\n    OUTLINE.character" — verbatim? In source:

```
  const torso = tp(
    bodyGroup,
    new THREE.SphereGeometry(1, 10, 8),
    matBody,
    OUTLINE.character
  );
```
Yes. I'll quote "new THREE.SphereGeometry(1, 10, 8),\n    matBody,\n    OUTLINE.character" — risky with whitespace. Simpler: quote single line `new THREE.SphereGeometry(1, 10, 8),`. That exists. Good.

Fix: 用 LatheGeometry/自定义参数化躯干或 sphere 提高分段 + 用 CatmullRom 轮廓放样；或至少把 torso/haunch/chest 合并为单一放样体（沿 z 的截面半径曲线），消除交线。

2. material: 全身用 MeshBasicMaterial（V2 里 `new THREE.MeshBasicMaterial({map,color:0xffffff,side:source.side,fog:false})`）—— 无光照、无高光、无阴影接收，虎在场景中像贴纸；且 fog:false 导致远处不衰减，破坏景深。Evidence from swampTigerV2.js: `result=new THREE.MeshBasicMaterial({map,color:0xffffff,side:source.side,fog:false});result.name='V2_'+source.name;` — verbatim exists. Good.

Fix: 换成 MeshLambertMaterial/MeshToonMaterial 或保留 basic 但用 onBeforeCompile 注入半球光/包裹漫反射；至少恢复 fog:true 并加 rim light。

3. color: 基础 moebiusTiger 的斑纹贴图是"黑底 + 深靛灰条纹"，对比度极低（rgba(48,48,56) on #141416），在暗场景里虎纹几乎不可见；且 V2 才换成珊瑚橙。Evidence: `grad.addColorStop(0.35, "rgba(48,48,56,0.95)");` or `ctx.fillStyle = "#141416";`. Quote: `grad.addColorStop(0.35, "rgba(48,48,56,0.95)");` exists. Good.

Fix: 提高条纹亮度/对比（虎是橙底黑纹，不是黑底灰纹），或至少把 stripe 亮度提到 ~ (96,96,110) 并加 2 层不同尺度斑纹（大斑+细纹）与腹部渐白。

4. skeleton: 步态是纯 rotation.x 正弦摆动，无膝关节、无足部 IK/触地锁定，四足都在髋部单轴旋转 → 腿像钟摆直棍，脚掌在空中划弧穿地/离地。Evidence: `legs[0].rotation.x = rest.legs[0].x + swing;` and `const swing = walking ? Math.sin(anim.walkPhase) * 0.28 : 0;`. Also the foot-lift hack: `leg.position.y = rest.legPositions[i].y + (Number.isFinite(footMinY) ? Math.max(0, -footMinY - rest.legPositions[i].y) : 0);` — that's a per-frame brute-force lift, no knee.

Fix: 增加 knee 枢轴（两段腿：upper + lower + paw），用相位偏移的髋/膝角 + 触地期足端世界锁定（two-bone IK 解析解），摆动期抬脚 0.12。

5. skeleton/motion: 尾巴是 8 节等权重圆柱链，摆动是纯 sin 叠加，无质量守恒/无阻尼滞后链（verlet/FABRIK），且 tailRoot 只 rotation.z 摆 0.35，末端 ampLR 0.45 —— 尾像鞭子均匀抖，不像虎尾的重量感。Evidence: `const phase = u * 0.5; // 末梢滞后 → S 甩` or `const ampLR = THREE.MathUtils.lerp(0.1, 0.45, u) * wind;`. Fix: 用二阶弹簧阻尼链（每节角速度积分 + 回弹刚度随 u 递减 + 行进加速度作为激励），并让尾尖在转向时滞后过冲。

6. model/material: 眼睛用 CylinderGeometry 0.17 半径的圆盘 + MeshBasicMaterial 红，且每只眼挂一个 PointLight(intensity 0.9, distance 5) —— 两只点光源在 0.4 缩放的模型上会在脸上打出两个亮斑，且开销大；虎眼应为琥珀金竖瞳（V2 已改 0xb68b3f 但 V1 仍是 EYE_RED 0xff3b30 与场景配色冲突）。Evidence: `const glow = new THREE.PointLight(EYE_LIGHT, 0.9, 5, 2);` exists. Fix: 眼睛改自发光贴图（虹膜+竖瞳+高光），点光降为 1 盏或改用 sprite glow，颜色改琥珀。

7. color: 白脚掌 PAW_WHITE 0xf4f1ea 与躯干黑对比过强，且 paw 是独立圆柱"白袜"，边界是硬几何切线（`paw.position.y = -THIGH_H - PAW_H * 0.5 + 0.02;`），像穿了白靴。V2 已用 vertexColors 渐变但 V1 仍是硬边。Fix: 用顶点色沿 y 渐变 + 袜口噪声起伏。

Pick 6 issues covering model, material, color, skeleton (+motion/habit maybe). Let's do 6:

- tiger-model-1 model: 躯干三球穿插 + 低分段
- tiger-model-2 material: MeshBasicMaterial 无光照 + fog:false
- tiger-model-3 color: 黑底灰纹低对比
- tiger-model-4 skeleton: 单轴髋摆无膝/无触地锁定
- tiger-model-5 skeleton/motion: 尾链无动力学
- tiger-model-6 material/color: 眼点光 + 红色虹膜

Maybe add 7th: model — 腿是 CylinderGeometry(0.28,0.36,THIGH_H,5) 五边形直筒，无肩胛/肘部转折。Could merge into #4. I'll do 6 issues, maybe 7 with the paw hard edge (color). Let's do 7? Keep 6 for token economy but requirement 4-7. I'll do 6.

Actually cover "habit" dimension not required. Required: model, material, color, skeleton. Covered.

Write JSON.

Quotes must be verbatim. Let me double-check each:

1. `new THREE.SphereGeometry(1, 10, 8),` — yes line exists.
2. `result=new THREE.MeshBasicMaterial({map,color:0xffffff,side:source.side,fog:false});result.name='V2_'+source.name;` — yes.
3. `grad.addColorStop(0.35, "rgba(48,48,56,0.95)");` — yes.
4. `legs[0].rotation.x = rest.legs[0].x + swing;` — yes.
5. `const ampLR = THREE.MathUtils.lerp(0.1, 0.45, u) * wind;` — yes.
6. `const glow = new THREE.PointLight(EYE_LIGHT, 0.9, 5, 2);` — yes.

File paths: frontend/assets/swampTiger/moebiusTiger.js, frontend/assets/swampTiger/swampTigerV2.js.

Functions: createMoebiusTigerModel, getTigerStripeMap, updateTiger (tigerGroup.userData.update = function updateTiger), applySwampTigerV2.

Write it.