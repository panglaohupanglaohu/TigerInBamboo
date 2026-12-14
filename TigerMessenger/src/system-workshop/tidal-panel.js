// Keep the catalog cheap: geometry and REA are only loaded in the game on preview.
export const tidalRecipes = {
  apostles: { name: '岬上灯市', sources: ['scene.plateau-diag', 'building.sites', 'building.prefabs'],
    rules: ['台地与实面交集', '先留通街，再沿街拼屋', '一座主灯塔，低屋让出海峡'] },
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
    <button type="button" class="primary">预览街区</button>
    <button type="button">对照原景</button><button type="button">撤回街区</button>
    <small>仅预览 · 不写存档</small>`;
  document.querySelector('.viewer-main .viewport').before(panel);
  const [build, compare, remove] = panel.querySelectorAll('button');
  const scale = panel.querySelector('select');
  let scene, showing, active, busy = false;
  function sync() {
    build.disabled = scale.disabled = busy;
    compare.disabled = remove.disabled = !active || busy;
    compare.textContent = showing ? '对照原景' : '查看街区';
  }
  function reset() {
    active = false;
    showing = true;
    sync();
  }
  function select(id) {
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
  const preview = id => run(async () => {
    await focus(id);
    if (scene !== id) return;
    status('正在按实景空地和保护带编排街区…');
    const { sites } = await request('quarter.preview',{id, compact:scale.value==='compact'});
    if (scene !== id) return;
    active = showing = true;
    const count = key => sites.reduce((sum,s)=>sum+s[key],0);
    status(`Astra · ${tidalRecipes[id].name} ｜ ${sites.length} 片 · ${count('houses')} 组建筑 · ${count('street')} 格街道 · 切换或编辑后撤回`);
  });
  build.onclick = () => preview(scene);
  compare.onclick = () => run(async () => {
    const r = await request('quarter.show',{id:scene,on:!showing});
    showing = r.showing;
  });
  remove.onclick = () => run(async () => {
    await request('quarter.revert');
    reset();
    status('已撤回街区，原场景与存档未改。');
  });
  window.addEventListener('message',e=>{
    if (e.origin === location.origin && e.source === document.getElementById('game').contentWindow && e.data?.type === 'tm.quarter.closed') reset();
  });
  document.getElementById('game').addEventListener('load',reset);
  select(null);
  let link = new URLSearchParams(location.search).get('astra');
  return { select, preview, ready(rows) {
    if (!Object.hasOwn(tidalRecipes,link) || rows.length < 2 || !rows.some(s=>s.id===link)) return;
    const id = link;
    link = null;
    preview(id);
  } };
}
