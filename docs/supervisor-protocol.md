# 监工统一入口与独立验收协议 v1（2026-12-13）

## 统一入口
- 所有监工（Muse 胖老虎、Grok Bot、其他 agent）派 TigerInBamboo 演化任务，必须走 `POST /api/evolution/evolve`（8931 服务），禁止直连 Strata `127.0.0.1:8081/v1/chat/completions` 派项目任务。
- 原因：工程约束（`frontend/js/evolution/tiger-contract.mjs` 竹虎运行约束）只在 Evolution API 层注入，直连 8081 不带约束，犯过的错误会重犯。
- 约束文件放仓库内版本化；改约束必须升版本号并在本文记录。
- 串行触发，绝不并行抢 GPU；每条任务写清父本世代，晋升前说清覆盖风险。

## 独立验收（晋升门槛，缺一不晋升）
1. diff 核对：只动白名单文件、动到目标代码、没回退既有修复；跑偏直接拒绝。
2. 数据验收：`artifacts/qwen4-evolution/tools/accept_tiger.cjs` 跑正式画境 ≥120 秒，判定 mappedOk（两虎 blenderSourceNode 映射节点 >0）、noFlip（耳不低于下颌）、fpsOk（平均 ≥30fps）、noErrors（已知 404 除外），四项全过。
3. 画面验收：验收脚本在 0/10/30/60 秒及结束时截母虎/幼虎侧面图，监工逐张真看头/下巴/耳朵/脖子/四肢落地步态运动/尾巴摆动/贴地。数据不能替代画面。
4. Qwen4 自报完成不算数；验收失败把截图与采样证据写进下一轮 notes/evidence 打回。
5. 用户要求「晋升看看」时可晋升，但必须标注未验收，不得记为过关。

## 用词
四肢是步态运动（迈步、支撑、离地），尾巴才是摆动。
