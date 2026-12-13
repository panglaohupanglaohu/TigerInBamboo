Let me analyze the source code and find issues across dimensions: model, material, color, skeleton, motion, habit.

Key observations:

1. **model**: `buildGoldenPheasant` — the cape is built as a parametric surface but... Let me look at what's available. The torso is a single blob sphere scaled — no legs mentioned in the visible code (legs referenced in return structure but not shown). Actually the code is truncated at line 120. I should be careful to quote only real code. Available quotes:

- `add(torso, blob(0.072, 0.082, 0.158, (x, y, z, c) => {` — torso single ellipsoid
- `const seg = (parent, r0, r1, len, fn) => { const g = new THREE.CylinderGeometry(r1, r0, len, 12, 3); g.translate(0, len / 2, 0);` — neck as cylinders
- `function fillMat() { return (_fill ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.02 })); }`
- `function featherMat() { return (_feather ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide })); }`
- `_line = new THREE.MeshBasicMaterial({ color: PAL.ink, side: THREE.BackSide, fog: true });`
- `transformed += normalize(normal) * 0.0032;`
- `const PHEASANT_PLUMAGE = {...}` with height 0.42, bodyColor 0xe02a12 etc.
- `this.group.scale.setScalar(this.sizeK);`
- `_neckKinematics` walk mode: `const tick = time * 5.5;`
- `_run`: `const flap = Math.sin(time * 22) * 0.7;`
- `_fly`: `const flap = Math.sin(time * 26) * 0.95;`
- `_idleWings() { for (const w of this.wings) w.pivot.rotation.z *= 0.85; }`
- `_walkToward`: `this.pos.y += Math.abs(Math.sin(performance.now() * 0.012)) * 0.01;`
- `_alert`: `for (const w of this.wings) w.pivot.rotation.z = w.side * (1.0 + Math.sin(time * 14) * 0.08);`
- `_escapeTarget`: `const x = this.pos.x + Math.sin(a) * 14, z = this.pos.z + Math.cos(a) * 14;`
- `_takeOff`: `dur: Math.max(this.pos.distanceTo(target) / 6.5, 1.4),`
- `_forage`: `this._peck = Math.random() < 0.55 ? 0.9 : 0;`
- `_drinking`: `this._dipTimer = 1.0;` and `this._dipLeft = 3;`
- `_pickRespawnSpot`: `const spot = randomPheasantSpot({ avoid: tigerPos, minStreamDistance: 8.0 });`
- `_carriedBy`: `this.group.rotation.set(0.5, 0, 1.25);`
- `this.headLock = this.opts?.headLock ?? 0.28;`
- `const k = Math.min(dt * 9, 1);`
- `const look = Math.sin(time * 8.0) * 0.4 * (Math.cos(time * 2.0) > 0.3 ? 1 : 0);`
- `if (this._drinkClock > cfg.drinkInterval)`
- `this._drinkClock = 6 + Math.random() * 8;`
- `this.group.rotation.y = Math.atan2(tigerPos.x - this.pos.x, tigerPos.z - this.pos.z);` in _alert — instant snap, no smoothing (teleport turn).
- `_gotoDrink`: `this.group.rotation.y = Math.atan2(-dir.x, -dir.z);` — snap turn too.
- `this.state = S.FORAGE;` after drink.
- `_fly` landing: no landing flare / no tail-down braking; `this.pos.y = ... + Math.sin(t*Math.PI)*flightArc` — symmetric parabola, no takeoff hop or landing flare.
- `_run`: `this._walkToward(dt, this.opts.walkSpeed * 2.8);` — running uses same walk cycle as forage (no distinct gait), and `this.pos.y += Math.abs(Math.sin(performance.now()*0.012))*0.01` — body bob uses wall clock not animation phase, and amplitude 0.01 is tiny; also uses performance.now() which breaks with pause/slowmo and is not synced to step phase.
- No leg animation at all! `legs` returned but never animated in bird.js — grep: bird.js never references `this.legs`. That's a big one: `_buildProcedural` stores `this.body, this.head, this.headBone, this.headGroup, this.spine, this.wings, this.tail` but not legs. So walking = sliding body with no leg movement. That's a model/motion issue. Evidence: `this.tail = built.tail;` and the fact legs isn't assigned. Quote: `this.spine = built.spine;          // 胸腔锚骨 (Spine_Chest)` — hmm, better to quote the block. Actually I can quote `this.wings = built.wings;\n    this.tail = built.tail;` and note legs missing. Let me quote: "this.headGroup = built.headGroup;  // 头部几何载体（挂在颈顶骨下）" ... Better: quote `this.spine = built.spine;          // 胸腔锚骨 (Spine_Chest)\n    this.wings = built.wings;\n    this.tail = built.tail;` — that's ≤160 chars? Let's count: roughly 130 chars. OK.

