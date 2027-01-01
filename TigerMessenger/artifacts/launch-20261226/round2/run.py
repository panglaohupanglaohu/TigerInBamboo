import sys,pathlib,subprocess
sys.path.insert(0,'..')
from delegate import ask
root=pathlib.Path('../../../..')
def read(p):return (root/p).read_text()
s=read('frontend/js/bamboo.js')
ask("只输出替换整个_snowClimate方法的JS代码。天气真实字段temperature摄氏度、snowfall降水强度0到2，<=0下雪，>0下雨，0强度绝不降雪。保留原饱和上限1、融化公式。旧temp与kind label仅无真实字段时回退，缺强度且明确雪天才回退0.65。numOr仅接受有限数。"+s[s.index('  _snowClimate()'):s.index('  _slipSnow(')],'bamboo')
s=read('frontend/js/tiger.js')
ask("审查竹虎溪涧图未提交修改。找一个有代码依据的明显脚印或姿态错误，给出最小JS替换，保留狩猎逻辑，不改外形。creekSnow是每帧的全局积雪量0到1。"+s[s.index('  _updatePrints('):][:5500]+s[ s.index('actor.userData.snowWalk'):][:900],'tiger')
