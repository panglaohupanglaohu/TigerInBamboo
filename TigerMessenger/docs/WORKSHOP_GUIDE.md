# 双工坊接手 Guide

## 2026-12-19 能力规划实景选址

「中式木台选址」同时控制搭建、构筑对照、下方「查看游戏 3D 实景」和 BUILD-04 卡片。场景登记前可先选址，登记完成后对应按钮启用。月湖和苔庭定位到木台，莫西斯湖从岸边进入。水位、岸带演替和实景岸线核验只在选中莫西斯湖时显示；能力树抽屉内的岸线核验仍独立使用莫西斯湖。退出实景恢复原镜头，不修改系统工坊的场景选择。

适用：场景工坊、学习工坊及本地 Source/候选管线。用户授权每两小时测试优化，持续到用户暂停/取消。2026-11-04 建立；旧四小时窗口已结束，本授权是新的周期工作。任何接手 LLM 从本文件继续，不依赖聊天记忆。

## 2026-12-16 操作入口

- [系统工坊](../pipeline.html#scene) 先选场景看原景，进「编排管线」选层级和能力，在「对照与验证」核对效果。用「版本与记录」查历史。窄屏默认收起能力库，点击右侧「能力库」展开。
- [学习工坊](../pipeline.html#learning) 从「来源与重构」查看视频、源码和能力树，缺项进入「补学队列」。[能力规划](../pipeline.html?work=plan#learning) 单列跨场景目标和前置依赖。
- [Qwen4 工作台](../pipeline.html?work=grow#learning) 等场景注册完成，选择场景和能力层，扫描匹配项，再生成候选。通过副本验证后点「复用到工坊预览」，在编排页检查每步回执并对照原景。未确认可放弃。刷新后需要重新验证。游玩检验进入全屏时先按 Esc 再切换工坊。

## 接手顺序

0. **能力树 / 两库 / 游戏管线这条主线先读 `CAPABILITY_PIPELINE_GUIDE.md`**：项目目的、用户要求原话、REACode 与 REACodeRefactoring 怎么综合看、每轮必做的重算、现在的真实状态、后 20 轮与再后 50 轮的安排都在那里。本文件只管双工坊的周期测试与保护规则。

1. 读 `../AGENTS.md`、`PROJECT_HANDOFF.md` 最新段、本 Guide、`WORKSHOP_TEST.md`、`WORKSHOP_LOG.md`，学习接入任务再读 `pipelineLearningGuide.md` 与 `pipelineLearningTest.md`。需要项目全局改动时读 PLAN/TODOS/game-progress。
2. `git status --short` 确认并行改动；不能回滚别人未提交文件。原版 `townscaper-web/REACode`、`.workbuddy` 不动，不重复开展其他自动任务的视频学习。
3. 查最新测试目录 summary.json/browser.json。历史 PASS 不能充当本轮 PASS；缺少证据记 NOT_RUN，依赖缺失记 BLOCKED。
4. 执行统一测试入口，按矩阵补测试；选择风险最高的已复现问题修复，重测受影响项，追加日志和交接。不能只写计划。

## 入口与真实架构

- `http://localhost:8931/TigerMessenger/`：默认干净游戏与遥控；不要把编辑菜单再叠回游戏。
- `http://localhost:8931/TigerMessenger/pipeline.html`：场景工坊；顶部切学习工坊，`#learning` 可直达。
- 8931 当前是 `backend.main:app` 的 uvicorn，不是仓库根 http.server。backend/main.py 必须在 frontend `/` 兜底前挂载 `/TigerMessenger`、`/townscaper-web/REACodeRefactoring`、`/REA-agent/gifs`。不要更换域名/端口来“找回”用户存档。
- `src/scene-authoring/studio.js`：配方、撤销链、节点操作、游戏消息接口；`pipeline-model.js`：能力 ID 与参数白名单；scanner：只解析声明 JSON，不 eval。
- `learning-progress.js`：与三视图共用API校验快照，先构造成功再提交；失败保留旧资料并标stale。`learning-cache.js`以独立IndexedDB单槽保存最后成功学习快照，最多1.5MiB，重新校验后供离线重载使用；不访问或清理场景localStorage，不能代替定稿/历史版本存储。
- `learning-workshop.js`：通过同源learning-snapshot API与受限解析器读取原库七文件，不执行原库脚本。学习与场景操作同一recipe，切页保留iframe；60秒内复用，手动刷新更新整份资料。
- `workbench.js`：原编辑器 DOM 迁到父工坊，保留原事件和浅蓝图标栏；`experiment-session.js`：编码、实际 settings、recipe 同步保存/比较/恢复/定稿约束；`store.js`：不可变版本与定稿指针。
- `pipeline-bridge.js`：仅同源父窗口固定消息命令；不能接受任意代码。
- `pipeline-execution.js` 和 tools/scene-authoring/{run_pipeline,candidates}.mjs：仅确定性参数候选，完整配方遇缺失执行器必须拒绝；不是 AI 场景生成器。
- 8933 Source 桥只允许固定游戏 Origin 的 health/requests；8932 是独立 DSH 原型。Source 收件成功不等于 Worker 执行成功。

## 用户场景保护

用户已恢复湖上 Townscaper 建筑群，以此为基准，禁止自动初始化山地或重建场景。所有自动测试使用新 Playwright context，不调用 persistent profile，不碰用户浏览器 localStorage。测试中定稿仅作用测试上下文，不能代表用户验收。几何生成进入隔离候选，不能直接写游戏 World。已定稿版本不得随新版 pipeline 自动改变。

保存三类内容：开发配方、场景实验（编码+实际参数+配方+目标）、固定定稿。版本恢复前必须备份；存储失败不能误报成功；当前实景不同于所选版本时不得定稿。对象/区域锁尚未完整实现，现阶段保护整场几何，不能宣称支持局部锁。

## 每两小时执行协议

1. 查最新聊天、时间、日志和服务身份；不创建重复服务或重复调度。
2. 运行 `python3 TigerMessenger/tools/scene-authoring/test_workshops.py`（仓库根）。浏览器依赖见 TEST 文档。每次生成唯一 UTC 目录。
3. 浏览器测试失败先辨别产品缺陷、断线/资源不足或测试定位错误；保存原始失败，不把失败日志覆盖成成功。修复后新建证据目录。
4. 对照 TEST 矩阵检查脚本未覆盖项；每轮至少补最紧要的缺项或修一个已复现缺陷。没有合理收益则记录“无实现变更”及依据，不能为满足频次重写稳定功能。
5. 实际检查截图，观察和数值验证分别记录。模型/玩法/画面没验证就保留缺口，不以 JEV 或 HTTP200 代替验收。
6. 用 tools/jev/evaluate.py 提交不含凭据/图片/完整聊天的紧凑文本，保存输出或失败；JEV 只辅助分类。
7. 追加 WORKSHOP_LOG：时间、基线、发现、修改文件、命令、结果、证据、残余风险、下一动作。更新 PROJECT_HANDOFF 简要索引。
8. 常规不变状态安静；实质故障、重要完成或需要用户动作才通知。不得自动提交/发布。

## DSH 接手注意

安装在 `~/.local/share/tigermessenger-superagent`，源码 `source-6337fc823ce2`，固定提交6337fc823ce20251c8de8085948165c81aaa701e；旧 prototype 只有.git不可使用。项目内 dsh-local/upstream.patch、manifest、install_extension.py 保留可重放扩展。不得重新 clone/装依赖而覆盖工作。

先 `check_dsh.py --output <独立报告>`，不要输出 dsh.log（有bootstrap认证信息）。最后已验证独立profile零可路由模型，executor暂停，后来原生服务不可达；每次重新诊断，不照抄旧状态。配置模型应通过明确授权的本地配置，不从旧聊天或其他profile拷key。恢复executor前必须识别并排除 DIAGNOSTIC 测试请求；自动测试不提交真实模型任务。

## 自动任务与跨模型

本轮创建 heartbeat `automation-2`，名称“双工坊每两小时测试与优化”，间隔两小时。其他学习与归档automation保持不动。调度由桌面应用执行；Guide和测试脚本不等于系统已实现自动更换LLM。任何模型接手按以上流程继续；额度/凭据等阻塞记录后推进独立事项，不编造运行。用户暂停时用automation_update暂停此ID，取消时删除；不要重新创建副本。

## 场景能力库分类（2026-11-04）
左侧按地形、建筑、水、光、世界、生命、烟火、载具、战斗、基础与工具十个入口组织，默认只展示所选场景层。生命分天气/植被/动物；载具分船/飞行器/车。每层分“场景能力”与默认折叠的“待适配方法”，搜索跨层匹配并展开匹配方法。库原lane/group保存在provenance不改写；分类只是场景用途视图，不代表来源或执行升级。未知记录进入“基础与工具/来源待归类”，不能自动当生成器。capability-library.js集中定义分类及视图；新能力先补归类规则和真实源测试，不再追加无分类长列表。管线生命/烟火/载具节点标父层。撤销移除新增节点时检查选择器与inspector同步。

## 学习进度面板的可读性
进度卡只展开当前批次、摘要、更新时间和三个主来源链接；大批证据入口、历史完成、后续缺口分三组默认折叠。摘要最多三行，完整说明可单独展开；刷新保留三组展开状态，原库所有记录及来源链接仍可访问。不要把持续增长的源链接/任务全文重新铺到首屏。L08验证桌面滚回顶部后资料页签仍在首屏、证据展开可见及刷新保留状态；移动端用单列折叠组。

缓存适配器资源规则：同步IDB open拒绝必须进入与异步失败相同的finish清理，不能留deadline；已超时的version upgrade应abort，迟到成功只关闭连接，不发起事务；读取结果须等transaction complete才发布。可控时钟生命周期测试验证这些条件，不能仅凭界面仍可读就认为没有资源泄露。

## 场景分类必须驱动中央管线（2026-11-05用户再次纠正）
不只对左栏折叠分类：中央有按实际配方顺序编号的场景层导航和分层轨道，生命并列天气/植被/动物、烟火并列火/烟、载具并列船/飞行器/车。连续同层节点归在一条轨道，不能为视觉整齐改写旧配方顺序；若用户显式跨层重排导致同层不连续，则显示多个连续段，保持真实顺序。
选左侧场景层/中央层导航联动当前节点与参数，选中层滚到管线内部顶部，不滚动整页。新能力插在该层最后节点之后，无此层时追加，可撤销；学习工坊加入也用同规则。静态场景槽即使待适配也应直接展示状态，不把船/飞行器/车藏进底层方法。扫描出的底层方法留在折叠方法区，来源扫描另折叠，分类标题显示10类而非全部方法数量。搜索包括层名/子类/原来源字段。
收紧大标题，实景紧接管线，原编辑/版本菜单放在实景之后；顶部两工坊导航保持可达，原浅蓝图标栏和事件保留。管线箭头表示配方顺序，不表示已有生成依赖执行。入口CSS/模块已加scene-layers-r2版本，当前UI不能沿用旧的横向14卡片长队设计。

## 操作空间为视觉主角（2026-12-01用户要求，覆盖上节"实景紧接管线"的顺序）
系统工坊主栏顺序改为：状态条 → 实景（操作空间）→ 自动拼管线 → 管线。只用CSS `order`调整，DOM顺序不变。实景首屏可见面积约占视口1/3（1440×900约34%，1920×1080约36%）。高度由`.sys-main`的`--stage-h`控制。风格是晨光侧窗、哑光金属和原木（studio-refresh.css的R14段）。暗色主题里各样式表的硬编码暗色由theme-refresh.js的`darkGradeFor`统一调成暖石墨色。
顶部不再放长条：能力扫描收成气泡（R82由「夜间晨报」更名，手工触发；点开新标签的`scan.html`，完整渲染扫描报告Markdown，「明细」弹层看摘要，「重新扫描」复制命令）；当前默认收成徽章「默认 N · 待决定 M」，点它滚到实景下方的当前默认表，撤回/去处理都在表里。腾出的高度归实景（R15段，1440×900约36%，1920×1080约41%）。实景下方状态条用哑光面，不用木纹；能力库标题用粗体深色。

## 学习媒体预览（2026-11-05用户要求）
视频与笔记采用缩略图卡片：本地learn/thumbs/<帖子ID>.jpg，内容标题取现有title/name/笔记首句/原文，项目主题状态可读，ID作辅助。管线与能力的方法行也必须显示同帖缩略图。learning-video-card.js共用来源URL/缺图/无关联提示；lazy/async图像不算观看学习，不重生成或复制原视频。仅扩展笔记后保留一个原播放入口，不再加同功能播放按钮。缩略图不是模型改造结果或执行验收。

## 按钮职责与当前入口（2026-11-05）
实时能力只由“应用实时能力”执行；移除相同操作的“当前实验”。“对照原始参数”仅用于参数对照，随后可再次应用管线。进入编辑/游玩检验放在实景上方，移除版本区重复编辑入口及迁入编辑器的“返回玩家视角”。保留原建造模式开关，它控制建造交互状态。
“保存场景草稿”是完整实验的唯一保存入口，通过 tm.experiment.save-current 调用共用 session.save：保存当前实际 World、实际参数、配方与目标并做编码检查，绝不先应用配方覆盖手工调整。移除“保存实验快照”和“验证并保存当前”；编码检查通过仍不代表通行/性能验收。“保存管线配方”和原“保存菜单”范围不同，分别保留；“撤销管线/重做管线”与“撤销建造/重做建造”明确独立历史。
“草稿与定稿”打开并定位本页已有版本面板，不能另开 dev 游戏冒充版本入口。未连接时保存明确失败，不应产生空版本。S15隔离浏览器验证手调昼夜与配方不同仍按实际状态保存、只新增一个版本、重复按钮消失及本页版本定位；这不代表用户场景定稿或全部编辑操作验收。

草稿存储失败的验收边界：S16先在隔离浏览器经版本面板建立测试定稿，再只在游戏iframe中对版本键注入配额错误，验证失败提示、World/实际参数/配方及所有既有存储不变，恢复后显式重试仅新增一版。真实用户空间不足时不得自动清理旧版本、覆盖定稿或清空浏览器；提供导出/用户主动处理空间后重试。测试不能把编码检查成功显示成保存成功。

## 固定版本运行入口的验收边界
版本面板打开的是同源浏览器存档中的明确sceneVersion ID，游戏应读取该条World与实际settings，优先于本机工作区；缺失ID必须显示“固定版本加载失败”并明确当前工作区回退，不得标为固定版本成功。新窗口测试只能使用同一隔离context，不访问用户profile。S17在工作区写入不同有效场景模式编码作为标记，核对真实按钮、新游戏实际World/settings、缺失ID提示及版本记录不变，finally还原测试工作区；不是新造地形。
当前固定范围是场景数据与参数。代码、资源与依赖尚未封成不可变发布包，sceneVersion链接还依赖同源浏览器存储，不能宣称跨设备可用或已冻结代码/资源。模块更新后的真正重现性、用户通行/性能和玩法验收分别保留缺口。

## 启动卡顿的取证与修复顺序
先执行整套回归，再单独运行 tools/scene-authoring/profile_workshop_startup.mjs。保留原始CPU profile与汇总；通过CDP NavigationStart单调时间对齐父文档最长五项longtask，查看longTaskStacks，而不只看全程累计热点。累计云层采样时间高不代表它是最长连续阻塞；CPU采样有开销，CAPTURED不代表性能通过。
当前取证指向多个同步构建阶段：水晶V9/V10收尾、山体study、湖岸所有权/花园、湖沼构建等。优化优先拆分已定位的同步步骤、保留调用顺序并验证完整几何/材质/参数一致性，不能为缩短启动直接删模型、关掉已认可场景或改用户湖上建筑。先确认相关世界模块所有权与未提交改动；缺少保真证据时继续补证而非盲改生成算法。旧学习缓存/刷新超时和启动切页卡顿的根因分别保持状态，不能自动合并。

## 实景选择物件（2026-11-06，替代悬铃树专用按钮区）
主入口是实景上方“场景对象 → 在实景中选择物件”。开启后在画布单击实体表面，按当前相机射线的最近有效命中选择，拖动不选择；保持当前镜头并画局部有向高亮，右侧显示实际名称/类型。“定位选中对象”才重新取景，“返回整个场景”取消选择。名称目录默认折叠，按运行时记录动态生成并可搜索，不再有固定四树按钮或悬铃树专用标题。
合批植物按材质mesh保留原plant的顶点区间，face.a命中回溯真实悬铃树/柏树/蜀葵对象；目录来自当前植物集合而不是前端硬编码数量。其他可见mesh只读注册为运行时网格；InstancedMesh按instanceId区分且边界带实例矩阵。没有语义拆分的建筑/地形仍显示“体素合并网格（只读）”，不能冒充已分离单栋建筑。运行时UUID型ID不是跨版本稳定编辑ID。
选择模式阻止体素笔刷，暂停整场景apply/原始参数对照并隐藏建造面板；编辑/游玩先退出对象选择。当前只接选择、高亮和定位，移动/旋转/造型/叶色及对象修改保存尚未接通，选择不写配方/存档或定稿，不以网格只读选择冒充完整对象编辑器。
重要：植物几何已合批，逻辑Group无渲染mesh。边界在工厂合批前以局部mesh数据保留；bindBatchedObjectOwners用WeakMap保存合批来源区间而不改变任何原几何/材质。后续对象变换仍需基线buffer/候选、撤销、版本恢复和定稿契约，不能只移动空Group。其他物件的语义归属逐类接入，点击只能证明命中对象，不能证明独立编辑能力。


## 能力代码接入与本机 super agent（2026-11-06 用户要求：先让场景工坊能用）
用户要求：能力库是踏踏实实的代码而不是 agent skill；super agent 的 Worker 要真正跑通；场景工坊与学习工坊联动。落地方式见 `src/scene-authoring/README.md` 末节。要点：
- 新能力只在 `REACodeRefactoring/src/capabilities/` 写模块并在 registry 登记（meta/match/run + 来源视频），工坊刷新即出现在对应场景层，扫描即匹配物件，学习工坊对应视频出现「⚙ 能力代码」。不要再给工坊加只登记不执行的节点。
- 右栏流程：扫描场景能力 →（可选）在实景中点选范围 → Router 建议加入管线 → ⚙ 生成候选 → 看原始/看候选 → 写入当前场景（确认后，可在原编辑器撤销）/ 存为草稿 / 放弃。验证 fail 的候选按钮禁用。
- 原 Source 桥与 DSH 保留为右栏折叠的可选服务；本机执行链不依赖它们。自动测试仍用新浏览器上下文，不碰用户存档。


## 系统工坊：球系统 / 场景 / 物件三层管线（sys-r1）

pipeline.html 顶部四个标签：**球系统工坊 · 场景工坊 · 物件工坊 · 学习工坊**（`#planet` / `#scene` / `#object` / `#learning`）。
三层都是同一个 super agent 框架：Router → 改造 Worker → 验证 Worker，Watchdog 看着两个 Worker，经验按层记在本机。

| 层 | 作用对象 | 改造 Worker | 验证 Worker | 写入到 |
| --- | --- | --- | --- | --- |
| 球系统 | 星球配方（种子 / 海平面 / 网格细分 / 切图 / 分辨率） | `src/system-workshop/planet/transform-worker.js`：编译候选星球（compilePlanetV8，8 阶段） | `planet/verify-worker.js`：编译器 10 项检查 + 独立复算确定性 + 场景锚点不被淹 + 陆地比例 + 编译预算 | `tm.planet.final.v1`；`src/world/planetV8/runtime.js` 启动时只覆盖改过的配方项 |
| 场景 | 场景 World（体素 + 显示层） | `scene-authoring/agent/transform-worker.js`（REACodeRefactoring/src/capabilities） | `agent/verify-worker.js`：范围 / 手工建筑 / 承托 / 通行 / 几何量 | 场景工作区（草稿 / 定稿） |
| 物件 | 场景里每个可编辑物件的位置 / 朝向 / 大小 | `object/transform-worker.js` | `object/verify-worker.js`：数值 / 手工改动保留 / 位移预算 / 重叠不增加 / 不出界 / 隐藏不变 | 物件编辑记录（一步撤销，随场景草稿保存） |

公共运行时：`src/scene-authoring/agent/runtime.js`（Watchdog、WorkerSlot、超时重建重试、经验）；
球系统 / 物件层的编排：`src/system-workshop/tier-agent.js`；界面：`tier-workshop.js`。

### 能力目录与占位

`node tools/refactor/build-system-catalog.mjs <REACode> <REACodeRefactoring>` 生成
`src/scene-authoring/catalog/system-catalog.json`：把重构前（8765 learn.html，285 条）与重构后（8769，259 条）的学习记录
按三层工坊的分区放进各层管线泳道。每个节点取能拿到的最好一档：

- ⚙ 能力代码：可执行（目前场景层 8 个、球系统 5 个、物件 3 个）
- ● 重构版已实现 / ◐ 重构部分：REACodeRefactoring 有实现，待封装成能力代码
- ○ 原版占位：只有 REACode 的实现，节点里标着原版文件位置；重构完成后重跑脚本，节点原地升级

场景工坊左栏「系统目录 · 场景工坊」显示场景层的泳道；勾选 ⚙ 节点 = 插入场景管线。

### 测试

`node --test tests/system-workshop.test.mjs`（球系统海平面通过 / 淹没锚点失败 / 编译失败；物件松弛与手工改动保留；目录结构）。

## 能力成长与闭环（2026-11-14，lineage-r1）
先读 WORKSHOP_LOOP_PLAN.md。学习工坊默认页签是「能力成长与闭环」，系统工坊左栏默认是「能力线 · 时间」；二者与 8769 学习管线用同一个计算（REACodeRefactoring/src/core/capability-lineage.js）。直达：`pipeline.html?learningView=lineage&lineageLine=<线ID>#learning`；旧时间线页签用 `?learningView=evolution`。
改规则只改 capability-lineage.js 一处，随后跑 `node --test tests/capability-lineage.test.mjs`、`node tools/refactor/build-capability-lineage.mjs`（重写 CAPABILITY_LINEAGE.md）和 `node tests/capability-lineage-browser.mjs`。新增 src 模块后先跑 `node tools/refactor/build-system-catalog.mjs` 刷新目录快照。
新能力要排进能力线：meta 里写来源帖子 ID（场景 `sources`、球系统 `learn`、物件 `related`）或 `modules`；都没有的会落到「未关联能力线」。
上游学习任务会改 learn/data.js：partial 记录的 note / where 变化后其批注变「待复核」，capability-evolution.test.mjs 会失败，需要按新记录重评那几条（learn/pipeline.js.evolution.completionReviews），不能只改 sourceEvidence 让测试通过。
代际、到达位置和队列是导航，不是验收；不得据此把 partial 写成完成，或把推断归线的模块说成实现了该能力。

## 能力网与场景诊断（2026-11-15）
场景 import 变化或 vendor / 库更新后重跑 `node tools/refactor/scan-scene-consumers.mjs`，再跑 build-capability-lineage.mjs。新场景入口在该脚本的 SCENES 里归组。诊断里的「旧副本」只是字节不同：换库之前必须同机位对照，并把结论写进 tools/refactor/scene-consumer-notes.json；十二门徒的教训是最新库不一定更好看。直达：`pipeline.html?learningView=lineage&lineageScene=apostles#learning`。
十二门徒候选开关见 src/world/apostlesLook.js（默认关闭，不改认可画面与存档）；对照脚本 tests/apostles-look-browser.mjs。
学习工坊默认页是「能力地图」（`?learningView=map`，可带 `&lineageScene=apostles&lineageLine=terrain`）；长明细在「队列与闭环」（`?learningView=lineage`）。地图只放结论和下一步，新增内容先考虑放抽屉或明细页，不往首屏加文字。

## 学习工坊五阶段（2026-12-02，maturity-r6，取代上面的页签描述）
学习工坊按重构后的能力树（7 枝 × 27 条能力线）组织，顶部一排是五个阶段，阶段内再分子视图；原「更多资料」下拉已去掉。`?learningView=<视图 id>` 直达照旧，页面自动切到所属阶段。

| 阶段 | 子视图（视图 id） |
|---|---|
| ① 总览 | 能力地图 `map`（默认） |
| ② 能力树 | 能力树 `tree` |
| ③ 补学与嫁接 | 队列与闭环 `lineage` · 需求与能力组合 `roadmap` · 资产能力雷达 `radar` |
| ④ 来源与演进 | 时间线与能力演进 `evolution` · 方法登记·按能力线 `pipeline` · 视频与笔记 `videos` |
| ⑤ 代码对账 | 重构代码能力库 `code` · 模块职责·按能力线 `architecture` · 源码归类与差距 `inventory` · 全目录重构状态 `files` |

- 顶部统一指标条：27 能力线（BRANCHES）· 可执行能力去重数（capability-maturity.json `counts`，id=unique）· 原版文件（reacode-file-status.json `total`）· 重构模块（代码目录 modules）· 学习来源（learn items）。能力树/队列里的「已归线原版文件 / 已归线重构模块」只数归到某条线的部分，比指标条小是正常的。
- 阶段说明下方一行「数据日期」，列出当前阶段所用目录的生成时间；超过 7 天未重算显示橙色提醒，按 CAPABILITY_PIPELINE_GUIDE §5.2 重算。页面只读，不会自己重算。
- 「方法登记」「模块职责」两页按 枝 → 能力线 重新分组：方法按来源帖子所属能力线（`learning-line-groups.js` 的 `buildLineIndex`，与能力树同一套归属），模块按能力树的模块归属；跨线的条目在主线下出现并标「亦属：」。归不上线的放最后「未归线」组，不硬塞。原泳道/原分层只作为每条记录的小标签和折叠的「旧分组，仅作对照」保留，数据本身没改。
- 系统页签挂载晚于学习工坊：加载期间切到学习工坊不再被踢回系统工坊（system-tabs.js sys-r18 按当前 hash 判断）。
- 测试：`node --test tests/learning-line-groups.test.mjs`（归线逻辑 + 真实快照 ≥90% 归线）；浏览器测试切视图时先点阶段再点子视图（workshops-browser 的 `learnView`）。

## r63 学习工坊重做：四段学习管线

- 默认视图是「学习管线」：视频 → 初学 REACode → 重构能力 → 能力树，四列连线；点任一节点顺着连线前后追溯。子视图「逐个视频」（`pipeline.html?learningView=video#learning`）一页一个视频：视频（本地 mp4 直接播，没有就看帧 + 原帖链接）→ 学到什么 → 重构出的能力（演示 / 截图）→ 能力树位置 → 系统工坊实践结果。
- 数据唯一来源 `src/scene-authoring/catalog/learning-pipeline.json`，由 `tools/refactor/build-learning-pipeline.mjs` 生成（重算顺序见 CAPABILITY_PIPELINE_GUIDE §5.2 第 ⑧ 步）。页面只读不算数。
- 可执行能力 168 个，每个都在系统工坊真跑过一次（✓153 / ◐15 / ✗0）；18 个内置能力在能力树卡片里折叠列出，不计入可执行数。
- 测试：`node --test tests/learning-pipeline.test.mjs`；浏览器 `TM_BASE=http://localhost:8931 node tests/learning-flow-browser.mjs`；实践 `tests/capability-practice-browser.mjs`。浏览器测试在仓库根目录跑（否则 artifacts 写到错误目录）。


## 双工坊的两条验收线（2026-12-16）

| 主线 | 交付证据 | 受阻时 |
|---|---|---|
| 能力树生长 | 来源、可调用模块、资源条件、保护项、可复测试例、实景回执与跨场景复验分别记录 | 缺前提就标明缺项，保留上一次通过的阶段 |
| Pipeline 可用性 | 按用户操作从选场景到生成、副本验证、工坊预览、同机位对照、放弃。逐项检查可见性、实际执行报告和存档 | 记录在哪一步丢失操作或数据，恢复可撤回状态，修复并重放 |

负责人决定能力分解、依赖、接口、审查和最终验收。按任务核实本地 Qwen4 的适用范围。

- 已有证据可交给本机生成的内容包括登记能力配方、局部界面控件和有限范围的样式。仍需浏览器操作回归。
- 几何算法按函数交付，绑定真实索引、边界样例和反例。先审查源码，再接入隔离测试。不得用模型的自然语言结论认定实景通过。
- 跨场景拓扑、真实存档映射、自动写入、审美取舍还没有独立交付证据。保留人工验收，不自动提交或发布。
- 复测命令为 node tests/workshop-flow-browser.mjs、node tests/shore-check-browser.mjs、node tests/scene-growth-browser.mjs --smoke、node tests/tidal-quarters-browser.mjs。后三项需要本机游戏，配方测试还需要本机 Qwen4。

### 真实岸格和跨场景复测

在[能力规划](../pipeline.html?work=plan#learning)的「空间基座与水岸」点击「核验莫西斯湖实景岸线」，可放大点选格号。蓝线按地形与水位相交得到。三圈分别表示从岸线命中格出发，经最少 1、2、3 条共边能到达的地块。各圈允许空格只检查原地块许可和实心掩码，不能据此直接建造。计数按当前内存场景，不从用户磁盘读取其他存档。

在 [Qwen4 工作台](../pipeline.html?work=grow#learning)生成并复验后，点「复用到工坊预览」。从候选操作行点「进入对照与验证」，再点「对照原样」「看候选」「放弃」。自动回归使用 node tests/scene-growth-browser.mjs --smoke --target=moss 或 --target=apostles，默认 bookshop。该用例要求场景提供通用材质层。
