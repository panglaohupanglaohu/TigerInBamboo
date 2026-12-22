场景动作协议 v1。本地模型只输出一个 JSON 对象，不要解释，不要 markdown 围栏。

根节点是 actions 数组。每一项必须是下面两种之一，键名不能增减，不能发明第三种 op。

place：把物体放到地形上。
{"op":"place","id":"rock-3","kind":"rock","x":4.0,"z":-6.5,"y":"ground","bury":0.12,"yaw":0.4,"scale":1.0}
- kind 只能是 rock、bamboo、grass。
- y 只能是字符串 "ground"。禁止写数字高度，禁止悬空。
- bury 是入土米数，范围 0.08 到 0.18。石底贴地，不能埋过石高的三分之一，也不能底面离地。
- x、z 单位米，必须在 -40 到 40。yaw 弧度。scale 范围 0.4 到 2.5。

animate：让已有角色沿朝向移动，并同步步态。
{"op":"animate","id":"tiger","clip":"walk","rootMotion":true,"speed":1.15,"heading":0.6,"seconds":2.0}
- clip 只能是 idle、walk、run。
- walk 和 run 必须 rootMotion 为 true，且 speed > 0。禁止只播腿、根节点不动。
- idle 必须 rootMotion 为 false 且 speed 为 0。
- heading 是弧度朝向，位移方向是 (sin(heading), cos(heading))，每秒前进 speed 米。
- seconds 范围 0.2 到 8。

合法例子（两步：石落地，虎向前走）：
{"actions":[{"op":"place","id":"rock-main","kind":"rock","x":1.5,"z":-3.0,"y":"ground","bury":0.12,"yaw":0.2,"scale":1.4},{"op":"animate","id":"tiger","clip":"walk","rootMotion":true,"speed":1.15,"heading":1.2,"seconds":3.0}]}

非法：y 写成 6.5、bury 写成 2、walk 且 rootMotion 为 false、walk 且 speed 为 0、在 JSON 前后加说明文字。
