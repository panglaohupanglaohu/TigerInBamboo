# 第 58 批：r57 已知近似 + 旧缺口补完证据（2026-12-01）

每项列：落点 · 补前→补后（实测）· 测试。剩余项写明原因。

## r57 已知近似（17）

| 项 | 落点 | 补前 → 补后 | 测试 |
|---|---|---|---|
| ballistic-lut 残差 | src/core/ballistic-lut.js | 77 支平均 10.2°→1.08°，中位 0.30°，69/77 ≤1.5°；**剩 7 支差一个 8° 量化台阶**（原版写入顺序/子步相位未知） | tests/ballistic-lut.mjs |
| node-graph-runtime OnFalse 符号 | src/core/node-graph-runtime.js | −226.9 → +226.9，initial 默认 = onFalse | tests/node-graph-runtime.mjs |
| decal-field 接缝 | src/core/decal-field.js | 接缝像素差 7.8/5.1/7.6 → 1.28/0.85/1.12 | tests/decal-field.mjs |
| blood-field 静态 | src/badnorth/blood-field.js | 静态 4.25% → 时间演化 0.53%(1 s)/1.14%(2 s)/2.83%(8 s)/4.23%(23.3 s) | tests/blood-field.mjs |
| icefringe 交界断开 | src/water/icefringe.js | 最大缺口 22.4/23.9/24.5 px → 13.8/14.0/12.7 px，超限交界 5/6/6 → 0 | tests/icefringe.mjs |
| waterline 线宽 | src/water/waterline.js | 1.59/1.00/0.47 px → 2.03/2.02/2.00 px（浏览器；node 读数 1.98/1.99/1.99）；**斑点/阴影仍按世界单位** | tests/waterline.mjs、waterline-browser.cjs |
| distcontour 边界线 | src/core/distcontour.js | 假线 180.3/336.5 → 0，边界线长 104.8 → 0 | tests/distcontour.mjs |
| rimline 内收 | src/core/rimline.js | 深度偏移 → 几何内收 | tests/rimline.mjs |
| grassedge | src/core/grassedge.js | 只沿边 → 完整草卡 | tests/grassedge.mjs |
| paintblotch | src/terrain/paintblotch.js | 3D 无扇贝珠 → 补珠 | tests/paintblotch.mjs |
| darkcontour | src/core/darkcontour.js | 开放边近似 → 真剪影边（立方柱 10 条） | tests/darkcontour.mjs |
| quadmc | src/core/quadmc.js | 补 3 边交汇格角 | tests/quad-mc.mjs |
| paletteauthor | src/core/palette-author.js | σ 校准为 (12.45, 4.0, 4.8) | tests/palette-author.mjs |
| textureslots | src/core/texture-slots.js | 32 px 推算 → 128 纹素图集 | tests/texture-slots.mjs |
| stilts / timberframe / backyard | src/build/{stilts,timber-frame,backyard}.js | 共享岛匹配 0/0/0 → 12/60/39 | tests/{stilts,timber-frame,backyard}.mjs |

## 旧缺口（9）

| 项 | 落点 | 补前 → 补后 | 测试 |
|---|---|---|---|
| depfill 湖/侵蚀/河重算 | src/terrain/depfill-grid.js | 对原版最大差 3e-4→0；平湖格（flatLakeCells）94/79/88→0；河格 quad 17→177、mixed 51→152 | tests/r58-terra-depfill-rivers.mjs |
| 河网重建 | src/terrain/river-network.js | 带建筑/洞穴抛错 → quad 河 184/建筑 106/洞 54/湖 7；球面 collapse 河 409 | 同上 |
| clouddeck 远云影 | src/light/cloud-shadow.js | 远云半影 + 模糊，水/植被/倒影共用；**远近模糊比 1.92（原约 2.36）** | tests/r58-terra-clouds.mjs |
| surfacedeco 跨格立面/拱洞 | src/build/surfacedeco-api.js | 跨格立面 0→35/39，拱洞 0→2/3，原接口 480 组对拍 | tests/r58-terra-surfacedeco.mjs |
| multitile 入共享 World | src/build/multitile-wfc.js | 越界 3293 格/删 25 栋 → 0/0 | tests/r58-terra-multitile.mjs |
| flowfield 面内/群体流动 | src/world/navmesh-flow.js stepCrowd | Battle crowdFluid 开关；层测试 90 步 0 掉出 | tests/r58-crowd-fluid.mjs、r58-nav-layers.mjs |
| navmesh-flow 接 battle.js | src/world/battle-navigation.js | flowMode:'poly'；卡步 quad 2884/2900、mixed 0/0 | tests/r58-poly-flow.mjs |
| boxtest 动态调度 | src/badnorth/landing-plan.js | 死锁 hold 800→0 帧；重叠 260→0，推迟 2 船 24 s | tests/r58-berth-schedule.mjs |
| ballistic 表达式/Validity/drag/UI | src/core/ballistic-table.js | fidelity 135 目标落空 37→0；积分最差误差 0.276%；r58-ballistic-candidates.html | tests/r58-ballistic-original.mjs |

另：combatfx 程序化姿态（src/core/combat-poses.js，tests/r58-combat-poses.mjs），floatprobe 精度仿真（tests/r58-terra-floatprobe.mjs），spheretown 收腰（tests/r58-terra-spheretown.mjs）。

## 仍剩（本仓库内无法消除）

- combatfx：原作动作美术为版权资产。
- floatprobe：本机只有 SwiftShader，无真实多 GPU 矩阵（仿真预测已与本机实测一致）。
- spheretown：宽高原蘑菇化几何下界 1.07–1.43。
- 小残差：ballistic-lut 7/77 支 8° 台阶；clouddeck 模糊比 1.92 vs 2.36；waterline 斑点/阴影世界单位。
- r57-flowfield-default 测试偶发失败（10 次 1 次，Battle 随机性），未定位。
