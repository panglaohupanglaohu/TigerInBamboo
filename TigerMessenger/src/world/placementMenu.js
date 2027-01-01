import {gameCityKey} from './workshopLots.js';
import {placePlan} from '../vendor/apostle-cities.js';
import {planKey} from './planKey.js';

export function placementMenu(save,select,note,getEditor){
 const button=document.createElement('button');
 button.textContent='预览工坊方案';button.hidden=true;button.id='place-builder';
 button.style.cssText='padding:6px;margin:5px;border-radius:6px;cursor:pointer';
 save.after(button);
 const dialog=document.createElement('dialog');
 dialog.style.cssText='margin:auto auto 5vh;border:0;border-radius:12px;padding:14px;color:#173d40;background:#fffdf5';
 dialog.innerHTML='<p></p><button value="apply">确认放置并保存</button> <button value="cancel">取消</button>';
 save.parentElement.append(dialog);
 button.onclick=()=>{
   let plan;
   try{plan=JSON.parse(localStorage.getItem(planKey));}catch{note.textContent='读取失败，请重新发送工坊方案';return;}
   if(!plan){note.textContent='请在工坊的「场景保存」点击「发送到游戏预览」';return;}
   const editor=getEditor();
   if(select.value==='apostles'){
     const district='apostle:'+(plan.district||'paris-quays');
     if(editor.target(district)?.state.city){select.value=district;select.onchange();}
   }
   const leaf=editor.target(select.value);
   if(!leaf?.state.city){note.textContent='请先选择一个城区';return;}
   const st=leaf.state,key=gameCityKey(st.id),root=editor.root;
   let before,last,snapshot,stale=false;
   const changed=e=>{if(e.key===key||e.key===null)stale=true;};
   function rollback(){
     if(!snapshot)return;
     if(stale)st.reload(localStorage.getItem(key));
     else leaf.restore(snapshot);
   }
   try{
     last=localStorage.getItem(key);
     before=[];root.capture(before,leaf);snapshot=before[0].snap;
     note.textContent='预览中 · 确认后才保存';
     const result=placePlan(st,plan,{preserveBuildings:true});
     st.wm.invalidate();st.refresh();
     dialog.querySelector('p').textContent=st.name+' · 预览 '+result.changed+' 格，避让 '+result.skipped+' 格。仅合并空地，保留已建房屋，可撤销。';
     dialog.querySelectorAll('button').forEach(b=>b.onclick=()=>dialog.close(b.value));
     dialog.returnValue='cancel';
     dialog.onclose=()=>{
       window.removeEventListener('storage',changed);
       try{
         if(stale||localStorage.getItem(key)!==last){stale=true;throw Error('城区已被其他窗口修改，请重新预览');}
         if(dialog.returnValue!=='apply'){rollback();note.textContent='已取消放置';return;}
         if(last)localStorage.setItem(key+':backup',last);
         if(!leaf.persist())throw Error('写入失败，请检查本机存储');
         root.undo.push(before);if(root.undo.length>60)root.undo.shift();root.redo.length=0;
         note.textContent='已保存到 '+st.name+' · 可撤销';
       }catch(error){rollback();note.textContent=error.message;}
     };
     dialog.showModal();window.addEventListener('storage',changed);
   }catch(error){rollback();note.textContent=error.message;}
 };
 return button;
}
