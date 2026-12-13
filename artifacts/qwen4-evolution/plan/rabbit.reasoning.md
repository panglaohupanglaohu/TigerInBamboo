Let me analyze the source code carefully and find real issues with evidence quotes.

Key observations:

1. **Model**: `buildEarGeometry` uses `SphereGeometry(1, 14, 12)` — low segment count for ears; also the ear is a sphere deformed, no separate inner-ear geometry? Actually there's `flesh` color for 耳内. Also the body: `ProceduralSkinGenerator.generateSkinnedGeometry` — no tail? Actually 绒尾 built in buildInkRabbitDetails. Model issue: rabbit lacks the characteristic big hind legs / the silhouette. Hmm, but I need evidence from the given code. Let me pick: `const g = new THREE.SphereGeometry(1, 14, 12);` — 14x12 segments for an ear that is a focal feature; at close-up (dialog distance 2m) the ear silhouette will be faceted. Also the ear geometry is a single-sided cup? Let's check: cup thickness. Actually the ear is built in ear bone local space, and there's no inner ear cavity — the "flesh" pink is applied how? Not shown. Let's use the sphere segment count as model issue, plus lack of separate inner-ear concave surface.

Actually a better model issue: the ear geometry deformation only modifies width/thickness but the ear is a closed sphere — no ear canal / no inner ear fold, so from the front the ear reads as a flat paddle. Hmm, but I only have partial code. Let me be careful: quotes must exist. I can quote `const g = new THREE.SphereGeometry(1, 14, 12);` and the width envelope lines.

2. **Material**: `inkCoatMaterial` uses `MeshBasicMaterial` with `fog: false` — the rabbit ignores scene fog, so it won't integrate with the misty ink-wash atmosphere; also fake lighting `col *= .9 + .1 * smoothstep(-.2, .2, l);` is a very weak 10% shading — the rabbit will look flat/unlit compared to the tiger. Also `customProgramCacheKey = () => "rabbit-ink-" + (isOutline ? "line" : "fill")` — fine.

Big one: `MeshBasicMaterial` + `fog:false` means no fog integration → the rabbit pops out of the mist. That's a material issue with clear visible effect.

Also: the fur shells in BioEntityMesh use `MeshStandardMaterial` clones with `alphaMap` noise and `depthWrite:false`, `renderOrder = 2+i` — but the ink material replaces the skin with MeshBasicMaterial... wait, does applyInkRabbit remove the shells? Not shown. Potential issue: the shells are still there with standard material and alphaTest, drawn over the ink skin → the ink rabbit gets a grey standard-material fur haze. Hmm, risky claim. But it's plausible: `applyInkRabbit(this.entity)` is called after construction, and shells were created in constructor. If applyInkRabbit doesn't dispose/hide `this._shells`, the rabbit will have both. I can't verify. Better to avoid.

Actually I could raise it as a material issue with hedged wording: "壳层皮毛与水墨皮并存" — but risk of being wrong. Let me instead focus on: fur shells use `alphaTest = 0.08 + t*0.55` with `NearestFilter` noise at repeat 48 → hard pixelated holes; and `depthWrite=false` + `renderOrder` → sorting artifacts. Hmm.

Let me choose material issue = MeshBasicMaterial fog:false + 10% fake lighting → 兔在雾中不融景、体积感弱。Evidence: `const m = new THREE.MeshBasicMaterial({ color: isOutline ? INK.ink : 0xffffff, fog: false,` and `col *= .9 + .1 * smoothstep(-.2, .2, l);`.

3. **Color**: `CREAM = 0xf5f0e6; PINK = 0xc98a8a; DARK = 0x1a1410;` declared at top of rabbit.js but... are they used? In the shown code they're only declared, never used (buildInkRabbitDetails handles colors). Dead constants — but more interesting: the ink palette `INK.paper = 0xf4efe4` vs `CREAM = 0xf5f0e6` — two competing whites. Also: 雪兔 Lepus timidus in winter is pure white; but the ink design uses 淡墨罩染 on the back which is fine artistically. The color issue: no seasonal/age differentiation for "母亲" role — mother rabbit should read as distinct from daughter? Actually daughter is tiger (虎). Hmm, "女儿（虎）" — the tiger is the daughter. So mother rabbit vs tiger daughter. Color issue: the rabbit is nearly the same paper-white as the background paper/水雾 → 主体与背景同值，缺乏"墨分五色"的主体分离；需要耳尖焦墨与眼点睛作为唯一高对比。Actually the design already does that.

