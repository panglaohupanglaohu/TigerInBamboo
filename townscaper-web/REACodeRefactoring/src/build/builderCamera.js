// Keep a single pointer owner so a camera gesture can never end as an edit.
export function mountBuilderCamera({canvas,view,pick,hover,edit,activeTool}){
  const cameraMode=document.querySelector('#camera-mode');
  const clear=()=>view.updateHover(null,'build');
  let drag=null,only=false;
  function frame(){
    clear();
    const ridge=view.town.recipe==='edinburgh';
    view.pitch=ridge ? .85 : .62;
    view.yaw=ridge?1.26:.42;
    view.frameTown();
    if(view.town.recipe==='karlsruhe'){
      view.pitch=1.27;view.yaw=0;view.distance*=1.22;view.target.y=.6;view.target.z+=.9;
    }
    if(view.town.recipe==='bohemia'){
      view.pitch=.55;view.yaw=.28;view.distance*=1.16;
      view.target.z+=.6;
    }
    if(!view.town.solid.some(Boolean)){
      view.target.set(0,.6,0);
      view.distance=30;
    }else view.distance*=ridge?1.37:1.26;
    view.updateCamera();
  }
  document.querySelector('#camera-home').onclick=frame;
  for(const b of document.querySelectorAll('[data-fan-view]'))b.onclick=()=>{
    clear();
    const palace=b.dataset.fanView==='palace';
    view.target.set(0,palace?1.5:1.1,palace?-5:9);
    view.distance=palace?18:10;
    view.pitch=palace?.46:.5;
    view.yaw=palace?-.24:.39;
    view.updateCamera();
  };
  cameraMode.onclick=()=>{
    only=!only;
    cameraMode.setAttribute('aria-pressed',String(only));
    document.body.classList.toggle('camera-only',only);
    cameraMode.textContent=only?'返回编辑':'仅看景';
    canvas.style.cursor=only?'grab':'crosshair';
    clear();
  };
  function cancel(){
    drag=null;
    canvas.style.cursor=only?'grab':'crosshair';
    clear();
  }
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button>2||drag)return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    const pan=e.button===1||(e.altKey&&e.button===0);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,
      pan,moved:false,mode:pan||only?null:activeTool()==='replace'?(e.button===0?'replace':null):e.button===2||e.shiftKey?'erase':activeTool()};
    if(!drag.mode)clear();
  };
  canvas.onpointermove=e=>{
    if(!drag){if(!only)hover(e);return;}
    if(drag.id!==e.pointerId)return;
    if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<=5)return;
    drag.moved=true;
    clear();
    const dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY;
    drag.lastX=e.clientX;drag.lastY=e.clientY;
    if(drag.pan){
      canvas.style.cursor='move';
      const scale=2*view.distance*Math.tan(view.camera.fov*Math.PI/360)/canvas.clientHeight;
      const right=view.target.clone().setFromMatrixColumn(view.camera.matrixWorld,0);
      const up=view.target.clone().setFromMatrixColumn(view.camera.matrixWorld,1);
      view.target.addScaledVector(right,-dx*scale).addScaledVector(up,dy*scale);
    }else{
      canvas.style.cursor='grabbing';
      view.yaw-=dx*.006;
      view.pitch=Math.max(.1,Math.min(1.45,view.pitch+dy*.005));
    }
    view.updateCamera();
  };
  canvas.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    const d=drag;
    cancel();
    if(d.mode&&!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<=5)edit(e,d.mode);
  };
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId)cancel();};
  window.addEventListener('blur',cancel);
  canvas.onpointerleave=clear;
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    if(drag)drag.moved=true;
    const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);
    const distance=Math.max(3,Math.min(95,view.distance*Math.exp(pixels*.0011)));
    // Scale the camera and its orbit target around the same picked world point.
    const anchor=pick(e)?.point;
    if(anchor)view.target.lerp(anchor,1-distance/view.distance);
    view.distance=distance;
    view.updateCamera();
    if(only||drag)clear();else hover(e);
  },{passive:false});
  return frame;
}