Actually the comment in GoldenPheasant.js says returns `{ group, head, headBone, headGroup, spine, wings, tail, legs, parts }` — legs exist but unused. Good evidence for motion issue: no leg IK / no step cycle → "溜冰" sliding.

2. **material**: `fillMat` roughness 0.72 metalness 0.02 — pheasant plumage is famously **structural/iridescent** (metallic-green mantle, iridescent). Also cape (ruff) is a "golden lace" that shimmers. Using MeshStandardMaterial with metalness 0.02 and no sheen/clearcoat kills iridescence. Also `featherMat` has no `transparent`/alpha, no sheen. Suggest: use MeshPhysicalMaterial with `sheen`, `iridescence` (three r152+ supports `iridescence`, `iridescenceIOR`, `sheen`, `sheenColor`), or at least per-vertex-driven emissive rim. Also the outline material is `MeshBasicMaterial` BackSide with fixed 0.0032 offset — constant world-ish offset regardless of scale/sizeK, so at distance the ink line disappears or at close-up it's too thick; also `customProgramCacheKey` returns constant string "golden-pheasant-line" — that's fine since same shader. But the outline is applied to *every* part including tiny feathers → z-fighting and heavy overdraw; and `side: THREE.BackSide` with `fog: true` but no `depthWrite` control. Also outline thickness 0.0032 in object space scaled by group scale — when sizeK small (chicks) lines vanish.

Also: `featherMat()` is defined but is it used? In the visible code, `add(parent, geo, mat = fillMat(), outline = true)` — default fillMat. Feathers likely use featherMat later. Can't confirm. I'll focus on iridescence.

3. **color**: `PHEASANT_PLUMAGE` in bird.js is dead code for the pheasant path! Look: `const built = this.opts.bodyColor != null ? buildAvianBody(params) : buildGoldenPheasant({ height: 0.42 });` — when bodyColor is null (the pheasant), it calls `buildGoldenPheasant({height:0.42})` and **ignores PHEASANT_PLUMAGE entirely**. So the whole carefully authored plumage palette (bodyColor 0xe02a12, capeColor, wingPatchColor 0x2456d8...) is dead — the actual colors come from `PAL` in GoldenPheasant.js. That's a real design flaw: two competing color sources, one dead. Also `PHEASANT_PLUMAGE.shape` (crestCount, tailLen, tailW, tailCount, legColor) never passed. Great issue for color dimension: "调色板双源、PHEASANT_PLUMAGE 全量死代码" — visible effect: 无法通过 config 调锦鸡配色；且两套色板不一致（0xe02a12 vs PAL.scarlet 0xc23a22）导致 lab 自定义鸟与锦鸡色差。

Also color: no seasonal/sex dimorphism — only male breeding plumage; females (hen) are cryptic buff. Habit dimension could include flock: "锦鸡群" but each agent is solo, no flock behavior. Actually the asset is 锦鸡群 (flock) — but there's no flocking/cohesion; each bird independently picks random forage spots. Real pheasants are social, form loose flocks, and use communal alarm calling. Also no dawn/dusk chorus.

