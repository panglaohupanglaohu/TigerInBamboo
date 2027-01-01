/** Discovery for existing live controls. Counts controls, never source modules or algorithms. */
export function mountEnvironmentDiscovery(host){
 const body=host.querySelector('.environment-body');if(!body)return;
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const panel=el('div');panel.className='environment-discovery';const count=el('p');count.id='environment-control-count';count.setAttribute('role','status');
 const search=el('input');search.type='search';search.placeholder='搜索全部场景能力，如：倒影、描边、导航';search.setAttribute('aria-label','搜索全部场景能力');
 const actions=el('div');actions.className='environment-discovery-actions';const expand=el('button','展开可用分组'),collapse=el('button','收起分组');expand.type=collapse.type='button';actions.append(expand,collapse);
 const note=el('small','灰色项需切换场景或先开启依赖。');panel.append(count,search,actions,note);body.prepend(panel);
 const groups=[...body.querySelectorAll('details')],checkboxes=[...body.querySelectorAll('input[type=checkbox]')],labels=checkboxes.map(box=>({box,label:box.closest('label')})).filter(r=>r.label);
 const badges=new Map();for(const d of groups){const boxes=[...d.querySelectorAll('input[type=checkbox]')];if(!boxes.length)continue;const summary=d.querySelector(':scope>summary');const badge=el('small');badge.className='environment-group-count';summary.append(badge);badges.set(d,{badge,boxes});}
 const tabs=el('div');tabs.className='env-tabs';panel.prepend(tabs);
 const quick=el('div');quick.className='env-quick';panel.after(quick);
 const favorites=['backlit','outline','shadows','snow','clouds','cloudshadow','waves','birds','fog','butterflies'];
 const shortcuts=[];
 for(const id of favorites){
   const row=labels.find(({box})=>(box.dataset.environment||box.dataset.sceneControl)===id);
   if(!row)continue;
   const button=el('button',row.label.textContent.trim());button.type='button';
   if(id==='backlit')button.title='镜头迎向太阳时，栏杆与屋顶边缘出现暖光';
   button.onclick=()=>{row.box.click();sync();};
   quick.append(button);shortcuts.push([button,row.box]);
 }
 let mode='quick',beforeSearch=null;
 for(const [id,name] of [['quick','常用'],['on','已开启'],['all','全部能力']]){
   const button=el('button',name);button.type='button';button.dataset.mode=id;
   button.onclick=()=>{mode=id;search.value='';filter();};
   tabs.append(button);
 }
 function filter(){
   const q=search.value.trim().toLowerCase();
   const current=q?'all':mode,active=current==='on',compact=current==='quick';
   body.dataset.mode=current;
   for(const btn of tabs.children)btn.setAttribute('aria-pressed',String(btn.dataset.mode===current));
   quick.hidden=!compact;
   actions.hidden=note.hidden=current!=='all';
   if((q||active)&&!beforeSearch)beforeSearch=new Map(groups.map(d=>[d,d.open]));
   for(const {label,box} of labels)label.hidden=active?!box.checked:!!q&&!label.textContent.toLowerCase().includes(q);
   for(const d of [...groups].reverse()){
     const title=d.querySelector(':scope>summary')?.childNodes[0]?.textContent?.toLowerCase()||'';
     const rows=labels.filter(r=>d.contains(r.label));
     const titleMatch=!!q&&title.includes(q);
     if(titleMatch)for(const r of rows)r.label.hidden=false;
     const match=active?rows.some(r=>r.box.checked):!q||titleMatch||(rows.length?rows.some(r=>!r.label.hidden):d.textContent.toLowerCase().includes(q));
     d.hidden=!match;if((q||active)&&match)d.open=true;
   }
   if(!q&&!active&&beforeSearch){for(const [d,open]of beforeSearch)d.open=open;beforeSearch=null;}
 }
 filter();
 let checked='';
 function updateButtons(){
   for(const [b,box] of shortcuts){
     b.disabled=box.disabled;
     if(b.getAttribute('aria-pressed')!==String(box.checked))b.setAttribute('aria-pressed',String(box.checked));
   }
   const signature=checkboxes.map(b=>Number(b.checked)).join('');
   if(checked!==signature){checked=signature;if(mode==='on')filter();}
 }
 function sync(){updateButtons();const enabled=checkboxes.filter(b=>!b.disabled).length;const text=`全部 ${checkboxes.length} 个开关 · 当前可操作 ${enabled} · 场景/依赖受限 ${checkboxes.length-enabled}`;if(count.dataset.signature!==text){count.replaceChildren(el('span','全部 '+checkboxes.length+' 个开关'),el('span','当前可操作 '+enabled),el('span','受限 '+(checkboxes.length-enabled)));count.dataset.signature=text;}count.dataset.total=checkboxes.length;count.dataset.available=enabled;
  for(const {badge,boxes}of badges.values()){const available=boxes.filter(b=>!b.disabled).length,next=` ${boxes.length} 项 · 可用 ${available}`;if(badge.textContent!==next)badge.textContent=next;}
 }
 search.oninput=filter;expand.onclick=()=>{for(const d of groups)if(!d.hidden&&(!badges.has(d)||badges.get(d).boxes.some(b=>!b.disabled)))d.open=true;};collapse.onclick=()=>{search.value='';filter();for(const d of groups)d.open=false;};
 const timer=setInterval(sync,500);sync();return{sync,dispose(){clearInterval(timer);panel.remove();for(const {badge}of badges.values())badge.remove();}};
}
