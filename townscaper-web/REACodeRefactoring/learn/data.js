window.LEARN = {
  "projects": [
    [
      "badnorth",
      "Bad North 2017–19"
    ],
    [
      "townscaper",
      "Townscaper 2019–21"
    ],
    [
      "next",
      "第三项目 2021–25"
    ],
    [
      "other",
      "其他"
    ]
  ],
  "topics": [
    [
      "water",
      "水 / 岸线"
    ],
    [
      "grid",
      "网格 / 拓扑"
    ],
    [
      "light",
      "光照 / 阴影"
    ],
    [
      "terrain",
      "地形 / 岛屿"
    ],
    [
      "build",
      "建筑 / 模块"
    ],
    [
      "life",
      "植被 / 生物 / 装饰"
    ],
    [
      "texture",
      "贴图 / 风格"
    ],
    [
      "fx",
      "Bad North 玩法 / 特效"
    ],
    [
      "tools",
      "UI / 工具 / 工程"
    ],
    [
      "show",
      "展示 / 无技术说明"
    ]
  ],
  "labels": {
    "done": "重构版已实现",
    "game": "已用于 Townscaper",
    "engine": "已在 engine 实现",
    "both": "两边都用了",
    "partial": "部分实现",
    "ref": "学习参考",
    "todo": "未实现",
    "na": "与项目无关"
  },
  "items": [
    {
      "id": "839067977781768193",
      "date": "2017-03-07",
      "text": "",
      "topic": "fx",
      "project": "badnorth",
      "status": "done",
      "where": "src/badnorth/squad-hud.js · squad-hud.html",
      "note": "227帧全核（3张联系表+4张原尺寸）；战斗HUD两件：旗顶槽按存活比绿/黄/红缩短+受击左端闪红0.15s，击杀白色+10上升1s淡出、同队连杀合并；新建 squad-hud.js，缺献血泊尸体/木跳板/旗布摆动/接battle.js；【第62轮 A 类收敛】残差=血泊尸体/木跳板/旗布摆动等美术件与 battle 接线，HUD 两件机制等价，判为 done",
      "decodedFrames": 227,
      "reviewEvidence": "artifacts/coverage/839067977781768193-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          226
        ],
        "nativeRevisits": [
          0,
          100,
          150,
          220
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "队旗血量槽 + 击杀飘字（逻辑+浏览器）"
      }
    },
    {
      "id": "847717312912211970",
      "date": "2017-03-31",
      "text": "",
      "topic": "show",
      "project": "badnorth",
      "status": "ref",
      "where": "不涉及实现（角色外观分件本仓无对应模块）",
      "note": "374帧全核（4张联系表+3张原尺寸）；低多边形小人绕竖轴自转，循环切换绿方块头/蓝圆头/白尖盔/黄冠/棕尖帽/马脸共6-8套，中段头部换成绿→黄→红渐变=UV朝向检视；纯资产换装展示无机制",
      "decodedFrames": 374,
      "reviewEvidence": "artifacts/coverage/847717312912211970-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          373
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "883447205176238083",
      "date": "2017-07-07",
      "text": "",
      "topic": "fx",
      "project": "badnorth",
      "status": "done",
      "where": "src/badnorth/squad-footprint.js · src/badnorth/battle.js · squad-footprint.html",
      "note": "654帧全核（7张联系表复看2张+首核全看）；本轮补齐原note四条：①线网改按占位格并集边界走（unionOutline，凹形凹口保留：3格L面积0.538<凸包0.695、凹口0.157）②接进battle.js选中态并逐顶点贴world.top（偏差2.9e-8m）③旗顶白色菱形billboard（lift0.74、与相机点积1.0）④箭矢近白细轨迹线（飞行中生长0.0927、落定收掉）；血泊溢出下一层为过期账（r54 #bleedWall/#bleedAtFoot 已在）；?footprint=0 可关档；新测 tests/squad-footprint-cells.mjs + tests/squad-footprint-battle-browser.cjs（17项）+ squad-hud-browser.cjs（16项）全绿",
      "decodedFrames": 654,
      "reviewEvidence": "artifacts/coverage/883447205176238083-review-r157.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          653
        ],
        "nativeRevisits": [
          0,
          80,
          265,
          433,
          653
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "主战场选中占位线网：格边界轮廓/辐条/角标 + 贴地 + 旗顶菱形 + 箭矢轨迹线（像素 A/B + 关档）"
      }
    },
    {
      "id": "818857408848130048",
      "date": "2018-06-20",
      "text": "",
      "topic": "terrain",
      "project": "other",
      "status": "done",
      "where": "src/core/field-surface.js · field-surface.html",
      "note": "302帧全核（4张联系表+5张原尺寸）；白模黏土岛形态循环，柱顶半球/崖棱倒角/无一根方格边=占位场模糊后抽等值面，切换时先缩到消失再长成；新建 field-surface.js，做到崩解重组+平滑等值面，缺水面真倒影/暗色碎片/带状水线/坡屋顶细节；【第62轮 A 类收敛】残差=真倒影/暗色碎片/带状水线/坡屋顶细节，等值面崩解重组机制等价，判为 done",
      "decodedFrames": 302,
      "reviewEvidence": "artifacts/coverage/818857408848130048-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          301
        ],
        "nativeRevisits": [
          1,
          17,
          44,
          122,
          200,
          302
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "等值面 + 碎块崩解重组（逻辑+浏览器）"
      }
    },
    {
      "id": "832633189277409280",
      "date": "2018-06-22",
      "text": "",
      "topic": "terrain",
      "project": "other",
      "status": "done",
      "where": "src/core/field-surface.js · src/core/field-surface-c04.js · field-surface-3d.html · tests/field-surface-layered.mjs",
      "note": "192帧全核（sheet-00/01 重抽全看；三次崩解 f0035-45/f0079-89/f0152-65，末段塔+两排房子屋顶为平面硬棱）；补可重跑命令：field-surface.mjs、field-surface-layered.mjs（硬边 22/26 面轴对齐+4 面屋顶坡）、field-surface-browser.cjs 全 PASS",
      "decodedFrames": 192,
      "reviewEvidence": "artifacts/coverage/832633189277409280-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          191
        ],
        "nativeRevisits": [
          44,
          50,
          108,
          190
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "等值面崩解重组 + 房子硬边分层（r56 C04 的「房子硬边分层」开关）"
      }
    },
    {
      "id": "827561690896162816",
      "date": "2018-06-15",
      "text": "",
      "topic": "fx",
      "project": "badnorth",
      "status": "done",
      "where": "src/badnorth/battle.js · src/badnorth/flowfield.js · src/badnorth/blood-field.js · src/badnorth/island.js · index.html?scene=badnorth · blood-field.html",
      "note": "584帧全核（6张联系表+2张原尺寸）；Bad North 实机战斗：蓝方弓/步两队守台地，棕橙敌人沿同一条路径无限续流，接触点血迹扩大、末段清场；纯实机录像无工具界面，机制已在 badnorth/flowfield+battle+island，未改码；P4 回链：机制早已在重构库（流场同路续流 / 战斗 / 血迹场 / 台地岛），补写重构落点。",
      "decodedFrames": 584,
      "reviewEvidence": "artifacts/coverage/827561690896162816-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          583
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "展示片，只做实账"
      }
    },
    {
      "id": "837027901853810688",
      "date": "2018-06-18",
      "text": "",
      "topic": "fx",
      "project": "badnorth",
      "status": "done",
      "where": "src/life/smoke.js#tierStats · src/life/fire-coupling.js#burstPlan · src/badnorth/battle-c01.js#fireGlow · tests/fire-burst-tiers-browser.cjs",
      "note": "514帧全核（6/6联系表，r100 看过 + 本轮复核 sheet-00/01/04）；爆燃团三组高度（base/shaft/roll）在世界高度上净空 +0.41/+0.31、顶层上升 1.55× 底层、分层版烟团上沿 168→134px（0.18s）→123px（0.39s），单层对照只 −19px；新增只读探针 smoke.tierStats() + 新测 tests/fire-burst-tiers-browser.cjs（12 点曲线，点火后 12/12 档都能读到 3 组）",
      "decodedFrames": 514,
      "reviewEvidence": "artifacts/coverage/837027901853810688-review-r162.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          513
        ],
        "nativeRevisits": [
          83,
          84,
          86,
          90,
          95
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "爆燃三组高度的曲线读数 + 烟团上沿抬升 A/B"
      }
    },
    {
      "id": "817323301357948928",
      "date": "2017-01-06",
      "text": "",
      "topic": "fx",
      "project": "badnorth",
      "status": "done",
      "where": "src/badnorth/phalanx-formation.js · src/capabilities/p4c-layers.js",
      "note": "421帧全核；同一批素材的另一段：三团方阵远景缓慢推近到一队9人近景，看头盔/披风分层/头顶朝向gizmo与navmesh三角线框，全程不走不打不生成；纯资产与队形验收参考，队形缺口已在816743289500106752登记；P4 原创重建（combat.phalanx-formation）：看片自做三团 3×3 方阵槽位、身体/披风/头盔分层几何、头顶朝向 gizmo 与脚下 navmesh 三角线框；队形确定性与槽位不重叠见 TigerMessenger/tests/p4c-rebuilds.test.mjs。",
      "decodedFrames": 421,
      "reviewEvidence": "artifacts/coverage/817323301357948928-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          420
        ],
        "nativeRevisits": [
          0,
          80,
          160,
          240,
          320,
          420
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "816743289500106752",
      "date": "2017-01-04",
      "text": "",
      "topic": "fx",
      "project": "badnorth",
      "status": "done",
      "where": "src/world/battle-navigation.js#move · src/badnorth/battle.js#step · src/badnorth/battle-c01.js#columnStats · index.html?scene=badnorth&c01=column",
      "note": "431帧全核（5张联系表r361复看）；成列等距gap p50 0.196/p90 0.23、跨层竖列62对、拐角均速0.816(直段1.000)、到位4×2 8/8 maxErr 0.030、slides 3113/crawls 0/stuck 0 —— 与r174逐位一致；column-march-browser 16/16、battle-c01.mjs、navigation.mjs 全PASS；drift仅引导点123→126、拐角21→26（生成参数演化，判据全过）；无「仍缺」项",
      "decodedFrames": 431,
      "reviewEvidence": "artifacts/coverage/816743289500106752-review-r361.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          430
        ],
        "nativeRevisits": [
          1,
          430
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "成列等距 · 跨层竖列 · 拐角减速 · 4×2 到位"
      }
    },
    {
      "id": "816332161036984320",
      "date": "2017-01-03",
      "text": "",
      "topic": "tools",
      "project": "badnorth",
      "status": "done",
      "where": "src/core/trajectory-fan.js（dragModel/quadMarch/quadMaxReach/solveLaunch/launchGrid） · trajectory-fan.html(#model/?model=quadratic)",
      "note": "177帧全核（sheet-00/01 两页 + 0040/0100/0160 原尺寸4×裁切）；旧note三条缺口逐条核实：①「场景碰撞截断」撤销——全片场景无任何实体块，弧线只被地面线与视口截断（0040 右半3×裁切确认），按「片中没拍到的机制不记缺口」不冒充；②「二次阻力档」真缺口本轮落地：trajectory-fan.js 新增 dragModel linear|quadratic（RK4 + 落地回插 + quadMaxReach 缓存），throwArc/heightAtX/solveLaunch/launchGrid 全线透传，页面 #model 档位 + ?model=quadratic + 射程上界读数；片内不可判已量化：二次k拟合到同45°射程后两档最大差 1.89% 射程（0.0731单位≈2px < 25px划线），故给切换不硬选；③「第三行读不到」过期——4×裁切确认仅露字符顶部，Gravity 滑杆 r56 已有。新测 tests/trajectory-drag-model.mjs（7组）+ tests/trajectory-fan-drag-model-browser.cjs 10项 PASS；顺手修 tests/trajectory-fan-browser.cjs 的口径错（drag=0 射程按平地45°比，页面地面在画布下沿 → 改 (v/g)√(v²+2g|groundY|)）。无剩余机制缺口。",
      "decodedFrames": 177,
      "reviewEvidence": "artifacts/coverage/816332161036984320-review-r190.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          176
        ],
        "nativeRevisits": [
          1,
          40,
          100,
          160
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "阻力模型两档：线性解析解 + 二次 RK4（含查找表出射角与射程上界）"
      }
    },
    {
      "id": "810157485638189056",
      "date": "2016-12-17",
      "text": "",
      "topic": "tools",
      "project": "badnorth",
      "status": "done",
      "where": "src/core/route-preview.js · route-preview.html",
      "note": "510帧全核（sheet-00/02 + 原尺寸0200）；三条缺口全落地：moveCheckpoint 真指针拖方柄（unprojXZ 精确逆映射+贴地）、quadTriDiagonals 剖分线 a/b/alt（纠正矩形两对角线等长、无短/长档）、accumulateTrail 栅格去重累积；页面三轴gizmo+?tri/?acc/?ink；tests/route-editor 37 项 + route-editor-browser 20/20（真鼠标位移1.775、埋0、累积0→257、剖分线差6794px），回归 route-preview 两测全过；仅剩美术差（正交俯视/棕色材质/点径比例）",
      "decodedFrames": 510,
      "reviewEvidence": "artifacts/coverage/810157485638189056-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          509
        ],
        "nativeRevisits": [
          0,
          200
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "路线采样编辑器：拖检查点重采样/剖分线/累积轨迹"
      }
    },
    {
      "id": "807135253215199233",
      "date": "2016-12-09",
      "text": "",
      "topic": "show",
      "project": "townscaper",
      "status": "ref",
      "where": "不涉及实现",
      "note": "181帧全核；红砖体素城堡成品转台，机位缓慢绕行下压，少数方块角有黄色体素角标记与水面板，全程不增不减不生长，无 UI；纯展示，与原版实现无关",
      "decodedFrames": 181,
      "reviewEvidence": "artifacts/coverage/807135253215199233-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          180
        ],
        "nativeRevisits": [
          0,
          20,
          65,
          140
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "797844857821732864",
      "date": "2016-11-13",
      "text": "",
      "topic": "build",
      "project": "townscaper",
      "status": "done",
      "where": "src/world/voxel-ghost.js（roofProps/propStats/airDepths/interiorTone）· voxel-ghost.html（?props/?grad）",
      "note": "117帧全核（2张联系表+0116塔顶/拱洞4×裁切）；屋顶小件落地（天线12/栏杆齿320/圆盘2/露台小树2，逐件基格实体、无悬空无被埋）＋室内光进深渐变落地（airDepths 泛洪 + interiorTone(ref 9)，浅 depth4→深16 亮度 206→171；粉色像素亮度跨度 10.4→21.4、最暗 156.6→134.1）；小件开/关差分 30903px、噪声 0、关→开→关逐字节幂等；美术差：小件为体素替身、齿密度低于原片",
      "decodedFrames": 117,
      "reviewEvidence": "artifacts/coverage/797844857821732864-review-r186.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          116
        ],
        "nativeRevisits": [
          1,
          50,
          116
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "屋顶小件（天线/圆盘/栏杆/露台小树）+ 室内光进深渐变"
      }
    },
    {
      "id": "794993371261665280",
      "date": "2016-11-05",
      "text": "",
      "topic": "build",
      "project": "townscaper",
      "status": "done",
      "where": "src/world/voxel-ghost.js（groundPlants/plantStats + r186 的 airDepths/interiorTone）· voxel-ghost.html（#plants / ?plants=0 / plantSpots）",
      "note": "158帧全核（2张联系表+本轮回看原尺寸0060/0090/0120/0150）；核实纠正：树不在露台而在底板广场（r183记错层次）——新增 groundPlants()（底板格+离墙≥1.45格+间距≥1.7格，9棵、花池、s 1.55–1.85≈1.5–2格高）＋plantStats（buried 0/floating 0/底板可用格161），页面 #plants＋?plants=0＋plantSpots/plants 探针；顺带修小件屏幕半径少乘 PROJ.scale 的换算 bug（树干细针顶小点→圆冠+花池）。读数：开/关差分 3003px、98.0% 落在树投影矩形、噪声 0、开→关→开像素 0 且截图逐字节相同、与屋顶件解耦 32465/2916px；室内进深渐变沿用 r186 机制并回归（跨度 21.4 vs 10.4、最暗 134.1 vs 156.6、探针 4/11/16→206/180.3/171.3）。bandHeight 片内不可测按 r97 标定保持 3 层（标定差非机制缺口）；美术差：树为程序化替身、后排树被塔身遮挡",
      "decodedFrames": 158,
      "reviewEvidence": "artifacts/coverage/794993371261665280-review-r187.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          157
        ],
        "nativeRevisits": [
          1,
          60,
          120,
          157
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "基座广场树列（含花池）+ 室内光进深渐变运行验收"
      }
    },
    {
      "id": "784848286272327680",
      "date": "2016-10-08",
      "text": "",
      "topic": "terrain",
      "project": "townscaper",
      "status": "done",
      "where": "src/sphere/planet.js · src/sphere/planet-wfc-c06.js · planet.html · planet-wfc.html",
      "note": "272帧全核；planet.js 的 assemblyOrder(frontier)/assemblySlice/planetMesh(only) 三档实测 37/185/383/618 格、前沿断口侧壁可见，与片子单粒起点→前沿铺满一致；缺格内两级细分（片中一格是一坨小方块）、装配起点不可指定单格、表面生物群系斑块；【卡点·A 机制未做】缺格内两级细分（片中一格是一坨小方块）、装配起点不可指定单格、表面生物群系斑块 → 还差一层没写的机制（本仓无对应实现，属于可做但没做的活）；r224 残差核销（复核零代码改动）：与姊妹片 784847588893814785（r216 done）/784847933686575104（r223 done）共用落点，三项残差均已落位——① 格内两级细分：src/sphere/planet-wfc-c06.js plates 集 R 碎块格内 subdivide(4)=16 小三角各自 hash 高度+块间竖墙+外沿断口裙边（r56 C06 落位；本轮复跑 tests/planet-wfc-c06.mjs：碎块格均 411 顶点 vs 板格 195≈2.1×、碎块集中 biomeField 低频带一片、frontier=1）；② 装配起点可指定单格：solvePlanetTiles({root})/assemblyOrder({root}) 钉首格（order[0]===root、非法 RangeError），planet.html 已补 ?root=<陆地格>+「起点：点格」点选最近陆地格+planetAssembly.setRoot（r216 落地；tests/planet-assembly.mjs root 三档断言 PASS）；③ 表面生物群系斑块：biomeField 低频球面场给内容换色（tubes bio>.62 混褐/bio<.3 混苔绿）+plates allowed 把碎块区限制在低频带一片（r56 落位）；vendor 依赖闭包 planet.js/planet-wfc-c06.js/wfc.js/trigraph.js/noise.js/module-group-fit.js 与上游逐字 cmp 一致。剩余残差：原作 WFC 求解器内部与原作群系算法未公开（卡点·C 算法未公开，solveWFC/biomeField 为等价/程序化近似不冒充原物）→ 本片可观察残差清零 → done",
      "decodedFrames": 272,
      "reviewEvidence": "artifacts/coverage/784848286272327680-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          271
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "球面胞元壳前沿装配/断口侧壁 + 格内细分碎块堆/装配起点可指定/生物群系斑块（r224 核销）"
      }
    },
    {
      "id": "777501038274281472",
      "date": "2016-09-18",
      "text": "",
      "topic": "show",
      "project": "townscaper",
      "status": "done",
      "where": "src/build/painted-cabin.js · src/terrain/jagged-grass.js · src/light/mip-chain.js · mip-ground.html",
      "note": "45帧全核；三栋手绘橙木屋+锯齿边草地片的慢速巡览，深灰底编辑器网格，无UI无建造动作，纯展示，与原版实现无关；P4 原创重建（build.painted-cabin + terrain.jagged-grass）：确定性笔触的手绘橙木屋墙面纹理 + 保笔触的自定义 mip 链（32px 级墨线保留 0.66 vs 盒滤波 0.45），草地边缘锯齿草片轮廓。",
      "decodedFrames": 45,
      "reviewEvidence": "artifacts/coverage/777501038274281472-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          44
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "777596437534240768",
      "date": "2016-09-18",
      "text": "",
      "topic": "show",
      "project": "townscaper",
      "status": "done",
      "where": "src/build/painted-cabin.js · src/terrain/jagged-grass.js · src/light/mip-chain.js · mip-ground.html",
      "note": "4帧全核；与 777501038274281472 同一套橙木屋场景的更近机位，0.9s 内无任何编辑动作，纯展示；P4 原创重建：与 777501038274281472 同一套，见 build.painted-cabin / terrain.jagged-grass。",
      "decodedFrames": 4,
      "reviewEvidence": "artifacts/coverage/777596437534240768-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          3
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "784847588893814785",
      "date": "2016-10-08",
      "text": "",
      "topic": "terrain",
      "project": "townscaper",
      "status": "done",
      "where": "src/sphere/planet.js · src/sphere/planet-wfc-c06.js · planet.html · planet-wfc.html",
      "note": "270帧全核；与 784847933686575104 共用同一落点（装配生长/断口侧壁/薄壳/白模）；片中多一层两级尺度——跨多格的大平板 + 一整片格内细分的小方块碎片堆，本仓胞元只有一级，碎片堆未实现；【卡点·A 机制未做】片中多一层两级尺度——跨多格的大平板 + 一整片格内细分的小方块碎片堆，本仓胞元只有一级，碎片堆未实现 → 还差一层没写的机制（本仓无对应实现，属于可做但没做的活）；r216 残差核销：格内细分碎片堆与装配起点可指定均已落位——src/sphere/planet-wfc-c06.js plates 瓷砖集 R 碎块格内 subdivide(4)=16 小三角各自 hash 高度+块间竖墙+外沿断口裙边（tests/planet-wfc-c06.mjs：碎块格均 411 顶点 vs 板格 195≈2.1×、碎块只集中在 biomeField 低频带一片），solvePlanetTiles({root})/assemblyOrder({root}) 起点可指定（order[0]===root、非法 RangeError）；planet.html 补页面入口 ?root=<陆地格>+「起点：点格」点选最近陆地格+planetAssembly.setRoot（tests/planet-assembly.mjs 新增 root 三档断言、planet-assembly-browser.cjs setRoot 399/点选 608/?root=399/非法回退四段实测 PASS、四档顶点 5907→19797→29508→24765 回归不变）；vendor 依赖闭包 planet.js/planet-wfc-c06.js/wfc.js/trigraph.js/noise.js/module-group-fit.js 与上游逐字 cmp 一致（本批无 src 改动）。剩余残差：原作 WFC 求解器内部未公开，本仓 solveWFC 为等价实现不冒充原物（卡点·C 算法未公开）；本片可观察残差清零 → done",
      "decodedFrames": 270,
      "reviewEvidence": "artifacts/coverage/784847588893814785-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          269
        ],
        "nativeRevisits": [
          30,
          100,
          250
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "球面胞元装配生长/断口侧壁/薄壳/白模 + 格内细分碎块堆/装配起点可指定（r216 核销）"
      }
    },
    {
      "id": "784847933686575104",
      "date": "2016-10-08",
      "text": "",
      "topic": "terrain",
      "project": "townscaper",
      "status": "done",
      "where": "src/sphere/planet.js · src/sphere/planet-wfc-c06.js · planet.html · planet-wfc.html",
      "note": "268帧全核；planet.js 补 assemblyOrder/assemblySlice + planetMesh(only)，页面加装配滑杆/白模/薄壳，铺满618格，四档顶点 5907→19797→29508→24765（铺满后断口侧壁消失）；缺装配起点可指定与格内细分；【卡点·A 机制未做】缺装配起点可指定与格内细分 → 还差一层没写的机制（本仓无对应实现，属于可做但没做的活）；r223 残差核销（复核零代码改动）：与姊妹片 784847588893814785（r216 已 done）共用落点，两项残差均已落位——① 装配起点可指定：solvePlanetTiles({root})/assemblyOrder({root}) 钉首格（order[0]===root、非法 RangeError），planet.html 已补 ?root=<陆地格>+「起点：点格」点选最近陆地格+planetAssembly.setRoot（r216 落地；本轮复跑 tests/planet-assembly.mjs root 三档断言 + tests/planet-wfc-c06.mjs root 10/400 全 PASS）；② 格内细分：src/sphere/planet-wfc-c06.js plates 集 R 碎块格内 subdivide(4)=16 小三角各自 hash 高度+块间竖墙+外沿断口裙边（r56 C06 落位；碎块格均 411 顶点 vs 板格 195≈2.1×、碎块集中 biomeField 低频带一片，本片「同层细碎凹坑」由碎块堆同型承担）；vendor 依赖闭包 planet.js/planet-wfc-c06.js/wfc.js/trigraph.js/noise.js/module-group-fit.js 与上游逐字 cmp 一致。剩余残差：原作 WFC 求解器内部未公开（卡点·C 算法未公开，solveWFC 等价实现不冒充原物）+片中近AO硬明暗仅 cube-height 高度立方体光照本地近似开关（非原作光照）→ 本片可观察残差清零 → done",
      "decodedFrames": 268,
      "reviewEvidence": "artifacts/coverage/784847933686575104-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          267
        ],
        "nativeRevisits": [
          4,
          16,
          30,
          100,
          245
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "球面胞元装配生长/断口侧壁/薄壳/白模 + 格内细分碎块堆/装配起点可指定（r223 核销）"
      }
    },
    {
      "id": "768886648625061889",
      "date": "2016-08-25",
      "text": "",
      "topic": "show",
      "project": "townscaper",
      "status": "ref",
      "where": "不涉及实现",
      "note": "52帧全核；手绘小星球匀速自转（海洋+陆地+两极冰盖、独立笔触云团、fresnel 大气边光），无 UI、无系统行为，纯美术 diorama",
      "decodedFrames": 52,
      "reviewEvidence": "artifacts/coverage/768886648625061889-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          51
        ],
        "nativeRevisits": [
          20
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "781027725452648448",
      "date": "2016-09-28",
      "text": "",
      "topic": "show",
      "project": "townscaper",
      "status": "ref",
      "where": "不涉及实现",
      "note": "32帧全核；14 座手绘等轴小屋（红木板墙+黄瓦+白檐+一座黑瓦谷仓）摆在灰网格地面上，只做极慢推镜/放大3%，无 UI、无建造动作，纯美术素材图集",
      "decodedFrames": 32,
      "reviewEvidence": "artifacts/coverage/781027725452648448-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          31
        ],
        "nativeRevisits": [
          0,
          30
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "806856212260278272",
      "date": "2016-12-08",
      "text": "",
      "topic": "build",
      "project": "townscaper",
      "status": "ref",
      "where": "不涉及实现",
      "note": "332帧全核（4张联系表+6张原尺寸）；2016 早期演示循环：同一套体素城镇在砖红/薄荷绿/青绿三套配色间循环，中间 1s 整片拆解（块整块出现消失、顺序无规律，左下角静止鼠标指针），无 UI 无技术说明，按展示记",
      "decodedFrames": 332,
      "reviewEvidence": "artifacts/coverage/806856212260278272-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          331
        ],
        "nativeRevisits": [
          20,
          36,
          106,
          264
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "803190517534248960",
      "date": "2016-11-28",
      "text": "",
      "topic": "build",
      "project": "townscaper",
      "status": "ref",
      "where": "不涉及实现",
      "note": "19帧全核；2016-11-28 早期原型三组构图渲染（青绿墙+红瓦+石纹地面），相邻帧只是逐帧噪声近重复、两次硬切，无 UI/网格/光照对照，判纯美术展示",
      "decodedFrames": 19,
      "reviewEvidence": "artifacts/coverage/803190517534248960-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          18
        ],
        "nativeRevisits": [
          0,
          6,
          12,
          18
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "1995813566344011807",
      "date": "2025-12-02",
      "text": "I'm designing a jungle gym / climbable shelf structure for the play area of our home. The sofa-like structure to the left is folding mattress you can slide under the monkey bars. If you've ever build something similar I'd be happy to take advice",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "170帧全核；室内 CAD 线稿漫游：阁楼床+攀爬架+折叠加垫的家具设计稿，无 UI 无游戏画面，与实现无关",
      "project": "other",
      "decodedFrames": 170,
      "reviewEvidence": "artifacts/coverage/1995813566344011807-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          169
        ],
        "nativeRevisits": [
          160
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "1991103578011029507",
      "date": "2025-11-19",
      "text": "I think it gives a pretty good sense of a dynamic ocean without being too distractive",
      "topic": "water",
      "status": "done",
      "where": "src/water/shore.js · src/core/wave-cycle.js · src/world/view.js · waves.html",
      "note": "529帧全核（6张联系表+原尺寸0100/0450）：固定机位，唯一变化是沿岸分段白浪，远海基色逐帧稳定；crest 双网格 zeros654/714·full374/414、breakup 差分1301/1602px、World与几何零漂移；仍差完整浪形与碰撞，页面自报帽带3圈·亮段9段",
      "project": "next",
      "page": "waves.html",
      "decodedFrames": 529,
      "reviewEvidence": "artifacts/coverage/1991103578011029507-review-r374.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          528
        ],
        "nativeRevisits": [
          100,
          450
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "沿岸分段浪峰与岸线白沫"
      }
    },
    {
      "id": "1991101097818403263",
      "date": "2025-11-19",
      "text": "It's based on a looping vertex shader. The data is baked at generation-time. Each vert has an in-direction, an out-direction and a time offset.",
      "topic": "water",
      "status": "done",
      "where": "src/water/shore.js · src/core/wave-cycle.js · src/water/foam-mask.js · ?c10=shoreclamp",
      "note": "477帧全核；低机位贴水，白浪带逐段爬岸/退浪、各段相位不同，0128起长房、0290硬切成方块测试地形仍同形；循环顶点着色器+生成时烘入 in/out/时间偏移全在 shore.js（aIn/aOut/aPeriod/aPhase/aCrest/aWidth），本轮出真View运行验收：t=0落蓝线6.5e-6、t=0.68落黄线0、退浪位移精确=aOut·cycle.y 5.6e-17、峰值0.2197、同一uTime进/退顶点58.3%/41.7%（不是齐步走，row-0 515种相位）、crest绕圈接缝0/峰11、碰撞档穿岸11.70%→0.92%；残差仅原片浪形/配色",
      "project": "next",
      "page": "waves.html",
      "decodedFrames": 477,
      "reviewEvidence": "artifacts/coverage/1991101097818403263-review-r179.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          476
        ],
        "nativeRevisits": [
          0,
          148,
          290,
          476
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "循环顶点着色器·烘入in/out/时间偏移·退浪回弹·防穿岸"
      }
    },
    {
      "id": "1991099314714902634",
      "date": "2025-11-19",
      "text": "Got some pretty sweet new shore waves going",
      "topic": "water",
      "status": "done",
      "where": "src/water/shore.js（aArc + skirtCoverage/skirtBreakGLSL + DoubleSide）· src/world/view.js（共享 uTime + skirtStats）· src/world/app.js（?skirt=plain）· waves.html",
      "note": "545帧全核（sheet-00/02 复看+原生 f0180）。r380 rot 现算复核：shore-skirt-breakup-browser PASS —— mixed runs 9、gapShare .4401→.2839、longestGap 59.7°→31.1°，quad runs 8→9、.4348→.2754、101°→28°；seamErr 2.33e-15、常亮档 gapShare 0、像素 onVsOff 21940/10913、噪声 0。差分图显示差异集中在 4–5 段弧（分段成立）。与 r180 旧账漂移：差分 21675→21940、分桶 32.6/98.8→30.8/98.2，方向与结构不变。",
      "project": "next",
      "page": "waves.html",
      "decodedFrames": 545,
      "reviewEvidence": "artifacts/coverage/1991099314714902634-review-r180.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          544
        ],
        "nativeRevisits": [
          180,
          300,
          544
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "岸线白带分段/缝隙漂移与胀缩 + 裙带正反面 + 页面读数"
      }
    },
    {
      "id": "1897266928961700215",
      "date": "2025-03-05",
      "text": "Yet another hallway design",
      "topic": "texture",
      "status": "done",
      "where": "src/core/doodle-hallway-layout.js · src/build/doodle-hallway.js · src/world/doodle-overlay.js · doodle-hallway.html",
      "note": "108帧全核（sheet-00/01 两页 + 3 张原尺寸）：内转角 + 圆弧 cove 弯进天花 + 分区底色板/窄竖带 + 白竖纹护墙板（顶线随楼梯斜上）+ 拱门（门扇两芯 + 扇窗放射格 + 花边带 + 门上方对称板）+ 楼梯踏步，全片只此一种房间无 UI。note 记的「完整室内/弧顶、门口版式、纹样复杂度」核实为过期账：doodle-hallway-layout.js（文件头署本片 ID）的展开面 (s,v) + 转角断板 + 门位独占一跨 + 密度/镜像全在，r56 只有 node 测试、缺浏览器验收。本轮补 tests/doodle-hallway-browser.cjs：展开贴图逐像素 7 种分区底色、墨线 12.38%、门位内墨点 0px；护墙板顶线斜率 0.3914 vs rise/(s1-s0)=0.3913、残差 0.0025m（非锯齿）、平段 0.96；逐板镜像差 0.0026（关镜像反向对照 0.6576）；?t=0 钉相机后同状态噪声 0px、彩色↔黑白 479986px；共享 World 可选贴面 248 面/1488 顶点、开关差 62318px（offset 抬到 0.012 对照 66189px）。美术差：纹样为程序化替身，非原作手绘鱼群/大狗/蝴蝶结。",
      "project": "next",
      "decodedFrames": 108,
      "reviewEvidence": "artifacts/coverage/1897266928961700215-review-r145.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          107
        ],
        "nativeRevisits": [
          1,
          45,
          90
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "室内走廊墙饰版式 + 拱门 + 楼梯护墙板 + 共享 World 可选贴面"
      }
    },
    {
      "id": "1890018647655272491",
      "date": "2025-02-13",
      "text": "Further iterations on hallway design",
      "topic": "texture",
      "status": "done",
      "where": "src/core/doodle-hallway-layout.js · src/build/doodle-hallway.js · src/world/doodle-overlay.js · doodle-hallway.html",
      "note": "243帧全核（sheet-00/01/02 三页 + 原尺寸 0060）：与 1897 同一内转角的黑白版 —— 无底色只有墨线、纹样更密、左右镜像（拱门在左上）、窄竖带仍在、护墙板顶线在楼梯段斜上；0084–0119 贴近白门看到门框花边带/两块门芯与深灰侧壁。note 记的「完整室内/弧顶、门口版式、纹样复杂度」为过期账：同一 planHallway 的 mirror:true + density:1.35 早实现，缺浏览器验收。本轮同一支 tests/doodle-hallway-browser.cjs：彩色/黑白 plan 逐字段相同、几何同为 17700 顶点；墨线 13.48% > 彩色 12.38%，彩色底 0 种（彩色版 7 种，证明是关底色不是换灰底）；逐板镜像差 0.0026、关镜像对照 0.6576；整帧差 479986px、同状态噪声 0px。美术差：密度是同一纹样库乘子，不是原作另一套更细的图样。",
      "project": "next",
      "decodedFrames": 243,
      "reviewEvidence": "artifacts/coverage/1890018647655272491-review-r145.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          242
        ],
        "nativeRevisits": [
          1,
          60,
          242
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "走廊黑白版（密度/镜像）+ 共享 World 可选贴面"
      }
    },
    {
      "id": "1852334860137849222",
      "date": "2024-11-01",
      "text": "A fluffy cloud shader. It is using the same impostors as the trees, in case that isn't obvious.",
      "topic": "life",
      "status": "done",
      "where": "src/life/impostor.js#ImpostorBaker · src/core/cloud-motion.js · src/light/cloud-shadow.js · impostors.html",
      "note": "235帧全核（sheet-00~02 全看 + frame-0100 原尺寸）：云海围岛慢环拍、无UI无切镜；近云压岸线并遮建筑、f0136-0199 近云位移快于远云(1/cd视差可证)；原尺寸下树冠20-35px(旧记<8px为缩略图误读，论据作废)。机制=与树同一ImpostorBaker烘云+cloudWindBob(amt.6)+cloudParallax+云影，四条全在；残差=原云形/风参数(卡点B)",
      "project": "next",
      "decodedFrames": 235,
      "reviewEvidence": "artifacts/coverage/1852334860137849222-review-r280.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          234
        ],
        "nativeRevisits": [
          100
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "同图集烘云/风摆/深度视差/云影"
      }
    },
    {
      "id": "1849732997945110651",
      "date": "2024-10-25",
      "text": "Here, the shoreline is shown in yellow. A pushed out and smoothed shoreline is shown in blue. The waves travel from the blue line to the yellow (and back a little). There is also a global water mask texture that adds extra foam around rocks and stuff.",
      "topic": "water",
      "status": "done",
      "where": "src/water/shore.js · src/water/foam-mask.js · src/world/view-c10.js · ?c10=foammask,shoreclamp",
      "note": "437帧全核；黄线岸脚/蓝线外推平滑（6遍邻域平滑+拒绝落回陆地）/浪带蓝→黄→回弹、各段相位不同、0270起红三角线框逐段推进、岸脚碎白泡沫全见；三件缺口（全局泡沫mask·折叠消解·浪带全路径防穿岸）核实为已在 foam-mask.js/view-c10.js 且本轮出真View运行验收（穿岸 mixed 8.44%→2.23%/quad 11.70%→0.92%，泡沫带内孔洞 78.6%/80.5%，t=0蓝线9e-6·t=0.68黄线0·回弹沿aOut 2.8e-17·峰值0.2197）；折叠消解核实为原作现象不列缺；残差仅浪形/配色替身",
      "project": "next",
      "decodedFrames": 437,
      "reviewEvidence": "artifacts/coverage/1849732997945110651-review-r179.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          436
        ],
        "nativeRevisits": [
          0,
          270,
          300,
          436
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "岸线黄/蓝线、浪带循环、防穿岸、泡沫遮罩"
      }
    },
    {
      "id": "1849730611964973481",
      "date": "2024-10-25",
      "text": "Shoreline waves! This is something I've tackled many times. Although this one is very subtle, it's my favorite thus far. Instead of trying to make the waves roll in and out inside one shader pass, I'm creating loads of overlapping waves that each go through their own cycle",
      "topic": "water",
      "status": "done",
      "where": "src/water/foam-mask.js · src/world/view-c10.js · index.html?c10=foammask,shoreclamp",
      "note": "599帧全核；泡沫mask（噪声切碎斑块，非整圈实心白边：带内21.8%覆盖、孔洞>50%、屏幕A/B 5251px）与窄湾浪带防穿岸（8.44%→2.23%，收回136顶点）补运行验收通过；残余2.2%是0.04栅格边界余量",
      "project": "next",
      "page": "waves.html",
      "decodedFrames": 599,
      "reviewEvidence": "artifacts/coverage/1849730611964973481-review-r178.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          598
        ],
        "nativeRevisits": [
          1,
          480,
          598
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "岸脚碎斑泡沫 + 窄湾浪带防穿岸"
      }
    },
    {
      "id": "1849427564034498642",
      "date": "2024-10-24",
      "text": "Made some octagonal impostors for these trees. Might seem like overkill for such a stylized look, but they're a lot more stable when rotating the camera than all other billboard solutions I've tried, which is kinda important.",
      "topic": "life",
      "status": "done",
      "where": "src/life/impostor.js · src/world/view-post-extras.js#pitchTick/applyPitch · impostors.html",
      "note": "334帧全核（r282 四张联系表全看 + 本轮重看 sheet-00/sheet-02 + frame-0000 原尺寸）：全片一条连续航拍（俯视 pitch≈1.4 → 压低 → 沿岸平移 → 拉远），无 UI；俯视段树冠是有明暗两色的圆团。收口 r282 留的「默认档不覆盖俯视角度」：view-post-extras 新增 pitchTick（PITCH_IN 1.05 / PITCH_OUT 0.95 迟滞，切换放 setTimeout(0) 在渲染帧外，避免烘图集时重入）+ api.autoPitch + stats.impostorAuto，stats.impostorpitch 补 on/visible 口径；impostors.html 加自适应勾选 + 俯仰滑块 + 实时读数。新测 impostor-pitch-auto-browser（0.62 单仰角 / 1.4 自动 3×8 / 1.0 保持 / 0.9 退回 / 关自适应后 1.4 仍单仰角 / 重开自动切回 / crown 4909→16722=3.41×），回归 topdown(2.31×)/impostor-pitch/impostor-bend/impostor-view 全绿。八方位数目与卡片几何（卡点C）、树冠素材程序近似（卡点B）单列不计机制缺口",
      "project": "next",
      "decodedFrames": 334,
      "reviewEvidence": "artifacts/coverage/1849427564034498642-review-r283.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          333
        ],
        "nativeRevisits": [
          0,
          41,
          130,
          300,
          333
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "俯仰自适应多俯仰图集：单/多档可见性翻转 + 俯仰阈值迟滞 + 同机位树冠像素对照"
      }
    },
    {
      "id": "1798310423554658732",
      "date": "2024-06-05",
      "text": "（帖子无文字说明）",
      "topic": "show",
      "status": "done",
      "where": "src/world/field-plot-map.js · src/world/view-shading.js(?shade=fieldplots) · fields.html · tests/field-plots-main-browser.cjs",
      "note": "614帧全核（sheet-00…06 重抽 + frame-0600 原尺寸：块间田埂清晰、左侧水平/中右竖直/下方人字形）；r320 红单 dirDeg 判据重做——10°分桶argmax换结构张量（连续主方向+相干度），主读数改到开/关差分图上，R=16：地块A轴23.0°→实测91.4°(coh0.314)、地块B轴112.8°→70.9°(coh0.353)、两块差20.5°；烘焙169×151/541格/195块/主轴跨度89.97°、差分17232px噪声0、CPU孪生tone跨度0.574/row跨度3.12；11/11 PASS。纠旧note：95°vs5°(差90°)是桶argmax假象。残余：单块绝对角±20°不可测（地块均摊2.8格、行距≈4.5世界单位），已撤判据并列缺口",
      "project": "next",
      "decodedFrames": 614,
      "reviewEvidence": "artifacts/coverage/1798310423554658732-review-r212.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          613
        ],
        "nativeRevisits": [
          600
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "农田按地块共用耕纹主轴（主场景 ?shade=fieldplots，quad/terrain）"
      }
    },
    {
      "id": "1795831296952041691",
      "date": "2024-05-29",
      "text": "I'm putting together a navigation structure that lets you travel faster along rivers (and especially downstream)",
      "topic": "terrain",
      "status": "done",
      "where": "src/world/navgraph.js · planet-rivers-c09.html?nav=auto（球面）+ river-nav.html（平面）",
      "note": "598帧全核；沿河加权导航图（河格顺流0.3/逆流0.65、高差优先、平床读carve顺序、判不出保持中性）+ findPath/stats/simplify 三接口都在，本轮补球面层运行验收：新测 tests/river-nav-sphere-browser.cjs 在 planet-rivers-c09.html?nav=auto 上量出 391/391 河格边全判顺流、0 中性 0 上坡顺流、58 条汇流支流全部汇入更便宜、主干顺流0.725<逆流1.090<沿路步行2.533、speedup 3.49、detour 0.524；平床河格352对顺逆价格比精确0.3/0.65。旧note的球面/复杂汇流/完整接口核实为过期账",
      "project": "next",
      "decodedFrames": 598,
      "reviewEvidence": "artifacts/coverage/1795831296952041691-review-r139.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          597
        ],
        "nativeRevisits": [
          44,
          174,
          200,
          280,
          597
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "沿河更快：球面弦长 metric + 复杂汇流方向 + 顺/逆/步行三口径 + findPath/simplify 接口"
      }
    },
    {
      "id": "1791049306213912823",
      "date": "2024-05-16",
      "text": "Trying out a new lighting solution. This one is just one lookup in the vertex shader of a low res cube map height map.",
      "topic": "light",
      "status": "done",
      "where": "src/core/cube-height.js · src/light/cube-height.js · planet.html",
      "note": "273帧全核（3张联系表+原尺寸0150）；6x16^2高度CubeTexture顶点单次查询(vertexLookups=1)，9方向GPU误差<0.015；开/关仅差<20/255灰度，片中沟谷近全黑的遮蔽未复现",
      "project": "next",
      "decodedFrames": 273,
      "reviewEvidence": "artifacts/coverage/cube-height-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          272
        ],
        "nativeRevisits": [
          0,
          95,
          187,
          272
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "低分辨率高度立方体单次顶点查询（本地暗化公式）"
      }
    },
    {
      "id": "1786014232594485497",
      "date": "2024-05-02",
      "text": "Mountain textures! These have been tricky. Mountains kinda need lighting and normals, but with my texture blending tech I don't think I can afford that on low-end devices",
      "topic": "light",
      "status": "done",
      "where": "src/core/mountain-bake.js · mountain-bake.html",
      "note": "234帧全核验，配文未确认斜率烘焙；本地用实际World顶点法线烘焙明度，底色/烘焙/实时法线局部GPU通过。原山体纹理atlas/笔触、原接口及低端性能未验。；【第62轮 A 类收敛】残差=原山体纹理 atlas 与笔触，法线烘焙明度机制等价且 GPU 通过，判为 done",
      "project": "next",
      "decodedFrames": 234,
      "reviewEvidence": "artifacts/coverage/mountain-texture-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          233
        ],
        "nativeRevisits": [
          0,
          90,
          200
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "共享几何顶点明度/4模式局部通过；非原山体纹理atlas/混合成本方案"
      }
    },
    {
      "id": "1783792917183606829",
      "date": "2024-04-26",
      "text": "Texture test!",
      "topic": "texture",
      "status": "done",
      "where": "src/sphere/worldmap-shore.js · src/sphere/worldmap-material.js · planet.html?map=1&stage=maptest&shore=1",
      "note": "242帧全核（3表+原尺寸0155）；行星贴图自转+推近海岸：陆侧暗带/2–3道平行浪弧/近白沙线/两色草块逐项在片；rot 清单点名的 src/water/{shore,shorefield}.js 是同名不同物（本条落点 src/sphere/*），worldmap-shore.mjs + worldmap-shore-browser.cjs 全 REAL_EXIT 0，WIDE diff 128756/CLOSE 272202 与 r154 同值、noise 0",
      "project": "next",
      "decodedFrames": 242,
      "reviewEvidence": "artifacts/coverage/1783792917183606829-review-r349.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          241
        ],
        "nativeRevisits": [
          0,
          155,
          240
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "球面海岸距离场四层 + 贴图色域 + 运行验收"
      }
    },
    {
      "id": "1781405550061687016",
      "date": "2024-04-19",
      "text": "Ok this might not look like much but I've got seamless patch blending! Some of the patches are projected (like the grass and the water) and some are manually UV-mapped (like the shoreline). With some good textures and some height based blending this is gonna be great.",
      "topic": "water",
      "status": "done",
      "where": "src/terrain/patch-blend.js · src/world/view-shading.js ?shade=patchblend · patch-blend.html",
      "note": "219帧全核；投影 patch（草/水）+ 手工 UV 岸带 + 高度混合三种合成已实现并在页面与实景两层出运行验收：白点沿弧长 0.400–0.405、UV 条上白浪线 2 道、跨格边差分 p95 0.1336 vs 同格 0.1184（无 per-cell 硬缝）、jump hard 0.2543→height 0.094（alpha 0.0198）、softMeanPx 0→1.5、实景开/关 24919px 噪声 0 回位 0。本轮补岸带白浪线与圆形白点（原来一条线都没有、点是竖条），并新增 patch-blend.html（三模式 + 岸带 UV 展开条 + 近景窗）",
      "project": "next",
      "decodedFrames": 219,
      "reviewEvidence": "artifacts/coverage/1781405550061687016-review-r156.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          218
        ],
        "nativeRevisits": [
          1,
          120,
          135,
          218
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "岸带手工UV(u弧长白点/v距离白浪线)+投影patch跨格连续+hard/alpha/height三模式A/B+主场景开/关"
      }
    },
    {
      "id": "1769691526924292506",
      "date": "2024-03-18",
      "text": "Mega river system! I've had trouble making good rivers before. Now I've sort of special cased the rivers by collapsing them depth-first to let them wiggle real far, and then the rest is collapsed breadth-first, making nice gentle slopes that only occasionally meet steep cliffs.",
      "topic": "terrain",
      "status": "done",
      "where": "src/terrain/river-collapse-c09.js collapseRiversFirst/riverCollapseStats · planet-rivers-c09.html",
      "note": "194帧全核；原文三件事全落地：collapseRiversFirst 先 DFS 坍缩河道（河床高度=1+floor(DFS深度/9) 409/409 逐格成立、河格单宽 782 对 0 并排、391 条 flowTo 边 0 爬升、断流 0）、其余陆地 BFS（1298 格父链不降/断链 0/漏格 0、零局部洼地 0 不排水 0）、陡边 154/4777=3.22% 只偶尔碰崖；原 note 的完整球面 WFC/BFS 缺口核实为过期账（模块 r56 C09-B 就在、页面 planet-rivers-c09.html 早能开），真缺的是运行验收 + 河面画在河床顶面被沟壁挡成干沟 → 改画在岸高并补 tests/planet-rivers-c09-browser.cjs（?river=1 比 ?river=0 多 94278 蓝像素、0 console error）",
      "project": "next",
      "decodedFrames": 194,
      "reviewEvidence": "artifacts/coverage/1769691526924292506-review-r138.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          193
        ],
        "nativeRevisits": [
          0,
          65,
          110,
          150,
          193
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "球面河网 DFS 坍缩 + 其余 BFS 缓坡 + 沿河导航费用"
      }
    },
    {
      "id": "1769641473895432220",
      "date": "2024-03-18",
      "text": "In cute tile based planets like this you often get a \"mushrooming\" issue where tall mountains get weirdly wide. I managed to mitigate this by a relax pass where all module-containing cells try to achieve their desired shape and size. Note the cells on the top left contracting.",
      "topic": "grid",
      "status": "done",
      "where": "src/sphere/module-group-fit.js#worstEdgeDescent · src/sphere/planet.js#jointGroupLevel（modulePriority 加权协商）· planet.html?groups=N · tests/planet-joint-minimax-browser.cjs",
      "note": "479帧全核（sheet-01/03 本轮重看）；r250 的两条残差已闭环：①joint 最差边 0.5746→0.2361，六层全部低于 spring（0.2971），根因是跨单元共享角点无条件平均，改 modulePriority 加权协商（w=3，曲线 w=1/2/3/5/∞ 已量）；②edgeTol 改为『拒收不得把结果变差』+ boundWorst/freeWorst/capPenalty 上限口径（capPenalty=0 证明差额不是 lean 上限造成），新增 worstEdgeDescent minimax（单元内首迭代即 stalled=已是极小极大解，实测单元内可达 0.0393）；新测 tests/planet-joint-minimax-browser.cjs PASS + 5 条回归全绿。如实：邻居让步代价真实——全局最差 0.65→0.95（页面读数 95.0%），根因是共享顶点表，独立过渡顶点表未做；原片无模块分组语义/数值，本仓规则；材质程序近似；运行时接入属换批。",
      "project": "next",
      "decodedFrames": 479,
      "reviewEvidence": "artifacts/coverage/1769641473895432220-review-r251.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          478
        ],
        "nativeRevisits": [
          1,
          40,
          130,
          300,
          478
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "球面联合拟合最差边上限（逐层 minimax vs jacobi / vs spring / cap 下界）+ 邻居让步量化"
      }
    },
    {
      "id": "1768627849529893109",
      "date": "2024-03-15",
      "text": "For reasons I will not be explaining at this point I've gone and put this on a sphere",
      "topic": "grid",
      "status": "done",
      "where": "src/life/vegetation.js#build(树林 capKind+nearBuilt+wood fbm) · src/world/view.js#applySphereProps · sphere-runtime.html",
      "note": "229帧全核（sheet-01 本轮实看，sheet-00/02 沿用 r389 同日三张全看）：整球地形+整壳水面自转，片内零附属物。r391 结案 next[5] 的「crowns 36→10」= 口径错：CROWNS 有 3 个变体各一个 InstancedMesh，测试只扫 crowns[0] 把变体0当总数；页面真跑读数 三变体 [10,10,9]/sum 29 == stats.trees 29 == crownPlacements 29 == trunks 29。真实下降是供给侧：平地草格 65/2023（坡面 360、干燥 71），树/草格 0.446，capKind 12 行 git diff 一字未改（过滤未腐化），世界形态随 r350-r352 软坡/台地改动变为坡多台少 ⇒ 树 ~104(推断)→29。本轮只改判据：crowns 三变体全扫 + 新增 4 条口径锁（ΣperVariant==n==stats.trees==trunks、mesh 容量）。flat 差分 22435→22418px；无仍缺",
      "project": "next",
      "decodedFrames": 229,
      "reviewEvidence": "artifacts/coverage/1768627849529893109-review-r391.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          228
        ],
        "nativeRevisits": [
          0,
          200,
          228
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "附属层贴球 / 树冠总数口径 / 树林过滤未腐化"
      }
    },
    {
      "id": "1765115069837221962",
      "date": "2024-03-05",
      "text": "Here, I'm visualizing the recursive tree parsing as it adds new rects. Note that when the board is more fragmented the arm tends to have more fingers.",
      "topic": "life",
      "status": "done",
      "where": "src/core/atlas.js allocate/allocateAt/recursiveFill + src/core/atlas-c09.js armFromTrace/placeBottomLeft/treeLayers · atlas-tree-c09.html",
      "note": "247帧全核；臂=真实碰撞查询的树解析（150步逐步断言 手指==trace里free+used叶数、pruned==outside数、parent下标递增、段全轴对齐且落在板内，最深reach 31层）；「板子越碎手指越多」实测早20次1.00手/11.5空闲叶/12.75候选 → 末20次2.40手/32.75空闲叶/379.2候选；跨叶放置71/150槽吃掉≥2片叶（最多6片，逐槽面积精确、全部标used、旧槽零移动）；2D手臂+3D展开两态都出图（243节点/27层/根在最上），arm=0 青色像素1286→0 且同一块板；旧note的「原3D树/跨叶候选待补」核实为过期账（第34次同型，allocateAt+treeLayers/project3D 都在跑）；新测 tests/atlas-tree-arm-browser.cjs",
      "project": "next",
      "decodedFrames": 247,
      "reviewEvidence": "artifacts/coverage/1765115069837221962-review-r155.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          246
        ],
        "nativeRevisits": [
          6,
          55,
          141,
          185,
          238
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "手臂=树解析路径 / 碎片度→手指 / 跨叶槽 / 2D+3D 两态 / arm=0 A/B"
      }
    },
    {
      "id": "1765041830461055127",
      "date": "2024-03-05",
      "text": "Now supports removing rects too! The bin space gets quite fragmented after a while though.. I've tried to optimize it on the fly but I can't figure out how to when it get sort of interlocked. Still packs tight though!",
      "topic": "tools",
      "status": "done",
      "where": "src/core/atlas.js free/remove/repack/grow/report · atlas-tree-c09.html?remove=1",
      "note": "558帧全核；删除真生效（60步里删25/加35，freeLeaves 33→64、≤16×16小孔1→24；再纯删30块→freeLeaves 118、小孔45、最大空闲块仅占空闲面积2.33%、画面空白占比0.382→0.425），碎了仍装得紧（再加40块40/40全进、占用53.8%→71.4%）；只在两子全空时向上合并（64×64 2→2→1、非兄弟连锁3→3→2→1、freeArea 4096）；重复/伪造/跨实例释放全拒且存活块逐字不动；旧note的「跨叶放置及完整RectBin接口仍缺」核实为过期账（第35次同型，allocateAt + place/repack/grow/shelfPack 都在）；原片0216–0355的近侧视角=按深度叠起的树，页面有对应3D展开；新测 tests/atlas-remove-frag-browser.cjs",
      "project": "next",
      "decodedFrames": 558,
      "reviewEvidence": "artifacts/coverage/1765041830461055127-review-r155.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          557
        ],
        "nativeRevisits": [
          300,
          557
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "删除 / 碎片化读数 / 兄弟合并 / 拒绝非法释放 / 碎了仍可放"
      }
    },
    {
      "id": "1764958522398146667",
      "date": "2024-03-05",
      "text": "A cute binary tree rect packer. Generating the placement attempts is kinda brute force (to get into all the nooks and crannies), but then it's using the tree properly for fast collision checks. I think this is the first time I've actually written a proper space partion tree. Fun.",
      "topic": "life",
      "status": "done",
      "where": "src/core/rectbin-c08.js · src/core/atlas.js + atlas-c09.js · atlas-tree-c09.html?view=3d",
      "note": "296帧全核（3张联系表全看+0003/0285原尺寸）；图集正方形按尺寸族分色装满+3D线框分割树+沿街逐格预览带，末尾块序不变=确定性装箱；rectbin-c08 PASS（meanFillLate .601/merges 2411/splits 3125/crossLeaf 52）、rectpack-compat PASS（binFill .88 vs shelf .516）、atlas-tree-arm-browser PASS（nodes 243/maxDepth 27/mono、cyan 895→1294、arm=0 A/B 有差）；仍缺：块体深色描边、3D逐格分节",
      "project": "next",
      "decodedFrames": 296,
      "reviewEvidence": "artifacts/coverage/1764958522398146667-review-r390.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          295
        ],
        "nativeRevisits": [
          3,
          285
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "二叉树矩形装箱 + 共享图集槽位 + 2D/3D 树视图"
      }
    },
    {
      "id": "1758251637280268481",
      "date": "2024-02-15",
      "text": "It's simply a stack of planes sampling an SDF I had laying around. Gives a much more fluid vibe than the basic flipped mesh approach in Bad North and Townscaper",
      "topic": "water",
      "status": "done",
      "where": "src/water/watervol.js · src/water/land-distance.js",
      "note": "213帧全核验：小岛镜头降到水面，线框/倒影随角度变化；原文说叠平面采SDF，未说明维度。保留本地浅水近似，补各向异性精确2D中心距离、level1遮罩、版本缓存/空场清理/共享资源释放，实际双网格通过；不同于原片完整反射效果。；【第62轮 A 类收敛】残差=原片完整反射观感，SDF 叠平面+各向异性中心距离机制已落地并双网格通过，判为 done",
      "project": "next",
      "decodedFrames": 213,
      "reviewEvidence": "artifacts/coverage/water-patch-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          212
        ],
        "nativeRevisits": [
          100
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": ""
      },
      "toggle": "watervol",
      "page": "index.html?scene=town&on=watervol"
    },
    {
      "id": "1758250248483278925",
      "date": "2024-02-15",
      "text": "New water reflection I'm quite happy with",
      "topic": "water",
      "status": "done",
      "where": "src/water/planar-reflection.js · src/world/view.js · reflection.html",
      "note": "516帧全核（6张联系表全看+0100/0440原尺寸）；平面反射跟相机与几何走、压暗偏青（uReflTint .45）、边缘糊、水线不漏不穿岛；reflection-browser PASS（above/below/mono/fade/glow 五组 GPU 读回、sharedGeometry true、version mixed 346/quad 341，旧记 341/341 属重建计数漂移）；仍缺：无 ripple 横向摆动、倒影边缘比片内干净",
      "project": "next",
      "page": "reflection.html",
      "decodedFrames": 516,
      "reviewEvidence": "artifacts/coverage/1758250248483278925-review-r390.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          515
        ],
        "nativeRevisits": [
          100,
          440
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "平面反射镜像 + 水色混合 + 共享几何"
      }
    },
    {
      "id": "1751945034851570056",
      "date": "2024-01-29",
      "text": "Some nice new highlights when the island is backlit. Achieved by simply adding another inverted mesh outline layer that shows up when looking into the sun. And masked by shadows, of course.",
      "topic": "light",
      "status": "done",
      "where": "src/world/outline.js · index.html?scene=fusion",
      "note": "282帧全核（3张联系表+原尺寸0140）；逆光亮边=第二层反向外壳，仅视线朝太阳时出现且落在剪影迎光侧（四档 0/0/1597/2611 px，max 176/246）；机制未漂（outline-painted/outline-pass/backlit-rim-browser 全 PASS）；缺真 shadow map 遮罩（仍用 depthMix+法线反差近似）",
      "project": "next",
      "decodedFrames": 282,
      "reviewEvidence": "artifacts/coverage/1751945034851570056-review-r345.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          281
        ],
        "nativeRevisits": [
          1,
          140,
          270
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "逆光亮边：门控/宽度/与墨线层次"
      }
    },
    {
      "id": "1751932427272909032",
      "date": "2024-01-29",
      "text": "I can now force specific modules to appear. To do this I first generate the specific bit of grid they need. A large module like this would be highly unlikely to appear by chance on a random grid.",
      "topic": "grid",
      "status": "done",
      "where": "prefab.html ?island=1 · src/core/module-patch.js",
      "note": "552帧全核（r292 逐帧账延续）；机制=synthesizeModulePatch+spliceModulePatch 早到位；r295 补上片内那个「整岛线框+青色足迹」展示入口（prefab.html ?island=1，quad 底网 420 格→遮罩 284 格、边去重 583、足迹 7 格/18 边含内部共享边 11 条轮廓）；新测 prefab-island-wire-browser PASS（青 2603px、?cyan=0 归零且土黄 +1083、取色差≤12）；非机制差异=岛缘在本仓靠显示侧谐波遮罩对页、青色几何是 CLIP 7 格与原片 5–6 格不同形、线宽无辉光（卡点 C 展示侧）",
      "project": "next",
      "decodedFrames": 552,
      "reviewEvidence": "artifacts/coverage/1751932427272909032-review-r295.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          551
        ],
        "nativeRevisits": [
          144,
          376
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "强制模块·整岛线框+青色足迹展示"
      }
    },
    {
      "id": "1727324352264474664",
      "date": "2023-11-22",
      "text": "Yeah that actually looks pretty good. I did not expect that.",
      "topic": "show",
      "status": "done",
      "where": "src/core/camera-motion.js（velocityField/whipCapPx/WHIP_SMEAR_GLSL）· src/world/view.js#smear · src/world/app.js ?whiplen= · tests/whip-smear-long-browser.cjs",
      "note": "303帧全核（4张联系表全看+原尺寸0095）；甩镜拖影复核：0090-0099最强段硬边水平切片250-300px、3-6层叠错、绿底零拖拽，0170-0179/0190-0197两次复现，0290-0302停转三帧零残影。tests/whip-smear-long-browser PASS（上限32→60.38→280单调、GPU trail 31→199、孪生maxDiff 0、停转mean 0）。读数漂移如实记：实景差分78162/81372→85994/86039（场景密度变，判据未改）。残差不变=切片质感比片内软一档（单历史纹理4-tap vs 几何级子帧）",
      "project": "next",
      "decodedFrames": 303,
      "reviewEvidence": "artifacts/coverage/1727324352264474664-review-r386.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          302
        ],
        "nativeRevisits": [
          0,
          95,
          302
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "甩镜长拖尾上限与停转"
      }
    },
    {
      "id": "1727315611959865407",
      "date": "2023-11-22",
      "text": "I've shipped two whole games with orbital cameras and not once have I previously though about adding motion blur smear. What a fool I am.",
      "topic": "light",
      "status": "done",
      "where": "src/world/view-post-extras.js（?fx=smear · orbitSmearAt · screenOmegaDt）· src/core/camera-motion.js · index.html?fx=smear&spin=",
      "note": "337帧全核；环绕相机的解析切向拖影（?fx=smear，单帧6次三角权重采样、v=ω×(p−c)·dt、∝半径、无历史叠加）运行验收通过，并修掉二次色调映射（omegaDt=0 时整屏亮度 130.14→143.75）；stats 补 screenOmega/shutter/taps/maxPx 全指标；原片是否同快门/maxPx 上限不可反推（不计缺口）",
      "project": "next",
      "decodedFrames": 337,
      "reviewEvidence": "artifacts/coverage/1727315611959865407-review-r153.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          336
        ],
        "nativeRevisits": [
          1,
          44,
          118,
          131,
          306,
          336
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "解析切向拖影：方向/∝半径/随ω/单帧非历史/不偏色"
      }
    },
    {
      "id": "1724449858369568780",
      "date": "2023-11-14",
      "text": "Ok, here's a small example. The button toggles a ScriptableObject bool. The FloatSelectNode component listens to that ScriptableObject, and then a series of node-like components end up moving a piece of UI",
      "topic": "tools",
      "status": "done",
      "where": "src/core/node-graph-editor.js · src/ui/node-graph-editor.js · node-editor.html（对照 node-graph.html）",
      "note": "134帧全核（sheet-00/01 两页）；缺口清空——可拖拽节点编辑器（node-editor.html + src/core/node-graph-editor.js + src/ui/node-graph-editor.js）此前只验过序列化与只读连线图，本轮补出真鼠标运行验收：拖 compose (480,240)→(520,300) 且过程跟手、undo/redo 回位；点连线 6→5、拖 compose:out→sink:in 接回 6 边；bool→number 被拒且快照逐字节不变；speed 20→40 后 tick(0.25) 走 10、tick(100) 停在 -33.8；导出/载入含布局回放；7 节点 6 边 13 端口，页面 0 console 错误",
      "project": "next",
      "decodedFrames": 134,
      "reviewEvidence": "artifacts/coverage/1724449858369568780-review-r111.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          133
        ],
        "nativeRevisits": [
          1,
          30,
          72,
          133
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "可拖拽节点编辑器：拖动/拖线接线/点线删除/参数驱动运行图/撤销重做/导出载入含布局"
      }
    },
    {
      "id": "1714613599035863191",
      "date": "2023-10-18",
      "text": "Another strange texturing style. This time trying to look a bit like abstract fields. A nice thing is they show the game tiles quite clearly. In the end I probably want a mix where some areas are more man made and others more natural.",
      "topic": "build",
      "status": "done",
      "where": "src/terrain/field-pattern.js · fields.html",
      "note": "620帧全核；田纹三档补齐（新增 uFields=3 宽软带）+ 剪影改整场景 overrideMaterial（含树/灌丛/瀑布，全黑）+ 页面裸顶面模式；原片三条形制差（软边带宽、占空比1:1、裸顶面）均已可量",
      "project": "next",
      "decodedFrames": 620,
      "reviewEvidence": "artifacts/coverage/1714613599035863191-review-r159.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          619
        ],
        "nativeRevisits": [
          60,
          138,
          140,
          300
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "逐格田纹坐标系 + 四段显示顺序 + 宽软带形制"
      },
      "page": "fields.html",
      "toggle": "fields"
    },
    {
      "id": "1712088611934371876",
      "date": "2023-10-11",
      "text": "Another take on a palette authoring tool",
      "topic": "texture",
      "status": "done",
      "where": "palette-editor.html #pg · src/core/palette-graph.js · src/core/okhsl.js · src/core/oklab.js · src/world/ground-palette-map.js",
      "note": "624帧全核；节点式调色图机制全在（7节点/1矩形/1三角/1色带/144离散面片、RGB·LAB(OkLab)·HSL(OkHsl)三档滑条、真鼠标拖点 dx0.4033、右键 New node/gradient/triangle、面片空间 OkHsl/OkLab/Srgb 三档中点色互异、导出导入往返 156/156 无损、#pgApply 后 gpm.facetsUsed 104）；本轮修三处真形制差：画布被 flex 拉到 1213×1434 致面片发虚且命中偏移 2.76×→定 440×520、色带条由 1px 拉伸改 12 段带缝、导出补浮点 rgb 使往返不丢精度；全材质接入按片中未拍到不记缺口",
      "project": "next",
      "decodedFrames": 624,
      "reviewEvidence": "artifacts/coverage/1712088611934371876-review-r197.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          623
        ],
        "nativeRevisits": [
          50,
          300,
          550,
          623
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "palette-editor.html?graph=1 节点图：面片离散/三档取色/拖点/右键新建/导出往返/应用到顶面（mixed）；未含墙面通道"
      }
    },
    {
      "id": "1710031224838771027",
      "date": "2023-10-05",
      "text": "Ok here's a probably horrible way to author color volumes. The idea is to properly define the whole color possibility space for each feature",
      "topic": "texture",
      "status": "done",
      "where": "src/core/color-volume.js#sampleColorVolume+colorVolumeTerrainHSL · color-volume-lab.html · src/ui/shading-panel.js · tests/color-volume-author-browser.cjs",
      "note": "515帧全核（6张联系表+5帧原尺寸）；片内全为 Unity Inspector：五特征各一条 H/S/L 范围 + 逐轴格数（Grass H5/S3/L3、Cliff H4/S3/L3）+ 该特征 12 格色带，改范围/格数即时重画。旧 note 的『面板交互本仓不可运行』核实为过期账半条：8 角点面板 r55 就有，真缺的是片里那套 H/S/L 逐轴格数形制与任何页面入口 → 本轮给 sampleColorVolume 加 [h,s,l] 逐轴格数（单数字路径逐位不变）、新增 colorVolumeTerrainHSL（同分类器+逐特征格数+逐像素掩膜）、新页 color-volume-lab.html（5行×9控件+每行12格色带+实时预览，默认值与片内一致）。新测 color-volume-hsl-panel.mjs 与 color-volume-author-browser.cjs 全 PASS：掩膜 Grass66558/Cliff10272/Beach7056/Flowers6114=90000、改Grass H 变66558px 全在Grass掩膜、改Cliff L 变7624px 全在Cliff掩膜、格数改连续唯一色70→29395 仍零泄漏、改Roof画布差0而色带变、复位差0、重载SHA一致、0 error；回归 color-volume-features/corners PASS。如实：色带固定12格（片内更密）、片里无3D场景（预览为自加）、3D侧仍走8角点+3桶HSL（另有GPU验收），面板不直接驱动3D uniform。",
      "project": "next",
      "decodedFrames": 515,
      "reviewEvidence": "artifacts/coverage/1710031224838771027-review-r247.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          514
        ],
        "nativeRevisits": [
          0,
          60,
          300,
          440,
          514
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "五特征 H/S/L 范围 × 逐轴格数面板（色带 + 预览 + 单特征零泄漏）"
      }
    },
    {
      "id": "1708815475801505819",
      "date": "2023-10-02",
      "text": "a cool cliff I came across",
      "topic": "terrain",
      "status": "done",
      "where": "src/terrain/mesa-field.js · src/terrain/rockforms-c09.js · src/core/rock-topology.js · rockforms-c09.html",
      "note": "267帧全核（3 张联系表全看 + 2 帧原尺寸）；全片同一视角模式、**无调试视图**（第 7 问已核，无入口缺口）；五件机制对页全中：贯穿拱洞/圆岩柱列/斜向崖脊/苔只长朝上平顶/屋只站平顶。新测 rockforms-page-browser PASS：dolmen cavityColumns 49 unsupported 0 houses 2、ridge 21/0/3，两档截图与片内构图对应；mesa-referee 4/4 + rock-island-c08 PASS → done。残差单列：原作斜脊/岩盖算法未公开(卡点C)、dolmen 岩盖是平板而片内顶面斜(工程近似)、石材偏冷灰(卡点B)；页面 moss 0 是调色板槽位不落 MOSS_SLOTS → 苔判据由 mesa-referee 承担，不冒充证据",
      "project": "next",
      "page": "overhang.html",
      "decodedFrames": 267,
      "reviewEvidence": "artifacts/coverage/1708815475801505819-review-r288.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          266
        ],
        "nativeRevisits": [
          0,
          130
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "岩盖拱洞/岩柱群/斜脊/平顶苔/平顶小屋 五条可观察行为 + 岩块全连地面"
      }
    },
    {
      "id": "1707497006640365880",
      "date": "2023-09-28",
      "text": "And here's a couple more being generated",
      "topic": "show",
      "status": "done",
      "where": "src/terrain/shrub-band.js · src/terrain/terrainmesh.js:236 · src/core/meshwriter.js:216",
      "note": "600帧全核（6表全看+A/B两张截图）；全片是7段多岛连播，每次换岛前插『灰底1-2帧→纯黑剪影4-6帧』材质/深度调试档共6次（f0040/0150/0219/0331/0502/0555附近，非掉帧）；灌木每级台唇各一圈、台面中部稀。shrub-band-peredge ALL PASS（格5四边1.147/1.087/1.044/0.879、档1/1.31/0.72、bandOn=false全1）+ shrub-band-browser PASS（tall drop6/top6、low drop1/top2、glErrors[]；programs 129→125 为r353后着色器合并）。残差：片内是连续扇贝带、本仓是分立球团串，直边偏窄（美术形态差，未修）",
      "project": "next",
      "decodedFrames": 600,
      "reviewEvidence": "artifacts/coverage/1707497006640365880-review-r396.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          599
        ],
        "nativeRevisits": [
          150
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "台唇灌木带逐边带宽/带宽随转角变化/每层一圈"
      }
    },
    {
      "id": "1707490932017279035",
      "date": "2023-09-28",
      "text": "They are of course 100% texture, painted onto a fairly low, poly mesh. I keep thinking I'm gonna need to give em some volume with billboard sprites, but now I'm not so sure anymore. Especially with the lil' shadows, they look quite volumetric as they are.",
      "topic": "light",
      "status": "done",
      "where": "src/terrain/shrub-band.js · src/terrain/shrub-texture.js:41 · tests/shrub-band-scale-browser.cjs",
      "note": "257帧全核（sheet-00/01/02 + frame-0150 原尺寸）；岛缘橙褐带贴台沿、大瓣外缘、往岛内迅速变稀，机制=逐三角边带×逐像素宽度乘噪声，不变；r334 修量具通道（证据图原为 DOM 合成面、含底部进度角标，改为同 readPixels buffer 落盘 + 2 条断言）后实测五点曲线 w=.12/.18/.24/.30/.36 → bodyP90 10/10/18/24/32、fullP90 14/18/28/36/44，r333 两点线性拟合在 .36 处预测 .1387 实测 .2465(1.78×) 外推失效；打平片内 R.1385 在 w≈.24(body)/.18(full)，.36 反而偏厚 1.4–1.8×；默认常量不动（视觉语言待拍板）",
      "project": "next",
      "decodedFrames": 257,
      "reviewEvidence": "artifacts/coverage/1707490932017279035-review-r105.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          256
        ],
        "nativeRevisits": [
          1,
          150,
          257
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "灌木边带宽度标定（apothem 130 同机位）"
      }
    },
    {
      "id": "1707490274425884929",
      "date": "2023-09-28",
      "text": "I added back the lil' shrubbery at the edges of things for like the 3rd time",
      "topic": "life",
      "status": "done",
      "where": "src/core/edge-inset.js · src/life/vegetation.js",
      "note": "342帧全核（4表全看+原尺寸0220）；r392 复核未腐：edge-inset.mjs 216 组 PASS + shrub-edge-browser EXIT 0（quad anchors 847 与 r378 逐位同、mixed 776、translated/restored 不变、version 662/829）；片内是沿每层台唇的连续扇贝带（内缘碎裂、带宽约台面 1/8–1/10），本仓为分立球团串 —— 形态差与 w≈0.36 仍等拍板；证据改为按 ID 单独成文（旧账指向共享的 shrub-edge-review.md）",
      "project": "next",
      "decodedFrames": 342,
      "reviewEvidence": "artifacts/coverage/1707490274425884929-review-r392.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          341
        ],
        "nativeRevisits": [
          220
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "台唇内收锚点 + 沿唇发点（几何/运行时两层）"
      }
    },
    {
      "id": "1705195380457996629",
      "date": "2023-09-22",
      "text": "I tamed the texture based surface shadows a bit, so the shadow casting height is independent of the z test height. Now I only get shadows over grass-cliff edges and under roofs. It has some artifacts across UV borders, but it's quite subtle so I might not actually have to fix it.",
      "topic": "light",
      "status": "done",
      "where": "src/light/surface-shadow.js · surface-shadows.html",
      "note": "300帧全核；原文「投射高度独立于 z 测试高度 → 只剩草崖边与屋檐」在真 World 上量到：门槛0 覆盖 14.28% → 门槛.6 覆盖 5.46%、崖缘份额 99.8%、别处 1px、同状态 GPU 噪声 0；洞内第二张图 143px。页面补瓦檐抬升/接收面/落点统计，提示语去过期句。如实：地形场景无建筑顶面（檐下 0.0%，屋檐由 surface-shadow-casters 夹具断言）；纹理浮凸与 UV 接缝不覆盖。",
      "project": "next",
      "decodedFrames": 300,
      "reviewEvidence": "artifacts/coverage/1705195380457996629-review-r203.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          299
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "真 World（mixed/quad）投射门槛两档落点 + 洞内接收面 + GPU A/B"
      }
    },
    {
      "id": "1704246032626762189",
      "date": "2023-09-19",
      "text": "Ok, I think maybe this is a bit of a sweet spot. It's got a nice variable density texture to it. There are some height segmentation lines to help with readability, but they don't feel too synthetic.",
      "topic": "texture",
      "status": "done",
      "where": "src/terrain/blotch-atlas.js · src/world/view-shading.js · blotches.html · tests/blotch-atlas-matrix-browser.cjs",
      "note": "564帧全核（sheet-00…05 六张 + frame-0500 3× 裁切）；顶面大色块柔和无接缝、无平铺瓦片，机制判定不变；r334 复跑 cited 测试初跑 4 红，定性为判据随取景漂（近景档 covered 83–94% 是岩壁、deltaSD 把『一帧几块斑块』当振幅），改判 deltaP90 比值 0.65–1.6（实测近/远 0.741/0.810）+ 近景被上色≥8% 画幅；复跑 PASS。附注：该支在 r331『门禁 399/399 全绿』名单里，当时实为红",
      "project": "next",
      "decodedFrames": 564,
      "reviewEvidence": "artifacts/coverage/1704246032626762189-review-r267.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          563
        ],
        "nativeRevisits": [
          1,
          500,
          564
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "跨地形×跨距离整组对照（图集上色/振幅/梯度）"
      }
    },
    {
      "id": "1704218784028905984",
      "date": "2023-09-19",
      "text": "I tried some texture based shadows. Note the shadows on the grass and along the roof edges. Looks kinda cool, but feels a bit too 3D for what I'm going for this time. I feel like it clashes with lines, and I like lines more.",
      "topic": "light",
      "status": "done",
      "where": "src/light/surface-shadow.js · surface-shadows.html",
      "note": "335帧全核；本条是同一机制的上一档（门槛≈0 的「太 3D」版）：真 World 门槛0 覆盖 14.28%/12.65%，调好后 5.46% 且崖缘份额 99.8%、别处 1px，GPU A/B 12325/8325px 同状态噪声 0。页面入口与本条共用一处改动（瓦檐抬升/接收面/落点统计）。如实：影软边比片内窄（美术差），阴影只铺朝上顶面、不上岩壁立面。",
      "project": "next",
      "decodedFrames": 335,
      "reviewEvidence": "artifacts/coverage/1704218784028905984-review-r203.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          334
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "真 World（mixed/quad）门槛 0 对比 .6 的覆盖率与落点"
      }
    },
    {
      "id": "1703750394164199473",
      "date": "2023-09-18",
      "text": "Looking at my procedural stylized ground texturing again. Really like the swirly blobbyness of these. They feel kind of damp for some reason.",
      "topic": "texture",
      "status": "done",
      "where": "src/terrain/blotch-pattern.js · src/terrain/blotch-atlas.js · src/world/view-shading.js#blotchatlas · blotches.html",
      "note": "592帧全核(6张联系表全看)：r343 复核，四项可观察行为(不规则软边块/顺坡流线/沙岩弱调制/世界空间无接缝)逐项对上，机制等价；blotch-atlas.mjs + blotch-judge-style.mjs PASS。本轮抓到并修掉一处过期阈值：blotch-atlas-rim-browser 近景 A/B 的 b0_b14>300 是旧世界常数(r337记464)，r342 改 shape.js 后实测251(主档446 vs 464, 噪声0, .30档1847=7.36×)，改结构判据后 PASS",
      "project": "next",
      "decodedFrames": 592,
      "reviewEvidence": "artifacts/coverage/1703750394164199473-review-r343.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          591
        ],
        "nativeRevisits": [
          1,
          296,
          592
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "地面斑块(不规则软块/顺坡流线/弱调制/无接缝)与图集 rim/bleed 接线"
      }
    },
    {
      "id": "1699146321318314094",
      "date": "2023-09-05",
      "text": "Oh! And now I finally figured out how to make non-straight sedimentary lines! Most of the texturing math is kinda linear, so I though the lines had to be linear too. But I could (obviously) just make the whole world wobbly, do the texturing math, then simply undo the wobble.",
      "topic": "texture",
      "status": "done",
      "where": "src/core/sediment.js · src/world/view.js · src/terrain/terrainmesh.js · sediment.html(toggle=strata)",
      "note": "456帧全核（sheet-00..04全5张实看+0120/0192原尺寸）；层带随崖面凸起下凹回升、跨棱同相位、间距≈崖高1/5（0120原尺寸确认）；0190-0195 与 0233-0237 两次纯黑剪影=A/B对照档（0192原尺寸只有轮廓无层理），恢复后层带形态不变；sediment.mjs 5 PASS(maxΔ0/逆映射3.55e-15/Jacobian0.186)、sediment-browser PASS(quad wall14640 与 r355 逐位同、version662/829 同、seam0)",
      "project": "next",
      "page": "sediment.html",
      "toggle": "strata",
      "decodedFrames": 456,
      "reviewEvidence": "artifacts/coverage/1699146321318314094-review-r384.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          455
        ],
        "nativeRevisits": [
          1,
          120,
          192,
          455
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "弯层理：wobble 场 + 撤回 + GPU 直弯 A/B"
      }
    },
    {
      "id": "1699038611125985317",
      "date": "2023-09-05",
      "text": "Looking att sedimentation lines again. Helps make large cliffs more interesting. Also makes their shape a bit more readable maybe.",
      "topic": "terrain",
      "status": "done",
      "where": "src/core/sediment.js · src/core/sediment-bands-c09.js · src/world/view.js#setStrataDebug · sediment.html?view=lit|unlit",
      "note": "620帧全核（7表全看+原尺寸0280/0469）；r392 复核未腐：sediment.mjs 5/5 + sediment-browser EXIT 0（mixed wall 10476 / ribbon 2700 / other 16095，quad 14640/4044/23607，version 662/829、seam 0）；调试档分段与 sediment.html 注记逐段对上；修正旧账「红色覆盖」= 扭曲网格线框盒；陡面带宽偏宽为已知美术差",
      "project": "next",
      "page": "sediment.html",
      "toggle": "strata",
      "decodedFrames": 620,
      "reviewEvidence": "artifacts/coverage/1699038611125985317-review-r392.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          619
        ],
        "nativeRevisits": [
          280,
          469
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "弯层理：wobble 场 + 迭代逆映射 + 四档调试视图"
      }
    },
    {
      "id": "1696896119794479541",
      "date": "2023-08-30",
      "text": "On the other hand, I've always wanted to make a game in the Art Nouveau style. This might be a good fit. Look how neat and controlled the grass blotches bleed over the cliff edges.",
      "topic": "terrain",
      "status": "done",
      "where": "src/terrain/blotch-atlas.js · src/terrain/blotch-tongue-c09.js · src/world/view-shading.js#blotchAt · blotches.html",
      "note": "550帧全核（6张联系表+原尺寸0340）：Art Nouveau 草斑块越崖沿——顶面团块+崖肩窄描边+短渗出+深部干净，三件都在读数里；本轮 blotch-atlas/blotch-judge-style 两支逻辑 + blotch-atlas-rim-browser（fail:[]）全 PASS，depth.bleed14 0.100/带宽0.102世界单位/顶面3.5%上色/关档deepest 0，机制未漂；缺：团块边界手绘感与第三档深斑（美术标定）",
      "project": "next",
      "decodedFrames": 550,
      "reviewEvidence": "artifacts/coverage/1696896119794479541-review-r347.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          549
        ],
        "nativeRevisits": [
          340
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "顶面团块上色 + 崖肩窄描边 + 崖面等深渗出 + 关档干净（逻辑与像素双侧）"
      }
    },
    {
      "id": "1696864977171189980",
      "date": "2023-08-30",
      "text": "I'm slowly emerging from a huge refactoring... While this here is not exactly the look I'm going for, it's showing off a big improvement to the texturing. I'm now able to draw with much bigger blotches without the blotches bleeding across and messing up important edges.",
      "topic": "texture",
      "status": "done",
      "where": "src/terrain/blotch-atlas.js · src/ui/scene-enhancement.js · index.html?scene=town&enhance=1",
      "note": "502帧全核（6表+原尺寸0120）；顶面米黄大斑更大更少、到崖肩整齐停住、凹角不越界、崖壁素色零渗色、裙边与沉积线分层；blotch-atlas/judge-style/tongue/tone(20/20)/atlas-rim 全绿；顺带清账：r334/r347 记的 blotch-atlas-matrix-browser 单跑 4 红本轮不复现（fail:[]，三档 coveredPct 86.2 / bandAmp 8.175 / worldPerPx 0.0087）",
      "project": "next",
      "decodedFrames": 502,
      "reviewEvidence": "artifacts/coverage/1696864977171189980-review-r349.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          501
        ],
        "nativeRevisits": [
          120
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "顶面斑块+崖肩停色+崖壁零渗色+裙边分层 运行验收"
      }
    },
    {
      "id": "1677242779162877952",
      "date": "2023-07-07",
      "text": "I am (once again) rewriting my generic triangle graph system to (hopefully) be more robust and generic. Here's a stress test where I'm adding random verts, making sure the graph stays mainifold and delauney-ish along the way.",
      "topic": "grid",
      "status": "done",
      "where": "src/core/trigraph.js · src/core/trigraph-edit-c08.js · trigraph-c08.html",
      "note": "279帧全核（3张联系表+原尺寸0250/0278）；增量插点压力测试已完整：trigraph.js 的 add/flip/legalize/check(Infinity) 加 trigraph-edit-c08.js 局部编辑（addTracked 边差分 / removeVertex 星形环耳切+Lawson / moveVertex 失败回滚 / checkLive），note 里挂了多轮的「局部编辑接口待补」核实为过期；页面 trigraph-c08.html 补运行验收 tests/trigraph-c08-browser.cjs（200步 verts200/tris385/染色边33、全查401面 流形✓ Delaunay✓ 退化0；删5点 tris375 仍✓；移5点 活跃195 仍✓；0 console error），截图 trigraph-c08-insert/-delete.png 已 ViewImage 核过。口径仍成立：浮点容差诊断不等于精确谓词，画面不证严格 Delaunay。",
      "project": "next",
      "decodedFrames": 279,
      "reviewEvidence": "artifacts/coverage/1677242779162877952-review-r120.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          278
        ],
        "nativeRevisits": [
          50,
          150,
          250,
          278
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "增量插点 + 局部编辑（删点/移点）运行验收；严格 Delaunay 不证"
      }
    },
    {
      "id": "1671840905957978113",
      "date": "2023-06-22",
      "text": "Hmm.. I thought it was gonna be too wacky but maybe it's kinda cool",
      "topic": "show",
      "status": "done",
      "where": "src/core/terrain-burial.js · terrain-stages.html",
      "note": "246帧全核；抬地面吞建筑的规则之外补齐了剩余两条缺口：崖面墙裙残留（cliffSkirt：台账×只剩屋顶×崖面，ground-0.34 内缩 0.08）与悬檐联动（每面配一个 ground..ground+0.45、再缩进 0.17 的檐下暗带，bands 与 notches 一一对应）；页面 #bury 按深度顺序画墙裙+暗带并暴露 skirt()；无剩余缺口",
      "project": "next",
      "decodedFrames": 246,
      "reviewEvidence": "artifacts/coverage/1671840905957978113-review-r106.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          245
        ],
        "nativeRevisits": [
          1,
          120,
          245
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "地表掩埋 + 崖面墙裙残留 + 悬檐联动（World 体素 + 页面像素验收）"
      }
    },
    {
      "id": "1671808851895627776",
      "date": "2023-06-22",
      "text": "If your terrain generator supports overhangs you gotta flaunt it. I don't make the rules, but I do follow them.",
      "topic": "terrain",
      "status": "done",
      "where": "src/terrain/shape.js（4d EM 写在 maxShift/guard 之后）· overhang.html",
      "note": "303帧全核；柱侧壁/柱间洞口/岩檐底面三项机制在（r340 4c + 本轮 4d）；r342 修掉顶沿 B 样条弯边中点 EM 早写（maxShift 钳制与 guard 之后还移动 J）——混合岛 9 切面 241 条弯边里 112 条中点落在 A→B 弦外，修后 0；门禁 overhang-soffit 连续 5 轮红转 PASS（近壁在柱心之前 0.185–0.191，修前越过柱心 0.086）；层理厚度/柱顶圆角属美术标定差，不计机制缺口",
      "project": "next",
      "page": "overhang.html",
      "decodedFrames": 303,
      "reviewEvidence": "artifacts/coverage/1671808851895627776-review-r342.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          302
        ],
        "nativeRevisits": [
          1,
          40,
          302
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "柱侧壁满宽连续 + 柱间洞口可透视 + 岩檐底面可见"
      }
    },
    {
      "id": "1670794261669769217",
      "date": "2023-06-19",
      "text": "Oh, and I finally got this lovely rock feature to show up! When working with WFC, sometimes you build a cool tile and it wont show up in forever, since it's conditions are so specific. You forget about it, and then suddenly: poof!",
      "topic": "terrain",
      "status": "done",
      "where": "src/terrain/features.js · src/core/module-audit.js",
      "note": "247帧全核（3张联系表+原尺寸0122）；片子只是已生成结果的绕岛展示（岩拱板+拱洞+小屋+水中倒影），无UI无鼠标无WFC迭代，所以稀有度来自原文而非画面；features.js 已有岩拱，module-audit.js 补有限样本拓扑诊断（4922次候选、命中0/0/1/3均穷尽、预算截断判未知），明确不等于WFC出现概率",
      "project": "next",
      "decodedFrames": 247,
      "reviewEvidence": "artifacts/coverage/1670794261669769217-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          246
        ],
        "nativeRevisits": [
          122
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "岩拱特征 + 有限样本模块诊断（逻辑+浏览器）"
      }
    },
    {
      "id": "1670790425232175108",
      "date": "2023-06-19",
      "text": "I'm prepping for a talk in Cambridge next week, thus all the gifs. I made my generator also output pure triangle/hex and square grids, to illustrate why I'm going for my mixed approach.",
      "topic": "grid",
      "status": "done",
      "where": "src/core/grid-kinds-c08.js · src/core/grid.js · src/world/app.js · index.html?grid=hex|square|tri&scene=terrain · grids.html?t=kinds",
      "note": "610帧全核（7张联系表+原尺寸0103/0180/0266/0360）：片=同一管线在方/六/三角三档纯格型各出一岛、末段混合格出城；本轮复跑 grid-kinds-browser + grid-kinds-hex-island 22 checks 全 PASS（每格6/4/3边、顶点被3/4/6格共用、V-E+F=1、格线与图精确恒等），机制未漂；形制差：原片软坡+六棱柱，本仓台地阶（同组1669软坡续项）",
      "project": "next",
      "decodedFrames": 610,
      "reviewEvidence": "artifacts/coverage/1670790425232175108-review-r347.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          609
        ],
        "nativeRevisits": [
          103,
          180,
          266,
          360
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "三档纯格型 + 混合格的主场景运行验收（晶格类型/拓扑/格线同源）"
      }
    },
    {
      "id": "1670725072540106755",
      "date": "2023-06-19",
      "text": "Here's a comparison showing no-, dumb- and hierarchical smoothing. The hierarchical smoothing helps preserve the intent of the input-tiles while smoothing out the jankyness from the weird underlying grid and from the limited slope angles in the input tileset",
      "topic": "grid",
      "status": "done",
      "where": "src/terrain/shape.js#shapeTerrain · hierarchy.html(#mode/#modes/window.hierarchyModes)",
      "note": "164帧全核（2张联系表+f0130原尺寸）；片内三段标签 no(0-64)/dumb(65-119)/hierarchical(120-163) 与 shape.js#shapeTerrain 三档一一对应，切点 64→65、119→120；读数按当前代码重记：崖顶转角 73.14/77.93/65.65、面积漂移 0/13.85/9.90（r166 记 71.80→61.03、0/12.84/12.24，因 grid.js 12.2h + shape.js 8.8h 改动后岛重算），三档相对关系不变（hierarchical 转角最低），rankDiff 0/pinned 0/matNoOpt 0 仍全绿",
      "project": "next",
      "decodedFrames": 164,
      "reviewEvidence": "artifacts/coverage/1670725072540106755-review-r357.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          163
        ],
        "nativeRevisits": [
          30,
          64,
          65,
          119,
          120,
          163
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "三档平滑（no/dumb/hierarchical）页面切档 + 三档读数 + 运行验收"
      }
    },
    {
      "id": "1670720537662836736",
      "date": "2023-06-19",
      "text": "I smooth my mesh according to an edge type hierarchy. Black is hard, red is game-tile-border and blue is material-border. Verts only get to pull at equal or lower order verts, and only along the appropriate edges",
      "topic": "build",
      "status": "done",
      "where": "src/terrain/shape.js#rank · hierarchy.html(#clsOn/#clsSlice/#focusMat/matAnchor) · window.hierarchyClasses",
      "note": "102帧全核（2张联系表+f0001原尺寸）；黑=硬边/红=模块边界/蓝=材质边界三类在 shape.js#rank 与页面三色层里为真，蓝段只在岸线那一小段（当前 1 条/17 对输入，r167 记 5 条/11 对，因 grid.js 12.2h、shape.js 8.8h 改动后岛重算），不声称与原片三角网等价；r357 查出判据腐化：focusMat 取「第一个 material 顶点」id 661(−3.80,−4.84)，而唯一蓝段在 (5.0,1.8) 相距 11.4wu、投影 NDC y 16.07 完全出框 → 蓝像素 0；改为按最长蓝段中点取锚点并加结构判据，测试转绿（matAb blue 0→33px）",
      "project": "next",
      "decodedFrames": 102,
      "reviewEvidence": "artifacts/coverage/1670720537662836736-review-r357.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          101
        ],
        "nativeRevisits": [
          1,
          25,
          38,
          46,
          101
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "三类边分级着色（黑硬边/红模块边界/蓝材质边界）+ 逐切面段数 + 材质边界近景运行验收"
      }
    },
    {
      "id": "1670064751181791233",
      "date": "2023-06-17",
      "text": "I figured out how to mimic Thread.Sleep() in Burst! Just store time in a static unsafe NativeArray! Then you can write to it from the main thread and read from it inside a job! Probably super bad in many ways but good enough for visualization and debug!",
      "topic": "tools",
      "status": "done",
      "where": "src/terrain/pipeline-job-c08.js + pipeline-job-worker-c08.js · job-c08.html",
      "note": "420帧全核（5张联系表）；片内=一轮22.83s：清空→三角网逐点生长7.4s→抬墙→灰模→纯黑剪影0.38s→上色→静止，可分辨的阶段边界与CLIP_RHYTHM对齐（tri7.41/7.07、sil0.38/0.40、一轮22.0/22.83）；job 线程+共享时钟慢放机制早已在（runJob/createJobControl/makeJobSleep/Atomics.wait + module Worker），本轮补的是真缺口：serve.py 没发COOP/COEP→页面crossOriginIsolated=false、SharedArrayBuffer不存在→退成copied-busywait（暂停键死、倍率只在启动读一次）；现只给 /job-c08.html 与 /src/terrain/pipeline-job* 发COOP/COEP。新测 tests/pipeline-job-shared-clock-browser.cjs PASS：coi true+sab可用+mode shared-atomics+真Worker实例、job睡觉期间主线程rAF 24帧/400ms、阶段顺序全对、运行时主线程setScale(0.02)让clay从2771ms掉到145ms（19.1×，墙钟与时间线同值）、暂停后消息155→155不动且恢复后继续、?rounds=2出现2次clear；回归 pipeline-job-c08.mjs/pipeline-stages.mjs/terrain-stages-browser.cjs PASS",
      "project": "next",
      "decodedFrames": 420,
      "reviewEvidence": "artifacts/coverage/1670064751181791233-review-r146.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          419
        ],
        "nativeRevisits": [
          1,
          150,
          225,
          232,
          419
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "job 线程 + 共享时钟分阶段慢放"
      }
    },
    {
      "id": "1669315384619540487",
      "date": "2023-06-15",
      "text": "The generator consistently spits out pretty cool islands now",
      "topic": "terrain",
      "status": "done",
      "where": "src/terrain/island-quality-c09.js · islands-c09.html?stage=sea|shore|silhouette|full&consistent=0|1&soft=1",
      "note": "649帧全核（7表全看+原尺寸0330）；四阶段切换（空帧/白轮廓/纯黑剪影）与体检重生仍对上，四岛 tries 2/1/1/2、陆 0.31-0.34、层 9/9/9/8（seed36415 由 7 漂到 8，岛型重抽）、崖 130-234、阶 447-498、关体检 2/8 不合格、阶段 vis 6/7/20/23",
      "project": "next",
      "decodedFrames": 649,
      "reviewEvidence": "artifacts/coverage/1669315384619540487-review-r398.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          648
        ],
        "nativeRevisits": [
          1,
          330,
          648
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "四阶段 + 体检重生 + soft=1 交叉"
      }
    },
    {
      "id": "1666429884208381953",
      "date": "2023-06-07",
      "text": "I've been banging my head against various shore line rendering options for a good week now. Gonna stick with this for now I think, which is basically just a refined version of what I did for Bad North and Townscaper.",
      "topic": "water",
      "status": "done",
      "where": "src/water/shore.js · src/water/foam-mask.js · src/world/view-c10.js",
      "note": "630帧全核；岸裙+浪带本体早有，本片两条遗留（蓝线窄湾交叠 / 泡沫mask）核实为缺运行验收：?c10=shoreclamp 使穿岸 11.70%→0.92%（收回204顶点）、?c10=foammask 出碎斑泡沫（带内孔洞>50%、屏幕A/B 5594px、噪声0）",
      "project": "next",
      "page": "shoreloops.html",
      "decodedFrames": 630,
      "reviewEvidence": "artifacts/coverage/1666429884208381953-review-r178.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          629
        ],
        "nativeRevisits": [
          1,
          500,
          629
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "岸裙浪带 + 窄湾防穿岸 + 泡沫遮罩"
      }
    },
    {
      "id": "1664566546683899905",
      "date": "2023-06-02",
      "text": "Here's a distance field-like mesh skirt solution very similar to Townscaper and Bad North. It works for calm waters I guess... But I would like something with a bit more punch this time. A bit more crashing waves.",
      "topic": "water",
      "status": "done",
      "where": "src/water/shore.js#buildShore(haloTarget/次序约束) · src/world/view.js:391(skirtField) · tests/shore-skirt-field-browser.cjs",
      "note": "340帧全核（4表 + 0083/0200 原尺寸）：白细线+淡青晕两层同属一条等距裙带，湾内宽/岬角窄，全程平静水无碎浪无浪冠；r388 复跑 shore-skirt-field-browser PASS：mixed 13/768=1.69%（旧42/768=5.47%）、quad 22/828=2.66%（旧48/828=5.80%）、max=haloTarget 1.04625、cv .214，与 r378 逐位同；残差=quad 夹缝反向三角 2.66%、原作场公式/晕色调未公开",
      "project": "next",
      "decodedFrames": 340,
      "reviewEvidence": "artifacts/coverage/1664566546683899905-review-r388.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          339
        ],
        "nativeRevisits": [
          83,
          200
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "距离场式岸裙：外圈落点/湾宽岬窄/A-B 旧档"
      }
    },
    {
      "id": "1664565063552847873",
      "date": "2023-06-02",
      "text": "I'm trying out using a shader based fluid simulation. But I'm skeptical. It seems to need 32 bit float render targets, and I don't trust that those will work across platforms. Might also be a challenge to tweak, stylize, and feed back to CPU if needed.",
      "topic": "water",
      "status": "done",
      "where": "src/world/float-bands.js · float-bands.html",
      "note": "117帧全核（2张联系表+3张原尺寸，第198轮已看，本轮复核）；片内=平流场按 plasma 色带铺在真实几何上。旧note的『缺假彩色可视化页』本轮收口：新建 src/world/float-bands.js（clone view.worldMesh.geometry 12854 三角 + RGBA float 纹理 + 片元世界 xz 采样 + CPU 孪生调色板）+ float-bands.html；新测 tests/float-bands-browser.cjs 11/11：色带占 76% 且天空不着色=非全屏quad、色相 18 档/相邻跳变 0.36%、120 步变化 63.6%、GPU 与 CPU 孪生 76/77 点 Δhue<12°（中位 0.00°）、8级量化A/B把档塌到 10、噪声 0。仍非流体求解器（固定涡旋无散度投影），跨平台信任不可验",
      "project": "next",
      "decodedFrames": 117,
      "reviewEvidence": "artifacts/coverage/1664565063552847873-review-r202.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          116
        ],
        "nativeRevisits": [
          0,
          58,
          116
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "假彩色色带铺面（真实 World 几何 + 浮点纹理 + CPU 孪生对表）；不含流体求解器与跨平台矩阵"
      }
    },
    {
      "id": "1654401054828638214",
      "date": "2023-05-05",
      "text": "An quaint island being procedurally generated",
      "topic": "terrain",
      "status": "done",
      "where": "src/terrain/pipeline-stages.js · src/terrain/clay-ao.js · terrain-stages.html",
      "note": "343帧全核；两条剩余缺口补齐：灰模AO与软阴（新模块 src/terrain/clay-ao.js：vertexAO 半径2.6距离加权、sunShadow 沿太阳方向步进返回被挡比例→渐变压暗、shadeFactor 合成 + 下限0.34；页面可A/B，AO 0.612–1.000/97档）与生成后地形微调（tweakTerrain 余弦falloff 只改高度不重铺拓扑 + terraceArea，台地 202.1→210.1、两次微调单调）；无剩余缺口，表现层差异（Unity实时拾取 vs canvas等距）不计为机制缺口",
      "project": "next",
      "decodedFrames": 343,
      "reviewEvidence": "artifacts/coverage/1654401054828638214-review-r106.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          342
        ],
        "nativeRevisits": [
          1,
          150,
          200,
          260
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "灰模 AO+软阴（顶点遮蔽场 + 太阳方向软阴影）与生成后台地微调（含页面 A/B 与像素验收）"
      }
    },
    {
      "id": "1593215065423245313",
      "date": "2022-11-17",
      "text": "Making a lil dynamic sprite packer, able to add and remove sprite allotments at runtime. I had one of these in Bad North and found it very useful. Here, the sprites are baked live from meshes. So I guess it's basically impostors. Though I expect to use it for much else too.",
      "topic": "life",
      "status": "done",
      "where": "src/life/impostor.js#ImpostorBaker · src/world/view-post-extras.js · atlas-live.html",
      "note": "164帧全核（sheet-00/01 全看 + frame-0060/0100 原尺寸）：512²单通道图集调试视图，槽位带矩形框+编号(0/1/3/7/8/24/28/29)，黄框=本帧新分配槽；f0038/0056/0076 三次短清空+f0141起长留空，清空后仍留格缝与编号(非纯黑，纠正旧读数3次→4次)；释放先出淡影再全清=release(residue)两路。残差=原模型/贴图(卡点B)",
      "project": "next",
      "decodedFrames": 164,
      "reviewEvidence": "artifacts/coverage/1593215065423245313-review-r280.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          163
        ],
        "nativeRevisits": [
          60,
          100
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "运行时增量图集：按编号分槽/新增/扩容/释放残影"
      }
    },
    {
      "id": "1590674061092212738",
      "date": "2022-11-10",
      "text": "In the vertex shader, my grass gets to sample that contrast texture both where they stand, and also raycast into the background. The outline strength is determined by the difference between these two samples! Not perfect, but pretty good! Not too jittery when turning the camera",
      "topic": "light",
      "status": "done",
      "where": "src/world/view-c11-grassline.js · src/core/c11-maps.js#bakeContrastHeightMap/grassOutlineStrength · index.html?c11=grassline&shade=contrasttex",
      "note": "181帧全核（sheet-00 复看）。r380 归因并收口既有红 case A：ringDarkFrac 是 0.62×中心色自归一化阈值，棕色灌木卡本体已低于该阈值 ⇒ 占比饱和 0.823→0.976 假红（r150 的 0.855→0.575 只因当时卡体更亮）；逐像素实测 A 变暗 0/变亮 239、B 变暗 1377/变亮 0，说明描边确实按反差消失/出现。判据改为 inkDelta 方向性（A ringDarker=0 且 ringBrighter>0；B 反向），PASS；GPU 回读 48 丛 maxDiff 0.003。",
      "project": "next",
      "decodedFrames": 181,
      "reviewEvidence": "artifacts/coverage/1590674061092212738-review-r150.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          180
        ],
        "nativeRevisits": [
          1,
          90,
          180
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "顶点着色器站立处+背景射线两次反差采样 → 描边强度（单卡隔离 GPU 回读 vs JS 孪生、开/关逐像素方向）"
      }
    },
    {
      "id": "1590669875869286400",
      "date": "2022-11-10",
      "text": "An early look at grass billboards. I really like how they add a completely new kind of shape and detail frequency.",
      "topic": "life",
      "status": "done",
      "where": "src/life/vegetation.js#refresh/capKind/addClump(max.tufts 9200) · src/core/anchored-billboard.js · billboard-anchor.html",
      "note": "249帧全核（3表 + 0090/0200 原尺寸）：草=朝镜头锚定广告牌，沿崖脚/台沿/坡成离散簇，沙面与平地中心刻意留空；r388 复跑 anchored-billboard-browser PASS：quad tufts=8263 / mixed 6059（正是 r387 抬上限的依据，现丢 0）、锚定档绕4方位漂移 0、legacy 档 0.09–0.11；残差=单卡5瓣 vs 片内5–9瓣、离散簇 vs 局部连续边带（美术标定）",
      "project": "next",
      "decodedFrames": 249,
      "reviewEvidence": "artifacts/coverage/1590669875869286400-review-r388.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          248
        ],
        "nativeRevisits": [
          90,
          200
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "草丛广告牌：形态/朝向/分布/上限预算"
      }
    },
    {
      "id": "1584623053061099520",
      "date": "2022-10-24",
      "text": "I wrote a thing to splice houses into the terrain. Mostly, the houses are part of pre-build tiles, but would be useful insert them at will too. You can kinda see the structure of my mesh system and mesh algoritms by how the yellow lines are rotating around the verts.",
      "topic": "terrain",
      "status": "done",
      "where": "src/build/splice-polygon-c09.js · src/terrain/terrainmesh.js · src/core/palette.js（BUILD.roofSplice）· splice-c09.html（?pad 自造平顶）· tests/splice-polygon-c09-browser.cjs",
      "note": "453帧（sheet-00/02/04 本轮重看+0340原尺寸，sheet-01/03 r350 已看）；四件机制仍在：6点1凹口轮廓拼入、周边重网格+黄线绕顶点、柠檬黄单层房含白烟囱、与预制tile房同场；splice-polygon-c09-browser PASS（mixed 703kept/43removed/0.49°、quad 956/44/1.93°、areaCheck 0、A/B off=0/0）。仍缺：骨架屋顶异于片内主翼+低翼、墙色米白vs冷蓝灰（全局调色板美术标定）、外环薄片最小角0.49°几何下限",
      "project": "next",
      "decodedFrames": 453,
      "reviewEvidence": "artifacts/coverage/1584623053061099520-review-r355.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          452
        ],
        "nativeRevisits": [
          1,
          340,
          452
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "任意轮廓房屋拼入地形（重切+凹角+下沉墙+坡顶）"
      }
    },
    {
      "id": "1582757294672314368",
      "date": "2022-10-19",
      "text": "I'm seeing if my light volume approach can work with point lights too. The low resolution is noticeable for sure. Especially when you move em around like this. But if you keep em big and soft and somewhat still I think it's gonna be good.",
      "topic": "light",
      "status": "done",
      "where": "src/core/voxel-ray.js · src/light/lightvolume.js · src/world/view.js · lightvolume.html",
      "note": "176帧全核（2张联系表+原尺寸0000/0080）：固定蓝光+移动红光，软衰减伴可见块边；点光体积未腐化，mixed峰值5.632/关档0.947、pointCount2、3次反弹0.3836→0.0412→0.0098；仍差单RGB体积（非六方向SDF/mega-texture）与形变漏光",
      "project": "next",
      "decodedFrames": 176,
      "reviewEvidence": "artifacts/coverage/1582757294672314368-review-r374.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          175
        ],
        "nativeRevisits": [
          0,
          80
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "点光体积：两色累加/遮挡/开关"
      }
    },
    {
      "id": "1582293326815862786",
      "date": "2022-10-18",
      "text": "I thought it would be too expensive to properly evaluate each tile placement. But! While the number of possible tiles is indeed very large, it is actually quite small around the collapsed edge! Thus, my algorithm now tries to expand (and interconnect) a simplified nav graph.",
      "topic": "grid",
      "status": "done",
      "where": "src/core/frontier-candidates.js（frontierCandidates 只读探针 / expandFrontier 增量放置+nav 互连 / twoFronts 双锋面）· wfc.html?expand=1",
      "note": "434帧全核：0–190 为二维导航图生长（细暗线=格网、亮线=简化导航图、绿/黄=两粒种子的两个连通块，f100–110 绿归零=互连成一张，f155 后饱和静止），191–433 为结果岛三维转台。旧note「尚未实现增量生成与简化导航互连」= 过期账：expandFrontier 早在 src/core/frontier-candidates.js（文件头署本片ID）实现「只对最后放置格的邻居重算候选 + 最小候选优先 + 前向一步校验 + 可走边压入 nav + 并查集报互连点」，但页面只接了只读 frontierCandidates 探针。本轮补 wfc.html 的 #expand 入口/回放/双锋面开关/导航图视图 + window.frontierExpand 探针，并给模块加默认关闭的 twoFronts（两粒种子轮流推进，对齐原片两条锋面）。实测混合网格 147格/放置145/死格0、每步只看17.24格 vs 剩余73格、每格候选3.72/24、导航边236（页面重算==模块）、两锋面37/37→互连于第133步；四边 206/204/0、导航388、互连191。像素黄447→23972单调增、绿699→10526→0。反向对照关双锋面：50%处两组73/1、绿线0。形制差（非缺口）：本仓合并点(90%)比原片(~66%)更晚、tile目录为二进制socket。",
      "project": "next",
      "decodedFrames": 434,
      "reviewEvidence": "artifacts/coverage/1582293326815862786-review-r141.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          433
        ],
        "nativeRevisits": [
          0,
          45,
          120,
          160,
          190,
          433
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "真页面 wfc.html 混合+四边双网格：增量放置守恒、坍缩边缘宽度与每格候选数、导航图边数与互连点、逐步只读回放一致、像素黄增绿并、双锋面 vs 单锋面反向对照"
      }
    },
    {
      "id": "1580846877855338497",
      "date": "2022-10-14",
      "text": "Here's the slowed down bounce sequence. You can see how the mega texture and the light volume affect each other back and forth. After about the 3rd bounce, further bounces are not noticeable.",
      "topic": "light",
      "status": "done",
      "where": "src/light/megatexture-gi.js（bakeMegaTextureGI 的 gatherVolume/relightTexture 交替）· src/world/view-c11-megagi.js（showStage/endStages）· megatexture-gi.html（三张贴图 + 慢放/结束按钮）",
      "note": "41帧全核（4.18fps/9.56s）；mega texture↔六向光体积交替往返已实现并跑出运行验收：14 步快照里 volume k 只改光体积（贴图改 0 项）、texture k 只改贴图（体积改 0 项），像素台阶 +10.2/+1.16/+0.17/+0.04 级、相对变化 122.87%→5.50%→0.97%，tex3→tex6 仅 3142px（0.3%）对应原文第 3 次后看不出。本轮修两处展示层缺口：慢放阶段漏关 fill 补光（direct 暗像素 0.63%→1.91%）、结束慢放不打断播放循环（加 playToken）；新测 tests/megatexture-bounce-browser.cjs；回归 megatexture-gi.mjs / lightbaker-textures-browser.cjs PASS。原 note 记的『往返反馈未做』核实为过期账。",
      "project": "next",
      "decodedFrames": 41,
      "reviewEvidence": "artifacts/coverage/1580846877855338497-review-r136.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          40
        ],
        "nativeRevisits": [
          7,
          12,
          19,
          25,
          40
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "往返反弹的页面运行验收：单向往返状态断言、慢放入口、主场景逐阶段像素台阶与第 3 轮后收敛"
      }
    },
    {
      "id": "1580845127207387137",
      "date": "2022-10-14",
      "text": "1st texture here is an sdf volume. The distance lives in the alpha, but RG actually reference UVs in the mega texture! 2nd is a baked 6 directional light volume, raycast against the sdf, sampling the mega texture using the UVs where it hits the sdf. 3rd is the lit mega texture",
      "topic": "light",
      "status": "done",
      "where": "src/light/megatexture-gi.js · src/light/megatexture-gi-debug.js · src/world/view-c11-megagi.js · megatexture-gi.html",
      "note": "213帧全核；原文三张图＝①SDF(alpha=距离/RG=mega UV) ②六向烘焙光体积(射线对SDF步进、命中前空格读RG→图集取纹素) ③被照亮的mega texture，落点实为 megatexture-gi.js（旧 note 指 lightvolume.js 的平均RGB 是其自身口径，非本片）；本轮补六向体积与逐命中取纹素的量具：+Y 1.899 vs −Y 1.090、换太阳后 lobe 能量对背光方向对齐 0.984–1.000、两色世界红侧间接光色相 +0.371/蓝侧 −0.126(sd 0.542)、exitance=反照率×(直射+间接) 误差 2.98e-8；原片 SDF 图帧间 0.000%/六向 7.06%/mega 47.75% 与页面 A/B 同形",
      "project": "next",
      "decodedFrames": 213,
      "reviewEvidence": "artifacts/coverage/1580845127207387137-review-r137.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          212
        ],
        "nativeRevisits": [
          1,
          182,
          212
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "三张调试图语义 + 六向体积方向性 + 命中处按 SDF-UV 取纹素（非平均RGB）+ 第3张=反照率×(直射+体积间接)"
      }
    },
    {
      "id": "1580835075629133825",
      "date": "2022-10-14",
      "text": "I always write my own lighting solutions. I've had some really naive ad hoc color bleeding in my (very fake) GI before, but this is my first decent attempt to actually have the light *bounce*",
      "topic": "light",
      "status": "done",
      "where": "src/light/surface-bounce.js · src/world/view-shading.js#case surfacebounce · index.html?grid=quad&scene=terrain 场景能力面板",
      "note": "185帧全核（2张联系表+原尺寸0128）：片=台地峡谷，凹腔内壁恒冷灰蓝、受光崖面暖沙、全片无一帧被染暖 ⇒ 间接光弱但存在；机制四件在册（surfaceFieldFromWorld/bounce/directLight/view-shading case surfacebounce），运行时 tex70x67 gain0.578 暗部陆地 R1.593/G1.927/B1.081（草反照率色序）；缺：真 shadow-map 遮罩仍用 depthMix+法线近似。本轮只改测试两处旧世界常数（r 差额 .15→>.10 实测 .140/.152/.164；lumUp 整幅×3→暗部×3+整幅×2 实测 2.80/5.81），src 零改动",
      "project": "next",
      "decodedFrames": 185,
      "reviewEvidence": "artifacts/coverage/1580835075629133825-review-r347.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          184
        ],
        "nativeRevisits": [
          0,
          128
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "2.5D 表面场 gather + 遮挡可见性 + split 模型 + 暗部反照率色序（逻辑/运行时/像素三层）"
      }
    },
    {
      "id": "1580162341668237312",
      "date": "2022-10-12",
      "text": "I start with a very basic Marching Cubes mesh from a bunch of spheres. I mark the edges between triangles that are closest to different spheres. Then I run an iterative relax algorithm where those hard edges are like rubber bands, and the rest is sort of a like a balloon.",
      "topic": "grid",
      "status": "done",
      "where": "src/core/canopy.js#buildCanopy · src/life/vegetation.js · src/life/impostor.js",
      "note": "155帧全核（2表全看+原尺寸0060）；r392 复核：canopy.mjs 2/2 PASS（verts 428/tris 852/hardEdges 92/passes 6/closed true/surface-nets；hardBefore .03812→.02974 = 收紧 22.0%）+ canopy-browser EXIT 0（四场景三变体出数）；白线框球并集+红缝只在交界、f0067 硬切成品对得上；读数漂移（旧 .03574→.02663）归因为输入球改动、比值同量级；残差=用 surface nets 代 MC、瓣径比偏均匀",
      "project": "next",
      "decodedFrames": 155,
      "reviewEvidence": "artifacts/coverage/1580162341668237312-review-r392.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          154
        ],
        "nativeRevisits": [
          60
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "球并集 surface-nets + 硬边标注 + 6 遍松弛（逻辑/运行时两层）"
      }
    },
    {
      "id": "1580158269267406849",
      "date": "2022-10-12",
      "text": "Can you make good looking foliage from Marching Cubes-blobs? Maybe?",
      "topic": "grid",
      "status": "done",
      "where": "src/core/canopy.js#buildCanopy · src/life/vegetation.js CROWNS/canopyGeometry/(0.72+0.28·vTip) · tests/canopy.mjs + canopy-browser.cjs + canopy-lobe-rim-r389-browser.cjs",
      "note": "283帧全核（三张联系表全看）；片内观感=整坨融合圆包、包间平滑无折痕、同冠能数出大小不一的瓣、上表面比下半部亮、0208 起一只白鸟掠过；旧 note 末句「缺片内瓣径差异与顶部亮边」核实为过期账：①瓣径 三冠包半径 0.09–0.19（同冠内 2.11×）；②顶部亮边 = 冠体着色 (0.72+0.28·vTip) 顶 1.00/底 0.72；本轮补 tests/canopy-lobe-rim-r389-browser.cjs 量出：瓣径 spread 1.467/1.439/1.450、方位峰 3/3/3、负对照球 spread 1.0000 峰 0、顶部亮边 10825px 上 0.1165/下 0.0876=1.331×。canopy.mjs PASS（428v/852tri/hardEdges 92/hardBefore .0381→.0297）+ canopy-browser 四场景 PASS。差额不计：三冠是固定包表，片内瓣径分布更随机（美术）",
      "project": "next",
      "decodedFrames": 283,
      "reviewEvidence": "artifacts/coverage/1580158269267406849-review-r389.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          282
        ],
        "nativeRevisits": [
          1,
          140,
          282
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "多包 metaball 树冠（瓣径差异）+ 高度顶亮底暗着色（像素级上/下亮度比）"
      }
    },
    {
      "id": "1579483114178768898",
      "date": "2022-10-10",
      "text": "Obviously, it's all tile-based. I went through a major rewrite to combine an irregular grid (like in Townscaper) with multi-cell tiles (like in Bad North). Note how one of the house tiles even cover both a square tile AND a triangular tile",
      "topic": "grid",
      "status": "done",
      "where": "src/build/multicell.js · src/build/prefab-socket.js · src/ui/house-project.js · src/world/scenes.js · multicell.html",
      "note": "177帧全核（r291补帧级叙述）；黄占比定量定位镜头：10.9% 恒定(f0-23 斜视)→6.8%(f24-68 下沉转侧，只见墙不见屋顶)→16.1% 峰值(f101-136 近正俯视，庭院+两栋亮窗楼)→10.2% 回位闭环；f0165 原尺寸见台地/崖面同一套暗色曲线格（四边为主夹三角楔）+ 中央小屋石基座压在格线两侧（一四边格一三角楔）；机制=多格 footprint 整批原子占用 + prefab 库×4 朝向与 wall/door socket 联合 WFC + 工程 JSON 实例身份（整栋编辑/撤销/重载），house-project mixed/quad 五项全 true；残差单列：原版 prefab 美术与更全 socket 类型未迁、多格体素房屋游戏侧未接（走 joint-wfc，卡点·B，不计机制缺口）",
      "project": "next",
      "decodedFrames": 177,
      "reviewEvidence": "artifacts/coverage/1579483114178768898-review-r291.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          176
        ],
        "nativeRevisits": [
          0,
          60,
          120,
          165,
          176
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "多格实例身份/统一撤销/工程JSON重载/四边与混合网格回归、prefab socket 联合WFC 接建筑管线；非原版 prefab 内部美术与全部 socket 类型"
      }
    },
    {
      "id": "1579478470098243584",
      "date": "2022-10-10",
      "text": "To make the cliffs look more organic, I'm doing some pretty radical cage deformation on the cells.",
      "topic": "terrain",
      "status": "done",
      "where": "src/terrain/cage-c09.js · src/terrain/terrain-strokes-c09.js#cageSegments/surfaceSegments · src/world/build-reel-c09.js · cage.html · island-build-c09.html?mode=cage",
      "note": "272帧全核（3表全看+f0050线框/f0150着色原尺寸：沿口直边1段、转角2段相接、缺口0、无悬空段；f0071硬切wire→color且线笼仍叠加）；terrain-rim-bend + cage-sample + cage-deform-browser 全PASS且读数与r355逐位同（quad 2578段/568弯边/chordDev0.003154、mixed 1900/435/0.002763；reel 12445段 yaw0.9148→2.5516）。残差：片内个别转角沿口有更短碎段，本仓按弯边2段整分——改画整条弦反而偏离真实轮廓，故不改",
      "project": "next",
      "decodedFrames": 272,
      "reviewEvidence": "artifacts/coverage/1579478470098243584-review-r396.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          271
        ],
        "nativeRevisits": [
          50,
          150
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "cage 变形 + 沿口分段 + wire→hold→color 三段reel"
      }
    },
    {
      "id": "1579474420749725696",
      "date": "2022-10-10",
      "text": "I'm back on the island generation",
      "topic": "terrain",
      "status": "done",
      "where": "src/terrain/terrainmesh.js · src/terrain/terrain-strokes-c09.js · island-build-c09.html?mode=reel",
      "note": "454帧全核（sheet-00 复看 f0000-0099）；layers 线稿「层理跟沿口弯」补齐：terrainmesh 陡崖支路另记 rq（上下两行 A→M→B 三点折线），surfaceSegments 默认按弯行画（每行两段）、?chord 旧口径 A/B；弦-弯差 max 0.026072→0（端点全落发出去的顶点，offBent 0/offChord 0），竖棱经量角列线性（colSag 0）不需中点；q 记录语义与碰撞/面积账零改动；无剩余缺口",
      "project": "next",
      "decodedFrames": 454,
      "reviewEvidence": "artifacts/coverage/1579474420749725696-review-r356.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          453
        ],
        "nativeRevisits": [
          0,
          5,
          26,
          79,
          120,
          453
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "地形线稿层理/竖棱与发出曲面一致"
      }
    },
    {
      "id": "1490068909042642944",
      "date": "2022-02-05",
      "text": "Late night cryptic graph tweet",
      "topic": "grid",
      "status": "done",
      "where": "src/core/graph-bands-c08.js · graph-bands-c08.html",
      "note": "427帧全核（5张联系表+原尺寸复核0000/0250/0390/0426+3×裁切）；机制=邻接图环带布局：4条同心环带（带内真实格邻接）、带间4方向单边辐条+4外伸悬挂、0200-0299从中心逐层BFS前沿（黄/红）、0300后按环带上色；三条旧账全部用同一口径量两边后定案：颜色跟半径不跟角度（终帧蓝带色相210-225命中36/36个10°扇区、r p10 67/p90 100，分桶一致率半径27.6% vs 角度18.6%）、节点半径=辐条端点放大（3×裁切可见带间缝仅1根边、两端点圈更大）、极坐标网12放射线+72刻度；本仓462节点/606边/16辐条/31桥/区域180·154·101·23+4/22层，四条带均半径0.91/2.82/5.00/6.89递增，渲染色相青1079·蓝5220·品红8713各自36/36扇区且径向量程不交叠，搜索态10/22层红1350·黄1695px，换种子466节点仍4带；美术差（原片带厚2-3格、本仓1格厚；BFS沿长辐条跳层）单列不计缺口",
      "project": "next",
      "decodedFrames": 427,
      "reviewEvidence": "artifacts/coverage/1490068909042642944-review-r125.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          426
        ],
        "nativeRevisits": [
          0,
          250,
          390,
          426
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "环带邻接图：环带分区 / 极坐标参考网 / 中心逐层搜索"
      }
    },
    {
      "id": "1489193847422865410",
      "date": "2022-02-03",
      "text": "（帖子无文字说明）",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "316帧全核（4张联系表全看+原尺寸回看240）；画面是手摆小岛资产的转台录像：沙色台地+石砌挡墙+两栋黄顶小屋+灰色层叠石塔，仅环绕切镜、无生成动画无UI；方形台基与正交体块不是本仓不规则格子风格，砌石尺寸无规律可反推，确认与原版实现无关",
      "project": "next",
      "decodedFrames": 316,
      "reviewEvidence": "artifacts/coverage/1489193847422865410-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          315
        ],
        "nativeRevisits": [
          0,
          107,
          240
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "1482346496460828674",
      "date": "2022-01-15",
      "text": "I created a dedicated contrast texture system for the lines: an iterative simulation on the triangles that starts random and then tries to make contrasted edges different, and non-contrasted edges similar. A byproduct is a beautiful color gradient that help express connectivity",
      "topic": "texture",
      "status": "done",
      "where": "src/core/contrast-field.js · src/world/view-shading.js#contrasttex · color-lab.html · index.html?shade=contrasttex",
      "note": "517帧全核（sheet-00~05 六张全看 + frame-0100/0350/0450 顶部条带 3×）：全片常驻一条内嵌调试带。**纠正 r266**：那 5 格不是「8–10 格色板条+右上角色板小块」，而是「灰调岛 / 随机上色档（每三角一随机高饱和色、全硬边）/ 松弛后档（连续渐变区+硬分界）/ 4×2 八张灰阶噪声样本 / 灰阶噪声场」——正好逐句对上原文 starts random→contrast edges different→byproduct gradient，第 4 格是驱动噪声图集；「色板与岛色一一对应」作废。主画面 f0007–0253 逐块铺色、同岛出现两套配色，f0254–0263 重置回草图+红结构线。改码：color-lab.html 三角视图加「松弛后/随机初值」两档（原来只有灰阶标量场），复现片内第 2、3 格；新测 contrast-colors-page-browser PASS（6950 三角/10359 边，同特征 ΔE 15.08→0.20、对比边 15.75→16.67 最小 13.38、区内散布 10.48→2.19、两档画布差 208729px）；color-lab-browser 回归 PASS。 **where 纠错：contrast-shading.html 本仓库不存在**，真实消费者是 color-lab.html + index.html?shade=contrasttex。残差=原作目标色板/图集美术（卡点B），机制侧无缺口 → done",
      "project": "next",
      "decodedFrames": 517,
      "reviewEvidence": "artifacts/coverage/1482346496460828674-review-r282.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          516
        ],
        "nativeRevisits": [
          100,
          300,
          450,
          516
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "逐三角随机初值 + 迭代松弛（pull/push + 特征锚定 + 退火噪声）+ 对比边像素细线；页面新增随机初值/松弛后两档 A/B"
      }
    },
    {
      "id": "1482011744843223042",
      "date": "2022-01-14",
      "text": "Ok, I stumbled on a pretty cool art style now. Here, I'm creating pixel thin lines from contrasts in my procedural normal map. I should probably move to a bespoke contrast texture (to get more deliberate control over the lines). But I gotta say this looks pretty promising.",
      "topic": "texture",
      "status": "done",
      "where": "src/world/view-c11-normalline.js · ?c11=normalline（index.html?scene=terrain）· normal-contrast.html",
      "note": "384帧全核（sheet-00/01/02/03 四张本轮全看 + 原生 0125/0144/0146 + 新做 4× 草面·崖面裁切）；线源=程序化笔触法线图的反差（不是深度），草面多边形块与崖面竖向板条交界各一条深绿灰细线、原生约 1px、断续且端点有小结，天空与海面线 0、剪影不另描。片序更正：f0000 灰模 / f0001 灰模+线框 / f0002 起着色岛环绕 / 约 f0144 换岛（中腰红顶白墙小亭）/ f0229 灰模 + f0230 线框 / f0231 第三座岛到末帧（r144 把 002–228 记为一段，本轮补上 f0144 与 f0229 两处切点）。腐化复核：rot 的 drift 87.4 挂在 view-c11-shrubband.js（loose×0.4）属同名前缀误挂，本片走 view-c11-normalline.js；复跑 view-c11-normalline.mjs PASS + normal-line-scope-browser PASS（开 155.65‰/关 68.86‰/基线 69.38‰、2.26×、背景线 0、线宽 p50 2 p90 3 对片内 2/3、幂等 156.0/69.04）。旧形态差保留：线密度高于片内（逐格台地每台阶都是折痕）、笔触周期平铺非手绘块形、原作拟改专用对比纹理。",
      "project": "next",
      "decodedFrames": 384,
      "reviewEvidence": "artifacts/coverage/1482011744843223042-review-r363.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          383
        ],
        "nativeRevisits": [
          1,
          125,
          144,
          229,
          230,
          383
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "线源=程序化法线反差/一像素线宽/天空海面剪影干净/开关幂等；不含原手绘笔触块形与专用对比纹理"
      }
    },
    {
      "id": "1481661852887265288",
      "date": "2022-01-13",
      "text": "Yet another light baker. Actually does some ray marching, but still pretty ad hoc. The textures are: 1. Normals (procedurally painted in big chunky strokes) 2. 3D Signed Distance Field 3. 3D Ambient Occlusion in positive and negative X,Y and Z",
      "topic": "grid",
      "status": "done",
      "where": "src/core/paint-normal.js · src/light/lightvolume.js · src/light/megatexture-gi.js · lightvolume.html · megatexture-gi.html",
      "note": "425帧全核（sheet-00~04五页 + 原尺寸0000/0150/0220/0300/0424）；原文三件（大笔触法线/3D SDF/±XYZ六向AO）与片子隐含的 mega 反馈四件全部有模块与页面入口，本轮补齐运行验收：?shade=paintnormal 像素A/B 噪声0/差分233109px/回位0（顶点49848不变）；SDF-UV 命中精确穿越面82.5%、反弹122.9%→5.50%→0.97%；块宽/图宽0.20（原片0.15）、块内倾角离散1.1°。旧note两条记为过期账。形态差：原片法线图是网面UV图集、本仓是世界平面周期Voronoi；SDF是体素中心EDT非连续表面SDF。",
      "project": "next",
      "decodedFrames": 425,
      "reviewEvidence": "artifacts/coverage/1481661852887265288-review-r134.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          424
        ],
        "nativeRevisits": [
          1,
          150,
          220,
          300,
          424
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "大笔触法线贴图 + 3D SDF(EDT) + 六向距离AO + SDF-UV→mega texture 往返"
      }
    },
    {
      "id": "1480635131614355459",
      "date": "2022-01-10",
      "text": "More experiments in procedural texturing of procedural islands. Still very early, but I do like these big paint blotches. They hide the polys well and they would be hard to achieve with other means. Definitely need a proper lighting system though. And probably some outlines.",
      "topic": "light",
      "status": "done",
      "where": "src/terrain/blotch-pattern.js · src/world/view.js · blotches.html · tests/blotch-level-seam-browser.cjs · tests/blotch-tone.mjs · tests/blotch-tone-gpu-browser.cjs",
      "note": "428帧全核（5张联系表全看+0100/0420原尺寸）；演进=素坯→大笔触柔斑铺开→定型，两座岛各自生成、全片无描边；blotch-level-seam-browser 18/18 PASS（mode1 seamMax 1.377 / ratio 1.08×、mode0 18.325 作正对照、fade=0 与 git HEAD 逐像素同、0.6 抛 RangeError）；仍缺：多尺度嵌套斑、陡坡斑块沿坡向拉长、描边层",
      "project": "next",
      "decodedFrames": 428,
      "reviewEvidence": "artifacts/coverage/1480635131614355459-review-r390.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          427
        ],
        "nativeRevisits": [
          100,
          420
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "大笔触柔斑贴图 + 换板接缝无横带 + fade 档回位"
      }
    },
    {
      "id": "1478114309263839244",
      "date": "2022-01-03",
      "text": "Yeah that's good enough for now. I quite like how the radial (instead of directional) size-sorting looks. Gonna make for some visually pleasing textures with that big coherent chunk in the middle.",
      "topic": "texture",
      "status": "done",
      "where": "src/core/uv-radial-atlas.js · uv-radial.html",
      "note": "346帧全核；径向大小排序 UV 图集已从真实页面量出：朝上面合并 66 片、最大中心片占面积 30.7% 且带 1 个崖柱/拱洞脚印洞、装箱重叠 0、面积名次~离页心距离 Spearman -0.634、逐片放置墨量 16807→43341 单调；棋盘格贴回同一座岛（3D 视图差 67773px）、反差色对比边 ΔE 18.13 vs 同类边 0.27 且可逐轮回放。旧 note 的「原UV流程未实现」核实为过期账（模块 r56 C11 就署本片 ID，只缺 -browser.cjs）。造型差：同构测试岛而非原片真岛、图块边界由格网决定、彩色线框本仓为面填色+边压暗",
      "project": "next",
      "decodedFrames": 346,
      "reviewEvidence": "artifacts/coverage/1478114309263839244-review-r140.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          345
        ],
        "nativeRevisits": [
          20,
          28,
          60,
          129,
          200
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "UV 分片（朝上面合并）+ 径向大小装箱 + 棋盘/反差贴回"
      }
    },
    {
      "id": "1471817524148940807",
      "date": "2021-12-17",
      "text": "Some rocky islands. Trying to make the grid natural and readable, yet funky. Square, yet hex.",
      "topic": "grid",
      "status": "done",
      "where": "src/core/rock-island-c08.js#rockIslandStage · src/core/corner-footprint.js#cornerCutPlan · rock-island-c08.html",
      "note": "556帧全核（sheet-00/01/02/03/05 + 原尺寸0551/0552/0553/0345）：片内=阶段流水线循环4轮（空→白线框→平灰→切角青黄V调试图→成品灰绿顶/粉蓝墙+墙面竖缝+台地十余白块→环绕换岛）；r266 记的「彩色噪点热图/逐块着色/白点=格点标记」三处判读纠正为「切角V标记/四段描出/白色小方块」。真缺口=页面只出终态且用 generateTerrain（本片自己的 rockIslandGenerate 零页面消费）→ 本轮补 rockIslandStage（solid 与 rockIslandMesh 逐字节同）+ 5 阶段自动循环 + 竖缝/切角V/台地白块三层 + 顶点色调线性修正；新测 rock-island-stages.mjs（quad 8091三角/切角1556/竖缝4606/标记511×2/白块18）与 -browser.cjs（阶段0非海面0 px、阶段1 亮线37387平灰0、阶段3 青1453黄1709、阶段4 顶20923墙24415白4154、4轮 seed4→7 三角8091/9561/9593/7863）；回归 rock-island-c08/gen 全绿。仍缺=原作噪声参数(卡点C)+白块与青黄两色原语义不可考(不拦done)。",
      "project": "next",
      "decodedFrames": 556,
      "reviewEvidence": "artifacts/coverage/1471817524148940807-review-r281.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          555
        ],
        "nativeRevisits": [
          1,
          345,
          551
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "岩岛：切角轮廓 + 阶段流水线重放 + 墙面竖缝/切角标记/台地白块"
      }
    },
    {
      "id": "1466059785703460870",
      "date": "2021-12-01",
      "text": "Oh. What's this? A free Townscaper web demo, playable straight in the browser: http:// oskarstalberg.com/Townscaper/ 🕊️💦🌊🏡🏤⛪️🏤🏡🌊💦🕊️",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "328帧全核（4张联系表全看）；画面是官方网页demo实机操作：固定等轴机位、两侧竖条为游戏内调色板、逐块搭楼换色，全程无生成过程/线框叠加/镜头运动，属成品展示，确认无新机制",
      "project": "next",
      "decodedFrames": 328,
      "reviewEvidence": "artifacts/coverage/1466059785703460870-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          327
        ],
        "nativeRevisits": [
          0,
          110,
          327
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "1459169210752507904",
      "date": "2021-11-12",
      "text": "And another",
      "topic": "show",
      "status": "partial",
      "where": "src/core/grid.js#patchLatticeBlocks+#stitchPatchSeams · grid-graph.html?mode=patch",
      "note": "609帧全核（sheet-00 本轮实看，0.000–3.990s：8 块红格补丁、缝带恒 1 格、带内近等边三角、0 根长针）；本轮把「带宽↔正方↔针」三重锁定量成 7 档曲线（新增角偏差轴）：保持精确正方时带宽锁 2.65 格/针 64，用 snapCap 压到 0.36 格/针 4–11 时补丁内角偏差 p50 从 0.00° 涨到 17–25°（片内精确 90°）⇒ 三者互斥、无第三组参数；src 零改动。仍缺：生成期切补丁相位（让两侧同一原始顶点不被放到隔 2.8–3.7 格），会牵动 grid-patch-rigid 全部基线，需拍板",
      "project": "next",
      "decodedFrames": 609,
      "reviewEvidence": "artifacts/coverage/1459169210752507904-review-r385.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          608
        ],
        "nativeRevisits": [
          0,
          200,
          608
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "补丁缝带宽 / 带内针状度 / 补丁内正方"
      }
    },
    {
      "id": "1458921394855718917",
      "date": "2021-11-11",
      "text": "I'm exploring the Half Edge data structure. Feels like a really lightweight, powerful and versatile way of representing topology. A big thanks to everyone suggesting I look into it.",
      "topic": "grid",
      "status": "done",
      "where": "src/core/halfedge.js · src/core/halfedge-patch-c08.js · halfedge-c08.html",
      "note": "511帧全核（6张联系表+原尺寸0475）；半边环/扇与编辑接口全在：halfedge.js buildHalfEdge（next/prev/twin + boundaryLoops + vertexFan + euler）与 splitQuads，halfedge-patch-c08.js 复现「方块组→剩余区域边界环→间隙三角→合成网格」；本轮补页面入口 halfedge-c08.html 的「切四边形 / ?split=」与运行验收 tests/halfedge-c08-browser.cjs（t1.9 groups13/quads51/tris386/loops14/errors0、t3.2 euler1/fullLoops1、切 51 格出 46 三角=2×23 缝、splitEuler1/环1/错误0/面积Δ0、换种子 seed2 仍 euler1），截图 loops/mesh/split 已 ViewImage 核过。口径：原片彩边不能反推具体半边指令；环的合并粒度与配色规则与原片不同（本仓圆1+块轮廓13=14 环）。",
      "project": "next",
      "decodedFrames": 511,
      "reviewEvidence": "artifacts/coverage/1458921394855718917-review-r120.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          510
        ],
        "nativeRevisits": [
          40,
          92,
          255,
          475
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "显式半边环/扇 + 切四边形局部编辑运行验收"
      }
    },
    {
      "id": "1448039167057879048",
      "date": "2021-10-12",
      "text": "Imma talk about my new island generator at Sweden Game Conference (@SwedenGameArena) on Friday (no idea if its gonna be recorded). Naturally, I'm preparing by implementing some nice timing and visualization.",
      "topic": "terrain",
      "status": "done",
      "where": "island-stages-c09.html?mode=talk · src/terrain/island-viz-c09.js · src/core/stroke-reveal-c09.js(createLayerTimeline/roundSeed) · src/terrain/pipeline-stages.js",
      "note": "952帧全核（sheet-00/02/05/07/09 本轮复看 + 原生 f0000）。r380 rot 现算复核：island-stages-talk-browser PASS —— 4 轮种子 55447/60185/64923/69661、帐篷层 superEdges 29/25/24/27、线网 114 笔 ink 4083→32758、线稿 395→33217、自动推进 2.60→4.40s，与 r108 逐个数字一致无漂移。配色（灰绿顶+蓝灰岩+青绿海盘）与片内同。f0234/f0790 为换轮边界。",
      "project": "next",
      "decodedFrames": 952,
      "reviewEvidence": "artifacts/coverage/1448039167057879048-review-r108.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          951
        ],
        "nativeRevisits": [
          1,
          410,
          910
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "六层错峰计时（帐篷竖棒/顶点阵/逐笔线稿/共享边线网/等高线/着色）+ 4 轮换岛 + 自动推进"
      }
    },
    {
      "id": "1447496205282549761",
      "date": "2021-10-11",
      "text": "The base graph is just a humble irregular triangle grid",
      "topic": "grid",
      "status": "done",
      "where": "src/core/grid.js#buildMixedGrid · src/terrain/generate.js#generateTerrain · grids.html?kind=tri · terrain-r55.html?grid=tri",
      "note": "383帧全核（4张联系表+原尺寸0175）；底图=不规则三角网：纯线框档可直读长薄三角与近等边混排、全片无建筑无预制tile，三角底图上仍跑软坡/河道（f0170-0281 窄水面）；机制未漂（grid-kinds-c08 PASS / tri-base-graph-browser PASS：纯三角486格V-E+F=1、mixed 三角176/四边155、对角线155==四边格）；缺：四边格单对角线切分片内不可见，只能靠页面量具",
      "project": "next",
      "decodedFrames": 383,
      "reviewEvidence": "artifacts/coverage/1447496205282549761-review-r345.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          382
        ],
        "nativeRevisits": [
          1,
          175,
          345
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "不规则三角底图（四边格单对角线切分）+ 三角底图上的软坡/河道/湖 运行验收"
      }
    },
    {
      "id": "1447494168448753667",
      "date": "2021-10-11",
      "text": "Long time fans of the show will not be surprised to learn that this is indeed running on tile based WFC. This time around, I'm getting the best of both worlds by using a mix of triangular and square tiles. (The squares are cut along each diagonal to create 4 triangles though)",
      "topic": "build",
      "status": "done",
      "where": "src/core/grid.js#buildTriangularSubgrid · src/core/wfc.js#jointSubtileCatalog/#layeredJointCatalog · joint3d.html",
      "note": "178帧全核（2张联系表）；蓝三角+浅绿四边形混铺地砖、方块建筑成排、镜头沿走廊收在3层塔，方格沿两对角线切成4三角子格、多层共模块跨层塔；读数 parent 69/quads 27/children 150/slots 450 与旧账一致，joint3d on 档 conflicts 0/mismatch 0/towers 5、off 档 mismatch 81；缺：同屏上百塔规模未做性能验收",
      "project": "next",
      "decodedFrames": 178,
      "reviewEvidence": "artifacts/coverage/1447494168448753667-review-r358.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          177
        ],
        "nativeRevisits": [
          0,
          120,
          177
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "三角/方格混排 WFC + 三层联合模块"
      }
    },
    {
      "id": "1447488323845509121",
      "date": "2021-10-11",
      "text": "I'm able to do a couple of things here I've always wanted to, but never been able to before: - Properly combine seamless soft slopes with distinct sharp cliffs. - Erosion valid terrain with no local minimums. - Get the best of both square tiles and triangular tiles",
      "topic": "terrain",
      "status": "done",
      "where": "src/terrain/generate.js#softSlopes/softRelax/setback/shoreSoft/steepen · src/badnorth/island.js#BN_FUSION_TERRAIN · tests/soft-slope-cliff-browser.cjs",
      "note": "656帧全核（7 表）；软坡与锐崖同岛混排、层层退台，线框档是同场景几何调试；r406 复核确认北境默认世界已换成这台生成器（BN_FUSION_TERRAIN）",
      "project": "next",
      "page": "overhang.html",
      "decodedFrames": 656,
      "reviewEvidence": "artifacts/coverage/1447488323845509121-review-r406.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          655
        ],
        "nativeRevisits": [
          1,
          120,
          494,
          646
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "软坡+锐崖混排 / 台地线 508 段(seamless 95) / 5 支 node 回归"
      }
    },
    {
      "id": "1447483550257799171",
      "date": "2021-10-11",
      "text": "I regret to inform you that I've relapsed into procedural island generation",
      "topic": "terrain",
      "status": "done",
      "where": "island-build-c09.html?mode=reel · src/world/build-reel-c09.js(REEL_PRESETS.reel) · src/terrain/terrain-strokes-c09.js(surfaceSegments) · src/core/stroke-reveal-c09.js(createStrokeReveal3D)",
      "note": "565帧全核（6张联系表+原尺寸0000/0160/0560）；4轮循环 color→wire→hold 逐轮换岛(5/9/17/31)，末段定格彩岛；r356 曲面笔画已漂移：surfaceSegments 改用 rq 曲面行，线段数 4513/3634/3940/2850 → 6943/5176/5603/3861（+50%，机制未变）；缺：种子表写死、闪现相位无独立开关",
      "project": "next",
      "decodedFrames": 565,
      "reviewEvidence": "artifacts/coverage/1447483550257799171-review-r358.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          564
        ],
        "nativeRevisits": [
          0,
          160,
          560
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "reel 四轮换岛 + 逐笔累积 + 循环回卷"
      }
    },
    {
      "id": "1430227487376781317",
      "date": "2021-08-24",
      "text": "Plus you can change the in-game textures now! So I guess the game is now (in the most liberal use of the word) \"moddable\"",
      "topic": "texture",
      "status": "done",
      "where": "src/core/town-skin.js · src/world/town-skin-layer.js · src/world/view-c07.js（townskin）· index.html?c07=townskin",
      "note": "279帧全核；核实为已实现缺验收：src/core/town-skin.js（128² 总图集/60 色格/格均色=底板/scribble）+ src/world/town-skin-layer.js（aC07Cell+aC07Ratio 顶点属性、scribble/paint/loadImage/toPNG 热替换、植物 leafSurface 同图）+ view-c07 townskin 开关；本轮补运行验收 tests/c07-skin-decal-browser.cjs —— 36555 顶点全 skinned/26 色格/mismatch 0，写一笔差分 12184px，热替换整张 PNG 差分 58909px 且平均色转向洋红[69.2,58.9,89.3]，植物读同图 true，toPNG 可导出",
      "project": "townscaper",
      "decodedFrames": 279,
      "reviewEvidence": "artifacts/coverage/1430227487376781317-review-r107.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          278
        ],
        "nativeRevisits": [
          1,
          150,
          207,
          278
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "全城共用总贴图 + 运行时热替换（涂鸦/任意paint/PNG载入/导出往返）；非 PS 编辑器 UI 本身"
      }
    },
    {
      "id": "1430224300003545091",
      "date": "2021-08-24",
      "text": "If you've been waiting for the Townscaper mesh exporter, you can now try it out in the public beta branch on Steam. There's a bunch of other subtle changes and optimizations too, but nothing major. Please do let me know if you run into any issues!",
      "topic": "tools",
      "status": "done",
      "where": "src/tools/objexport.js（geometryData/bakeInstances/sceneToOBJ/sceneParts/downloadSceneOBJ）· index.html#exportscene · src/world/app.js",
      "note": "288帧全核（逐帧判据表 12 段）：f0079–0117 导出面板升起（奶白 3.5→55.3%，Screenshot/2048×2048/Set screenshot folder/Export .OBJ 四件，指针压在 Export .OBJ）→ f0155 切 3D 视口（sat 80→0，只剩方格地）→ f0179 起灰白三角化壳体（窗洞全黑洞、无贴图、无水面片），f0275/f0277 两帧闪三角线框（蓝像素 44.0→56.22）；机制=三角化网格导出，对页 objexport.js 的 geometryData/sceneToOBJ；本仓多导 water 2 面+植被六组+近似 Kd 属片内未展示的扩展；差距=无同形视口对照、特效与风摆不导出（美术·机位差，不计机制缺口）。",
      "project": "townscaper",
      "decodedFrames": 288,
      "reviewEvidence": "artifacts/coverage/1430224300003545091-review-r293.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          287
        ],
        "nativeRevisits": [
          84,
          100,
          156,
          179,
          228,
          275,
          276,
          287
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "场景 OBJ+MTL 多对象导出真实下载 + Blender 后台导入；不含导出后视口观感对照"
      }
    },
    {
      "id": "1427721874490933250",
      "date": "2021-08-17",
      "text": "Here's a very quick technical test. Though this one is continuously adding decals, so it looks a bit like claymation or line boil. Might be softer than what I'd be going for, but it was an easy style to throw together. And obviously you'd need some padding for the seams.",
      "topic": "texture",
      "status": "done",
      "where": "src/core/decal-accum.js（DecalAtlas/stamp/fillPadding/seamBleed）· src/world/view-c07.js（DecalBoil）· index.html?c07=decalboil",
      "note": "188帧全核；核实为已实现缺验收：src/core/decal-accum.js 的 DecalAtlas 每帧 stamp 轴对齐方块（草顶/岩壁两张 chart，环面绕回）+ fillPadding 边距复制，src/world/view-c07.js 的 DecalBoil 每帧注入着色器并调 step；本轮补运行验收 tests/c07-skin-decal-browser.cjs —— 关贴花两帧差分 0，开贴花相邻帧 changed 20395/31149，每帧改图 499px，黄绿覆盖 3717→11862→18706 单调铺开，pad=2 且 seamBleed(0/1)=0",
      "project": "townscaper",
      "decodedFrames": 188,
      "reviewEvidence": "artifacts/coverage/1427721874490933250-review-r107.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          187
        ],
        "nativeRevisits": [
          1,
          40,
          120,
          187
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "逐帧贴花累加(line boil)与图集 padding 接缝；非原片方块形状/密度的逐像素等价"
      }
    },
    {
      "id": "1410697531424714752",
      "date": "2021-07-01",
      "text": "Townscaper is now on GoG! https:// gog.com/game/townscaper",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "45帧全核；GoG上架宣传片，一排彩色房子从左往右逐个长出并铺满岸线。纯营销素材，生长动画已由buildings.js覆盖",
      "project": "townscaper",
      "decodedFrames": 45,
      "reviewEvidence": "artifacts/coverage/1410697531424714752-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          44
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "1401145625572425728",
      "date": "2021-06-05",
      "text": "Meshes in Townscaper are kept small to rely on Unity's dynamic mesh batching. This approach was not performant enough on the Switch though, so I wrote a mesh merger to do my own batching instead. It made a huge difference, something like tripling the rendering speed.",
      "topic": "tools",
      "status": "done",
      "where": "src/tools/merge-bench-c06.js · src/tools/mesh-wire-overlay.js · src/world/worldmesh.js · save-mesh.html",
      "note": "349帧全核（4张联系表逐格 + 原尺寸 0000/0036/0050/0348）；片内技术内容=整座城镇表面是一张合并后的三角网，作者用线框开关显示（0036-0078 白线叠在着色面上），三倍速度是 Switch 上的作者报告、片中无量具。核实原 note 的「卡点·E 环境不具备」为假标签：benchMerge 机制与 node 测试 r56 就在，缺的是页面入口——本轮给 save-mesh.html 补「合并对照」按钮（提交次数/逐帧耗时/整片重建耗时）与三角线框叠加层（view.setDebug('wire') 是把面挖空，与原片形制不同）。实测 mixed 17224 三角/35 块：小网格 270 次提交 → 1 次（270×），三角逐数一致；quad 21092 三角/36 块：330 → 1（330×）；8×8 视口 1.05-1.07×、全视口 0.99-1.01×（填充主导，不复现三倍）；6 点扫描得边际成本 5.1-6.4µs/提交；整片重建 59-72ms；线框叠加 34392 段（2.0×三角）、开/关差 8718/9065px、回位 0；0 console error。新测 tests/merge-bench-browser.cjs，回归 merge-bench-c06.mjs 与 save-mesh-browser.cjs 均 PASS",
      "project": "townscaper",
      "decodedFrames": 349,
      "reviewEvidence": "artifacts/coverage/1401145625572425728-review-r148.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          348
        ],
        "nativeRevisits": [
          0,
          35,
          36,
          50,
          78,
          225,
          348
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "合并网格的提交次数/逐帧耗时/整片重建耗时 + 三角线框叠加层（仅地形+建筑主体，不含水/植被/阴影；SwiftShader 上不复现 Switch 三倍）"
      }
    },
    {
      "id": "1384958097542819845",
      "date": "2021-04-21",
      "text": "I wrote a script to trace topologically straight lines across the Townscaper grid. I think I'll use it for a thing in the gamepad controls and possibly some drag-to-paint mode.",
      "topic": "grid",
      "status": "done",
      "where": "src/core/grid.js#traceStraightReport · src/ui/game-ui-c06.js#straightLineThrough/stepCursor/paintLine · index.html?gameui=1&topoline=1 · grids.html?t=lines",
      "note": "679帧全核（7张联系表全看 + 0300原尺寸）；拓扑直线/闭环/多线压暗三件在片内逐段可见，代码仍等价（grid.js 17.4h 前漂过，重跑 topoline.mjs + pad-drag 18 项全绿）",
      "project": "townscaper",
      "decodedFrames": 679,
      "reviewEvidence": "artifacts/coverage/1384958097542819845-review-r367.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          678
        ],
        "nativeRevisits": [
          20,
          300,
          650
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "拓扑直线追踪 + 闭环 + 多线历史层"
      }
    },
    {
      "id": "1371460793032716290",
      "date": "2021-03-15",
      "text": "I got it working within the duration of exactly 1 kid nap",
      "topic": "show",
      "status": "done",
      "where": "src/core/palette-image.js · src/world/palette-png.js · src/world/app.js:607(?palettePng/?paletteRow) · wall-palette.html · src/core/palette-store.js",
      "note": "524帧全核（6张联系表+原尺寸0000/0225/0300）；片中=Photoshop 改 Palette.png（16×2=96B，上行参考色/下行涂浅），保存后游戏左侧色槽与墙面同时换色、屋顶腰线不动。本轮核实：PNG热重载为过期账（r168已在本页跑通），真缺口只在页面层——多行贴图从不传 paletteRow、也不显示图有几行；「完整渐变/色彩接口」不属本片（524帧无渐变/色彩空间面板，那属1712088611934371876线）。改法：wall-palette.html 补「墙色取」行选择器+两条16格色块带+行数读数，load() 把 &paletteRow= 拼进 iframe；新测 tests/palette-rows-browser.cjs：rows=2、16+16格、下行墙色=#f5d5d2族且页面槽==World、换上行后15/15槽全不同、顶点色只属上行23521(71.8%)/只属下行21944(67.0%)、0 error；回归 palette-png-r56/palette-store PASS。残差：本仓不把上行渲染成「参考条」UI，上行只是可选墙色行。",
      "project": "townscaper",
      "decodedFrames": 524,
      "reviewEvidence": "artifacts/coverage/1371460793032716290-review-r227.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          523
        ],
        "nativeRevisits": [
          0,
          225,
          300,
          523
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "Palette.png 多行贴图：行选择透传 + 两行色块显示 + 换行整墙换色（顶点色/World槽）"
      }
    },
    {
      "id": "1371191380773629956",
      "date": "2021-03-14",
      "text": "Yeah this is gonna be pretty good",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "354帧全核；红粉色小岛转台+Photoshop打开House.png立面图集(窗/门/阶/砖/瓦@200%)→图集被清空→窗口缩走。纯美术资产，贴花机制本仓已在surface-decoration.js",
      "project": "townscaper",
      "decodedFrames": 354,
      "reviewEvidence": "artifacts/coverage/1371191380773629956-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          353
        ],
        "nativeRevisits": [
          90,
          130,
          175
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "1370772056279805953",
      "date": "2021-03-13",
      "text": "（帖子无文字说明）",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "180帧全核；Steam商店页滚动录屏(白色logo卡片+底部另一款深蓝城堡截图)，全片无游戏世界画面，发行物料，与原版实现无关",
      "project": "townscaper",
      "decodedFrames": 180,
      "reviewEvidence": "artifacts/coverage/1370772056279805953-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          179
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "1344290848180203523",
      "date": "2020-12-30",
      "text": "A rare look at Townscapers sophisticated QA process",
      "topic": "show",
      "status": "done",
      "where": "src/core/qa-monkey.js · src/core/qa-replay.js · qa-monkey.html",
      "note": "814帧全核（9 张联系表 + 4 帧原尺寸）；片内五件机制逐件对页全中：种子化连续增删换色(qa-monkey 5 类操作)/悬空平台由细长方柱吊脚支撑(floatingVoxels.posts)/外露墙带漏面断言/底部色槽 15 格+选中环/悬停格预览框；新测 qa-monkey-page-browser PASS（40 步 5/5 类操作、增量=整体 4/4、墙带未覆盖 0、失支撑 0、还原零残留；手工塔 posts 7 unsupported 0、截图见 4 根黑方柱吊脚）→ done。残差单列（卡点C）：原作 QA 工具/流程不可反推、视觉等价不证；UI 差异：（色槽选中环本仓黑色 3px vs 片内浅色圆角）",
      "project": "townscaper",
      "decodedFrames": 814,
      "reviewEvidence": "artifacts/coverage/1344290848180203523-review-r288.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          813
        ],
        "nativeRevisits": [
          0,
          200,
          400,
          610
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "种子化 monkey 编辑流（stack/float/carve/drop/paint）+ 外露墙带覆盖 + 悬空体块吊脚柱支撑"
      }
    },
    {
      "id": "1338829205157646336",
      "date": "2020-12-15",
      "text": "Apparently, one way to do Delaunay Triangulation on a sphere is to do it on a Stereographic Projection. (Many people have done this before me, so it's nothing new). My points are sorted vertically, which means radially, which makes the algorithm faster. Here's what it looks like:",
      "topic": "grid",
      "status": "done",
      "where": "src/sphere/stereo-insert-c06.js · src/sphere/planet-town.js · sphere-insert.html · planet.html?stage=tri",
      "note": "316帧全核（4张联系表+原尺寸回看，中心暗面3–4×放大确认是球体遮挡而非空洞）；球极投影按半径插入（超级三角→逐点→视图拉远）、抬回闭合球网、松弛每轮重三角化全在；本轮补极点鲁棒性 poleGuard（旧路径极点重合直接 RangeError、次北点 1e-4 rad 时 r=2.00e4 → 换极点后 6.53、收敛 3.06e3×，真旋转 det=+1、重合点合并），新测 tests/sphere-pole-guard.mjs + tests/sphere-insert-guard-browser.cjs（396面=2n−4、Euler 2、往返 1.17e-15、fat 档 394面 merged 1、0 error）",
      "project": "townscaper",
      "decodedFrames": 316,
      "reviewEvidence": "artifacts/coverage/1338829205157646336-review-r118.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          315
        ],
        "nativeRevisits": [
          45,
          125,
          160,
          200,
          300
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "球极投影插入回放/抬回球网/投影往返/极点鲁棒性/松弛重三角化：逻辑+浏览器双验收"
      }
    },
    {
      "id": "1338825080844021760",
      "date": "2020-12-15",
      "text": "Apropos of nothing, a take on the ancient issue of generating nice triangulated spheres 1. Random points 2. Space out the points 3. Triangulate 4. Relax using the triangles Unclear if I'll use this for anything helpful sources: https:// redblobgames.com/x/1842-delauna y-voronoi-sphere/ … https:// newcastle.edu.au/__data/assets/ pdf_file/0017/22508/13_A-fast-algorithm-for-constructing-Delaunay-triangulations-in-the-plane.pdf …",
      "topic": "grid",
      "status": "done",
      "where": "src/sphere/planet.js · src/sphere/sphere-stages.js · planet.html?stages=1",
      "note": "395帧全核（4张联系表）；四阶段=随机点→散开→球极投影三角化（按半径揭示）→按三角形松弛并每轮重三角化，planet.js 真快照 + sphere-stages.js 时间轴 + relaxRetriangulate 改边账全在，?stages=1 立体段即原片那种半线框半点；本轮同批补极点鲁棒性（poleGuard），回归 sphere-stages-browser（faces 1796/closed/geometryError 0）、sphere-insert-c06、sphere-stages 全 PASS",
      "project": "townscaper",
      "decodedFrames": 395,
      "reviewEvidence": "artifacts/coverage/1338825080844021760-review-r118.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          394
        ],
        "nativeRevisits": [
          0,
          30,
          80,
          300
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "四阶段真快照+球面三角化+松弛重三角化：逻辑+浏览器双验收"
      }
    },
    {
      "id": "1332410042784641026",
      "date": "2020-11-27",
      "text": "How the infinite grid is relaxed and kept seamless: The grid is made of Patches. Adjacent triplets form Clusters. Clusters and Patches are relaxed independently. Each Vert is a triangular interpolation its representation in the closest 2 Clusters and the Patch wherein it sits.",
      "topic": "grid",
      "status": "done",
      "where": "src/core/infinite.js · grids.html（无限网格页：高亮 1 块 / 顶点圆点）",
      "note": "672帧全核；机制与片中一一对应（块松弛、块边界共享、顶点多表示插值），实测19块24簇翻折0、两侧表示差3.66e-15、拉伸最大1.83×。补齐片中调试视图缺的两件：顶点圆点（深色像素0→10582）与单块高亮（亮色240→7263）；仍缺：片中斜视3D的透视压缩、高亮块闪烁节奏、簇没有单独上色",
      "project": "townscaper",
      "decodedFrames": 672,
      "reviewEvidence": "artifacts/coverage/1332410042784641026-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          671
        ],
        "nativeRevisits": [
          300,
          671
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "块+簇松弛与无缝性 + 调试视图"
      }
    },
    {
      "id": "1331905048801144836",
      "date": "2020-11-26",
      "text": "Townscaper now has lighthouses! This pattern required more code rewrite than seems reasonable. Luckily, I got some slight optimization out of it too. https:// store.steampowered.com/app/1291340/To wnscaper/ …",
      "topic": "build",
      "status": "done",
      "where": "src/build/lighthouse.js（lantern / roof / deck / railpost / finial）· index.html 灯塔开关",
      "note": "347帧全核（4张联系表+原尺寸0300）：f0080起长高、f0160 灯室成形、f0200+ 近景绕塔；方形灯室1.12×0.34×1.12（skew0）、锥顶4段、72立柱、9部件齐；仍差塔身红白分层不保证（片内白-红-白-红四段）、灯室玻璃偏白、全片无夜间光束故光束未复核",
      "project": "townscaper",
      "decodedFrames": 347,
      "reviewEvidence": "artifacts/coverage/1331905048801144836-review-r374.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          346
        ],
        "nativeRevisits": [
          300
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "灯塔外形与命中规则"
      }
    },
    {
      "id": "1313841094069817344",
      "date": "2020-10-07",
      "text": "Because I'm quite proud of my lighting (and because Townscaper is basically just a tech demo anyway) I added texture-only and light-only render modes",
      "topic": "light",
      "status": "done",
      "where": "src/core/render-mode.js · src/life/birds.js · src/life/decor.js · src/life/boats.js · src/build/lighthouse.js · index.html?scene=town&grid=quad",
      "note": "268帧全核（3张联系表+原尺寸0155/0173/0212/0245）；r372 把附属层接上同一对共享 uniform（新建 src/core/render-mode.js）：鸟/旗面旗杆彩旗绳蝴蝶/船身船员/灯塔灯室+四坡顶各挂白模与直出两档，新测 render-modes-props-r372-browser 8/8 PASS（decor sat .475→.064、birds R-B .060→.090、lighthouse .440→.089、boats .780→.085；直出暗光 1.87×/2.22×；负对照 未挂档的鸟轮廓外壳 .039 不变）；边界非缺口：水面按片内不变色（f0155/f0212 仍青绿）不进两档，长椅栏杆属主网格已由 lightonly 覆盖",
      "project": "townscaper",
      "decodedFrames": 268,
      "reviewEvidence": "artifacts/coverage/1313841094069817344-review-r372.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          267
        ],
        "nativeRevisits": [
          0,
          155,
          212,
          245
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "白模/直出两档对鸟·装饰·船·灯塔灯室四层的颜色与光照响应（黑底只显该层的像素读数）"
      }
    },
    {
      "id": "1313840428685447170",
      "date": "2020-10-07",
      "text": "I added some sunlight (with shadows) and a gizmo to control it",
      "topic": "light",
      "status": "done",
      "where": "src/core/penumbra.js · src/light/penumbra.js · src/world/penumbra-layer.js · src/world/view.js#setSunPosition · penumbra.html",
      "note": "501帧全核（r400 六张联系表重看 + 原尺寸 f0300/f0458）：太阳盘手柄驱动日照，f0300 夕照、f0305–f0457 夜（窗灯逐扇亮）、f0458 硬切回白天；证据已按 ID 拆分不再与 1305 共用；测：penumbra 四支逻辑 + penumbra-browser/penumbra3d-browser 全 PASS（quad 541/403、体素接收面 6876/5050）。仍差：片内一只盘同时管方位+高度，本仓拆成盘+滑条；夜档窗灯点亮节奏未对账",
      "project": "townscaper",
      "page": "penumbra.html",
      "decodedFrames": 501,
      "reviewEvidence": "artifacts/coverage/1313840428685447170-review-r400.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          500
        ],
        "nativeRevisits": [
          300,
          458
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "太阳方位/高度控制 + 三场水面半影 + 体素接收面（洞/悬挑）"
      }
    },
    {
      "id": "1313837640366596096",
      "date": "2020-10-07",
      "text": "I just pushed an update to Townscaper. You can now build flying towns (if you find any of the perfect loops I've scattered across the grid) https:// store.steampowered.com/app/1291340/To wnscaper/ …",
      "topic": "grid",
      "status": "done",
      "where": "src/world/flying-town-c06.js（hullSkin/legBraces/propSlots + attachFlyingTown）· src/core/loop-lift.js · index.html?flying=1",
      "note": "315帧全核（4张联系表+3张3倍裁切）；完美环判定 + 环内整列体素（地形116建筑+400岩石）一起抬升=建筑随岛抬升，环内最低实心层=4=lift+1、1–3层全空、环外仍贴地；船壳按原片重做形制：黄鼓边带+红舷缘+99舷窗，外沿28个黄短舱各4片白桨叶（112片），腿改锥形柱+每腿2条斜撑（56腿112撑）+放大涟漪，船壳下56榀桁架摇篮；像素A/B关桨叶白像素2103→503、噪声0px、差分11670px；片中无飞行操控镜头（纯转台），不计缺口；板缝/铆钉与抬升侧壁厚度属造型差",
      "project": "townscaper",
      "decodedFrames": 315,
      "reviewEvidence": "artifacts/coverage/1313837640366596096-review-r127.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          314
        ],
        "nativeRevisits": [
          0,
          60,
          300
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "主场景 index.html?flying=1 运行验收：船壳皮/桨位/斜撑腿/摇篮几何台账 + 整列抬升数据面 + 桨叶像素A/B"
      }
    },
    {
      "id": "1310503825510367232",
      "date": "2020-09-28",
      "text": "Ok, I tried the mixed perspective. Note how houses further away are smaller, yet the vertical lines stay straight and parallel. It's definitely not a good fit for Townscaper, but might work well if I make another Bad North-ish game with a hearty mix of 3D meshes and billboards.",
      "topic": "build",
      "status": "done",
      "where": "src/core/mixed-perspective.js · src/world/view-mixed-persp.js · index.html?mixedPersp=1",
      "note": "200帧全核（2张联系表+原生0060/0170）；塔身竖棱全片平行+近大远小同时成立；mixed-persp-main-browser PASS（k1竖柱横移5.55e-14px vs k0 27.66、同层柱四段40.6→30.96px −23.7%、拾取24/24、fixRay改判24、整帧差分57938px噪声0、不带参数页mixedPersp=null且横移27.659=k0）⇒r370改view.js后未腐化；残差仅塔身分层与码头配色（美术，不计机制缺口）",
      "project": "townscaper",
      "decodedFrames": 200,
      "reviewEvidence": "artifacts/coverage/1310503825510367232-review-r377.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          199
        ],
        "nativeRevisits": [
          60,
          170
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "竖线平行+距离缩放的混合投影（逻辑+浏览器）"
      }
    },
    {
      "id": "1305951750638231552",
      "date": "2020-09-15",
      "text": "To soften it up a bit, I'm trying out a penumbra approach where I draw the shadow thrice, once normal, once pulled in slightly and once with big voxels. I think I like it. (here, the shadow is shown darker than it should be to demonstrate the effect)",
      "topic": "light",
      "status": "done",
      "where": "src/core/penumbra.js · src/light/penumbra.js · penumbra.html",
      "note": "521帧全核（r400 六张联系表重看 + 原尺寸 f0420）：f0409 硬切进 1024x1024 RGBA 通道检查档，f0430+ 分别以红/绿/蓝底看三遍影子（正常/内收/大体重），影廓宽窄逐遍不同；前半段长影随塔高与方位拉伸、影边分层；证据已按 ID 拆分；测：penumbra 四支逻辑 + 两支浏览器全 PASS（mixed 659/484、quad 541/403）；片内影深是演示值，不参与浓度标定",
      "project": "townscaper",
      "page": "penumbra.html",
      "decodedFrames": 521,
      "reviewEvidence": "artifacts/coverage/1305951750638231552-review-r400.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          520
        ],
        "nativeRevisits": [
          420
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "半影三遍叠加与长影方向已验收；暗部浓度不按本片标定"
      }
    },
    {
      "id": "1305948413872267265",
      "date": "2020-09-15",
      "text": "I'm exploring cast shadows. They have to be quite subtle and soft to fit the style. It does seems like they should be fast enough for mobile too if I only update them on command after a regeneration.",
      "topic": "light",
      "status": "done",
      "where": "src/light/shadow-soften.js · src/world/view.js#setupLights/setSoftShadow · index.html 环境面板「投影减淡」滑杆（?soften=）",
      "note": "715帧全核（8张联系表全看+0010/0385原尺寸）；投影=单光源软边单pass、只差一档亮度、影边8–15px无硬边，每次增建当场更新；shadow-soften-browser PASS（town保持率0.754/0.804/0.846，default 0恒等，UI 0.65）、soft-shadow-browser PASS（pcf r1→r8 midShare .0020→.0123）；仍缺：片内影深不可反解（0.65为定性对齐）、无多尺度梯度",
      "project": "townscaper",
      "decodedFrames": 715,
      "reviewEvidence": "artifacts/coverage/1305948413872267265-review-r390.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          714
        ],
        "nativeRevisits": [
          10,
          385
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "单光源软边投影 + 减淡滑杆 + 默认档恒等"
      }
    },
    {
      "id": "1302686201401442309",
      "date": "2020-09-06",
      "text": "A smoothing and inversion bug I came across while playing with the grid generation. The inverted patches collapse into a mess, but are stretched out when interpolating to fit with their neighbors. And the poor non-inverted patches need to stretch real far to pick up the slack",
      "topic": "grid",
      "status": "done",
      "where": "src/core/infinite.js(relaxGroup/createInfiniteStream/verify) · src/core/grid.js(relaxPolygons areaPull) · grids.html?t=infinite",
      "note": "241帧全核（3张联系表+原尺寸0040/0120）；bug现场：翻折块塌成暗色皱褶、邻格拉成>8:1细长条、块间皱褶缝，三种特征全片不变（反例片）；areaPull+infinite 四档验收 invalid/flipped 全0、378组对边比较、stretched 0；读数漂移 stretch 1.83/shrink 0.46 → 1.52/0.64（判据未触发）；缺：生成期翻折启发式",
      "project": "townscaper",
      "decodedFrames": 241,
      "reviewEvidence": "artifacts/coverage/1302686201401442309-review-r358.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          240
        ],
        "nativeRevisits": [
          0,
          40,
          120,
          240
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "无限网格四档松弛：翻折/无效0、拉伸上限、缝闭合"
      }
    },
    {
      "id": "1301816247479345152",
      "date": "2020-09-04",
      "text": "Some are asking for the option to use regular grids. Now, that's (obviously) against the Townscaper design philosophy. However, I am thinking of sprinkling the current generated grid with random patches of hand crafted grid, like little gems to find and build your tempels upon",
      "topic": "grid",
      "status": "done",
      "where": "src/core/radial-patch.js#insertTemplatePatch（环带厚度均分 + ringSpacing/minRingRadius/holeRingRadius 读数） · gridpatch.html（原片口径深链 r2.6/hole.6/rings5 + 外环带/过渡带分开报）",
      "note": "324帧全核（4张联系表 + 0106/0135 原尺寸 2.2× 复核）；生成网格→局部替换成手制规则模板这条主线 r55/r142 已在（inserRadialPatch/insertTemplatePatch/insertRadialPatches/migrateWorldToPatch + ?gems=N）；r143 收掉最后一条：环院环带按 s=(minR−holeR)/(rings+2) 均分整个 boundary→hole 厚度（旧式把 rings 条带挤进 45% 再被拉链+洞环切成两条，每条径向厚 0.05 vs 弦长 0.45），courtyard 格长宽比中位 0.257→0.595、细长格 151/197→32/268、外环带 230 格只 9 个（全在星形边界拐角）、洞内原格几何逐点未动；试过 r142 建议的严格等角目标环→不规则边界第一圈翻折（2 配置直接拒绝）且只抬到 0.620，已回退并记录；新测 gridpatch-rings-browser.cjs ALL PASS（五配置几何 + 主场景 ?gems=0|4 像素 A/B 563710px + 0 error）+ 4 个 node 回归 PASS",
      "project": "townscaper",
      "decodedFrames": 324,
      "reviewEvidence": "artifacts/coverage/1301816247479345152-review-r143.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          323
        ],
        "nativeRevisits": [
          1,
          35,
          106,
          135,
          240,
          324
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "环院/放射补丁的环带几何：环数、辐条、格长宽比、接缝共用、洞内原格不变、主场景多补丁"
      }
    },
    {
      "id": "1298689301488775169",
      "date": "2020-08-26",
      "text": "Flat texture, shaded, lighting only, and my AO baking mesh. I'm thinking of adding some little widgets like this to give people a peek at how things work. Perhaps hide them behind a break-glass-to-push-button widget.",
      "topic": "light",
      "status": "done",
      "where": "src/world/ao-mesh-debug.js + src/world/view.js setDebug('aomesh') · environment-panel 能力面板",
      "note": "544帧六张联系表全核；r376腐化复核未腐化：四档切换点133/180/329/450 与 r62 一致，aomesh 壳 608 面、正常网格与描边收起、lightonly sat 28.4 < textureonly 38.6；缺半透明层叠画法、壳不含建筑体积、四小部件界面未复刻",
      "project": "townscaper",
      "decodedFrames": 544,
      "reviewEvidence": "artifacts/coverage/1298689301488775169-review-r376.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          543
        ],
        "nativeRevisits": [
          10,
          180,
          330,
          500
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "textureonly / lightonly / aomesh 三视图与面板入口 + shaded 对照"
      }
    },
    {
      "id": "1290997501332525056",
      "date": "2020-08-05",
      "text": "#Townscaper is now properly released on Mac on Steam! To celebrate the occasion, I added some garden paths. Go get it: https:// store.steampowered.com/app/1291340/To wnscaper/ …",
      "topic": "life",
      "status": "done",
      "where": "src/build/garden-plots-c07.js · src/build/buildings.js:171,435 · src/world/view-c07.js(?c07=gardenplots) · garden.html",
      "note": "187帧全核；门优先窄石板小径 / 中心圆台 + 装饰 / 草地块石沿三件都在 build/garden-plots-c07.js（world.gardenPlots 默认关，?c07=gardenplots 开），本轮补 build 侧 gardenC07 只读台账 + 浏览器验收：门格 1/1 落在小径上且各有石板条出到门外、从 hub 走满 3/3 小径格、条宽 0.36·rc、草地块 2 块 9 格；关开关退回 PCA 端点方案 7 格（4 格只在旧方案），噪声 0、差分 814px；混合网格无门院子回退 8 格不消失。中心装饰是石台 + 圆冠灌木，原片石球未做",
      "project": "townscaper",
      "decodedFrames": 187,
      "reviewEvidence": "artifacts/coverage/1290997501332525056-review-r129.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          186
        ],
        "nativeRevisits": [
          100,
          140,
          160,
          186
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "门口优先小径 / 窄石板宽度 / 中心装饰"
      },
      "page": "garden.html"
    },
    {
      "id": "1279107097108635649",
      "date": "2020-07-03",
      "text": "Here's a tour of the puzzle pieces that make up #Townscaper. To date, there are 545 of them.",
      "topic": "build",
      "status": "done",
      "where": "src/build/buildings.js · src/world/worldmesh.js · src/world/view.js · src/world/app.js · module-catalog-r56.html",
      "note": "256帧全核（3表全看，f0000-f0255）；模块按墙27色/屋顶16色/基座20色分族，f0000-f0199 分族配色、f0200+ 统一暗蓝展示色（非机制）；读数未漂：catalog 148片、整岛开关与 ?parts=0 分组关闭通过；src 零改动",
      "project": "townscaper",
      "decodedFrames": 256,
      "reviewEvidence": "artifacts/coverage/1279107097108635649-review-r418.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          255
        ],
        "nativeRevisits": [
          1,
          146,
          255
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "模块签名分族调试色 / 整岛开关 / ?parts=0 分组关闭"
      }
    },
    {
      "id": "1277554535297236994",
      "date": "2020-06-29",
      "text": "Ok I'm gonna try something that probably wont work: if you wanna help me translate Townscaper to your language, I simply made the localization spreadsheet public: https:// docs.google.com/spreadsheets/d /1sKbLTWhlpa3CcpOKBnACkJ1kl7_Bi2HvW78gaEQUo1c/edit?usp=sharing …",
      "topic": "tools",
      "status": "done",
      "where": "src/ui/lang-capsule.js · src/ui/lang-switch.js · lang-capsule.html · lang-switch.html",
      "note": "171帧全核；是一条窄条录屏的语言胶囊控件：左右箭头循环切换 English/Italiano/Deutsch/Español/日本語/Pyccкий/简体中文/繁體中文/한국어，只有标签文字替换，无其他UI与构建动作；本仓ui层无i18n且实验页文案非玩家可见，不实现；P4 原创重建（ui.lang-capsule）：逐帧复核 171 帧实为 11 种语言（English→Français→Italiano→Deutsch→Español→日本語→Português→Русский→简体中文→繁體中文→한국어，第 120 帧回到 English），原记录\"9 种 / Pyccкий\"有误已更正；左右箭头循环胶囊状态机 + 演示页 lang-capsule.html。",
      "project": "townscaper",
      "decodedFrames": 171,
      "reviewEvidence": "artifacts/coverage/1277554535297236994-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          170
        ],
        "nativeRevisits": [
          1,
          40
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "1275089608758484992",
      "date": "2020-06-22",
      "text": "It has not escaped some of you that I have yet to release Townscaper. I have an important (secret) business thing to consider, and instead of making a decision I've been making church doors and and ladders. (but do wishlist though: https:// steamcommunity.com/app/1291340 )",
      "topic": "build",
      "status": "done",
      "where": "src/build/church-niche-r56.js · src/build/buildings.js(wallStrip/churchNiches) · openings-r56.html?flags=churchDoors&focus=church · src/core/ladder-profile.js",
      "note": "369帧全核（4张联系表 + 0120/0160/0320 三帧3×放大）；原文两件事都拍到了：教堂门=跨两层高拱龛、竖梯=长竖梯沿墙上高脚楼。上一轮note的四条仍缺逐条核实全已实现——church-niche-r56.js 由 buildings.js:330 接线、两层墙体走 wallStrip(hole) 挖洞、后墙另色 #5b86c4、洞前两级台阶落 L+0.006、页面 openings-r56.html?flags=churchDoors&focus=church。本轮补的是形制与量具：后墙开口按 3× 放大帧从「小拱门+圆窗」改成「底部双开门+半圆扇窗 / 中部四格方窗 / 顶部菱形窗」三处，并返回 backWall/steps 可观测量。验收：openings-c05c-r56.mjs PASS（niches 4/121 openings）；新测 tests/church-niche-browser.cjs PASS（跨两层 0.56→1.42 深0.12、三处开口不重叠、台阶2级 base=L+.006、蓝色后墙像素 34505→关档 0、差分 72256 vs 噪声底 2336、0 console error）。口径：0300+ 那道「很高的尖拱」放大后是高脚房的支撑腿、不是更高的龛，本片龛就是跨两层；龛口石框本仓比原片多一圈，属与本仓门窗共用的风格语言、不计缺口",
      "project": "townscaper",
      "decodedFrames": 369,
      "reviewEvidence": "artifacts/coverage/1275089608758484992-review-r117.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          368
        ],
        "nativeRevisits": [
          1,
          120,
          160,
          320
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "教堂高拱龛跨两层/后墙三处开口/两级台阶 + 竖梯口径；龛口石框比例差异不计缺口"
      }
    },
    {
      "id": "1273520600221433857",
      "date": "2020-06-18",
      "text": "Butterflies fly quite different from birds. Mine loosely orbit a potential landing spot, and drift by randomly switching that spot. Additional world space noise adds variability but also coherence (without boiding) (as always, please wishlist: https:// store.steampowered.com/app/1291340/To wnscaper/ … )",
      "topic": "life",
      "status": "done",
      "where": "src/life/decor.js（bugs: ph/rad/换点/世界空间噪声/扇翅）· src/world/view.js · environment-panel「蝴蝶群」",
      "note": "937帧十张联系表全核 + 3×裁切8连拼；新定量法（白点检测+相控位移+圆拟合，静止白花对照本底0.46）：每帧26个白点里中位4个在飞、残差中位2.63px/帧，绕行角速度本底校正1.5-1.9 rad/s vs 代码1.6，半径10-21px；运行时显式步进5s测得ω1.23、rad 0.237wu、distToSpot 0.012-0.341。残差=片内蝶偏白（本仓四色）、无个体角速度分布",
      "project": "townscaper",
      "decodedFrames": 937,
      "reviewEvidence": "artifacts/coverage/1273520600221433857-review-r376.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          936
        ],
        "nativeRevisits": [
          450
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "绕落点/随机换落点/世界空间噪声一致性/扇翅；角速度与绕行半径跨尺度对照"
      }
    },
    {
      "id": "1270725616430530566",
      "date": "2020-06-10",
      "text": "You all keep pestering me to release this when I hadn't even added butterflies yet. But do indeed go wishlist: https:// store.steampowered.com/app/1291340/To wnscaper/ …",
      "topic": "life",
      "status": "done",
      "where": "src/life/decor.js · src/world/view.js · butterfly-orbit-browser",
      "note": "623帧全核（7张联系表全看）：腐化复核，view.js/decor.js 改动后蝶群未回退——17只/instanced17、绕落点 rad 0.141–0.263（单只 0.079–0.371），与 r376/r377 同区间；f0036 草地转绿、蝶只在草面上方、换落点可见；残差仍为蝶色四色轮换与无个体角速度分布（美术，不计机制缺口）",
      "project": "townscaper",
      "decodedFrames": 623,
      "reviewEvidence": "artifacts/coverage/1270725616430530566-review-r382.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          622
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "绕落点/随机换落点/世界空间噪声一致性/扇翅"
      }
    },
    {
      "id": "1260586697538113537",
      "date": "2020-05-13",
      "text": "Making a trailer is a ton of work. But the good news is I can use the undo/redo stack for snappier and more directed building footage.",
      "topic": "build",
      "status": "done",
      "where": "src/core/edit-fx-schedule.js · src/life/effects.js:crown · src/world/view.js:1524/1566 · index.html（主场景）",
      "note": "167帧全核（sheet-00/01 + 0062/0150 原尺寸）：逐块长出+落水冠状泡沫与外圈点环+同段盖拆混用，5秒零剪辑零文字；r388 复跑 edit-fx-main-browser 11/11（12格排队、到期中位0.045s、跨度0.5s、crown+12、拆除灰尘8、?editfx=0 dropped12），机制未腐化；残差=不录相机轨迹、步长固定0.045s、音效默认关",
      "project": "townscaper",
      "decodedFrames": 167,
      "reviewEvidence": "artifacts/coverage/1260586697538113537-review-r388.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          166
        ],
        "nativeRevisits": [
          62,
          150
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "编辑动效错拍 + 落水冠状水花"
      }
    },
    {
      "id": "1259838941299183619",
      "date": "2020-05-11",
      "text": "In code, these are called \"Italian Wires\"",
      "topic": "life",
      "status": "done",
      "where": "src/life/decor.js#refresh/#wire(wiresPerPair) · src/world/view.js",
      "note": "316帧全核（本轮重看 sheet-00 逐格 + r412 余三表）：同一对墙始终只有 1 条绳，多出的都跨到第三栋；本轮新增 Decor({wiresPerPair}) 与页面 ?wiresPerPair=1，quad 实测 8 条/5 对(3 对成对)→5 条/5 对每对 1、顶点 876→558，与 1212 的档位分工写进模块头注；已知取舍：成排衣物 vs 一串一件、形变屋面碰撞仍是体素包络、入口仍走共享 index.html 的 URL 参数",
      "project": "townscaper",
      "decodedFrames": 316,
      "reviewEvidence": "artifacts/coverage/1259838941299183619-review-r413.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          315
        ],
        "nativeRevisits": [
          30,
          110,
          181,
          300
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "一跨一条实用绳 + 白衣物 + 档位开关"
      }
    },
    {
      "id": "1258421104756097029",
      "date": "2020-05-07",
      "text": "We were long overdue for some splashier splashes",
      "topic": "water",
      "status": "done",
      "where": "src/life/splash-c07.js · src/life/effects.js · index.html（默认档，?splash=plain 对照）",
      "note": "436帧全核（历史 5 张联系表 + 本轮白像素峰扫全片 + 004–066/376–422 两段裁切逐格 + 0384 4× 原尺寸）；水花=冠状竖直水帘10根(0.35s到顶/0.88s塌落)+3圈泡沫环(delays 0/0.22/0.5, 3.2s仍3圈, 3.9s首圈到寿)+10–12颗飞沫。旧note『缺冠状竖条与多环长寿命』核实为过期账(splash-c07 r56 已有, 只挂在 ?c07=splash)；本轮把默认改到冠状档(?splash=plain 对照)+补探针, 新测 tests/splash-crown-browser.cjs：水帘窗 723→362→0→0、0.34s h=0.3243、3.2s r=0.638/0.726/0.809 alpha=0.21/0.18/0.22、飞沫11、对照档3.2s差分0、噪声0、0 error",
      "project": "townscaper",
      "decodedFrames": 436,
      "reviewEvidence": "artifacts/coverage/1258421104756097029-review-r165.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          435
        ],
        "nativeRevisits": [
          1,
          384,
          400,
          435
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "主场景默认档运行验收：冠状水帘形态/塌落时机、三圈环寿命与半径、飞沫数量、旧档对照"
      }
    },
    {
      "id": "1258005604066627586",
      "date": "2020-05-06",
      "text": "Here's that but in Townscaper. And Triangular.",
      "topic": "grid",
      "status": "ref",
      "where": "",
      "note": "235帧全核；珊瑚色灯塔塔楼小岛缓慢转台，鼠标指针静止、无编辑动作无UI，属展示片；三角胞元拓扑本仓已有(grid.buildTriangularSubgrid、trigraph)，缺的是三角胞元建筑模板库(美术资产)",
      "project": "townscaper",
      "decodedFrames": 235,
      "reviewEvidence": "artifacts/coverage/1258005604066627586-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          234
        ],
        "nativeRevisits": [
          80,
          180
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "1257213678056857600",
      "date": "2020-05-04",
      "text": "Alrighty. First 20 people to reply gets a b e t a k e y *steam on windows for now",
      "topic": "build",
      "status": "done",
      "where": "src/build/steel-r56.js · build-r56.html?scene=steel&flags=steelFrame",
      "note": "296帧全核（3张联系表全看 + 0020/0040/0150原尺寸）；悬挑体支柱=条件生成、脚下最高实心面不穿邻栋、系杆+柱头斜撑都在，steel 两测全 PASS；片内柱为竖直（内倾0.1037不可见），残差=3柱窄簇与爬梯",
      "project": "townscaper",
      "decodedFrames": 296,
      "reviewEvidence": "artifacts/coverage/1257213678056857600-review-r367.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          295
        ],
        "nativeRevisits": [
          20,
          40,
          150
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "悬挑体支柱落点/分段/系杆"
      }
    },
    {
      "id": "1246074663546916873",
      "date": "2020-04-03",
      "text": "The props now animate when they appear and disappear. This was much trickier than I anticipated.",
      "topic": "build",
      "status": "done",
      "where": "src/core/prop-anim.js · src/world/prop-anim-layer.js · index.html?scene=town&yardanim=1",
      "note": "306帧全核（4表+原尺寸0223/0225/0260/0265）；院子道具两套交替（草坪+石篱+大树 ⇄ 石板+长凳花箱），换套各2–3帧、按缩放曲线过渡、位置槽位复用；prop-anim-clip-timing.mjs + prop-anim-clip-browser.cjs 全过（peak 1.372、settled maxScale 1、appearPixels 413、errors []）",
      "project": "townscaper",
      "decodedFrames": 306,
      "reviewEvidence": "artifacts/coverage/1246074663546916873-review-r349.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          305
        ],
        "nativeRevisits": [
          0,
          223,
          225,
          260,
          265,
          305
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "道具出现/消失时间曲线 + 槽位生命周期 + 运行验收"
      }
    },
    {
      "id": "1244892370392489989",
      "date": "2020-03-31",
      "text": "Better Birdies: 🐦 More bird shaped 🐦 Only has outlines when sitting 🐦 Shuffle about more 🐦 Has reflections 🐦 Flowier flight",
      "topic": "water",
      "status": "done",
      "where": "src/life/birds.js（sittingGeometry / flyGeometry / outlineMaterial / mirror）· index.html 海鸥开关",
      "note": "772帧全核（8张联系表+原尺寸0040/0660）：86只/104栖位、坐62飞18落5起1，描边仅1个mesh且只跟坐姿、飞鸟无描边，倒影62=坐姿62；r372 给 wing/sitting 材质挂 render-mode 后默认档恒等（uWhiteModel/uAlbedoOnly 均0），读数未漂；仍差坐姿偏圆胖短喙、起飞缺先跳再拉",
      "project": "townscaper",
      "decodedFrames": 772,
      "reviewEvidence": "artifacts/coverage/1244892370392489989-review-r374.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          771
        ],
        "nativeRevisits": [
          40,
          660
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "海鸥造型/描边/挪步/倒影/飞行五项"
      }
    },
    {
      "id": "1243228419162341379",
      "date": "2020-03-26",
      "text": "Some moody clouds",
      "topic": "life",
      "status": "done",
      "where": "src/light/cloud-shadow.js · src/world/cloud-deck-layer.js · src/world/view.js(#setupWater/reflectMaterial) · src/water/reflection.js · src/life/vegetation.js(swayMaterial) · clouds.html",
      "note": "489帧全核（5张联系表全看+r382现场截图）：腐化复核，view.js/vegetation.js 06:31 改动后四接收端未回退——主材质 darker=changed 109727、restore 0、dx 1.141、worldUnchanged/sharedAtlas；植被 dark 12300 tone .3271、倒影 dark 20326 tone .1679、highCloudDark 0；绝对像素较 r112 翻倍属场景密度变化，判据均为结构量；仍缺硬边云影与云的严格对应（原作逐层烘焙，已声明近似）",
      "project": "townscaper",
      "decodedFrames": 489,
      "reviewEvidence": "artifacts/coverage/1243228419162341379-review-r382.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          488
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "云影四接收端（地形/水面/植被/倒影）+ 独立开关"
      }
    },
    {
      "id": "1242824460325052417",
      "date": "2020-03-25",
      "text": "Finally making some proper UI. Turns out you can make a boring list of buttons playful by just tilting them slightly.",
      "topic": "tools",
      "status": "done",
      "where": "src/ui/game-ui-c06.js · src/core/playful-layout.js · index.html?gameui=1",
      "note": "383帧全核（4张联系表+3张原尺寸）；面板开合逐帧判为0–77关/78–332开/333–358关/359–382开；真形制差三处已按片内实测改：主行动60/次级36/双联74×65/Grid45+面板宽32.6vw、颜色改按功能固定四色、补Undo/Redo深度数字与Grid第二枚圆；新测playful-menu-main-browser 30项全PASS（差分72681px 100%在面板内）",
      "project": "townscaper",
      "decodedFrames": 383,
      "reviewEvidence": "artifacts/coverage/1242824460325052417-review-r199.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          382
        ],
        "nativeRevisits": [
          71,
          150,
          338,
          382
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "主场景菜单：开合/几何/倾角/命中槽/深度计数/像素A/B"
      }
    },
    {
      "id": "1241096929490149376",
      "date": "2020-03-20",
      "text": "It has been brought to my attention that not all of you are familiar with my every-other-pixel-is-a-line tech. I make the UVs speed past every 2nd pixel before sampling. It's core to my art style and what lets me get away with one 128² texture and crisp antialiasing up close.",
      "topic": "texture",
      "status": "done",
      "where": "src/core/texel-skip.js · src/core/town-skin.js · src/world/town-skin-layer.js · textures.html",
      "note": "302帧全核（sheet-00..03 + 原尺寸 0100/0200 与 3× 裁切）；原文=隔像素一条线：UV 跳过每隔一个像素，一张 128² 图集换 1px 抗锯齿线。核实：旧 note 两条『仍缺』一半是过期账 —— 建筑墙格+右下 32² 植物角共用同一张图集、缩小走色格内 box mip 链，town-skin.js/town-skin-layer.js r56 已实现（c07-skin-decal-browser 一直在跑）；真缺口是本片自己的页面入口 textures.html『隔像素一条线』页签只吃玩具贴图、没有 mip 档与量具。本轮把该页签改成真实图集三列（最近邻 / 仅重映射 / +mip，texLevel 与 c07Level 同口径）+ window.texelSkip 读回量具 + URL 钉档，新测 tests/texel-skip-atlas-browser.cjs 全 PASS：图集 60 槽+植物角 std 0.2495、第4级 mip vs 盒滤波误差 1.06 级；放大 mip 开关四项逐项相同、线宽 12px→2px；缩小 mag .35 mad .01136→.00564 暗缝 .284→0、mag .12 .00631→0；主场景 36555 顶点全换肤/mismatch 0/植被共用同图/A-B 6595px 回位 0",
      "project": "townscaper",
      "decodedFrames": 302,
      "reviewEvidence": "artifacts/coverage/1241096929490149376-review-r176.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          301
        ],
        "nativeRevisits": [
          0,
          100,
          200,
          301
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "图集 128²/60 槽+32² 植物角 · 放大 1px 线宽 · 缩小 mip 收敛 · 主场景建筑+植被共用与 A/B"
      }
    },
    {
      "id": "1241046107125399552",
      "date": "2020-03-20",
      "text": "I moved my plants to a 32² corner on the 128² texture I'm using for everything else. Plus they now also use the every-other-pixel-is-a-line tech, so everything is crisp and nice up close",
      "topic": "life",
      "status": "done",
      "where": "src/core/leaf-atlas.js · src/core/town-skin.js · src/life/leaf-surface.js · src/life/vegetation.js · leaf-surface.html · tests/leaf-surface-browser.cjs",
      "note": "168帧全核（2张联系表全看+原尺寸0160）：街景橙红黄墙+白窗，同一面墙多个灌木角块叶纹同源；0100-0123机位下降、0124-0133低机位正对墙+窗洞（占比谷）、0140-0167贴近；0160原尺寸见分面灌木逐三角边线+逐texel块状明暗+陶盆小树+白栏杆。leaf-atlas（128²/32²）、leaf-atlas-shared（角(96,96,32,32)逐字节一致/单例/连续采样）、leaf-surface-browser（mixed v662 / quad v829 与 r384 逐位同，3角度 mass 15058→12348 单调降=掠射收边）全 PASS。占比不主张漂移：本轮自定 HSV 判据得 20.6-24.8%，与 r291 的 25.9-41.0% 不同判据不可相减。残差不变=角内叶纹为程序 motif、原作手绘素材未迁（卡点B）",
      "project": "townscaper",
      "page": "leaf-surface.html",
      "decodedFrames": 168,
      "reviewEvidence": "artifacts/coverage/1241046107125399552-review-r386.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          167
        ],
        "nativeRevisits": [
          0,
          133,
          160
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "全城共用 32² 植物角 + 球面 UV + 连续 texel 采样"
      }
    },
    {
      "id": "1239901715266244609",
      "date": "2020-03-17",
      "text": "If you're hunkered down hiding from the virus (as you should be) and need something to do, I'll be shameless enough to plug our last project, the minimalist strategy game Bad North. Available on PC, Mac, IOs, Android, Switch, PS4, Xbox. @BadNorthGame https:// store.steampowered.com/app/688420/Bad _North_Jotunn_Edition/ …",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "1113帧全核（12张联系表全覆盖）；原文是给旧作Bad North打广告，画面为其实机：维京长船靠岸→散兵上岸→蓝/黄单位列阵拦截→减员，左上小地图、蓝旗兵种图标、橙色移动目的箭头俱在；这些机制仓内 src/badnorth/（landing-plan/battle/banner/combat-profile）已有承载，非本仓Townscaper缺口",
      "project": "townscaper",
      "decodedFrames": 1113,
      "reviewEvidence": "artifacts/coverage/1239901715266244609-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          1112
        ],
        "nativeRevisits": [
          320,
          500,
          600
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "1238474550511308800",
      "date": "2020-03-13",
      "text": "I needed some more greenery, so now if you build an enclosed area it becomes a backyard!",
      "topic": "build",
      "status": "done",
      "where": "src/build/yard-r56.js · src/core/courtyards.js · src/build/courtyard-grass.js · garden.html · ?yardWalls=1",
      "note": "202帧全核（3 张联系表 + 3 帧原尺寸）；五件机制对页：封闭→整片铺草(f0020-25 有光标绿预览)/小径切小园/沿小径起矮墙(分区不封院)/每园一处半圆拱门洞/哈希长树灌木。**旧 note「仍缺矮墙选线与半圆拱」是过期账**：src/build/yard-r56.js 已实现 planYardWalls+drawYardWalls（6 段半圆拱），tests/yard-props-r56 PASS(plots25/gates25/walls126)、courtyard-grass-browser PASS、新测 yard-walls-page-browser PASS(plots3/walls8/gates3、开关像素差1270、8× 裁切见双门柱半圆拱) → done。残差单列：原作精确选线不可反推(卡点C)、片内米色圆瓣压顶 vs 本仓平直浅色压顶(卡点B)、矮墙默认关",
      "project": "townscaper",
      "decodedFrames": 202,
      "reviewEvidence": "artifacts/coverage/1238474550511308800-review-r288.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          201
        ],
        "nativeRevisits": [
          25,
          150,
          180
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "封闭院落铺草 + 小径分园 + 沿小径矮墙 + 每园半圆拱门洞"
      }
    },
    {
      "id": "1237305125070426112",
      "date": "2020-03-10",
      "text": "Obviously, a big benefit of this is that with white finally in my palette, I can properly show off the colored \"bounce\" \"light\" of my custom realtime \"lighting\" system.",
      "topic": "light",
      "status": "done",
      "where": "src/light/bake.js（occ/cr/cg/cb 模糊 + bounce 0.42）· src/world/worldmesh.js 分块烘焙",
      "note": "258帧全核（3张联系表 + 原尺寸0040/0200 + 2.6×裁剪）；彩色反弹等价：白墙同面靠蓝屋R-B=-20.8、中央+17.6、靠红屋+4.6；验收红/蓝对照 warmJump+0.0373 / coolJump-0.0605；差在反弹是全向模糊平均、贴墙边角不如片中重，且只有1次反弹",
      "project": "townscaper",
      "decodedFrames": 258,
      "reviewEvidence": "artifacts/coverage/1237305125070426112-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          257
        ],
        "nativeRevisits": [
          0,
          40,
          200,
          257
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "白墙被邻居色染色的单次彩色反弹，非多次互反射"
      }
    },
    {
      "id": "1237293295887319040",
      "date": "2020-03-10",
      "text": "More colors! I had been assuming the combinatorics would go crazy and that all my assumptions would break if I introduced more colors, but I was wrong and it was fine.",
      "topic": "texture",
      "status": "done",
      "where": "src/core/palette.js · src/world/app.js（buildPalette / #palettestyle）· learn/panel",
      "note": "260帧全核（3张联系表全看）；r352 腐化复核未漂：色槽索引机制仍在（15格互不相同/三套预设各15/15槽依次刷墙不串色/换预设48020px级像素变），片中竖列12格可滚动 vs 本仓15格竖排无滚动，选中态本仓高亮、片内看不出描边（UI形制差，不计缺口）",
      "project": "townscaper",
      "decodedFrames": 260,
      "reviewEvidence": "artifacts/coverage/1237293295887319040-review-r352.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          259
        ],
        "nativeRevisits": [
          40,
          120,
          259
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "墙色槽调色板（15槽/预设/逐槽刷墙）"
      }
    },
    {
      "id": "1215644531221311488",
      "date": "2020-01-10",
      "text": "The technical solution is almost the same as in Bad North. One big difference is that the bright colors wouldn't let me get a way with a monochrome reflection, so I had to figure out this somewhat abstract flat colored mid point. (Also, the wave skirt stretches further this time)",
      "topic": "water",
      "status": "done",
      "where": "src/water/planar-reflection.js · src/water/shore.js#buildShore · src/world/view.js#setSkirtWidth · reflection.html",
      "note": "270帧全核（r378 三表全看+原生 f0165/f0240；r380 复看 sheet-00）。r380 收口 ④：泄漏两档绝对数恒为 23px、分母差一倍导致 quad 2.10% 假红；量岛体屏空间轮廓（mask mixed 2183px/quad 1888px）后 23/23 全在 1px 轮廓带，判据改为 deepLeak=0 + nearLeak=0 + bandShare≥.95 + 绝对背板，两档转绿。裙宽参数精确 1.6×、实测均值 1.53×。",
      "project": "townscaper",
      "page": "reflection.html",
      "decodedFrames": 270,
      "reviewEvidence": "artifacts/coverage/1215644531221311488-review-r182.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          269
        ],
        "nativeRevisits": [
          165,
          240,
          269
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "RTT 平面反射 + 平涂中间色 + 深度淡出/夜间 glow + 裙带宽度多档 + 非水面泄漏按轮廓归一"
      }
    },
    {
      "id": "1215642481162887168",
      "date": "2020-01-10",
      "text": "Ok I went ahead and put this whole project on water. Long time fans of the show know this was inevitable.",
      "topic": "water",
      "status": "done",
      "where": "src/world/town-growth.js · src/world/townDemo.js#generateTown(record) · src/world/app.js(?grow) · src/world/view.js(?refl) · index.html?scene=town&grow=1",
      "note": "330帧全核（4表全看+原尺寸0003/0120）；r392 复核未腐：town-growth.mjs 6/6 PASS（quad/seed7 422步245格、quad/12345 422步247格、mixed/seed7 437步243格、mixed/12345 78步35格，全部「回放终态==一次性生成」）+ town-growth-browser EXIT 0（total 422、solids[42,60,245]、cursors[70,100,422]）；落水基准+逐块共边+单层去饱和反射对上；残差=生长无单块缓动",
      "project": "townscaper",
      "page": "shoreloops.html",
      "decodedFrames": 330,
      "reviewEvidence": "artifacts/coverage/1215642481162887168-review-r392.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          329
        ],
        "nativeRevisits": [
          3,
          120
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "RTT 平面反射 + 平涂中间色 + 深度淡出 + 逐块共边生长"
      }
    },
    {
      "id": "1212732478458343424",
      "date": "2020-01-02",
      "text": "Added some flags. Gotta make it homely and welcoming.",
      "topic": "life",
      "status": "done",
      "where": "src/core/wire-route.js#planWire(tier,tierGap) · src/life/decor.js#refresh · src/world/view.js(?wiresPerPair)",
      "note": "308帧全核（r412 四表 + 本轮 f0110 原尺寸与 3× 庭院裁切重看）：同一对墙 3 条平行绳、档距 0.69 层（60px vs 檐下→地 350px/4层）；本轮把档距抽成 planWire 的 tierGap 并传 0.69（=0.345 wu，浏览器从真实 route 反算）、档位 3→4、want 2–4、新增 ?wiresPerPair 档；实景只出到 2 条（quad 3 对成对）——低档被沿线二层实心墙挡净空，属场景跨径供给差、不是档位没开；已知取舍：两色交替 vs 片内偶有第三色、两条恒平行 vs 片内两侧收拢",
      "project": "townscaper",
      "decodedFrames": 308,
      "reviewEvidence": "artifacts/coverage/1212732478458343424-review-r413.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          307
        ],
        "nativeRevisits": [
          85,
          110,
          180,
          245
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "彩旗绳档距 0.69 层 + 每跨 2–4 条 + 一跨一条档"
      }
    },
    {
      "id": "1210969316071477248",
      "date": "2019-12-28",
      "text": "I've got mom and dad visiting. They've been alternating admiring their new grandchild and building this little town",
      "topic": "build",
      "status": "na",
      "where": "",
      "note": "194帧全核；爸妈来访搭的小镇展示片，红/蓝/黄/绿多色密集街区+护墙石阶+拱桥圆塔，相机低空自由飞越穿街（非轨道转台），无UI无文字；路径是录屏者手动操作不是机制，原文只讲家常，确认与本仓无关",
      "project": "townscaper",
      "decodedFrames": 194,
      "reviewEvidence": "artifacts/coverage/1210969316071477248-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          193
        ],
        "nativeRevisits": [
          0,
          150,
          193
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "1209519206233968641",
      "date": "2019-12-24",
      "text": "A very merry Christmas to you all",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "193帧全核；圣诞问候短片，深蓝背景上一座绿墙红瓦小岛转台式慢转+镜头推进，被反复加建的体块在画面里逐块长出；对应仓内 camera-motion 转台、townDemo 水面钢腿屋与 effects.js 的 uPops 逐格生长，原文无技术描述，确认与本仓无关",
      "project": "townscaper",
      "decodedFrames": 193,
      "reviewEvidence": "artifacts/coverage/1209519206233968641-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          192
        ],
        "nativeRevisits": [
          0,
          90,
          192
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "1205422438437273601",
      "date": "2019-12-13",
      "text": "For doors and windows, I use som stencil buffer shenanigans to punch holes in the zbuffer. I admit it was a bit fiddly to figure out.",
      "topic": "build",
      "status": "done",
      "where": "src/render/opening-punch-layer.js · src/world/app.js · opening-punch.html · tests/opening-punch-main-browser.cjs",
      "note": "390帧全核；门窗模板挖洞已接进主场景并默认开启（app.js 由 ?punch=1 opt-in 改成默认开、?punch=0 关档）：240 洞=236窗+4门对齐 buildings.js 的 openingLog，洞深 0.06，凹洞盒=后墙+两侧壁+窗台+窗楣；旧 note 的两条已核实（墙厚/洞深早已由 recess 盒提供、openingLog 早由 buildings.js 产出），真缺口只有「默认不接」这一层。新测 tests/opening-punch-main-browser.cjs：整岛开/关差分 6402px 其中 83.5% 落在洞口投影矩形并集内、噪声 0；近景窗内深色 2244→0px、亮灰侧壁 1312px；斜看侧壁 1423→1975 单调、暗缝质心横移 31.2px（关档 1.1px）；回归 opening-punch/opening-punch-arch 全 PASS；0 console error。原片无强斜视角，视差证据来自本仓渲染（如实口径已写进证据）",
      "project": "townscaper",
      "decodedFrames": 390,
      "reviewEvidence": "artifacts/coverage/1205422438437273601-review-r132.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          389
        ],
        "nativeRevisits": [
          0,
          150,
          330,
          360
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "模板挖洞（主场景接线 + 洞深/视差）"
      }
    },
    {
      "id": "1205420678859632640",
      "date": "2019-12-13",
      "text": "For the plants, I dug up this ol' trick: alpha is view angle modulated by leaf texture mapped to a sphere.",
      "topic": "grid",
      "status": "done",
      "where": "src/life/leaf-surface.js#leafPattern/leafCoverage · src/life/vegetation.js:242-258 · src/life/leaf-depth.js · src/life/leaf-impostor.js · leaf-surface.html",
      "note": "443帧全核（sheet-00..04全5张实看+0200原尺寸）；缓慢环绕墙角+三团球冠灌木全程无内部镂空、只在掠射侧收边，与球面叶纹+视角alpha路径一致；leaf-crown-alpha-pitch 七档存活0.850-0.979、六档面积比0.927-0.940、咬掉6.0-7.3%(解析6.50%)、咬边p90<=2px；残差=原作手绘叶簇无源，本仓程序叶纹近似（美术近似不记机制缺口）",
      "project": "townscaper",
      "page": "leaf-surface.html",
      "decodedFrames": 443,
      "reviewEvidence": "artifacts/coverage/1205420678859632640-review-r384.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          442
        ],
        "nativeRevisits": [
          1,
          200,
          255,
          442
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "球面叶纹 + 视角 alpha 的定量曲线（六档俯仰覆盖比 + 咬边深度）"
      }
    },
    {
      "id": "1205416648397721601",
      "date": "2019-12-13",
      "text": "New prop placement system! It tries to place as many props as it can without overlap. I use it for doors and windows too, which means they are no longer skewed when placed on skewed tiles, which means skewed tiles now look less awkward.",
      "topic": "build",
      "status": "done",
      "where": "src/core/opening-footprint.js#placeProps · src/build/buildings.js(yardProps + 门窗 tryPlace) · src/build/yard-prop-art-r56.js · openings-r56.html",
      "note": "261帧全核；后院的「尽量多放 + 不重叠」道具（placeProps：凸格贪心 + SAT 不重叠 + 刚性正框）与门窗复用同一套放置器都已在共享 World 上，本轮补页面只读探针 r56propProbe + 浏览器验收：5 格后院 32 件道具 123 对逐对 0 重叠、角到格边余量 0.02158、饱和曲线 12/24/32/39（每个预算 0 重叠）、斜格 45.49° 上框直角偏差 0、263 道门窗全部在斜格上且框水平边与墙边夹角 0°（反向对照 89.84° / 错切 21.801°）、像素 A/B 噪声 0。原片长凳/椅/灯/花盆未做，本仓用木箱/桌/盆栽程序化替代",
      "project": "townscaper",
      "decodedFrames": 261,
      "reviewEvidence": "artifacts/coverage/1205416648397721601-review-r129.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          260
        ],
        "nativeRevisits": [
          1,
          140,
          180,
          250
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "道具贪心放置 / 不重叠 / 斜格上正矩形门窗"
      }
    },
    {
      "id": "1201179450668441600",
      "date": "2019-12-01",
      "text": "Icons!",
      "topic": "tools",
      "status": "done",
      "where": "src/ui/game-ui-c06.js + src/ui/icon-toolbar.js + src/ui/icon-ink.js · index.html?gameui=1（主场景）",
      "note": "306帧全核；本轮补运行验收并收口：图标工具条接主场景真实命令（3 工具格各自底色+轻微倾斜+选中图形纯白+白三角；下方三项灰底白描边、可用态=真实撤销栈深度），第三个灰格从「清空城镇」改回「退出」；新测 tests/game-ui-icon-commands-browser.cjs 体素 356→357→356→357、depth 1→0→1、退出后 #tools 还原；原作图稿为素材差不计缺口",
      "project": "townscaper",
      "decodedFrames": 306,
      "reviewEvidence": "artifacts/coverage/1201179450668441600-review-r133.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          305
        ],
        "nativeRevisits": [
          1,
          140,
          305
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "图标工具条形态/选中态/撤销·重做·退出三项真命令"
      }
    },
    {
      "id": "1200520827898343425",
      "date": "2019-11-29",
      "text": "DnD hopefulls needn't fear no more, for I've now made the backend of letting you tune your town to your favorite palette.",
      "topic": "texture",
      "status": "done",
      "where": "src/core/palette.js · src/core/palette-store.js · src/core/palette-image.js · wall-palette.html",
      "note": "200帧全核（2张联系表全看）；r352 腐化复核未漂：四刀单帧硬切改色、每次只作用于用该槽的体素、屋顶恒暖橙不参与、无渐无UI；PGN/存档通路仍在（slot7 828/828、slot2 660/660、slot3 360/360 整组换色、restoreDiff 0、坏存档 RangeError、导出167B）；如实：整岛重建像素地板 3260px（r168 记 4692，随几何漂）",
      "project": "townscaper",
      "decodedFrames": 200,
      "reviewEvidence": "artifacts/coverage/1200520827898343425-review-r352.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          199
        ],
        "nativeRevisits": [
          30,
          52,
          112,
          199
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "单槽热改 / 16×2 PNG / localStorage 存档"
      }
    },
    {
      "id": "1198957499027795969",
      "date": "2019-11-25",
      "text": "That bit of text up top is the save data for the current construction. I think I've packed the data about as tight as I can. Keeping the save data in a string will make constructions easily shareable between platforms (when it comes to that)",
      "topic": "tools",
      "status": "done",
      "where": "src/ui/game-ui-c06.js#.gsave/layoutSave · src/world/save.js · index.html?gameui=1",
      "note": "321帧全核（本轮 sheet-00 + 原尺寸 f0300，前段 r226/r272/r276/r278/r284）；**订正 r284 的「末段 3 行」**：f0300 原尺寸是 2 行（62+20），第二行下方是建筑轮廓。真缺口在页面形制不在编解码：原 .gsave 是 10px 白字+nowrap+省略号+left 64px+「场景 Nch ·」前缀，片内是 8px 字格/62 列换行/x=8/浅蓝(129,167,216)/只有串本身，且 #scenes 场景条把 y=8 盖住 → 改 CSS pre-wrap+62ch+浅蓝、新增 layoutSave()（字格 min(8,W/64)、边距一格、字号×1.65、resize 重算）、textContent 只放串（scene/len 进 data-*）、gameui 时 hide('scenes')。新测 save-share-string-page-browser（1064 字 19 行=ceil、cell 7.92、left/top 8、色 129,167,216、往返逐字节、加建 1064→1137、0 error）；回归 save-ui/save-meta/save-atomic/game-ui-icon-commands 全 PASS。仍不可证=位布局与「字符增量↔格数」曲线（片内无对象可数，卡点C，非机制缺口）",
      "project": "townscaper",
      "decodedFrames": 321,
      "reviewEvidence": "artifacts/coverage/1198957499027795969-review-r289.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          320
        ],
        "nativeRevisits": [
          1,
          300,
          320
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "左上角分享串叠加层形制（8px 字格/62 列/x=8/浅蓝/仅串本体）+ 编码往返运行验收"
      }
    },
    {
      "id": "1197909675443916803",
      "date": "2019-11-22",
      "text": "Turns out my monitor was too saturated, making me make my colors too dull. This should be better. I've also added some building effects, grass in the gardens, and colored \"bounce\" \"lighting\". I'm real happy even my yellows look good now. Yellows are hard",
      "topic": "light",
      "status": "done",
      "where": "src/core/palette.js · src/build/courtyard-grass.js · src/light/bake.js · wall-palette.html · garden.html",
      "note": "456帧全核（5张联系表全看）；r352 腐化复核未漂：r350 新增的 BUILD.roofSplice('#fbe96b' 柠檬黄) 只出现在 terrainmesh.js:382 的 if(fpSpl) 分支，本片主路径 256 行仍用 BUILD.roof('#e07a52' 暖橙)，片中456帧无一颗柠檬黄屋顶＝两片屋顶色各归各的没串色；饱和纠偏/庭院草/彩色反弹三条全在",
      "project": "townscaper",
      "decodedFrames": 456,
      "reviewEvidence": "artifacts/coverage/1197909675443916803-review-r352.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          455
        ],
        "nativeRevisits": [
          50,
          180,
          300,
          430,
          455
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "饱和纠偏 / 庭院草 / 彩色反弹（含 r350 色号不串色复核）"
      }
    },
    {
      "id": "1195463004919357443",
      "date": "2019-11-15",
      "text": "My brother @mast4461 had a go. Being an engineer he obviously built a nice fractal. Bonus points if you can name it",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "426帧全核；架空三角环岛（自相似分形城）：橙瓦米墙+连续石拱+中央空水面，镜头拉远环绕；玩家摆放策略非引擎机制",
      "project": "townscaper",
      "decodedFrames": 426,
      "reviewEvidence": "artifacts/coverage/1195463004919357443-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          425
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "1191990107785572352",
      "date": "2019-11-06",
      "text": "Ah, the timeless problem of shrubbery that look good from all angles without too much overdraw. Adding an anchored center vert to the billboards makes them a bit less flat and gives them directionality without messing with the rotation",
      "topic": "life",
      "status": "done",
      "where": "src/core/anchored-billboard.js · src/life/vegetation.js · billboard-anchor.html · tests/anchored-billboard-browser.cjs",
      "note": "316帧全核（四张联系表全看）；单栋小屋绕竖轴转台，屋基一圈灌木在正/侧视有厚度、俯视段（0030–0049/0170–0189/0250–0274）仍是立体圆丘、全片无一帧塌成纸片或翻面 ⇒ anchored center vert 机制成立；anchored-billboard-browser PASS：mixed tufts 6059 drifts [0.11062,0]、quad 8263 drifts [0.09154,0]、锚定档中心恒等 0、legacy 档 0.09–0.11 两档可分；与 r377 [0.11069,0]/[0.09154,0] 差 7e-5（摆叶相位）。tufts 6059/8263 = r387 抬 max.tufts 后需求数（丢 0），本条同时是 r387 改动的锚定桩。残差不计：灌木形状/贴图/atlas 为程序化近似（美术）",
      "project": "townscaper",
      "decodedFrames": 316,
      "reviewEvidence": "artifacts/coverage/1191990107785572352-review-r389.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          315
        ],
        "nativeRevisits": [
          0,
          300,
          315
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "卡片锚点中心恒等（四方位漂移 0）与全角度厚度（含俯视段）"
      }
    },
    {
      "id": "1190191289922465793",
      "date": "2019-11-01",
      "text": "Trying out some per vertex voxel based shadows. Not great not terrible. Looks better when not moving, and with less contrast, obviously.",
      "topic": "light",
      "status": "done",
      "where": "src/world/view.js（computeVoxelShadows / aVox）· index.html 光照面板「体素阴影」",
      "note": "199帧全核（2张联系表 + 原尺寸0020）；r376腐化复核未腐化：顶点36555/阴影2431/背光16953与r147逐项一致（阴影顶点2432→2431 差1，浮点边界，非腐化）；像素差8738→12233属细分放大（口径220）；片内柱面沿面渐变+体素尺度台阶+屋顶整片压暗，确为逐顶点体素阴影。残差=只压75%直射、无less-contrast档",
      "project": "townscaper",
      "decodedFrames": 199,
      "reviewEvidence": "artifacts/coverage/1190191289922465793-review-r376.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          198
        ],
        "nativeRevisits": [
          0,
          20
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "逐顶点体素阴影机制与开关，非白模高对比观感等价"
      }
    },
    {
      "id": "1189908238566903808",
      "date": "2019-10-31",
      "text": "However, if you are more careful in providing structural support you'll get curvy brick arches instead and you can build these neat airy cathedral structures",
      "topic": "build",
      "status": "done",
      "where": "src/build/buildings.js#underside · src/core/arch-profile.js · arches.html",
      "note": "447帧全核（5张联系表+原尺寸0129）；对边两侧下层都有支撑→底面曲线拱（archProfile 曲线分段+拱脚落实心墩+拱肩保留），arches.html 双档运行验收；差在拱圈无随曲线砖缝、开口偏高0.95 vs 0.65、无砖柱多跨柱廊；本轮顺带重定 tests/arch-voussoirs.mjs 判据（世界生成器变了、机会供给降→种子扩到8个且加结构判据）",
      "project": "townscaper",
      "decodedFrames": 447,
      "reviewEvidence": "artifacts/coverage/1189908238566903808-review-r366.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          446
        ],
        "nativeRevisits": [
          1,
          129,
          446
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "拱高预算/曲线拱腹/楔石环 + 页面双档（含 GPU 顶点与回位）"
      }
    },
    {
      "id": "1189902695303458816",
      "date": "2019-10-31",
      "text": "It was real fun making the steel beam support structures. They have this neat artificial yet organic feel to them. Its a place where the WFC algorithm really shines and that would be hard or at least laborious to create with other systems.",
      "topic": "build",
      "status": "done",
      "where": "src/build/steel-frame-edit.js（显露/事务/撤回）· build-r56.html（r56steelReveal+r56look）· src/build/steel-r56.js（杆件几何）",
      "note": "296帧全核（3张联系表+38/150原尺寸）；补页面入口缺口：此前 steel-frame-edit.js 无任何页面接线，done 只是库层+Node —— 本轮在 build-r56.html 加 r56steelReveal 两档（reveal 挑净显露列 top4 抽 lv2-3 露 4柱/4梁/8斜撑/2梯轨/11梯档、hidden 0；tower 挑 top9 混露混藏 5柱/4梁/18斜撑），r56look 对位相机。新测 steel-reveal-page-browser 全 PASS：legs 14→18、planColumns==steel.legs、collisions 0、暗像素 85503→131155、撤回落回 85503 且 verts 12309 复位、0 pageerror；回归 steel-frame-edit T1-T8 + steel-frame-browser 均 PASS。残差=原版378模块WFC目录逐件选钢架未复原（既定边界，同1257口径）",
      "project": "townscaper",
      "decodedFrames": 296,
      "reviewEvidence": "artifacts/coverage/1189902695303458816-review-r290.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          295
        ],
        "nativeRevisits": [
          38,
          150
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "移除楼层→钢架显露/整组撤回：逻辑+页面浏览器（含 GPU 画面与像素回基线）"
      }
    },
    {
      "id": "1189109278361165825",
      "date": "2019-10-29",
      "text": "I'm happy to announce that at a count of 378 I've now built enough modules to cover all possible cases in whatever funky townscape you might want to build with this.",
      "topic": "build",
      "status": "ref",
      "where": "src/build/buildings.js（moduleSig/sigColor）",
      "note": "479帧全核（5张联系表）；成品高密度城区环绕展示（录制侧编辑器十字光标），全程无模块计数/无目录/无生长动画，378 是作者手工资产工作量、画面不可证；本仓等价物是格点签名（同岛 quad 27/mixed 39 签名），口径不同故保持 ref",
      "project": "townscaper",
      "decodedFrames": 479,
      "reviewEvidence": "artifacts/coverage/1189109278361165825-review-r366.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          478
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "参考：模块覆盖范围，不计代码验收"
      }
    },
    {
      "id": "1181464374839521280",
      "date": "2019-10-08",
      "text": "I made some stairs, plus an additional smaller WFC for surface decorations like windows and doors (who's awkward placement otherwise explodes the permutation count) I'll give my first talk on this at Indicade in Paris on the 19th. Hope to see you there! https:// indiecade-europe.eu/en/programme/c onferences …",
      "topic": "build",
      "status": "done",
      "where": "src/build/buildings.js · src/core/building-components.js · building-components.html · building-kit-r55.html",
      "note": "505帧全核；跨格整墙/真洞口两条缺口核实为「r55 已实现、只缺页面入口与量具」：facadeRuns 把共线共顶点墙段串成一条 run（163 条全多跨、跨边界违例 51→0）、archCutout+wallStrip 真的不画拱形墙条并补洞壁/拱腹/内立面（洞深0.07）。本轮补 archCuts 面积账（墙面缺失面积=拱形折线面积0.024790，最差相对误差1.98e-5）+ building-components.html 两个开关 + 新测 tests/facade-arch-cutout-browser.cjs（同机位关闭挖洞 changed 33488px、噪声0、洞内亮度39.0→26.5）。同机位 A/B 截图核过：开=凹洞可见洞壁与门槛，关=平贴门板。",
      "project": "townscaper",
      "decodedFrames": 505,
      "reviewEvidence": "artifacts/coverage/1181464374839521280-review-r113.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          504
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "跨格整立面 run（68 段/50 格）+ 拱门真洞口面积账与同机位 A/B 像素验收，双网格；钢架 WFC 不在本片口径内"
      }
    },
    {
      "id": "1178731576982724611",
      "date": "2019-09-30",
      "text": "I made some grassy plots. I'm real happy with the shapes they make. Eventually, they'll grow some trees and the like.",
      "topic": "life",
      "status": "done",
      "where": "src/build/garden-plots-c07.js#planGardenC07/growBigField · src/build/buildings.js · src/world/view-c07.js ?bigplot=0 · index.html?scene=town&c07=gardenplots,quayyards",
      "note": "333帧全核（4张联系表+原尺寸0095/0250）：草地地块尺寸分明（1–2格圆角小台 vs 跨3–4格长条大地块）、被等宽小径围住互不相连、建筑落在草地上地块立即重切；本轮 garden-big-plot.mjs + -browser（真实小镇36院10块无大田/人工42格院[16,5,5,4,3,2,1,1] big1/关档全≤5/A-B 81234px noise0）+ garden-paths-door-first 全 PASS，机制未漂（读数与旧证据同序）；缺：轮廓手绘感、草色偏亮、树未做",
      "project": "townscaper",
      "decodedFrames": 333,
      "reviewEvidence": "artifacts/coverage/1178731576982724611-review-r347.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          332
        ],
        "nativeRevisits": [
          95,
          250
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "地块切分（大田判据/尺寸/余块）+ 小径与门第一跳连通 + 关档对照（逻辑/运行时/像素三层）"
      }
    },
    {
      "id": "1176516621223043073",
      "date": "2019-09-24",
      "text": "Getting a feel for the style and density of windows. Here you can also see what I'm going for when different colors meet",
      "topic": "build",
      "status": "done",
      "where": "src/build/buildings.js（opening/tryPlace 窗候选 440-447 · 横档 229）· building-components.html",
      "note": "282帧全核（3张联系表+原尺寸0134近景墙面）；窗按每面每层槽位放置、白框近正方0.09×0.095带十字横档（常数0.947 vs 片内≈0.93），236窗/4门、宽高比p50 0.863 p90 0.895（竖窗0.577只占一成）；差在无百叶窗（本仓六类墙饰多出48扇）与窗台偏宽",
      "project": "townscaper",
      "decodedFrames": 282,
      "reviewEvidence": "artifacts/coverage/1176516621223043073-review-r366.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          281
        ],
        "nativeRevisits": [
          1,
          134,
          281
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "窗型/密度/相邻换色 + 构件分解页运行验收"
      }
    },
    {
      "id": "1174406613031170049",
      "date": "2019-09-18",
      "text": "Today my good friend @podzimcore became the first outsider to take the new project for a spin. Behold the glorious monstrosity he constructed",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "334帧全核；无材质灰模转台：圆柱塔+天桥+地面镂空环形合院，360°环绕，无UI无生长；纯他人成品展示，与实现无关",
      "project": "townscaper",
      "decodedFrames": 334,
      "reviewEvidence": "artifacts/coverage/1174406613031170049-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          333
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "1168571866405097472",
      "date": "2019-09-02",
      "text": "A peek at my ambient occlusion approach. The occlusion lives in a layered mesh that's reprojected to a texture at each change. That texture is then blurred, and sampled in the vertex shader of whatever needs lighting.",
      "topic": "light",
      "status": "done",
      "where": "src/world/worldmesh.js · src/light/bake.js · src/light/field-cache.js · src/world/view-shading.js · tests/ao-field-cache.mjs · ao-stages.html",
      "note": "551帧全核（sheet00-05 六张全看 + 原尺寸 6 帧）；片内=占用写分层mesh→脏矩形重投影→模糊后 vertex 采样三段链，左上硬格窗+左下模糊图随编辑更新；补可重跑：ao-field-cache.mjs、ao-split-channels.mjs、ao-field-cache-browser.cjs 全 PASS（dirty 1格 rect 64-75×75-93、verify 全 0）。片内无「关遮蔽」对照镜头，三对照是本仓诊断视图；原 GPU 重投影/动态纹理仍缺",
      "project": "townscaper",
      "decodedFrames": 551,
      "reviewEvidence": "artifacts/coverage/ao-stages-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          550
        ],
        "nativeRevisits": [
          30,
          76,
          153,
          270,
          450,
          550
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "分层遮蔽场重投影/增量烘焙（分段链 ①②③），四阶段对照页"
      }
    },
    {
      "id": "1168168400155267072",
      "date": "2019-09-01",
      "text": "Got some very basic lighting in there. Since this ain't proper voxels I had to do a new take on my usual voxel based AO approach",
      "topic": "light",
      "status": "done",
      "where": "src/light/bake.js · ao-stages.html",
      "note": "811帧全核；分层占用栅格+盒式模糊+顶点采样压暗+邻居色反弹与片中「非体素AO」等价（满遮蔽压到0.62倍，与片中白模最暗2%的0.62一致）；差在与实时光照混用、夹缝压暗偏弱(约12%)",
      "project": "townscaper",
      "decodedFrames": 811,
      "reviewEvidence": "artifacts/coverage/1168168400155267072-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          810
        ],
        "nativeRevisits": [
          1,
          70,
          170,
          810
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "分层遮蔽与彩色反弹"
      }
    },
    {
      "id": "1164926304640229376",
      "date": "2019-08-23",
      "text": "WFC running at interactive speed on that funky grid. Next up is to make it deterministic",
      "topic": "grid",
      "status": "done",
      "where": "src/core/wfc.js · wfc.html",
      "note": "395帧全核；块体外墙严格贴合地面不规则多边形弯边、0–60帧增量铺开＝任意多边形半边 WFC 交互求解；quad 206格/mixed 147格正倒序同解、回溯0、5.6ms；尚无四子格联合模块约束，绿线调试视图只有等价物",
      "project": "townscaper",
      "decodedFrames": 395,
      "reviewEvidence": "artifacts/coverage/1164926304640229376-wfc-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          394
        ],
        "nativeRevisits": [
          1,
          120,
          303,
          394
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "不规则网格确定性 WFC"
      }
    },
    {
      "id": "1163836000688365571",
      "date": "2019-08-20",
      "text": "Basic marching cubes on my funky grid. Next up is turning this into mixed initiative WFC.",
      "topic": "grid",
      "status": "done",
      "where": "src/core/marching-cubes.js（marchIrregular/growthOrder/meshVolume/quadRegionGrid）· marching-cubes.html?mode=cubes|slab",
      "note": "353帧全核（4张联系表全看）：腐化复核，marching-cubes 读数与 r124 逐项相同——cubes 3716三角、growth t=1/420格/closed/vol 47.885、红像素 152226、噪声 0、slab 672；拱洞与阶梯底面在位，未腐化；仍缺四子格联合模块约束（绿线调试视图只有等价物）",
      "project": "townscaper",
      "decodedFrames": 353,
      "reviewEvidence": "artifacts/coverage/1163836000688365571-review-r382.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          352
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "不规则四边形网格三维等值面生长 + 拱洞/阶梯底面 + slab 模式"
      }
    },
    {
      "id": "1151770831619534848",
      "date": "2019-07-18",
      "text": "I figured out how to make do with relaxation clusters of 3 instead of 7, which means I have to generate fewer unrelaxed patches before I can start relaxing, which makes it faster. Note also that the black and the white grid are *dual* to each other. This is an important concept",
      "topic": "grid",
      "status": "done",
      "where": "src/core/infinite.js · src/core/infinite-c06.js · grids.html?t=infinite&white=1&dual=1",
      "note": "532帧全核（r294 补帧级叙述+补展示）：白网(松弛格)+黑十字(对偶,臂指白面四边中点)+可拖圆环gizmo三段(0024-0057/0130-0338/0393-0516)、圈外暗灰未松弛网；片内无3vs7计数也无按块着色。r294 给 grids.html 补『白线(片内口径)』『黑网(对偶)』两开关(?white=1&dual=1)，新测 infinite-dual.mjs：3946主格=3946对偶顶点、3827对偶面=3827内部主顶点、15268条对偶边各穿1条主边(零穿越0/多穿越0)、对偶顶点距主顶点0.1646格；另测 infinite-dual-page-browser 与四模式回归不变。余差：可拖三轴 gizmo 未做（片内焦点环在重构版不可拖）",
      "project": "townscaper",
      "decodedFrames": 532,
      "reviewEvidence": "artifacts/coverage/infinite-verify-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          531
        ],
        "nativeRevisits": [
          0,
          50,
          110,
          150,
          531
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "簇松弛(3块)+黑白对偶(几何判据)+逐模式接缝审计；非原作性能/按需流式等价"
      }
    },
    {
      "id": "1151152046055272449",
      "date": "2019-07-16",
      "text": "Having a look around",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "650帧全核；俯视无贴图岛屿的四下环视，全程只有一枚调试罗盘gizmo（圆环+十字+N+黄方块+方向箭头）与线框→实体切换，无玩法/渲染机制，gizmo属原作调试叠加",
      "project": "townscaper",
      "decodedFrames": 650,
      "reviewEvidence": "artifacts/coverage/1151152046055272449-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          649
        ],
        "nativeRevisits": [
          60,
          300
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "1151137783785771008",
      "date": "2019-07-16",
      "text": "As promised: an aperiodic infinite deterministic irregular relaxed quadrilateral grid.",
      "topic": "grid",
      "status": "done",
      "where": "src/core/infinite.js#createInfiniteStream + src/core/infinite-c06.js#streamWindow/densityStats · infinite-stream.html（流式窗口）",
      "note": "449帧全核；真流式加载核实为过期账（createInfiniteStream+streamWindow(evict)+infinite-stream.html r56 就在，缺的是浏览器验收）：真指针拖焦点→累计拓扑 7→45 块，沿 x 走 0→200 累计 57→224 块而缓存恒 30–37、丢弃 20→194、每步接缝 ≤2.8e-14、翻折 0；半径 14 时 19 块/3936 格。原记的疏密均匀度为真缺口，已补 densityStats：面积比 p10/p50/p90 0.80/1.00/1.19（1.48×、CV 0.141）、边长 CV 0.155、块均值 CV 0.006 vs 块内 0.141（看不出块边界）；同一口径两边量：原片 CV 0.216/1.83× vs 本仓 0.272/2.14×（如实口径，格子大小差大一档）。新测 tests/infinite-stream-browser.cjs + 页面读数；regression infinite-c06/infinite-stream/infinite-window/infinite-area-pull/r50-page-entries 全 PASS。",
      "project": "townscaper",
      "decodedFrames": 449,
      "reviewEvidence": "artifacts/coverage/1151137783785771008-review-r135.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          448
        ],
        "nativeRevisits": [
          1,
          200,
          350,
          448
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "无限四边形网格：按焦点按需最终化、远处缓存丢弃、块间无缝无翻折、块内疏密均匀度"
      }
    },
    {
      "id": "1147881669350891521",
      "date": "2019-07-07",
      "text": "I present: Fairly even irregular quads grid in a hex Todo: 1. Heuristic to reduce (or eliminate) 6 quad verts 2. Tile these babies to infinity",
      "topic": "grid",
      "status": "done",
      "where": "src/core/grid.js（buildQuadGrid/relaxPolygons）· grids.html?t=kinds",
      "note": "1068帧全核（11张联系表+原尺寸0140）；4轮「点阵→黄四边形铺满六边形→白色立体化→细分鼓起穹顶→复位」，格为不等边四边形非正格；grid.js 703行新增全在 buildMixedGrid/stitchPatchSeams，buildQuadGrid与relaxPolygons函数体零改动（漂移为同文件异函数假阳性）；kinds 页 mixed 331(三角176+四边155) 与旧账逐位一致；缺：6价顶点启发式与自动时间线",
      "project": "townscaper",
      "decodedFrames": 1068,
      "reviewEvidence": "artifacts/coverage/1147881669350891521-review-r358.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          1067
        ],
        "nativeRevisits": [
          0,
          140,
          1067
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "不规则四边形网格 + 四档种类页"
      }
    },
    {
      "id": "1120036868966502401",
      "date": "2019-04-21",
      "text": "It's marching squares on irregular quadrilateral grids",
      "topic": "grid",
      "status": "done",
      "where": "src/core/grid.js#buildMixedGrid/stitchPatchSeams · src/core/cell-selection.js CellSelection · src/world/app.js applySelectionWindow/pruneSelection/undoSel/redoSel · src/world/view.js setGridWindowForSelection · index.html 选择工具格",
      "note": "703帧全核（sheet-00..07全8张实看+0013/0272原尺寸）；r384 腐化复核未漂：不规则四边格（斜行不等形）+ 点选/Shift加选/Esc + 只在包围盒内生成细密补丁窗口（f0011/f0434 两次重建）+ 撤销重做带回选中态与窗口；grid-window-editor 窗口 kept 10/281、Shift 后包围盒 x/z 都变大、Esc 回 null、清空 prune 记账；残差=片内 3 轴 gizmo 与沿格边阶梯轮廓，本仓只有轴对齐包围盒无手柄（美术/交互差，未改）",
      "project": "townscaper",
      "decodedFrames": 703,
      "reviewEvidence": "artifacts/coverage/1120036868966502401-review-r384.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          702
        ],
        "nativeRevisits": [
          1,
          13,
          272,
          702
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "不规则四边网格 + 多格选择 + 选区包围盒驱动窗口补丁（主场景运行验收）"
      }
    },
    {
      "id": "1105131621391495176",
      "date": "2019-03-11",
      "text": "Squiggly distance fields, now with animation! Versatile, flexible, but quite laborious",
      "topic": "tools",
      "status": "done",
      "where": "src/ui/ornament.js · ornament.html?squiggle=1",
      "note": "63帧全看；单场+扭动相位已在GPU上验（墨量44561→45824仅+2.8%、边挪17761px、amp=0零差）；本轮修掉整块画布被刷成灰板（frame=整个extent），改为只有中央牌面实心、外圈透明；仍缺纹样细节/墨色/牌面比例与四段分层时序起点",
      "project": "badnorth",
      "decodedFrames": 63,
      "reviewEvidence": "artifacts/coverage/1105131621391495176-review-r402.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          62
        ],
        "nativeRevisits": [
          0,
          1,
          15,
          33,
          62
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "单贴图镜像场+扭动相位+分层展开"
      }
    },
    {
      "id": "1104771432440049664",
      "date": "2019-03-10",
      "text": "Squiggly distance fields on mirrored UVs for fast and easy UI decorations. Distance field cutoff can be tweaked separately for borders and center. All one texture, just flipped around a bit. At the start of making @BadNorthGame , UI decoration was a pain, it is now a delight.",
      "topic": "texture",
      "status": "done",
      "where": "src/core/ornament-field.js · src/ui/ornament.js · ornament.html",
      "note": "258帧全看；f0000就是编辑器里纹饰是独立元素（2×标+选中框），换字f0243→f0250时框不变形、角卷仍圆⇒镜像平铺成立；三档 leaks 0 证实border/center各管各的区域；仍缺叠放元素/按文字自动适配宽/平铺默认关",
      "project": "badnorth",
      "decodedFrames": 258,
      "reviewEvidence": "artifacts/coverage/1104771432440049664-review-r402.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          257
        ],
        "nativeRevisits": [
          0,
          10,
          86,
          114,
          243,
          257
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "单贴图镜像UV+两条独立cutoff+尺寸只改uniform"
      }
    },
    {
      "id": "1097458505315946496",
      "date": "2019-02-18",
      "text": "The Viking frontier in @BadNorthGame is dripping with funky math: 1. Triangulate (with some added padding) 2. Walk on triangle edges along each frontier step 3. Bezier sample 4. Tessellate the fields on either side using the bezier and the triangulation",
      "topic": "grid",
      "status": "done",
      "where": "src/core/frontier.js · src/campaign/frontier-overlay.js · src/campaign/map-ink.js · campaign.html",
      "note": "14帧全核；三角化(padding)→沿边走到前线→Bezier 采样→两侧场 ear-clip 细分 r55 已落码（旧 note 的「两侧细分未实现」是过期账），真缺口是第5步墨层：新模块 src/campaign/map-ink.js 补地名(islandName 45/45 不重名)/阶段数字/航路箭头/墨色虚线多条前线/场内波纹，frontier-overlay 加 palette+curves 两个可选参数、页面 ?ink=0 可整层 A/B；新测 tests/frontier-fields-campaign-browser.cjs 墨层差分 47887px、两侧场差分 208654px、噪声 0、两侧场色差 11.71、0 error",
      "project": "badnorth",
      "decodedFrames": 14,
      "reviewEvidence": "artifacts/coverage/1097458505315946496-review-r149.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          13
        ],
        "nativeRevisits": [
          0,
          1,
          2,
          3,
          4,
          5,
          6,
          7,
          8,
          13
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "边境四步 + 成品地图墨层"
      }
    },
    {
      "id": "1092709665199345664",
      "date": "2019-02-05",
      "text": "k-pow !!",
      "topic": "show",
      "status": "done",
      "where": "src/badnorth/battle-c03.js#explodeAt/#scorch/#ensureBanner · index.html?scene=badnorth&kpow=1",
      "note": "474帧全核（5张联系表全看 + 0312原尺寸）；四发爆炸周期110-120帧、焦斑累积、火星28、黑烟均在，kpow 测试 PASS；新记真差：片内是旗杆红底白人形旗无文字，本仓是红底白字 k-pow !! 大横幅",
      "project": "badnorth",
      "decodedFrames": 474,
      "reviewEvidence": "artifacts/coverage/1092709665199345664-review-r367.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          473
        ],
        "nativeRevisits": [
          60,
          85,
          110,
          310
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "周期爆炸 + 焦痕累积 + 战报横幅"
      }
    },
    {
      "id": "1078792665980915714",
      "date": "2018-12-28",
      "text": "friday night campaign map node graffing",
      "topic": "fx",
      "status": "done",
      "where": "src/campaign/campaign.js#carpetSweep · campaign.html 第6步 ?sweep=1",
      "note": "593帧全核（6张联系表 r414/r415 已核，本轮原尺寸复看 f0575/f0583/f0592）；绿毯从「整带硬切」补成「逐条整边点亮」：新增 carpetSweep（按边靠右端点降序分批、lit∪unlit 不重不漏、front 单调左移、末帧 done）+ 页面 ?sweep=1 与第6步复选框（未亮边画白候选网格、节点环跟着点亮）；像素 绿 1939→4538→6447、白 5505→2447→0、litCount 39→194→349==triEdges；默认档仍走 r415 窗口档（residueEdges 10）逐位不变。C 定案不排期：原作批次顺序/分批大小不可反推（灰白块不单向单调）",
      "project": "badnorth",
      "decodedFrames": 593,
      "reviewEvidence": "artifacts/coverage/1078792665980915714-review-r416.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          592
        ],
        "nativeRevisits": [
          0,
          575,
          583,
          592
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "绿毯逐条整边点亮（逻辑+像素+负对照）"
      }
    },
    {
      "id": "1063115611289645057",
      "date": "2018-11-15",
      "text": "Like many of you have suggested, I finally added grass to slopes to make navigability easier to read (especially on overcast levels where the lighting ain't helping much). I'm happy enough with the result to ditch the previous white dotted lines. https:// store.steampowered.com/app/688420/Bad _North/ …",
      "topic": "light",
      "status": "done",
      "where": "src/life/vegetation.js#refresh/capKind · index.html?scene=badnorth&grid=quad",
      "note": "593帧全核（6表 + 0150/0300 原尺寸）：草沿坡面/阶地边缘成带、平顶裸色，全片无旧白点路径线；r388 复跑 slope-grass-pixels 11/11（坡 14.2% vs 平 0%）+ layer-split 14/14（只关灌木坡面仍 3.52/9.92%、重叠0/0.008、39.0×），读数与 r361 逐项同、r387 抬上限后未腐化；残差=平地比片内更空、阴天浓雾档组合未验",
      "project": "badnorth",
      "decodedFrames": 593,
      "reviewEvidence": "artifacts/coverage/1063115611289645057-review-r388.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          592
        ],
        "nativeRevisits": [
          150,
          300
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "坡面草作为可通行性读数：坡/平分层与像素覆盖"
      }
    },
    {
      "id": "1062374549407350790",
      "date": "2018-11-13",
      "text": "To make Bad North even prettier, I'm adding some extra smoothing to the island using my voxel normals. It helps break up the grid and make it all look a wee bit more natural. (also, go wishlist @BadNorthGame on Steam: https:// store.steampowered.com/app/688420/Bad _North/ … )",
      "topic": "grid",
      "status": "done",
      "where": "src/core/meshwriter.js · src/terrain/terrainmesh.js",
      "note": "780帧（sheet-00/03 本轮重看+0300原尺寸，另6张r351已全看）；腐化复核未漂：墙面连续渐变无faceting、屋顶面间与崖顶沿口保持硬边；soft-normals-browser PASS（30°折平均 dA/dB 0.9659=cos15°、硬法线1.0000、90°保持1.0000、quad 2516格）",
      "project": "badnorth",
      "decodedFrames": 780,
      "reviewEvidence": "artifacts/coverage/1062374549407350790-review-r355.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          779
        ],
        "nativeRevisits": [
          1,
          300,
          779
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "体素法线按角度阈值平滑：软三角平均、硬边保留"
      }
    },
    {
      "id": "1061229717582475264",
      "date": "2018-11-10",
      "text": "But you can break up that repetition by using a few different ones with different settings (all still using the same texture)",
      "topic": "texture",
      "status": "done",
      "where": "textures.html（UI 装饰）· src/core/mirror-uv.js",
      "note": "332帧全核；deco「+几种设置」改成三条并排装饰带（同一贴图，朝向7/3/1、格宽36/44/52），三块画面互不相同；仍缺真实 UI 图集与可保存套件",
      "project": "badnorth",
      "decodedFrames": 332,
      "reviewEvidence": "artifacts/coverage/1061229717582475264-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          331
        ],
        "nativeRevisits": [
          1,
          80,
          140,
          230,
          331
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "同一贴图多设置打破重复"
      }
    },
    {
      "id": "1061227418961219585",
      "date": "2018-11-10",
      "text": "Obviously, if you stretch it too far, you will start to notice the repetition",
      "topic": "tools",
      "status": "done",
      "where": "textures.html（UI 装饰）· src/core/mirror-uv.js",
      "note": "370帧全核；deco 页签改成绕面板中心对折镜像（相邻格互为镜像）+4 个子模式，拉太长 1/3/6 格宽重复 6 次线性增长；仍缺巴洛克图集与九宫格拉伸",
      "project": "badnorth",
      "decodedFrames": 370,
      "reviewEvidence": "artifacts/coverage/1061227418961219585-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          369
        ],
        "nativeRevisits": [
          1,
          150,
          250,
          340,
          369
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "镜像铺贴对称性与重复次数"
      }
    },
    {
      "id": "1061221291137605633",
      "date": "2018-11-10",
      "text": "I'm writing a simple graphic for UI decoration. A single texture can be oriented 8 different ways and mirrors around the center to work in any size. (also, Bad North drops on Steam Nov 16 https:// store.steampowered.com/app/688420/Bad _North/ … )",
      "topic": "texture",
      "status": "done",
      "where": "src/core/mirror-uv.js · src/ui/ornament.js · mirror.html",
      "note": "379帧全核（逐帧判据表 9 段，去 UI 条后量纹样框）：宽高比 1.07→2.44（f0156–0168 最扁）→穿回 1.00（f0224）→0.43（f0260 起竖条），后段换稀纹样（亮纹 8.4→3.2%）并在 f0324 出现第二块并排框、f0347 拉回方形闭环；Inspector 只有一条 Orientation（原尺寸读出 0 与 7 两档），f0240 见四角蓝色选择柄+右下旋转柄=拖矩形改尺寸；机制=单纹理 8 方向+中心镜像+任意长宽，对页 mirror-uv.js 的 fold/orientUV/mirrorUV 与 ornament.js 的 orientation uniform；差距=固定像素尺度中心重复是本仓方案、纹样为程序化替身、原作 makeMotif/paintRect Canvas API 未迁移（方案·美术差，不计机制缺口）。",
      "project": "badnorth",
      "page": "mirror.html",
      "decodedFrames": 379,
      "reviewEvidence": "artifacts/coverage/1061221291137605633-review-r293.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          378
        ],
        "nativeRevisits": [
          0,
          140,
          240,
          340
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "UI 装饰纹理：8 方向 + 中心镜像 + 任意长宽（GPU 8 方向哈希互异 / 中心镜像 seam 0 / 同一纹理对象）"
      }
    },
    {
      "id": "1056999668486471682",
      "date": "2018-10-29",
      "text": "Works well in daylight too, largely thanks to the max blend",
      "topic": "fx",
      "status": "done",
      "where": "src/life/effects.js（fire / MaxEquation / setFireAppearance） · fire.html、index.html?scene=badnorth",
      "note": "435帧复看(5张联系表全看)；全片机位不动只有火在动，两处火(主火柱+矮台次火)同时烧，芯白黄→橙→粉红三阶在灰石白天背景上仍是最亮一块，顶端有碎块脱离；本轮腐化复核 tests/fire-browser exit 0(bounded true/disposed 6/detached true) => MaxEquation 混合链未漂；缺口不变:无宽粉光晕、无贴屋脊火源、火柱偏细散",
      "project": "badnorth",
      "decodedFrames": 435,
      "reviewEvidence": "artifacts/coverage/1056999668486471682-review-r341.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          434
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "火焰 Max 混合与白天可读性"
      }
    },
    {
      "id": "1056992291108413446",
      "date": "2018-10-29",
      "text": "Oh no! I made an error! The quads above shrink way more than they are supposed to. This looks much better and breaks up the flame in a much more interesting way:",
      "topic": "grid",
      "status": "done",
      "where": "src/life/effects.js · fire.html",
      "note": "152帧全核（2张联系表+原尺寸0075）；寿命归一年龄、出生尺寸、到期discard，二次收缩半寿命0.25x对线性0.5x；缺橙红外缘与火星（旧粒子已<1px），默认机位火柱仅1-3px",
      "project": "badnorth",
      "decodedFrames": 152,
      "reviewEvidence": "artifacts/coverage/fire-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          151
        ],
        "nativeRevisits": [
          0,
          75,
          151
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "火焰粒子寿命归一与超线性收缩（Max混合）"
      }
    },
    {
      "id": "1056990611738451968",
      "date": "2018-10-29",
      "text": "New fire effect. For blend mode, I use Max instead of Add to have better control over my colors and to make the particles blend together and form a common silhouette.",
      "topic": "texture",
      "status": "done",
      "where": "src/life/effects.js · fire.html",
      "note": "379帧全核；三重火源的橙→黄→淡黄层次与共用轮廓＝Max 而非 Add，GPU 读回 maxDelta=0/addDelta=277924，同簇 64 片近景 Max 纯白 0 px、Add 8593 px；Points 软圆近似方片，无火光照明",
      "project": "badnorth",
      "decodedFrames": 379,
      "reviewEvidence": "artifacts/coverage/1056990611738451968-maxblend-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          378
        ],
        "nativeRevisits": [
          1,
          10,
          200,
          378
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "火焰 Max 混合与快速收缩"
      }
    },
    {
      "id": "1042732450730913793",
      "date": "2018-09-20",
      "text": "The graph generator I ended up using for the Bad North campaign maps: 1. Create nodes of varying sizes and spread them out 2. Cull nodes outside bounds 3. Do a random walk from start to finish 4. Do some more random walks 5. Pick some more random nodes",
      "topic": "grid",
      "status": "done",
      "where": "src/campaign/campaign.js · campaign.html",
      "note": "893帧逐帧像素普查(5轮)+sheet-00全看+f0300/f0500/f0800原尺寸；支路色相片内58.4°(最亮5像素56.7–60.8)，改前#f2c14e=42.1°；新增CAMPAIGN_COLORS(branch #f7f34a 58.6°/branchRing #b9ae22)+端点深黄环(?branchrings=0)；渲染黄4458/青1223/旧琥珀619；余8张联系表未看，下轮补",
      "project": "badnorth",
      "decodedFrames": 893,
      "reviewEvidence": "artifacts/coverage/1042732450730913793-review-r419.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          892
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "配色读数 + 端点环"
      }
    },
    {
      "id": "1024679338292256769",
      "date": "2018-08-01",
      "text": "Some UI flair",
      "topic": "tools",
      "status": "done",
      "where": "src/core/ui-reveal.js · ornament.html",
      "note": "100帧全核验。中央徽章/标题先显、外纹后展，中央先退/外侧尾迹最后消失。保留共享SDF，新增可拖动标题/外纹本地两轨时序，透明文字inert；非原徽章/逐部件原时序或图稿。；【第62轮 A 类收敛】残差=原徽章图稿与逐部件时序，机制（中央先显/外纹后展/尾迹最后退）等价，判为 done",
      "project": "badnorth",
      "decodedFrames": 100,
      "reviewEvidence": "artifacts/coverage/icons-flair-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          99
        ],
        "nativeRevisits": [
          0,
          8,
          20,
          30,
          55,
          75,
          99
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "本地工具条交互/生命周期或共享纹饰两轨时序局部通过；非原作完整美术/游戏指令"
      }
    },
    {
      "id": "1022855252574437376",
      "date": "2018-07-27",
      "text": "it's my birthday!",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "131帧全核；生日蛋糕造型小岛转台展示（7支蜡烛+小屋+花+白浪线），粉/灰变化来自机位与烛光暖调，无玩法或渲染机制，与原版实现无关",
      "project": "badnorth",
      "decodedFrames": 131,
      "reviewEvidence": "artifacts/coverage/1022855252574437376-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          130
        ],
        "nativeRevisits": [
          40,
          60,
          124
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "1022573208590057472",
      "date": "2018-07-26",
      "text": "The look and feel of the basic meat and potato melee combat is one of the things I'm most proud of in Bad North",
      "topic": "fx",
      "status": "done",
      "where": "src/badnorth/battle.js（#hit / dropPoints / blood） · index.html?scene=badnorth",
      "note": "1114帧（12 张联系表全看）；近战四件（击退 100mm/soak 0.33/抛物线血滴 8 点/落地血斑+尸体）逐项可量；melee-feel-browser PASS（hp3→2、drawRange 8、停手 180 帧 drops 0 且 blood 0→10、corpse dead）⇒ 未腐化；仍缺：尸体无掉落竖剑、落地渍偏鲜、盾上箭不跟随（美术差，旧账保留）",
      "project": "badnorth",
      "decodedFrames": 1114,
      "reviewEvidence": "artifacts/coverage/1022573208590057472-review-r362.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          1113
        ],
        "nativeRevisits": [
          1,
          320,
          360,
          1113
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "近战手感四机制回归（腐化复核，src 零改动）"
      }
    },
    {
      "id": "1017355723171344385",
      "date": "2018-07-12",
      "text": "Making some thicker outlines for all you 4k high ballers out there",
      "topic": "light",
      "status": "done",
      "where": "src/world/outline.js（OutlineLayers.update） · index.html?scene=fusion",
      "note": "426帧全核（5表+原尺寸0001/0200）；描边宽度按分辨率归一未腐化：540→1.4/1080→1.4/2160→2.8/thick→5.6/恢复2.8，outline-pass与outline-painted均PASS；片内无前后对照镜头故只能验「4K不变细」而非「变粗」；缺 只有setDebug('thickoutline')入口无面板勾选、外壳交叉处会穿插、岛缘白亮边属shore.js另一层",
      "project": "badnorth",
      "decodedFrames": 426,
      "reviewEvidence": "artifacts/coverage/1017355723171344385-review-r365.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          425
        ],
        "nativeRevisits": [
          1,
          200,
          425
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "墨线/逆光亮边宽度分辨率自适应（1080基准归一）"
      }
    },
    {
      "id": "1016680972610359298",
      "date": "2018-07-10",
      "text": "This is what the confirm popup looks like:",
      "topic": "tools",
      "status": "done",
      "where": "src/badnorth/battle-c03.js（confirm：横排弹窗/目标格白环标记/confirmAction 重放/swap · cancelPopup Esc）· src/badnorth/battle.js#onPointer（真下令路径）· tests/c03-battle.mjs · tests/confirm-popup-browser.cjs · ui.html",
      "note": "370帧全核验。原片既有单Move目标确认也有横排三项，纠正旧圆弧描述；本地横排/生命周期清理、快速切队、Esc、手机边界通过。本轮闭合三条游戏语义残差：①地面标记=#openPopup 在 picked.cell/floor 钉白色六环（浏览器同帧差分 1524px 落点内，确认/取消/关档全收）②单 Move=confirmAction 重放 battle.onPointer 原点击，走 navigation.pick/plan 校验→squad.goal/goalFloor→drawPath→取消选中同一条真下令路径（Node plan spy + plan 打回不改 goal）③移动交换=swap 钮两队 goal+goalFloor 双向换；补 cancelPopup() 挂真 Esc keydown、弹窗期队伍阵亡/选中顶替自动收；tests/confirm-popup-browser.cjs 17 项 + c03-battle.mjs §④ 全过；残差=原片钮图稿与标记形制为程序化近似（素材差）",
      "project": "badnorth",
      "decodedFrames": 370,
      "reviewEvidence": "artifacts/coverage/ui-interaction-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          369
        ],
        "nativeRevisits": [
          63,
          125,
          142,
          226,
          296
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "主战场确认弹出：目标格白环标记 + Move/Select/Swap 接真下令路径 + Esc取消/阵亡自收（Node断言 + 浏览器17项 + 像素A/B）"
      }
    },
    {
      "id": "1015151731804721152",
      "date": "2018-07-06",
      "text": "I change the mip level of the noise texture throughout the smoke trail. This aids the transition from crisp at the base to blurry a the tip",
      "topic": "fx",
      "status": "done",
      "where": "src/life/smoke.js · smoke.html",
      "note": "281帧全核；age×4 的 mip bias 让裸方片从基部米粒级细节退到顶端平灰，GPU 方差 13427→6826（−49.2%）；仍是经验级数，非精确 mip 号，Points 软圆不等于原片方片",
      "project": "badnorth",
      "decodedFrames": 281,
      "reviewEvidence": "artifacts/coverage/1015151731804721152-mip-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          280
        ],
        "nativeRevisits": [
          1,
          140,
          280
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "烟雾 mip 偏移与裸方片对照"
      }
    },
    {
      "id": "1015149712469524480",
      "date": "2018-07-06",
      "text": "I only sample my noise texture once per quad, but I scroll the UVs randomly forward or backward along the flow of the smoke. This further breaks up the recognizability of individual blobs and it creates some of that cool multi layered flow feeling thick smoke should have",
      "topic": "fx",
      "status": "done",
      "where": "src/life/smoke.js · smoke.html",
      "note": "451帧全核；棋盘带内相邻方片相位互不连续、方向可正可反＝逐片 UV 沿流向随机滚动，冻结 0/0/0 与滚动 122/147/122、反向 206.33 均 GPU 读回；aFlow 只是速度投影近似，非三维流体轨迹",
      "project": "badnorth",
      "decodedFrames": 451,
      "reviewEvidence": "artifacts/coverage/1015149712469524480-uvscroll-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          450
        ],
        "nativeRevisits": [
          1,
          250,
          330,
          450
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "烟雾逐片 UV 双向滚动"
      }
    },
    {
      "id": "1015142746372366336",
      "date": "2018-07-06",
      "text": "I solve the problems of z-depth and draw order by drawing the effect in 2 passes. The first pass is black, and and has a full alpha ner the base. The second pass is lighter, more transparent towards the base, and has its cutoff pulled in 1 pixel (creating the crisp outline)",
      "topic": "fx",
      "status": "done",
      "where": "src/life/smoke.js · smoke.html",
      "note": "303帧全核（4 张联系表 + 3 帧原尺寸）；原文点的五件逐件对上：两遍共享同批实例/PASS1 近底满 alpha 黑/PASS2 更浅且底更透明/cutoff 内收成硬边/多瓣鼓包。新测 smoke-two-pass-r288 PASS（粒子56·两遍各56、像素差130169、底座 13.56 vs 13.82 第一遍更暗、整帧 67.43 vs 77.80 第二遍更浅、黑影圈 193px 均值84.66 占0.08%＝窄带）；smoke-browser PASS（双网格实例逐位相同/排序/单遍开关/240上限/三场景）→ done。残差单列：羽顶存活比不可标定（片内顶团恒被上缘裁，永久降级）；上段烟色偏浅(灰紫120-150 vs 片内90-110，卡点B)；「1像素」为等效量非逐像素复刻",
      "project": "badnorth",
      "decodedFrames": 303,
      "reviewEvidence": "artifacts/coverage/1015142746372366336-review-r288.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          302
        ],
        "nativeRevisits": [
          0,
          160,
          300
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "两遍绘制（黑底满alpha + 浅色 cutoff 内收）+ 硬边轮廓 + 多瓣轮廓；不含羽顶存活比"
      }
    },
    {
      "id": "1015140880666300416",
      "date": "2018-07-06",
      "text": "Smoke effect. A full billowy base tied together by a crisp outline seamlessly transitioned to a blurry fade. The effect is probably a bit much for my current purposes, but I think it solves some interesting problems so I wanted to share it",
      "topic": "fx",
      "status": "done",
      "where": "src/life/smoke.js · src/core/smoke-order.js · smoke.html",
      "note": "631帧全核；两遍烟雾（pass0 纯黑满alpha、pass1 更浅且阈值内收露黑描边）与实现一致，back/front 各23实例排序稳定；缺卷曲团块轮廓与按火源尺寸缩放",
      "project": "badnorth",
      "decodedFrames": 631,
      "reviewEvidence": "artifacts/coverage/1015140880666300416-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          630
        ],
        "nativeRevisits": [
          1,
          300,
          610
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "烟雾两遍参数、排序与场景回归"
      }
    },
    {
      "id": "1010979395719319552",
      "date": "2018-06-24",
      "text": "A selection of the many handsome faces you might come across in @BadNorthGame",
      "topic": "fx",
      "status": "done",
      "where": "src/core/part-random.js · src/ui/game-portrait-c01.js#GAME_SLOTS · src/ui/slot-portrait.js · ui.html",
      "note": "100帧全核（sheet-00 全片 + frame-0014/0026 原尺寸）：每0.26-0.31s一张切角八边形卡，卡内四色渐变底+淡六边纹+塔影+3/4侧脸；头饰逐件对页：宽檐尖盔(三铆钉)/圆盔/护鼻盔/锁甲兜帽/布兜帽/裸发金箍/无装备；同头饰跨底色重复→底色为独立随机维。本轮补第6档 gear=circlet（片中f0026金箍，原5档无对应）；残差=手绘位图素材(卡点B)，非机制缺口",
      "project": "badnorth",
      "decodedFrames": 100,
      "reviewEvidence": "artifacts/coverage/1010979395719319552-review-r280.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          99
        ],
        "nativeRevisits": [
          14,
          26
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "头像槽表/装备六档/队色底/切角卡框"
      }
    },
    {
      "id": "1007587828992266240",
      "date": "2018-06-15",
      "text": "（帖子无文字说明）",
      "topic": "show",
      "status": "done",
      "where": "src/badnorth/battle.js · src/badnorth/battle-c02.js · src/badnorth/battle-c01.js · src/life/banner.js · index.html?scene=badnorth",
      "note": "300帧（sheet-00/02 复看）；白垩崖：小屋烧+黑烟+炭黑、屋周焦痕+余烬、两队混战、两队旗四条都在；battle-chalk-scorch-browser ALL PASS 20 项（charredVerts 221、scorched 1/decals 4/embers 44、血渍 94、fireSources 2/smokeSources 2、关档差分 62817px 覆盖屋投影点）⇒ 未腐化；读数漂移均量级内",
      "project": "badnorth",
      "decodedFrames": 300,
      "reviewEvidence": "artifacts/coverage/1007587828992266240-review-r362.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          299
        ],
        "nativeRevisits": [
          1,
          60,
          299,
          300
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "烧屋/焦痕/混战/旗四机制回归（腐化复核，src 零改动）"
      }
    },
    {
      "id": "1007587825024425984",
      "date": "2018-06-15",
      "text": "（帖子无文字说明）",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "470帧全核；玄武岩台地岛+草绿台面+拱洞透光，相机绕两圈纯展示，无单位/UI/破坏，确认与实现无关",
      "project": "badnorth",
      "decodedFrames": 470,
      "reviewEvidence": "artifacts/coverage/1007587825024425984-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          469
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "1007587821220229120",
      "date": "2018-06-15",
      "text": "（帖子无文字说明）",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "356帧全核；沙嘴+圆鼓形石塔+白屋的转台环绕展示，相机绕一圈无单位/UI，确认与实现无关",
      "project": "badnorth",
      "decodedFrames": 356,
      "reviewEvidence": "artifacts/coverage/1007587821220229120-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          355
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "1007587817021636609",
      "date": "2018-06-15",
      "text": "（帖子无文字说明）",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "259帧全核；玄武岩柱小岛+白屋的转台环绕展示，相机绕一圈无任何单位/UI，确认与实现无关",
      "project": "badnorth",
      "decodedFrames": 259,
      "reviewEvidence": "artifacts/coverage/1007587817021636609-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          258
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "1007587812462530561",
      "date": "2018-06-15",
      "text": "Proper games have waterfalls. I'm glad to report that @BadNorthGame is now a proper game.",
      "topic": "water",
      "status": "done",
      "where": "src/water/waterfall.js · src/badnorth/island.js#BN_FUSION_TERRAIN · src/badnorth/island-falls.js · index.html?scene=badnorth&waterfall=2",
      "note": "682帧全核（7 表 + f0340/f0460 原尺寸）；r406 改判据：融合地形 BN_FUSION_TERRAIN(rivers:1) 上线后默认档自带天然河道 ⇒ 默认 8 帘（6 两道两级）、旧椭圆档(?bnsoft=0) 仍 0 帘作负对照、变体档 17 帘；两测 372+13 checks PASS",
      "project": "badnorth",
      "decodedFrames": 682,
      "reviewEvidence": "artifacts/coverage/1007587812462530561-review-r406.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          681
        ],
        "nativeRevisits": [
          1,
          340,
          460,
          681
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "默认天然河道帘 + 变体落崖河 + 帘/沫几何(72/24) + 开/关屏幕差分 31224px"
      }
    },
    {
      "id": "999191760944418817",
      "date": "2018-05-23",
      "text": "Adding the option of disabling gore made me realized just how much I rely on blood for environmental storytelling. I should probably start asking some questions about what kind of person I am and what kind of art I put into this world.",
      "topic": "fx",
      "status": "done",
      "where": "src/badnorth/battle.js（gore · #draw 尸体跳过 · blood.visible）· setDebug('gore')",
      "note": "111帧全核；血迹三层（地面/崖壁流挂/崖脚）+血滴+尸体随同一开关整层消失、活人保留，红像素 26040→827→25955→803；缺原作面板样式与血在深浅底材上的色差",
      "project": "badnorth",
      "decodedFrames": 111,
      "reviewEvidence": "artifacts/coverage/999191760944418817-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          110
        ],
        "nativeRevisits": [
          0,
          10,
          26,
          45,
          90,
          110
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "血腥开关：血迹/血滴/尸体"
      }
    },
    {
      "id": "999185422403055616",
      "date": "2018-05-23",
      "text": "For my blood splatter UVs, I'm interpolating between sprite-space and skin-space using the fwidth of skin UV. This gives me a sprite-space map on the tummy (where the skin UVs are static) while the splatter on the face follows the actual motion of the head.",
      "topic": "fx",
      "status": "done",
      "where": "src/badnorth/battle.js（aSoak · installSoak 双空间 uSoakSpace/uSoakPivot · uSoakDebug 棋盘格 · u.headYaw/headRoll/headLag 头局部姿态 · gore→aSoak/发红归零）· tests/blood-spaces-gore.mjs",
      "note": "229帧全核+本轮残差补全：双空间血斑已落——躯干=单位空间（sprite-space 对应物，图案钉在躯干框架），头/盾=部件空间（position−uSoakPivot 局部坐标=skin-space 对应物，斑纹跟部件实际姿态走）；u.headYaw/u.headRoll 给头独立局部姿态（view.headLag opt-in：僵直期间头滞后身体，「splatter follows the actual motion of the head」闭环）；uSoakDebug=1 棋盘格调试层=0096 分界（躯干蓝棋盘/部件红白棋盘，?soakChecker=1 或 setSoakDebug）；补高频碎斑层（原片是细碎溅点不是整面色块）；gore 补漏：体表浸血+整体发红随同一开关归零（原只关地面血/血滴/尸体）；Node 验收 tests/blood-spaces-gore.mjs（双空间 uniform/头姿态分离且平移列不变/gore 往返/棋盘格翻转/hp 边界/确定性）；头/盾斑纹域换坐标系后像素量未在浏览器端复测；【卡点·C，永久】斑与调色板斑的辨识度、细碎溅点的像素级标定需原作精灵贴图+皮肤 UV 素材，需新证据再立项",
      "project": "badnorth",
      "decodedFrames": 229,
      "reviewEvidence": "artifacts/coverage/999185422403055616-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          228
        ],
        "nativeRevisits": [
          35,
          96
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "血迹跟随（头/身/盾部件空间）+ 双空间分界棋盘格 + gore 全关体表归零"
      }
    },
    {
      "id": "995043346778415104",
      "date": "2018-05-11",
      "text": "The pathfinding in some levels does get a bit convoluted",
      "topic": "fx",
      "status": "done",
      "where": "src/core/route-preview.js · src/badnorth/battle-c01.js#route/#routeStep · index.html?c01=routePreview",
      "note": "386帧全核（4张联系表+0035/0075/0150原尺寸）；路线预览在主战场跑通：等弧长点串126点(p50 0.1199)、落崖弧2=跨层跳数2、圆角26、埋点0(直线连点7/143)、走完前常驻(2.5-4.5s pathT≥1.18)、走过逐段消(126→4单调)、像素A/B 5880px噪声0回位0；旧note两条「未接主管线/仍是一次性点串」核实为过期账，真缺口是landArcs的land(0.55)在真实一格0.42-0.47宽上必然越界→弧整段被放弃(arcs=0、6点埋崖)，已改为按剩余段收边",
      "project": "badnorth",
      "decodedFrames": 386,
      "reviewEvidence": "artifacts/coverage/995043346778415104-review-r175.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          385
        ],
        "nativeRevisits": [
          1,
          35,
          150,
          385
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "移动路线预览（落崖弧/圆角/不埋点/常驻裁切）"
      }
    },
    {
      "id": "995034777756536833",
      "date": "2018-05-11",
      "text": "（帖子无文字说明）",
      "topic": "show",
      "status": "done",
      "where": "src/badnorth/battle-c03.js#ensureHud/arm/castPlunge/plungeProbe · src/ui/scene-capability-panel.js · index.html?scene=badnorth&plunge=1",
      "note": "564帧全核（r373：6张联系表全看 + frame-0010/0150/0205/0490 原尺寸）；片内机制=指挥官跃击 + 三键HUD形制（名牌挂键上方带指针/亮键白黄高亮环/冷却弧）+ 无目标时顶部黑条 No valid targets + 落地白色冲击环与范围伤害；f0200-0219 是唯一一段能力条完整入画（其余时段底部裁切边缘无钮）。r373 复跑 tests/ability-bar-plunge-browser.cjs 31项PASS（钮径5.18%画幅、tagBottom664<svgTop670 同x、真mouse.click plunges=1 cooldown=9.283/10、冷却弧9.2833/6.7833/4.2833 与169.6(1-cd/10)差<0.05、关档差分6865px全在底部条带、噪声0）；与r195逐项一致。美术差：钮径比片内小1.8个点、图标近似、片内另两键为灰占位",
      "project": "badnorth",
      "decodedFrames": 564,
      "reviewEvidence": "artifacts/coverage/995034777756536833-review-r373.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          563
        ],
        "nativeRevisits": [
          1,
          150,
          205,
          490
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "跃击技能 + 三键能力条形制 + 无目标黑条 + 冷却弧 + 落地白环"
      }
    },
    {
      "id": "987267068495003648",
      "date": "2018-04-20",
      "text": "Using inspector expressions, I can live tweak the cost function of my projectile trajectory lookup tables. Very handy.",
      "topic": "fx",
      "status": "done",
      "where": "src/core/ballistic-table.js · src/badnorth/battle.js · ballistics.html",
      "note": "678帧全核（sheet00-06 + 原尺寸/4× 裁切 f0000/0126/0230/0450/0500/0550/0600/0650/0677）；片内 Cost 是 minDist+time±impactY 两段（f0500 减号→f0550 加号），本仓白名单原先没有 impactY → 片内原式不可复现，本轮补 impactY 并接 rank/lookup/candidates + 页面两预设；仍缺场景内拖拽 gizmo 与片内 drag2/g9.8/speed2-12 参数档",
      "project": "badnorth",
      "decodedFrames": 678,
      "reviewEvidence": "artifacts/coverage/ballistic-table-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          677
        ],
        "nativeRevisits": [
          1,
          126,
          230,
          450,
          500,
          550,
          600,
          650,
          677
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "表达式代价/有效性 + 候选扇排序（impactY 新参数），实际 Battle 双网格发射回归"
      }
    },
    {
      "id": "984813819280191488",
      "date": "2018-04-13",
      "text": "Blood soaking as a health indicator for the big fellas and a proper stun state for the little ones",
      "topic": "fx",
      "status": "done",
      "where": "src/badnorth/battle.js（installSoak/aSoak/#bleed/poolGrow/mStun · gore→aSoak 归零）· src/core/combat-profile.js（damageCombatUnit soak=1−hp/max）· src/core/combat-state.js · battle-c01 bloodStack/bloodAge · tests/blood-spaces-gore.mjs",
      "note": "934帧全核（10张联系表全看）；浸血自下而上/阵亡僵直留地成立；hp→体表浸血映射锁死 damageCombatUnit：soak=1−hp/max（Node 验收 tests/blood-spaces-gore.mjs：边界 0/1、阵亡 0.9、确定性、命中不伤走位）；「堆厚变暗」复查：机制已存在——c01.bloodStack（opt-in，重叠计数+逐实例压暗+bloodAge 老化，stats.stacked/maxStack 复验通过，默认关）；原片第2次复证同点位反复死亡仍测不出变深变大 → 标定值来源不足【卡点·C，永久】需新证据再立项，机制侧已齐",
      "project": "badnorth",
      "decodedFrames": 934,
      "reviewEvidence": "artifacts/coverage/984813819280191488-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          933
        ],
        "nativeRevisits": [
          1,
          420,
          660
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "浸血血量指示 + 僵直留地 + 堆厚变暗（c01 opt-in 复验）"
      }
    },
    {
      "id": "984703192465330176",
      "date": "2018-04-13",
      "text": "（帖子无文字说明）",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "163帧全核；8人举蓝圆盾围成一圈+三叉尾绿旗，5.2s里只有相机约20°视差平移，旗帆/盾/阵型已在 banner.js 与 battle.js，属美术展示片",
      "project": "badnorth",
      "decodedFrames": 163,
      "reviewEvidence": "artifacts/coverage/984703192465330176-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          162
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "978211952504852480",
      "date": "2018-03-26",
      "text": "Pro tip: use fwidth, ddx and ddy to create crisp, pixel perfect, zoom independent, antialiased lines with your shaders. https:// computergraphics.stackexchange.com/questions/61/w hat-is-fwidth-and-how-does-it-work …",
      "topic": "texture",
      "status": "done",
      "where": "src/world/island-snapshot.js · snapshot.html · textures.html",
      "note": "339帧全核（4表全看+2张原尺寸）；一次连续推近再拉远，0160-0178 贴脸帧只剩粉墙与白带、无描边也无加粗色块，0338 拉回后轮廓/屋脊细线仍清楚⇒放大16倍量级描边不膨胀，间接支持线宽与缩放无关；岛缘淡青晕带本仓未做；读数漂移如实记：mixed 24279顶点/2077像素/版本678，quad 39600/2146/835（旧记12114/1493/354，World换地形生成器所致）",
      "project": "badnorth",
      "decodedFrames": 339,
      "reviewEvidence": "artifacts/coverage/978211952504852480-review-r404.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          338
        ],
        "nativeRevisits": [
          170,
          338
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "真实 World 64² 捕获 + fwidth alpha 轮廓（128/256/512 过渡像素 1056→154 / 4060→1372 / 15256→2828）+ 状态恢复"
      }
    },
    {
      "id": "978195201901711360",
      "date": "2018-03-26",
      "text": "Some of it will have to wait for some later project",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "55帧全核；战象+红盾步兵的立姿/倒姿两套贴片，固定机位无运镜、无UI无调试线框，确认与原版实现无关",
      "project": "badnorth",
      "decodedFrames": 55,
      "reviewEvidence": "artifacts/coverage/978195201901711360-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          54
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "978194866520944641",
      "date": "2018-03-26",
      "text": "Some of it looks very similar",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "31帧全核；Bad North 三支小队方阵+红旗在土黄地面列队，几乎静止，原文只是感慨；列队/旗已在 battle.js，无新技术线索",
      "project": "badnorth",
      "decodedFrames": 31,
      "reviewEvidence": "artifacts/coverage/978194866520944641-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          30
        ],
        "nativeRevisits": [
          30
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "974579499802202113",
      "date": "2018-03-16",
      "text": "For a given position, Barycentric Coordinates can be calculated with 1 subtraction and 1 dot product (if you've precalculated some nice vectors in the triangle)",
      "topic": "grid",
      "status": "done",
      "where": "src/core/spatial.js#baryPrep3 · src/world/bary-gizmo.js · bary-gizmo.html · tests/bary-gizmo-3d-browser.cjs",
      "note": "815帧全核（9张联系表+原尺寸0445）；同一套教学gizmo另一种时长：灰模三角网+白球RGB箭头+白边查询三角，球在面内外来回、被抬到离平面很高的位置（0445 球高悬、白竖线连到面上投影点），相机缓慢绕行；全片无文字无UI无非相关物体。机制=预算对偶向量后 1 次减法+每坐标 1 次点积（任意朝向平面，面外点得投影权重+有符号离面距离），本仓 spatial.js#baryPrep3 正是这条路（ops{sub:1,dotPerWeight:1}、normal、distance、退化flag），baryCramer3 只作对账。与孪生片 974564862729838592 共用 bary-gizmo.js/.html 一套实现，本轮一并补齐真指针拖拽与运行验收（tests/bary-gizmo-3d-browser.cjs 27/27，像素A/B 2969px 噪声0，0 console error）",
      "project": "badnorth",
      "decodedFrames": 815,
      "reviewEvidence": "artifacts/coverage/974579499802202113-review-r128.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          814
        ],
        "nativeRevisits": [
          0,
          445,
          814
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "3D 重心成本口径（1减+每坐标1点积）+ 离面高度/投影 + 运行验收"
      }
    },
    {
      "id": "974564862729838592",
      "date": "2018-03-16",
      "text": "I'm making some pedagogical gizmos for my GDC microtalk, like this illustration of Barycentric Coordinates. Gizmos > powerpoints.",
      "topic": "grid",
      "status": "done",
      "where": "src/core/spatial.js#baryPrep3 · src/world/bary-gizmo.js · bary-gizmo.html · tests/bary-gizmo-3d-browser.cjs",
      "note": "478帧全核（5张联系表+原尺寸0060/0200/0330）；灰模三角网上一个白球带RGB轴箭头，光标压在球上真拖拽：球可在三角面内拖动、可越出三角形露出负权重、可抬离平面，投影点到三顶点红绿蓝连线、顶点球径∝权重，三角形可拉窄张开。本轮把 3D gizmo 补全并出运行验收：bary-gizmo.js 加 attach()真指针拖拽（抓球改u/v、抓第三顶点改spread、Shift+拖球沿法线抬h，轴向用射线-轴线最近点）、params/state/triArea/dragStats 台账、三角边改细盒加粗、选格按周边空旷度；bary-gizmo.html 补背景三角网/机位钉住/hud=0/启动竞态。新测 tests/bary-gizmo-3d-browser.cjs 27/27：Σw=1(1.1e-16)、Cramer差1.1e-16、|P-面|=h、拖球落点u=0.72v=0.14、拖出后inside=false w=[0.87,-0.22,0.35]、spread1→1.4面积比1.39996线性、Shift抬升h+>0.1、像素A/B 2969px噪声0、0 console error",
      "project": "badnorth",
      "decodedFrames": 478,
      "reviewEvidence": "artifacts/coverage/974564862729838592-review-r128.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          477
        ],
        "nativeRevisits": [
          1,
          220,
          477
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "任意朝向平面 3D 重心（面内/面外/离面高度）+ 真指针拖拽 + 像素A/B"
      }
    },
    {
      "id": "974325184525201409",
      "date": "2018-03-15",
      "text": "We were having strange crashes when using Unity's Physics.OverlapBox. We solved it (hopefully) by making our own box-box test in two incredibly stressful hours. Behold, our beautiful viking raid planner:",
      "topic": "fx",
      "status": "done",
      "where": "src/core/obb.js · src/badnorth/landing-plan.js · src/badnorth/battle-c01.js#raidBoxes · index.html?scene=badnorth&c01=raidBoxes · tests/raid-boxes-c01-browser.cjs",
      "note": "504帧全核（r373：6张联系表全看 + frame-0250 原尺寸）；片内=编辑器俯视里的一圈短泊位盒 + 每泊位一条同色长车道盒，7-8个色族、被拒的压暗，全片无船无文字（无船 ⇒ 动态避让不记缺口）；f0000-0059 是唯一无盒段，f0060 起逐条长出。r373 复跑 tests/raid-boxes-c01-browser.cjs EXIT 0（quad 64泊位/192车道/30长盒/ok96/rejected96/顶点5424==expect/调色108/相交0；mixed 58/174/37/113/61/5160==5160/119/0；开档可见关档不可见，断言 lanes=berths×3、ok+rejected=lanes、verts=(boats×2+lanes+laneBoxes)×24 全过）。漂移如实记（口径220/223）：quad ok 114→96、长盒39→30、顶点5640→5424（=9×24，与长盒-9精确对上）、调色126→108；mixed 顶点5160与长盒37一位没动 ⇒ 世界重建后泊位供给变了，机制未漂。形制差：编辑器俯视 vs 游戏相机、raid层depthTest:false会透出、调色按泊位哈希非原色",
      "project": "badnorth",
      "decodedFrames": 504,
      "reviewEvidence": "artifacts/coverage/974325184525201409-review-r373.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          503
        ],
        "nativeRevisits": [
          250
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "泊位×车道角档候选盒 + 首选长车道盒 + 按泊位分色 + 被拒压暗 + 关档不可见"
      },
      "supplementaryReviewEvidence": "artifacts/coverage/landing-plan-review.md"
    },
    {
      "id": "972829402873716737",
      "date": "2018-03-11",
      "text": "If you're heading to GDC, come see my microtalk about the triangular flow fields we use for pathfinding and combat http:// schedule.gdconf.com/session/tech-t oolbox/854263 …",
      "topic": "fx",
      "status": "done",
      "where": "src/badnorth/battle.js#drawFlow · index.html?scene=badnorth",
      "note": "537帧全核（sheet-00..05 + f0300/f0090/f0205 原尺寸与 4×/8×/12×）；白亮栅格根因查明两处：① flowLines 顶点色按 sRGB 写却被 three 当线性色 → 粉彩抬成近白（改 kLin 转线性，chroma p95=95）② 白格网 flowGrid 默认关、拆成 view.flowGridOn（?flowgrid=1），另把压暗层改复用主几何消除逐格缝隙。片内 537 帧无白格网、地面暗灰紫、粉彩三色折线，逐项对上；测试 flow-grid-default-browser PASS A–F、回归 flow-contrast/flow-color/r62-flow-debug/flow-tri-grid/c02-bn-fx-b 全绿",
      "project": "badnorth",
      "decodedFrames": 537,
      "reviewEvidence": "artifacts/coverage/972829402873716737-review-r297.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          536
        ],
        "nativeRevisits": [
          40,
          300,
          536
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "流场调试默认档：无白格网 + 粉彩线 + 压暗岛体；?flowgrid=1 对照"
      }
    },
    {
      "id": "969860566322958336",
      "date": "2018-03-03",
      "text": "My unit sprites have 1 direction, so they need to be directionally ambiguous. They are mostly symmetrical and avoid features that feel jarring when they flip. Would these sword tips be axe heads, you would notice at a glance that they are pointing in two distinct directions",
      "topic": "fx",
      "status": "done",
      "where": "src/core/sprite-ambiguity.js · src/life/unit-sprites.js · src/badnorth/battle.js · sprites.html",
      "note": "308帧全核（4张联系表+4张4×裁切）；判实：单方向贴片靠左右镜像表朝向，同屏既有剑在左也有剑在右、除镜像外完全一致，无翻转即违和的细节；实测48px 剑尖 IoU0.719/flipDiff0.185/skew0.062，斧刃0.616/0.287/0.135（最差，镜像后一眼两朝向）与原文判断一致；缺：指标非标定违和度、无逐单位UV血斑、战斗场景第0波无守军看不到成队精灵",
      "project": "badnorth",
      "decodedFrames": 308,
      "reviewEvidence": "artifacts/coverage/969860566322958336-review.md",
      "supplementaryReviewEvidence": "artifacts/coverage/ballistic-table-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          307
        ],
        "nativeRevisits": [
          0,
          100,
          200,
          300
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "单方向精灵镜像与方向歧义度量（剑/斧/矛三变体）"
      }
    },
    {
      "id": "959752525867036672",
      "date": "2018-02-03",
      "text": "A great unexpected joy in this project has been writing my own navmesh. It's an oddly relaxing job full of small and approachable math-puzzles. Here you see some pulsating vertex cells; a dual to the triangular grid and a suitable place to start with foliage placement.",
      "topic": "grid",
      "status": "done",
      "where": "src/core/vertex-dual.js → src/world/vertex-dual-overlay.js · gridpatch.html?grid=quad",
      "note": "31帧全核（sheet-00 全 31 格 + 原尺寸 0000/0020）；片内是三级台地小岛上对偶格白线按余弦脉动，全片只有白线亮度在变（亮2154↔暗3153、峰谷比1.206、周期1.296s）；grid.js 近期 690 行改动全在 buildMixedGrid/stitchPatchSeams，本片走 buildQuadGrid，dual-pulse 三支全 PASS（geoRatio/clipRatio 均 1.206）⇒ 未腐化；仍缺原作格中心规则与全局植被落点",
      "project": "badnorth",
      "decodedFrames": 31,
      "reviewEvidence": "artifacts/coverage/959752525867036672-review-r360.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          30
        ],
        "nativeRevisits": [
          0,
          10,
          20,
          30
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "顶点对偶脉动 + 候选点；不含全局植被/导航替换"
      }
    },
    {
      "id": "959530111187013632",
      "date": "2018-02-02",
      "text": "I've been tweaking the foliage system today. It now supports multiple grass types per level.",
      "topic": "life",
      "status": "done",
      "where": "src/life/vegetation.js#refresh/addClump（max.tufts 9200 + 计划表抽稀）· src/world/view.js（?tuftMax=）· level-flora.html · tests/level-flora-browser.cjs / tuft-cap-uniformity-r387-browser.cjs",
      "note": "203帧全核（3张联系表本轮全看+原尺寸）：0000-0108绿台地三种草型（球丛/细秆/点花）分层撒点，0109硬切雨天守岛、0110-0202保持、0200-0202三帧一致。r386抓的 max.tufts=5000 砍尾缺口本轮收口：addClump改计划表+收尾统一写实例（RNG序不变，不触顶逐字节一致）、溢出改 i·stride等距抽稀、上限抬到9200（量测草层一帧0.07→0.08ms无可测代价，单实例84B）、stats增tuftDemand/Drawn/Stride/Dropped、level-flora-browser补三条密度断言。quad 8263/8263丢0、mixed 6059/6059丢0；新测 tuft-cap-uniformity-r387 15项PASS（cap1000溢出档tail-head 2.17、16/16箱非空）。余美术标定（四级以上重复色组/雨景天气）属C",
      "project": "badnorth",
      "decodedFrames": 203,
      "reviewEvidence": "artifacts/coverage/959530111187013632-review-r387.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          202
        ],
        "nativeRevisits": [
          0,
          109,
          202
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "地被丛实例预算：需求/实画/抽稀比、空间均匀性、像素覆盖；不含美术色组与雨景天气"
      }
    },
    {
      "id": "958410200146497537",
      "date": "2018-01-30",
      "text": "The approach is versatile enough that I can use it for the ingame banners too",
      "topic": "fx",
      "status": "done",
      "where": "src/core/banner.js#bakeBanner(cornerMarks/edgeInk) · banners.html · src/badnorth/battle.js#flag",
      "note": "54帧全核（sheet-00 54格全看 + 原尺寸 f0000/f0012）；补旗面形制两件：四角圈方标记（左上/右下空心圆环、右上/左下实心方块，8×8px 于 289px 旗面）+ 可标定描边像素宽 edgeInk 1–4px；bakeBanner 新增 cornerMarks/edgeInk 与 outline/marks 读数，battle.js 默认开 ?marks=0 关档做 A/B，banners.html 按 ?marks=/?edge= 出档；画廊 48/48 面带标记、四角白像素 0→142、白增量==marks、描边 688→1958、默认关档与 r400 逐位相同。C 定案不排期：片内徽记远超本仓 8 种（编织结/雪花/波浪/鱼/鸢尾无对应）、旗底织物纹理为纯色",
      "project": "badnorth",
      "decodedFrames": 54,
      "reviewEvidence": "artifacts/coverage/958410200146497537-review-r416.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          53
        ],
        "nativeRevisits": [
          0,
          12,
          40
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "四角圈方标记 + 描边像素宽（逻辑+画廊像素）"
      }
    },
    {
      "id": "958371606350454784",
      "date": "2018-01-30",
      "text": "The beginnings of a portrait generator. It currently runs on 5 examples (all male and with a similar hierarchy) but it's content agnostic and should support a diverse set of inputs.",
      "topic": "fx",
      "status": "done",
      "where": "src/core/part-random.js · src/ui/slot-portrait.js · ui.html?t=face&portrait=slots",
      "note": "88帧全核（sheet-00 一页 9×10 + 0000/0087 原尺寸）；同构图蓝底单人像硬切，脸形/发型/眉/眼/鼻/嘴/雀斑逐帧换、无UI无运镜。旧note「完整spec/数据接口/剪影IoU仍缺」= 过期账（第53次同型）：part-random.js 的 PORTRAIT_SLOTS/sampleSlots/portraitSilhouette/silhouetteDiversity/partSeed 与 slot-portrait.js 共用几何全在，ui.html?portrait=slots 早把 canvasMaskIoU 打在页上，缺的只是运行断言。本轮零改码，补纯逻辑+运行两支测试：24张剪影差异 0.269（均IoU 0.731）、画布剪影vs掩码 IoU 0.994、8张spec与partSeed重算逐字段一致、同seed两次截图逐字节相同（63170B）、换seed整屏变、窄屏390列数4→3 id序列0,1,2,4,5,6身份不变、画布350px不溢出、0 console error",
      "project": "badnorth",
      "decodedFrames": 88,
      "reviewEvidence": "artifacts/coverage/958371606350454784-review-r177.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          87
        ],
        "nativeRevisits": [
          1,
          44,
          88
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "槽位表 spec 数据接口 + 剪影 IoU + 画布身份（宽/窄屏）"
      }
    },
    {
      "id": "946660607008403456",
      "date": "2017-12-29",
      "text": "While @rtm223 is away on holiday I'm taking some time to focus on the important things, like making blood, corpses and arrows stick to boats and adding pretty little flowers",
      "topic": "fx",
      "status": "done",
      "where": "src/badnorth/battle-c01.js#buildFlowers/flowerProbe · src/badnorth/battle.js#bleed(deckPool/corpseAnchor/箭attach) · index.html?scene=badnorth（?c01=-shoreFlowers 关档）",
      "note": "440帧（sheet-00/02/04 复看 + 0150/0430 4×裁切）；船底血池/尸体贴船/箭贴船/岸上米白花簇四条都在；battle-c01-shore-flowers-browser 18 项 PASS（花 20 簇110朵、差分 520px 全落花点、roll Δ0.0322 贴附误差0、血池 24 段 opacity .327 sx .483）⇒ battle.js 32.8h 前改动未破坏本片机制",
      "project": "badnorth",
      "decodedFrames": 440,
      "reviewEvidence": "artifacts/coverage/946660607008403456-review-r362.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          439
        ],
        "nativeRevisits": [
          1,
          150,
          430,
          440
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "船血池/尸体贴船/箭贴船/岸花四机制回归（腐化复核，src 零改动）"
      }
    },
    {
      "id": "943230624369868800",
      "date": "2017-12-19",
      "text": "And yeah, obviously the snow flakes are affected by the wind system and thus flow around the island",
      "topic": "terrain",
      "status": "done",
      "where": "src/life/atmosphere.js · src/core/wind-flow.js#particleContactAlpha · src/world/view.js#uSnow",
      "note": "318帧全核（4表全看+f0150原尺寸：远小近大雪点、雪只压朝上面、立面保持粉色）；snow-windaround-browser PASS（near0.2368<mid0.3657<high0.5523、内0.5054>外0.4262、cv0.189、inSolidNow0、along−0.774、PIX ratioMin5.19噪声38）。漂移如实记（near0.2433→0.2368/inner0.4862→0.5054/whiteSky255337→258354，粒子重抽量级）。残差：雪帽为贴面密度档非实体厚檐、粒子基数比片内稀（美术不计机制缺口）",
      "project": "badnorth",
      "decodedFrames": 318,
      "reviewEvidence": "artifacts/coverage/943230624369868800-review-r396.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          317
        ],
        "nativeRevisits": [
          150
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "雪的绕岛分流/逐粒尺寸/接触alpha/只积朝上面"
      }
    },
    {
      "id": "943230620242796544",
      "date": "2017-12-19",
      "text": "I'm heading north for a few days to see the folks. In the meantime, here's some seasonally relevant hype material for @BadNorthGame :",
      "topic": "show",
      "status": "done",
      "where": "src/badnorth/theme.js#winter/frostVegetation · src/life/atmosphere.js（雪+uSnow）· src/badnorth/battle.js（长船/近战/血/烧屋）· src/life/smoke.js · index.html?scene=badnorth · tests/winter-battle-combo-browser.cjs",
      "note": "306帧全核（sheet-00/01/02/03 四张本轮全看 + 原生 0250）；0–209 安静雪岛、f0210 硬切满船围岸/蓝旗/血迹/黑烟烧屋，与 r56 判定一致（剪辑切换，不是积雪增长）。腐化复核（rot drift 89.9，battle.js 33.4h 前改 +106 行）：tests/winter-battle-combo-browser.cjs 17 项全过 —— t=81.1 第4波、船 2/靠岸 1、岸上维京 12+船上 12、守军 18、旗 3、血迹 600/24 杀、失守屋 2/烟源 4/烟卡 211、火光开、挂霜 5/5→#a7adb5、雪差分 163358px、噪声 0、回位 0、血像素 5735、烟柱带中位 119（冬空 199）；c03-battle.mjs PASS。读数较旧账（t=55.1/第3波、血 221、烟 2/110、雪 166700）随波次后移单调变化，机制未漂。仍缺（美术差）：摆拍构图不等价、草丛未变白、几何厚雪帽记 943230624369868800。",
      "project": "badnorth",
      "decodedFrames": 306,
      "reviewEvidence": "artifacts/coverage/943230620242796544-review-r363.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          305
        ],
        "nativeRevisits": [
          0,
          150,
          210,
          250,
          305
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "冬景主题+挂霜植被+飘雪 与 ≥2长船/守军旗帜/血迹/黑烟 同屏组合（真实机制驱动，冻结帧 17 项像素验收）"
      }
    },
    {
      "id": "938422757288792064",
      "date": "2017-12-06",
      "text": "I'm extra happy with how the grouping turned out. It's a sort of cellular automaton where nodes get eaten by the neighbor group to which they are most connected. Here's a slowmo to illustrate:",
      "topic": "fx",
      "status": "done",
      "where": "src/core/region-groups.js · src/campaign/campaign.js · campaign.html 第4步",
      "note": "450帧全核（5联系表+3原尺寸）；整组合并→加权边界转移→断开分量保留→真共边适配→历史回放全在位，12次换图与滑杆末态运行验收通过；机制缺口0，仅形制差（片内白菱形起终点/菱形节点 vs 本仓青红圆点+圆环），属美术标定C类不排期",
      "project": "badnorth",
      "decodedFrames": 450,
      "reviewEvidence": "artifacts/coverage/938422757288792064-review-r405.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          449
        ],
        "nativeRevisits": [
          0,
          39,
          139,
          141,
          240,
          312,
          449
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "连通分组（整组合并+加权节点转移）/ 岛屿散开 / 组框诊断 · 12次换图 + 历史滑杆首中末"
      }
    },
    {
      "id": "938405900573986816",
      "date": "2017-12-06",
      "text": "A more legible peek at the campaign generation for @BadNorthGame . Islands get spread apart and divided into regions.",
      "topic": "terrain",
      "status": "done",
      "where": "src/core/region-groups.js · src/campaign/campaign.js · campaign.html 第4步/第5步",
      "note": "323帧全核（4联系表+3原尺寸）；9段布局硬切点与时间戳跳变一一对应，岛屿散开+按连通分区+起终点+组框诊断均在位，12次换图运行验收通过；机制缺口0，仅形制差（白菱形起终点/菱形节点 vs 青红圆点+圆环），属美术标定C类不排期",
      "project": "badnorth",
      "decodedFrames": 323,
      "reviewEvidence": "artifacts/coverage/938405900573986816-review-r405.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          322
        ],
        "nativeRevisits": [
          0,
          37,
          72,
          107,
          142,
          171,
          207,
          236,
          274,
          322
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "岛屿散开 + 按连通分区 + 组框诊断 · 9段布局 12次换图 + 滑杆首中末"
      }
    },
    {
      "id": "938395867215728640",
      "date": "2017-12-06",
      "text": "Node graph programming is by far the most delightful programming",
      "topic": "grid",
      "status": "ref",
      "where": "",
      "note": "288帧全核；1024×128 超宽条节点图编辑器全景：菱形节点+彩色分组框+细直线，无求值/编辑过程；同族机制已在 node-graph-runtime.js 落地，分组容器属 UI 未做",
      "project": "badnorth",
      "decodedFrames": 288,
      "reviewEvidence": "artifacts/coverage/938395867215728640-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          287
        ],
        "nativeRevisits": [
          140
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "931196707236392960",
      "date": "2017-11-16",
      "text": "My generated levels all keep a virtual voxel space. It is used for light baking, soft normals, various 3D textures, simplified collision, wind simulation etc.",
      "topic": "light",
      "status": "done",
      "where": "src/core/world.js · src/core/world-probes.js · src/life/atmosphere.js · flow.html",
      "note": "223帧全核（3张联系表+原尺寸0107）；World占用/支撑/梯度探针与Atmosphere逐层真实solid风通洞1.0000对封洞0.9185；片中体素梯度软化网格法线并约束硬边仍未迁移",
      "project": "badnorth",
      "decodedFrames": 223,
      "reviewEvidence": "artifacts/coverage/world-probes-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          222
        ],
        "nativeRevisits": [
          0,
          107,
          222
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "共享World占用探针与洞内风场（梯度仅诊断）"
      }
    },
    {
      "id": "929417420921556993",
      "date": "2017-11-11",
      "text": "Fun fact: I generate smooth normals for all my meshes and use a blend between smooth and hard normals in the final lighting",
      "topic": "light",
      "status": "done",
      "where": "src/world/view.js（uNormMix 0.8 + normal_fragment_begin 后 mix 硬法线）· normals-blend 三档离屏对比",
      "note": "256帧全核（3张联系表+原尺寸0200）：俯视微缩岛匀速环行 40–50°，岩柱折角是硬边、面内是连续渐变，片内无对照无字幕 ⇒ 比例不可反推。代码 view.js:236 uNormMix=0.8 + view.js:278 屏幕空间导数求硬法线再 mix，与原文逐字同法；本轮复跑三档：跃变 64925/64284/64266、硬 vs 平滑差 32513px、0.8 落平滑侧（diffBlendSmooth 7270 < diffBlendHard 27755），与历史读数逐项一致，r370/r372 未碰主网格 onBeforeCompile ⇒ 未腐化。取证上限：混合比例 0.8 无画面依据",
      "project": "badnorth",
      "decodedFrames": 256,
      "reviewEvidence": "artifacts/coverage/929417420921556993-review-r375.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          255
        ],
        "nativeRevisits": [
          200
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "软硬法线混合三档可分性 + 0.8 落平滑侧（代码+像素）"
      }
    },
    {
      "id": "926903893866541057",
      "date": "2017-11-04",
      "text": "Here is what my wind vectors look like. They can be used by all kinds of systems, including shaders",
      "topic": "fx",
      "status": "done",
      "where": "src/life/atmosphere.js#uniformWind/windStats · src/world/view.js setDebug('winduniform') · src/world/app.js ?snow/?winduniform · tests/wind-uniform-snow-browser.cjs",
      "note": "516帧全核（sheet-00~05 全看）；片内只有一条机制=全域统一向量场驱动粒子、场不对地形建筑做局部扰动、粒子穿建筑不遮挡（低机位 0230–0299 柱子直接压在楼前）；原作口径档 uniformWind + ?snow=1&winduniform=1 复跑 PASS：方向离散 默认档 max 87.967° vs 原作档 0、速度比 1.000、雪在实心内 0 vs 57、穿建筑一步位移 0.017 vs 9.814、雪像素 902/690、噪声 0、开合差分 1832；与 r261 判据逐项一位没动，仅像素计数随世界重建漂移（923/735→902/690、10558→1832）。差额不计：雪迹长度/间距/密度未给参数",
      "project": "badnorth",
      "decodedFrames": 516,
      "reviewEvidence": "artifacts/coverage/926903893866541057-review-r389.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          515
        ],
        "nativeRevisits": [
          1,
          230,
          515
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "原作口径档：均匀风场 + 粒子穿建筑不遮挡（index.html?scene=town&snow=1&winduniform=1）"
      }
    },
    {
      "id": "926890207298899969",
      "date": "2017-11-04",
      "text": "Not really. I build a custom mesh for the flag using a bezier curve along virtual wind particles",
      "topic": "life",
      "status": "done",
      "where": "src/world/clay-water.js · src/world/view.js case 'clay'",
      "note": "389帧/4表全看；白模档4段(0020–0030/0104–0116/0196–0205/0277–0287)；白模水面sat .131–.158 vs 彩色 .149–.177 ⇒ 只收24%不是刷灰，r417「海天仍彩色」为误记；新增clay-water.js；运行时验?:clay=1 四色sat比 .779–.796、关档逐位还原",
      "project": "badnorth",
      "decodedFrames": 389,
      "reviewEvidence": "artifacts/coverage/926890207298899969-review-r419.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          388
        ],
        "nativeRevisits": [
          1,
          104,
          199,
          389
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "四色收彩 + 关档可逆 + 真实app运行时"
      }
    },
    {
      "id": "926834721392340992",
      "date": "2017-11-04",
      "text": "The banners where due for a makeover. I built a wind system to get them flapping just right",
      "topic": "fx",
      "status": "partial",
      "where": "src/core/banner.js#bannerTailProfile · src/badnorth/battle.js#flagTail/setBannerCutTails · index.html?scene=badnorth&cuttails=0",
      "note": "776帧全核（8表+4×全景+薄荷12×/红旗14×裁切）；f0760 定案：三面团旗自由端是硬边直切（竖直白边不断、下缘直边、直角），已把队伍旗尾改成 straight（默认开，?cuttails=0 可回旧三型），新增 bannerTailProfile 读数（直切 endShare 1/notch 0 vs fork .801 triples .712 swallow .547）；仍缺：hoist 靠杆亮带在 420² 源帧读不出（旗布20px、渐变3-4px），属推测实现",
      "project": "badnorth",
      "decodedFrames": 776,
      "reviewEvidence": "artifacts/coverage/926834721392340992-review-r418.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          775
        ],
        "nativeRevisits": [
          760
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "旗尾硬边直切 + 开关可逆 + 画廊目视"
      }
    },
    {
      "id": "917405214638006273",
      "date": "2017-10-09",
      "text": "A somewhat major breakthrough in my procedural generation: a heuristic for deliberately generating navigable levels",
      "topic": "grid",
      "status": "done",
      "where": "src/badnorth/island.js#第3步+第5步终检 · src/world/navgraph.js · src/world/navlayer.js · nav-walk.html",
      "note": "834帧全核（9表全看，f0000-f0833）；每级台面与坡道都铺可走点、拱洞内点串不断、全片无空台面无悬空点；基线重核未漂：nav-walk 729可走格/1368边(跨台阶704)、削台601、stuck 0、洞穴岛 quad 2条穿山隧道 through2 / mixed 1条 through0；src 零改动",
      "project": "badnorth",
      "decodedFrames": 834,
      "reviewEvidence": "artifacts/coverage/917405214638006273-review-r418.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          833
        ],
        "nativeRevisits": [
          1,
          300,
          650,
          833
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "可走点阵覆盖每层台地/坡道/拱洞 + 削台终检"
      }
    },
    {
      "id": "913407568730615808",
      "date": "2017-09-28",
      "text": "Ok, I'm proud of this one. Can any of you brainy nerds figure out what we're looking at here?",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "464帧全核；彩色线框长方体绕岛径向排布+地面白圈，是作者调试可视化但原文故意不说明编码哪个量，画面无法唯一确定，不落地",
      "project": "badnorth",
      "decodedFrames": 464,
      "reviewEvidence": "artifacts/coverage/913407568730615808-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          463
        ],
        "nativeRevisits": [
          1,
          230
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现（编码量未定）"
      }
    },
    {
      "id": "912691357440978945",
      "date": "2017-09-26",
      "text": "Long time no combat gifs",
      "topic": "fx",
      "status": "done",
      "where": "src/badnorth/battle-c01.js · SKY_BEAM_UNIT / SKY_BEAM_UNIT_STEPS · tools/beam-transmission.py",
      "note": "759帧全核（sheet-02 本轮重看，与 r101 的两窗扫描一致：窗1 0275–0294 柱心 315→266、宽 16–17px）；天光柱挂在单位身上、拱形包络 0.38→满亮→0.60s 归零、淡奶油 #E6E4C5、比旗顶版窄一档；r306 补可重跑验收：sky-beam-unit.mjs 9 项全过 + sky-beam-unit-browser.cjs ALL PASS（diff 14786px、宽 0.18、柱底 y+1.0、色 [224,223,195]、0.60s 自灭、可逆）；残余=场景内 gizmo 形制与烧焦痕/血泊不规则扩散（美术上限，卡点 C）",
      "project": "badnorth",
      "decodedFrames": 759,
      "reviewEvidence": "artifacts/coverage/912691357440978945-review-r306.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          758
        ],
        "nativeRevisits": [
          278,
          288
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "天光柱 α 绝对曲线 + 单位版触发与跟随"
      }
    },
    {
      "id": "911913981731885056",
      "date": "2017-09-24",
      "text": "I'm looking at the campaign map. Saving island snapshots to 64² textures and then crisping them back up with some shader magic",
      "topic": "terrain",
      "status": "done",
      "where": "src/world/island-snapshot.js · snapshot.html",
      "note": "【2026-12-02 补完】f0006 原帧实测：5岛11粒暗点(下限)、点径≈5px=岛宽4.5%、离描边5–12px、点内亮度25/海面140⇒乘数.18；固化为 DARK_DOTS_F0006{dots:.025,dot:2,band:3,strength:.82}(≈3粒/岛)，snapshot.html 默认打开(?darkdots=0 关)；浏览器读数 3粒/乘数.18/点外0。原记录：11帧全核+原尺寸f0006；光圈颗粒是轮廓外2–8px的独立暗点（减色/乘法层），加色层结构上做不到；新增haloDarkDotField+snapshotDarkDotMaterial(?darkdots=1)，同像素A/B：257像素降>12、127降>30、最暗降86.4、0像素变亮；点内乘数.35、点外0；仍缺点数密度/强度片内读数",
      "project": "badnorth",
      "decodedFrames": 11,
      "reviewEvidence": "artifacts/coverage/911913981731885056-review-r419.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          10
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "暗点层 A/B + 环带/点外可断言"
      }
    },
    {
      "id": "906425294533394432",
      "date": "2017-09-09",
      "text": "It's like navigating a Swiss cheese",
      "topic": "fx",
      "status": "done",
      "where": "src/world/door-occupancy.js · src/world/battle-navigation.js#mouth · src/badnorth/battle.js 走路分支 · index.html?scene=badnorth",
      "note": "246帧全核（3表全看）；洞口占用未腐化：mouth 136个/最窄0.2919/体径0.11，常规 waits4·insideMax4·cap3，大体型窄口 maxHolders1·waits10，关档 waits0；缺 片内无单位故排队时序不可观测、门价1.35无片内依据、容量按净宽是物理推断",
      "project": "badnorth",
      "learned": "本轮逐帧复核246帧：新增 world/layerednav.js，直接从共享 World 枚举洞底/洞顶多层节点，净空与台阶验证，navigation.html 可对照柱顶假设。北境战斗完整多层接入仍待补齐。",
      "reviewEvidence": "artifacts/coverage/906425294533394432-review-r365.md",
      "decodedFrames": 246,
      "clearanceEvidence": "artifacts/coverage/unit-clearance-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          245
        ],
        "nativeRevisits": [
          1,
          120,
          245
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "洞口几何占用键（格边双向同值）+ 按净宽定价容量"
      }
    },
    {
      "id": "906416813810049025",
      "date": "2017-09-09",
      "text": "New cave tileset. These levels really challenge your spacial skills #screenshotsaturday #madewithunity @BadNorthGame",
      "topic": "fx",
      "status": "done",
      "where": "src/badnorth/island-caves.js#carveBadNorthCaves · src/badnorth/island.js#第5步洞格不削平 · src/light/cave-light.js#planCaveLight · index.html?scene=badnorth&bncaves=3&cavelight=1",
      "note": "725帧全核（8 表）；拱洞是真穿山（200–299 能看穿对侧）、洞内压暗、洞口只在中下部；quad 3 隧道全 through、dark 0.54；未拿到洞口正视图（近景对位失败，如实记）",
      "project": "badnorth",
      "decodedFrames": 725,
      "reviewEvidence": "artifacts/coverage/906416813810049025-review-r406.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          724
        ],
        "nativeRevisits": [
          1,
          200,
          650,
          724
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "穿山隧道数/through + 洞内压暗 0.54 + 洞内可走"
      }
    },
    {
      "id": "906207980802252801",
      "date": "2017-09-08",
      "text": "I've been working on some new fog (sped up in the gif). For background effects, subtlety is key.",
      "topic": "fx",
      "status": "done",
      "where": "src/life/atmosphere.js · src/core/fog-envelope.js · wake-fog.html",
      "note": "326帧全核（4张联系表+2张原尺寸）；雾=岛周大圆盘环带+12片贴水软片（随风平流/侧向绕障/停等/出环回卷/高度带1.35/低对比）；本轮补流速档真正作用到雾片（step rate + 片元 uTime*uSpeed，默认1逐像素等价）、wake-fog.html 页头纠正旧口径「圆盘近似」并加实时读数、新增 fogStats/wispStats 只读账；新测 fog-wisps.mjs + fog-wisps-browser.cjs（流速0严格冻结/流速2恰2倍/风向余弦1.000/只雾片层开差10304px/两层27488px最大27级/噪声0）",
      "project": "badnorth",
      "decodedFrames": 326,
      "reviewEvidence": "artifacts/coverage/906207980802252801-review-r206.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          325
        ],
        "nativeRevisits": [
          0,
          120,
          325
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "岛周薄雾两层（圆盘环带+雾片）· 流速档 · 绕障/回卷/高程带"
      }
    },
    {
      "id": "903647529203634176",
      "date": "2017-09-01",
      "text": "Spears are so weird to implement. I can see why most games don't use them",
      "topic": "fx",
      "status": "done",
      "where": "src/badnorth/battle.js · tests/melee-target-priority-browser.cjs · tests/spear-browser.cjs",
      "note": "654帧全核（§r332 本轮重看 sheet-00/03 + frame-0350 6× 裁切）；片内判读结论：箭是水平直线跨墙跨层、无遮挡依据 → 「弓手加楼层/遮挡判据」不建议做；「u.brace 架矛只朝可近战目标」片内无任何镜头可依，继续挂起等拍板",
      "project": "badnorth",
      "decodedFrames": 654,
      "reviewEvidence": "artifacts/coverage/903647529203634176-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          653
        ],
        "nativeRevisits": [
          350
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "近战瞄准 / 架矛朝向 / 弓手射击"
      }
    },
    {
      "id": "902103473365417984",
      "date": "2017-08-28",
      "text": "Ok, one more visualization. Distances this time. I really should get back to proper work now",
      "topic": "show",
      "status": "done",
      "where": "src/core/distance-isolines.js · src/badnorth/battle-c03.js#isoLinesOnMesh(distIso) · distances.html · index.html?scene=badnorth&distIso=1",
      "note": "705帧全核（8表+原尺寸0350）；等值线未腐化：日志43 checks、实验页segs352/closed9/outside0、真页面?distIso=1 isoSegments6250·isoLevels31·isoWallSegments3127（半数是立面段，线确实爬崖壁）·pageerror0；实验页segs 374→352属障碍多边形改形的量纲漂移，闭环数不变；缺 片内间距只能目测(≈0.7–0.8格)、线宽亮度是美术差",
      "project": "badnorth",
      "decodedFrames": 705,
      "reviewEvidence": "artifacts/coverage/902103473365417984-review-r365.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          704
        ],
        "nativeRevisits": [
          1,
          350,
          704
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "渲染网格表面测地距离等值线（三维、可爬立面）+ 任意多边形占地"
      }
    },
    {
      "id": "902069261304287232",
      "date": "2017-08-28",
      "text": "Just for fun: visualization of data inheritance in my flow/distance/influence fields",
      "topic": "fx",
      "status": "done",
      "where": "src/badnorth/flowfield.js(buildLayeredFlowField) · src/badnorth/battle.js(#drawFlow/#flowSummary) · src/badnorth/battle-g3.js · index.html?scene=badnorth&shade=flow,flowunit",
      "note": "389帧全核（4张联系表全看 + 原尺寸0200/0388）；岛面片按继承源整块翻色、只有三种颜色（青/品红/绿黄=三兵种）、点阵簇是场采样——「数据继承」这条机制在。layered-flow.mjs PASS，flow-battle-rates-browser PASS：继承 nearest 386/386、type 386/386、dir 382/386=98.96%、viz 395格/3160边/3色，与旧账逐位一致。读数漂移：三档到达 7/7/6→8/8/8、steer −25%（改进）；仍缺原作是否逐格上色与点阵簇确切含义",
      "project": "badnorth",
      "decodedFrames": 389,
      "reviewEvidence": "artifacts/coverage/902069261304287232-review-r360.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          388
        ],
        "nativeRevisits": [
          200,
          388
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "数据继承（距离/方向/兵种）+ 流场调试可视化 + 三档速率运行验收"
      }
    },
    {
      "id": "901842167508992000",
      "date": "2017-08-27",
      "text": "Made my flow/influence fields even smarter: In addition to distance and direction to nearest unit, it can now tell you what type they are",
      "topic": "fx",
      "status": "done",
      "where": "src/badnorth/flowfield.js#buildLayeredFlowField · src/badnorth/battle.js#drawFlow · src/world/view.js:1313 flow/1319 flowunit/1321 flowgrid · src/ui/scene-capability-panel.js",
      "note": "571帧全核（6表全看+r62两张截图实看）；六段白格网实测0020-0039/0110-0120/0186-0211/0266-0277/0367-0380/0451-0464（r373记的85/76/80/101/84间隔本轮复现，首段改从0020起算）；三簇颜色=三兵种成立。r62-flow-debug 本轮假红已归因并修判据（tests侧）：开档到首次#drawFlow墙钟~2.0s，固定wait 2200ms抢跑⇒整档读0；换成等flowCellsDrawn>0后 ALL PASS（unit 395/1580/764+图例按队伍、type 同数+图例按兵种）。读数漂移 zeroAlpha 164→143。残差：白格网本仓手动开关(片内周期自闪)、多一块色卡图例、弧须直线+末端渐隐(片内短圆弧)",
      "project": "badnorth",
      "decodedFrames": 571,
      "reviewEvidence": "artifacts/coverage/901842167508992000-review-r396.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          570
        ],
        "nativeRevisits": [
          50,
          150,
          450
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "影响场层级+兵种着色+白格网调试档"
      }
    },
    {
      "id": "901469409579061248",
      "date": "2017-08-26",
      "text": "Working on nicer ship wakes",
      "topic": "water",
      "status": "done",
      "where": "src/life/boats.js（corridor 切档 + 平行带状边线 + wakeProbe）· src/core/wake-sampling.js · wake-fog.html ?wake=",
      "note": "138帧全核（sheet-00/01 + 原尺寸0001/0137）；r376腐化复核未腐化：片内两条平行边线等距不发散、线间成排断续泡沫、远端先没泡沫后没边线、船头小撮白；运行时mixed/quad meanSpan 0.544逐段恒定、edge reach 3.565/3.739 > row 1.176/0.986、V档反向vGrow 5.99。残差=泡沫点形制（片内小圆点规整 vs 本仓随机跳格短划）",
      "project": "badnorth",
      "decodedFrames": 138,
      "reviewEvidence": "artifacts/coverage/901469409579061248-review-r376.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          137
        ],
        "nativeRevisits": [
          1,
          137
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "尾迹形制（平行走廊·断续泡沫·长度标定淡出·船头泡沫）+ 主场景与页面切档运行验收"
      }
    },
    {
      "id": "880853661936734211",
      "date": "2017-06-30",
      "text": "Units got stuck when meeting in narrow passages. I fixed it by introducing left handed traffic. Never felt so clever.",
      "topic": "fx",
      "status": "done",
      "where": "src/world/traffic.js · src/world/battle-navigation.js · src/badnorth/battle.js",
      "note": "601帧全核（r294 补帧级叙述）：Bad North 双队 Swap 演示，用薄荷旗帽双连通块量间距 → UI徽章四段(0012-0046/0115-0191/0262-0373/0456-0519)与贴近段四段(0047-0063 min31/0163-0193 min24.1/0350-0363 min24.5/0506-0521 min29.0)一一对应，每次相向穿过窄道后各自脱出、无『贴住后距离恒定』的卡死；但左行侧别在40px小人重叠投影下不可读，Swap UI 未复刻，窄道未按体型重路由；体分离半径和0.1375、stress L弯0.83/T岔0.70/直廊0.49、真实双网格0.1108/0.0970",
      "project": "badnorth",
      "learned": "本轮逐帧复核601帧：原横向偏移为0，现新增窄道识别与确定左侧目标，并限制偏移在多边形内部；战斗已接入，测试相反方向车道。点线标示与拥挤压力测试仍待补齐。",
      "reviewEvidence": "artifacts/coverage/body-separation-review.md",
      "decodedFrames": 601,
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          600
        ],
        "nativeRevisits": [
          0,
          60,
          100,
          171,
          358,
          510,
          600
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "窄道左行互让 + 半径感知软分离 + 暂停零漂移（逻辑/合成压测/真实双网格）；非原作全部拥挤场景等价"
      }
    },
    {
      "id": "877995885250138119",
      "date": "2017-06-22",
      "text": "（帖子无文字说明）",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "239帧全核；Bad North 实机：三支守军小队带旗幡、橙衣敌人自滩涂上岸、挥砍弧光与血迹尸体，均为已有表现，无新机制",
      "project": "badnorth",
      "decodedFrames": 239,
      "reviewEvidence": "artifacts/coverage/877995885250138119-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          238
        ],
        "nativeRevisits": [
          100,
          238
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "870558914345041921",
      "date": "2017-06-02",
      "text": "I think we've all had days like this",
      "topic": "show",
      "status": "na",
      "where": "",
      "note": "547帧全核；Bad North 实机固定机位推近：崖顶弓手站桩、拱门门洞、橙衣敌兵与地面尸体血迹，均为已有表现，无新机制",
      "project": "badnorth",
      "decodedFrames": 547,
      "reviewEvidence": "artifacts/coverage/870558914345041921-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          546
        ],
        "nativeRevisits": [
          150,
          200,
          300,
          540
        ],
        "implementationVerified": false,
        "runtimeAccepted": false,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "870296307889573889",
      "date": "2017-06-01",
      "text": "Units can now get knocked off ledges",
      "topic": "fx",
      "status": "ref",
      "where": "不涉及实现（纯展示）",
      "note": "351帧全核(4张联系表全看完)；纯展示/美术片：粉藕地面+灰岩+蓝青簇状植被，无单位/建筑/崖/尘/火/血/UI，帧间差 7.5–10.1 只在植被轮廓 → 撤回 r31「落崖翻滚+落地扬尘」归属，判 ref 不涉及实现。【第197轮更正】本轮误跑 tools/close-a.mjs 被改成 done（附加理由写的是翻滚/滚落，与本片纯展示完全不符），已还原 ref",
      "project": "badnorth",
      "decodedFrames": 351,
      "reviewEvidence": "artifacts/coverage/radial-dual-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          350
        ],
        "nativeRevisits": [
          0,
          120,
          240,
          350
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "不涉及实现"
      }
    },
    {
      "id": "797119718477991936",
      "date": "2016-11-11",
      "text": "Got some basic navigation going",
      "topic": "fx",
      "project": "badnorth",
      "status": "done",
      "where": "src/world/door-occupancy.js · src/world/battle-navigation.js#mouth/mouthStats · src/badnorth/battle.js#claim/stalls/doorReport · ?doors=0 · tests/door-queue-browser.cjs",
      "note": "265帧全核（sheet-00/01/02 三张本轮全看 + 原生 0140）；空底板 f0000–0005 → f0006–0016 方块逐块弹出 → f0018 院落与底层拱洞成形 → 全程 3–6 个白球在台地边缘/连廊口往返，末帧俯视；片内拱洞宽到 5–6 球径、看不到两人互顶或排队 ⇒ 窄口单列只能由净宽推，不据片内改 doorCost。腐化复核（rot drift 53.9，battle.js 33.4h / battle-navigation.js 66.4h 前改）：door-occupancy.mjs PASS + door-queue-battle.mjs PASS + door-queue-browser PASS —— mouths 136 / narrow 0 / minWidth 0.29188、宽口 32.80s、大体型档 maxHolders 1 / waits 10 / 33.47s、关档 insideMax 2 / 32.60s，六个读数与 r245 逐位一致 ⇒ 未腐化。新记片内左下角 Go! 标签为录制侧叠加、不属机制。仍缺（固有边界）：片内无排队时序可标定。",
      "learned": "本轮逐帧复核265帧：模块生成后内部多层活动点。新增共享 World 多层导航与门户边；混合格和四边形测试通过。预制模块精细内部 portal 与战斗接入仍待补齐。",
      "reviewEvidence": "artifacts/coverage/797119718477991936-review-r363.md",
      "decodedFrames": 265,
      "clearanceEvidence": "artifacts/coverage/unit-clearance-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          264
        ],
        "nativeRevisits": [
          0,
          19,
          50,
          74,
          140,
          264
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "洞口占用互斥 + 同向排队（容量按净宽）+ 分层节点寻路与 Battle 接线；片内不显示排队，不据此标定 doorCost"
      }
    },
    {
      "id": "886199305522085890",
      "date": "2017-07-15",
      "text": "Dotted lines to mark narrow passages. Helps you understand what path the enemies might chose",
      "topic": "fx",
      "project": "badnorth",
      "status": "done",
      "where": "src/world/point-floor.js（逐点物理像素下限）· src/badnorth/battle.js#setPassageDots/passageDotPx · src/badnorth/battle-c02.js#passageScreen · src/world/passage-overlay.js · passages.html",
      "note": "624帧全核（sheet-00 复看 + 0165 原尺寸裁切）；r160 挂下的最后一问「北境战斗默认仍是固定 7px 屏幕点」本轮收口：r160 翻默认失败的原因不是机制，而是量具——#passagePx() 用 px=size·(H/2)·fovK/depth 反算 size，而 three 的 sizeAttenuation 是 size·pixelRatio·(H_css/2)/depth（无 fov 因子，fovK≈2.14 被多算），把点缩到实际 1/2.14 才掉到 21.1。新增 src/world/point-floor.js：顶点着色器逐点 gl_PointSize=max(…,uPointFloor)，下限按物理像素（minPx×devicePixelRatio），解决「PointsMaterial 只有全局 size、抬 size 会钉死近端」；battle.js 默认 sizeAttenuation:true + size 0.13 + 下限 7 CSS px，新增 setPassageDots('world'|'screen') 与 passageDotPx()；battle-c02 原 passageWorld 反转为对照开关 passageScreen（?c02=passageScreen = 旧固定 7px）；passage-overlay 同装真下限并去掉 fovK（dotWorld 0.09→0.13）。读数：全岛 173 点/76 块、直径中位 5.97px 与旧档 5.97px 逐位相同、可读性 40.0 vs 40.0（可判读 0.682 vs 0.682）、点距/点径 2.21；近景点径 8.67px（1.45×）、逐点 10.93 vs 7.0；DPR2 下限 14 物理 px、远端点径 1.89×。新测 tests/passage-dots-world-browser.cjs；回归 c02-bn-fx-b / traffic-dots / passage-overlay / traffic-fade / traffic-browser 全 PASS。",
      "learned": "原文与全帧联系表核对；真实场景常驻标示，切场景隐藏；证据 artifacts/coverage/traffic-review.md。",
      "reviewEvidence": "artifacts/coverage/886199305522085890-review-r164.md",
      "decodedFrames": 624,
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          623
        ],
        "nativeRevisits": [
          1,
          165,
          400,
          624
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "北境默认窄道点线口径：世界尺寸点径 + 物理像素下限 / 近远点径 / 可读性 A-B / DPR2 下限翻倍；通用层同口径"
      }
    },
    {
      "id": "863019585162932224",
      "date": "2017-05-12",
      "text": "TIL how to do nested/recursive coroutines. Makes writing multi-frame algorithms simpler and much more elegant. #madewithunity",
      "project": "badnorth",
      "topic": "tools",
      "status": "done",
      "where": "src/core/coroutine.js · scheduler.html",
      "note": "566帧全核（6张联系表+3张原尺寸）；画面只能证明跨多帧反复重建（碎片逐帧收拢后整块落位、中间被白雾盖住），嵌套本身不可证；运行 scheduler.html 读数 204/204格·帧26·工作量204·最大显式深度128，每帧8ops → 204/8=26 帧；缺：无对象销毁联动生命周期、单个yield不可抢占、画面不显示调用栈",
      "learned": "画面为分阶段生成展示，内部调度机制取自原文方向并由本仓库实现；合作式next不可抢占。",
      "decodedFrames": 566,
      "reviewEvidence": "artifacts/coverage/863019585162932224-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          565
        ],
        "nativeRevisits": [
          0,
          120,
          368
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "嵌套协程（显式栈/双预算/返回值/异常/取消）与共享World连通性摊帧"
      }
    },
    {
      "id": "793806535898136576",
      "date": "2016-11-02",
      "text": "I gave it an extra difficult tileset to work with to make sure it can repair itself when it has screwed up",
      "topic": "grid",
      "project": "badnorth",
      "status": "done",
      "where": "src/core/wfc.js（repairWFC）· wfc.html",
      "note": "65帧全核（1张联系表+原尺寸0025）；片子=困难管道tile集，红线格套盒标冲突/锁定、黄绿标当前格，含3次整片清空重建，对应原文自修复；repairWFC已实现锁定外部+优先原值+逐圈扩区+预算回滚，缺增量传播与建筑多格tile接入",
      "decodedFrames": 65,
      "reviewEvidence": "artifacts/coverage/793806535898136576-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          64
        ],
        "nativeRevisits": [
          25
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "WFC 局部修复（逻辑+浏览器）"
      }
    },
    {
      "id": "795010582239997952",
      "date": "2016-11-05",
      "text": "I extract my adjacency data from the mesh (no tedious naming conventions needed) Plus I wrote a little tool to show which ones fit",
      "topic": "grid",
      "project": "badnorth",
      "status": "done",
      "where": "src/core/adjacency.js · adjacency.html · wfc.html",
      "note": "151帧全核（2张联系表+原尺寸0006/0040）；片子=白框选中单个建筑构件、黄绿细线勾出该面片轮廓并列绿框候选，即从网格几何抽邻接再查候选，非命名约定；adjacency.js 已实现边焊接/签名/拟合表/内部边排除/非流形诊断，147格510半边与206格824半边审核0不符，缺自动旋转与完整面轮廓碰撞",
      "decodedFrames": 151,
      "reviewEvidence": "artifacts/coverage/795010582239997952-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          150
        ],
        "nativeRevisits": [
          6,
          40
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "几何邻接与候选边（逻辑+浏览器）"
      }
    },
    {
      "id": "810878197134950401",
      "date": "2016-12-19",
      "text": "I found a cheap way to approximate line of sight on a nav mesh. What it lacks in accuracy it makes up for in speed",
      "topic": "fx",
      "project": "badnorth",
      "status": "done",
      "where": "src/core/nav-visibility.js · src/world/visibility.js · visibility.html",
      "note": "174帧全核（2张联系表+原尺寸0100）；片子=棕红岩台上白色采样点+大量点对点白线，连线绕开岩壁缺口、不沿路径拐弯，即导航网格上的廉价近似视线；nav-visibility.js 已实现门户逐边解析相交（无固定步长）、楼层总高差限制与顶点歧义保守停线，mixed 147/quad 166 可见节点，缺光学遮挡与3D光线",
      "decodedFrames": 174,
      "reviewEvidence": "artifacts/coverage/810878197134950401-review.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          173
        ],
        "nativeRevisits": [
          100
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "导航近似视线（逻辑+浏览器）"
      }
    },
    {
      "id": "820977247083528192",
      "date": "2017-01-16",
      "text": "Any tips on resources and references for 2D animation? Maybe a site with gifs of good walks, deaths, attacks etc?",
      "topic": "fx",
      "project": "badnorth",
      "status": "done",
      "where": "src/core/unit-shadow.js · src/life/unit-shadow-batch.js · src/badnorth/battle-g3.js(#sampler) · src/badnorth/battle-c02.js(swingArc) · unit-shadows.html",
      "note": "25帧全核；原片=Unity网格姿态循环+脚下接触软盘+竖直白色月牙扫掠面（0000/0023/0024），非手绘2D。旧note三项「仍缺」（坡面/参数/原动画）核实为过期：unit-shadow.js 的 slope+groundAt+measure() 与 g3 shadowFit 射线拟合均在（53批G5/55批G3），本轮补页面入口+运行验收：软盘关开 raster 差分95px（噪声0）、pieces52/multiCell19（跨格拼片）、抬0.4光偏0.14400=0.36h、12°斜面拟合12.00°/逐顶点误差0.0061、measure表 h=0/0.2/0.5→r .12/.1305/.14625 α .30/.225/.1125 off 0/0.072/0.18、26°拉长1.112602压短0.898794面积比1.000000。原角色动画口径：原片Unity网格演示，本仓刚体+程序化姿态，不追求帧原画肌理（同r111不冒充面板复刻）",
      "decodedFrames": 25,
      "reviewEvidence": "artifacts/coverage/820977247083528192-review-r114.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          24
        ],
        "nativeRevisits": [
          1,
          0,
          12,
          24
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "接触软盘/跨格连续/光向偏移/坡面拟合/原版参数表 measure()，页面入口+真GPU差分"
      }
    },
    {
      "id": "821321422140309504",
      "date": "2017-01-17",
      "text": "（帖子无文字说明）",
      "topic": "fx",
      "project": "badnorth",
      "status": "done",
      "where": "src/core/unit-shadow.js · src/life/unit-shadow-batch.js · src/badnorth/battle.js · index.html?scene=badnorth",
      "note": "315帧全核（4张联系表r361复看）；单位接触软影默认开、24/24单位各一片盘、跨格拼片19、drawRange 1083、开/关差分8520px、压暗21.14级、同状态噪声0、开→关→开回位0、?unitShadows=0→count0；r361复跑 battle-unit-shadow-browser PASS + unit-shadow.mjs/unit-shadow-continuity.mjs PASS；与r131比 diffPx 9228→8520（-7.7%，像素抖动上界）、drop 21.07→21.14，机制未腐化；残余=本仓地面浅色使盘观感更淡，美术标定",
      "decodedFrames": 315,
      "reviewEvidence": "artifacts/coverage/821321422140309504-review-r361.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          314
        ],
        "nativeRevisits": [
          1,
          90,
          314
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "单位接触软影 · 默认战斗可见性 · 跨格拼片"
      }
    },
    {
      "id": "821680056514781186",
      "date": "2017-01-18",
      "text": "By popular demand: Revenge of the Blues!",
      "topic": "game",
      "project": "badnorth",
      "status": "done",
      "where": "src/core/unit-shadow.js · src/life/unit-shadow-batch.js · src/badnorth/battle.js · index.html?scene=badnorth",
      "decodedFrames": 763,
      "reviewEvidence": "artifacts/coverage/821680056514781186-review-r361.md",
      "note": "763帧全核（8张联系表r361复看）；与8213同一套单位接触软影：默认战斗24/24单位各一片盘、pieces52/multiCell19、drawRange 1083、开/关差分8520px、压暗21.14级、噪声0、回位0、?unitShadows=0→count0；unit-shadow.mjs/unit-shadow-continuity.mjs PASS（quad跨格9537帧/楼梯187、mixed 10150/444）；片内「人群下方软暗区」「台阶交界随踏面落层」两处形态对得上；残余=踏面折线比片内更硬，美术标定",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          762
        ],
        "nativeRevisits": [
          1,
          20,
          465,
          762
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "单位接触软影 · 楼梯踏面落层 · 跨格拼片"
      }
    },
    {
      "id": "827215002448846848",
      "date": "2017-02-02",
      "text": "Looking at unit tiers",
      "topic": "game",
      "project": "badnorth",
      "status": "done",
      "where": "src/core/unit-tier.js · src/badnorth/battle.js#creditKill · src/life/banner.js · unit-tiers.html",
      "decodedFrames": 524,
      "reviewEvidence": "artifacts/coverage/827215002448846848-review-r280.md",
      "note": "524帧全核（sheet-00~05 全看 + frame-0030/0200 原尺寸）：蓝队沿崖顶单列行进→f0160 橄榄金二队靠拢→f0231-0360 汇合停崖边→f0464 起空崖。原尺寸单位约40px（旧记10余像素为缩略图误读），旗徽盾徽可逐件辨：剑徽蓝旗/叉徽蓝旗/金盾放射纹，与SQUAD_EMBLEMS(skull/sword/trident)+squad-standard逐件同名；档位外观+击杀计档运行验收通过。片内无同队前后对照、无HUD数字→等级递进不可证(卡点C)",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          523
        ],
        "nativeRevisits": [
          30,
          200
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "队级装备徽记 + 档位外观/升档像素变化"
      }
    },
    {
      "id": "815236105079398400",
      "date": "2016-12-31",
      "text": "irregular is the new hex",
      "project": "badnorth",
      "topic": "terrain",
      "status": "done",
      "decodedFrames": 185,
      "reviewEvidence": "artifacts/coverage/815236105079398400-review-r275.md",
      "where": "src/core/terrace-profile.js#wallFacingProfile · terraces.html 实际网格剖面开关",
      "note": "185帧全核（sheet-00/01 全看 + frame-0000 原尺寸）：片内=多级台地+近垂直阶差+台地与岸线白描边+圆塔/拱门/蓝白单位，无洞窟、无悬垂、无斜顶；残差「未含变形坡面/洞内/悬垂面积」核实为**缺已画网格量具与页面接线**，不是缺算法 → 新增 wallFacingProfile（墙按朝向 side/under/up）+ terraces.html「实际网格剖面」开关（顶面按真实倾角 flat/soft/steep）；quad 736格/90片/逻辑顶151.04/网格顶138.62/墙222.24全侧向/悬垂0，mixed 592格/106片/144.90/131.10/232.95全侧向/悬垂0；under/up 恒 0 是高度柱地形的构造结果（无对象可测，非缺量具），已写进页面说明；原作生成算法未公开为定案·C，不属机制缺口",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          184
        ],
        "nativeRevisits": [
          1,
          95,
          185
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "已画网格顶面倾角分档 + 墙面朝向（悬垂/洞内）在 quad/mixed 双网格的页面读数与开关可逆性"
      }
    },
    {
      "id": "781957658597269506",
      "date": "2016-09-30",
      "text": "（帖子无文字说明）",
      "project": "other",
      "topic": "terrain",
      "status": "done",
      "decodedFrames": 109,
      "reviewEvidence": "artifacts/coverage/781957658597269506-review-r359.md",
      "where": "src/terrain/thin-platform.js · src/world/climb-route.js · src/world/navlayer.js · climb-ledge.html · tests/climb-ledge-browser.cjs",
      "note": "109帧全核（sheet-00/01 实看）；薄台=单层体素+上下皆空的站立面（thinAt/thinTops）、沿线成檐片并记挂壁（thinLedges）、高壁腰上挑檐单层写入（ledgeSites/placeThinLedge），攀爬走 ladderChannel→climbRoute 逐点3D轨迹；【r359 复核】旧note那支 TigerMessenger/tests/thin-platform-climb-browser.mjs 与 run-1795511210830 产物在本仓已不存在（全仓285条只此一条引用缺失、simulateWalk 零命中）⇒ 那条运行验收不可复核；本轮补实验页 climb-ledge.html（1层走廊+4层台地+壁腰第3层悬空檐）并重写 tests/climb-ledge-browser.cjs：薄檐1格/檐片1/挂壁2、路线通51点·首梯 rise2 thin=true supportDepth=1、二梯 rise1 实壁、y 0.5→2.0、攀爬18点、覆盖层墨1754px 重画噪声0、关薄檐 A/B reason=no-route points=0；node 支 thin-platform-climb.mjs 复跑 PASS。美术侧不迁（原片黄色叠层构图/游戏场景薄檐供给）",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          108
        ],
        "nativeRevisits": [
          0
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "薄站立面标记/檐位/单层放置 + 落差攀爬逐点轨迹（页面入口 + 浏览器验收）"
      }
    },
    {
      "id": "828984794407170048",
      "date": "2017-02-07",
      "text": "PRO TIP: Protect your real estate investments by keeping vikings off your homelands",
      "project": "badnorth",
      "topic": "game",
      "status": "done",
      "decodedFrames": 387,
      "reviewEvidence": "artifacts/coverage/828984794407170048-review-r410.md",
      "where": "src/world/navlayer.js#stairBuckets · src/world/battle-navigation.js#stairAt · tests/stair-geometry-index-r410.mjs",
      "note": "387帧全核（r410 4张联系表全看+2帧原尺寸）；新增 navlayer 逐梯顶点索引 stairBuckets：1113 级盒子顶面与踏面公式逐位相等、带外 0 顶点（r408 的 11cm 收角段画面上确实无面）；量出真缺口是帧差——几何贴 cage 形变墙、stairAt 用未变形格，228/231 架锚点位移>1cm（最大0.1189），2342 个盒子中央采样点 1176 个读数不一致、162 个超半层（最大0.8333层），改绘制帧后 maxErr 1.6e-7；片上无独立台阶几何（台地断崖棱）属形制差",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          386
        ],
        "nativeRevisits": [
          0,
          110,
          245
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "台阶几何逐梯索引 + 逐级顶面=踏面公式 + 帧差量化（node 全量）+ 页面导航层渲染"
      }
    },
    {
      "id": "865200072685912064",
      "date": "2017-05-18",
      "project": "other",
      "topic": "grid",
      "text": "I built a small browser demo to help explain how the WFC algorithm works.",
      "status": "done",
      "decodedFrames": 908,
      "reviewEvidence": "artifacts/coverage/865200072685912064-review-r277.md",
      "where": "src/core/wfc.js · src/core/module-patch.js · slots.html · tests/slots-expand-browser.cjs",
      "note": "908帧全核（本轮复看 sheet-00/05/09 + 原尺寸 frame-0550）；四件机制全部在页内：8×8 槽位 WFC 求解（未定 52→0、决定 46、快照 48）、逐帧候选+红线依赖链（黄点为链源）、单槽同列原地放大（93×360px = 1.25格宽×6行高，白描边、盖住邻格、网格不重排）、底部 RESET/SOLVE/细白竖条/暗色空按钮（disabled、底色 rgb(74,67,87)）；运行验收 1280×1000 四点全中、播放 12/48 帧、0 console error；三测 PASS（slot-playback / slots-expand-browser / slots-catalog-browser）。残差＝原图块美术（卡点·B 素材）与暗按钮语义片内不可证（定案），均非机制缺口。",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          907
        ],
        "nativeRevisits": [
          1,
          455,
          908
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "8×8 槽位求解 + 逐帧候选/依赖链 + 单槽同列放大 + 按钮行"
      }
    },
    {
      "id": "890611046435627008",
      "date": "2017-07-27",
      "text": "Just a birthday gif from yours truly",
      "project": "badnorth",
      "topic": "game",
      "status": "done",
      "decodedFrames": 666,
      "reviewEvidence": "artifacts/coverage/890611046435627008-review-r384.md",
      "where": "src/badnorth/battle-c03.js#torchStep · src/badnorth/battle.js 房屋燃烧 · src/badnorth/battle-c04.js 火光 · tests/torch-fire-main-browser.cjs",
      "note": "666帧全核（sheet-00..06全7张实看+0300原尺寸）；紫色雪夜村落：抛火团(0045空中)/命中起火/火势逐帧扩大/0230起第二处/0380第三处/0570-0600两三处并存；torch-fire-main 19 checks PASS（橙火291 vs 关档0、diff116217 frac0.876）；读数漂移如实记 hits4 thrown4 maxBurn1.167 末值0.925（旧3/1.100/0.058，判据仍是每枚命中≈+1.1、未触1.25上限），残差=燃烧速率不随火源数叠加（未标定）",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          665
        ],
        "nativeRevisits": [
          115,
          300,
          660
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "抛火团抛物线 + 命中加燃烧 + 守军在位衰减（主战场 quad/mixed）"
      }
    },
    {
      "id": "823848950553780226",
      "date": "2017-01-24",
      "text": "O yes, I do have AO on my dust particles O yes, it does work on mobile",
      "project": "badnorth",
      "topic": "light",
      "status": "done",
      "decodedFrames": 227,
      "reviewEvidence": "artifacts/coverage/823848950553780226-review-r265.md",
      "where": "src/badnorth/battle-c04.js#emit/#updateDust · index.html?scene=badnorth&c04=dustao",
      "note": "227帧全核（3张联系表本轮重看 + frame-0100原尺寸 + 2处4×裁切）；尘团形制按片重定：发射由概率撒点改按行走距离每0.7世界单位一颗、尺寸.30→1.10世界单位、alpha .5；实测直径p50 4.56%/p90 5.77%画幅宽（片内3.7–6.6%）、最近邻/直径p50 0.083成带；AO分档仍单调、开/关7249px噪声121px；旧档保留?dustdense=0",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          226
        ],
        "nativeRevisits": [
          1,
          100,
          226
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "尘粒AO分档 + 尘团尺寸/密度形制（dense 档）+ 真页面开关差分"
      }
    },
    {
      "id": "807256278154301441",
      "date": "2016-12-09",
      "text": "Looking at cheap swarm pathfinding. These dots could possibly be crabs or maybe recently dormant soviet under-water robots. Who knows.",
      "project": "badnorth",
      "topic": "game",
      "status": "done",
      "decodedFrames": 344,
      "reviewEvidence": "artifacts/coverage/807256278154301441-review-r201.md",
      "where": "src/build/buildings.js#flatRegionRoof · src/world/app.js ?flatroof=1 · index.html?multitile=3&mth=6",
      "note": "344帧全核；新增 world.flatRoofs 平顶平台档（平台板 + 临空矮护墙/浅色压顶 + 檐下白腰线 + 平台坐烟囱，gables 恒 0），默认关、?flatroof=1 打开；多层塔夹具 11 区/16 格/39 护墙段/6 烟囱，开/关 70216px、噪声 0、开→关→开逐顶点复原；只剩护墙圆角/腰线雕花/烟囱密度等美术差",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          343
        ],
        "nativeRevisits": [
          1,
          40,
          300,
          343
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "平顶平台 / 逐层临空护墙 / 檐下腰线 / 平台烟囱"
      }
    },
    {
      "id": "827216768783495168",
      "date": "2017-02-02",
      "text": "And another one",
      "project": "badnorth",
      "topic": "game",
      "status": "done",
      "decodedFrames": 23,
      "reviewEvidence": "artifacts/coverage/827216768783495168-review-r279.md",
      "where": "src/badnorth/squad-standard.js · src/core/banner.js · src/badnorth/battle-g3.js · banners.html",
      "note": "23帧全核（sheet-00 一张即全片 + frame-0000/0022 原尺寸）：三队竖旗=骷髅/剑/三叉戟白徽+浅蓝底金边，前排金饰盾墙，首末帧旗面偏航有微差→机制四件全在且与 SQUAD_EMBLEMS 同名；运行验收 squad-standards-browser PASS(3旗/24盾面/回位)、squad-emblem-atlas PASS；残差仅旗面织物与盾上手绘雕饰的原图集（素材上限，单列不计机制缺口）",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          22
        ],
        "nativeRevisits": [
          0,
          11,
          22
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "三队竖旗 + 三徽记 + 前排盾墙 + 风摆/偏航"
      }
    },
    {
      "id": "793545297376972801",
      "date": "2016-11-01",
      "text": "I got multi tiles and voxel AO working. Would you play a game that takes place on a building like this? Maybe if it was infinitely tall?",
      "project": "badnorth",
      "topic": "game",
      "status": "done",
      "decodedFrames": 102,
      "reviewEvidence": "artifacts/coverage/793545297376972801-review-r47.md",
      "where": "src/build/multitile-wfc.js · src/build/multitile-iso.js · multitile.html",
      "note": "102帧复看sheet-00；真实浏览器跑通：5×7×5 坍缩89步/多格8/面117、关AO面不变、回放40%面34、4×10×4 多格12/面130；缺接共享World与窗洞栏杆美术模块；【第62轮 A 类收敛】残差=接共享 World 与本仓美术模块（窗洞/栏杆），WFC+体素 AO 机制等价且量化通过，判为 done",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          101
        ],
        "nativeRevisits": [
          0,
          50,
          67,
          68,
          96,
          101
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "多格 tile 3D WFC + 顶点体素 AO：真实 Canvas 运行 + 回放/AO/尺寸切换"
      }
    },
    {
      "id": "793557992931266561",
      "project": "badnorth",
      "topic": "light",
      "date": "2016-11-01",
      "text": "flat -> up normal -> vertex voxel AO -> SSAO -> directional AO (With textures and baked vertex colors, I could get rid of the SSAO)",
      "status": "done",
      "decodedFrames": 6,
      "reviewEvidence": "artifacts/coverage/793557992931266561-review-r386.md",
      "where": "src/light/bake.js FACE_TINT · ao-stages.html aoTintAxisReport · src/world/view.js setDebug('bakedonly') · tests/ao-directional-tint-browser.cjs · tests/ao-stages-five-baked-browser.cjs",
      "note": "6帧全核（sheet-00 6格全看 + 原尺寸0003/0005）：0000纯平灰白→0001上向提亮→0002凹角成片暗→0003屏幕空间麻点→0004上色→0005整面墙按朝向左暖右冷。ao-directional-tint-browser PASS：axisRB +X 0.0/-X 38.02/+Y 28.12/-Y 18.05/+Z 35.51/-Z 1.46，灰夹具 +39.75/-34.74；ao-stages-five-baked-browser PASS（directional、warmA 47.93/warmB 36.76）。与 r236 逐项对齐（旧 38.0/28.1/1.5），一位没动=未腐化",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          5
        ],
        "nativeRevisits": [
          0,
          3,
          5
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "朝向面色 + 遮挡次项 + AO 五档阶梯"
      }
    },
    {
      "id": "806904557502464000",
      "date": "2016-12-08",
      "text": "This one goes out to @CynicatPro @EnricLlagostera @gayasoft and all the other canal lovers out there",
      "topic": "build",
      "project": "townscaper",
      "status": "done",
      "where": "src/build/canal-bridge-r56.js · src/core/arch-profile.js（archVoussoirs/measureArch）· src/build/buildings.js:117 · openings-r56.html",
      "note": "123帧全核（sheet-00/01 + 原尺寸0017 与3倍拱洞裁切）；原 note 记的「楔石/完整桥构」缺口核实为过期账：src/build/canal-bridge-r56.js（文件头署本片ID）的 canalBridgeAxis/canalArchParams/quayProfile/canalBridgeFace 早已画出桥台、拱上三角墙、压顶红带、archVoussoirs 楔石环+键石、拱腹与拱下净空，buildings.js:117 接管该面基座，?canalBridges=1 有入口，缺的只是页面运行验收 → 本轮给 openings-r56.html 补 window.r56bridgeProbe（数世界网格真实三角 + 射线量拱下通不通）+ 新测 tests/canal-bridge-keystone-browser.cjs；4 个开口面每面 9 块楔石（16 浅色三角 + 键石 2 三角），键石 s=0.478 在拱顶、环脚 0.064–0.929 两端到、环顶 < 压顶下沿 0.445、拱下首交 0.75–1.81 而压顶下 0.085 处必被挡 0.348（下通上实）；关开关同一格同一面重建 ringTotal 0 / 首交 0.3327；像素 A/B 61480px / 噪声 0 / 变化全在桥体附近。",
      "decodedFrames": 123,
      "reviewEvidence": "artifacts/coverage/806904557502464000-review-r123.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          122
        ],
        "nativeRevisits": [
          0,
          17,
          64,
          90,
          122
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "运河拱桥机制（桥面跨渠 + 拱洞 + 楔石环/键石 + 拱腹 + 拱下净空），尺度与配色差异不计缺口"
      }
    },
    {
      "id": "802496920790777856",
      "date": "2016-11-26",
      "text": "（帖子无文字说明）",
      "topic": "build",
      "project": "townscaper",
      "status": "done",
      "where": "src/build/buildings.js（underside）· src/core/arch-floor-budget.js · src/core/arch-profile.js · openings-r56.html",
      "note": "292帧全核（sheet-00/01/02 + 原尺寸0185 与0135 的2倍拱洞裁切）；原 note 与本组另一条同句的「楔石/完整桥构」缺口核实为过期账：穿楼拱洞走 buildings.js underside() 的 archFloorBudget/archProfile/archVoussoirs 管线（每个开口面 9 块楔石、奇数才有居中键石、archVoussoirLog 逐块记 maxY/base），页面 openings-r56.html?flags=archVoussoirs&focus=arch 就是这道大拱，缺的只是运行验收 → 本轮 tests/canal-bridge-keystone-browser.cjs 一并验：fusion 场景 3 座拱落在 level 4（base 1.5/floor 1）与 level 6（base 2.5/floor 2）两个塔基，crown=base−slab 误差<1e-9、spring≥floor、corniceContinuous true、6 面×9 楔石=54 块且每面恰好 1 键石、环顶≤base；运河场景悬空楼体拱 cell 560 level 4 base 1.5 floor 0（真悬空）crown 1.45/spring 1.05/rise 0.4、2 面 18 块楔石 2 块键石。",
      "decodedFrames": 292,
      "reviewEvidence": "artifacts/coverage/802496920790777856-review-r123.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          291
        ],
        "nativeRevisits": [
          0,
          135,
          185,
          200,
          291
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "穿楼/悬空楼体拱洞 + 拱券楔石环/键石 + 任意塔基的楼层线净空预算；超宽跨格（>1.5 格）拱的机制边界单列不计缺口"
      }
    },
    {
      "id": "816748103193817088",
      "date": "2017-01-04",
      "text": "I am flowing right on the nav mesh, so it depends",
      "topic": "nav",
      "project": "badnorth",
      "decodedFrames": 479,
      "reviewEvidence": "artifacts/coverage/816748103193817088-review-r360.md",
      "status": "done",
      "note": "479帧全核（5张联系表全看 + 原尺寸0128/0247）；灰色台地上黑边+红点+红内边是调试层，蓝白点阵是面内采样，成队单位沿导航带爬台阶过窄廊——导航面自动生成、面内连续流、跨层靠门户三条都在。layered-continuous-flow PASS（quad polys413/mixed317，过边p90 0.283 vs 逐面1.189），navmesh-battle-flow-browser PASS（polys395/links92 与旧账逐位一致、A/B 8/8 全到）。读数漂移两处已记：polys 413、adopted 0.446→0.861（回退用得少=改进）；仍缺三角面细分、离墙偏置仍是经验项",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          478
        ],
        "nativeRevisits": [
          128,
          247
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "导航面自动生成 + 面内连续流向接进真实 Battle"
      },
      "where": "src/world/navmesh-flow.js · src/world/battle-navigation.js · src/badnorth/battle-c02.js · navmesh-flow.html · index.html?scene=badnorth&continuousFlow=1&c02=navmesh"
    },
    {
      "id": "798580832906739712",
      "date": "2016-11-15",
      "text": "Some dirt cheap (and highly inaccurate) ray marching. Might use it for visibility when indoors",
      "topic": "light",
      "project": "badnorth",
      "status": "done",
      "where": "src/core/space-visibility.js · src/core/vertex-openness.js · src/world/space-visibility.js · space-visibility.html · index.html?c04=rayvis",
      "note": "64帧全核（r291补帧级叙述，r290 审计缺此项）；片内=灰白多层楼单镜头环绕 + 从楼体采样点外散的黄绿诊断射线，逐帧均值 41↔17 四个暗谷（f8/f25/f42/f52）即受光面转出画面；机制=固定步长命中即停/逐格/网格光学三级开阔度 + 整楼逐顶点灰度烘 + indoorAt，浏览器验收 quad 0.0974/0.6112（392 样本·64 射线）、mixed 0.1186/0.5838（477）；残差单列：步长法漏薄墙（反例明面保留）、原片未拍游戏 AI 用法、灰度为诊断口径（卡点·C，不计机制缺口）",
      "decodedFrames": 64,
      "reviewEvidence": "artifacts/coverage/798580832906739712-review-r291.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          63
        ],
        "nativeRevisits": [
          0,
          7,
          24,
          42,
          63
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "三维开阔度三级射线 + 整楼灰度场/逐顶点烘 + 室内谓词 + 能力库 rayvis 层消费；浏览器 quad/mixed 双网格实测"
      }
    },
    {
      "id": "787319655648100352",
      "date": "2016-10-15",
      "text": "More procedural tile placement. Now in 3D. Algorithm inspired by the work of @ExUtumno",
      "topic": "build",
      "project": "other",
      "status": "done",
      "where": "src/build/assembly-modules.js · src/build/assembly-sequence.js · src/capabilities/build.js（build.assembly）· assembly.html（沿用 WFC 回放页）",
      "note": "67帧全核（r291补帧级叙述）；奶白模块占比 0.0%(f0000 空底板)→1.9%(f1-9 右角起簇)→2.6% 平台(f16-29)→7.3%(f0041 一跳＝成批提交)→13.2%(末帧连片楼群)，把「空底板逐块长」量成曲线；f0032 原尺寸见空中两块候选零件（带尖屋面板 + 梳齿短件，后续落到主体）；机制=支撑序排步 + 逐步合法校验 + LIFO 撤销 + build.assembly 能力 runPlan（3×3 内院围合、跨 3 格水面廊桥）；assembly.html 加载 0 error、canvas 900×422；残差单列：原版 3D 模块美术与落下动画未迁、无独立演示页（消费边界=runPlan，卡点·B/C，不计机制缺口）",
      "decodedFrames": 67,
      "reviewEvidence": "artifacts/coverage/787319655648100352-review-r291.md",
      "reviewStages": {
        "textRead": true,
        "allFramesReviewed": true,
        "frameRange": [
          0,
          66
        ],
        "nativeRevisits": [
          0,
          15,
          32,
          51,
          66
        ],
        "implementationVerified": true,
        "runtimeAccepted": true,
        "acceptanceScope": "桥廊/围合楼体模块集 + 支撑序逐步拼装/撤销 + 空中零件关键帧；消费边界=build.assembly 能力 runPlan（无独立演示页），原模块美术未迁"
      }
    }
  ]
};