Better color issue: `INK.wash = 0x9a9085` and `uInkLight = 0x6f655c` are used for dorsal wash, but the belly uses `col = mix(col, paper, smoothstep(-.1, -.6, n.y) * .85);` — the whole underside goes to pure paper, so from below/side the rabbit loses all form definition → 侧视时身体像一张白纸剪影，没有"腹线"墨。Hmm.

Alternatively color issue: 雪兔冬季纯白但耳尖焦墨 — 但代码中耳尖焦墨在 buildInkRabbitDetails（未给出）。I should stick to what's shown.

Let me pick color issue: 三套白（CREAM 0xf5f0e6 / INK.paper 0xf4efe4 / 材质 color 0xffffff）互不统一，且 CREAM/PINK/DARK 在 rabbit.js 中声明后未被使用（死代码），导致耳内/绒尾/眼的颜色实际由 rabbitInk 决定，改 rabbit.js 的 CREAM 不生效 → 配色不可维护。Evidence: `const CREAM = 0xf5f0e6;   // 耳内/绒尾` — and note they're unused in the shown file. That's a legit maintainability/color issue. Visible effect: 耳内赭粉与绒尾白与身体纸白无冷暖差 → 耳内应比体表暖。

Hmm, but "visible_effect" needs to be visible. I can say: 统一后耳内赭粉/绒尾/眼三点色与纸白拉开冷暖与明度差，远看耳廓有"透光的粉"，近看眼有唯一高光。

4. **Skeleton**: `FelineLocomotionController.update(this.boneMap, {...})` — a FELINE locomotion controller driving a SALTATORIAL rabbit! That's a big one: 兔科是双足跳跃（hind-leg dominated），用猫科（四足对角步态）控制器驱动 → 耳/腿动作是猫的。Evidence: `FelineLocomotionController.update(this.boneMap, {` in BioEntityMesh.tick. Also `this.anatomyType` is passed but the controller is named Feline. Great skeleton issue.

Also: no ear bones animated? `buildInkRabbitDetails` builds ears attached to bones; the "驻足竖耳" habit is mentioned in the header comment but there's no ear bone rotation code visible. The header says "小半径随机蹦跳、驻足竖耳" but update() has no ear behavior. That's a habit/motion issue: 竖耳承诺未实现。Evidence: comment line `// 雪兔智能体：行为层（小半径随机蹦跳、驻足竖耳）` and in update there's no ear. Hmm, evidence quote must exist — the comment exists. Good.

5. **Motion**: 
- `const push = Math.max(0, Math.sin(this._gaitCyc * Math.PI * 2));` — 正弦半波作为腾跃曲线：起跳与落地对称、无落地缓冲压缩、无蹬地爆发；真实兔跳是"爆发-滑翔-收腿-落地压缩-再蹬"，且腾空时间 > 触地时间。用 sin 半波 → 位移与高度同步，像"浮空上下浮动"而不是"窜"。Also `this.group.position.y = groundHeight(...) + push * 0.09 * moving;` — 0.09m 腾空高度对一只雪兔（体长~40cm）太小，且没有落地时的身体俯仰（pitch）。
- Also `this._gaitCyc = (this._gaitCyc + (speed / 0.45) * dt * Math.max(moving, 0.01)) % 1;` — `Math.max(moving, 0.01)` means the gait phase keeps advancing even when idle → 驻足时骨骼步态相位仍在跑，腿会持续小幅抽动（虽然 moving≈0 会抑制位移，但 FelineLocomotionController 收到 gait 仍在动）。That's a concrete motion bug: idle 时腿/身仍在微幅摆动。Good evidence.
- Also 朝向：`this.group.rotation.y += yaw * Math.min(dt * 5, 1);` — 转身无侧倾/无头部先行，且位移方向用的是 rotation.y 而非 heading → 转弯时位移方向滞后，会"斜着飘"。
- Also 啃食点头 `this.group.position.y += Math.abs(Math.sin(time * 9)) * 0.012;` — 用整体上下位移模拟啃食，而不是头骨/颈骨俯仰 → 整个身体在上下抖，像"发抖"而不是"啃"。Good motion issue.

