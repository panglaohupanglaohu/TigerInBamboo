The user wants a JSON with issues. I need to quote real code from the provided source. Let me pick quotes carefully (≤160 chars, verbatim).

Available code: environment.js lines 1-330 (partial, cut off mid-shader). I should quote from what's given.

Candidate issues:

1. model: 地形 PlaneGeometry 150x150 段，RADIUS 58 → 分辨率 116/150 ≈ 0.77m/格，涧床下切细节被抹平；且地面是单一平面，无远景山峦剪影（屏风式层叠远山缺失）。Evidence: `const RADIUS = 58, SEG = 150;` and `const geo = new THREE.PlaneGeometry(RADIUS * 2, RADIUS * 2, SEG, SEG);`

2. model: streamQuery 线性扫描 240 采样点，O(N) per call，groundHeight 每顶点调用两次 streamQuery（一次在 groundHeight，一次在 _buildGround 里又调一次）→ 构建耗时；且最近点用采样点而非解析投影，导致河谷宽度/高程在采样间跳变（阶梯感）。Evidence: `for (let i = 0; i < STREAM_SAMPLES.length; i++) {` or `const q = streamQuery(x, z);` in _buildGround.

Actually a better model issue: 溪涧 ribbon 只有水面，没有涧底/岸石过渡几何，水与地形之间是硬边（depthWrite:false + DoubleSide 导致水下地形与水面排序问题）。Hmm.

3. material: 水面 ShaderMaterial 是纯自绘 shader，没有 envMap/反射探针，uSkyRef 是常量 vec3，不随视角/法线变化 → 水面缺乏真实反射；且 depthWrite:false 与 transparent 导致水面与雪壳/竹子的透明排序问题。Evidence: `uSkyRef: { value: new THREE.Color(0.91, 0.86, 0.72) }, // 水面映出的天色` or `transparent: true,\n        depthWrite: false,`.

4. material: 地面 MeshStandardMaterial roughness 0.95 全场景一致，雪面应低粗糙+高 specular sparkle（雪晶闪烁），湿土应低粗糙。Evidence: `const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });`

