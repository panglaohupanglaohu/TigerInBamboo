import {buildQuadGrid} from '/Users/panglaohu/Downloads/TigerInBamboo/TigerMessenger/src/vendor/townscaper-rea-refactoring/src/core/grid.js';
import {World} from '/Users/panglaohu/Downloads/TigerInBamboo/TigerMessenger/src/vendor/townscaper-rea-refactoring/src/core/world.js';
import {WorldMesh} from '/Users/panglaohu/Downloads/TigerInBamboo/TigerMessenger/src/vendor/townscaper-rea-refactoring/src/world/worldmesh.js';
import {PALETTES} from '/Users/panglaohu/Downloads/TigerInBamboo/TigerMessenger/src/vendor/townscaper-rea-refactoring/src/core/palette.js';

const grid=buildQuadGrid({radius:6,hexSize:1});
const world=new World(grid);
world.palette=PALETTES.town;
world.deepPlinth=1.6;
// 中心一格盖 2 层
const cells=[...grid.cells];
const center=cells.reduce((a,b)=>Math.hypot(b.cx,b.cz)<Math.hypot(a.cx,a.cz)?b:a);
world.fill(center,2,{});
const wm=new WorldMesh(world,{levelHeight:0.5});
wm.bake=false;   // 先不看烘焙，看原始顶点色
wm.rebuild();
const pos=wm.geometry.attributes.position,col=wm.geometry.attributes.color;
if(!pos||!col){console.log('no attrs',Object.keys(wm.geometry.attributes));process.exit(1);}
// 收集 y<0 的顶点（水下基座）按深度分桶
const buckets={};
for(let i=0;i<pos.count;i++){
  const y=pos.getY(i);
  if(y>=-0.001)continue;
  const k=(Math.round(y*10)/10).toFixed(1);
  (buckets[k]??={n:0,r:0,g:0,b:0});
  const bk=buckets[k];
  bk.n++;bk.r+=col.getX(i);bk.g+=col.getY(i);bk.b+=col.getZ(i);
}
console.log('total verts',pos.count,'underwater buckets:');
for(const k of Object.keys(buckets).sort((a,b)=>a-b)){
  const bk=buckets[k];
  console.log('y≈'+k,'n='+bk.n,'rgb',(bk.r/bk.n).toFixed(3),(bk.g/bk.n).toFixed(3),(bk.b/bk.n).toFixed(3));
}
// 对照：y 0..0.5（水上基座排）
const above={n:0,r:0,g:0,b:0};
for(let i=0;i<pos.count;i++){
  const y=pos.getY(i);
  if(y<0.01||y>0.45)continue;
  above.n++;above.r+=col.getX(i);above.g+=col.getY(i);above.b+=col.getZ(i);
}
if(above.n)console.log('above-water plinth rgb',(above.r/above.n).toFixed(3),(above.g/above.n).toFixed(3),(above.b/above.n).toFixed(3),'n='+above.n);
// 参考：stoneDark/stone 的线性值
// 逐格函数路径：deep 应为函数返回值
world.deepPlinth=()=>2.2;
const wm2=new WorldMesh(world,{levelHeight:0.5});wm2.bake=false;wm2.rebuild();
const p2=wm2.geometry.attributes.position;let minY=99;for(let i=0;i<p2.count;i++)minY=Math.min(minY,p2.getY(i));
console.log('function deepPlinth minY',minY.toFixed(2),'(expect ≈ -1.1 = 2.2×0.5)');
world.deepPlinth=0;
const wm3=new WorldMesh(world,{levelHeight:0.5});wm3.bake=false;wm3.rebuild();
const p3=wm3.geometry.attributes.position;let minY3=99;for(let i=0;i<p3.count;i++)minY3=Math.min(minY3,p3.getY(i));
console.log('deepPlinth off minY',minY3.toFixed(2),'(expect >= 0 无水下几何)');
import('three').then(T=>{
  for(const h of ['6d6f76','8d8f95','21525e'])console.log(h,'linear',new T.Color(h).r.toFixed(3),new T.Color(h).g.toFixed(3),new T.Color(h).b.toFixed(3));
});
