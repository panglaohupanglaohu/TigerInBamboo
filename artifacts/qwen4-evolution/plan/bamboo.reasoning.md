Let me analyze the bamboo.js source code and find real issues with evidence quotes.

Dimensions to cover: model, material, color, motion, habit (and skeleton allowed).

Let me identify issues:

1. **model**: 竹竿是单一 Box 刚体 + 整根刚性 group 旋转 —— 竹节间无弯曲，整根竹像"刚性木棍"绕底部铰链旋转，而真实竹子是分段弯曲（bamboo culm bends with curvature concentrated at nodes）。Evidence: `body.addShape(new CANNON.Box(new CANNON.Vec3(radius, height / 2, radius)));` 或 syncFromPhysics 只同步整体位姿。Goal: 引入分段弯曲（骨骼/顶点着色器弯曲），让竹竿呈悬链状弯曲。Change: 用 vertex shader 或分段 group（每节一个子 group，累积角度）实现弯曲；或至少用 morph/程序化弯曲：在 syncFromPhysics 中根据角速度对 stalk 施加弯曲。

Actually a simpler implementable approach: 把 stalk 拆成 K 段（如 4 段）子 mesh，每段绕上一段顶端旋转，累积曲率 = 倾角 * 分布函数（竹节处曲率大）。或者用 onBeforeCompile 注入 shader 弯曲。

2. **material**: 竹叶是 PlaneGeometry + MeshStandardMaterial transparent opacity 0.95，无 alphaMap/贴图，是纯色矩形叶片 —— 看起来像绿色纸条；且 transparent:true 造成排序问题（叶片互相穿插时深度排序错误、闪烁）。Evidence: `const leafGeoProto = new THREE.PlaneGeometry(1.05, 0.15);` 和 leafMaterial 的 `transparent: true, opacity: 0.95`。Goal: 用带 alpha 的叶片形状（程序化 canvas 生成叶形 alphaMap 或直接用自定义叶片几何：纺锤形/披针形），关闭 transparent 用 alphaTest。

3. **color**: 竹竿颜色 HSL(0.33±0.03, 0.38, 0.32±0.08) —— 全竹一个色，无竹节处的白粉/蜡质、无基部老化发黄、无向阳面差异；且竹竿 roughness 0.7 均匀，缺少竹子的光泽（竹子表面有蜡质高光）。另外所有竹共用同一 `_bambooMat`，vertexColors 但每株只有一个 green，节间无渐变。Evidence: `const green = new THREE.Color().setHSL(0.33 + rand() * 0.03, 0.38, 0.32 + rand() * 0.08);`。Goal: 竹竿纵向渐变（基部黄褐老化、上部青翠）+ 节上白霜环 + 竹青蜡质高光（roughness 沿高度变化）。

4. **motion**: 风摆是单一正弦 `Math.sin(this.time * 1.1 + b.phase)`，全场所有竹同频（1.1 rad/s），只有相位差 —— 没有空间行波（阵风沿风向传播），看起来像"整齐摇摆的假发"。真实竹林有阵风前沿传播、竹丛内遮蔽、频率随竹高变化（高竹周期长）。Evidence: `const sway = wind * 0.25 * swayAmp * Math.sin(this.time * 1.1 + b.phase);`。Goal: 引入沿风向的行波相位 `phase = k·(x·dirX + z·dirZ) - ω t`，加低频阵风包络（Perlin/多正弦叠加），高频微颤，竹高相关固有频率。

5. **motion/habit**: 扰动检测阈值 `av > 0.7` 全局固定，小竹（mass 2）和大竹（mass 8）同一阈值；且落雪触发不看积雪量/不看竹是否被压弯方向；雪簌落位置用竹顶固定 y？其实 spawnSnowBurst 由 main.js 调用。另一个：`b.body.wakeUp();` 每帧强制唤醒所有刚体 —— 物理性能浪费，且使 sleep 失效。Evidence: `b.body.wakeUp();`。Goal: 只在受扰时唤醒；睡眠竹不受风摆（或风摆用低耗方式）。

