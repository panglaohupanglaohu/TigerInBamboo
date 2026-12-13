The user wants a JSON with 4-7 issues covering the "habit" dimension (the listed dimension is habit only). Each issue must quote real code. Let me find good defects.

Let me analyze the code for habit-related design flaws:

1. **巡逻路径固定、无领地标记行为**：`_buildPath()` 硬编码 8 个控制点，`patrolRadius` 缩放，猫科动物实际巡逻是围绕核心领地游荡（range anxiety, 随机游走 + 地标记忆），且路径闭合循环无变化 → 每次完全一样的轨迹，肉眼可见"机械感"。而且路径点没有考虑地形（涧、岩石），只有 `_resolveRocksPoint` 事后推出。改进：加入 waypoint 权重/随机扰动 + 领地标记行为（抬腿撒尿/抓痕）在路径节点上触发。

2. **捕猎选择只看距离，不看猎物状态/可见性/地形遮蔽**：`_huntStep` 中 `const d = gp.distanceTo(p.pos); if (d < bd) { bd = d; best = p; }` — 就近而猎，没有考虑猎物警觉度、是否已进入警戒半径、是否有遮蔽路径（stalking 需要利用植被掩护）。真实虎是潜行接近到 ~10-20m 再冲刺，且成功率与接近路径遮蔽强相关。改进：加入 utility score = 距离 + 警觉 + 遮蔽 + 地形坡度；stalking 阶段（潜行慢步、低伏、贴地）而不是直接 sprint。

3. **空捕概率是纯随机，与捕猎过程质量无关**：`if (Math.random() < (hcfg.airCatchProbability ?? 0.35))` — 行为学上成功率取决于接近距离、猎物警觉、起跳距离、风向等。改进：把成功率做成 f(起跳距离, 猎物惊逃提前量, 潜行程度)，并让扑空后猎物有真实逃脱表现。

4. **休息/卧姿状态缺失**：源码里 state 只有 "巡游"，`_pauseTimer` 只是驻足（站立停顿），没有真正的"休息/卧/打盹/舔毛"行为。猫科一天睡 16-18 小时，其中大量是浅睡。改进：加 rest 状态机（坐→侧卧→胸腹卧→蜷缩），配合呼吸起伏与耳部抽动，且休息点选在高处/视野开阔处/背风处。

5. **足迹系统只有落地印，没有地形/介质区分**：`_dropPrint` 用 `new THREE.CircleGeometry(0.085, 10)` + 固定 opacity 0.42，不管在泥地、沙地、水面、石头上都是同一种椭圆印。而且 `m.rotation.z = -this.group.rotation.y` 用整体朝向而非足部朝向；水中应产生涟漪而非干印；雪/湿泥应有压深与边缘隆起。改进：按 groundHeight/湿度采样选择印型（干地浅印/湿泥深印带隆起/水面涟漪），并按步速影响间距与深度。

6. **领地行为缺失：无气味标记/抓痕/边界巡逻**：虎靠气味标记（尿、 scrape、scratch）划定领地，路径经过边界时应减速+标记。源码 `_buildPath` 的闭合曲线就是领地边界，但没有任何标记行为。改进：在路径特定节点触发标记动作（抬腿/后肢刮地）+ 地面贴花 + 气味粒子。

7. **环境交互只有缠竹尾，且缠尾判定与运动状态无关**：`_updateTailCurl` 中 `const hit = grove.nearestTo(this.group.position, maxDist);` 无论虎在奔跑还是静止都可能缠尾；且 `local.z < 0.3 && local.z > -2.2` 硬编码体框，奔跑时尾巴应因惯性后扬而非卷曲。改进：缠尾只在低速/静止且停留 >N 秒时激活，加惯性延迟与释放回弹。

8. **`_syncPathT` 用 64 采样最近点，回归路径时是瞬移式对齐**：`this.pathT = best / 64;` 觅母离径后回归会突然跳到最近点，方向可能突变（180° 掉头）。改进：加入 blend 时间 + 转向角速度限制。

