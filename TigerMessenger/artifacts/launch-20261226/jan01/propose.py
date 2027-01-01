import sys,pathlib
sys.path.insert(0,'..')
from delegate import ask
ask("只输出 Python 代码。将以下验包脚本改成真正失败退出，入口缺失、长度或哈希不匹配，任一压缩数据解压长度/哈希/压缩长度不匹配均非零退出，不依赖 assert。位置比原脚本多一层目录，用 __file__ 定位。只读。"+pathlib.Path('../integrity.py').read_text(),'integrity')