Hmm, but wakeUp is needed for wind. Better: 风摆改为对未受扰竹使用运动学/解析姿态（不进入物理），只在虎接近时激活刚体。That's a good perf issue but maybe more "motion" than needed. Let me consider a habit issue instead.

6. **habit (行为学/生态)**: 竹的分布 —— 沿溪涧成簇 + 散生，但缺少真实竹林的"鞭笋蔓延"克隆丛（竹鞭横走，形成同龄克隆簇），且小竹生成规则是"每 3 棵大竹三角形取一顶角"，与母竹距离固定 0.55~0.95，且小竹高度 `(2 + rand()) * parent.segH` 与母竹无关地随机；更关键：**没有竹黄/枯竹、没有新竹（笋）与老竹的年龄结构**，也没有竹竿的"竹青—竹黄"随年龄变化。另外：竹子在雪压下没有积雪增重导致的持续下垂（雪压竹梢只在被挤时落雪，静态无积雪弯垂）。

Actually a strong habit issue: **雪压竹梢** 在注释里承诺了，但代码里积雪只是静态贴在叶上（`if (rand() < 0.42)`），没有随天气/降雪累积，也没有雪重导致的竹梢持续下垂与"雪压竹头低，低头欲垂泥"的形态。这是 habit（生态行为）+ motion。Evidence: `if (rand() < 0.42) {` 或 `const nL = 2 + Math.floor(rand() * 3);`。

Let me pick 6 issues:

- bamboo-1 model: 整根刚性 Box + 整体旋转，无节间弯曲（竹竿应分段弯曲，曲率集中在节间）
- bamboo-2 material: 叶片是纯色矩形 Plane + transparent 排序问题，无叶形 alpha
- bamboo-3 color: 竹竿单色无纵向渐变/无竹节白粉/无老化黄，roughness 均匀无蜡质
- bamboo-4 motion: 风摆全场同频单正弦，无阵风行波与竹高相关频率
- bamboo-5 motion/skeleton: 每帧 wakeUp 所有刚体 + 风摆只作用于刚体角速度导致竹梢滞后不足（梢部应比竿更抖）—— 或者合并到 1。Let me make bamboo-5 about "竹梢/叶无独立次级运动"：叶 mesh 与竿完全刚性绑定，风过时叶不动，只有整根竹转 —— 缺少 secondary motion（叶的高频颤动、枝的滞后）。Evidence: `group.add(leafMesh);` 或 syncFromPhysics 只设 position。Actually evidence: `off.set(0, -b.height / 2, 0).applyQuaternion(b.group.quaternion.copy(b.body.quaternion));` — 只同步整体位姿，叶/枝无独立运动。Good, that's skeleton dimension.
- bamboo-6 habit: 无年龄结构/克隆鞭笋/雪压弯垂；小竹生成规则机械（每3棵取一顶角，固定距离），缺少竹鞭蔓延的成丛同龄结构。Evidence: `const k = Math.floor(rand() * 3);` 或 `if (rand() < 0.42) {`.

Also could add: 竹竿 CylinderGeometry 7 段 + TorusGeometry 节疤 —— 节疤 torus 半径 `radius * 0.16` 固定，但节间收分 `1 - t*0.35`，顶部半径只有 0.65r，而 torus 用 r0*1.06 —— 顶部节疤会内嵌？Actually r0 at top is smaller so torus follows. Fine.

Another model issue: 竹竿是 7 边圆柱（`new THREE.CylinderGeometry(r1, r0, segH * 0.96, 7)`），近看是七棱柱，且节间之间留 4% 空隙（`segH * 0.96`）会露出缝隙/穿模。Hmm, that's minor.