9. **`_resolveRocksPoint` 只在起扑落点调用，路径本身不避让**：`this._resolveRocksPoint(intercept, 0.75);` 而 `_buildPath` 生成的路径点没有过岩石求解，虎会穿石。等等，实际上 update 里可能调用了。但从给出的代码看，只有 `_beginPounce` 调用。风险：说"路径点未做岩石求解"。不过我没看到 update 主体（447-661 行未给出），所以不能断言。谨慎：可以说 `_resolveRocksPoint` 的推出是瞬时的（`v.x = r.x + (dx/d)*min`），没有速度衰减，导致虎贴石时以原速切向滑过，出现"滑冰"感；且两遍 pass 对重叠岩组仍可能抖动。改进：加入切向权重随侵入深度渐变 + 头部朝向偏移（look-ahead steering）。

10. **`_updatePrints` 的落地检测依赖 `_gaitCyc` 相位而非真实足底高度**：`if (moving > 0.3 && prev < SWING && p >= SWING) this._dropPrint(f.bone);` — 相位是理想化的，与 V1 步态实际足底触地时刻不同步，尤其奔跃（gallop）时四足落点时序完全不同（gallop 是后肢对先着地），但这里用固定 phase 0.25/0.75/0/0.5 的 trot 时序 → 奔跃时足迹时序错乱，且奔跃时应有前后足分组落印。改进：按 locomotion 切换相位表（walk/trot/gallop），或用足底世界 Y 与地面高度差做真实触地检测。

11. **`_huntStep` 中 sprint 阶段 `crouch: 0.15` 但 dir 直接指向猎物，虎会直线冲刺**：真实虎冲刺是弧线接近（利用地形遮蔽，最后 5m 才直线）。改进：加入 arc offset。

11. **`carry` 阶段献母逻辑硬编码**：`const mother = this._mother; if (!mother) { this._hunt = null; ...}` — 没有母亲时捕获的猎物直接消失（不进食、不 caching）。真实虎会把吃不完的猎物藏起来（cache），用落叶/雪覆盖。改进：无母亲时进入 cache 行为（刨土掩埋 + 标记），并在之后返回取食。

Let me pick 6 issues covering habit dimension thoroughly:

1. tiger-habit-1: 巡逻路径完全静态硬编码，无领地边界标记行为（motion/habit）— `_buildPath`
2. tiger-habit-2: 猎物选择只看欧氏距离，无潜行接近阶段（habit）— `_huntStep` 的 best/bd 选择
3. tiger-habit-3: 空捕概率纯随机，与捕猎质量脱钩（habit）— `Math.random() < (hcfg.airCatchProbability ?? 0.35)`
4. tiger-habit-4: 无休息/卧息状态，只有站立驻足（habit）— `_pauseTimer` / `this.state = "巡游"`
5. tiger-habit-5: 足迹不区分介质、相位表固定为小跑时序（habit）— `_dropPrint` / `_updatePrints`
6. tiger-habit-6: 缠尾与环境交互不看运动状态与惯性（habit）— `_updateTailCurl`
7. tiger-habit-7: 捕获后无母亲则猎物凭空消失，缺 caching 行为（habit）— carry 分支

That's 7. Good. Maybe merge 7 into 3? No, keep 7 but ensure quality. Actually let me keep 6-7. I'll do 7 but make each strong. Hmm, maybe 6 is safer for depth. Let me do 6: drop #7 or merge. Actually caching is a nice distinct behavior. I'll include 7 issues but keep them tight.

Actually let me reconsider — quality over quantity. I'll do 6 issues, dropping the caching one... no, caching is quite visible and biologically compelling. Let me do 7.

Hmm, but each needs a real quote ≤160 chars. Let me verify quotes.

Quote 1: `const pts = [\n      [-16, -8], [-8, 2], [0.5, 9], [6, 12], [12, 5], [11, -6], [3, -13], [-8, -14],\n    ].map(([x, z]) => new THREE.Vector3(x * r, 0, z * r));` — that's about 150 chars. Let me count: "const pts = [" (13) + newline... I'll write it as a single line-ish. Let me use: `].map(([x, z]) => new THREE.Vector3(x * r, 0, z * r)); // (0.5,9) 一段涉水过涧` — shorter and real. Actually better to include the array. Let me do:

