# 第 57 批：原版新增 36 个模块迁入证据（2026-11-27）

范围：REACode 在 2026-11-26/27 新增、此前在 learn/coverage.json 中未登记的 36 个模块，以及 tools/pixprobe.mjs。原版只读，未改。

每个模块都有四样东西：目标模块代码、实验页（.html）、node 测试（tests/*.mjs）、capability registry 能力（src/capabilities/r57-*.js，显示层工厂在 r57-*-layers.js）。新能力会自动出现在 pipeline.html（读 registry.describeCapabilities）和 coverage.html（读 coverage.json）。

验收命令（均已通过）：

```
node tools/test-capabilities.mjs        # ✓ 全部 53 个能力通过
for t in <下表测试>; do node $t; done   # 各模块 PASS
node tests/pixprobe.mjs                 # 量帧工具
```

浏览器冒烟：各组实验页在 headless Chromium 中加载，零报错，截图已人工查看。

| 原版模块 | 重构落点 | 测试 | 相似度 | 说明 / 已知缺口 |
|---|---|---|---|---|
| `src/ballisticlut.js` | `src/core/ballistic-lut.js`<br>`src/core/trajectory-fan.js`<br>`ballistic-lut.html` | `tests/ballistic-lut.mjs` | 0.832 | 弹道查表与轨迹扇复用 trajectory-fan；新增出射角读法，箭头平均误差 57°→10°（单支≤13° 残差）。能力 combat.ballistic-lut。 |
| `src/bindchain.js` | `src/core/bind-chain.js`<br>`bind-chain.html` | `tests/bind-chain.mjs` | 0.872 | 绑定链求值/插值完整迁移，到位取终点值；能力 ui.bind-chain。注：node-graph-runtime 的 OnFalse 默认符号与原作不一致，未改。 |
| `src/bloodfield.js` | `src/badnorth/blood-field.js`<br>`blood-field.html` | `tests/blood-field.mjs` | 0.693 | 血迹场累积与显示层；能力 effects.blood-field。显示层为静态，未做增长动画。 |
| `src/buildanim.js` | `src/build/build-anim.js`<br>`build-anim.html` | `tests/build-anim.mjs` | 0.923 | 建造生长动画；能力 build.buildanim。 |
| `src/candleprops.js` | `src/life/candle-props.js`<br>`candle-props.html` | `tests/candle-props.mjs` | 0.961 | 蜡烛道具摆放；能力 build.candles。 |
| `src/cascades.js` | `src/water/cascades.js`<br>`src/water/coast-edges.js`<br>`cascades.html` | `tests/cascades.mjs` | 0.791 | 岸边瀑布/冰帘条带接共享 World 海岸边；能力 water.cascades。原版冰帘覆盖率 14% 超片中 4.5–11%，如实复现。 |
| `src/courtyard.js` | `src/build/backyard.js`<br>`src/core/courtyards.js`<br>`backyard.html` | `tests/backyard.mjs` | 0.819 | 围合后院复用 classifyCourtyards，写 World 且遵守 ctx.allowed；能力 build.backyard。 |
| `src/darkcontour.js` | `src/core/darkcontour.js`<br>`darkcontour.html` | `tests/darkcontour.mjs` | 0.861 | 暗轮廓描线，覆盖 11.3%、线宽中位 1px；能力 lines.dark-contour。3D 剪影用开放边近似。 |
| `src/decalfield.js` | `src/core/decal-field.js`<br>`decal-field.html` | `tests/decal-field.mjs` | 0.635 | 贴花沸腾场与显示层；能力 effects.decal-boil。16 格重复处有接缝。 |
| `src/distcontour.js` | `src/core/distcontour.js`<br>`src/core/distance-isolines.js`<br>`distcontour.html` | `tests/distcontour.mjs` | 0.754 | 距离场等值线；能力 grid.distcontour。世界边界也会出等值线。 |
| `src/grassedge.js` | `src/core/grassedge.js`<br>`grassedge.html` | `tests/grassedge.mjs` | 0.904 | 草边抖动遮挡（0.010 对 0.041）；能力 lines.grass-edge。只迁沿边草卡。 |
| `src/grassplot.js` | `src/build/grassplot.js`<br>`grassplot.html` | `tests/grassplot.mjs` | 0.861 | 草地块（37 块）；能力 lines.grass-plot。 |
| `src/icefringe.js` | `src/water/icefringe.js`<br>`icefringe.html` | `tests/icefringe.mjs` | 0.801 | 冰缘条带；能力 water.icefringe。相邻崖边交界处条带断开。 |
| `src/italianwires.js` | `src/life/italian-wires.js`<br>`src/core/wire-route.js`<br>`italian-wires.html` | `tests/italian-wires.mjs` | 0.878 | 意式晾衣/电线复用 planWire；能力 build.italian-wires。 |
| `src/jobclock.js` | `src/core/job-clock.js`<br>`job-clock.html` | `tests/job-clock.mjs` | 0.797 | 作业时钟调度与显示层；能力 debug.job-clock。 |
| `src/lightcap.js` | `src/build/light-cap.js`<br>`light-cap.html` | `tests/light-cap.mjs` | 0.937 | 灯帽；能力 build.lightcap。 |
| `src/looptint.js` | `src/core/looptint.js`<br>`src/core/halfedge.js`<br>`looptint.html` | `tests/looptint.mjs` | 0.818 | 半边环着色，按 halfedge 口径算顶点环；能力 lines.loop-tint。 |
| `src/lsystem.js` | `src/build/lsystem-dragon.js`<br>`lsystem-dragon.html` | `tests/lsystem-dragon.mjs` | 0.944 | L 系统生长，写 World 且遵守 ctx.allowed；能力 build.lsystem-dragon。 |
| `src/meshmerge.js` | `src/core/meshmerge.js`<br>`mesh-merge.html` | `tests/mesh-merge.mjs` | 0.547 | 网格合并；能力 build.mesh-merge。 |
| `src/modulecensus.js` | `src/build/module-census.js`<br>`module-census.html` | `tests/module-census.mjs` | 0.492 | 模块普查；能力 build.module-census。 |
| `src/occmask.js` | `src/core/occmask.js`<br>`occ-mask.html` | `tests/occ-mask.mjs` | 0.709 | 占用位集掩码，修正原版位集字数越界；能力 world.occupancy-mask。 |
| `src/orderbadge.js` | `src/badnorth/order-badge.js`<br>`order-badge.html` | `tests/order-badge.mjs` | 0.640 | 小队命令旗布局，修掉原 layoutBadges 挤压重叠（4 对→0）；能力 ui.order-badge。 |
| `src/paintblotch.js` | `src/terrain/paintblotch.js`<br>`paintblotch.html` | `tests/paintblotch.mjs` | 0.940 | 颜料斑块，贴图与像素计算逐像素一致；能力 lines.paint-blotch。3D 层无扇贝珠。 |
| `src/paletteauthor.js` | `src/core/palette-author.js`<br>`palette-author.html` | `tests/palette-author.mjs` | 0.814 | 调色板编辑；能力 build.palette-author。色带残差 σ 约为片中 75%。 |
| `src/planetatmo.js` | `src/sphere/planet-atmo.js`<br>`planetatmo.html` | `tests/planetatmo.mjs` | 0.640 | 星球大气散射壳；能力 effects.planetatmo。 |
| `src/quadmc.js` | `src/core/quadmc.js`<br>`quad-mc.html` | `tests/quad-mc.mjs` | 0.916 | 四边形 surface nets；能力 terrain.quad-surface-nets。只处理 4 边交汇格角，3 边格角未做。 |
| `src/quadsphere.js` | `src/sphere/quadsphere.js`<br>`quad-sphere.html` | `tests/quad-sphere.mjs` | 0.876 | 立方体球；能力 world.cube-sphere。 |
| `src/rimline.js` | `src/core/rimline.js`<br>`rimline.html` | `tests/rimline.mjs` | 0.945 | 海岸边缘线闭环 ≥90%；能力 lines.rim。内收改为深度偏移。 |
| `src/skyfilm.js` | `src/core/skyfilm.js`<br>`skyfilm.html` | `tests/skyfilm.mjs` | 0.869 | 天空膜层；能力 effects.skyfilm。 |
| `src/stilts.js` | `src/build/stilts.js`<br>`stilts.html` | `tests/stilts.mjs` | 0.903 | 悬挑高脚柱；能力 build.stilts。共享测试岛无悬挑，效果在专用场景验证。 |
| `src/textureslots.js` | `src/core/texture-slots.js`<br>`texture-slots.html` | `tests/texture-slots.mjs` | 0.455 | 贴图槽位；能力 build.texture-slots。32px 槽位为 96px÷3 推算。 |
| `src/tideflat.js` | `src/water/tideflat.js`<br>`tideflat.html` | `tests/tideflat.mjs` | 0.735 | 潮滩带；能力 water.tideflat。 |
| `src/timberframe.js` | `src/build/timber-frame.js`<br>`timber-frame.html` | `tests/timber-frame.mjs` | 0.936 | 木构框架；能力 build.timberframe。 |
| `src/viewmodes.js` | `src/core/viewmodes.js`<br>`viewmodes.html` | `tests/viewmodes.mjs` | 0.902 | 调试视图模式（墙根 AO 0.70<0.86），修 isRock 漏传层号；能力 lines.view-modes。 |
| `src/voxdebug.js` | `src/render/voxdebug.js`<br>`vox-debug.html` | `tests/vox-debug.mjs` | 0.852 | 体素调试视图，环半径比 0.300（片中 0.297）；能力 effects.vox-debug。 |
| `src/waterline.js` | `src/water/waterline.js`<br>`waterline.html` | `tests/waterline.mjs` | 0.710 | 水线描边接共享 World；能力 water.waterline。屏幕定宽 2px 在 3D 中按世界单位近似。 |

## 工具：tools/pixprobe.mjs

原版 tools/pixprobe.mjs（2026-11-26）用来给各模块 MEASURED 常量从帧图里取数。R 版拆成 `src/tools/pixprobe-core.js`（foam/badge/area/color/crop 纯函数，阈值与原版相同）和 `tools/pixprobe.mjs`（CLI，node 自带 zlib 解/编 PNG）。去掉了原版写死的 Chrome/playwright 路径和 /tmp/vidcap/probe.html 宿主页。`tests/pixprobe.mjs` 用合成图验证五种模式和 PNG 往返。

## 原版其余未落点文件的处理

目录生成器（TigerMessenger/tools/refactor/build-system-catalog.mjs）的 missingTargets 从 48 降到 0。其中 37 个是本批新模块与实验页；剩下 11 个属于学习流程工具或总览页，已在 `TigerMessenger/tools/refactor/reacode-target-aliases.json` 中写明对应落点和原因：

- `Townscaper.html` → `index.html` + `src/core/*`（单文件构建器已拆分成模块）
- `overview.html` → `architecture.html` / `coverage.html` / `pipeline.html`
- `oldclips.html`、`tools/add.mjs`、`tools/posters.mjs` → `learn.html` + `learn/data.js`（285 条记录收齐，含 48 条无原文老片）
- `tools/batch.mjs`、`tools/batch-ids.mjs`、`tools/player.html`、`tmp/cap/bsheet*.html` → `tools/extract-review-frames.py`
- `tools/pixprobe.mjs` → 见上节，已移植
