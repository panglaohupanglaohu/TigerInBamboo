# REACode 230 个模块在 REACodeRefactoring 里的重构状态（2026-12-03，第 62 批后）

第 65 批（先静后动）：REACode 文件按静 / 动归层，结果是静 204、动 37、混合 55、无信号 109（只读）。R 里水面与岸浪、建筑生长、战斗单位三处拆成静层和动层：静层 dt=0 时与拆分前金样逐位相同，动层只读静层，见 tests/still-motion-split.mjs。55 个混合文件的拆分计划见 STILL-MOTION.md。230 个模块的验证状态不变。

第 62 批（2026-12-03，自创批）：B 节最后 3 项按"学帖子思路、自行完成"收尾，全部并入 A 节（230/0/0）。combatfx：原创骨骼关键帧动作（14 片段、步态零打滑、上下身分层、交叉淡化）默认进主战斗，受击闪红 + 白尘默认开；floatprobe：本机 Chrome 4 种后端实测，SwiftShader 与 Apple M5 Max Metal 两个真实渲染器 6 行预测 = GPU 实测（修正 Metal fast-math 与 16F 过滤舍入两处探针）；spheretown：复核推翻"几何下界"，新增 wide:'guard' 护栏收分，蘑菇化超额再降 17–67%、0 翻折。另：churchporch 门廊量测接进教堂龛、cliffrock 白崖接成 Bad North 主题 chalk。证据 artifacts/coverage/r62-original.md。

第 61 批（2026-12-02）：合并原作提交 234fee3ab（第 44–51 轮学习新增 22 个模块 + 16 个 lab + scene/shore/townmesh/combatlab 改动）。屋顶瓦带默认开（build/roof-band.js）；22 个模块全部迁入并登记（A 节 227），其中岸线暗色接触带、铺地按块同色默认接进共享管线，蝴蝶群（?butterflyFlock=1）、血迹贴图（?bloodTex=1，原作仅 combatlab 用）为 opt-in，塔冠/台地石板/田纹/色斑/灯塔为 r61 显示层（scene-overlays.html?group=r61）。原作 150 个 html 页逐一对应到 R 页（artifacts/coverage/lab-map.md）。证据 artifacts/coverage/r61-gaps.md。

第 58 批（2026-11-28..12-01）：C 节 41 个"只按职责合并"模块全部实跑验证（逐值/逐像素对拍原版，每个有 node 测试，证据 artifacts/coverage/r58-c-section.md），并入 A 节；第 57 批已知近似 17 项、旧缺口 9 项补完或给出可测近似（见 artifacts/coverage/r58-gaps.md）；B 节 3 项各推进一步，剩余为硬件/版权/几何下界。

第 57 批（2026-11-27）：原版 2026-11-26/27 新增的 36 个模块全部迁入（每个都有模块、实验页、node 测试与 registry 能力，见 artifacts/coverage/r57-new-modules.md）；outline 线源、spritepack 填充率、flowfield 默认开由部分覆盖升为已验证，islandpasses 环追踪/倒角与 terraceladder 攀爬补完（见 artifacts/coverage/r57-partial-gaps.md）。

来源 learn/coverage.json。相似度 = 去注释后原版与最接近目标 js 的 difflib 比值（第 50 轮测得，≥0.9 ≈ 照搬）。第 55 批起浏览器验收用 VM 内 headless Chromium（SwiftShader WebGL，tools/shot.py），截图在 artifacts/coverage/shots-r55/。

## A. 已重构并验证（230）

