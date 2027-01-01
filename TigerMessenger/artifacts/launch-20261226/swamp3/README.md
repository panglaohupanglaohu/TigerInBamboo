# 莫比斯湖沼通行复测

Glimmer 第一轮 review.txt 建议缩短台阶探测距离，无法覆盖相距 0.6、2.1 米的重叠层。第二轮 fix.txt 中的 sampleSwampWalkGround 已接入两个支撑入口。先查可行走网络，未命中时保留原有台阶远距探测。未更改造型和地形。

运行 python3 summary.py 对比实景数据。inspect.json 的射线命中证实原先脚下有石板，5.17 米来自误选下层台阶。bank.json 和 after-bank.json 固定 120 个点，绝对偏差大于 10 厘米从 21 个降至 0 个。trace.json 和 after-trace.json 为按 W 测试，非全程录像。行走中仍有瞬时高度差。

traverse.js 与 wide.js 是在浏览器物理循环里定向行走的探针，每个方向只重设起点。0.35 米到点半径时双向均完成，守边拦截为零。0.22 米时在同一处受阻，见 traversal.json。到点半径仅供探针使用。

bash routes.sh 通过 25 项。bash test.sh 入口净空 2 项通过，forceDrink 下行约 2.13 秒头部进入连接道检测体，尚待确认可见穿模。保留失败断言。

bash extra.sh 追加 10 项，6 通过。swampTigerSupport 的 4 项失败涉及支撑诊断、迎接状态、巡逻覆盖和旧台阶总数。尚未判定哪些属于游戏行为回归。合计 33/38。见 extra.log、clearance2.log、routes.log。
