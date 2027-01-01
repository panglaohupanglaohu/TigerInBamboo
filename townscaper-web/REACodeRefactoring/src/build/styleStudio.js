import {features,nearestExample,fields,interpret,paletteFor,remember,sampleImage,hex,valid,recall} from './styleMemory.js';

export function mountStudio({view,world,editor,select,setStyle}){
 const panel=document.querySelector('#studio'),field=id=>panel.querySelector('#'+id);
 const message=panel.querySelector('output'),name=field('style-name'),image=field('sample');
 const ctx=image.getContext('2d',{willReadFrequently:true});
 let colors,roofType;
 const read=()=>({roofType,...colors&&{colors},...Object.fromEntries(fields.map(key=>{
   const f=field(key);
   return [key,f.type==='checkbox'?f.checked:f.type==='range'?Number(f.value):f.value];
 }))});
 function fill(s){
   colors=s.colors;roofType=s.roofType;
   for(const key of fields){
     const f=field(key);
     if(f.type==='checkbox')f.checked=s[key];else f.value=s[key];
   }
 }
 let original,sample,request=0,reference;
 function framePreview(){
   if(!panel.open)return;
   const w=innerWidth,h=innerHeight,margin=panel.getBoundingClientRect().right;
   if(w-margin>320)view.camera.setViewOffset(w,h,-margin/2,0,w,h);
   else view.camera.clearViewOffset();
 }
 window.addEventListener('resize',framePreview);
 function preview(){
   const s=read();
   const palette=paletteFor('预览',s);
   for(let lv=2;lv<=world.top(sample);lv++){
     if(world.isBuilt(sample,lv))world.finishes.set(sample.id+':'+lv,{palette,color:7});
   }
   view.worldMesh.invalidate();
   view.changed();
   field('degrees').textContent=Math.round(Math.atan(s.slope)*180/Math.PI)+'°';
   field('depth').textContent=Math.round(s.overhang*100);
 }
 function close(){
   request++;
   world.finishes=original.finishes;
   view.target.copy(original.target);view.distance=original.distance;
   view.worldMesh.invalidate();view.updateCamera();
   panel.close();view.camera.clearViewOffset();view.changed();
 }
 document.querySelector('#learn-style').onclick=()=>{
   reference=undefined;
   original={finishes:world.finishes,target:view.target.clone(),distance:view.distance};
   world.finishes=new Map(world.finishes);
   sample=world.cells.filter(c=>world.top(c)>=3&&world.topIsBuilt(c)).sort((a,b)=>b.cz-a.cz)[0]||world.cells[0];
   view.target.set(sample.cx,world.top(sample)*.32,sample.cz);view.distance=7;view.updateCamera();
   const p=world.brush.palette;
   field('base-name').textContent=select.selectedOptions[0].text;
   fill({colors:p.colors,wall:p.colors[7],roof:p.harbour?.roof||'#dc784e',trim:p.harbour?.door||'#5d4a3b',
     slope:1.3,overhang:.055,window:'mixed',timber:false,...p.architecture});
   panel.querySelector('details').open=false;
   name.value='';field('describe').value='';field('reference').value='';image.hidden=true;
   message.textContent='试用示例或上传一张建筑近照。取消可恢复原样。';
   panel.showModal();panel.scrollTop=0;framePreview();preview();
 };
 for(const k of fields)field(k).oninput=()=>{if(k==='wall')colors=undefined;preview();};
 field('cancel-style').onclick=close;
 panel.oncancel=e=>{e.preventDefault();close();};
 function parse(){
   const text=field('describe').value.trim();
   const known=recall().reverse().find(r=>r.name===text);
   const s=known?.s||interpret(text,{...read(),colors:undefined});
   if(!s){message.textContent='没识别出风格。试试白墙、红瓦、深檐、木构、拱窗等词。';return;}
   fill(s);preview();
   if(!name.value)name.value=text.slice(0,24);
   message.textContent=known?'已调用本机记住的配方。':'已按识别到的关键词预览，可继续调整。';
 }
 field('parse-style').onclick=parse;
 field('describe').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();parse();}};
 panel.querySelectorAll('[data-example]').forEach(b=>b.onclick=()=>{
   field('describe').value=b.dataset.example;name.value=b.textContent;parse();
 });
 field('reference').onchange=async e=>{
   const file=e.target.files[0],id=++request;
   if(!file)return;
   try{
     const bitmap=await createImageBitmap(file);
     if(id!==request){bitmap.close();return;}
     const ratio=240/Math.max(bitmap.width,bitmap.height);
     image.width=Math.max(1,Math.round(bitmap.width*ratio));image.height=Math.max(1,Math.round(bitmap.height*ratio));
     ctx.drawImage(bitmap,0,0,image.width,image.height);bitmap.close();
     image.hidden=false;
     const s=sampleImage(ctx.getImageData(0,0,image.width,image.height).data,image.width,image.height,{...read(),colors:undefined});
     reference=features(s);
     const match=nearestExample(reference,recall());
     fill(match?.s||s);preview();
     if(match){message.textContent='色彩和坡度接近「'+match.name+'」，已套用之前保存的调整，可继续修改。';return;}
     if(!name.value)name.value='参考图风格 '+(recall().length+1);
     message.textContent='已估算颜色和坡度。选择下方取色部位，再点图片可校正。';
   }catch{if(id===request)message.textContent='无法分析这张图片，请换一张清晰的建筑近照。';}
 };
 image.onclick=e=>{
   const box=image.getBoundingClientRect();
   const pixel=ctx.getImageData(Math.floor((e.clientX-box.left)*image.width/box.width),Math.floor((e.clientY-box.top)*image.height/box.height),1,1).data;
   if(pixel[3]){if(field('part').value==='wall')colors=undefined;field(field('part').value).value=hex(pixel);preview();}
 };
 field('commit-style').onclick=()=>{
   const s=read(),label=name.value.trim();
   if(!label){message.textContent='请先为这套配方命名。';name.focus();return;}
   if(!valid(s))return;
   let id;
   try{id=remember(label,s,reference);}catch{message.textContent='保存失败，请检查本机存储。';return;}
   select.add(new Option(label,id));
   close();setStyle(id);editor.styleSelected();
 };
}
