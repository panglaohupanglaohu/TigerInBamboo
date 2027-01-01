import sys
sys.path.insert(0,'..')
from delegate import ask
ask("""为TigerMessenger发布验收写JS函数 async function probe(page,id) 。只输出代码，不用围栏。Playwright已加载游戏页面，window.__tm.player.position 是THREE Vector3，__tm.playerSupportRadius(p)为脚底支撑半径，player.onGround布尔。只观察当前位置，按住w 1秒再释放，记录起点、终点、移动距离、起终点脚底与支撑差及onGround。异常也要释放按键。用于真实出生入口 ?tour=swamp 和 ?tour=crystal-v7。""",'route')
