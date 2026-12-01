# 第 60 批证据

JEV 分类 206 个模块 gap：144 项已完成、62 项需要动手；逐条 grep 核对后确认 7 个真缺口，另有 2 条说明已过时。

| 项 | 结果 | 测试 |
|---|---|---|
| piercefloor → Battle | ?archNav=1：拱下净空接进 BattleNavigation。5 个世界中 checked 9 / open 9；把身高设为 50 时全部被拦。worldMesh 版本不符时退回旧逻辑 | tests/r60-battle-arch-terrain.mjs |
| overhangterrain → Battle | ?terrainCollide=1：脚点 pushOut + heightAt（snaps 22820、pushes 896，误差 <1e-6）。关闭时逐位旧路径 | tests/r60-battle-arch-terrain.mjs |
| voxelshadow → View | 「烘焙太阳阴影」：36555 顶点中变暗 23871 个；换方位后重烘；关闭后逐位复原 | tests/r60-bake-sun-view.mjs |
| uidecor 徽记 | 五层 SVG，月桂 36 叶，90° 闭合层为放射三角、内芯；ui.html 两枚 | tests/icon-ink.mjs、tests/r50-page-entries-browser.cjs |
| wind 旗面法线 | 法线随旋转和弯曲变化（解析切线）；浏览器 ?fx=windflag 共 131 个 program，0 个不可运行，无报错 | tests/view-post-extras.mjs |
| squarehex → WorldMesh | world.cornerFootprint：quad 网格 plan 模式 665 格；mixed 网格退回 alt，237 格。顶面面积守恒（相对误差 <1e-6），joint=1 时颜色守恒 | tests/r60-squarehex-terrain.mjs |
| rayvis → 顶点色 | world.rayvisTint：8562 个顶点被压暗，平均系数 0.769、最小 0.628；只压暗不提亮，关闭后逐位复原 | tests/r60-rayvis-tint.mjs |
| quadinf / socketrock | 说明已过时：infinite-stream.html 已有 origin 平移，wfc.html 已显示 diagnoseTiles 结果 | — |
| 全量 | 能力测试 73/73，node 测试 528 个全部 PASS | tools/test-capabilities.mjs |

仍为部分覆盖的 3 项不变：combatfx 原作美术、floatprobe 真机矩阵、spheretown 几何下界。
