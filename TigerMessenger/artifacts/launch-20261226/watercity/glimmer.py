import sys
sys.path.insert(0,'..')
from delegate import ask
ask("""请写实际 JS 函数用于 TigerMessenger 的莫西斯湖自动营造。只输出 export function seedMorrisQuays(world,allowed) {...}，我已导入 WFCBuildingBuilder。world.grid.cells 每格 cell.id,cx,cz，湖心0,0 半径约16。试选3个不同种子和双庭院位置，每个候选调用 WFCBuildingBuilder({recipe:'morris',seed,plots:[[-6,0],[6,0]],grid:world.grid,allowed}) 返回 {columns,shapes}。columns是{cell,level,gate,color}数组。两院沿x方向间距11~12。优先两院相连，留水，三种 shapes[3] [4] [6]都存在，色彩高度有变化。只写最优解，world.fill(cell,level) 1码头2-4房屋，门洞gate则fill 1再world.setSolid(cell,3,true)，world.color[cell.id]=color。若world.solid.some(Boolean)则不改。返回统计含seed,shapes,数量，不保存。简洁不超过40行。""",'glimmer')