4. **skeleton**: neck chain is `neckBase → neckLower → upperBase → neckUpper` with fixed rest rotations `neckBase.rotation.x = 0.42;` and `upperBase.rotation.x = -0.36;` — only 2 DOF in X/Y per segment, no twist, no head bone separate from neckUpper (headGroup is a geometry carrier). Also `_neckKinematics` writes `n1.rotation.x += (n1x - n1.rotation.x) * k` — but `_forage` also does `this.headGroup.rotation.x += k * 0.9` (additive on top of the kinematics which sets absolute) — mixing absolute-set and additive on the same bone causes fighting/one-frame lag. Actually `_neckKinematics` sets hg.rotation.x via lerp toward target, then `_forage` adds `k*0.9` after — order: `_neckKinematics(dt,time,"rest")` then `headGroup.rotation.x += k*0.9`. Since next frame the lerp pulls back toward target, the added value decays — creates jitter/flicker rather than a clean peck. That's a real animation bug: additive post-mutation on a bone that's being lerped absolutely → peck amplitude depends on frame rate (k = min(dt*9,1)), so at 30fps vs 144fps the peck depth differs. Good motion issue.

Also skeleton: no tail bone chain — `this.tail` is a single group rotated `this.tail.rotation.x = 0.35` in flight only; no tail spread/fan during alert display (male pheasant fans tail + erects ruff in display). And no wing articulation beyond `w.pivot.rotation.z` — single-axis flap, no elbow/wrist fold, no feather splay. Wings rotate around Z only → in flight the wings look like paddles.

5. **motion**: 
- `_walkToward` bob: `this.pos.y += Math.abs(Math.sin(performance.now() * 0.012)) * 0.01;` — uses wall clock, not gait phase; amplitude 1cm; and it's added *after* `this.pos.y = groundHeight(...)` in update? Let's check order: in update, switch runs `_forage` → `_walkToward` (adds bob to pos.y), then after switch: `if (state !== FLEE && state !== RETURN) this.pos.y = groundHeight(...)` — **the bob is overwritten every frame!** Yes! In `update`, after the switch, `this.pos.y = groundHeight(this.pos.x, this.pos.z);` resets y, discarding the `+= bob`. So the walk bob is dead code — completely invisible. Excellent catch. Evidence quote: `this.pos.y += Math.abs(Math.sin(performance.now() * 0.012)) * 0.01;` and the overwrite line `this.pos.y = groundHeight(this.pos.x, this.pos.z);`. That's a killer motion issue: 行走无起伏.

- Flight: symmetric sine arc, constant flap frequency 26 rad/s regardless of speed/phase; no takeoff crouch, no landing flare, no tail-forward braking; `dur: Math.max(dist/6.5, 1.4)` linear.
- `_run` uses `walkSpeed*2.8` with the same neck "extend" and wing flap at 22 — but pheasants when flushed run then explode into flight; here run→takeoff is instant with no hop.
- `_alert` snap turn: `this.group.rotation.y = Math.atan2(...)` instant — no head-turn-then-body-turn; birds turn head first. Also `_gotoDrink` snaps rotation.

6. **habit**:
- No flock: 锦鸡群 but agents independent; no cohesion/separation, no communal alarm.
- `_escapeTarget` always flees 14m and then PERCH — real golden pheasants prefer to run into dense cover and only fly when cornered; they roost in trees at dusk. Also `_takeOff` from ground with no running start.
- `_pickRespawnSpot` teleports the bird instantly to a random spot far away after respawn — visible pop. Actually respawn sets `this.pos.copy(this.forageSpot)` and makes visible — a hard teleport in plain sight if the player is watching. Should fade/scale-in or respawn only when off-screen/behind terrain.
- Drinking: `_drinking` — real pheasants drink by scooping water and throwing head up (like pigeons/doves, they cannot suck); the code does `headGroup.rotation.x += Math.sin(ph)*1.05` with a smooth sine — no head-up scoop-and-toss cycle, no ripples. Also `_dipLeft = 3` with `_dipTimer = 1.0` — 3 dips.
- Forage: `_peck = Math.random() < 0.55 ? 0.9 : 0;` — peck is a fixed 0.9s window with `Math.abs(Math.sin(time*14))` — 14 rad/s ≈ 2.2Hz, real ground-feeding pheasant pecks ~4-8 Hz bursts. Also no dust-bathing (沙浴) which is signature behavior, no 沙浴/理羽 preening.
- Nocturnal roost: no dusk behavior.