| REACode 模块 | 重构版落点 | 相似度 | 说明 / 缺口 |
|---|---|---|---|
| `engine/blotch.js` | `src/terrain/blotch-atlas.js`<br>`src/world/view-shading.js` | 0.013 | （第 55 批，浏览器验收）斑块图集 + World 边缘场 + 受控渗漏接进 View 主材质；浏览器对照已看。 |
| `engine/bnbrush.js` | `src/core/brush-atlas.js`<br>`src/world/view-shading.js` | 0.015 | （第 55 批，浏览器验收）划痕图集阈值化、沿口淡出接进 View；浏览器对照已看。 |
| `engine/bncanopy.js` | `src/core/canopy.js`<br>`src/life/vegetation.js`<br>`src/life/impostor.js` | 0.036 | 155帧复核，闭合球并集surface nets、三角形接缝松弛及真实树冠/烘焙输入通过；低分辨率歧义明确拒绝，原作MC/参数、美术及全局自交证明未复现。 |
| `engine/cage.js` | `src/terrain/shape.js`<br>`src/core/deformation-guard.js`<br>`src/world/worldmesh.js`<br>`overhang.html`<br>`src/terrain/terrainmesh.js`<br>`cage.html` | 0.021 | 保留既有XZ层级Taubin/笼形变形与面积/边长/扇形回退；新增分数层连续笼角点采样、沉积线复用及硬边输入。原完整cage拟合、扭曲壁面内部/跨切面3D相交与精确碰撞仍缺。 |
| `engine/contour.js` | `src/core/contour.js`<br>`src/world/contour-overlay.js`<br>`src/world/view.js`<br>`contour.html` | 0.038 | 共享角点、跨边缓存交点、闭环/开放/分叉诊断及真实World覆盖层已补；语义平面诊断不等于形变后的泡沫岸线。 |
| `engine/flags.js` | `src/core/banner.js`<br>`src/life/banner.js`<br>`src/badnorth/battle.js`<br>`src/life/decor.js`<br>`banners.html` | 0.052 | 保留已有风粒子/Bezier与暂停修复；54帧新核验后补六种透明旗尾/本地徽记并接入真实Battle，双网格暂停、共享风/曲线/资源释放及GPU alpha通过。原作完整徽记、精确画稿、跨帧率/布料碰撞仍待补；彩旗绳归因单列纠正，非屋顶旗证据。 |
| `engine/fog.js` | `src/core/fog-envelope.js`<br>`src/life/atmosphere.js` | 0.028 | （第 53 批）贴水雾片随风、遇体素切向绕开、深度遮挡、出圈回卷；未 GPU 验收。 |
| `engine/impostor.js` | `src/life/impostor.js`<br>`src/world/view-post-extras.js` | 0.039 | （第 55 批，浏览器验收）3 行×8 方位多俯仰烘焙 + 球面卡片 + 原 makeBlobCloud 云材质；?fx=impostorpitch。 |
| `engine/lightvol.js` | `src/core/voxel-ray.js`<br>`src/light/lightvolume.js`<br>`src/world/view.js`<br>`lightvolume.html` | 0.035 | 保留点光/太阳DDA与六向RGB；新增可选中心EDT距离场保守步进、DDA兜底、六向距离AO及梯度诊断，两网格与DDA渲染属性对照通过。体素中心距离不是形变表面SDF；笔触法线、命中UV/mega反馈、全方向传播和实时增量仍缺。 |
| `engine/los.js` | `src/core/nav-visibility.js`<br>`src/world/visibility.js`<br>`src/world/view.js`<br>`visibility.html` | 0.055 | 分层导航门户的角度采样查询及World诊断已补；导航规则不等于光学遮挡，未接管战斗AI或箭矢精确碰撞。 |
| `engine/ornament.js` | `src/core/ornament-field.js`<br>`src/ui/ornament.js`<br>`ornament.html`<br>`textures.html`<br>`src/core/ui-reveal.js` | 0.04 | 单张128²距离场、镜像UV、边区/中心独立阈值和uniform展开通过三尺寸GPU验收；保留旧演示。原作画稿/分层时序、九宫格不变形未复现，样例界面非游戏编辑器接入。 续审UI flair100帧，新增标题先显/先退、外纹后显/后退两轨本地时序及透明文字inert；单图集不变。没有原中心徽章/逐部件时序、白亮到金色材质或原画稿，局部通过不代表完整效果。 |
| `engine/reflection.js` | `src/water/reflection.js`<br>`src/world/view.js`<br>`reflection.html` | 0.036 | 纠正原静态映射误指岸浪文件。保留实际WorldMesh翻转/颜色反射，补裁掉水面上方残影、受限深度淡出/线性中点及参数验收；不等于原作完整色块/遮挡算法，原版createFlatReflection等名API未保留。 |
| `engine/rivers.js` | `src/terrain/generate.js`<br>`terrain-r55.html`<br>`planet-rivers-r55.html` | 0.179 | （第 55 批，浏览器验收）relaxRiverSlopes BFS 缓坡坍缩 + 湖洞联合重建（全入海、无环、不逆流），球面 World 同管线。 （第 58 批）rebuildRiverNetwork joint + method:'collapse'：带建筑/洞穴不再抛错，quad 河 184/保留建筑 106/洞腔 54/湖 7，mixed 144/88/47/6，球面 collapse 河 409；能力 terrain.river-joint-rebuild。 |
| `engine/shorefield.js` | `src/water/shore.js`<br>`src/core/shore-profile.js` | 0.108 | 已有chamfer栅格迁移到共享水层，本轮补起点阈值/硬步长上限和4M栅格预算；不是精确欧氏场，也未保留独立buildShoreDistance导出。 |
| `engine/snapshot.js` | `src/world/island-snapshot.js`<br>`snapshot.html`<br>`src/campaign/campaign.js` | 0.164 | 350帧复核；双网格真实World 64²捕获、异常状态恢复、跨上下文显式上传及GPU alpha阈值通过。原作通道编码/内轮廓未知；战役图标仍程序近似，全量真实快照缓存与游戏接入待后续集成。 |
| `engine/snow.js` | `src/life/atmosphere.js`<br>`src/core/wind-flow.js` | 0.023 | （第 53 批）圆形软点、大小不一、World 支撑面接触 AO、远处淡出，接进 Atmosphere；未目视。 |
| `engine/sphere.js` | `src/sphere/sphere-stages.js`<br>`src/sphere/planet.js`<br>`planet.html` | 0.026 | （第 55 批，浏览器验收）阶段动画用真实迭代快照（?stages=1 / ?stageT=）。 |
| `engine/surface.js` | `src/terrain/surface-pattern.js`<br>`src/world/view-shading.js` | 0.019 | （第 55 批，浏览器验收）surface 层（格线/层理/砂砾）挂到 View 共享材质地形面；浏览器对照已看。 |
| `engine/surfaceshadow.js` | `src/light/surface-shadow.js`<br>`src/world/view-shading.js` | 0.048 | （第 55 批，浏览器验收）竖面窄带（0.28 倍）在 View 着色器生效，屋顶排除；浏览器对照已看。 |
| `engine/vertexlight.js` | `src/core/cube-height.js`<br>`src/light/cube-height.js`<br>`src/sphere/planet.js`<br>`planet.html` | 0.149 | 273帧复核，真实6面低分辨率高度CubeTexture、顶点单次查询及球面实验通过；本地高度暗化解释不等同原作光照/投射阴影，游戏共享World球面融合未接入。 |
| `engine/voxelshadow.js` | `src/light/bake.js`<br>`src/world/worldmesh.js`<br>`ao-stages.html` | 0.036 | （第 53 批）逐顶点体素太阳阴影进 bakeLighting（与 AO 同一占用场），分块烘焙按影长加边；未接 View 太阳 UI、未目视。 （第 60 批）View 环境面板「烘焙太阳阴影」(setDebug bakesun) 按当前太阳方位重烘，换方位跟随、关闭逐位复原（tests/r60-bake-sun-view.mjs）。 |
| `engine/watervol.js` | `src/water/watervol.js`<br>`src/water/land-distance.js`<br>`src/core/voxel-distance.js` | 0.059 | 保留已有平面叠层，补level1陆地/各向异性2D中心距离、版本缓存、空场无残影和8资源释放，pipeline补真实开关。仅本地浅水近似，不是一般SDF/完整反射；形变后mask与原作效果仍缺，原版createWaterVolume同名API未保留。 |
| `engine/waves.js` | `src/water/shore.js`<br>`src/core/wave-cycle.js`<br>`waves.html` | 0.128 | 保留进退方向/独立周期，新增闭环分段浪峰及宽度，可在实际View开关对照。局部谐波是本地美术近似；全局泡沫mask、窄湾交叠和原版同名API仍缺。 |
| `engine/worldmap.js` | `src/sphere/worldmap.js`<br>`src/sphere/worldmap-material.js`<br>`planet.html` | 0.021 | （第 55 批，浏览器验收）512×256 等距贴图四表面混合上星球，无经度接缝，与格子海陆一致 97%（?map=1）。 |
| `src/adjacency.js` | `src/core/adjacency.js`<br>`adjacency.html`<br>`wfc.html` | 0.106 | 几何抽边、边界候选与共享网格审核已补；平移/平行等长仅为候选，不保证完整面轮廓或实体无碰撞。实际建筑多格tile接入仍独立待做。 |
| `src/app.js` | `src/world/app.js`<br>`src/core/snapshot-replay.js`<br>`src/tools/objexport.js` | 0.33 | 本批288+167帧复核，保留共享编辑/撤销；新增回放取消/异常恢复、只读UI与60条截断修复，精确OBJ坐标/法线语法/属性校验，双网格实际下载和历史回归通过。未覆盖第三方DCC导入验收、实例植被/水/完整材质导出与逐动作动画/水花/音效/镜头轨迹录制。 |
| `src/archvoid.js` | `src/core/arch-profile.js`<br>`src/build/buildings.js` | 0.023 | （第 53 批）楔石 / 键石 / measureArch / 变形弦误差接进真实拱（开关默认关）；原水渠美术未复现。 |
| `src/ballistic.js` | `src/core/ballistic-table.js`<br>`src/badnorth/battle.js`<br>`ballistics.html` | 0.012 | （第 53 批）Cost/Valid 表达式分开编译 + 带阻力烘表 + 候选轨迹；Battle 默认仍用无阻力表。 （第 58 批）原版 Cost/Valid 表达式表 createOriginalBallisticTable + 独立 validity 逐弧拒绝原因 + drag 2 积分（对解析解最差误差 0.276%）；Battle ballisticDrag 开关用阻力变体表，fidelity 135 个目标落空 37→0；候选弧页 r58-ballistic-candidates.html，显示层 combat.ballistic-candidates。 |
| `src/barycentric.js` | `src/core/spatial.js` | 0.03 | （第 53 批）baryPrep3 任意 3D 平面重心（投影权重 + 离面距离，极瘦三角稳定），XZ 上与 baryPrep 一致；教学 gizmo 页未做。 |
| `src/blobrelax.js` | `src/core/canopy.js`<br>`src/life/vegetation.js`<br>`src/life/impostor.js` | 0.046 | 155帧复核，闭合球并集surface nets、三角形接缝松弛及真实树冠/烘焙输入通过；低分辨率歧义明确拒绝，原作MC/参数、美术及全局自交证明未复现。 |
| `src/blobshadow.js` | `src/life/unit-shadow-batch.js`<br>`src/badnorth/battle-g3.js` | 0.046 | （第 55 批，浏览器验收）5 射线拟合平面贴形变斜坡（shadowFit 默认关），12° 斜面误差 .006。 |
| `src/borderpath.js` | `src/campaign/frontier-overlay.js`<br>`campaign.html` | 0.023 | （第 55 批，浏览器验收）campaign.html ?fields=1 画多条前线与两侧场；ear-clip 长扇三角保真度问题未改。 |
| `src/bouncegi.js` | `src/light/surface-bounce.js`<br>`src/world/view-shading.js` | 0.028 | （第 55 批，浏览器验收）split 模型与蒙特卡洛参考相关 0.53→0.82–0.91、总量比≈1、系数=1；两跳 gather 纹理接进 View 间接光。 |
| `src/boxtest.js` | `src/core/obb.js`<br>`src/badnorth/landing-plan.js` | 0.014 | （第 53 批）穿透深度、俯视 2D、裁剪面积真值、航道避礁石陆地、换车道；无动态避让（原版同为静态）。 （第 58 批）泊位动态调度 scheduleDeparture 接 Battle boatSchedule 开关：种子 104729 死锁 hold 800→0 帧，混合岛船体重叠 260→0、推迟 2 船共 24 s；页 r58-berth-schedule.html，显示层 nav.berth-schedule。 |
| `src/cheesenav.js` | `src/world/fine-portals.js`<br>`src/world/battle-navigation.js`<br>`navigation.html` | 0.027 | （第 55 批，浏览器验收）格内精细门户 + 形变侧壁（共享 fine-portals.js）接进 BattleNavigation（finePortals，默认关）与 navigation.html。 |
| `src/clouddeck.js` | `src/world/cloud-deck-layer.js`<br>`src/core/cloud-depth.js` | 0.039 | （第 55 批，浏览器验收）?fx=clouddeck 三圈高耸积云带视差 + 云影投到地形屋顶；水面不读云影。 （第 58 批）cloud-shadow 加 cloudEdge 半影与 uCloudBlurY 远云模糊，水面/植被/倒影共用云影；远/近模糊比 1.92（原版约 2.36，残差）。 （第 59 批）cloud-shadow cloudLayerBlur 按层高分段模糊，远/近模糊比 1.92→2.431（原 2.364）；clouddeck 打开即 update，cloud-receiver-browser 修复后 PASS。 |
| `src/colorvolume.js` | `src/core/color-volume.js`<br>`src/world/view-shading.js`<br>`src/ui/shading-panel.js` | 0.014 | （第 55 批，浏览器验收）每格五特征栅格 + GPU 八角点 OKLab 三线性插值接进 View（?shade=colorvolume，默认关），面板角点取色器实时改；浏览器开关对照已看。 |
| `src/contrasttex.js` | `src/core/contrast-field.js`<br>`src/world/view-shading.js` | 0.019 | （第 55 批，浏览器验收）World 三角扇 OKLab 松弛（ΔE 13.75→0.10）画进 512² 世界图，顶面取色 + 对比边细线接进 View；浏览器对照已看。 |
| `src/coroutine.js` | `src/core/coroutine.js`<br>`scheduler.html` | 0.204 | 嵌套递归、预算、取消和演示已补；合作式步骤不可抢占，取消仅同步finally清理。 |
| `src/depfill.js` | `src/core/depression-fill.js`<br>`src/terrain/drainage.js`<br>`src/terrain/terrainmesh.js`<br>`terrain-r55.html` | 0.03 | （第 55 批，浏览器验收）水位填洼写 World.lakes，terrainmesh 画湖面多边形；整数 stream-power + 崩塌侵蚀。湖面为平面河色，非独立水 shader。 （第 58 批）depfill-grid.js original:true（EPS 微坡链/8 邻湖/原规则统计/erodeGrid）；对原版最大差 3e-4→0，无出水湖格 94/79/88→0，drainage lakes:'water' + rivers:'replan' 河格 quad 17→177、mixed 51→152。 |
| `src/dirsprites.js` | `src/core/sprite-ambiguity.js`<br>`src/life/unit-sprites.js`<br>`src/badnorth/battle.js`<br>`sprites.html` | 0.021 | 保留翻转指标、锚点/alpha修复及单方向模式；新增逐单位UV血斑和受击摆动。原作美术、完整兵种/攻击动画与精灵阴影待补齐，保留原3D模式。 |
| `src/doodlewall.js` | `src/core/doodle-layout.js`<br>`src/build/doodle-wall.js`<br>`src/world/doodle-overlay.js`<br>`doodle.html` | 0.729 | 墙饰生成器和World可选贴面已迁移：板号种子、逐板裁剪、墨线遮罩。完整室内走廊/弧顶/门口版式、纹样复杂度及贴面光照烘焙仍待补。 |
| `src/dual.js` | `src/life/flora-species.js`<br>`src/core/vertex-dual.js` | 0.059 | （第 55 批，浏览器验收）?fx=dualflora 地被落到顶点对偶点 + 崖壁竖面落点 dualWallSites。 |
| `src/edgeplant.js` | `src/life/vegetation.js`<br>`src/core/garden-paths.js`<br>`src/build/buildings.js`<br>`garden.html`<br>`src/core/edge-inset.js` | 0.016 | 保留崖沿/墙根植被，新增共享World院内连通路由；原版完整CPU统计/平面渲染接口、原作门洞规则/细石板/中心装饰未完整迁移。草丛contrast texture+背景射线原法仍未实现，不能由静态邻崖启发式替代。 本批599帧复核确认原作纯纹理灌木，已有球团近似保留；修复基于未形变格心的错误内收方向并对薄格限幅，双网格实例锚点通过。原片纹理灌木/微阴影仍未实现，锚点在格内不保证球团整个体积在内。 续作600帧多岛生成已学，未从效果臆测内部纹理生成算法，保留待实现。 |
| `src/edgesmooth.js` | `src/terrain/edge-square-relax.js`<br>`edge-smooth.html` | 0.018 | （第 55 批，浏览器验收）方格目标松弛 + 边类层级复现 regularity 大降（26.9→14.1），硬线不动。 |
| `src/flowdemo.js` | `src/world/view-post-extras.js`<br>`src/life/atmosphere.js` | 0.04 | （第 55 批，浏览器验收）?fx=softnormals 软法线写回 View 主网格（37296 软化/276 保硬边），关时逐值还原。 |
| `src/foliageblob.js` | `src/core/canopy.js`<br>`src/life/vegetation.js` | 0.03 | canopy kernel:metaball；植被默认仍用 union，未切换默认。 |
| `src/frontier.js` | `src/core/frontier-candidates.js` | 0.037 | （第 53 批）expandFrontier 增量坍缩边放置 + 前向检查 + 导航互连并查集；一步前向检查不等于全局可行。 |
| `src/fusion.js` | `src/world/scenes.js`<br>`src/build/multicell.js`<br>`src/build/buildings.js` | 0.014 | 共享World融合场景及显式双格模板已运行验收；完整预制轮廓socket/多格联合求解另列splice后续。 |
| `src/gridmodes.js` | `src/core/wfc.js`<br>`joint3d.html` | 0.032 | （第 55 批，浏览器验收）layerGrid + layeredJointCatalog：多层辐条联合插槽、重力规则、跨层塔模块。 |
| `src/gridpatch.js` | `src/core/radial-patch.js`<br>`gridpatch.html` | 0.045 | （第 55 批，浏览器验收）模板库（radial/block/rhombus/courtyard）+ 带洞边界 + fitTemplatePatch，全凸无折叠面积守恒。 |
| `src/gridwfc.js` | `src/core/wfc.js`<br>`wfc.html` | 0.046 | 保留已验收的任意多边形半边、确定性、迭代回溯、pins、预算与局部修复。本轮可选四分子格网格进入真实求解流程；四子格联合模块约束、3D预制tile/建筑和地形联合生成仍待补。 |
| `src/grouping.js` | `src/core/region-groups.js`<br>`src/core/campaign-graph.js`<br>`src/campaign/campaign.js`<br>`campaign.html` | 0.054 | 两段773帧、100种子4455份连通历史和12次真实页面回放通过。共享World混合/四边形适配及权重切边量化通过；本地整组合并+节点调整，不承诺原作精确权重/调度或旧函数签名；固定迭代/512节点限制，边境轮廓另列。 |
| `src/halfedge.js` | `src/core/halfedge.js`<br>`src/core/grid.js` | 0.028 | 显式半边 next/prev/twin、边界环、顶点扇、Euler、方格切三角迁入并实测；grid.js 内部仍用 edgeNeighbors/edgeTwins。 |
| `src/hiproof.js` | `src/core/straight-skeleton.js`<br>`src/core/hip-roof.js`<br>`src/build/buildings.js`<br>`building-kit-r55.html` | 0.032 | （第 55 批，浏览器验收）精确直骨架（含洞/凹屋顶谷线），多格块与带洞庭院全四坡。 |
| `src/holenav.js` | `src/world/fine-portals.js`<br>`src/world/battle-navigation.js`<br>`navigation.html` | 0.021 | （第 55 批，浏览器验收）同 fine-portals：身高超拱顶封门，绕无顶缺口。 |
| `src/housekit.js` | `src/core/house-kit.js`<br>`src/build/village.js`<br>`building-kit-r55.html` | 0.051 | （第 55 批，浏览器验收）8 档坡度池 + 程序化分层茅草 + scatterVillage 撒村写 World。 |
| `src/infograph.js` | `src/badnorth/info-graph.js`<br>`src/badnorth/battle.js` | 0.01 | （第 53 批）动态节点图（距离 / 同层 / 视线，每跳 ×0.55、≤2 跳），真实 Battle 中按同伴转告追击。 |
| `src/islandpasses.js` | `src/core/terrace-edges.js`<br>`src/world/terrace-edges.js`<br>`src/core/terrace-final-rings.js`<br>`terrace-final-rings.html` | 0.021 | （第 55 批，浏览器验收）finalSegments 与网格同一采样，台地边线与最终倒角零误差（3 模式×软坡×两网格）。 （第 57 批）补完整环追踪 + 最终倒角一致性：每层闭合环放到最终网格，逐条核对环边命中，quad 997/997、mixed soft tops 560/560 缺失 0（洞穴/拱处单独计数）；能力 terrain.final-rings。 |
| `src/levelflora.js` | `src/life/flora-species.js`<br>`src/core/level-flora.js` | 0.019 | （第 55 批，浏览器验收）六种物种程序化几何，?fx=levelflora 每级台地形状可辨（无原素材）。 |
| `src/lighting.js` | `src/light/voxel-field.js`<br>`src/light/bake.js`<br>`src/world/view-shading.js` | 0.066 | （第 55 批，浏览器验收）分层场浮点纹理在 GPU 顶点着色器采样（已在 WebGL2 跑）+ 体素软法线写回主网格；与 G2 softnormals 勿同开。 |
| `src/march.js` | `src/core/contour.js`<br>`contour.html`<br>`grids.html` | 0 | 不规则网格 marching squares 完整迁移并实测（跨格端点重合 / 无蝴蝶结 / 鞍点决断 / 多层级）；岸线绘制仍是另一套。 |
| `src/megatex.js` | `src/light/texel-owner.js`<br>`src/core/atlas.js` | 0.016 | owner 表反查 + 垫边防串色接共享 Atlas；未接 impostor 烘焙器 / SDF·AO 卷。 |
| `src/mesh.js` | `src/world/worldmesh.js`<br>`src/core/meshwriter.js`<br>`src/tools/mesh-audit.js`<br>`save-mesh.html` | 0.031 | 349帧复核并保留既有分块缓存后合并主体；双网格编辑前后主体GPU提交均1次。并非全场景单call，不覆盖原作Switch性能/动态合批算法。 |
| `src/mipcustom.js` | `src/light/mip-chain.js`<br>`textures.html` | 0 | 四档自定义 mip + 线性空间 + 三线性 / 各向异性采样迁入共享模块并实测；未接 impostor 图集与 textures 页。 |
| `src/mipfilter.js` | `src/light/mip-chain.js`<br>`textures.html` | 0 | 同 mipcustom（两份实验合成 mip-chain.js）；原 renderGround/paint 可视化未迁。 |
| `src/mirrordecor.js` | `src/core/mirror-uv.js`<br>`src/core/ornament-field.js`<br>`src/ui/ornament.js`<br>`mirror.html`<br>`ornament.html` | 0.024 | 单纹理D4八方向、中心折叠和uniform尺寸控制已实测；保留原距离场/独立cutoff动画。原作细线纹样/精确任意尺寸布局、makeMotif/paintRect/seamError CPU参考接口仍未逐一兼容。 |
| `src/mountainlight.js` | `src/core/mountain-bake.js`<br>`src/world/view-shading.js` | 0.03 | （第 55 批，浏览器验收）山体烘焙图集接进 View 岩壁，运行时 0 次法线采样；「球面混合」核实原模块没有（已过时）；真 GPU 性能未测。 |
| `src/navgraph.js` | `src/world/save.js`<br>`river-nav.html` | 0.038 | （第 55 批，浏览器验收）riverFlow 写进存档可选尾段，旧码逐字节兼容，读档 91 段一致。 |
| `src/navribbon.js` | `src/core/path-samples.js`<br>`src/world/battle-navigation.js`<br>`src/badnorth/battle.js` | 0.036 | （第 53 批）命令路径 Catmull-Rom（不出可站区）、弧长等距、贴地含楼梯、净距带状格；尘粒 AO 是另一片。 |
| `src/overhangterrain.js` | `src/terrain/soft-tops.js`<br>`src/terrain/terrain-collide.js`<br>`src/terrain/terrainmesh.js` | 0.04 | （第 55 批，浏览器验收）terrainmesh 层连续软坡（world.softTops，无裂缝）+ 形变侧壁碰撞 pushOut/heightAt；Battle 单位尚未调用。 （第 60 批）Battle 单位接入：?terrainCollide=1 时单位脚点对形变侧壁 pushOut、高度取 heightAt 并缓动（关时逐位旧路径，tests/r60-battle-arch-terrain.mjs）。 |
| `src/paintnormal.js` | `src/core/paint-normal.js`<br>`src/world/view-shading.js` | 0.043 | （第 55 批，浏览器验收）大笔触法线图主轴投影、切线空间扰动接进 View；浏览器对照已看。 |
| `src/palette.js` | `src/core/palette.js`<br>`src/world/app.js`<br>`wall-palette.html`<br>`src/core/qa-replay.js`<br>`qa-replay.html` | 0.075 | 保留已有墙色预设/固定屋顶成果；本轮524帧后补独立色槽更新、真实World重建和还原。原PNG热更新、多行贴图、最短色相跨调色板渐变/QA及完整原接口仍待补。172732仅可作配色外观参考，实际主题是拖抹，已移至smear映射。 本批200帧复核后补本地最短色相HSL滑杆、无彩色端点处理；不从画面推导原公式/过渡时长，PNG、QA和持久化仍待补。 本批814帧纠正QA误归：视频为复杂建筑编辑，不证明随机模块色；新增16步编辑/检查/异常恢复为本地回放，完整原作QA和PNG仍未覆盖。 |
| `src/patchblend.js` | `src/terrain/patch-blend.js`<br>`src/world/view-shading.js` | 0.018 | （第 55 批，浏览器验收）岸带手工 UV + 高度混合接进 View；贴图为程序化替身，只画陆侧（水侧是海面材质）。 |
| `src/patchcluster.js` | `src/core/infinite.js` | 0.015 | （第 53 批）createInfiniteStream 按需流式（3/7 块簇均实跑，无缝）+ quadDual；原 consensus 对照未迁。 |
| `src/penumbra.js` | `src/world/penumbra-terrain.js`<br>`src/light/penumbra.js` | 0.056 | （第 55 批，浏览器验收）?fx=penumbra3d 地形与悬挑接收面体素半影；开启时非 World 物体（树）不再投 PCF 影。 |
| `src/piercefloor.js` | `src/core/arch-floor-budget.js`<br>`src/build/buildings.js`<br>`src/world/navgraph.js` | 0.01 | （第 55 批，浏览器验收）过梁几何 + 拱下精确净空 + buildNav underArches；Battle 运行时尚未接。 （第 60 批）Battle 运行时接入：?archNav=1 / view.archNav 时 BattleNavigation 用当前 worldMesh 的 archBudgets 调 buildNav underArches，拱下净空不足的格层 canStep 拦截（tests/r60-battle-arch-terrain.mjs）。 |
| `src/portrait.js` | `src/ui/slot-portrait.js`<br>`ui.html` | 0.008 | （第 55 批，浏览器验收）ui.html ?portrait=slots 按 PORTRAIT_SLOTS 画程序化头像，IoU 0.994（无原素材）。 |
| `src/propanim.js` | `src/world/prop-anim-layer.js`<br>`src/core/prop-anim.js`<br>`src/world/app.js` | 0.037 | （第 55 批，浏览器验收）合并道具网格逐顶点 slot 属性 + shader 弹簧，只上传变化槽位；?propanim=1。 |
| `src/propframe.js` | `src/core/opening-footprint.js`<br>`src/build/buildings.js` | 0.013 | （第 53 批）贪心刚性框道具接进 World 后院（yardProps 开关），零重叠；道具是简单盒子。 |
| `src/quadinf.js` | `src/core/infinite.js`<br>`grids.html` | 0.01 | buildInfinite 支持 origin 任意块中心开窗口、windowSeam 实测重叠区 raw/patch/blend 逐位一致；页面里未加平移窗口的交互。 （第 60 批核对）上条说明已过时：infinite-stream.html 已有 origin 平移窗口交互。 |
| `src/rayvis.js` | `src/core/space-visibility.js`<br>`src/core/vertex-openness.js`<br>`src/world/space-visibility.js` | 0.086 | （第 53 批）逐格穿行射线（薄墙不漏）+ 整楼明暗烘焙 + 灰点叠加层；（56 批）逐顶点烘 + c04 灰度材质；（57 批）三角网格光学 LOS + indoorAt 谓词 + 能力库 world.openness 层。 （第 60 批）写入地形顶点色：world.rayvisTint / 环境面板「开阔度压暗地面」把整楼开阔度按顶点平均乘进 WorldMesh 颜色，只压暗、关闭逐位复原（tests/r60-rayvis-tint.mjs）。 |
| `src/rectpack.js` | `src/core/atlas.js` | 0.013 | （第 53 批）recursiveFill / 90° 旋转 / shelfPack 基线 / 手指数两口径；非最优、不自动压缩同原作。 |
| `src/save.js` | `src/world/save.js`<br>`src/world/app.js`<br>`save-mesh.html` | 0.153 | 321帧复核后修复坏输入原子拒绝、游程越界/尾随垃圾与空列元数据，北境场景身份可往返；兼容旧v5合法串。原作位格式、跨平台拓扑身份、自定义配色及天气/玩法状态仍未覆盖。 |
| `src/savestring.js` | `src/world/save.js`<br>`src/world/app.js`<br>`save-mesh.html` | 0.049 | 321帧复核后修复坏输入原子拒绝、游程越界/尾随垃圾与空列元数据，北境场景身份可往返；兼容旧v5合法串。原作位格式、跨平台拓扑身份、自定义配色及天气/玩法状态仍未覆盖。 |
| `src/shore.js` | `src/water/shore.js`<br>`src/core/shore-profile.js`<br>`src/core/shore-loops.js`<br>`shoreloops.html` | 0.646 | 已有真实边界/形变法线保留，新增规范绕序、角接分岛/水洞自接闭环分解，1024组合及共享World桥接验收通过。窄湾外推浪带交叠、精确拱底截面/泡沫mask仍缺。 |
| `src/shrubcard.js` | `src/life/vegetation.js`<br>`src/world/view-post-extras.js` | 0.017 | （第 55 批，浏览器验收）?fx=wallcards 墙根 574 张折卡已目视。 |
| `src/slotsolve.js` | `slots.html`<br>`src/core/wfc.js` | 0.021 | （第 55 批，浏览器验收）槽位表 + 27 变体缩略池 + 按 trace 逐帧播放、依赖链与冲突示例。 |
| `src/smear.js` | `src/world/view-post-extras.js`<br>`src/core/camera-motion.js` | 0.015 | （第 55 批，浏览器验收）?fx=smear 解析切向拖影接进渲染循环，与历史叠加并存；转动时外圈 p95 梯度 17.2→9.7，静止不变。 |
| `src/smokefx.js` | `src/core/smoke-order.js`<br>`src/life/effects.js` | 0.079 | （第 53 批）火焰卡片噪声 / UV 滚动 / mip 随龄 / cutoff 亮边 + 随火量 PointLight；透明穿插近似。 |
| `src/snapshot64.js` | `src/world/island-snapshot.js` | 0.021 | （第 53 批）World 剪影真值 64² 存储、crisp 着色器 CPU 孪生、IoU/edgeEnergy/peakGradient/bandPixels/rmse 对照、GPU 读回接口。 |
| `src/socketrock.js` | `src/core/wfc.js`<br>`wfc.html` | 0.045 | diagnoseTiles：多边形网格 AC 传播找死 tile 与无人接的接口；页面未显示诊断结果。 （第 60 批核对）上条说明已过时：wfc.html 已显示 diagnoseTiles 诊断结果。 |
| `src/spherefusion.js` | `src/sphere/planet-town.js`<br>`planet.html` | 0.021 | （第 55 批，浏览器验收）planet.html ?fusion=1 星球作为共享 World 显示，页面验收零错误。 |
| `src/spherehouse.js` | `src/sphere/planet-town.js`<br>`planet.html` | 0.011 | （第 55 批，浏览器验收）1–3 层房子按各层松弛角点变形（?floors=mixed），程序化模块。 |
| `src/splice.js` | `src/build/splice.js`<br>`src/core/world.js`<br>`src/world/save.js`<br>`src/world/app.js` | 0.032 | （第 55 批，浏览器验收）嵌入的房子进存档尾段、快照撤销、编辑器工具（?tool=splice / I 键）。 |
| `src/squadbanner.js` | `src/badnorth/squad-standard.js`<br>`src/badnorth/battle-g3.js` | 0.028 | （第 55 批，浏览器验收）竖旗横杆金球、金边燕尾旗、金饰盾纹替换 Battle 旗（standards 默认关），程序化。 |
| `src/squarehex.js` | `src/core/corner-footprint.js` | 0.071 | （第 53 批）cornerCutPlan 二分着色切角 + footprintMetrics（与原 runMetrics 一致）+ islandFootprints；只读未接 WorldMesh。 （第 60 批）接 WorldMesh：world.cornerFootprint / 环境面板「切角顶面」把切角轮廓细分进地形顶面扇形，面积守恒无洞，角缝压暗；混合网格退回 alt（tests/r60-squarehex-terrain.mjs）。 |
| `src/squigglefield.js` | `src/core/ornament-field.js`<br>`src/ui/ornament.js`<br>`ornament.html` | 0.02 | （第 55 批，浏览器验收）ornament.html 换用卷草场：四折镜像、扭动动画、扫光（?squiggle=1）。 |
| `src/storydatum.js` | `src/core/story-datum.js` | 0.05 | （第 53 批）共享 World 整数层下楼层线偏差 0；非整数塔基 datum 规则与 measureFacade/windowRows 已迁并测。 |
| `src/surfacedeco.js` | `src/core/surface-decoration.js`<br>`src/build/buildings.js` | 0.028 | （第 55 批，浏览器验收）门墙段并入长立面、立面绕拐角、archCutout 真挖拱洞。 （第 58 批）surfacedeco-api.js 原接口逐槽对拍 480 组；跨格整立面 quad 0→35、mixed 0→39，几何拱洞 quad 0→2、mixed 0→3。 |
| `src/surfaceshadow.js` | `src/light/surface-shadow.js`<br>`src/world/view-shading.js` | 0.049 | （第 55 批，浏览器验收）墙接收窄条、洞内地面射线阴影、贴形变顶面接进 View；洞内只有浏览器度量（205 纹素中 152 被挡）无清晰截图。 |
| `src/terracecliff.js` | `src/core/terrace-profile.js`<br>`src/terrain/soft-tops.js` | 0.04 | （第 55 批，浏览器验收）softTops 提供连续场；meshSlopeProfile 在真实网格上量平/软/陡。 |
| `src/terraceladder.js` | `src/world/battle-navigation.js`<br>`src/badnorth/battle-g3.js`<br>`src/core/ladder-climb-pose.js`<br>`ladder-climb.html` | 0.035 | （第 55 批，浏览器验收）寻路避薄平台 + 按横档的攀爬动画。 （第 57 批）补攀爬动作：右手→左脚→左手→右脚四拍、始终三点接触，真实岛 quad≥3/mixed 68 架（含 2 架薄悬平台）落点误差<1e-9；薄悬平台与端点体积接触第 55 批已有。能力 world.ladder-climb。 |
| `src/texelsnap.js` | `src/core/texel-skip.js`<br>`textures.html`<br>`src/core/leaf-atlas.js`<br>`src/life/leaf-surface.js`<br>`src/life/vegetation.js`<br>`leaf-surface.html` | 0.019 | 新增128²/32²植物保留区、连续texel采样及实际球冠/灌木接入；完整bakeAtlas/audit/植物素材、全场景一张atlas及一般mipmap仍待迁移。对象球面经度导数绕缝、区域边界半texel夹紧和远处均值淡出仅本地近似。 |
| `src/tileforce.js` | `src/core/module-patch.js`<br>`src/core/wfc.js`<br>`prefab.html` | 0.05 | （第 55 批，浏览器验收）spliceModulePatch 缝进已有网格（Euler=1）+ 两层 3D prefab 带 W/D/R/S socket。 |
| `src/tileplace.js` | `src/core/wfc.js`<br>`src/build/tile-assembly.js`<br>`assembly.html` | 0.008 | （第 55 批，浏览器验收）加权香农熵（默认关时逐字节一致）+ View 播放的拼装动画。 |
| `src/tilerepair.js` | `src/core/wfc.js`<br>`wfc.html` | 0.024 | 独立socket局部修复已补；范围外不变、原值优先、扩区/预算/失败回滚。完整建筑多格tile与增量传播性能另列后续。 |
| `src/topoline.js` | `src/core/grid.js`<br>`grids.html` | 0.016 | 保留确定性对边遍历，新增有向格/出边判环、停止原因、真实中点段与坏twin拒绝；1254走法及实际Canvas通过。原随机转侧边不据视频照搬；手柄/连刷、完整高度绘制与飞岛支撑规则仍待接入。 |
| `src/townmesh.js` | `src/build/buildings.js`<br>`src/core/courtyards.js`<br>`src/world/worldmesh.js`<br>`garden.html` | 0.03 | 本批202帧庭院复核，保留共享建筑/小径，新增按真实第2层墙体识别围合；桥下开口/地面开口/重封闭双网格通过。原作矮墙分区、精细门拱/形变边界、完整建筑模块与植物视觉不计完成。 本批333帧确认早期grass plots有高层台地分区，原帖树是未来计划；现有地面庭院不能替代完整高层地块/石边带，列后续。 |
| `src/traffic.js` | `src/world/battle-navigation.js`<br>`src/world/layerednav.js` | 0.028 | （第 53 批）L 弯 / T 岔 / 直廊对穿压测全到无死锁，体型重路由；分离仍软约束。 |
| `src/triGraph.js` | `src/core/trigraph.js`<br>`trigraph.html` | 0.018 | locate / edgeMap / clone / flip / legalize 迁入并实测；浮点谓词无精确算术。 |
| `src/triflowfield.js` | `src/world/navmesh-flow.js`<br>`navmesh-flow.html` | 0.082 | 面级流场 + 通口 + 漏斗 + 视线捷径接到共享导航面；未接 battle.js，未做方格流场对照页。 （第 58 批）接入 battle.js（flowMode:'poly'），方格/面级对照页 r58-flow-compare.html；卡步 quad 2884/2900（差 0.5%）、mixed 0/0；显示层 nav.poly-flow。 |
| `src/uidecor.js` | `src/ui/icon-ink.js`<br>`src/ui/icon-toolbar.js`<br>`ui.html` | 0.295 | 等墨量线宽接进共享工具栏；徽记只做折数闭合检查，未画徽记图形。 （第 60 批）徽记图形：emblemSvg 皇冠/六边底片/月桂/放射三角/内芯五层，ui.html 图标页 0°/90° 两枚并读回（tests/icon-ink.mjs、r50-page-entries-browser.cjs）。 |
| `src/uikit.js` | `src/badnorth/battle-g3.js`<br>`src/core/playful-layout.js` | 0.053 | （第 55 批，浏览器验收）俏皮指令条 + 每队单 Move 目标 + 地面标记，hold/retreat 真改小队目标（commands 默认关）。 |
| `src/unitbatch.js` | `src/badnorth/unit-batch-lod.js`<br>`src/badnorth/battle.js` | 0.014 | （第 53 批）原缺口过时（早已实例化）；补视锥剔除 + 小于 9px 简化显示（有渲染器时默认开）。 |
| `src/unitsnap.js` | `src/world/battle-navigation.js`<br>`src/core/unit-ground-height.js`<br>`src/badnorth/battle.js` | 0.026 | （第 53 批）楼梯踏面脚高接进每帧缓动 + 逐人悬空 / 埋入统计（停下均为 0）。 |
| `src/voxelao.js` | `src/light/bake.js`<br>`src/light/voxel-ao.js`<br>`src/world/worldmesh.js`<br>`ao-stages.html` | 0.027 | （第 53 批）flat/up/vertex/directional 四档 aoMode（六向遮蔽）；SSAO 原作已弃，不迁。 |
| `src/voxelflow.js` | `src/world/view-post-extras.js`<br>`src/core/wind-flow.js` | 0.036 | （第 55 批，浏览器验收）软法线对主网格调用；meshCollider 读实时形变网格（groundAt）。 |
| `src/voxelnav.js` | `src/world/fine-portals.js`<br>`src/world/layerednav.js`<br>`src/world/battle-navigation.js` | 0.033 | （第 55 批，浏览器验收）同 fine-portals：portal.width 让体型分档避开窄门。 |
| `src/wake.js` | `src/core/wake-sampling.js`<br>`src/life/boats.js` | 0.016 | （第 53 批）Wake/Ship 粒子：舷侧泡沫、淡雾、船头水花、Kelvin 角 19.39°，接进 Boats。 |
| `src/walkreach.js` | `src/terrain/walk-reach.js` | 0.039 | 共享 World 可走分量 + 沿路线补台阶 / 削台；加高可能切断低侧格与更低邻格的连接，个别图全岛可达比例下降；未接生成器默认流程。 |
| `src/wind.js` | `src/world/view-post-extras.js`<br>`src/life/atmosphere.js` | 0.046 | （第 55 批，浏览器验收）?fx=windflag 旗子 shader 采风场纹理，随风向转弯垂抖；小瑕疵：法线未随转。 （第 60 批）旗面法线随风向旋转与弯曲（重心切线解析导数，含原波与风抖波），浏览器 ?fx=windflag 编译渲染无错（tests/view-post-extras.mjs）。 |
| `src/wobbletex.js` | `src/core/sediment.js`<br>`src/terrain/terrainmesh.js`<br>`src/world/view.js`<br>`sediment.html` | 0.013 | 新增可精确逆Y剪切/世界坐标层理、岩壁专用mask及实际GPU验收，保留旧窄条。原作坐标场/完整纹样未知，通用3D逆场、原CPU曲率/面积漂移/缝差指标接口未逐一迁移，反射/阴影/轮廓仍旧几何近似。 |
| `engine/outline.js` | `src/world/outline-pass.js`<br>`src/world/view-post-extras.js`<br>`src/render/stroke-line-source.js`<br>`stroke-lines.html` | 0.071 | （第 55 批）屏幕空间描边接进渲染循环（?fx=outline），零报错、修掉云卡/水面假墨线；缺原片程序化笔触法线图 / 反差贴图作线源。 （第 57 批）补笔触法线反差/亮度反差/深度差三种线源，一像素线宽；平地几何法线 0 像素、笔触法线图出线（tests/stroke-line-source.mjs），能力 render.stroke-lines、显示层 strokelines。原片笔触贴图本身无出处，用程序化法线图。 |
| `engine/spritepack.js` | `src/core/uv-charts.js`<br>`src/core/uv-bake.js`<br>`uv-bake.html`<br>`src/core/chart-tight-pack.js`<br>`chart-tight-pack.html` | 0.021 | （第 55 批）填充率 0.158→0.31/0.48、零重叠，bakeChartPage 进共享 Atlas 并贴回；仍 <0.5（需墙带展开/图块合并），未接主场景 View。 （第 57 批）图块先转最小外接矩形方向再紧排，填充率 0.538（测试）/0.575（页面）、零重叠；显示层 uvtightbake 接共享 View，能力 asset.uv-tight-pack。紧排为工程补法，非原作算法。 |
| `src/flowfield.js` | `src/world/navmesh-flow.js`<br>`src/world/battle-navigation.js`<br>`tests/r57-flowfield-default.mjs` | 0.062 | （第 55 批）guardedFlowAt 解决鞍点（24/24 到达）；Battle 实测 quad 网格更慢，连续转向仍默认关。 （第 57 批）"默认关"已过时：第 115 轮起主战斗默认开；新测试锁住默认开、流向采用率 quad 95.5%/mixed 83.8%、可手动关。底层导航类单独构造仍缺省关（兼容）。 （第 58 批）导航面内连续人群流体 stepCrowd（密度压力 + 坡高）接 Battle crowdFluid 开关，显示层 nav.crowd-fluid 在共享岛上 90 步 0 个掉出网格。 （第 59 批）默认泊位让行死锁修复（berthClear 0.8，legacyBerthCheck opt-in）、卸船落海退回登陆格中心；r57-flowfield-default 改种子随机，41 种子 0 失败。 |
| `src/ballisticlut.js` | `src/core/ballistic-lut.js`<br>`src/core/trajectory-fan.js`<br>`ballistic-lut.html` | 0.832 | （第 57 批，node 测试 + 浏览器冒烟）弹道查表与轨迹扇复用 trajectory-fan；新增出射角读法，箭头平均误差 57°→10°（单支≤13° 残差）。能力 combat.ballistic-lut。 （第 58 批）按格烘焙 LUT 读角（同原版）：77 支平均 10.2°→1.08°，中位 0.30°，69/77 ≤1.5°；7 支差一个 8° 量化台阶（原版写入顺序未知）。 （第 59 批）约 1400 种烘表变体穷举（speed/g/dt/cell/顺序/取整/首写后写/超采样），当前参数最优 69/77≤1.5°、均 1.08°；余 8 支均为格界恰差一档，不可再降。 |
| `src/bindchain.js` | `src/core/bind-chain.js`<br>`bind-chain.html` | 0.872 | （第 57 批，node 测试 + 浏览器冒烟）绑定链求值/插值完整迁移，到位取终点值；能力 ui.bind-chain。注：node-graph-runtime 的 OnFalse 默认符号与原作不一致，未改。 |
| `src/bloodfield.js` | `src/badnorth/blood-field.js`<br>`blood-field.html` | 0.693 | （第 57 批，node 测试 + 浏览器冒烟）血迹场累积与显示层；能力 effects.blood-field。显示层为静态，未做增长动画。 （第 58 批）显示层随时间演化：0→1 s 0.53%、2 s 1.14%、8 s 2.83%、23.3 s 4.23%（update(dt)）。 |
| `src/buildanim.js` | `src/build/build-anim.js`<br>`build-anim.html` | 0.923 | （第 57 批，node 测试 + 浏览器冒烟）建造生长动画；能力 build.buildanim。 |
| `src/candleprops.js` | `src/life/candle-props.js`<br>`candle-props.html` | 0.961 | （第 57 批，node 测试 + 浏览器冒烟）蜡烛道具摆放；能力 build.candles。 |
| `src/cascades.js` | `src/water/cascades.js`<br>`src/water/coast-edges.js`<br>`cascades.html` | 0.791 | （第 57 批，node 测试 + 浏览器冒烟）岸边瀑布/冰帘条带接共享 World 海岸边；能力 water.cascades。原版冰帘覆盖率 14% 超片中 4.5–11%，如实复现。 |
| `src/courtyard.js` | `src/build/backyard.js`<br>`src/core/courtyards.js`<br>`backyard.html` | 0.819 | （第 57 批，node 测试 + 浏览器冒烟）围合后院复用 classifyCourtyards，写 World 且遵守 ctx.allowed；能力 build.backyard。 （第 58 批）build.backyard 在共享岛上匹配：补前 0 → 39 处。 |
| `src/darkcontour.js` | `src/core/darkcontour.js`<br>`darkcontour.html` | 0.861 | （第 57 批，node 测试 + 浏览器冒烟）暗轮廓描线，覆盖 11.3%、线宽中位 1px；能力 lines.dark-contour。3D 剪影用开放边近似。 （第 58 批）3D 剪影改真轮廓边（视线法向变号），立方柱测得 10 条。 |
| `src/decalfield.js` | `src/core/decal-field.js`<br>`decal-field.html` | 0.635 | （第 57 批，node 测试 + 浏览器冒烟）贴花沸腾场与显示层；能力 effects.decal-boil。16 格重复处有接缝。 （第 58 批）环绕采样平铺，接缝像素差 7.8→1.28、5.1→0.85、7.6→1.12。 |
| `src/distcontour.js` | `src/core/distcontour.js`<br>`src/core/distance-isolines.js`<br>`distcontour.html` | 0.754 | （第 57 批，node 测试 + 浏览器冒烟）距离场等值线；能力 grid.distcontour。世界边界也会出等值线。 （第 58 批）世界外不作距离源，假线 180.3/336.5→0，边界线长 104.8→0。 |
| `src/grassedge.js` | `src/core/grassedge.js`<br>`grassedge.html` | 0.904 | （第 57 批，node 测试 + 浏览器冒烟）草边抖动遮挡（0.010 对 0.041）；能力 lines.grass-edge。只迁沿边草卡。 （第 58 批）补全草卡（不止沿边）。 |
| `src/grassplot.js` | `src/build/grassplot.js`<br>`grassplot.html` | 0.861 | （第 57 批，node 测试 + 浏览器冒烟）草地块（37 块）；能力 lines.grass-plot。 |
| `src/icefringe.js` | `src/water/icefringe.js`<br>`icefringe.html` | 0.801 | （第 57 批，node 测试 + 浏览器冒烟）冰缘条带；能力 water.icefringe。相邻崖边交界处条带断开。 （第 58 批）按崖边链接合，交界最大缺口 ~24 px→~14 px，超限交界 5/6/6→0。 |
| `src/italianwires.js` | `src/life/italian-wires.js`<br>`src/core/wire-route.js`<br>`italian-wires.html` | 0.878 | （第 57 批，node 测试 + 浏览器冒烟）意式晾衣/电线复用 planWire；能力 build.italian-wires。 |
| `src/jobclock.js` | `src/core/job-clock.js`<br>`job-clock.html` | 0.797 | （第 57 批，node 测试 + 浏览器冒烟）作业时钟调度与显示层；能力 debug.job-clock。 |
| `src/lightcap.js` | `src/build/light-cap.js`<br>`light-cap.html` | 0.937 | （第 57 批，node 测试 + 浏览器冒烟）灯帽；能力 build.lightcap。 |
| `src/looptint.js` | `src/core/looptint.js`<br>`src/core/halfedge.js`<br>`looptint.html` | 0.818 | （第 57 批，node 测试 + 浏览器冒烟）半边环着色，按 halfedge 口径算顶点环；能力 lines.loop-tint。 |
| `src/lsystem.js` | `src/build/lsystem-dragon.js`<br>`lsystem-dragon.html` | 0.944 | （第 57 批，node 测试 + 浏览器冒烟）L 系统生长，写 World 且遵守 ctx.allowed；能力 build.lsystem-dragon。 |
| `src/meshmerge.js` | `src/core/meshmerge.js`<br>`mesh-merge.html` | 0.547 | （第 57 批，node 测试 + 浏览器冒烟）网格合并；能力 build.mesh-merge。 |
| `src/modulecensus.js` | `src/build/module-census.js`<br>`module-census.html` | 0.492 | （第 57 批，node 测试 + 浏览器冒烟）模块普查；能力 build.module-census。 |
| `src/occmask.js` | `src/core/occmask.js`<br>`occ-mask.html` | 0.709 | （第 57 批，node 测试 + 浏览器冒烟）占用位集掩码，修正原版位集字数越界；能力 world.occupancy-mask。 |
| `src/orderbadge.js` | `src/badnorth/order-badge.js`<br>`order-badge.html` | 0.640 | （第 57 批，node 测试 + 浏览器冒烟）小队命令旗布局，修掉原 layoutBadges 挤压重叠（4 对→0）；能力 ui.order-badge。 |
| `src/paintblotch.js` | `src/terrain/paintblotch.js`<br>`paintblotch.html` | 0.940 | （第 57 批，node 测试 + 浏览器冒烟）颜料斑块，贴图与像素计算逐像素一致；能力 lines.paint-blotch。3D 层无扇贝珠。 （第 58 批）3D 层补扇贝珠。 |
| `src/paletteauthor.js` | `src/core/palette-author.js`<br>`palette-author.html` | 0.814 | （第 57 批，node 测试 + 浏览器冒烟）调色板编辑；能力 build.palette-author。色带残差 σ 约为片中 75%。 （第 58 批）σ 按片校准为 (12.45, 4.0, 4.8)。 |
| `src/planetatmo.js` | `src/sphere/planet-atmo.js`<br>`planetatmo.html` | 0.640 | （第 57 批，node 测试 + 浏览器冒烟）星球大气散射壳；能力 effects.planetatmo。 |
| `src/quadmc.js` | `src/core/quadmc.js`<br>`quad-mc.html` | 0.916 | （第 57 批，node 测试 + 浏览器冒烟）四边形 surface nets；能力 terrain.quad-surface-nets。只处理 4 边交汇格角，3 边格角未做。 （第 58 批）补 3 边交汇格角。 |
| `src/quadsphere.js` | `src/sphere/quadsphere.js`<br>`quad-sphere.html` | 0.876 | （第 57 批，node 测试 + 浏览器冒烟）立方体球；能力 world.cube-sphere。 |
| `src/rimline.js` | `src/core/rimline.js`<br>`rimline.html` | 0.945 | （第 57 批，node 测试 + 浏览器冒烟）海岸边缘线闭环 ≥90%；能力 lines.rim。内收改为深度偏移。 （第 58 批）几何内收替代深度偏移。 |
| `src/skyfilm.js` | `src/core/skyfilm.js`<br>`skyfilm.html` | 0.869 | （第 57 批，node 测试 + 浏览器冒烟）天空膜层；能力 effects.skyfilm。 |
| `src/stilts.js` | `src/build/stilts.js`<br>`stilts.html` | 0.903 | （第 57 批，node 测试 + 浏览器冒烟）悬挑高脚柱；能力 build.stilts。共享测试岛无悬挑，效果在专用场景验证。 （第 58 批）共享岛上直接匹配：补前 0 → 12 处。 |
| `src/textureslots.js` | `src/core/texture-slots.js`<br>`texture-slots.html` | 0.455 | （第 57 批，node 测试 + 浏览器冒烟）贴图槽位；能力 build.texture-slots。32px 槽位为 96px÷3 推算。 （第 58 批）按片校准为 128 纹素图集。 |
| `src/tideflat.js` | `src/water/tideflat.js`<br>`tideflat.html` | 0.735 | （第 57 批，node 测试 + 浏览器冒烟）潮滩带；能力 water.tideflat。 |
| `src/timberframe.js` | `src/build/timber-frame.js`<br>`timber-frame.html` | 0.936 | （第 57 批，node 测试 + 浏览器冒烟）木构框架；能力 build.timberframe。 （第 58 批）共享岛上直接匹配：补前 0 → 60 处。 |
| `src/viewmodes.js` | `src/core/viewmodes.js`<br>`viewmodes.html` | 0.902 | （第 57 批，node 测试 + 浏览器冒烟）调试视图模式（墙根 AO 0.70<0.86），修 isRock 漏传层号；能力 lines.view-modes。 |
| `src/voxdebug.js` | `src/render/voxdebug.js`<br>`vox-debug.html` | 0.852 | （第 57 批，node 测试 + 浏览器冒烟）体素调试视图，环半径比 0.300（片中 0.297）；能力 effects.vox-debug。 |
| `src/waterline.js` | `src/water/waterline.js`<br>`waterline.html` | 0.710 | （第 57 批，node 测试 + 浏览器冒烟）水线描边接共享 World；能力 water.waterline。屏幕定宽 2px 在 3D 中按世界单位近似。 （第 58 批）shader 屏幕空间定宽：三档缩放 1.59/1.00/0.47 px→2.03/2.02/2.00 px（tests/waterline-browser.cjs）；斑点/阴影仍按世界单位。 （第 59 批）碎沫斑点与岛影改屏幕空间（按像素尺度），浏览器实跑通过。 |
| `engine/backlit.js` | `src/core/backlit-rim.js`<br>`src/world/outline.js`<br>`classic-world.html` | 0.048 | （第 58 批，实跑验证）逆光外壳着色器原样移植 + JS backlitRimTerm 对照（正对 0.959/背向 1/掠射 0.011），convertSRGB 选项复原原版换色；能力 effects.backlit-rim。同原版无阴影图遮罩。 |
| `engine/birds.js` | `src/life/birds-orbit.js`<br>`classic-world.html` | 0.073 | （第 58 批，实跑验证）原版环绕海鸥移植，900 帧实例矩阵与原版逐位一致；能力 life.birds-orbit（与 life/birds.js 栖息鸟并存）。 |
| `engine/butterflies.js` | `src/life/butterflies-orbit.js`<br>`classic-world.html` | 0.054 | （第 58 批，实跑验证）蝴蝶环绕 600 帧实例矩阵与原版逐位一致；能力 life.butterflies-orbit。 |
| `engine/islands.js` | `src/terrain/bn-island-field.js`<br>`src/badnorth/island.js`<br>`bn-island-field.html` | 0.036 | （第 58 批，实跑验证）bn-island-field.js 全部导出与原版 engine/islands.js 逐位对照（h/mat/slope/walkable/findPath/几何）。 |
| `engine/mesa.js` | `src/terrain/mesa-classic.js`<br>`classic-world.html` | 0.286 | （第 58 批，实跑验证）原版台地生成移植为 mesa-classic.js，数值与原版一致，classic-world.html 可切换；独立于主生成器 generate.js。 |
| `engine/meshcheck.js` | `src/core/meshcheck.js`<br>`grids.html` | 0 | （第 58 批，实跑验证）网格体检移植，报告格式与原版一致；实测 R 测试世界非流形边 106、边界边 40022（体检读数，非缺陷修复）。 |
| `engine/noise.js` | `src/core/noise.js` | 0.825 | （第 58 批，实跑验证）R 噪声为原版超集，400 采样逐位一致。 |
| `engine/normalsmooth.js` | `src/core/normal-smooth.js`<br>`src/terrain/shape.js` | 0.042 | （第 58 批，实跑验证）法线平滑移植：252 顶点平滑 248、焊接 1208，与原版一致。 |
| `engine/props.js` | `src/core/wall-props.js`<br>`src/build/buildings.js` | 0.011 | （第 58 批，实跑验证）墙面小物件移植，420/76 计数与原版一致。 |
| `engine/relax.js` | `src/core/cell-area-relax.js`<br>`classic-world.html` | 0.019 | （第 58 批，实跑验证）格面积松弛移植，2 轮移动 20456 点与原版一致；classic-world.html 开关（未替换主网格松弛）。 |
| `engine/roofs.js` | `src/build/roof-gable.js`<br>`classic-world.html` | 0.013 | （第 58 批，实跑验证）两坡屋顶几何移植，8 项与原版一致。 |
| `engine/splash.js` | `src/life/splash-rings.js`<br>`classic-world.html` | 0.033 | （第 58 批，实跑验证）落水水花环移植：外环峰值半径 2.325、泡沫冠 0.633 s 消失；能力 effects.splash-rings。 |
| `engine/terrain.js` | `src/terrain/terrace-classic.js`<br>`classic-world.html` | 0.149 | （第 58 批，实跑验证）原版梯田地形移植，数值与原版一致，classic-world.html 可切换。 |
| `engine/waterfall.js` | `src/water/waterfall-ribbons.js`<br>`classic-world.html` | 0.051 | （第 58 批，实跑验证）瀑布带移植：原版经典世界 89 处位置与几何一致，R 世界 57 处；能力 water.waterfall-ribbons。 |
| `src/birds.js` | `src/life/birds.js`<br>`alive-c2.html` | 0.999 | （第 58 批，实跑验证）屋脊栖息/受惊起飞/绕圈回落 17 条与原版对照；补 ridgeGeometryFromWorld，能力 effects.birds，实跑 96 只。 |
| `src/campaignmap.js` | `src/campaign/campaign-map.js`<br>`campaignmap.html` | 0.034 | （第 58 批，实跑验证）战役地图撒点/裁边/游走/支线逐行移植，26 条逐值一致；修原版 bandHalf 比例被当像素的崩溃。 |
| `src/cavepath.js` | `src/core/cave-route.js`<br>`cavepath.html` | 0.024 | （第 58 批，实跑验证）洞穴路径 CFG/measure/routeThrough/routeOver/archHead 等逐行移植，984 条逐值一致。 |
| `src/colorgamut.js` | `src/core/color-gamut.js`<br>`colorgamut.html` | 0 | （第 58 批，实跑验证）textures.html 原未实现；补 HSV 盒、Lab ΔE、separation/flatPalette/audit，28 条逐值一致。 |
| `src/contrast.js` | `src/core/contrast-cells.js`<br>`contrast-cells.html` | 0 | （第 58 批，实跑验证）逐边 Gauss-Seidel 反差场，15 条逐值一致；分离度 ≈0→0.35（与 Jacobi 版 contrast-field.js 并存）。 |
| `src/demo.js` | `src/world/townDemo.js`<br>`demo.html` | 0.966 | （第 58 批，实跑验证）补 generateDemo（legacy），5 种子 solid/colors 与原版逐格一致。 |
| `src/dfgrow.js` | `src/core/df-grow.js`<br>`dfgrow.html` | 0 | （第 58 批，实跑验证）SDF 逐层生长/擦除时间线移植，44 条逐值一致，墨量峰值 15.56%。 |
| `src/grasscards.js` | `src/core/grass-cards.js`<br>`alive-c2.html` | 0.026 | （第 58 批，实跑验证）沿草地边插卡、视线夹角淡出（地板 0.22）、随风摆，21 条逐值一致；能力 life.grass-cards，实跑 3095 张。 |
| `src/grid.js` | `src/core/kite-grid.js`<br>`kitegrid.html` | 0.031 | （第 58 批，实跑验证）风筝格网格生成与坏格体检/修复，21 条逐值一致（与主网格 buildQuadGrid 并存）。 |
| `src/learnpanel.js` | `src/ui/learnpanel.js`<br>`index.html` | 0.745 | （第 58 批，实跑验证）补 learnStats/statsHtml/findFeature，28 条与原版一致；首页恢复"学习进度（原版口径）"折叠区。 |
| `src/lightingcache.js` | `src/light/lighting-cache.js`<br>`lightingcache.html` | 0.036 | （第 58 批，实跑验证）多集合增量 LightingCache + reblurRect，restampNeighbours:false 时 80 条逐纹素一致；默认修复原版擦格清零邻格边界纹素缺陷（差 0.15/900 纹素→0）。 |
| `src/looptown.js` | `src/build/loop-support.js`<br>`alive-c2.html` | 0.019 | （第 58 批，实跑验证）空心环豁免支撑腿，27 条逐值一致；整圈 0 腿（关规则 47 腿）；能力 build.loop-support。 |
| `src/mandala.js` | `src/core/mandala.js`<br>`mandala.html` | 0 | （第 58 批，实跑验证）曼陀罗格移植，16 条逐值一致（ringRatio 实测 1.57，原注释 1.73 为原版偏差）。 |
| `src/mixedwfc.js` | `src/core/mixed-wfc.js`<br>`mixedwfc.html` | 0.032 | （第 58 批，实跑验证）三角/方形混排 WFC，47 条逐值一致（保留原版 sqModuleOK=0）。 |
| `src/navgrid.js` | `src/badnorth/voxel-nav.js`<br>`voxel-nav.html` | 0.104 | （第 58 批，实跑验证）VILLAGE/buildSolid/NavGrid/Squad 原样移植，寻路、可走面、小队推进逐值一致。 |
| `src/partsprites.js` | `src/ui/part-sprites.js`<br>`part-sprites.html` | 0 | （第 58 批，实跑验证）128×96 图集组装 32 种变体，drawImage 调用日志与原版一致。 |
| `src/piperepair.js` | `src/core/pipe-repair.js`<br>`src/ui/pipe-repair-draw.js`<br>`pipe-repair.html` | 0.011 | （第 58 批，实跑验证）管道修复算法与绘制拆分移植：5 种子漏口 11→0，generate/repair 逐值一致。 |
| `src/quadgrid.js` | `src/core/grid.js`<br>`src/core/trace-runs.js`<br>`grids.html` | 0.36 | （第 58 批，实跑验证）buildQuadGrid/buildMixedGrid 与原版四边形网格 31 条性质对照通过。 |
| `src/quadtex.js` | `src/core/quad-tex.js`<br>`quad-tex.html` | 0 | （第 58 批，实跑验证）四边形贴图：两片相似度 uniform 1.00→offset/flow 0.023，R 网格上 offset 模式 85% 边撕开。 |
| `src/reflstreak.js` | `src/water/refl-streak.js`<br>`refl-streak.html` | 0.011 | （第 58 批，实跑验证）镜像降采样 + 竖向拉丝（核 33×5），竖向梯度 1.81→1.07；底图用 2D 合成岛（R 无 bouncegi 渲染器）。 |
| `src/repeatbreak.js` | `src/core/repeat-break.js`<br>`repeat-break.html` | 0 | （第 58 批，实跑验证）四参混合去重复：自相关峰 1.000→0.315，低频结构保留。 |
| `src/scene.js` | `src/core/halfedge-debug.js`<br>`src/core/trace-runs.js`<br>`scene-overlays.html` | 0.247 | （第 58 批，实跑验证）半边风车/边界环/混合线框/体素壳/直线追踪调试层，labIsland halfedge 337 条 ok；能力 grid.halfedge-arrows、grid.mixed-tri-quad、world.voxel-shell。 |
| `src/terrainmesh.js` | `src/terrain/stepped-terrain.js`<br>`src/world/stepped-terrain-mesh.js`<br>`stepped-terrain.html` | 0.017 | （第 58 批，实跑验证）阶梯地形 position/color/aGlow/normal 与原版逐字节一致（软坡 1584 三角/179 坡/117 崖）；能力 terrain.stepped-soft-slopes（主地形仍为 soft-tops）。 |
| `src/town.js` | `src/core/town-graph.js`<br>`src/core/world.js`<br>`town-graph.html` | 0.17 | （第 58 批，实跑验证）Town 体素/颜色/区域/快照与原版一致，补 TOWN_TERRAIN/decorateCellsTown/buildCellIndexTown。 |
| `src/trace.js` | `src/core/trace-runs.js`<br>`scene-overlays.html` | 0.01 | （第 58 批，实跑验证）不规则格直线贯通逐值一致，labIsland 112 条（平均 10.54、最长 34）；能力 grid.straight-runs。 |
| `src/triflow.js` | `src/badnorth/tri-flow.js`<br>`tri-flow.html` | 0.025 | （第 58 批，实跑验证）TriField/FlowField/Crowd 三角流场与人群移动逐值一致。 |
| `src/triisland.js` | `src/terrain/tri-island.js`<br>`src/core/delaunay-2d.js`<br>`tri-island.html` | 0.037 | （第 58 批，实跑验证）三角岛 152 点 278 三角、最小角中位 48.95°、14 塔，算法逐值一致（色板改用 R 墙色板）。 |
| `src/rooftileband.js` | `src/build/roof-band.js`<br>`src/build/buildings.js`<br>`index.html` | — | （第 61 批，node 测试 + 浏览器冒烟）屋顶瓦带（横向分带 + 瓦缝墨线 + 抽象平色中点）常量与 2D paintSlope 逐字迁入 build/roof-band.js；主管线 buildRoofs 默认开（world.roofBands=false / reaPaint.roofBand=false / ?roofband=0 关）。测试 tests/r61-roof-band.mjs：关档同几何、开档投影面积守恒、墨线面积 9.4–9.6%（理论 0.12/5×4=9.6%）、脊亮檐暗；index.html 截图开/关差 15.2% 像素，与原作 screenshot-r50-roofband.png 同形。 |
| `src/roofband3d.js` | `src/build/roof-band.js`<br>`src/build/buildings.js` | — | （第 61 批，node 测试 + 浏览器冒烟）emitBandedTri 沿坡向 t=离檐距离/cap 把屋顶三角切成 5 带 + 4 层 ×0.55 墨线窄板（Sutherland–Hodgman 两次裁剪），轮廓不变；接 R buildRoofs 主坡顶路径（四坡 hipRoofs / skeleton / flatRoofs 路径不切）。建筑网格顶点 +70~82%。 |
| `src/blooddecal.js` | `src/badnorth/blood-decal.js`<br>`src/badnorth/battle.js`<br>`hit-fx.html` | — | （第 61 批，node 测试 + 浏览器冒烟）三层血迹贴图（16 档方向缓存）；battle.js ?bloodTex=1 接入（原作主战斗同为圆片，仅 combatlab 用）。 |
| `src/meleeblood.js` | `src/badnorth/melee-blood.js`<br>`src/badnorth/battle.js`<br>`hit-fx.html` | — | （第 61 批，node 测试 + 浏览器冒烟）核心团/外沿碎团/卫星点结构与 1.6× 拉长量测；喂 blood-decal。 |
| `src/hitfx.js` | `src/badnorth/hit-fx.js`<br>`hit-fx.html` | — | （第 61 批，node 测试 + 浏览器冒烟）命中特效（闪白/火花/顿帧）纯函数 + hit-fx lab，与原作 combatlab 同口径；主战斗 battle.js 命中反馈未切换到它。 |
| `src/butterflyflock.js` | `src/life/butterfly-flock.js`<br>`src/world/view.js`<br>`src/ui/environment-panel.js`<br>`scene-overlays.html` | — | （第 61 批，node 测试 + 浏览器冒烟）View 接入（?butterflyFlock=1 / 面板开关，默认关以免与 atmosphere 蝴蝶翻倍）；mixed 非四边形格点内判定已修。 |
| `src/butterflyorbit.js` | `src/life/butterfly-orbit.js`<br>`src/life/butterfly-flock.js` | — | （第 61 批，node 测试 + 浏览器冒烟）绕落点椭圆轨道 + 换点漂移；由 butterfly-flock 驱动。 |
| `src/churchporch.js` | `src/build/church-porch.js`<br>`church-porch.html` | — | （第 61 批，node 测试 + 浏览器冒烟）门廊几何 + lab；未接入 buildings 教堂门自动生成（R 教堂门洞已有独立实现）。 |
| `src/cliffrock.js` | `src/terrain/cliff-rock.js`<br>`cliff-rock.html` | — | （第 61 批，node 测试 + 浏览器冒烟）台地 buildTerraces/石块纯函数 + lab；共享地形悬崖仍走 R 既有 cliff 着色。 |
| `src/clifftexshade.js` | `src/terrain/cliff-tex-shade.js`<br>`cliff-rock.html` | — | （第 61 批，node 测试 + 浏览器冒烟）悬崖纹理明暗分档纯函数，供 cliff-rock lab。 |
| `src/fieldstripes.js` | `src/terrain/field-stripes.js`<br>`src/capabilities/r61-layers.js`<br>`field-stripes.html`<br>`scene-overlays.html` | — | （第 61 批，node 测试 + 浏览器冒烟）田地人字纹（glyph 模式）显示层 fieldstripes，?group=r61 可见。 |
| `src/groundpatches.js` | `src/terrain/ground-patches.js`<br>`src/capabilities/r61-layers.js`<br>`ground-patches.html`<br>`scene-overlays.html` | — | （第 61 批，node 测试 + 浏览器冒烟）后院色斑显示层 groundpatches。 |
| `src/lighthouse.js` | `src/build/lighthouse-tower.js`<br>`src/capabilities/r61.js`<br>`src/capabilities/r61-layers.js` | — | （第 61 批，node 测试 + 浏览器冒烟）灯塔几何 + 选址（岸线格∧top≥3 最高者，同分取离陆地质心最远，STUDY-INDEX 第 51 轮）显示层 lighthousetower。 |
| `src/multitile.js` | `src/build/multitile-ao.js`<br>`multitile-ao.html` | — | （第 61 批，node 测试 + 浏览器冒烟）多格 tile AO lab（重名改 multitile-ao；R 既有 build/multitile 多格塔不变）。 |
| `src/objexport.js` | `src/tools/obj-town-export.js`<br>`obj-town-export.html` | — | （第 61 批，node 测试 + 浏览器冒烟）整镇 OBJ 导出（重名改 obj-town-export），lab 下载。 |
| `src/palette15.js` | `src/core/palette15.js`<br>`palette15.html` | — | （第 61 批，node 测试 + 浏览器冒烟）15 色调色板纯数据 + lab。 |
| `src/pipeframe.js` | `src/build/pipe-frame.js`<br>`pipe-frame.html` | — | （第 61 批，node 测试 + 浏览器冒烟）管线框架几何 + lab。 |
| `src/plazapatch.js` | `src/terrain/plaza-patch.js`<br>`src/build/buildings.js` | — | （第 61 批，node 测试 + 浏览器冒烟）铺地按块同色 + 块缝，buildings 铺装路径默认开（world.plazaBlock=false 关）。 |
| `src/portraitcard.js` | `src/ui/portrait-card.js`<br>`portrait-card.html` | — | （第 61 批，node 测试 + 浏览器冒烟）单位头像卡 UI + lab。 |
| `src/shorefoam.js` | `src/terrain/shore-foam.js`<br>`src/water/shore.js`<br>`shore-foam.html` | — | （第 61 批，node 测试 + 浏览器冒烟）贴岸暗色接触带接入 water/shore.js（默认开，?shoreContact=0 关）+ 泡沫 lab。 |
| `src/terracewall.js` | `src/build/terrace-wall.js`<br>`src/capabilities/r61-layers.js`<br>`terrace-wall.html` | — | （第 61 批，node 测试 + 浏览器冒烟）挡土墙脚散石板显示层 terraceslabs。 |
| `src/towercrown.js` | `src/build/tower-crown.js`<br>`src/capabilities/r61-layers.js`<br>`tower-crown.html` | — | （第 61 批，node 测试 + 浏览器冒烟）塔冠显示层 towercrown（局部最高柱）。 |
| `src/langswitch.js` | `src/ui/lang-switch.js`<br>`lang-switch.html` | — | （第 61 批，node 测试 + 浏览器冒烟）中英切换 UI + lab。 |
| `src/undostack.js` | `src/ui/undo-stack.js`<br>`undo-stack.html` | — | （第 61 批，node 测试 + 浏览器冒烟）撤销栈纯函数 + lab（原作同为独立 lab）。 |
| `src/combatfx.js` | `src/core/melee-sweep.js`<br>`src/badnorth/battle-g3.js`<br>`src/badnorth/battle.js`<br>`src/core/anim-clips.js`<br>`src/core/keyframe-rig.js`<br>`src/badnorth/rig-figure.js`<br>`src/badnorth/battle-hitfx.js`<br>`anim-rig.html` | 0.034 | （第 55 批）旋转扫掠、刃碰墙遮挡、盾推力接进 Battle（meleeFx 默认关）；缺原作动作美术（只有程序化刃）。 （第 57 批复核）原作动作美术为版权资产，不补；6 个帖子已程序化覆盖。 （第 58 批）src/core/combat-poses.js 程序化劈/刺/格挡/受击姿态接 Battle combatPoses 开关，显示层 combat.melee-poses；原作动作美术仍不补。 （第 59 批）combat-poses 加倒地 death（0.45s，站姿→尸体姿四元数 slerp，回弹过冲 1.056，末帧与 battle 尸体矩阵零跳变）与僵直 stun（受 stunRemaining 驱动的晃动）；实战 quad/mixed 均触发。原作动作美术仍为版权资产。 （第 62 批，原创自创完成）不再以"版权资产"为由搁置：自行设计骨骼关键帧动作 src/core/anim-clips.js（14 片段 idle/walk/run/slash/thrust/block/hit/death/stun/fall/drown/climb/aim/shoot，17 通道缓动）+ keyframe-rig.js（步态相位锁步幅、支撑脚零打滑、上身动作叠下身、交叉淡化、正向运动学）+ badnorth/rig-figure.js；主战斗 battle-g3 默认开（?animRig=0 关），受击整队闪红 + 白尘 battle-hitfx.js 默认开（?hitFx=0 关）。tests/r62-keyframe-rig.mjs、r62-hitfx-battle.mjs；anim-rig.html。 |
| `src/floatprobe.js` | `src/world/float-advect-gpu.js`<br>`float.html`<br>`src/core/float-precision.js`<br>`src/world/float-gpu-caps.js`<br>`tools/float-backends.cjs`<br>`float-precision.html` | 0.211 | （第 55 批）WebGL2 实测 32F/16F/8 位 ping-pong 平流与 CPU 仿真一致（16F 差 1.9e-6）；只有 SwiftShader 一个 GPU，跨平台矩阵测不了。 （第 57 批复核）本机只有 SwiftShader，多 GPU 矩阵仍测不了。 （第 58 批）src/core/float-precision.js 7 种精度路径逐运算仿真 + float-gpu-caps.js 自报告：预测与 GPU 实测 32F 3.53e-8/3.55e-8、16F/8 位一致；真实多 GPU 矩阵仍无硬件。 （第 59 批）mergeDeviceReports 跨设备报告汇总（按渲染器去重、按存储/算术认领仿真路径、novel/mismatch 标记）+ float-precision.html 导入/本地存储矩阵表；float-matrix-browser 实跑 PASS。仍缺真机多 GPU 数据。 （第 62 批，真机实测）tools/float-backends.cjs 让 Chrome 走 SwiftShader / ANGLE-Metal（Apple M5 Max 真 GPU）/ ANGLE-GL / 有头默认 4 种后端，得 2 个真实渲染器 × 3 目标 6 行，CPU 预测与 GPU 实跑全部一致（artifacts/coverage/floatprobe-devices/matrix.json）。真机发现并修正：Metal fast-math 把 (a+b)-a 化简（尾数探针改独立 uniform，23 位）；Metal 着色器写 RGBA16F 截断，但 16F 线性过滤单元按 RTE 输出半精度 → 新增 halfFilterRounding 探针，pathFromCaps 以它为准（Metal 16F 预测 7.708e-4 vs 实测 7.748e-4）。tests/r62-floatprobe-devices.mjs。 |
| `src/spheretown.js` | `src/sphere/planet.js`<br>`planet.html`<br>`src/sphere/planet-taper.js` | 0.019 | （第 55 批）solver:shape 让共享角点分歧 0.095→0.007、墙最大倾斜 45°→28°；宽高原蘑菇化有几何下界，原模块目标形状无出处。 （第 57 批复核）球面墙体径向发散是几何下界，改代码不能消除。 （第 58 批）src/sphere/planet-taper.js wide:'taper'：蘑菇化比 1.631→1.287、1.296→1.073、1.704→1.430，不可解组件 6→0，倾斜 ≤30°；剩余为几何下界 1.07–1.43。 （第 59 批）复核：墙最大倾斜 28.4°/上限 30°，已达约束下几何下界 95%，测试加 ≥90% 断言；不再改算法。 （第 62 批，原创）复核推翻"几何下界"：28.4° 来自窄高原，宽高原岸墙瓶颈是防折叠系数 0.3 与平滑削幅。新增 wide:'guard' 护栏收分（planet-taper.js taperGuarded：大预算满额收分 → 逐格查翻折与相似误差 >0.3 回退 ×0.7，末轮退回 taper）：蘑菇化超额 0.287→0.128、0.073→0.033、0.430→0.355、0.123→0.041，0 翻折、倾斜 ≤30°、最大形状误差 <0.5；planet.html 解法「宽高原护栏收分」。tests/r62-spheretown-guard.mjs。 |

## B. 已重构、仍有缺口（0）

第 62 批 3 项全部自创完成，并入 A 节。

## C. 只按职责合并、未验证（0）

第 58 批已全部实跑验证并入 A 节。
