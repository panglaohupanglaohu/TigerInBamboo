import {resourceGraph} from '../pipeline-engine/resources.js';

// Planning contracts. Only entries from Worker catalogues may be executed.
const node=(name,reads,writes,note)=>({id:name,reads:reads.split(' '),writes:writes.split(' '),note});
export const directions=['空间基座','自然地貌','水文系统','形态算法','生态系统','构筑语法','交通与行为','美学评价'];
// Learning references only, never inferred as executable Worker dependencies.
export const references={
 '空间基座':['grid.kinds','planet.grid-subdivision'],
 '自然地貌':['terrain.island-caves','grid.contours'],
 '水文系统':['relief.river','relief.rivernav'],
 '形态算法':['wfc.mesh-adjacency','wfc.prefab-force'],
 '生态系统':['vegetation.layers'],
 '构筑语法':['building.sites','build.multitile-tower'],
 '交通与行为':['navigation.visibility','relief.rivernav'],
 '美学评价':['lines.view-modes','lines.dark-contour']
};
// A module test or a single lake trial does not establish cross-scene acceptance.
export const progress={
 '空间基座':['湖岸局部验证','岸点四向往返和存档列核对','三轮细分后锁点保持、悬垂复验'],
 '自然地貌':['局部地形','湖盆边缘的水下缓台与岸坡','山脊、谷地、海盆联合生成及侵蚀沉积'],
 '水文系统':['湖岸局部验证','连通水域裁切与均匀降雨汇流','上游支流、溢流、河口冲淤和桥位联动'],
 '形态算法':['局部验证','岸带元胞和 WFC，岸线曲率取样','锁线平滑与道路、构筑共用约束验收'],
 '生态系统':['局部验证','坡度和汇流限制草灌乔分布','土壤、水分时序与多季群落演替'],
 '构筑语法':['实景对照','同地台切换柱网亭廊与拱券屋架，保留桥面','院落组合、工业结构和完整角色通行验收'],
 '交通与行为':['分项实现','已有道路、编队和导航模块','水系变化后重新选桥、船舶避让和跨区实走'],
 '美学评价':['同机位对照','湖岸水位与植被对照','轮廓、疏密、留白、色彩、视线评价及人工采用']
};
export const changes=['原网格','上游坡势','水位','形态规则','植被种子','建筑风格','队形','机位'];

export function landscapeGraph(style){
 if(!['中式亭廊','西式拱廊','蒸汽工坊'].includes(style))throw Error('未知构筑方案（仅推演）');
 return resourceGraph([
  node('空间基座','原网格 尺度 锁点','定位表 邻接','三角面、六邻、四边地块与体素列往返定位'),
  node('形态算法','邻接 形态规则 锁点','拼接约束 演替规则 曲率约束','共享 WFC 邻接、元胞演替与锁线平滑规则'),
  node('自然地貌','定位表 上游坡势 曲率约束','高程 坡度','山脊、谷地、崖线与海盆，保留岩岬折角'),
  node('水文系统','高程 邻接 水位 出口','汇流 岸线 冲淤面','复算冲淤后的连通水域，无闭盆跳过成湖'),
  node('生态系统','坡度 汇流 岸线 土壤 植被种子 演替规则 拼接约束','林缘','以坡湿条件限制演替，校验林缘邻接'),
  node('道路与地块','定位表 冲淤面 岸线 拼接约束 曲率约束','主路 桥位 地块','保护桥头和门槛，检查跨岸连通'),
  node('聚落生长','林缘 主路 地块 演替规则','院落 街巷','检查植被退让、院落留白与临街入口'),
  node('构筑语法','院落 街巷 建筑风格 拼接约束','结构方案','同一地块切换构造，保留主路和桥位'),
  node(style,'结构方案 地块','构件 局部碰撞',({'中式亭廊':'柱网、开间、廊道与檐曲','西式拱廊':'承重墙、拱券与屋架','蒸汽工坊':'钢架、设备与管道净空'})[style]),
  node('交通与行为','主路 桥位 岸线 街巷 局部碰撞','通行图','复查过桥、入户、船舶避让与通行净空'),
  node('跨区奔袭','通行图 队形','编队轨迹','核对人字阵两翼和返程'),
  node('场景组合','构件 林缘 冲淤面 编队轨迹','场景版本','网格、碰撞、导航绑定同一版本'),
  node('美学评价','场景版本 机位 光照','对照结果','固定视角比较轮廓、疏密、留白、色彩与视线'),
  node('物理验证','场景版本 通行图 锁点','验证结果','碰撞、支撑、锁点和角色实走'),
  node('采用与回流','对照结果 验证结果 人工确认','下一版经验','人工采用后归档，供下一版本参考')
 ]);
}