Let me pick 6 issues covering all 6 dimensions:

1. **model**: 躯干为单一椭球 blob，无腿部骨骼/无翼羽分层 → 剪影不像锦鸡（长尾雉形）。Evidence: `add(torso, blob(0.072, 0.082, 0.158, (x, y, z, c) => {`. Hmm, but I can't see whether legs exist later in the file (truncated). The return doc says legs included. Safer model issue: 尾羽/披肩/翼的层次 — hmm.

Alternative model issue: `feather()` 生成的羽片是 PlaneGeometry 单面片 + `featherMat` DoubleSide，无厚度、无羽轴、羽尖 taper 0.9 → 尾羽在侧光下像纸片。Evidence: `const g = new THREE.PlaneGeometry(1, 1, 2, seg);` in `feather`. That's real and safe. Combined with `taper = 0.9` default. Good model issue: 羽片为零厚度平面，尾羽/披肩边缘无羽支分离，逆光看是纸片。

Actually a stronger model issue: 所有部件共用同一 `fillMat()` 单例 + 每部件都挂 outline（`add` 默认 outline=true），导致 ~40+ 个 draw call 的 BackSide 副本，且羽片这种薄面片挂 BackSide 描边会产生自遮挡黑边。Hmm that's material/perf.

Let me settle:

- **model**: 羽片零厚度平面 + 无羽轴/羽支 → 尾羽与披肩呈"纸片感"。Evidence: `const g = new THREE.PlaneGeometry(1, 1, 2, seg);` (function `feather`). Change: 用带厚度的挤出/双面+法线偏移，或给羽片加中轴脊线（把 |u|>0.85 的顶点 y 抬起形成 V 形槽），并在 fn 里按 t 生成羽支条纹 alpha。Visible: 尾羽在斜阳下有中轴高光线，边缘不再是一条硬直线。

Hmm, but maybe better model issue: 体型比例。`height: 0.42` 全局硬编码，`root.scale.setScalar(height / 0.42)` — 归一化后所有锦鸡同尺寸，只有 sizeK 缩放；雏鸟用 sizeK 等比缩放会连尾羽比例一起缩，不符合"幼体短尾、头身比大"的异速生长。Evidence: `root.scale.setScalar(height / 0.42);` and `this.sizeK = opts.sizeK ?? 1;`. That's a good model issue: 无异速生长（allometric growth），雏鸟=缩小的成鸟。Visible: 幼鸟应有大头短尾、比例不同。

I'll use the allometric one for model since it's more "design flaw" and cites real code. Actually I could combine: model = 等比缩放 + 羽片纸片. Let me keep them separate but I only have 6 slots for 6 dimensions. Let me do:

1. model — 幼鸟等比缩放（无异速生长）+ 尾羽长度写死。Evidence: `root.scale.setScalar(height / 0.42);`
   Hmm, but is sizeK used for chicks? Comment says `this.sizeK = opts.sizeK ?? 1; // 体型系数（雏鸟 < 1；Interactive Engine 随成长推进）`. Yes. Good.

2. material — 羽色无结构色/虹彩：`MeshStandardMaterial({vertexColors:true, roughness:0.72, metalness:0.02})`，锦鸡的绿色上背与钴蓝肩斑是结构色（羽毛微结构干涉），应使用 MeshPhysicalMaterial 的 iridescence/sheen + 视角相关色偏。Evidence: `function fillMat() { return (_fill ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.02 })); }`

3. color — PHEASANT_PLUMAGE 死代码/双色板。Evidence: `const built = this.opts.bodyColor != null ? buildAvianBody(params) : buildGoldenPheasant({ height: 0.42 });`

