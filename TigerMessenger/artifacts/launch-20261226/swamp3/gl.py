import sys,pathlib
sys.path.insert(0,'..')
from delegate import ask
w=pathlib.Path('../../../src/world')
ask("""给 TigerMessenger 修复湖沼入口。只审查以下代码，提出最小改法与回归测试。沿台阶向下，player.onGround=true 但 playerSupportRadius 低5.17。samplePlayerLocalGround 在坑内依次取 stair ?? authored ?? lake ?? -Infinity。下方台阶可能抢占眼前桥或荷叶。另有 courierMeshCollision 在 resolveCollisions 之后径向抬升脚，随后执行 guard。不要改其他区域、不要瞬移、不要放宽高度。"""+(w/'swampPlayerSupport.js').read_text()+(w/'swampEdgeGuard.js').read_text()[:3600],'review')