Another: 竹竿没有中空的竹节横隔视觉，且竹竿顶端是平的（无梢尖收细）—— `r1 = radius * (1 - t1 * 0.35)` 顶部仍有 0.65r 粗，真实竹梢急剧收细成尖。That's a good model issue: 竹竿顶端不收尖，像被砍断的管子。Combine with issue 1? Let me keep separate maybe. I have 6 already; maybe make 7.

Let me finalize 6 issues covering model, material, color, motion, skeleton, habit.

Let me write precise quotes (≤160 chars, verbatim).

Quote 1: `body.addShape(new CANNON.Box(new CANNON.Vec3(radius, height / 2, radius)));` — verbatim ✓

Quote 2: `const leafGeoProto = new THREE.PlaneGeometry(1.05, 0.15);` ✓ and leafMaterial `transparent: true, opacity: 0.95,` ✓. I'll use the leafMaterial one for material issue since it's about material. Actually the issue is both geometry shape and material. Let me quote: 
```
color: 0x39663c, roughness: 0.85, side: THREE.DoubleSide,
      transparent: true, opacity: 0.95,
```
Hmm need verbatim single snippet. Use `transparent: true, opacity: 0.95,` — that appears in leafMaterial. Also appears... let me check: `_sb` PointsMaterial has `transparent: true, opacity: 0.95,` too. Yes! `color: 0xf4f7f4, size: 0.07, transparent: true, opacity: 0.95,`. So ambiguous. Better quote the leafMaterial block:
```
color: 0x39663c, roughness: 0.85, side: THREE.DoubleSide,
```
That's unique. I'll use that plus mention PlaneGeometry in why_wrong. Or use function name `leafMaterial` which disambiguates. I'll quote `color: 0x39663c, roughness: 0.85, side: THREE.DoubleSide,` with function `leafMaterial()`.

Quote 3: `const green = new THREE.Color().setHSL(0.33 + rand() * 0.03, 0.38, 0.32 + rand() * 0.08);` ✓ (in _buildOne)

Quote 4: `const sway = wind * 0.25 * swayAmp * Math.sin(this.time * 1.1 + b.phase);` ✓ (in update)

Quote 5 (skeleton): `off.set(0, -b.height / 2, 0).applyQuaternion(b.group.quaternion.copy(b.body.quaternion));` ✓ (syncFromPhysics)

Quote 6 (habit): `const k = Math.floor(rand() * 3);` ✓ (_generate) — or the snow one. Let me use habit = 生态/年龄结构 + 雪压。I'll quote `if (rand() < 0.42) {` from emitBranch — that's about snow coverage being static random, no accumulation. Hmm, habit dimension: 竹林生态行为。I think the strongest habit issue: 雪压竹梢只是静态贴雪，无降雪累积、无雪重弯垂、无"雪落"的渐进过程；且竹林无年龄结构（老竹黄化、新竹笋）。

I'll make bamboo-6 habit about 雪压生态: quote from emitBranch `if (rand() < 0.42) {` with function emitBranch, and mention 注释承诺"雪压竹梢"但无累积。And maybe bamboo-7 habit about 克隆/年龄结构 with quote `const k = Math.floor(rand() * 3);`.

7 issues is allowed (4~7). Let me do 7? Keep it tight — 6 is good, maybe 7 to cover both habit aspects. I'll do 6 to keep quality high, but the habit dimension needs at least 1. Let me do 6: model, material, color, motion, skeleton, habit. Actually I could add a 7th: model — 竹梢不收尖 + 七棱柱。Let me include it as priority 3. Total 7. Hmm, "思考要简短，把 token 留给正文" — fine, 6-7 issues.

I'll do 6 solid ones plus maybe one more. Let's do 6.

Actually let me reconsider: the model dimension issue #1 (rigid box, no bending) is the biggest. A second model issue: 竹竿顶端不收尖、节间 4% 缝隙、7 边棱柱。I'll fold "顶端不收尖" into issue 1's approach? No — issue 1 is about bending. Let me make issue 1 = 刚性整体旋转无弯曲 (model), and add issue about 竹竿形态 (顶端平口/七棱柱/节疤 torus 穿插) as model too. That gives 7 total. OK, 7 issues.

