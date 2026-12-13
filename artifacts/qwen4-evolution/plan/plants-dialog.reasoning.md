Let me analyze the source code carefully.

Asset: plants-dialog — 芦苇水草 + 母女对话系统. Dimensions: model, material, motion, habit.

Let me find issues with evidence quotes.

**Model issues:**

1. 芦苇叶是单面 PlaneGeometry 且没有中脉/扭转，`new THREE.PlaneGeometry(0.05, len, 1, 3)` — 只有 1 段宽，无法做叶片的横向 V 形折或扭转；且 droop 只沿 Z 偏移，所有叶片在同一平面弯曲，缺乏三维随机。Also 芦苇叶应该更细长（宽 0.05 对 1.7~2.8m 高的竿，比例约 1:40，真实芦苇叶宽 2-3cm 对 2-3m 竿，比例其实差不多，但平面无扭转）。

Better model issue: 芦苇竿 `CylinderGeometry(0.012, 0.02, h, 5)` 是直筒无节，且顶端穗是 `CylinderGeometry(0.02, 0.045, 0.32, 6)` 一个实心圆锥台——真实芦苇穗是松散羽毛状圆锥花序，实心锥体在画面上像"胡萝卜/蜡烛"。这是明显的 model 缺陷。

2. 菖蒲叶 `PlaneGeometry(0.075, len, 1, 4)` 只有 1 段宽 — 剑叶应该有明显中脉折痕（V 形截面），单段宽度无法折。而且所有叶都是同一 bend 曲线，扇形散出但叶尖都朝同一方向弯（Z+），旋转 Y 随机所以其实方向随机了。OK。

3. 花葶 `leafGeos.push(sg)` — 花茎用翠绿叶材质，但真实菖蒲花序是肉穗花序在侧生短枝上；这里"三粒小球"堆在顶端，形态不对。而且花葶与叶合并到同一 geometry 用同一材质，无法单独控制。

4. 所有几何 merge 成单一 Mesh（`_add(leafGeos, calamusLeafMat(), true)`），整片区域的菖蒲是一个 mesh，无法做逐丛风动（motion 缺陷的根因）。这是关键：motion 维度。

**Material issues:**

1. `MeshStandardMaterial({ color: 0x2f9e63, roughness: 0.65, side: THREE.DoubleSide })` — 无透明度、无次表面散射/透光感。叶片逆光时应该透光（backlit translucency）。可用 onBeforeCompile 注入 wrap lighting / 透光项。

2. 芦苇材质 `color: 0xcfa06b, roughness: 0.85` 全丛单一颜色，无基部到梢的渐变（真实芦苇基部暗绿褐、梢部黄）。可用 vertex color 或 onBeforeCompile 按局部 Y 混色。

3. 无 alphaMap/纹理，纯 flat color，远景看像塑料片。

4. `mesh.castShadow = true` 但 `receiveShadow` 未设；且叶片 DoubleSide + castShadow 会产生自阴影 acne（无 shadowSide / bias 设置）。实际上叶片薄面 castShadow 会在地面产生过重的黑块。

**Motion issues:**

1. 芦苇有 `phase: rand() * Math.PI * 2` 但 plants.js 里没有任何 wind 更新代码 — 注释说 "Interactive Engine 驱动其生长/枯萎"，但风摆在哪？源码里没有 update。所以芦苇是静态的，只有对话系统在动。这是 motion 的核心缺陷：`phase` 存了却没人用（至少本文件内）。

2. 风摆应该是"竿为根的悬臂梁弯曲"，叶/穗滞后（secondary motion / follow-through）。合并几何后无法做骨骼弯曲，需要 shader 顶点位移（按局部 Y 的平方权重）。

3. 对话气泡 `_place(camera)` 每帧跟随，但没有淡入淡出/弹出缓动（需要看代码，但没给出）。

**Habit issues:**

1. `_reeds` 分布：`for (let i = 0; i < spots.length; i += 3)` + `if (rand() > 0.75) continue;` — 均匀采样，无生态聚集（芦苇是克隆植物，成片状分布，边缘密度梯度）。且 `off = s.hw + 0.5 + rand() * 0.8` 固定离岸距离，真实芦苇长在浅水/水线附近，会有一部分浸在水里。

2. 菖蒲 `if (streamQuery(px, pz).d < q0.halfW + 0.15) continue;` 只长在岸上，但菖蒲是湿生植物，常长在浅水边缘。

3. 对话 habit：`AGENT_TURNS = 4` 固定四句，`_pick` 用 `Math.random()` 无重复抑制 → 连续多轮可能重复同一句台词（DAUGHTER_FOLLOWS 只有 4 条，几轮后就重复）。这是 habit 缺陷：无"近期已用"记忆。

4. `this._cd = 2` 固定冷却，无距离/情境调制。`_motherDistance()` 存在但…需要看是否用了。

