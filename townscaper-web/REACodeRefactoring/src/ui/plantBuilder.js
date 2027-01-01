import {WFCPlantBuilder,plantNames,plantable} from '../life/WFCPlantBuilder.js';

export function mountPlantBuilder(world,commit){
 const panel=document.querySelector('#plant-builder');
 const density=panel.querySelector('input[type=range]'),seed=panel.querySelector('input[type=number]');
 const mode=panel.querySelector('select'),status=panel.querySelector('output');
 density.oninput=()=>panel.querySelector('b').textContent=density.value+'%';
 mode.onchange=()=>{panel.querySelector('#plant-brush').value=mode.value;};
 function update(){
   const counts=plantNames.map(()=>0);
   for(const c of world.cells)if(plantable(world,c))counts[(world.plants?.[c.id]??0)&7]++;
   status.textContent=counts.some(Boolean)?counts.map((n,i)=>n?plantNames[i]+' '+n:'').filter(Boolean).join(' · '):'请先生成草坪或沙滩';
 }
 function run(clear){
   if(!clear&&!seed.reportValidity())return;
   const before=world.snapshot();
   try{
     if(clear){
       const flow=world.riverFlow?.version===world.version?world.riverFlow:null;
       world.plants=new Uint16Array(world.cells.length);world.touch();
       if(flow)flow.version=world.version;
     }
     else WFCPlantBuilder(world,{seed:+seed.value,density:+density.value,mode:mode.value});

     commit(before);update();
   }catch(error){status.textContent=error.message;}
 }
 panel.querySelector('#plant-build').onclick=()=>run(false);
 panel.querySelector('#plant-clear').onclick=()=>run(true);
 panel.querySelector('#plant-next').onclick=()=>{seed.value=(+seed.value+1)%1000000;run(false);};
 return update;
}
