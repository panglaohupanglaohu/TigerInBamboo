# 阶段 S3：按 AIDriveAI 71 分扣分项修 Evolution 页 + live 误显

上一轮评分 71/100（未达标，及格线 72）。扣分点与本阶段对应修复（愿景与六个维度保留，不要推翻）：

## 硬性验收（id 不变）
1. **fitness —**：`plan.dimensions[].fitness` 是**字符串判据**（不是 0~1 数字）。`#evo-vision` 里每个维度必须显示该字符串全文（可截断到 120 字加省略），**不要**再画假百分比条、不要显示 `fitness —`。
2. **机制 [object Object]**：`plan.mechanism` 是对象 `{overlay,evolve_loop,api,safety}`。渲染为可读摘要：一行 overlay 前 160 字；一行「进化回路 N 步」；一行「API M 个」；一行 safety 前 160 字。禁止 `String(object)`。
3. **耗时 —**：job attempts 里字段是 `latency_ms`（不是 `ms`）。显示为 `(latency_ms/1000).toFixed(1)+"s"`；补丁列表用 `applied`（数组，项有 `ok`/`path`/`err`）；语法结果用 `check`（`{ok,output}`）。
4. **回滚后仍显示已晋升**：`GET /api/evolution/state` 的 `live` 必须排除 `rolledBack` 的世代。`g4` 已 promote 又 rollback，live 应为空（除非另有未回滚的晋升）。`#evoLive` 在 live 为空时应显示 `画境世代：base`。
5. **并排对比太小/被面板挡住**：
   - `.evo-stage` 高度 ≥ 560px；`.evo-stages` 用两列等宽。
   - 加载对比时 URL 追加 `?evoCompare=1`（保留已有 query）。
   - 在 `frontend/js/evolution/stageLink.js`：若 `location.search` 含 `evoCompare=1`，页面加载后隐藏 `#ie-hud`、`#agent-panel`、`#hud`、`.vertical-title`、`.idea-orb`（`display:none` 或 `hidden`），并把相机切到 `follow`（点 `[data-preset=follow]`，可延迟重试 2~3 次直到按钮出现）。正式画境（无该 query）行为不变。
6. 选中世代后，对比工具栏旁显示一行提示：「对比模式已隐藏画境 HUD，便于看虎」。

## 允许写入
`frontend/js/evolution/evolution.js`、`frontend/css/evolution.css`、`frontend/js/evolution/stageLink.js`、`tools/evolution-api.mjs`（只改 live 过滤那一行附近）。

思考简短。不要在源码里写字面量协议标记 `<<<END>>>` 等。