4. skeleton — 颈链只有 2 段且 headGroup 与颈顶骨耦合；无尾羽骨链、无翼二段（肩/腕）折叠；`this.tail` 单节点。Evidence: `const upperBase = new THREE.Group(); upperBase.position.y = 0.068; upperBase.rotation.x = -0.36; neckLower.add(upperBase);` or `this.tail = built.tail;`. I'll use the tail one plus mention. Actually better evidence for "no tail chain / no wing joint": `this.wings = built.wings;\n    this.tail = built.tail;` — and in `_fly` only `this.tail.rotation.x = 0.35;`. Let me use quote from `_fly`: `this.tail.rotation.x = 0.35;` — too short alone; combine: `for (const w of this.wings) w.pivot.rotation.z = w.side * (1.5 + flap * 0.6); // 翼根为轴绕肩扑扇\n      this.tail.rotation.x = 0.35;` — that's ~110 chars. Good: 单轴扑翼 + 尾羽整体刚性旋转。

5. motion — 行走起伏被 update 覆盖（死代码）+ 无腿部步态。Evidence: `this.pos.y += Math.abs(Math.sin(performance.now() * 0.012)) * 0.01;` — and why wrong: update 末尾 `this.pos.y = groundHeight(...)` 无条件覆盖。This is the strongest. Priority 1.

6. motion/habit — 飞行抛物线对称、无起飞助跑与落地拉平。Could fold into motion. But I need habit too.

7. habit — 无群居/警报通讯/沙浴；且重生为瞬移。Evidence: `const spot = randomPheasantSpot({ avoid: tigerPos, minStreamDistance: 8.0 });` or `_peck = Math.random() < 0.55 ? 0.9 : 0;`.

I have 7 slots allowed (4-7). Let me do 7:
1. model — 异速生长缺失
2. material — 无结构色/虹彩 + 描边常量偏移
3. color — 双色板死代码
4. skeleton — 单轴翼 + 刚性尾（无尾羽链/无展示开屏）
5. motion — 行走起伏死代码 + 无腿步态（priority 1）
6. motion — 飞行/起飞/落地无相位（对称正弦、无 landing flare）— maybe merge with 5? Better to have distinct. Or make #6 habit: 惊飞逻辑（总是飞 14m 落 perch，不奔入灌丛；无群警报）
7. habit — 觅食/饮水行为学（啄食频率、饮水抬头舀水、无沙浴理羽）+ 重生瞬移

Let me do 7 issues: model(1), material(1), color(1), skeleton(1), motion(2), habit(1)... that's 7 with habit only 1. Requirement: cover each dimension at least 1. Fine. Maybe motion 1 + habit 2. Let's do:

1. model — 幼鸟等比缩放无异速生长
2. material — 无结构虹彩（MeshStandardMaterial metalness 0.02）
3. color — PHEASANT_PLUMAGE 死代码，双色板
4. skeleton — 翼单轴/尾刚性，无展示姿态骨链
5. motion — 行走起伏被覆盖 + 无腿步态（P1）
6. motion — 飞行对称正弦、无起飞/落地相位（P2）
7. habit — 无群居警报通讯 + 惊飞策略单一（P2）

Hmm, habit could also include 沙浴. I'll fold 沙浴/理羽 into #7 or make #7 about habit cluster. Let me make #7 = 群居与警报通讯缺失（"锦鸡群"名不副实），and mention 沙浴 in first_generation? No. Maybe make habit two issues and drop one motion. Let's do 7 total:

1. model
2. material
3. color
4. skeleton
5. motion (walk bob dead + no legs)
6. habit (flock/alarm missing)
7. habit (forage/drink/dust-bath ethology + teleport respawn)

And fold flight into... hmm flight is important. Let me do 7: model, material, color, skeleton, motion(walk), motion(flight), habit. That covers all. 7 issues max. OK — but then habit only 1. That's acceptable ("每个维度至少 1 条").

