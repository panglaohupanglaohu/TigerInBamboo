// 1168168400155267072 irregular-grid AO, 1258421104756097029 shore splash.
// View settings only. Changing the comparison must not regenerate the world.
export function mountSurfaceControls(host,view){
 const panel=document.createElement('details');
 panel.className='builder-surface';
 panel.innerHTML='<summary>光影与水花</summary><div><label>环境遮蔽 <select aria-label="环境遮蔽"><option value="flat">平色</option><option value="up">朝上法线</option><option value="vertex">顶点遮蔽</option><option value="directional">方向遮蔽</option></select></label><label>水花 <select aria-label="水花"><option value="crown">冠状</option><option value="plain">环形</option></select></label></div>';
 const [ao,splash]=panel.querySelectorAll('select'),wm=view.worldMesh;
 ao.value=wm.bakeLightingOptions?.aoMode??'vertex';
 splash.value=view.effects.splashStyle;
 ao.onchange=()=>{
   wm.setBakeLighting({...wm.bakeLightingOptions,aoMode:ao.value});
   view.changed();
 };
 splash.onchange=()=>view.effects.setSplashStyle(splash.value);
 host.append(panel);
}