Hmm, but each issue needs a concrete change plan. Let me write them.

**Issue 1 (model): 整竿刚性 Box + 整体旋转，无节间弯曲**
- evidence: `body.addShape(new CANNON.Box(new CANNON.Vec3(radius, height / 2, radius)));` in `_buildOne`
- why: 真实竹（Phyllostachys）竿在风载/雪载下呈 S 形连续弯曲，曲率在节间最大、节处近似铰点；当前一根 Box 刚体 + PointToPoint 铰只允许整竿绕竹脚 rigid-body 旋转，视觉上是"电线杆倒"，8~12m 长竿整体倾斜时梢部位移过大而基部无曲率，动画上叫 "picket fence / rigid pole" 错误。
- goal: 竿身出现自下而上渐增的曲率，节处有折角感，梢部滞后。
- change: 保留刚体做碰撞与整体倾角；把 stalk 从"单一 merged mesh"改为 K=4 段嵌套 Group（segGroup[i] 挂在 segGroup[i-1] 顶端），每段几何只含 segCount/K 个节间；在 syncFromPhysics 中按 `bend_i = clamp(|ω|,0,1) * curveProfile(t_i)` 分配各段局部 rotation，curveProfile 用 t^1.5 使上部曲率大；同时把刚体 Box 换成 2~3 个串联 Box 或 Capsule 以改善碰撞贴合。或者更省：给 stalk 材质 onBeforeCompile 注入顶点弯曲（按 local y 的平方偏移 x/z，方向取刚体角速度），零额外 draw call。
- visible: 虎挤过时竹竿呈弓形弯而非整根斜倒，回弹时梢部先动、基部后动，有"弹性竿"感。
- priority 1, risk: 顶点弯曲需保证 shadow 一致（customDepthMaterial）；回滚点：保留原 merged stalk 分支开关。

**Issue 2 (material): 叶片是纯色矩形 Plane + transparent 混合**
- evidence: `color: 0x39663c, roughness: 0.85, side: THREE.DoubleSide,` in leafMaterial()
- why: PlaneGeometry(1.05, 0.15) 是矩形纸条，无叶尖/叶基收窄；transparent:true 让所有叶进入透明队列，按 mesh 排序而非三角形排序，竹林里成千上万片叶互相穿插会出现整片叶"盖住"另一片的错误遮挡与闪烁；且 opacity 0.95 几乎不透明却付出透明队列代价。
- goal: 叶片有披针形轮廓、边缘抗锯齿、不透明队列渲染。
- change: 用 canvas 程序化生成 64×8 叶片 alpha（中间宽两端尖的中脉+侧脉），做 alphaMap；或直接把 leafGeoProto 换成自定义 BufferGeometry 披针形（6~8 顶点，带中脉折角 V 形截面）；材质改 `transparent:false, alphaTest:0.5`（若用 alphaMap）或纯几何无需 alpha；加 `flatShading:false`，并给叶法线朝上以接天光。
- visible: 叶从"绿纸条"变成有尖有弧的竹叶，密集处不再出现整片叶压盖的排序闪烁，逆光边缘干净。
- priority 1, risk: alphaTest 会产生硬边；用 2x MSAA 或 SDF alpha 缓解。

