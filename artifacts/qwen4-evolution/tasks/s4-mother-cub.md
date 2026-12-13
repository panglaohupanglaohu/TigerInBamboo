# 阶段 S4：画境「一小一老」——年长母虎 + 幼虎

## 生物学事实（必须遵守）
老虎多数时候**独居**，不是狮群式群居。但**母虎会带幼崽共同生活一段时间**。因此做成「年长的母虎 + 幼虎」两只，不要做成多成体群居。对话里原有「虎女·兔母」叙事可保留，但画面上这两只虎是母子。

## 用户与评分目标
上一轮材质进化肉眼差异太小、动作/习性未落地。本阶段要让肉眼立刻看出：
1. 同框两只虎（一大一小）；
2. 幼虎在**模型比例、材质/配色、骨骼驱动观感、动作、习性**上与母虎可区分；
3. 幼虎会跟随/依偎母虎（习性）。

## 安全流程（监工/用户硬性要求，必须遵守）
1. **先备份**：在动手前，监工已把将改文件备份到 `artifacts/qwen4-evolution/backup/iter2-pre-cub/`（你不要删这些备份）。
2. **可关闭开关**：所有「一小一老」能力必须由 `config.tigerFamily.enabled` 控制；`enabled:false` 时画面与改前一只成虎完全一致。
3. **先覆盖层预览，再决定是否写入正式画境**：
   - 本阶段你改的是工作区 `frontend/` 源码（静态服务器直接读这些文件），因此**实现完成后不要自动晋升其它进化代**；
   - 监工会立刻用浏览器打开 `tiger.html` 截图验收两只虎同框与可区分性；
   - 若验收失败，监工会把报错回传让你修，或从 `backup/iter2-pre-cub/` 恢复；
   - 若验收通过，监工才会保留这些正式文件改动，并在报告中写明改了哪些文件、备份路径、如何一键回滚（从备份 copy 回去 + `tigerFamily.enabled=false`）。
4. **未确认视觉效果前**，不要提出删除备份或覆盖备份。

## 实现约束（监工侦察）
- 入口：`frontend/js/main.js` 里 `const tiger = new Tiger(scene, config, physics);` 只有一只。
- `Tiger` 类在 `frontend/js/tiger.js`：`createMoebiusTigerModel` → `applySwampTigerV2` → 异步 V3 蒙皮；`group`/`entity` 即 actor。
- 面板：`updateAgentPanel(tiger, rabbit, custom, pheasants)`；`tiger.html` 有 `#agent-tiger`（斑阑）与 `#agent-rabbit`（母亲·兔）。**不要把幼虎塞进兔子槽**。在 `#agent-panel` 增加幼虎行（或复用/扩展现有结构），显示「幼虎」状态。
- InteractiveEngine 构造吃 `{tiger, rabbit, pheasants,...}`；可把幼虎挂到 `engine` 或 `tiger.cub` 上，snapshot 的 actors 可增加 cub 字段（可选，不破坏现有字段）。
- `__dbg` 应暴露 cub 便于截图。

## 你必须输出的差异（建议，可细化）
在 `Tiger` 构造函数增加 `opts={ role:'adult'|'cub', mate?:Tiger }`（或等价设计）：
- **模型**：cub `group.scale` ≈ 0.42~0.55；可略抬高腿相对身高、头相对更大（幼体比例），但不要破坏 V3 蒙皮。
- **材质/配色**：cub 斑纹对比略软、底色略浅/偏暖奶橙（若走 V3 shader uniform 或 actor 上标记 `userData.age='cub'` 让皮肤分支处理；若改不动 V3，至少 scale+行为必须过关，并在 PLAN 说明配色限制）。
- **动作**：cub 步频更快、步幅更小，或行走时有轻微蹦跳感（改 cub 专用 gait 参数，勿大幅改动母虎默认手感）。
- **习性**：cub 以母虎为锚点跟随（距离 > 某阈值则跑向母虎；近则侧边依偎/停下玩耍短时）；不独立长距离巡逻；不主动捕猎（或极低频率）。
- **配置**：`config.js` 的 `DEFAULT_CONFIG` 增加例如：
  ```
  tigerFamily: { enabled: true, cubScale: 0.48, followDistance: 2.2, catchUpDistance: 5.5 }
  ```
  `enabled:false` 时 main.js 不创建 cub，画面与旧版一只虎一致。

## 面板与文案
- 成虎显示名可改为「母虎」或保留「斑阑」并在副标注明「母」；幼虎「幼崽」+ 状态（跟随/依偎/玩耍）。
- `tiger.html` 竖排标题可微改副标题为含「母子」——可选。

## 输出
用 FILE/PATCH 协议改：`frontend/js/config.js`、`frontend/js/tiger.js`、`frontend/js/main.js`、`frontend/js/ui.js`（面板），必要时小改 `frontend/tiger.html`、`frontend/js/interactive/InteractiveEngine.js`（actors 快照）。不要动 evolution 后端。
思考简短，把 token 留给代码。
