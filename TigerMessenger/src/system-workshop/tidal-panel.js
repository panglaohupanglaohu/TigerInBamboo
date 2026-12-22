// Keep the catalog cheap: geometry and REA are only loaded in the game on preview.
export const tidalRecipes = {
  apostles: { name: '岬上灯市', sources: ['scene.plateau-diag', 'building.sites', 'building.prefabs'],
    lesson: new URL('../../../townscaper-web/REACodeRefactoring/hierarchy.html',import.meta.url).href,
    rules: ['融合 · 台地排屋', 'Oskar 山体平滑（三档对照）', '同高台地与实面交集', '避开存档、河道与多层悬垂', '沿街拼屋，与岩体共同烘焙'] },
  'morris-lake': { name: '雪湾双埠', sources: ['scene.town-graph', 'grid.graph-bands'],
    rules: ['按空水面退界', '双埠共用一条沿岸街', '依连片屋顶分色，留出船湾'] }
};

export function mountTidalPanel({ request, focus, status }) {
  const panel = document.createElement('div');
  panel.id = 'tidal-panel';
  panel.className = 'viewport-bar';
  panel.style.flexWrap = 'wrap';
  panel.setAttribute('aria-label','Astra · 沿岸街区');
  panel.innerHTML = `<b></b><select aria-label="街区规模"><option value="full">完整街区</option><option value="compact">疏落小聚</option></select>
    <span role="radiogroup" aria-label="山体平滑" title="Oskar 边层级实验 · 1670720537662836736 / 1670725072540106755 · REA terrain/shape.js 按崖顶、崖脚分级，保留硬角">
      山体平滑
      <label><input type="radio" name="terrace-shape" value="none">关闭</label>
      <label><input type="radio" name="terrace-shape" value="dumb">普通</label>
      <label><input type="radio" name="terrace-shape" value="hierarchical" checked>层级保棱</label>
    </span>
    <label title="取消勾选可对照原配色"><input type="checkbox" checked>海岸配色</label>
    <button type="button" class="primary">预览街区</button>
    <button type="button">对照原景</button><button type="button">撤回街区</button>
    <small>仅预览 · 不写存档</small>`;
  document.querySelector('.viewer-main .viewport').before(panel);
  const [build, compare, remove] = panel.querySelectorAll('button');
  const scale = panel.querySelector('select');
  const hint = panel.querySelector('small');
  const shape = panel.querySelector('[role=radiogroup]');
  const coast = panel.querySelector('input[type=checkbox]');
  const modes = [...shape.querySelectorAll('input')];
  const usesShape = () => ['fusion','relief'].includes(scale.value);
  const describe = () => {
    coast.parentElement.hidden = shape.hidden = !usesShape();
    build.textContent = scale.value==='relief' ? '预览山体' : '预览街区';
    hint.textContent = usesShape() ? 'Oskar 边层级 → 崖顶与崖脚分级平滑 · 预览后切换可同机位对比 · 仅预览，不写存档' : '仅预览 · 不写存档';
  };
  scale.onchange=describe;
  const reliefOption = new Option('只看山体','relief');
  const fusionOption = new Option('融合 · 台地排屋','fusion');
  let scene, showing, active, activeRelief=false, busy = false;
  function sync() {
    for (const input of modes) input.disabled=busy;
    coast.disabled = build.disabled = scale.disabled = busy;
    compare.disabled = remove.disabled = !active || busy;
    compare.textContent = showing ? '对照原景' : activeRelief ? '查看山体' : '查看街区';
    remove.textContent = activeRelief ? '撤回山体' : '撤回街区';
  }
  function reset() {
    describe();
    active = activeRelief = false;
    showing = true;
    sync();
  }
  function select(id) {
    if (id==='apostles' && scene!==id) {
      scale.prepend(fusionOption,reliefOption);
      scale.value='fusion';
    } else if(id!=='apostles') { fusionOption.remove(); reliefOption.remove(); }
    describe();
    scene = id;
    const recipe = tidalRecipes[id];
    panel.hidden = !recipe;
    if (recipe) {
      panel.querySelector('b').textContent = `Astra · ${recipe.name}`;
      panel.title = recipe.rules.join(' → ');
    }
    reset();
  }
  async function run(fn) {
    if (busy) return;
    busy = true;
    sync();
    try { await fn(); }
    catch (error) { status(error.message); }
    finally { busy = false; sync(); }
  }
  const preview = (id,keepView=false,requestedScale) => run(async () => {
    if (!keepView) await focus(id);
    if (scene !== id) return;
    if(id==='apostles' && ['fusion','relief'].includes(requestedScale)){
      scale.value=requestedScale;
      describe();
    }
    const reliefOnly=scale.value==='relief';
    status(reliefOnly?'正在按原始岩体重建崖线与岸浪…':'正在按实景空地和保护带编排街区…');
    const { sites } = await request('quarter.preview',{id, compact:scale.value==='compact',fusion:usesShape(),coast:usesShape() && coast.checked,reliefOnly,shapeMode:modes.find(m=>m.checked).value,keepView});
    if (scene !== id) return;
    activeRelief=reliefOnly;
    active = showing = true;
    const count = key => sites.reduce((sum,s)=>sum+s[key],0);
    if(reliefOnly) hint.textContent='隐藏树木和排屋 · 跳过已有存档、建筑和尖柱 · 仅预览';
    if(sites[0]?.samples) hint.textContent = `乔木 ${count('trees')} · 灌丛 ${count('shrubs')} · 原线 ${count('originalSamples')} 点，受阻 ${count('initialBlocked')} → ${count('originalBlocked')} · 信使胶囊 ${count('samples')} 点，受阻 ${count('blocked')} · 临街碰撞 ${count('walls')}/${count('lots')} · 仅预览`;
    if (sites[0]?.mode) {
      const label=modes.find(m=>m.value===sites[0].mode).parentElement.textContent;
      hint.textContent = `山体平滑 · ${label} · 崖线采样点位移 ${count('moved')}/${count('cliffPoints')} ｜ `+hint.textContent;
    }
    if (reliefOnly) return status(`十二门徒 · ${sites.length} 片岩体 · 只看山体 · 切换平滑档位可同机位对比`);
    status(`Astra · ${scale.value==="fusion"?"融合 · 台地排屋":tidalRecipes[id].name} ｜ ${sites.length} 片 · ${count('houses')} 组建筑 · ${count('street')} 格街道 · 切换或编辑后撤回`);
  });
  coast.onchange = shape.onchange = () => {
    if (active && usesShape()) preview(scene,true);
  };
  build.onclick = () => preview(scene,active && usesShape());
  compare.onclick = () => run(async () => {
    const r = await request('quarter.show',{id:scene,on:!showing});
    showing = r.showing;
  });
  remove.onclick = () => run(async () => {
    const label=activeRelief?'山体':'街区';
    await request('quarter.revert');
    reset();
    status('已撤回'+label+'，原场景与存档未改。');
  });
  window.addEventListener('message',e=>{
    if (e.origin === location.origin && e.source === document.getElementById('game').contentWindow && e.data?.type === 'tm.quarter.closed') reset();
  });
  document.getElementById('game').addEventListener('load',reset);
  select(null);
  let link = new URLSearchParams(location.search).get('astra');
  return { select, preview:(id,kind)=>preview(id,false,kind), ready(rows) {
    if (!Object.hasOwn(tidalRecipes,link) || rows.length < 2 || !rows.some(s=>s.id===link)) return;
    const id = link;
    link = null;
    preview(id,false,new URLSearchParams(location.search).get('quarter'));
  } };
}