Let me pick 2 motion issues: (a) sin 半波腾跃曲线 + 0.09m 高度 → 不像窜；(b) `Math.max(moving, 0.01)` idle 相位泄漏 + 啃食用整体 Y 抖动。Maybe combine or separate. I'll do (a) as motion-1 and (b) as motion-2? Need 4-7 issues covering 6 dimensions. Let's plan:

1. model — 耳几何 14×12 球体 + 无内耳凹面/耳廓厚度 → 近景多边形感、耳像桨板。
2. material — MeshBasicMaterial fog:false + 10% 假光照 → 不融雾、体积平。
3. color — CREAM/PINK/DARK 死常量 + 三套白不统一 + 腹面全留白无腹线。
4. skeleton — FelineLocomotionController 驱动 SALTATORIAL；无耳骨/尾骨独立驱动。
5. motion — sin 半波腾跃 + 0.09m + 无落地压缩/躯干俯仰。
6. motion/habit — 啃食用整体 Y 抖动 + idle 相位泄漏。
7. habit — 虎近 5m 只是"停下"，缺少真兔的应激行为（僵直、耳后压、原地高频跺脚 thumping、突然爆跳逃逸）；且 `_pickTarget` 只随机取竹，无"母兔护崽/回窝"逻辑；`this.home` 硬编码 (-1,0,4) 与溪涧位置耦合。

Also habit: 昼行性/夜行 — `this.resting` 存在但无安歇姿态（蜷卧）。And `_timer` 状态机：WALK 状态 `this._timer = 3.5 + Math.random()*2` 但到达判定 0.45m — 若目标远（roamRadius 6m，speed 0.7 → 实际速度 v = speed*push*moving*4 ≈ 0.7*1*4=2.8 m/s 峰值，平均约 0.9 m/s）→ 6m 需要 6.7s > 5.5s timer → 永远走不到就转 IDLE，中途折返 → "走一半就停"。That's a great habit/motion bug! Let me verify: speed default 0.7, `v = speed * push * moving` then `position += sin(rot)*v*dt*4`. So peak speed = 0.7*4 = 2.8 m/s, but push = max(0, sin(2π·cyc)) averages 1/π ≈ 0.318 over cycle → average speed ≈ 0.7*0.318*4 ≈ 0.89 m/s. Gait cycle rate = speed/0.45 = 1.556 Hz. Distance per cycle = 0.89/1.556 ≈ 0.57m. Timer 3.5~5.5s → 3.1~8.6 cycles → 1.8~4.9m. Roam radius 6m, targets picked at r = R*(0.4..0.6..1.0) → up to 6m away. So many hops will time out mid-way. Yes! Strong evidence: `this._timer = 3.5 + Math.random() * 2;` combined with arrival radius 0.45. Visible: 兔子蹦两下就停，永远到不了选定的竹子，"环游"变成原地抽搐式短跳。Excellent — this is a top-priority habit/motion issue.

Let me make that habit-1 (or motion). I'll put it as habit since it's about 环游行为不成立. Actually it's more motion/locomotion. I'll label dimension "habit" for the behavior-level (环游/觅食失败) and keep another habit for 应激/母性.

Let me finalize 6 issues:

1. **rabbit-1 / motion**: 腾跃曲线用 sin 半波，腾空 0.09m，无落地压缩与躯干俯仰 → "浮"不是"窜"。
2. **rabbit-2 / habit**: WALK 计时器 3.5~5.5s 与平均速度 0.89m/s 不匹配 → 环游/觅食走不到目标，中途折返。
3. **rabbit-3 / skeleton**: FelineLocomotionController 驱动 SALTATORIAL 兔；耳骨/尾骨无独立驱动，"竖耳"未实现。
4. **rabbit-4 / material**: MeshBasicMaterial + fog:false + 10% 假光照 → 不融雾、无体积。
5. **rabbit-5 / model**: 耳 14×12 球体、无内耳凹腔与耳缘薄壁 → 近景多边形/桨板耳。
6. **rabbit-6 / color**: CREAM/PINK/DARK 死常量 + 腹面全留白 → 配色不可维护、侧视无腹线。
7. **rabbit-7 / habit**: 虎近 5m 只停不逃，缺应激（僵直/耳压/跺脚/爆跳）与母性（护崽/回窝）；home 硬编码。

