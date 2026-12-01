# 遮蔽阶段与分层烘焙全帧核验

793557992931266561（2016-11-01），README明确flat→up normal→vertex voxel AO→SSAO→directional AO，并称纹理/烘焙顶点色后可去掉SSAO。本地完整解码为6帧0–5，全部逐帧原尺寸看过：0平色剪影，1凸部/向上明暗，2明显体素遮蔽，3进一步凹处变化，4方向性色彩，5尾帧保持。原voxelao注释四帧遗漏阶段。原文能说明作者比较步骤，不能据此恢复SSAO或六标量公式。本片五阶段精确实现本批仍仅学习。

1168571866405097472（2019-09-02），README明确占用在分层mesh、每次修改重投影纹理、模糊并由vertex shader采样。全551帧0–550、sheet00–05逐格核验，原尺寸30/76/153/270/450/550看过。画面右侧建屋/转镜/增高，左上硬占用图与左下模糊图区随编辑更新；庭院闭环到高塔、分散小楼到多塔均可见。CPU格栅不是原GPU重投影，现有分层模糊烘焙是本地解释，保留成果不推倒。

共享WorldMesh新增setBakeLighting，独立设置本地遮蔽strength与彩色反弹bounce，改变时全量失效重烘；同状态不重复烘。默认参数与旧实现完全相同，非法参数原子拒绝。ao-stages.html嵌入实际小镇四种对照：原值、关闭本地烘焙、仅遮蔽、仅反弹。它不叫原文flat，关闭仍有实时光照/阴影；未伪造SSAO与方向AO模式，未搬原版高度场邻居伪装六向体素。

实际quad35313/mixed31746顶点，四阶段坐标逐项相同、World快照不变；三种对照颜色数组两两不同、恢复原参数后颜色数组逐项相同。quad颜色绝对差和：raw3129.75、AO972.41、bounce4102.16，恢复0；无pageerror，GPU drawCalls35，8张实际模式截图已看。坏参数不改配置/版本。既有24单位双网格精灵开关/停止及小镇/地形/融合回归也通过。原五阶段/动态GPU占用纹理/原AO算法仍缺；551片仅本地分层烘焙诊断局部验收。

本批两段共557帧；学习与局部代码验收分别计数。原版/.workbuddy只读，未同步游戏副本。


## 第 56 批（C04）

793557992931266561：补 SSAO（view-c04 SSAOPass：深度重建 + 16 半球核）；ao-stages.html 改成完整五阶段 ①flat ②up ③vertex voxel AO ④+SSAO ⑤directional，加白模开关与 `?stage=&white=`。截图 shots-r56/793557992931266561-stage-voxel.png / -stage-ssao.png。SSAO 无模糊遍、有颗粒。判定 done。 详见 [r56-C04-bn-world.md](r56-C04-bn-world.md)。

---

## 1168571866405097472 · r305 逐帧复核（551 帧 / sheet-00…05 全看）

- 帧数 / fps / 时长：551 帧 / 约 16.6–17 fps / 33.8s
- 联系表：sheet-00、01、02、03、04、05（6 张 100 格全看）
- 原尺寸回看：frame-0030 / 0076 / 0153 / 0270 / 0450 / 0550
- 原文：「A peek at my ambient occlusion approach. The occlusion lives in a layered mesh that's reprojected to a texture at each change. That texture is then blurred, and …」

### 逐帧观察（按区间）

| 区间 | 画面 |
|---|---|
| f0000–0055 | 建模从一块方台起步，逐条砌出墙与院；**左下角那块模糊灰图随每次砌墙变亮/变暗**（不是静态贴图）；左上小窗是**硬边占用格**（白底 + 黑点阵） |
| f0056–0160 | 墙体围出院落，出现第一栋带烟囱的房子；左下模糊图里的暗斑从墙角内侧扩到整个内院 —— 遮蔽确实跟着几何走 |
| f0161–0270 | 加高台、叠塔，**首例"闭环庭院"**（四周围合、中间天井）成形；左上硬占用窗同步多了外圈格 |
| f0271–0360 | 拆改：墙被推倒重排，左下模糊图短暂变浅再加深（重投影 + 重新模糊，不是逐帧累积） |
| f0361–0450 | 塔持续拔高，出现「分散小楼 → 多塔」布局；机位绕行，遮挡关系随之换 |
| f0451–0550 | 高塔 + 大院落定格；左下模糊图边缘始终是软过渡（说明模糊半径明显大于 1 texel），没有硬格感 |

关键点：片内**没有**「关掉遮蔽」的对照镜头（全片遮蔽一直开着），所以「本仓三种对照（原值/仅遮蔽/仅反弹）」不是复刻片内镜头，而是诊断用的额外视图 —— 这点旧账没写清。

### 判定

有机制，且是**三段流水线**：① 占用写进分层 mesh → ② 每次改动重投影到一张纹理（只改脏矩形，不整张重画）→ ③ 纹理模糊后由 vertex shader 采样。片内的「左下模糊图」是 ②③ 的可视化，「左上硬格窗」是 ①。

### 代码落点与差距

- `src/light/field-cache.js`：常驻分层场 + 脏矩形增量重投影；`src/light/bake.js` 的 `setBakeLighting`（strength / bounce 独立）；`src/world/view-shading.js` 采纹理；页面 `ao-stages.html`（`?stage=&white=`）。
- 做到：增量 ≡ 全量（逐纹素 ≤1e-9、写回区外字节不动）、三通道打包同源、四阶段坐标逐项相同、World 快照不变。
- 差距（如实保留）：**原 GPU 重投影 / 动态占用纹理仍未做**（本仓是 CPU 格栅 + 分层模糊，属本地解释）；片内的「模糊半径/核形状」不可反解；原文五阶段里的 SSAO/方向 AO 属另一条片（793557992931266561）。

### 验证（可重跑，r305 实跑）

```bash
node tests/ao-field-cache.mjs            # PASS：增量≡全量（≤1e-9）、写回区外零改动、dirty#1 1458 texels / dirty#3 3 rect、shape diff 16/64
node tests/ao-split-channels.mjs         # PASS：遮蔽/反弹通道逐值重构（≤1e-6），referee 可分离 maxAbs 1.11e-16
NODE_PATH=/tmp/pw-shim:/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules \
  node tests/ao-field-cache-browser.cjs  # PASS：首建 full→纹理；编辑 dirty 1 格（rect 64-75 × 75-93，W143 H150 layers8）；clean 不动；verify occ/cr/cg/cb/bits 全 maxDiff 0
```

旧账的「实际 quad35313/mixed31746 顶点、四阶段颜色数组两两不同」出自 `ao-stages-browser.cjs` / `ao-stages-five-baked-browser.cjs`（r56 那一批），本轮未重跑；如需复核请按这两支执行。