Actually let me reconsider: which is more valuable — a second motion issue (flight) or a second habit issue? The flight arc is very visible. The flock behavior is very visible for "锦鸡群". I'll do: model, material, color, skeleton, motion(walk+legs), motion(flight), habit(flock+alarm+forage). 7 issues. Habit one can bundle flock + 沙浴/理羽 + 瞬移重生? Too much. Keep habit focused on 群居/警报 + 惊飞策略, and mention dust-bath as part of the forage state machine extension.

Hmm, actually let me make habit = 无群居与警报通讯（含惊飞策略：总是直线飞离 14m 落 perch，而非奔入灌丛/结群）。Evidence: `_escapeTarget` `const x = this.pos.x + Math.sin(a) * 14, z = this.pos.z + Math.cos(a) * 14;`.

And I'll add the 瞬移重生 into... the habit issue's approach? Or make it a separate one and drop flight. Ugh. Let me just do 7 with: model, material, color, skeleton, motion×2, habit×1. And put respawn teleport as part of... no.

Alternative: drop the second motion (flight) and do habit×2 (flock + respawn/forage ethology). Flight issues can be mentioned in the walk motion issue? No, keep clean.

Decision: 7 issues:
1. model — 无异速生长（雏鸟=缩小的成鸟）
2. material — 羽色无结构色/虹彩，描边厚度写死
3. color — PHEASANT_PLUMAGE 死代码，双色板冲突
4. skeleton — 翼单轴、尾刚性单节点，无展示（开屏/立披肩）骨链
5. motion — 行走体起伏被 update 覆盖成死代码 + 腿完全不动（P1）
6. motion — 飞行：对称正弦弧、无起飞下蹲/落地拉平/尾羽制动（P2）
7. habit — 无群居与警报通讯，惊飞策略单一（P2）

Good. Now write concrete changes.

**Issue 1 (model)**: 
- file: frontend/js/bio/GoldenPheasant.js, function buildGoldenPheasant
- approach: 增加 `ageK`/`growth` 参数（0=雏,1=成），对尾羽长度、冠羽、披肩半径做非线性异速缩放：`tailLen = lerp(0.35, 1.0, pow(ageK, 1.6))`，头身比 `headScale = lerp(1.35, 1.0, ageK)`，并在 bird.js `_buildProcedural` 传入 `this.opts.ageK ?? this.sizeK`；`root.scale.setScalar(height/0.42)` 改为只缩整体，肢体比例由 ageK 驱动。
- visible: 幼鸟圆头短尾、披肩未张开；随成长尾羽快速拉长，出现"抽条"感。

**Issue 2 (material)**:
- fillMat → MeshPhysicalMaterial: `roughness: 0.55, metalness: 0.0, sheen: 0.6, sheenRoughness: 0.35, sheenColor: 0xffd9a0, iridescence: 0.55, iridescenceIOR: 1.6, iridescenceThicknessRange: [120, 420]`；并给上背翠绿/肩斑钴蓝区域用单独材质实例（vertexColors 无法驱动 iridescence 强度 → 用第二张 mask 贴图或按区域拆 mesh）。
- 描边：`transformed += normalize(normal) * 0.0032;` 改为按屏幕空间恒定宽度：在 vertexShader 里 `float d = -(modelViewMatrix * vec4(transformed,1.0)).z; transformed += normalize(normal) * 0.0032 * clamp(d*0.12, 0.6, 3.0);` 或至少乘 `length(modelMatrix[0].xyz)` 抵消 sizeK。
- visible: 转动视角时上背翠绿泛出金属绿→铜红的结构色偏移；远景墨线不再糊成一团/近景不炸开。

Risk: MeshPhysicalMaterial + iridescence 在低端机 shader 编译开销；回滚点：保留 fillMat 开关 `USE_PHYS`。

