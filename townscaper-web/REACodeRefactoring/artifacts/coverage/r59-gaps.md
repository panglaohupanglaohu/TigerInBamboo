# 第 59 批证据

| 项 | 结果 | 提交 / 测试 |
|---|---|---|
| r57-flowfield-default 偶发失败 | 种子化 + 泊位死锁修复，41 种子 0 失败 | 73c8fdc6b · tests/r57-flowfield-default.mjs |
| waterline 斑点/阴影 | 改屏幕空间 | 91e204814 · tests/waterline-browser.cjs |
| clouddeck 远近模糊比 | 1.92 → 2.431（原 2.364） | 367c92473 · tests/r58-terra-clouds.mjs、tests/cloud-receiver-browser.cjs |
| ballistic-lut 8° 台阶 | ~1400 变体穷举，当前最优 69/77≤1.5°，余 8 支格界一档，不可再降 | — |
| floatprobe 多 GPU 矩阵 | 跨设备报告汇总 + 导入矩阵；缺真机数据 | 66db6fd8a · tests/float-matrix-browser.cjs、tests/r58-terra-floatprobe.mjs |
| combatfx 动作 | 倒地 / 僵直；倒地末帧 = 尸体矩阵 | 61f14b049 · tests/r58-combat-poses.mjs |
| spheretown 下界 | 倾斜 28.4°/30°（95%），加 ≥90% 断言 | 61f14b049 · tests/r58-terra-spheretown.mjs |
| REACode 复比 | 206 模块 / 89 lab 全覆盖，无遗漏 | — |
| module-parts-color 既有失败 | 补 r189 部位分色（屋顶/基座族签名色），12 项浏览器检查 PASS | tests/module-parts-color.mjs、tests/module-catalog-parts-browser.cjs |
| bary-prep 既有失败 | 冻结基线显式 areaPull:0，偏差 5e-15 | tests/bary-prep.mjs |
| 全量 | 能力 73/73，node 测试 524 全 PASS | tools/test-capabilities.mjs |