That's 7, covering all 6 dimensions (model, material, color, skeleton, motion, habit×2). Good.

Now evidence quotes must be verbatim ≤160 chars.

Let me collect exact quotes:

rabbit-1 (motion): 
```
const push = Math.max(0, Math.sin(this._gaitCyc * Math.PI * 2));
```
and 
```
this.group.position.y =
      groundHeight(this.group.position.x, this.group.position.z) + push * 0.09 * moving;
```
I'll quote: `const push = Math.max(0, Math.sin(this._gaitCyc * Math.PI * 2));` — exists. Good. Maybe combine with the y line but keep ≤160. I'll use the push line as primary quote.

Actually better to quote the y line since it shows 0.09: 
`groundHeight(this.group.position.x, this.group.position.z) + push * 0.09 * moving;` — that's verbatim from line (the line break splits `this.group.position.y =` and the rest). The text `groundHeight(this.group.position.x, this.group.position.z) + push * 0.09 * moving;` exists verbatim. Good, 82 chars.

Hmm, I want both. I'll quote the push line and mention 0.09 in why_wrong. Or quote: `const push = Math.max(0, Math.sin(this._gaitCyc * Math.PI * 2));` (63 chars) — fine.

Let me use function "update" file "frontend/js/rabbit.js".

rabbit-2 (habit): quote `this._timer = 3.5 + Math.random() * 2;` — exists (in the else-if branch). Also `Math.hypot(this._target.x - this.group.position.x, this._target.z - this.group.position.z) < 0.45` exists. I'll quote the timer line.

rabbit-3 (skeleton): file frontend/js/bio/BioEntityMesh.js, function tick, quote:
```
FelineLocomotionController.update(this.boneMap, {
      ...ctx, state: this.currentState, anatomyType: this.anatomyType,
    });
```
Verbatim: `FelineLocomotionController.update(this.boneMap, {` — I'll include the next line: `...ctx, state: this.currentState, anatomyType: this.anatomyType,` — combined with newline might be fine. Let me quote: `FelineLocomotionController.update(this.boneMap, {\n      ...ctx, state: this.currentState, anatomyType: this.anatomyType,` — that's ~135 chars with newline. OK.

Also for 竖耳: rabbit.js header comment `// 雪兔智能体：行为层（小半径随机蹦跳、驻足竖耳）`. I could use that as a second evidence but only one quote allowed per issue. I'll mention in why_wrong.

rabbit-4 (material): file frontend/js/rabbitInk.js, function inkCoatMaterial, quote:
```
const m = new THREE.MeshBasicMaterial({
    color: isOutline ? INK.ink : 0xffffff,
    fog: false,
```
Verbatim from source:
```
  const m = new THREE.MeshBasicMaterial({
    color: isOutline ? INK.ink : 0xffffff,
    fog: false,
    side: isOutline ? THREE.BackSide : THREE.FrontSide,
  });
```
I'll quote `const m = new THREE.MeshBasicMaterial({\n    color: isOutline ? INK.ink : 0xffffff,\n    fog: false,` — ~110 chars. Good.

rabbit-5 (model): file frontend/js/rabbitInk.js, function buildEarGeometry, quote:
```
const g = new THREE.SphereGeometry(1, 14, 12);
```
plus the width envelope. I'll quote: `const g = new THREE.SphereGeometry(1, 14, 12);` and mention `const cup = 0.16 + 0.1 * Math.sin(t * Math.PI);` in why_wrong. Actually maybe quote both lines? They're not adjacent. Keep single.

Hmm — is 14×12 really a problem? The ear is a focal point at dialog distance 2m. 14 width segments × 12 height segments on a sphere stretched into a long ear → the ear tip region (t>0.66) gets very few rings. Actually SphereGeometry rings are uniform in phi, so the tip has ~4 rings over 34% of length. With the cos envelope going to 0.12, the tip is a narrow point — faceting visible. Also `flatShading: false` on base but the ink material is Basic so no shading → facets show only in silhouette. Silhouette faceting on the ear edge is quite visible against paper background. Reasonable. I'll frame it as: 耳廓轮廓在剪影上呈多边形折线 + 无内耳凹腔（cup 只是整体厚度），正面看是实心桨板，缺"耳窝"暗面。

