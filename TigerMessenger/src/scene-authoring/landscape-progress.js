import {growthResources} from './growth-resources.js';
import { roadmap } from './growth-roadmap.js';

import { shoreCheck } from './shore-check.js';
import {yingzaoPanel} from './yingzao-panel.js';

export function landscapeProgress(request) {
  const select=document.createElement('select');
  select.setAttribute('aria-label','中式木台选址');
  for(const [label,id] of [['月湖','moon-lake'],['苔庭','moss'],['十二门徒 · 山地','apostles-mountain'],['十二门徒','apostles'],['莫西斯湖','morris-lake']])
    select.add(new Option(label,id));
  const SITE_KEY='tm.portico.site.v1';
  try{const saved=localStorage.getItem(SITE_KEY);if(saved&&[...select.options].some(o=>o.value===saved))select.value=saved;}catch{}
  // Explicit links open the requested site without replacing a saved preference.
  const directTrail=new URLSearchParams(location.search).get('editTrail')==='apostles';
  if(directTrail)select.value='apostles-mountain';
  let pendingTrail=directTrail;
  const listeners=[];
  const site={select, get id(){return select.value;},get label(){return select.selectedOptions[0].text;},
    ready:false,subscribe(fn){listeners.push(fn);fn();}};
  let registered=new Set();
  function updateSite(){
    site.ready=registered.has(site.id==='apostles-mountain'?'apostles':site.id);
    listeners.forEach(fn=>fn());
  }
  select.onchange=()=>{pendingTrail=false;try{localStorage.setItem(SITE_KEY,select.value);}catch{}updateSite();};
  const d = document.createElement('details');
  d.open = true;
  d.style.cssText = 'margin:1em 0;font-family:system-ui,sans-serif;';

  // summary
  const sum = document.createElement('summary');
  sum.style.cssText = 'cursor:pointer;font-size:1.1em;font-weight:600;';
  const passed = roadmap.filter(n => n.stage === '实景验收').length;
  sum.textContent = `跨场景能力规划 ${passed}/${roadmap.length} 实景验收`;
  d.appendChild(sum);

  // disclaimer
  const note = document.createElement('p');
  note.style.cssText = 'font-size:.75em;color:#62584a;margin:.3em 0 .6em;';
  note.textContent = '规划与验收记录 · 不计入可执行能力。Astra 规划和复核，Glimmer-1.5 实现细节。';
  d.appendChild(note);d.appendChild(growthResources(request,site));

  const message=document.createElement('small');
  const panel=yingzaoPanel(request&&async function(method,button){
    message.textContent='';
    if(!site.ready){message.textContent=`正在加载${site.label}，请稍后重试。`;return;}
    try{
      const {openShoreLive}=await import('./shore-live.js');
      await openShoreLive(request,button,'bays',site.id,method);
    }catch(e){message.textContent=e.message;}
  });
  panel.append(message);
  d.append(panel);
  if(request)d.appendChild(shoreCheck(request,3,site));
  // grid
  const grid = document.createElement('div');
  grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:.6em;';
  d.appendChild(grid);

  const stageMap = new Map();
  roadmap.forEach(n => stageMap.set(n.id, n.stage));

  roadmap.forEach(node => {
    const card = document.createElement('div');
    card.style.cssText = 'background:#faf6ee;border:1px solid #ddd;border-radius:6px;padding:1em;font-size:.85em;';

    // id + title + stage
    const head = document.createElement('p');
    head.style.cssText = 'margin:0 0 .25em;font-weight:600;';
    head.textContent = `${node.id} ${node.title}【${node.stage}】`;
    card.appendChild(head);

    // evidence
    const ev = document.createElement('p');
    ev.style.cssText = 'margin:.15em 0;color:#62584a;';
    ev.textContent = `证据 ${node.evidence}`;
    card.appendChild(ev);

    // next
    const nx = document.createElement('p');
    nx.style.cssText = 'margin:.15em 0;color:#333;';
    nx.textContent = `下一步 ${node.next}`;
    card.appendChild(nx);

    // task
    if (node.task) {
      const tk = document.createElement('p');
      tk.style.cssText = 'margin:.15em 0;color:#62584a;font-size:.9em;';
      tk.textContent = `任务 ${node.task}`;
      card.appendChild(tk);
    }

    if(request&&node.id==='04'){
      const btn=document.createElement('button'),msg=document.createElement('p');
      btn.type='button';btn.textContent='实景对照亭廊与拱廊';
      site.subscribe(()=>{btn.disabled=!site.ready;msg.textContent='';});
      btn.onclick=async()=>{
        msg.textContent='';
        try{const m=await import('./shore-live.js');await m.openShoreLive(request,btn,'east',site.id);}
        catch(e){msg.textContent=e.message;}
      };
      card.append(btn,msg);
    }

    // upstream pending
    const pending = node.requires.filter(r => stageMap.get(r) !== '实景验收');
    if (pending.length) {
      const up = document.createElement('p');
      up.style.cssText = 'margin:.15em 0;color:#b45309;font-size:.8em;';
      const titles = pending.map(r => {
        const dep = roadmap.find(n => n.id === r);
        return `${r} ${dep ? dep.title : ''}`;
      });
      up.textContent = `接入前待验 ${titles.join('、')}`;
      card.appendChild(up);
    }

    // nested details
    const det = document.createElement('details');
    det.style.cssText = 'margin-top:.3em;font-size:.96em;';
    const dSum = document.createElement('summary');
    dSum.style.cssText = 'cursor:pointer;color:#666;';
    dSum.textContent = '展开详情';
    det.appendChild(dSum);

    const fields = [
      ['读取', node.read],
      ['产出', node.write],
      ['保护', node.protect],
      ['通过条件', node.gate]
    ];
    fields.forEach(([label, val]) => {
      const p = document.createElement('p');
      p.style.cssText = 'margin:.15em 0;';
      p.textContent = `${label} ${val}`;
      det.appendChild(p);
    });


    card.appendChild(det);
    grid.appendChild(card);
  });

  return {element:d,setScenes(rows){
    registered=new Set(rows?.map(s=>s.id));
    if(site.ready!==registered.has(site.id==='apostles-mountain'?'apostles':site.id))updateSite();
    if(pendingTrail&&site.ready&&d.isConnected){
      pendingTrail=false;
      d.querySelector('[data-edit-trail]')?.click();
    }
  }};
}