`[-16, -8], [-8, 2], [0.5, 9], [6, 12], [12, 5], [11, -6], [3, -13], [-8, -14],` plus `.map(([x, z]) => new THREE.Vector3(x * r, 0, z * r));` — combined ~135 chars. Good.

Quote 2: `for (const p of this.pheasants) {\n        if (!p.group.visible || p.state === "被获") continue;\n        const d = gp.distanceTo(p.pos);\n        if (d < bd) { bd = d; best = p; }` — ~160. Let me trim: `if (!p.group.visible || p.state === "被获") continue;\n        const d = gp.distanceTo(p.pos);\n        if (d < bd) { bd = d; best = p; }` — ~130 chars. Good.

Quote 3: `if (Math.random() < (hcfg.airCatchProbability ?? 0.35)) {` — short, real. Add context: `H.rolled = true;\n          if (Math.random() < (hcfg.airCatchProbability ?? 0.35)) {` ~70 chars.

Quote 4: `this._pauseTimer = (config.tiger.pauseInterval ?? 16) * (0.9 + Math.random() * 0.5); // 首次驻足计时` — ~105 chars. Good.

Quote 5: `const geo = new THREE.CircleGeometry(0.085, 10);\n    geo.scale(0.85, 1.35, 1); // 椭圆爪印` ~90. Or the phase table: `{ bone: "FLFoot", phase: 0.25 }, { bone: "FRFoot", phase: 0.75 },\n      { bone: "BLFoot", phase: 0.0 }, { bone: "BRFoot", phase: 0.5 },` ~130. I'll use the phase table for _updatePrints and mention CircleGeometry in approach. Actually evidence quote should be one. Use phase table.

Quote 6: `const hit = grove.nearestTo(this.group.position, maxDist);\n      if (hit) {` ~70. Or `if (local.z < 0.3 && local.z > -2.2 && Math.abs(local.x) < 1.4) {`. I'll use the nearestTo one plus mention.

Quote 7: `const mother = this._mother;\n        if (!mother) { this._hunt = null; this._huntCd = 10; return null; }` ~105. Good.

Now write the JSON. Keep thinking short, output only JSON.

Let me write detailed approaches.

Issue 1: 静态巡逻环 → 领地心智
- change: tiger.js `_buildPath()` 保留控制点作为"领地锚点"，新增 `_patrolTarget()`：每完成一圈或每 N 秒，从锚点子集按权重（上次访问距今时间、猎物密度、标记新鲜度）选下一个锚点，用 CatmullRomCurve3 动态生成经过抖动中间点的过渡曲线；`pathT` 推进改为按弧长速度 + 转向角速度限制（用已有 `shortestAngle`）。加 `_markNode`：在 3 个锚点触发标记动作（后肢抬腿/前肢刮地 + 地面贴花 + 气味粒子），标记新鲜度衰减影响下次选择权重。
- visible: 虎不再每次走同一个圈；会在不同区域间游荡，偶尔在边界竹丛停下抬腿标记留下痕迹贴花，回头路不再重复。

Issue 2: 就近而猎 → utility + 潜行
- change: `_huntStep` 选择段改为打分：score = w1*(1/d) + w2*猎物警觉倒数 + w3*路径遮蔽度（用 grove 密度采样 3 点）+ w4*地形下坡加成；新增 `stage: "stalk"`：d 在 30→12m 时以 baseSpeed*0.35 潜行、crouch 0.5、步态切 walk、头颈压低（ctx.crouch 已有），每 0.4s 重估，猎物警觉升高则中止；只有 d<12 或猎物惊逃才 sprint。
- visible: 虎不再一发现锦鸡就狂奔，而是压低身子贴竹影蛇形接近，接近到十几米才爆发冲刺；被发现的猎物会提前飞走。