export function growthResources(request,site){
 const root=document.createElement('div');
 root.dataset.growthResources='';
 root.style.cssText='background:#122d32;color:#e6f1eb;border-radius:12px;padding:16px;margin:12px 0;line-height:1.7;font-size:14px';
 const make=(host,tag,text)=>{const e=document.createElement(tag);e.textContent=text;host.append(e);return e;};
 make(root,'strong','八个方向 · 跨场景整体验收 0 / 8');
 const review=make(root,'details','');
 make(review,'summary','查看八项进度与待验收内容').style.color='#cde7df';
 for(const name of directions){
  const [state,done,missing]=progress[name];
  const item=make(review,'div','');
  item.style.cssText='border-top:1px solid #547576;padding:6px 0';
  make(item,'strong',name+' · '+state);
  make(item,'div','已有　'+done);
  make(item,'div','待验　'+missing).style.color='#ffda9e';
 }
 make(root,'div','改动一处，哪些能力需要重算？');
 const row=make(root,'div','');
 row.style.cssText='display:flex;flex-wrap:wrap;gap:10px;margin:8px 0';
 function select(title,list,def){
  const l=make(row,'label',title+'　'),s=make(l,'select','');
  s.setAttribute('aria-label',title);
  for(const v of list)s.add(new Option(v,v));
  s.value=def;s.onchange=render;return s;
 }
 const change=select('变更资源',changes,'上游坡势'),style=select('构筑方案',['中式亭廊','西式拱廊','蒸汽工坊'],'中式亭廊');
 if(request){
  make(row,'label','中式木台选址　').append(site.select);
  const open=make(row,'button','在湖岸对照构筑');
  const build=make(row,'button','点按搭建中式亭廊');
  build.type='button';
  const trail=make(row,'button','直接编辑松风栈道');
  trail.type='button';trail.dataset.editTrail='apostles';
  trail.onclick=async()=>{
   try{
    const {openShoreLive}=await import('./shore-live.js');
    await openShoreLive(request,trail,'trail','apostles-mountain');
   }catch(e){hint.textContent=e.message;}
  };
  const trailLink=make(row,'a','实走松风栈道 ↗');
  trailLink.href='./?tour=mountain-song';trailLink.target='_blank';trailLink.rel='noopener';
  trailLink.style.cssText='color:inherit;text-decoration:underline;padding:6px';
  build.onclick=async()=>{
   try{
    const {openShoreLive}=await import('./shore-live.js');
    await openShoreLive(request,build,'bays',site.id);
   }catch(e){hint.textContent=e.message;}
  };
  const hint=make(root,'small','');
  open.type='button';hint.style.color='#ffda9e';
  const update=()=>{
   trail.disabled=!site.ready;trail.hidden=trailLink.hidden=site.id!=='apostles-mountain';
   build.disabled=!site.ready;
   open.disabled=!site.ready||style.value==='蒸汽工坊';
   if(!site.ready){hint.textContent=`正在加载${site.label}，场景就绪后可查看实景和搭建。`;return;}
   if(site.id==='apostles-mountain'){hint.textContent='后排左台点按建亭，相邻成廊，再点加层。点「铺山地栈道」转到前排左台，重新选点或沿松风原线逐段铺设，保存后信使可登山。';return;}
   hint.textContent=open.disabled?'工业结构仍在规划中，未接入实景。':'中式木台：左键建造或加层，右键撤一层。各处草稿独立保存，不改游戏存档。';
  };
  style.addEventListener('change',update);site.subscribe(update);
  open.onclick=async()=>{
   try{
    const {openShoreLive}=await import('./shore-live.js');
    await openShoreLive(request,open,style.value==='中式亭廊'?'east':'west',site.id);
   }catch(e){hint.textContent=e.message;}
  };
 }
 const list=make(root,'div',''),info=make(root,'div','');
 info.setAttribute('aria-live','polite');

 function render(){
  const graph=landscapeGraph(style.value),impact=graph.impact([change.value]);
  list.replaceChildren();
  const focus=graph.order.find(n=>n.id===impact.rebuild[0]);
  const buttons=new Map();
  function detail(n){
   for(const [b,k] of buttons)b.setAttribute('aria-pressed',String(k===n));
   info.replaceChildren();
   make(info,'strong',n.id+' · '+(impact.rebuild.includes(n.id)?'需要重算':'可以保留'));
   make(info,'div','读取　'+n.reads.join('、')+'　 →　产出　'+n.writes.join('、'));
   make(info,'div',n.note);
   if(progress[n.id])make(info,'div',progress[n.id][0]+'　·　待验　'+progress[n.id][2]).style.color='#ffda9e';
   if(references[n.id])make(info,'small','学习来源　'+references[n.id].join(' · ')).style.color='#bdd5d5';
  }
  for(const [title,group] of [['P0',directions.slice(0,4)],['P1',directions.slice(4)]]){
   const line=make(list,'div',title+'　');
   for(const name of group){
    const n=graph.order.find(x=>x.id===name),b=make(line,'button',name);
    b.type='button';b.style.cssText='margin:3px;padding:4px 10px;border-radius:6px;border:1px solid #6a9390;background:'+(impact.rebuild.includes(name)?'#ffcf82;color:#392a14':'#204348;color:#edf9f1');
    b.onclick=()=>detail(n);buttons.set(b,n);
   }
  }
  make(list,'div','重算顺序　'+impact.rebuild.join(' → ')).style.cssText='margin-top:10px;color:#ffda9e';
  make(list,'div','保留　'+impact.keep.join('、')).style.color='#b4d8cf';
  info.style.cssText='margin-top:10px;border-top:1px solid #547576;padding-top:8px';
  detail(focus);
 }
 render();
 make(root,'small','以上为依赖推演，橙色表示受影响。下方实景跟随木台选址，岸景试算仅适用于莫西斯湖。').style.color='#bdd5d5';
 return root;
}