5. `sanitizeDialogueText` 只删括号动作，但 LLM 常输出 "虎虎：" 前缀或 markdown，未清理。

6. 对话时角色无行为反应：说话时虎/兔应该停下、转头看向对方、耳朵/尾巴摆动。源码里 DialogSystem 只 `_place(camera)` 和推进文本，没有任何角色行为联动。这是 habit 的大缺陷。

Now let me pick 6 issues covering model, material, motion, habit (and maybe color/skeleton).

Let me structure:

1. **plants-dialog-1** (model): 苇穗是实心圆锥台，像蜡烛不像芦花。Evidence: `const pg = new THREE.CylinderGeometry(0.02, 0.045, 0.32, 6);` in `_reedClump`. Fix: 用羽状花序——中心轴 + 环布细枝（或用 InstancedMesh/点云 + 半透明渐变），或至少用多层锥台 + 顶点噪声 + 半透明材质。

2. **plants-dialog-2** (model): 叶片单段宽度平面，无中脉折痕/扭转，且 droop 只沿 Z 单向。Evidence: `const lg = new THREE.PlaneGeometry(0.05, len, 1, 3);` — 改成分段宽度 3~4 段，做 V 形截面 + 沿长度 twist。

Actually maybe better to combine: 芦苇叶与菖蒲叶都是 `PlaneGeometry(w, len, 1, n)`，宽度方向只有 1 段。

3. **plants-dialog-3** (material): 全丛单一 flat color，无基部-梢部渐变、无透光。Evidence: `_reedLeaf = new THREE.MeshStandardMaterial({ color: 0xcfa06b, roughness: 0.85, side: THREE.DoubleSide, // 浅赭石 });` Fix: onBeforeCompile 注入基于局部高度的 color ramp + wrap-diffuse 透光 + 边缘磨损。

4. **plants-dialog-4** (motion): 芦苇整丛合并成 3 个静态 Mesh，`phase` 存而不用，无风动。Evidence: `phase: rand() * Math.PI * 2,` in spawnReedClump. Fix: 顶点着色器风场（按局部 Y^1.7 权重的悬臂弯曲 + 叶/穗的高频滞后抖动），共享 uniform time。

5. **plants-dialog-5** (habit): 芦苇生态分布均匀、离岸距离固定，无克隆聚集与水线浸润。Evidence: `const off = s.hw + 0.5 + rand() * 0.8;` Fix: 泊松/团块聚集 + 沿水深梯度密度 + 部分浸水。

6. **plants-dialog-6** (habit): 对话台词无重复抑制 + 说话时角色无行为联动。Evidence: `const _pick = (arr) => arr[Math.floor(Math.random() * arr.length)];` Fix: 近期使用环形缓冲去重 + 说话时触发 look-at/停步/耳尾次级运动。

Maybe split into two: one for _pick repetition (habit), one for 说话无行为 (habit/motion). Let's do 7 issues? Requirement 4~7. Let's do 6-7.

Let me add:

7. **plants-dialog-7** (material/color): 叶片 castShadow=true 但薄面 DoubleSide 无 shadowSide 设置，产生过重/痤疮阴影。Evidence: `mesh.castShadow = true;` in spawnReedClump mk. Hmm, that's a real issue: thin planes casting shadows with default shadowSide (BackSide for DoubleSide? Actually THREE default shadowSide is null → for DoubleSide material, shadowSide = BackSide... let me recall: Material.shadowSide default null, and WebGLShadowMap uses `shadowSide` if set else based on material.side: side === DoubleSide → shadowSide = BackSide? Actually in three.js: `const side = material.side; ... result.side = ...`. In WebGLShadowMap.getDepthMaterial: `result.side = ( material.shadowSide != null ) ? material.shadowSide : shadowSide[ material.side ];` where `shadowSide = { 0: BackSide, 1: FrontSide, 2: DoubleSide }`. So DoubleSide(2) → DoubleSide. That means thin leaves cast full shadows — heavy dark blobs on ground. Real fix: set `castShadow = false` for leaves or use alpha-tested shadow, or reduce shadow darkness. Actually for thin leaves, casting shadow is fine but the merged clump shadow is a solid blob. Hmm, moderate.

Maybe better 7th: 菖蒲花序形态错误（三粒小球堆叠）+ 花葶用叶材质。Evidence: `leafGeos.push(sg); // 花葶同翠绿叶色`. That's a model issue. But I already have 2 model issues. Let's keep 6 total to be safe, or 7 with the flower.

Let me do 6 solid ones. Actually let's do 7 for richness but ensure quality. Hmm, token budget. I'll do 6.