Issue 3: 随机成功率 → 物理/情境成功率
- change: 抽 `_rollCatch(H, prey, hcfg)`：p = clamp(base + 0.35*(1 - d0/pounceDistance) + 0.25*stalkQuality - 0.3*preyAlert - 0.2*leapDistNorm, 0.05, 0.92)；d0 记录起跳距离，stalkQuality 来自 issue2 的潜行评分。扑空时给猎物真实逃逸（沿背离虎方向 + 惊飞），虎落地后 gaze 追视 0.6s。
- visible: 远距离起跳基本扑空、潜行后短距起跳几乎必中；扑空时锦鸡真的逃掉，虎会转头追视，玩家能看懂因果。

Issue 4: 无休息状态
- change: 新增 `_restStep(dt)`：触发条件（无 huntArmed、移动累计距离 > X、时段偏午、标记完成）；子阶段 sit(2s)→lie(侧卧 6s)→curl(蜷缩 8s)→doze(浅睡，耳随机抽动)→wake(伸懒腰+打哈欠)；休息点从领地锚点里选"高视点/背风/近水源"评分最高处；用 body.position.y/rotation.z 做卧姿，legs 折叠，呼吸用 sin 微起伏（复用 actor.userData.update 的 _walking=false）。
- visible: 虎会在午后找高处卧下蜷成一团，胸口缓慢起伏、耳朵偶尔抽动，睡醒伸个懒腰再起身，而不是一直站着走圈。

Issue 5: 足迹介质与时序
- change: `_updatePrints` 按 `this._locomotion` 切相位表：walk/trot 用现有 0.25/0.75/0/0.5，gallop 用后肢对 (BL 0.0, BR 0.06) 与前肢对 (FL 0.45, FR 0.52)；`_dropPrint` 采样地面介质（groundHeight 与涧水位/湿度场）：干土=浅印+边缘隆起环、湿泥=深印+挤出泥唇、水面=改生成涟漪环（复用已有涟漪系统）+ 水花、岩石=不生成；印深/大小随速度缩放；朝向改用足部世界四元数在水平面的投影。
- visible: 涉水时留下的是涟漪不是干印，泥地脚印更深带泥唇，奔跃时足迹明显分成"前后两簇"落点，岩石上不再有浮印。

Issue 6: 缠尾不看运动状态
- change: `_updateTailCurl` 加门控：仅当 `moving < 0.15` 且停留 > 1.2s 才允许 curl 上升；上升速率随距离渐近（dt*1.6），离开时按 dt*4 回弹并加一次过冲（尾梢甩动）；`local.z` 体框按体型/速度放宽；缠上后加轻微身体重心偏移（body.rotation.z）与尾尖压力抖动。
- visible: 奔跑时尾巴自然后扬不再鬼畜卷竹；停下靠近竹丛时尾巴才慢慢绕上去，离开时"啪"地弹开甩一下。

Issue 7: 无母亲则猎物凭空消失 → caching
- change: carry 分支 `if (!mother)` 改为进入 `stage: "cache"`：走到遮蔽点（竹根/倒木/石后，用 grove/obstacles 评分），刨地动画（前肢交替 rotation.x 快速摆动 + 土屑粒子），把猎物沉到地面下 0.15 并盖落叶贴花，记录 `_cache = {pos, ttl}`；之后 idle 时按 ttl 概率返回取食（撕咬动作 + 猎物缩小）。
- visible: 没有妈妈在场时，虎会把锦鸡拖到竹根下刨土埋掉，地上留一片新翻土；过一会儿回来扒开吃掉，而不是猎物直接消失。

first_generation: tiger-habit-2（潜行接近 + utility 选猎），因为它同时改善捕猎叙事可信度与画面节奏，且是 issue 3 成功率模型的数据来源（stalkQuality），依赖最小、回滚只需把 stalk 分支关掉。

Priority: 1 = 高。Let me assign: issue2 p1, issue1 p1, issue4 p1, issue5 p2, issue3 p2, issue6 p2, issue7 p3.

Risk & rollback for each.

Now write JSON.