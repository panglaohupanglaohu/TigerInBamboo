# 与原版能力差距（按实际验收，非完成率）

第 65 批（先静后动）的剩余项：R 已先拆指定的 3 处关键模块，分别是岸线浪、建筑生长、战斗单位。REACode 还有 55 个静动混合文件，按影响排序：fusion / spherefusion、鸟和蝴蝶群、scene / app 装配与渲染循环、ballisticlut、fog / snow / waterfall / watervol / splash / smokefx / grasscards 的粒子推进。做法是先生成金样再拆，计划见 STILL-MOTION.md。这些文件现在都能运行，只是静和动还写在同一个文件里。

230 模块（第 62 批后，2026-12-03）：230 已验证、0 部分、0 静态确认、0 未覆盖；原作 150 个 html 页全部有 R 对应页（artifacts/coverage/lab-map.md）。第 61 批合并原作 234fee3ab 的 22 个新模块 / 16 个 lab，屋顶瓦带、岸线接触带、铺地按块同色默认进共享管线（证据 artifacts/coverage/r61-gaps.md）。此前：第 58 批 C 节 41 个模块实跑验证；第 59 批收小残差；第 60 批 7 个代码缺口以 opt-in 接进运行时。

第 62 批（自创批）把原先标"受阻"的 3 项全部按"学帖子思路、自己完成"做完，不再有部分覆盖：combatfx 自行设计骨骼关键帧动作（14 片段，默认进主战斗）；floatprobe 用本机 Chrome 4 种后端实测出 SwiftShader + Apple M5 Max Metal 两台真实设备、6 行预测全部吻合；spheretown 复核发现原"几何下界"判断不成立（瓶颈是防折叠系数），护栏收分 wide:'guard' 让蘑菇化超额再降 17–67%（证据 artifacts/coverage/r62-original.md）。仍如实保留的残差：ballistic-lut 8/77 支差一个量化档；spheretown seed7 星球超额 0.355（大陆近乎环球、收分受 30° 倾斜与形状护栏共同约束）；floatprobe 仅 2 台真实设备（本机能取到的全部）。 **待复核**：浏览器回归中 squad-footprint-battle、torch-fire-main 2 项失败，unit-shadow / unit-shadow-contact-disc / unit-tier / winter-battle-combo 4 项未跑，详见 artifacts/coverage/r62-original.md 的“回归状态”。

r63 遗留：`squad-footprint-battle-browser` 的“开→关→开回位”像素比对仍有 5px 噪声（疑似单位部件 LOD 压实，未证实），其余 r62 浏览器遗留项（torch-fire-main、unit-shadow、battle-unit-shadow、winter-battle-combo）已复跑通过。

第 59 批已收的小残差：r57-flowfield-default 改种子随机并修默认泊位让行死锁（41 种子 0 失败）；waterline 斑点/阴影改屏幕空间；clouddeck 远近模糊比 1.92→2.431（原 2.364）。ballistic-lut 余 8/77 支差一个格界量化档，已穷举约 1400 种烘表变体，当前参数最优（69/77≤1.5°），记为不可再降。

以下为历史条目（第 57 批及之前），**第 58 批补完**的在条末注明。


- 第 57 批各新模块的已知近似（不影响能力可用，按需再补）：ballistic-lut 单支箭头≤13° 残差；node-graph-runtime OnFalse 默认符号与原作相反（−226.9 / +226.9）未改；decal-field 16 格重复处接缝、blood-field 静态；icefringe 交界断开、waterline 2px 线宽为世界单位近似、distcontour 世界边界出线；rimline 内收改深度偏移、grassedge 只迁沿边草卡、paintblotch 3D 无扇贝珠、darkcontour 剪影用开放边近似；quadmc 未处理 3 边格角、paletteauthor σ≈片中 75%、textureslots 32px 为推算；stilts/timberframe/backyard 共享测试岛无匹配，只在专用场景验证。 **第 58 批补完**：17 项全部补完或给出可测近似（ballistic-lut 剩 7 支 8° 台阶）。

- src/surfacedeco.js：六类墙饰接实际建筑墙段：空/普通窗/长窗/门/装饰拱门/百叶，复用共享WFC并独立检查角色与邻窗规则；按墙宽用1–3槽，百叶只在相邻窗实际画出后绘制。双网格168/167墙段零求解失败，实绘217/300件，World不变与关闭恢复通过。旧505帧不重计，173/285；跨格整立面、真实拱洞及完整原接口仍缺。 **第 58 批补完**：跨格整立面 0→35/39、几何拱洞 0→2/3、原接口逐槽对拍 480 组。

- src/flowfield.js：479帧全核复用。通口前视与避让失败时合法前进接真实24单位，双网格6秒推进通过；完整连续面内/坡高与群体流体运动仍缺。 **第 58 批补完**：stepCrowd 面内连续人群流体接 Battle crowdFluid。