Actually, let me reconsider — dimensions required: model, material, motion, habit. I'll do:
- model ×2 (穗形态, 叶片截面/扭转)
- material ×1 (渐变+透光)
- motion ×1 (风动缺失)
- habit ×2 (芦苇生态分布, 对话重复+无行为联动)

That's 6. Good. Maybe add a 7th on 对话气泡/角色联动 as separate habit. Let me merge into one habit issue about 对话 or split. I'll split: habit-5 芦苇生态, habit-6 台词重复抑制, habit-7 说话无肢体联动. That's 7. OK, 7 issues.

Hmm, but "说话无肢体联动" might be better as "habit". Yes.

Let me write concise but concrete.

For file paths: `frontend/js/plants.js`, `frontend/js/dialog.js`.

Let me verify quotes exist verbatim.

1. `const pg = new THREE.CylinderGeometry(0.02, 0.045, 0.32, 6);` — yes exists.
2. `const lg = new THREE.PlaneGeometry(0.05, len, 1, 3);` — yes.
3. `color: 0xcfa06b, roughness: 0.85, side: THREE.DoubleSide, // 浅赭石` — yes.
4. `phase: rand() * Math.PI * 2,` — yes.
5. `const off = s.hw + 0.5 + rand() * 0.8;` — yes.
6. `const _pick = (arr) => arr[Math.floor(Math.random() * arr.length)];` — yes.
7. For 说话无联动: quote from update: `this._place(camera);` or `if (this._convo.left <= 0) this._nextLine();`. Let me use: `this._convo.left -= dt;\n      if (this._convo.left <= 0) this._nextLine();` — hmm need exact. The code:
```
      this._convo.left -= dt;
      if (this._convo.left <= 0) this._nextLine();
```
I'll quote `if (this._convo.left <= 0) this._nextLine();` — exists.

Or better evidence for no body linkage: `update(dt, camera) { this._place(camera);` — the update only places bubbles. Let me quote: `update(dt, camera) {\n    this._place(camera);` Hmm multi-line. I'll use single line `this._place(camera);` with function "update". Actually to show it's the only thing, quote: `if (this._convo.left <= 0) this._nextLine();` and explain that the whole update path only touches bubbles/text.

Let me use function: "update / _nextLine".

Now write the JSON.

For first_generation: plants-dialog-4 (风动) — 因为它是"肉眼可见度最高/成本最低/风险可控"的，且 phase 已经预留。Actually 对话行为联动 also high impact. But 芦苇风动 is the most visible in a 竹虎溪涧图 scene. I'll pick plants-dialog-4.

Hmm, but the asset is "plants-dialog" combined. First gen: 风动 (motion) — 最高视觉收益，shader 方案零几何改动，可一键回滚（uniform 开关）。

Let me write it out.

Details for each fix:

**Issue 1 (model, 苇穗)**: 
approach: 在 `_reedClump` 中把 `pg` 替换为程序化羽状花序：一条 `CylinderGeometry(0.006,0.01,0.34,4)` 主轴 + 沿轴 60~90 根细枝（`CylinderGeometry(0.0015,0.0008,0.05~0.11,3)`）按螺旋角 137.5° 环布、长度按 `sin(π*t)` 包络形成纺锤轮廓、枝端上翘 20°；合并进 plumeGeos。为控制面数，用 `mergeGeometries` 前把细枝降到 3 段、或改用 `THREE.Points` + 自定义 sprite。同时给 plume 材质加 `transparent:true, opacity:0.92, depthWrite:false` 与轻微 alphaTest。
visible_effect: 远看苇穗从"实心蜡烛/胡萝卜"变成蓬松羽毛状、边缘有碎影，逆光时穗尖透出光。
risk: 面数上升（每丛 5~8 竿 × 80 枝 ≈ 数千三角），需限制每竿细枝 ≤40 且 LOD 距离外退回原锥台；回滚点：保留 `_reedPlumeLegacy()` 分支，用 config flag。

**Issue 2 (model, 叶片截面)**:
approach: 把 `PlaneGeometry(0.05, len, 1, 3)` 改为 `PlaneGeometry(0.05, len, 3, 6)`，然后按 `x` 位置做 V 形折：`z += -Math.abs(x)/halfW * 0.012 * (1-t*0.6)`（中脉凸起、叶缘内卷），并沿长度加扭转 `angle = twist * t`，对 (x,z) 做二维旋转；twist 取 `(rand()-0.5)*1.2`。droop 保留但改为绕 X 轴的悬垂曲线 `y -= droop*t*t*len*0.35; z += droop*t*t*len*0.5`，让叶尖先下垂再外翻。菖蒲同理 `PlaneGeometry(0.075, len, 3, 5)`。
visible_effect: 叶片不再像纸片，侧光下能看到中脉高光线与叶缘翻卷的暗面；一丛里每片叶朝向、扭转各不相同，去掉"复制粘贴感"。

