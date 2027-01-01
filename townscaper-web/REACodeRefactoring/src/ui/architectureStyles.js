import {harbours,mountStyles} from '../build/harbourStyle.js';
import {recall,paletteFor,storageKey} from '../build/styleMemory.js';

// Both editors use the same catalogue. The workshop can also follow a city recipe.
export function mountArchitectureStyles(panel,apply){
 const select=panel.querySelector('#harbour'),list=panel.querySelector('.style-list');
 const toggle=panel.querySelector('#style-toggle');
 const follow='auto';
 function sync(){
   for(const b of list.children)b.setAttribute('aria-pressed',String(b.value===select.value));
   toggle.textContent=(list.hidden?'展开':'收起')+'风格 · '+list.childElementCount;
 }
 function render(){
   const value=select.value;
   select.replaceChildren(new Option('跟随城市布局',follow));
   mountStyles(select,id=>{apply(id);sync();});
   list.replaceChildren();
   for(const option of select.options){
     if(option.value===follow)continue;
     const p=harbours[option.value],b=document.createElement('button');
     b.type='button';b.value=option.value;b.title=option.text;
     const chip=document.createElement('span');
     chip.style.background=p?'linear-gradient(135deg,'+p.harbour.roof+' 48%,'+p.colors[7]+' 48%)':'#ddd9cc';
     b.append(chip,option.text);
     b.onclick=()=>{select.value=b.value;select.onchange();};
     list.append(b);
   }
   select.value=value in harbours||value===''?value:follow;
   sync();
 }
 toggle.onclick=()=>{
   list.hidden=!list.hidden;
   toggle.setAttribute('aria-expanded',String(!list.hidden));
   sync();
 };
 render();
 window.addEventListener('storage',event=>{
   if(event.key!==storageKey)return;
   for(const {id,name,s} of recall()){
     if(/^style-\d+-\d+$/.test(id)&&!harbours[id])harbours[id]=paletteFor(name,s);
   }
   render();
 });
 return id=>{select.value=id;sync();};
}
