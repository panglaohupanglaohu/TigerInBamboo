// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/butterflyorbit.js → R src/life/butterfly-orbit.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
// butterflyorbit.js — 蝴蝶：绕着"可能的落点"松轨道，再随机换点
//
// 素材 1270725616430530566（2020-06-10，第一条带蝴蝶的帖子）。
// 作者对算法的原话在紧接着的一条 1273520600221433857（2020-06-18）：
//   "Butterflies fly quite different from birds. Mine loosely orbit a potential landing spot,
//    and drift by randomly switching that spot. Additional world space noise adds variability
//    but also coherence (without boiding)."
// → 四件事，按顺序就是本模块的结构：
//   ① loosely orbit：不是圆周，半径带 ±25% 的正弦呼吸（"loosely"）；
//   ② potential landing spot：每只记住一个落点，绕它转，不是跟随目标；
//   ③ randomly switching：每隔 1.5–4s 有概率换点，换点即"漂移"（drift）的来源；
//   ④ world space noise，且 without boiding：不读邻居状态。噪声是**世界坐标**的函数，
//      所以邻近区域采到相近值 → 一群蝴蝶看起来同向，但彼此没有交互项。
//      这就是"variability but also coherence"的实现方式，也是本模块刻意不写邻域查询的原因。
//
// 尺寸/数量取自 1270725616430530566/f020.png（512×512）：
//   白色连通块 112 个（≥2px），中位面积 3px → 等效直径 1.95px ≈ 0.38% 画幅；p90 6.17px（近处）
//   → 所以单只画 2px 就够，近大远小靠 scale，不要画大。
//
// 「先静后动」拆分（STILL-MOTION.md 第③节）：本文件只做合成，导出名与行为不变。
//   静层 butterfly-orbit-still.js：value noise 场、BFLY 常量、个体出生参数 butterflyTraits、Swarm 初始散布 swarmLayout（全部冻结）；
//   动层 butterfly-orbit-motion.js：Butterfly（轨道推进 / 换点 / 噪声漂移 / 绘制）与 Swarm（群体推进 / 一致度），只读静层。

export { valueNoise, BFLY, butterflyTraits, swarmLayout } from './butterfly-orbit-still.js';
export { Butterfly, Swarm } from './butterfly-orbit-motion.js';