5. color: 顶点色 snow/snowShade/wet 三色，涧边湿土只有一档硬切换 `if (q.d < q.halfW + 0.4) { c.copy(wet); }` → 硬边界，无过渡带、无水线浸润渐变、无苔痕/卵石色。Evidence: `if (q.d < q.halfW + 0.4) {\n          c.copy(wet);` — need verbatim. The code:
```
      if (q.d < q.halfW + 0.4) {
        c.copy(wet);
      } else {
```
Quote: `if (q.d < q.halfW + 0.4) { c.copy(wet); } else {` — not verbatim (it's multi-line). I can quote a single line: `if (q.d < q.halfW + 0.4) {` — that's verbatim as a line. Good, ≤160 chars.

6. motion: 水面 UV 滚动速度 v = Q/(hw*1.6) clamp 0.5~2.6，但顶点 shader 里 aSpeed 只传给 varying，fragment 里…（看不到用法，但可推断）。Better motion issue: 雪落 _buildSnowfall 未见；但 snowCrust 是静态烘焙，无积雪随时间累积/滑落。Evidence from snowCrust: `const y0 = H * (0.55 + rand() * 0.2); // 自顶往下 55~75% 起覆，每石不同`.

Motion issue candidates:
- 水面 UV: `uvs[li * 2 + 1] = t * 40;` 固定 40 次重复，与 ribbon 实际长度无关 → 不同段长度不同但 UV 密度一致，导致窄处/长段流速视觉不一致；且 vSpeed 与 UV 缩放不匹配。
- 水面只有 UV 平流，无顶点位移波（vertexShader 里 position 未做任何扰动）→ 水面是完全平的几何，只有法线/颜色在动，近看无起伏、无涟漪几何、无岸线泡沫。Evidence: `vec4 wp = modelMatrix * vec4(position, 1.0);` in vertexShader — 说明 position 未被扰动。Good, verbatim.
- 涟漪池只有 8 个 uFootRipples，且 `_footRippleIdx` 轮转 → 快速行走时涟漪被覆盖。Evidence: `this._footRippleIdx = 0;` weak. Better: `uFootRipples: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)) },` — 8 个槽位，w=年龄，若生命周期长于 8 步会突跳。

7. motion: 雾 FogExp2 密度 0.008 + mist*0.02 静态，无随风/随时间的雾浓度呼吸；且 fog 与背景同色导致远景完全消失（无远山层次）。Evidence: `this.scene.fog = new THREE.FogExp2(paper, 0.008 + mist * 0.02);`

8. model: 山石 taihuGeometry 用 IcosahedronGeometry(1,3) 位移，所有石头共享同一套频率参数（seed 只作相位偏移），导致石形家族相似、缺乏尺度差异（无 LOD、无大小分布）。Evidence: `let geo = BufferGeometryUtils.mergeVertices(new THREE.IcosahedronGeometry(1, 3));`

9. material: 雪壳 snowCrust 用 MeshStandardMaterial? 看不到材质。但 snowCrust 只沿法线抬 0.035，无厚度、无边缘羽化 → 雪壳像贴纸，边界是硬三角面锯齿。Evidence: `verts[i * 3 + 1] += nors[i * 3 + 1] * 0.035;`

10. color: 太湖石顶点色 dark 0x4a3b2a / light 0xe8ddca 顶深底浅，但物理上应底湿深、顶干浅（水线附近苔绿）。Evidence: `const dark = new THREE.Color(0x4a3b2a);   // 顶：岩石坚硬处色深` — 依据：真实溪石近水处潮湿色深、附苔藓绿，顶部干燥色浅灰白。这是 color 维度的好点。

Let me pick 6 issues covering model, material, color, motion (and maybe skeleton/habit not needed).

Final list:

1. environment-1 (model): 地形分辨率不足 + 无远山层叠。Evidence `_buildGround` `const RADIUS = 58, SEG = 150;`
2. environment-2 (model): streamQuery 最近点采样阶梯 + O(240) 线性扫描（性能与几何连续性）。Evidence `for (let i = 0; i < STREAM_SAMPLES.length; i++) {` in streamQuery.
3. environment-3 (material): 地面单一 roughness 0.95，雪无晶光、湿土无低粗糙。Evidence `const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });`
4. environment-4 (material): 水面 uSkyRef 常量、无环境反射/无深度衰减（水色不因深浅变化），depthWrite:false 排序。Evidence `uSkyRef: { value: new THREE.Color(0.91, 0.86, 0.72) }, // 水面映出的天色`
5. environment-5 (color): 涧边湿土硬切换单色，无水线渐变/苔痕。Evidence `if (q.d < q.halfW + 0.4) {`
6. environment-6 (color): 太湖石顶点色顶深底浅与真实湿度分布相反。Evidence `const dark = new THREE.Color(0x4a3b2a);   // 顶：岩石坚硬处色深`
7. environment-7 (motion): 水面顶点无位移，纯 UV 平流，无几何波/岸线泡沫。Evidence `vec4 wp = modelMatrix * vec4(position, 1.0);`
8. environment-8 (motion): 雪壳静态烘焙，无累积/滑落；或 雾静态。Maybe include snow crust motion: 雪壳 y0 固定，无随时间增厚。Evidence `const y0 = H * (0.55 + rand() * 0.2); // 自顶往下 55~75% 起覆，每石不同`

That's 8; limit 4~7. Pick 7: drop one. I'll keep 7: 1,2,3,4,5,6,7 and maybe swap 6 for 8? Color dimension needs ≥1 — issue 5 covers color. Let me include 7 issues: model x2, material x2, color x1, motion x2. So drop issue 6 (rock vertex color) or keep and drop one model. I'll do:

- env-1 model: 地形分辨率/远山
- env-2 model: streamQuery 阶梯+性能
- env-3 material: 地面 roughness 单一
- env-4 material: 水面无反射/无深度色
- env-5 color: 湿土硬边 + 石色反向（合并？不行，evidence 要单一）。Keep color: 湿土硬切换。
- env-6 motion: 水面无顶点位移
- env-7 motion: 雪壳静态/雾静态 → 选雪壳（snowCrust）motion：积雪无时间演化。

Actually maybe better to include rock color as color issue since it's a nice art-direction point, and drop env-2 (streamQuery) — but streamQuery is a strong technical point. Hmm, 7 max. Let me do 7 with: model(1), model(2), material(3), material(4), color(5), color(6=rock color), motion(7=water vertex). And mention snow crust within motion 7? No, keep separate concerns. I'll go with 7 as listed: env-1..env-7 where env-6 = rock vertex color, env-7 = water vertex displacement. Then snow crust static is left out — fine, or I could make env-7 about water and add snow as env-... no, 7 max.

Hmm, but motion dimension: only one issue (water vertex). That's fine (≥1). But snow crust static is a good motion point too. Let me reconsider: drop env-2 (streamQuery perf) and include snow crust? streamQuery阶梯 affects geometry quality visibly (河谷宽度阶梯). I think perf/continuity is valuable. I'll keep 7 and choose:

1. model — 地形 SEG 不足 + 无远山剪影
2. model — streamQuery 采样阶梯 & O(N)
3. material — 地面 roughness 0.95 单一
4. material — 水面 uSkyRef 常量无反射/无深浅色
5. color — 湿土硬边单色
6. color — 石色顶深底浅反向
7. motion — 水面顶点零位移（纯 UV 平流）

Good. first_generation: env-7 (水面顶点位移) — 最高视觉收益/最低风险，或 env-5。I'd say env-7: 水面是画面主体，几何波+岸线泡沫立刻可见；风险低（只改 vertexShader + 少量 uniform）。Actually env-5 (湿土渐变) is also cheap and very visible. I'll pick env-7 with reasoning, mention env-5 as quick win.

Now write concrete approaches with code-level detail.

Details:

env-1: `_buildGround`: RADIUS 58, SEG 150 → 0.773 m/quad. 涧床下切 range = halfW*0.9+2.2 ≈ 3m，跨不到 4 个 quad → 河床 U 形被抹平成折线，水线出现锯齿。改法：改为径向/双密度网格：以 streamCurve 为中心生成贴涧条带（沿 t 240 段 × 横向 24 段，横向按 halfW 参数化），外围保留 PlaneGeometry 但 SEG 提到 220 并用 LOD 分层（内圈 0.35m，外圈 1.5m）；或至少 SEG=260 并把 groundHeight 的河床项改为解析 smoothstep。另加 3 层远山：用 3 个 RingGeometry/自定义 silhouette mesh，按 fog 浓度分层着色（雪舟屏风式层叠）。

env-2: streamQuery 线性 240 扫描；且 best 索引量化到 1/240 弧长（约 0.4m），elev/halfW 在采样点间跳变 → 河谷牵引力场出现台阶，地面出现环状等高线。改法：预建 uniform 弧长 LUT + 二分/局部窗口搜索（用上一点索引做局部搜索 ±6），并对 elev/halfW 做 Catmull-Rom 或三次插值而非取单点；把 streamQuery 结果缓存到 Float32Array 网格（build 时一次性算 151×151），groundHeight 用双线性采样。

env-3: 地面材质单一 roughness 0.95 metalness 0，雪在真实光照下应有低粗糙的镜面闪点（雪晶）与湿土的低粗糙高光。改法：onBeforeCompile 注入：用第二套 attribute aWet（0~1，由 streamQuery 距离算）驱动 roughness = mix(0.35, 0.92, aWet) 与 specular；叠加基于世界坐标 hash 的 sparkle（法线扰动 + pow(NdotH, 200) 闪点），随视角变化闪烁。

env-4: uSkyRef 常量，水面无真实反射；水色不随深度变化（浅处应透底见卵石、深处偏青）。改法：加 uDepthMap（把 groundHeight 烘到 256² RenderTarget 或直接在 shader 里用解析 streamQuery 近似）→ 用 alpha = exp(-depth*k) 混合涧底颜色；反射用 cube camera 或简化为 sky gradient function（按 reflectDir.y 插值 paper→skyFill 色）+ 菲涅尔 pow(1-dot(N,V),5)；把 uSkyRef 改为随 Interactive Engine 昼夜写入。

env-5: `if (q.d < q.halfW + 0.4) { c.copy(wet); }` 硬切换，且 wet 单色 0x8d8878。改法：三段渐变 wet(0x6f6a58) → 浸润带(0x9a9382) → 雪，用 smoothstep(q.d, halfW+0.4, halfW+2.6)；在浸润带内加噪声斑驳（vnoise）与苔绿 0x5d6b46 斑块（沿水流上游侧偏多）；水线附近加 0.15m 宽的白色泡沫带（与 env-7 的岸线泡沫呼应）。

env-6: dark 顶深 / light 底浅，与真实相反：近水段潮湿色深、附苔；顶部干燥受雪覆盖色浅。改法：把顶点色改为按"世界高度相对水面"计算：hRel = worldY - waterLevelAt(x,z)；hRel<0.3 → 湿深 0x3a3226 + 苔 0x55603c 混入；hRel>1.2 → 干浅 0xd8d2c6；中间过渡。需要把石头摆放到世界坐标后再算（在 _buildRocks 里 translate 之后调用 recolorByWater(geo, worldPos)）。

env-7: vertexShader 里 `vec4 wp = modelMatrix * vec4(position, 1.0);` position 未扰动 → 水面是完全平的镜面，只有 fragment 的假法线在动；近景看水像贴纸，无起伏、无迎光波峰、无岸线泡沫。改法：在 vertexShader 加 Gerstner/多向正弦位移：y += sum(A_i * sin(dot(dir_i, xz)*k_i + uTime*w_i))，A 随 vSpeed 缩放（急流处振幅大）；把位移后的法线用解析导数传给 fragment（替代常量法线）；在 vUv.x 接近 0/1（岸线）处用 smoothstep 生成白色泡沫带并叠加 vnoise 破碎；同时把 uvs 的 `t * 40` 改为按实际弧长累积（避免各段 UV 密度不一致导致流速视觉错乱）。

Also note: `uvs[li * 2 + 1] = t * 40;` — 40 repeats over ~92m curve → 2.3m per repeat, fine actually. But ribbon segment lengths vary; t is uniform in arc-length param (getPointAt is arc-length uniform) so it's OK. I'll mention it lightly.

Risk & rollback for each.

Priority: 1 = high. Let me assign: env-7 p1, env-5 p1, env-3 p2, env-4 p2, env-1 p2, env-2 p3, env-6 p3.

Write JSON. Keep quotes verbatim.

Check quote for env-1: `const RADIUS = 58, SEG = 150;` — verbatim yes.
env-2: `for (let i = 0; i < STREAM_SAMPLES.length; i++) {` — verbatim yes.
env-3: `const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });` — verbatim yes (length ~97).
env-4: `uSkyRef: { value: new THREE.Color(0.91, 0.86, 0.72) }, // 水面映出的天色` — verbatim yes.
env-5: `if (q.d < q.halfW + 0.4) {` — verbatim line yes. Maybe add next line context: I'll quote `if (q.d < q.halfW + 0.4) {\n        c.copy(wet);` — risky with whitespace. Use single line plus mention. Actually I can quote: `if (q.d < q.halfW + 0.4) {` and it's fine.
env-6: `const dark = new THREE.Color(0x4a3b2a);   // 顶：岩石坚硬处色深` — verbatim yes (with 3 spaces).
env-7: `vec4 wp = modelMatrix * vec4(position, 1.0);` — verbatim yes.

File path: frontend/js/environment.js.

Write it.