**Issue 3 (material)**:
approach: 给 reedLeafMat/calamusLeafMat 加 `onBeforeCompile`：① 用 `vViewPosition`/局部 Y 做 color ramp（基部 0x6f7a3f 暗绿褐 → 中部 0xcfa06b → 梢部 0xe8c89a 干黄），通过 `geometry.setAttribute('aH', ...)` 传入归一化高度；② wrap diffuse：`float wrap = 0.5; float ndl = max(0., (dot(N,L)+wrap)/(1.+wrap));` 模拟薄叶透光；③ 加 fresnel 边缘提亮 `pow(1.-dot(N,V), 3.)*0.25`；④ 叶材质 `transparent:false` 保持不透明避免排序问题。
visible_effect: 逆光时整丛芦苇边缘发亮、叶片半透；同一丛从根到梢有绿→赭→黄的渐变，不再是均匀一块土色。

**Issue 4 (motion)**:
approach: 在 `spawnReedClump` 的 `mk()` 里给每个 geometry 写入 `aAnchor`(丛心局部坐标) 与 `aFlex`(权重：stem 用 `(y/h)^1.8`，leaf 用 `0.35+0.65*(y/h)^2`，plume 用 1.0 再 ×1.4 过冲)；材质统一挂 `onBeforeCompile` 注入 uniform `uTime/uWind/uGust`，顶点位移 `vec3 w = uWind * (sin(uTime*1.7 + aAnchor.x*0.6 + aAnchor.z*0.4) * 0.5 + 0.5); pos.xz += w.xz * aFlex * 0.28; pos.y -= length(w.xz)*aFlex*0.06;` 叶与穗额外加高频 `sin(uTime*6.0 + phase)*0.03*aFlex` 做滞后抖动。在 WaterPlants 加 `update(dt, windVec)` 每帧更新 uniform（共享一个 uniform 对象给所有材质）。
visible_effect: 一阵风过时，芦苇从根部到梢部依次弯倒再回弹，叶与穗比竿晚半拍甩动；水面宽处形成可见的"波"沿岸线推进。

**Issue 5 (habit, 分布)**:
approach: `_reeds` 改为生态化：① 用 `spots` 做团块采样——先随机选 8~14 个"母丛点"，再在其半径 1.5~4m 内按 `exp(-d²/2σ²)` 概率撒子丛（克隆繁殖），形成成片芦苇荡；② 离岸距离改为按该点水深梯度采样 `off = s.hw + 0.15 + Math.pow(rand(),2)*1.6`，允许 20% 落在 `d < hw` 的浅水带（此时 y 取水面高度，竿基部加一段深色浸水色）；③ 密度随 `hw` 增大而增（宽水处芦苇荡更宽）。
visible_effect: 岸线出现疏密有致的芦苇荡斑块与裸露泥滩的对比，水线处有几丛直接长在水里、基部浸在水下，不再是等距"栅栏"。

**Issue 6 (habit, 台词重复)**:
approach: 把 `_pick` 换成带记忆的 `_pickFresh(arr, key, n=3)`：在 DialogSystem 上维护 `this._recent = { tiger: [], rabbit: [] }`，取候选时排除最近 n 条；数组长度不足时先洗牌再取。同时给 `DIALOGUES`/`ENV_LINES` 加 `weight` 与情境键（天气/时段/距离/是否刚献获），`_motherDistance() > 6` 时优先选"喊话"类台词，`< 1.5` 时选"耳语"类。
visible_effect: 连续十几轮不再听到"妈妈最好了。"反复出现；母女走近时台词变亲昵、走远时变大嗓门，听感上有空间感。

**Issue 7 (habit, 说话无肢体联动)**:
approach: 在 `_nextLine()`/`_showLine()` 里除了显示气泡，向角色发行为事件：`this.tiger.mind?.inject("listen", {target: rabbit, dur: lineDur})`、`this.rabbit.mind?.inject("speak", ...)`；说话方 `stopMoving`、`lookAt` 对方头部（用 slerp 0.08/帧的头部 IK，而非 snap）、耳/尾/须加 secondary spring（角弹簧 k=40, d=6）；气泡加 CSS 弹出缓动 `transform: scale(.86)→1` + `opacity` 200ms，句尾 300ms 淡出。
visible_effect: 说话时孩子会停下滑步、转头正对母亲，耳朵随语调轻颤；气泡不再是硬切文字，而是弹出—停留—淡出，母女像在"对话"而不是"放字幕"。

Now first_generation: plants-dialog-4.

Let me also double check dimension values allowed: "model|material|color|skeleton|motion|habit". OK.

Write JSON now. Keep quotes ≤160 chars.

For issue 3 quote: `color: 0xcfa06b, roughness: 0.85, side: THREE.DoubleSide, // 浅赭石` — that's fine.

Let me finalize.