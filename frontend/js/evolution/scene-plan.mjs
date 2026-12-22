// One primary review sequence per diagnostic. The archive remains unchanged.
export const scenes = [
  {
    title:"雪竹见虎", view:"panorama", priority:"P0",
    aim:"沿溪留出一道亮岸。远望先读出墨虎和幼虎的轮廓，再看到深浅竹林与雪线。",
    first:"固定卯时雪景，保留远山灰度。先对照岸、地、背阴石的明度，再决定是否需要调整虎皮。每次只改一项。",
    pass:"全景截取开场、过竹、转身三帧。两虎分得清，雪面不糊成白片，湿石下暗上干，竹影不吞掉虎纹。",
    cards:{"environment":[3,5,6],"tiger-skin":[2,8,1,3,4],"bamboo":[2,3],"rabbit":[4,6]}
  },
  {
    title:"母幼过涧", view:"follow", priority:"P0",
    aim:"母虎踩过斜岸，幼虎沿母虎走过的路径追上来。肩胛随前爪承重，尾巴在转向后收住。",
    first:"先复核双虎各 90 个映射节点与 V3 可见层。对照肩胛、髋部和足底连续帧，先修接地，再调跟随。旧卡若已失效，记录证据后跳过。",
    pass:"慢走、转弯、奔跑、扑落各录一段。建议支撑期足底离地误差 P95 ≤ 5 厘米，平路跟随稳定后间距 ≤ 3 米。不能靠瞬移、缩放或隐藏脚掌达标。",
    cards:{"tiger-skin":[5,7,6],"tiger-motion":[1,5,2,3,4],"tiger-skeleton":[1,2,3],"tiger-family":[1,2,3,4],"tiger-model":[1,2,3,4,5,6,7]}
  },
  {
    title:"风过竹雪", view:"stream", priority:"P1",
    aim:"一阵风先压低竹梢，雪从枝上滑落，芦苇和兰草随后各自回弹。风停后画面重新安静。",
    first:"锁定机位，依次给无风、阵风、停风。共用风向和时间，保留植株之间的相位差。先验证竹枝，再扩到两岸。",
    pass:"录到完整起落。枝叶积雪相对旋转不超过 0.1 弧度，无脱节、同步抽动或无风自抖。雪季与春季用同一岸线复拍。",
    cards:{bamboo:[4,5,6,1,7],"plants-dialog":[4,5,1,2,3],anzhi:[3,2,4,1]}
  },
  {
    title:"溪石生波", view:"stream", priority:"P1",
    aim:"溪水遇石分开，缓水映天，浅滩透底。爪触水才起细浪，离水后足迹沿湿岸淡去。",
    first:"先核对可见水面、河床、岸线与涉水查询是否同源。检查落脚位置后再发出水花与脚印，保留原有石头落座。",
    pass:"用同一路线对照晴雪两幕。浅滩、深潭、背流区能辨认，水花不穿石，干岸无水花，水下不留干脚印。",
    cards:{environment:[1,2,4,7],"tiger-habit":[5,6]}
  },
  {
    title:"林间相遇", view:"follow", priority:"P2",
    aim:"锦鸡先闻警，雪兔停听，幼虎回望。看不见猎物时允许放弃，安静相伴也能成为结尾。",
    first:"先做警戒与解除，再看追逐。Glimmer 提出意图，游戏根据距离、视线、饥饿和落脚条件裁决。对话只引用已发生的事件。",
    pass:"分别复演有猎物、无猎物、模型超时三种情况。警报能解除，追逐能结束，无隔石捕获；规则代行要有记录，恢复后不重复执行旧指令。",
    cards:{pheasant:[7,6,5,4,1,2,3],rabbit:[7,1,2,3,5],"tiger-habit":[1,2,3,4,7],"plants-dialog":[6,7]}
  }
];
export function mapPlan(assets){
  const index=new Map(assets.flatMap(asset=>(asset.issues||[]).map(issue=>[issue.id,{asset,issue}])));
  const rows=scenes.map(scene=>{
    const entries=[],missing=[];
    for(const [prefix,ids] of Object.entries(scene.cards))for(const id of ids){
      const key=prefix+'-'+id;
      if(index.has(key)){entries.push(index.get(key));index.delete(key);}
      else missing.push(key);
    }
    return {...scene,entries,missing};
  });
  return {rows,unassigned:[...index.values()]};
}