rabbit-6 (color): file frontend/js/rabbit.js, quote `const CREAM = 0xf5f0e6;   // 耳内/绒尾` — exists. And note PINK/DARK unused. Also the 腹面留白 line in rabbitInk: `col = mix(col, paper, smoothstep(-.1, -.6, n.y) * .85);`. I'll use the CREAM quote for the dead-constant issue and mention the belly line in approach.

Hmm, maybe better to make the color issue about 雪兔冬季白 vs 夏季褐 — Lepus timidus changes coat. But the ink design is fixed. Let's keep the dead-constant + 三套白 + 腹线 issue. Actually let me make it sharper: "配色三处真源、常量失效" + "腹面 85% 洗白导致侧视无轮廓". Visible effect: 侧光下兔身出现一条淡墨腹线/胸线，耳内透光粉，绒尾有冷暖分离。

rabbit-7 (habit): quote from update:
```
const tigerNear = tiger && tiger.group.visible !== false &&
      tiger.group.position.distanceTo(this.group.position) < 5.0;
```
and the comment `// 虎近身 5m 内：母亲察觉动静，停下等候（不逃、不再起跳）`. I'll quote: `// 虎近身 5m 内：母亲察觉动静，停下等候（不逃、不再起跳）` — exists verbatim. Good, and it's the design intent statement. 

Now, first_generation: recommend rabbit-2 (环游走不到) or rabbit-1? The most visible and cheapest fix with biggest visual payoff... rabbit-2 is a one-line-ish fix (timer based on distance/speed) that immediately makes the rabbit actually travel and "环游" read. But rabbit-1 (腾跃曲线) is the signature motion. I'd say first generation = rabbit-2 because it's the root cause of "兔子看起来不动/抽搐"，且修好后 rabbit-1 的曲线改进才可被看见（没有位移就看不出窜）。Actually good reasoning: 先让"到位"，再调"怎么跳"。Hmm, but rabbit-1 also affects visible hopping in place. I'll pick rabbit-2 with that rationale, and note rabbit-1 as second.

Actually, let me reconsider — maybe rabbit-3 (Feline controller) is more fundamental. But it's higher risk (touching shared BioEntityMesh used by tiger). Risk note: BioEntityMesh is shared with the tiger → must not break tiger. So rabbit-2 first (isolated to rabbit.js, zero risk), then rabbit-1.

Let me now write concrete change approaches.

**rabbit-1 approach**: 在 rabbit.js update 中把 `push` 换成分段腾跃曲线：定义 `_hopPhase`，用非对称曲线 —— 蹬地段 (0~0.18) 躯干前倾 + 后肢伸展，腾空段 (0.18~0.72) 用抛物线 `4u(1-u)` 且高度 `h = 0.16 * sin(π u)^0.8`，落地段 (0.72~1.0) 躯干下沉压缩 `y -= 0.03 * ...`；水平位移用 `dx/dt` 与腾空段耦合（蹬地段给冲量，腾空段匀速滑翔）。同时给 group 加 pitch：`rotation.x = -0.35*rise + 0.25*land`，落地时前肢先触地。参数：腾空高度 0.09→0.16（体长 0.4m 的兔约 0.4 倍体长），腾空/触地时间比 2.2:1。

**rabbit-2 approach**: 把 WALK 计时器改为按距离预算：`const dist = target.distanceTo(pos); this._timer = clamp(dist / avgSpeed * 1.35 + 0.6, 1.2, 12)`，其中 avgSpeed ≈ speed*4/π ≈ 0.89；或干脆去掉超时（只在 dist<0.45 或 卡住检测 `位移<0.02 持续 1.5s` 时放弃）。同时 `_pickTarget` 限制 `r = R*(0.35+0.45*rand)` 使目标距离 ≤ 0.8R，并优先选近竹（按距离加权）。觅食分支 `this._timer = 2` 同样改为按距离。