**Issue 3 (color)**:
- bird.js `_buildProcedural`: `buildGoldenPheasant({ height: 0.42 })` 丢弃 PHEASANT_PLUMAGE。改：`buildGoldenPheasant({ height: 0.42, palette: PHEASANT_PLUMAGE })`，GoldenPheasant.js 里 `const PAL = {...}` 改为 `function makePal(p){ return p ? {...defaults, ...mapFrom(p)} : DEFAULT_PAL; }`，把 bodyColor/capeColor/wingPatchColor/backColor/tailBaseColor 映射进 PAL；同时删掉 bird.js 里未被使用的 `shape` 或真正传给 crestCount/tailCount。
- 另：色板与 PAL 不一致（0xe02a12 vs 0xc23a22；0x2456d8 vs 0x2f4f96）→ 统一为工笔矿物色基准，PHEASANT_PLUMAGE 作为可覆盖层。
- visible: 改 config 一处即可整群换羽色（如换成白鹇/血雉配色），且锦鸡本体颜色与 lab 鸟统一在同一色板体系。

**Issue 4 (skeleton)**:
- 现状：`w.pivot.rotation.z` 单轴；`this.tail.rotation.x = 0.35` 单节点刚性。
- 改：GoldenPheasant.js 返回 `wingJoints: [{shoulder, elbow, wrist}, ...]` 与 `tailFeathers: [Mesh...]`（每片尾羽独立 Group 挂在 tail 下，带各自 pivot）；bird.js 增加 `_wingKinematics(mode, time)`：扑翼相位 φ，肩 `z = base + A*sin(φ)`，肘 `z = -0.5*A2*max(0,sin(φ-0.6))`（下扑时展、上抬时折），腕羽扇开 `spread = clamp(-sin(φ),0,1)`；尾羽在 ALERT/DISPLAY 时 `fanAngle` 展开成扇、在落地/飞行时收拢并上翘制动。
- 增加 DISPLAY 状态（雄鸟展示：披肩立起成扇 + 尾羽半开 + 抖动）。
- visible: 飞行时翅膀有"折腕"回羽，不再是两块桨板；警觉时尾羽微微张开呈扇、披肩竖起。

**Issue 5 (motion, P1)**:
- 证据：`_walkToward` 里 `this.pos.y += Math.abs(Math.sin(performance.now() * 0.012)) * 0.01;`，而 `update` 末尾 `this.pos.y = groundHeight(this.pos.x, this.pos.z);` 无条件覆盖 → 起伏永远看不见。
- 改：把体起伏从 pos.y 移到骨骼层：`this.body.position.y = baseY + bob`（body 是 built.group.children[0]，即 root/torso 载体），并用**步态相位**而非 performance.now()：`this._gait += speed*dt*strideFreq`，`bob = |sin(gait)|*0.012`，同时左右滚转 `roll = sin(gait)*0.05`、偏航微摆。并驱动腿：`legs[i].hip.rotation.x = sin(gait + phase_i)*0.5`，膝 `= max(0, -cos(...))*0.6`，对角步态相位差 π（左前-右后同相）。落地脚 IK：脚 Y 用 groundHeight 采样做贴地。
- 需要 `_buildProcedural` 保存 `this.legs = built.legs;`（当前未保存 → 腿完全静止）。
- visible: 锦鸡走路时身体一颠一颠、头颈前后顿挫与脚步同步，双腿交替迈步不再"贴地滑行"。

**Issue 6 (motion, flight)**:
- 证据：`this.pos.y = THREE.MathUtils.lerp(f.from.y, f.to.y, t) + Math.sin(t * Math.PI) * this.opts.flightArc;` 与 `const flap = Math.sin(time * 26) * 0.95;`
- 问题：对称正弦 → 起飞瞬间无下蹲蓄力、落地无拉平（flare）与尾羽制动；扑翼频率恒定 26 rad/s 与速度/相位无关，且用全局 time 导致每只鸟同相位（同屏整齐划一像机械）。
- 改：三段式飞行状态机 TAKEOFF(0.25s 下蹲+第一次大下扑，y 用 easeOut)/CRUISE(扑翼 5-8Hz，占空比不对称：下扑快上抬慢，`φ` 用非对称波形 `sin` 经 `pow` 整形)/LANDING(最后 25% 抬尾、张尾、翼展平减速，y 用 easeIn 并加 +0.15 的 flare 高度)；扑翼相位加个体偏移 `this._flapPhase = Math.random()*Math.PI*2`，频率随爬升率变化；起飞前加 2-3 次原地助跑跳。
- visible: 惊飞时先看到一次明显的下蹲+大力下扑离地，空中翅膀有快下慢上的节奏，落地前尾巴张开上翘、身体抬头减速触地。

