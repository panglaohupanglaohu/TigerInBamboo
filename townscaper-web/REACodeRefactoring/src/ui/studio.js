export function mountStudio(toast){
 const drawer=document.querySelector('#studio'),toggle=document.querySelector('#studio-toggle');
 const show=open=>{
   drawer.hidden=!open;
   toggle.setAttribute('aria-expanded',String(open));
 };
 toggle.onclick=()=>show(drawer.hidden);
 document.querySelector('#studio-close').onclick=()=>show(false);
 document.querySelector('#view').addEventListener('pointerdown',()=>show(false));
 document.addEventListener('keydown',e=>{if(e.key==='Escape')show(false);});
 const full=document.querySelector('#full');
 full.onclick=async()=>{
   try{
     if(document.fullscreenElement)await document.exitFullscreen();
     else await document.documentElement.requestFullscreen();
   }catch{toast('当前浏览器未允许全屏');}
 };
 document.addEventListener('fullscreenchange',()=>full.textContent=document.fullscreenElement?'退出全屏':'全屏');
}