**rabbit-3 approach**: 在 BioEntityMesh 增加 anatomyType 分派：`const ctrl = this.anatomyType === "SALTATORIAL" ? SaltatorialLocomotionController : FelineLocomotionController;` 新建 `frontend/js/bio/SaltatorialLocomotionController.js`：后肢骨（hip/knee/ankle/toe）做"蓄-蹬-收"三段，前肢（shoulder/elbow/wrist）在腾空期前伸、落地期支撑；脊柱骨做 S 形屈伸（相位滞后 0.15）；新增耳骨驱动：`earBone.rotation.x = -0.15 + 0.5*alert`，alert 由 rabbit 传入（虎近/觅食时耳前竖，安歇时耳后压）；尾骨微摆。保持 Feline 分支不变以保护虎。

**rabbit-4 approach**: 把 `inkCoatMaterial` 从 MeshBasicMaterial 换成 `THREE.MeshLambertMaterial`（或保留 Basic 但注入雾与光照）：最小改动是在 fragment 里把假光照权重从 `.9 + .1*smoothstep` 提到 `.72 + .28*...` 并接入场景主光方向 uniform `uLightDir`（与 environment 的日照一致），同时 `fog: true` 并在 onBeforeCompile 里 `#include <fog_pars_fragment>` + 在 `#include <dithering_fragment>` 后 `#include <fog_fragment>`，用 `THREE.UniformsLib.fog` 合并 uniforms（`Object.assign(shader.uniforms, THREE.UniformsLib.fog)`）+ `m.fog = true`。描边材质保持 fog:false 以免线被雾吃掉？不，描边也应融雾，但可降权。

Careful: MeshBasicMaterial does support fog if `fog: true` and the shader includes fog chunks — three.js automatically injects fog into basic material when `material.fog = true` and scene.fog exists. Actually yes: MeshBasicMaterial has fog support built in; setting `fog: false` disables it. So the fix is simply `fog: true` — but the custom `#include <map_fragment>` replacement sets `diffuseColor.rgb = col * diffuse;` and fog is applied later in `<fog_fragment>` which is included by default in the basic fragment shader. So just flipping `fog: false` → `fog: true` works. 

But wait — the ink look wants paper-white to blend with mist. Enabling fog will make distant rabbit fade into mist — good for 融景. And for the flat lighting, add a stronger directional term. Good.

**rabbit-5 approach**: 耳几何升级：`SphereGeometry(1, 24, 20)` 或改用自定义参数化耳廓（沿 t 的截面为扁椭圆 + 内凹）；新增内耳面：复制几何、沿法线内缩 0.004、只保留 t∈[0.25,0.9] 且 |x|<0.55 的顶点，赋 `INK.flesh` 材质（半透明、`side: DoubleSide`），形成"耳窝"；耳缘加 1 圈薄壁（extrude 0.003）让逆光时耳缘透粉。同时耳根加一小段"耳基"过渡球避免与头骨穿插。

**rabbit-6 approach**: 删除 rabbit.js 顶部 CREAM/PINK/DARK 死常量，改为从 rabbitInk 导出 `export const RABBIT_PALETTE = { paper, flesh, nose, ink, eyeHighlight }` 单一真源；rabbitInk 里把 `INK.flesh` 用于耳内、`INK.nose` 用于鼻、新增 `eyeGloss` 高光点；腹面从 `mix(col, paper, ...*.85)` 改为保留一条淡墨腹线：`float bellyLine = smoothstep(.02,.12, abs(n.y+.35)) ...` 实际做法：在 `smoothstep(-.1,-.6,n.y)` 之前插入 `col = mix(col, uWash, smoothstep(.86,.99, 1.0-abs(n.y+0.28)) * .35);` 形成胸腹交界的淡墨线。并给绒尾加 `uWash` 底 + 边缘留白，与体白拉开。

Hmm, the belly line formula: I want a line where n.y ≈ -0.28 (the transition between belly white and flank). Use `float bellyEdge = 1.0 - smoothstep(0.0, 0.10, abs(n.y + 0.28));` then `col = mix(col, uWash, bellyEdge * .3);`. That's clean. Good.

