import sys
sys.path.insert(0,'..')
from delegate import ask
ask("""仅输出一个最小 JS 函数 sampleSwampWalkGround(zone,position)，export。实测同射线有上层步道和下层石阶，垂距0.6到5.17。现有 sampleSwampAuthoredGround(zone,position) 已包含所有台阶、岸边步道及桥，返回脚上0.35以内和脚下3.5以内最高可踏表面，排除头顶。sampleSwampStairGround(zone,position) 仍可兜底石阶落差7.5，必须保留。替换原 stair ?? authored 的优先级，复用已有函数，不能改高度阈值，不要解释。""","fix")