- src/depfill.js：复用已核656帧不重计。Priority-Flood改接真实多边形邻接/堆/岩石体素，双网格29/25格、出口树、幂等/恢复通过，生成器可选接入。连续微坡、湖水、原规则网格统计/侵蚀与河道重算仍缺，未验收所有生成特征组合。 本批6组真实生成seed1/7/19双网格非上坡出口/幂等通过，失效河段清除逻辑通过（未重新生成河道）。 **第 58 批补完**：original:true 微坡/8 邻湖/原规则统计/侵蚀，河道 replan 重算。

- src/boxtest.js：已核504帧不重计。共享3D SAT接真实泊位及14单位固定朝向直线扫掠走廊预留，交叉/平行逻辑与双网格6船15对无交通过。地形岸礁碰撞、动态调度与原二维裁剪/深度和完整规划仍缺。 **第 58 批补完**：scheduleDeparture 动态调度，死锁 hold 800→0 帧、重叠 260→0。

- src/clouddeck.js：近云投影接入共享World主材质及首页环境开关：复用真实云图集/实例锚点/时钟，沿阳光方向投影到不同高度的建筑与地形。双网格GPU开关恢复、自然31云团、隐藏停止通过。复用489帧不重计，173/285；固定轮廓近似，远云影/模糊/水与植被接收仍缺。 原高耸云体/完整三层仍缺。 **第 58 批补完**：远云半影/模糊，水面/植被/倒影共用云影（模糊比 1.92 vs 原 2.36）。

- src/ballistic.js：678帧全核，原Cost/Validity/半径实际变化，原注释24帧/静态参数不成立。保留现有无阻力游戏参数，提共享表/可调落角权重，修非格点目标垂直端点与越界夹取；1717例和双网格实际弓手通过。原表达式/独立Validity/drag及候选轨迹UI仍缺。 **第 58 批补完**：原表达式表/独立 validity/drag 积分/候选弧页，Battle ballisticDrag 开关。

（第 57 批时的下一批计划：连续导航面内流动/群体运动与填洼后完整河流重建，第 58 批已完成。）

- 河网重建最新：河网重建局部接入：迁移原版汇水累计策略，改用Priority-Flood出口树处理洼地；重新开槽并替换真实World河标记，平床导航读有效下游。双网格3种子共6组河格106/313/333和99/267/298，出口连通/单调/恢复通过。旧片不重计，173/285；完整球面坍缩/BFS缓坡、湖水和洞穴联合重建仍缺。 仅连续岩柱可重建，建筑/洞穴拒绝；首页更多能力有入口。 **第 58 批补完**：建筑/洞穴联合重建、湖水、球面 collapse。

- 原版并行新增 `src/islandpasses.js`（1669315384619540487）与 `src/terraceladder.js`（781957658597269506/1669315384619540487）：当前明确未覆盖，下一批先读实际算法/素材，不能仅凭已有等高线和楼梯命名标完成。（第 57 批已补完，见下两条末尾。）

- islandpasses最新：原版新增islandpasses局部迁入：台地层界/顶面线框/格边岸界共用真实World多边形端点和当前笼形变，双网格616/488层界段、2005/1454线框段、166/117岸界段，逐点投影/只读/编辑刷新通过。复用649帧不重计，175/285；完整环追踪/最终倒角一致性仍缺，木梯模块尚未迁移。 **第 57 批补完**：src/core/terrace-final-rings.js 每层闭合环逐边核对最终倒角，quad 997/997、mixed 560/560 缺失 0（能力 terrain.final-rings）。

- 跨层木梯最新：跨层梯长策略接真实共享导航几何：梯脚/台沿来自当前笼形变，按3D锚点长度画双梁与等距踏棍，可切回旧台阶。1000逻辑例及双网格84/96把实际木梯、有限坐标/World和导航不变/关闭恢复通过。旧109帧不重计，175/285；原薄悬平台、端点体积接触和攀爬动作仍缺。 **第 57 批补完**：src/core/ladder-climb-pose.js 四拍三点接触攀爬，quad/mixed 68 架落点误差<1e-9（能力 world.ladder-climb）；薄悬平台/端点接触第 55 批已有。

- 第 46 轮（2026-11-10）：refactoring-audit「部分实现（历史登记）」4→0。纯纹理灌木（src/terrain/shrub-texture.js，开关 shrubtex，能力 terrain.shrub-texture）、多格 tile 三维 WFC + 顶点体素 AO（src/build/multitile-wfc.js · multitile.html）、导航面内连续流场 + 百人（src/world/navmesh-flow.js · navmesh-flow.html）均为 node 验收；浏览器运行 / GLSL 编译未验，navmesh-flow 未接 battle.js，multitile 未接共享 World。 **第 58 批补完**：navmesh-flow 已接 battle.js（flowMode:poly），multitile 已接共享 World（越界 0）。
