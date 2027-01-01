import sys
sys.path.insert(0,'..')
from delegate import ask
ask("""给 TigerMessenger 实现纯 JS 函数 function flightHint(state,nearTiger,summoned) 返回中文短句用于开场任务面板，标题另有乘热气球，找到小虎。优先 flying 时指引跟随罗盘飞向小虎，WASD 飞行 Space 升 Ctrl 降 F 索降，climbing 登艇中，descending 索降中；idle 近虎按 E 接信，否则已召唤走到垂绳下按 F 登艇，未召唤按 Q 召唤热气球再到绳下按 F。仅输出代码，不带围栏，不使用HTML。""","hint")
