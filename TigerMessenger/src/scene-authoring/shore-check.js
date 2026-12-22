import {shoreMap} from './shore-map.js';

export function shoreCheck(request, initialDepth = 3, site) {
  const sec = document.createElement('section');
  sec.dataset.shoreCheck = '';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = '核验莫西斯湖实景岸线';

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.textContent = '清除结果';
  clearBtn.hidden = true;

  const select = document.createElement('select');
  select.setAttribute('aria-label', '岸线核验步骤');
  for (let i = 0; i <= 4; i++) {
    const opt = document.createElement('option');
    opt.value = String(i);
    opt.textContent = i === 0 ? '只核对地块' : `核对后筛查 ${i} 圈`;
    select.appendChild(opt);
  }
  select.value = String(initialDepth);

  const note = document.createElement('p');


  const out = document.createElement('output');
  Object.assign(out.style, { display: 'block', whiteSpace: 'pre-line', overflowWrap: 'anywhere' });
  out.setAttribute('aria-live', 'polite');

  const rounds=document.createElement('select');
  rounds.setAttribute('aria-label','岸带元胞轮次');
  for(let n=0;n<=4;n++)rounds.add(new Option(n?n+' 轮演替':'种子对照',String(n)));
  rounds.value='2';
  const grow=document.createElement('button');
  grow.type='button';grow.textContent='预览莫西斯湖自然岸景';
  const water=document.createElement('select');
  water.setAttribute('aria-label','岸景水位');
  for(const [n,v] of [['当前水位',0],['低水位 −0.40 m',-.4],['高水位 +0.35 m',.35]])water.add(new Option(n,String(v)));
  const title=document.createElement('h3');
  title.textContent='水文与海岸 · 莫西斯湖';
  const audit=document.createElement('details'),summary=document.createElement('summary');
  summary.textContent='查看引擎回执与地块核对';
  audit.append(summary);
  const live=document.createElement('button');
  live.type='button';live.textContent='查看游戏 3D 实景';live.className='primary';
  live.onclick=async()=>{
    live.disabled=true;
    try{
      const {openShoreLive}=await import('./shore-live.js');
      const id=site?.id??'morris-lake';
      await openShoreLive(request,live,id==='morris-lake'?'bank':'bays',id);
    }
    catch(e){out.textContent=e.message;}
    finally{live.disabled=site?!site.ready:false;}
  };
  const auditNote='3D 实景显示游戏当前水位。水位和演替选项仅用于岸景试算，核验按钮显示地块图。';
  note.textContent=auditNote;
  sec.append(title,live,water,rounds,grow,select,btn,clearBtn,note,out,audit);
  for(const el of [live,water,rounds,grow,select,btn])el.style.margin='0 6px 6px 0';
  audit.hidden=true;
  site?.subscribe(()=>{
    resetView();
    const morris=site.id==='morris-lake';
    title.textContent=site.id==='apostles-mountain'?'山地营造 · 岩台实景':'水文与海岸 · '+site.label;
    live.disabled=!site.ready;
    for(const el of [water,rounds,grow,select,btn]){
      el.hidden=!morris;
      el.disabled=!site.ready;
    }
    note.textContent=!site.ready?`正在加载${site.label}…`:morris?auditNote:
      `实景定位到${site.label}木台，可直接点按搭建。滚轮缩放，右键拖动平移。`;
  });

  function resetView() {
    sec.querySelector('figure')?.remove();
    audit.hidden=true;audit.open=false;
    audit.replaceChildren(summary);
    out.textContent = '';
    clearBtn.hidden = true;
  }

  select.addEventListener('change', resetView);

  clearBtn.addEventListener('click', resetView);

  water.onchange=rounds.onchange=resetView;
  btn.onclick=()=>run(false);
  grow.onclick=()=>run(true);
  async function run(preview){
    if(site)site.select.disabled=true;
    live.disabled=water.disabled=grow.disabled=rounds.disabled=true;
    if(preview&&+select.value<1)select.value='3';
    resetView();
    btn.disabled = true;
    select.disabled = true;
    out.textContent = '正在核验…';
    try {
      const r = await request('shore.audit', { depth: Number(select.value),rounds:preview?+rounds.value:null,offset:preview?+water.value:0 });
      const lines = [];
      const g=r.town?.ring?.growth;
      if(g)lines.push('可生长 '+g.eligible+' 个岸点 · 种子 '+g.seeds+' → 乔木 '+g.tree+' / 灌木 '+g.shrub+' / 草地 '+g.grass+' · 排除 '+g.locked+' 点');


      if (r.engine) {
        lines.push(`引擎 ${r.engine.name} planHash=${r.engine.planHash.slice(0, 10)}`);
        if (Array.isArray(r.report)) {
          for (const step of r.report) {
            lines.push(`${step.id} ${step.count}`);
          }
        }
      }

      lines.push(
        `总面数 ${r.sourceFaces}`,
        `裁切水面面数 ${r.waterFaces}`,
        `闭环数 ${r.loops}`,
        `岸线采样（含闭合点） ${r.shorePoints}`,
        `四向往返最大误差 ${r.maxError.toExponential(3)} m`
      );

      if (r.town) {
        const t = r.town;
        if (preview) {
          const {shoreView}=await import('./shore-view.js');
          sec.insertBefore(shoreView(r.landscape,t.ring),out);
        }else if (t.ring) sec.insertBefore(shoreMap(t.ring), out);
        lines.push(
          `存档列核对 ${t.columns}`,
          `非空列 ${t.occupied}`,
          `岸点命中 ${t.mapped} 界外 ${t.outside}`,
          `命中地块 ${t.cells} 受限地块 ${t.restricted}`,
          `格心偏移往返误差 ${t.maxError.toExponential(3)} m`
        );
        if (t.sample) {
          lines.push(`示例格号 ${t.sample.cellId} 实心掩码 ${t.sample.solid} 岩石掩码 ${t.sample.rock}`);
        }
      } else {
        lines.push('未提供真实地块');
      }

      const s = r.sample;
      if (s) {
        lines.push(
          `参考格，非存档编号 (${s.x.toFixed(3)}, ${s.y.toFixed(3)}, ${s.z.toFixed(3)})`,
          `面地址 fi=${s.face.fi} 地块 i=${s.plot.i}, k=${s.plot.k}`,
          `体素 i=${s.voxel.i}, j=${s.voxel.j}, k=${s.voxel.k} 六角 q=${s.hex.q}, r=${s.hex.r}`
        );
      }

      if(preview){
        out.textContent=lines.shift();
        const receipt=document.createElement('div');
        receipt.style.whiteSpace='pre-line';
        receipt.textContent=lines.join('\n');
        audit.append(receipt);audit.hidden=false;
      }else out.textContent = lines.join('\n');
      clearBtn.hidden = false;
    } catch (e) {
      out.textContent = `核验失败 ${e.message || e}`;
      clearBtn.hidden = false;
    } finally {
      if(site)site.select.disabled=false;
      live.disabled=water.disabled=grow.disabled=rounds.disabled=btn.disabled=false;
      select.disabled = false;
    }
  }

  return sec;
}