**Issue 3 (color): 竹竿单色、无纵向渐变/竹粉/老化**
- evidence: `const green = new THREE.Color().setHSL(0.33 + rand() * 0.03, 0.38, 0.32 + rand() * 0.08);` in _buildOne
- why: 整竿一个 HSL 平涂，paint() 只按"节间/节疤"两种色赋值；真实毛竹基部 1~3 年竹呈竹黄（黄褐），上部竹青（灰绿带白霜），节下有白色蜡环（culm node wax），向阳面偏黄、背阴偏蓝。当前所有竹亮度差仅 0.08，远景是一片均质绿，缺乏纵深与年龄信息。
- goal: 竹竿有基部老化黄、上部青翠、节环白霜、纵向明暗。
- change: 在 paint() 增加按顶点 y 的插值：`t = y/height`，色 = lerp(竹黄 #8a7a4a, 竹青 #3f6b4a, smoothstep(0,0.35,t))，再叠加节附近 0.06 高度的白霜提亮；给每株随机 hue 偏移 ±0.02、基部黄比例随"年龄"参数；bambooMaterial 改 roughness 0.45 + clearcoat 感（MeshPhysicalMaterial clearcoat 0.25）表现蜡质。
- visible: 近看竹脚发黄起霜、竿身有蜡光高光带，远景竹林出现黄绿层次而非一片平绿。
- priority 2, risk: MeshPhysicalMaterial 增加 shader 成本；可只在近景 LOD 用。

**Issue 4 (motion): 全场同频单正弦风摆，无阵风行波**
- evidence: `const sway = wind * 0.25 * swayAmp * Math.sin(this.time * 1.1 + b.phase);` in update()
- why: 所有竹共用 ω=1.1 rad/s（周期 5.7s），只有随机相位差；真实竹林风是沿风向传播的阵风前沿（波长 10~30m，波速 3~8 m/s），且高竹固有频率低（8~12m 竹约 0.4~0.8Hz 但振幅大）、小竹高频小幅。当前画面是"所有竹同步呼吸"的假发感，风看起来没有方向性和速度。
- goal: 风有传播方向、有阵风脉冲、不同高度频率不同。
- change: 相位改为空间行波 `ph = b.phase + (b.x*dirX + b.z*dirZ) * 0.28 - this.time * (1.1 + 0.5/heightNorm)`；振幅叠加低频阵风包络 `g = 0.55 + 0.45*sin(t*0.37+..)*sin(t*0.13)`；再叠一个 6~9Hz 小幅高频颤（幅度 0.03）给梢部；windT 幅度按 height 归一（高竹大摆）。
- visible: 能看到一道"风浪"从溪谷一头扫到另一头，竹浪成片倒伏再回弹，小竹高频抖、大竹慢摆。
- priority 1, risk: 行波波数过大会出现 aliasing 抖动；限制 k ≤ 0.35。

**Issue 5 (skeleton): 枝/叶与竿完全刚性绑定，无次级运动**
- evidence: `off.set(0, -b.height / 2, 0).applyQuaternion(b.group.quaternion.copy(b.body.quaternion));` in syncFromPhysics()
- why: 可视组只有一个 Group，stalk/twig/leaf/snow 四个 mesh 全部 rigid 挂在下面，只同步整体位姿；真实竹受扰时竿的弯曲沿高度传递有滞后，枝与叶因惯性产生 2~5 倍角速度的高频颤动与"叶翻面"（露出叶背浅色）。当前虎挤过只有整根竹转，叶完全不动，像塑料模型。
- goal: 叶/枝有独立的高频颤动与翻面，滞后于竿。
- change: 把 leafMesh/twigMesh 从 group 直接子级改为挂在两个"次级枢轴"上（leafPivot 位于 0.7H，twigPivot 位于 0.45H），在 update 中给它们施加二阶弹簧：`θ'' = k*(θ竿 - θ叶) - c*θ'`，并叠加高频噪声；雪 mesh 跟随 leafPivot 但延迟一帧（雪更重）。也可用 shader：叶顶点按 `sin(t*8 + hash(instanceId))` 微旋。
- visible: 虎穿过竹林时，竹叶先"哗"地翻起抖动，比竿慢半拍回位，雪从叶上二次抖落。
- priority 2, risk: 增加每竹 2 个 Object3D 与矩阵更新；对 200+ 竹需 LOD（远处跳过）。

**Issue 6 (habit): 雪压竹梢只是静态贴雪，无累积/无雪重弯垂**
- evidence: `if (rand() < 0.42) {` in emitBranch()
- why: 文件头注释承诺"雪压竹梢"，但积雪是建模期一次性 `rand() < 0.42` 决定的静态几何，与 config.weather 的降雪量、时间无关；真实雪压下竹梢持续下垂（雪重可达竿重 3~5 倍），雪落后竹弹回，且新雪只积在朝上叶面。当前无论下多久雪，竹的姿态与积雪量恒定，"雪压"这个生态行为完全缺失。
- goal: 积雪随降雪累积，竹梢随雪重下垂，雪落后回弹。
- change: 给每竹加 `snowLoad`（0~1），在 update 中按 `weather.snowfall` 累积、按温度/时间融化；把 snowLoad 作为额外恒定扭矩 `target.x -= snowLoad * 0.35 * (height/10)` 施加（雪压是静态偏置，不是冲量），并让 snowMesh 的 scale.y/可见度随 snowLoad 变化（薄雪→厚雪用 2~3 个 snowMesh 层级或 vertex 位移）；雪到阈值触发一次性 spawnSnowBurst 滑落。
- visible: 持续降雪后竹梢明显低垂、叶上雪变厚，停雪后竹慢慢弹直并抖落一团雪。
- priority 2, risk: 静态偏置扭矩可能与风摆叠加过大导致竹倒；clamp 雪压角 ≤ 0.35 rad。

**Issue 7 (model): 竹竿顶端平口、七棱柱、节间留缝**
- evidence: `const seg = new THREE.CylinderGeometry(r1, r0, segH * 0.96, 7);` in _buildOne
- why: 收分只到 `1 - t*0.35`，12m 竹顶端仍有 0.06m 半径的平口圆管，像被锯断的水管；真实竹梢最后 1~2m 急剧收细成尖并只剩枝叶。7 个径向分段在 0.14m 半径下近看是明显七棱柱；`segH * 0.96` 在每节留 4% 空隙，斜看会透出背景缝隙。
- goal: 竹梢收尖、节间无缝、棱柱感消除。
- change: 收分曲线改 `r = radius * pow(1 - t, 0.35) * (t > 0.8 ? (1 - (t-0.8)/0.2*0.75) : 1)` 使顶部 20% 急收；顶节改用 ConeGeometry 或 CylinderGeometry(0.004, r, ...)；径向分段按半径自适应 `Math.max(5, Math.min(10, Math.round(radius*70)))`；节间长度改 `segH * 1.005` 让相邻段微重叠消除缝隙。
- visible: 竹梢变成渐细的尖，不再像截断的管子；近景竹竿圆柱感更强，节间无透光缝。
- priority 3, risk: 顶点数增加；用 LOD 或降低远处竹分段。

Now first_generation: bamboo-4 (风摆行波) — 最低风险、最高视觉收益、纯参数改动、不触碰几何/物理。Or bamboo-1 (弯曲) is highest impact but riskier. I'd say bamboo-4 first: 只改 update() 里一行公式，零结构风险，立刻让整片竹林"活"起来，为后续弯曲/次级运动提供正确的驱动信号。

Let me write the JSON. Keep quotes verbatim.

Check quote for issue 7: `const seg = new THREE.CylinderGeometry(r1, r0, segH * 0.96, 7);` ✓ verbatim.

Issue 6 quote: `if (rand() < 0.42) {` ✓ verbatim (in emitBranch).

Issue 2 quote: `color: 0x39663c, roughness: 0.85, side: THREE.DoubleSide,` ✓ verbatim.

Issue 5 quote: `off.set(0, -b.height / 2, 0).applyQuaternion(b.group.quaternion.copy(b.body.quaternion));` ✓ verbatim.

Issue 3 quote ✓. Issue 4 quote ✓. Issue 1 quote ✓.

File path: frontend/js/bamboo.js.

Write JSON now, no markdown fences.