**rabbit-7 approach**: 在 update 的 tigerNear 分支加入分级应激：`d<2.0 → FROZEN`（僵直、耳后压、呼吸加快 `entity.setBehaviorState("FROZEN")` + 躯干缩放 1.02 呼吸）；`2.0≤d<5.0 → ALERT`（耳前竖、高频回头、后肢原地跺脚 thump：`_thumpT` 触发 3 连击，每次 group.position.y -= 0.01 并给 camera 一个微弱震动/地面涟漪）；虎持续贴近 >6s 或快速逼近（`tigerSpeed > 1.2` 且 d<3）→ `FLEE`：连续 3 次大跳远离虎（复用 _hop 曲线，高度 ×1.6，速度 ×1.8），逃到 home 半径外再转 FROZEN。母性：虎（女儿）在 1.5m 内静止 >3s → 母亲走近至 0.8m 并"舔崽"（头骨低俯 + 小幅左右摆），触发 dialog。同时 `this.home` 从 config 读取 `config.rabbit?.home ?? new Vector3(-1,0,4)`，并用 `streamQuery` 校验不在水里。

Also 安歇姿态：resting 时蜷卧（后肢收拢、body y -0.03、耳后压）。Could fold into rabbit-7.

Now risk & rollback for each.

Let me also double check quote for rabbit-7: `// 虎近身 5m 内：母亲察觉动静，停下等候（不逃、不再起跳）` — yes exists in update.

And rabbit-2 quote: `this._timer = 3.5 + Math.random() * 2;` — exists. Good.

Let me double-check the average speed math for rabbit-2 to state it credibly:
- gaitCyc advance: `(speed / 0.45) * dt * max(moving,0.01)` → cycles/sec = speed/0.45 = 0.7/0.45 = 1.556 Hz.
- v = speed * push * moving; displacement per second = v*4 = 2.8*push*moving.
- mean of max(0,sin(2πc)) over cycle = 1/π ≈ 0.3183.
- mean speed = 2.8 * 0.3183 ≈ 0.891 m/s.
- WALK timer 3.5–5.5 s → mean travel 3.1–4.9 m.
- Target distance: bamboo within R=6 of home, target offset ±0.6 → distance from current pos can be up to ~12m (if rabbit is on opposite side). Typical 3–9m.
→ 大部分跳转会超时中断。Also note: when timer expires mid-hop, state→IDLE, then 1.5–4s later a NEW target is picked → 兔子看起来"跳两下就停、换个方向再跳两下"，永远到不了竹子；觅食分支 `this._timer = 2` 更短，几乎不可能走到笋旁（0.62m 判定）。That's a strong, verifiable claim. 

Also the forage branch sets `this._timer = 2` every frame while walking (`this.state = "WALK"; this._timer = 2;`) — actually it re-sets timer each frame, so forage walking never times out (timer reset to 2 each frame, and `fg.walk > 45` gives up). OK so forage is fine-ish. But the general roam is broken. Good — I'll focus on roam.

Wait, but in the forage branch it sets `this._timer = 2` each frame, so the WALK timeout check `this._timer <= 0` never triggers. Right. So the bug is specifically in the roam WALK. Good, precise.

Hmm, but also: after arriving, `this._timer = 1.5 + Math.random()*2.5` for IDLE. Fine.

Now also note: `arrived` check uses `< 0.45` but the target for bamboo is `b.x + (rand-0.5)*1.2` — the rabbit aims at a point up to 0.85m from the bamboo, and the forage check needs 0.62m. Fine.

One more: the displacement uses `this.group.rotation.y` (smoothed) rather than `_heading`, so during turns the path curves — mention in rabbit-1 or a separate note. I'll fold into rabbit-1's approach (用 heading 驱动位移方向 + 转弯时减速).

Now write the JSON. Keep it dense but readable. Chinese.

Priority: 1 = 最高.
- rabbit-2 (环游失效): priority 1
- rabbit-1 (腾跃曲线): priority 1
- rabbit-3 (Feline 驱动兔): priority 1 or 2 → 2 (risk shared file)
- rabbit-4 (fog/光照): priority 2
- rabbit-5 (耳几何): priority 2
- rabbit-6 (配色真源): priority 3
- rabbit-7 (应激/母性): priority 2

first_generation: rabbit-2.

Let me write it out.

For evidence file paths: "frontend/js/rabbit.js", "frontend/js/bio/BioEntityMesh.js", "frontend/js/rabbitInk.js".

Write JSON now, no markdown fences.