**Issue 7 (habit)**:
- 证据：`_escapeTarget` 里 `const x = this.pos.x + Math.sin(a) * 14, z = this.pos.z + Math.cos(a) * 14;` 以及 `_run` 后总是 `_takeOff(..., S.FLEE)`。
- 问题：锦鸡是群居雉类，受惊先发出 alarm call 并集群奔入密灌，只有被逼近才爆发性起飞；现在每只独立、直线飞 14m 落 perch，且同屏多只会同时同向飞（因为 `_escapeTarget` 只避开河床，不避开同伴）。
- 改：
  a) 引入 `FlockBus`（挂在 config 或 scene.userData）：任一鸟进入 RUN 时广播 alarm，半径 12m 内同伴进入 ALERT/RUN 并朝向威胁的**反**方向（扩散角 ±40°），实现"波浪式扩散"；
  b) `_escapeTarget` 增加候选评分：偏好 `coverDensity(x,z)`（用现有植被/岩石噪声）高的点，距离 6-10m 而非固定 14m；只有 tigerDist < fleeDistance*0.5 才起飞；
  c) 起飞前 0.3s 播放 alarm 姿态（颈羽张、尾张）+ 可选 WebAudio 警报声；
  d) 增加沙浴/理羽：FORAGE 中低概率进入 DUSTBATH（卧地扇翅刨土，粒子）与 PREEN（尾尾腺 uropygial 梳理），让静置期不空转。
- visible: 一只被发现，整群先后炸开成波浪状向不同方向奔入灌丛，不再齐刷刷同向飞走；平时能看到低头刨沙、梳理尾羽的小动作。

Now first_generation: issue pheasant-5 (walk bob + legs) — 最高视觉收益/最低风险，且是纯 bug（死代码），修完立刻"活"。

Let me double check quotes exist verbatim.

1. `root.scale.setScalar(height / 0.42);` — yes: "root.scale.setScalar(height / 0.42);" ✓
2. `function fillMat() { return (_fill ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness:0.02 })); }` — actual: `function fillMat() { return (_fill ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.02 })); }` ✓ (note space after comma). Length ~135. ✓
3. `const built = this.opts.bodyColor != null ? buildAvianBody(params) : buildGoldenPheasant({ height: 0.42 });` ✓ ~105 chars.
4. `for (const w of this.wings) w.pivot.rotation.z = w.side * (1.5 + flap * 0.6); // 翼根为轴绕肩扑扇` — in `_fly`. ✓ ~95 chars. Maybe add `this.tail.rotation.x = 0.35;` on next line. Combined with newline: total ~120. I'll include both with "\n      ".
5. `this.pos.y += Math.abs(Math.sin(performance.now() * 0.012)) * 0.01;` ✓
6. `this.pos.y = THREE.MathUtils.lerp(f.from.y, f.to.y, t) + Math.sin(t * Math.PI) * this.opts.flightArc;` ✓ ~100.
7. `const x = this.pos.x + Math.sin(a) * 14, z = this.pos.z + Math.cos(a) * 14;` ✓

Also for issue 5 I want to mention `this.pos.y = groundHeight(this.pos.x, this.pos.z);` — I can reference it in why_wrong without quoting (quote field is single). Fine.

File paths: frontend/js/bird.js, frontend/js/bio/GoldenPheasant.js.

Now write JSON. Keep it dense but readable. Chinese.

Priority: 1 = 最高.

Let me write it out.