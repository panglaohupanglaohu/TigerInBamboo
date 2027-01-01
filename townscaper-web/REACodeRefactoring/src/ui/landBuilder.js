import {defaults,sceneLabel} from './gameScenes.js';
import {landscapes} from '../terrain/WFCLandBuilder.js';

export function mountLandBuilder(generate,onSelect){
 const panel=document.createElement('section');
 panel.id='land-builder';panel.className='panel';panel.hidden=true;
 panel.innerHTML=`
 <strong>WFCLandBuilder</strong><label>地貌 <select aria-label="地貌方案"></select></label>
 <label>种子 <input type="number" min="0" max="999999" value="7"></label>
 <button type="button" id="site-terrain">按原景生成</button><button type="button" id="land-build">生成地形</button><button type="button" id="land-next">换种子</button>
 <label>季节 <select id="land-season"><option value="spring">春 · 新绿</option><option value="summer" selected>夏 · 青荫</option><option value="autumn">秋 · 蜜杏</option><option value="winter">冬 · 霜蓝</option></select></label>
 <details><summary>地形参数</summary><div></div></details>
 <div class="brush-row">
 <label>左键笔刷 <select id="land-brush"><option value="hill">山坡</option><option value="river">河流</option><option value="cliff">峭壁</option><option value="beach">沙滩</option><option value="grass">草坪</option><option value="smooth">柔化</option><option value="lower">降低</option></select></label>
 <label>范围 <select id="land-radius"><option value="0">单格</option><option value="1">小</option><option value="2" selected>中</option><option value="3">大</option></select></label>
 <label>日照方向 <input id="slope-sun" type="range" min="-180" max="180" step="5" value="0" style="width:90px;accent-color:#155958"></label>
 <small>右键单击降一层或清除河水 · 右键拖动旋转 · Shift 批量降低</small></div>
 <output role="status"></output>`;
 document.querySelector('#builder-stack').append(panel);
 const list=panel.querySelector('select'),seed=panel.querySelector('input'),status=panel.querySelector('output');
 for(const [id,[name]] of Object.entries(landscapes))list.add(new Option(id==="apostles"?"海蚀崖":name,id));
 list.value=defaults.plan;
 const saved=new URLSearchParams(location.search);
 if(landscapes[saved.get('landPlan')])list.value=saved.get('landPlan');
 if(/^\d{1,6}$/.test(saved.get('landSeed')))seed.value=saved.get('landSeed');
 const inputs={};
 for(const [key,name,min,max] of [['height','山高上限',4,12],['rivers','河流',0,3],['beach','沙滩宽度',1,4],['passes','坡面松弛',0,12]]){
  const label=document.createElement('label');
  label.innerHTML=name+' <input type="range" min="'+min+'" max="'+max+'"><span></span>';
  panel.querySelector('details div').append(label);
  const input=inputs[key]=label.querySelector('input');
  input.dataset.landParam=key;
  input.oninput=()=>label.lastChild.textContent=input.value;
 }
 function preset(){
  Object.values(inputs).forEach((input,i)=>{input.value=landscapes[list.value][i+1];input.oninput();});
 }
 preset();
 for(const [k,input] of Object.entries(inputs)){input.value=saved.get('land_'+k)??defaults[k];input.oninput();}
 function build(){
  if(!seed.value||!seed.reportValidity())return;
  return generate(+seed.value,{plan:list.value,...Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,+i.value]))});
 }
 const brush=panel.querySelector('#land-brush'),radius=panel.querySelector('#land-radius');
 brush.onchange=()=>{radius.value=({river:'0',cliff:'1',beach:'1',grass:'1'})[brush.value]??'2';};
 list.onchange=preset;
 const site=panel.querySelector('#site-terrain');
 site.title=sceneLabel+' · '+landscapes[defaults.plan][0];
 site.onclick=()=>{
   const prior=[list.value,...Object.values(inputs).map(input=>input.value)];
   list.value=defaults.plan;preset();
   if(!build()){
     list.value=prior[0];
     Object.values(inputs).forEach((input,i)=>{input.value=prior[i+1];input.oninput();});
   }
 };
 panel.querySelector('#land-build').onclick=build;
 panel.querySelector('#land-next').onclick=()=>{seed.value=(+seed.value+1)%1000000;status.textContent="待用种子 "+seed.value+" · 当前场景未变，点生成地形后生效";};
 const tabs=document.querySelector('#builder-tabs');
 function select(id){
   for(const button of tabs.children){
     const key=button.getAttribute('aria-controls');
     document.getElementById(key).hidden=key!==id;
     button.setAttribute('aria-pressed',String(key===id));
   }
   document.querySelector('#examples').open=false;
   onSelect(id);
 }
 for(const button of tabs.children)button.onclick=()=>select(button.getAttribute('aria-controls'));
 return (scene,report)=>{
  select(scene==='terrain'?panel.id:'wfc-home');
  if(report)seed.value=report.seed;
  status.textContent=report?'峰高 '+report.peak+' 层 · 草坪 '+report.grass+' 格 · '+report.rivers+' 条河 · 沙地 '+report.sand+' 格':'当前地形 · 生成前可调整参数';
 };
}
