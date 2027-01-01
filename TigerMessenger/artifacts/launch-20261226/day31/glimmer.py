from pathlib import Path
import sys
sys.path.insert(0,'..')
from delegate import ask
s=Path('../../../src/world/apostlesReacode.js').read_text()
ask('只输出JS最小替换片段。巴黎九区联编每次按下鼠标都会深拷贝所有地块，即使只修改一个区。实现延迟快照，首次修改前仅记录命中分区，跨区笔划只存一次。整城清空和已有撤销重做仍可按旧逻辑获取全量。保留接口。'+s[s.index('const leaves='):s.index("if(typeof window!",s.index('const leaves='))],'snapshot')
