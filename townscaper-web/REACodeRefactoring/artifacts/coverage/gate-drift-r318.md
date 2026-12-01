# r318 · `-browser.cjs` 漂移门禁第 6 批（第 150–176 条 done，26 片 → 31 支）

- 脚本：`node tools/sweep-browsercjs-r316.mjs 150 176 artifacts/coverage/_sweep-browsercjs-r318-150-176.json`
- 口径：**串行**（并发 >1 出假红，r310 第 148 条）
- 结果：**25 PASS / 6 FAIL**，用时 18m50s。累计覆盖 **173 → 204 / 393（52%）**。

## 六条红（全部单跑复现，不是并发假红）

| 测试 | 单跑结果 | 读数 / 报错 | 初判 |
|---|---|---|---|
| `boat-corpse-browser.cjs` | FAIL（30s，稳定） | `Error: gore off failed`（`tests/boat-corpse-browser.cjs:24`） | 判据与 r309 溺水档冲突：`battle.js:1712` 的跳过条件是 `u.dead && view.goreOff && !u.drown`，**溺水尸体不摘**；本条夹具的「船上尸体」若带 `u.drown`，`mBody.count` 就不掉 1 |
| `field-plots-main-browser.cjs` | FAIL（47s，稳定） | `10/11`；唯一红「两块地条带方向不同 ≥10°」实测 **95° vs 95°** | **量具不可信**：`dirDeg` 是 10° 分桶的 argmax，两块地 `share` 只有 0.228 / 0.246（随机 1/18≈0.056，仅 4×），同时落进 95° 桶；同 run 另一条「各自接近轴投影 ±20°」能过是因为允许 **±90° 法向**（11.2°+90=101.2 与 95 差 6.2°）。两条断言互相矛盾 ⇒ 先重做方向估计（结构张量按幅值加权），别调阈值 |
| `garden-big-plot-browser.cjs` | FAIL（130s） | `waitForFunction Timeout 120000ms` | 未定位。单跑仍超时 ⇒ 页面侧烘焙超 120s 或等待条件永不成立（该片 r300 前是 PASS，属真漂移） |
| `garden-paths-door-first-browser.cjs` | FAIL（99s） | `waitForFunction Timeout 90000ms` | 同上，同类超时，未定位 |
| `quay-yards-plots-browser.cjs` | FAIL（51s，稳定） | `未开 quayyards 时不应有水侧封边`：`undefined !== 0` | **`quayyards` 是死开关**：`view-c07.js:176` 只写 `view.town.quayYards`，全仓**无人读取**（`grep quayYards src/` 仅两处，都是写入/注释）；`buildings.js:119` 调 `classifyCourtyards(world,{tops})` 从不传 `quayWalls` ⇒ `quaySealed` 恒 0 且 `build` 返回里也没这个字段 ⇒ 两条断言（`===0` / `>0`）在任何实现下都测不到东西 |
| `snow-windaround-browser.cjs` | FAIL（46s，稳定） | `纯天空带里提亮的雪点太少：179`（噪声 40 / 回位 41 / `skySum 58233`） | 信号存在（179 ≈ 4.5× 噪声）但低于阈值 ⇒ 阈值与当前雪量/亮度不匹配，需按噪声倍率重标，或查雪粒子数是否被后续轮次改动 |

## 结论

- **本轮不修**：四类都要动 `src/` 或重做量具，90 分钟窗口内做不完全套（现在只剩 ~20 分钟）。
  `quayyards` 死开关已定位到两行落点，下轮半小时内可接：`WorldMesh` 存 `quayYards` → `buildBuildings` 透传 →
  `classifyCourtyards(world,{tops,quayWalls})` → `build` 返回补 `quaySealed`。接完 `quay-yards-plots-browser`
  就是现成验收（另三条断言：院格翻倍 / 开口减少 / 草格+小径==院格）。
- 两条 `garden-*` 的 120s/90s 超时优先查「等待条件是否永不成立」，而不是加大超时 —— 后者会把真红拖成假绿。
- 六条全部按原状留在 `next`，**没有一条被标成 PASS**。

## 复现命令

```bash
NODE_PATH=/tmp/pw-shim:/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules \
  node tests/<上表文件名>       # 逐条串行，单条 30–130s
```
