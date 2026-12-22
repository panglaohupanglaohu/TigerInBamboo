import {shoreCheck} from './shore-check.js';
import {yingzaoPanel} from './yingzao-panel.js';
import {columnAdapter} from '../procgen/landscape/column-adapter.js';
import { GROWTH_LAYERS, layersFor, scanGrowth, generateRecipe, verifyRecipe, growthStore } from './scene-growth.js';
import { tidalRecipes } from '../system-workshop/tidal-panel.js';

const names = { ...GROWTH_LAYERS, voxel: '体素', planet: '球系统（全局）', battle: '战役', fx: '表现',
  relief: '地貌', mountain: '山形', building: '建筑', 'apostles-terrain': '十二门徒地形' };
const goals = { object: '让同类物件朝向自然变化，偏角不超过 30 度，保留位置和尺寸',
  gscene: '轻微提升明暗层次（倍率略大于 1），保持色相，限制感知色差', lightlife: '为场景加入柔和的体素遮蔽，保留原样',
  relief: '在可改陆地上做出连续软坡，建筑、轨道和海岸保持不动',
  building: '在可建空地上摆一组房子和路，已有建筑、轨道和海岸保持不动' };
const node = (tag, text) => {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  return n;
};
const button = (label, run) => {
  const b = node('button', label);
  b.type = 'button';
  b.onclick = run;
  return b;
};
const stateOf = item => ({ verified: '✓ 副本已验证', failed: '未通过', candidate: item.evidence ?
  (item.evidence.status === 'verified' ? '上次通过 · 待复核' : '上次未过 · 待复核') : '候选' }[item.status]);
function badge(text) {
  const b = node('span', `Glimmer-1.5 补充 · ${text}`);
  b.className = 'growth-source';
  b.title = '仅标记本机模型生成的组合配方，原能力与成熟度不变';
  return b;
}

export function mountGrowthPanel({ host, request, getExperience, refresh, onPreview, onTrace, onQuarter }) {
  const root = node('section');
  root.id = 'scene-growth';
  let plan;
  import('./landscape-progress.js').then(m => {
    plan=m.landscapeProgress(request);
    root.prepend(plan.element);
    plan.setScenes(scenes);
  }).catch(err => console.warn('Failed to load landscape progress panel:', err));
  root.setAttribute('aria-label', '场景能力生长');
  const header = node('div'), count = node('small', '等待游戏登记场景…');
  const retry = button('刷新场景', () => run('正在读取场景…', async () => {
    await refresh();
    message.textContent = '已同步系统工坊场景。';
  }));
  header.append(node('strong', '场景能力生长'), count, retry);
  const form = node('fieldset'), scene = node('select'), layer = node('select'), goal = node('input');
  scene.setAttribute('aria-label', '学习场景');
  layer.setAttribute('aria-label', '配方层');
  goal.setAttribute('aria-label', '学习目标');
  goal.maxLength = 160;
  const scanBtn = button('扫描实景', () => run('采样中…', sample));
  const generate = button('本机 Glimmer-1.5 生成候选', () => run('正在生成…', async () => {
    await sample();
    const context = scan, target = goal.value.trim() || goal.placeholder;
    message.textContent = '本机 Glimmer-1.5 正在组合可用步骤…';
    const recipe = await generateRecipe(scan, target, store.read(scan));
    if (context !== scan) throw Error('场景已变化，请重新生成');
    store.propose(scan, recipe, target);
    drawHistory();
    message.textContent = '候选已存入本机。请先在实景副本上验证，再去工坊预览。';
  }));
  generate.className = 'primary';
  form.append(scene, layer, goal, scanBtn, generate);
  const message = node('small', '只组合已登记能力，不生成代码、不训练模型、不改游戏默认。');
  message.setAttribute('role', 'status');
  const history = node('div'), branches = node('details'), summary = node('summary'), list = node('div');
  branches.append(summary, list);
  root.append(header, form, message, history, branches);
  host.append(root);
  form.disabled = true;
  branches.hidden = true;
  let model, scenes = [], scan, store, busy = false;
  const selected = () => scenes.find(s => s.id === scene.value);
  const ready = () => !!(model && selected() && layer.value);
  // Add separate recipe leaves to TigerMessenger's host, not the shared REA library.
  const shoreCaps = columnAdapter.catalog();
  function annotate() {
    const treeDrawer = host.querySelector('.ctree-drawer');
    const building=host.querySelector('.ctree-line[data-line="building"]');
    if(building&&!building.querySelector('[data-yingzao-tag]')){
      const tag=node('small','营造法式');
      tag.dataset.yingzaoTag='';
      building.append(tag);
    }
    if(building?.matches('.selected')&&treeDrawer&&!treeDrawer.querySelector('[data-yingzao]'))
      treeDrawer.prepend(yingzaoPanel());
    for (const cap of shoreCaps) {
      const row = host.querySelector('.ctree-line[data-line="'+cap.line+'"]');
      if (!row) continue;
      if (!row.querySelector('[data-shore-cap]')) {
        const tag = node('small', '实景核验');
        tag.dataset.shoreCap = cap.id;
        tag.title = cap.name;
        row.append(tag);
      }
      if (!row.matches('.selected') || !treeDrawer || treeDrawer.querySelector('[data-shore-node]')) continue;
      const section = node('section');
      section.dataset.shoreNode = cap.id;
      section.append(node('h3', cap.name + ' · 只读'),
        node('p', cap.requires ? '先核对地块，再沿共边筛查相邻空格。' : '按真实四边地块核对岸点与体素列，可追加邻格筛查。'),
        shoreCheck(request, cap.params?.depth?.default ?? (cap.id==='shore.locate'?0:3)));
      const source = node('details');
      source.append(node('summary', '执行来源与依赖'));
      for (const entry of shoreCaps) source.append(node('p', entry.id+' · '+entry.implementation));
      source.append(node('p','REA · core/spatial.js、core/world.js、world/save.js · Glimmer-1.5 局部实现'));
      section.append(source);
      treeDrawer.prepend(section);
    }
    host.querySelectorAll('[data-supplement]').forEach(n => n.remove());
    if (!store || !model) return;
    const byLine = new Map(), byCap = new Map();
    for (const s of scenes) for (const key of layersFor(s).filter(k => GROWTH_LAYERS[k])) {
      const scope = scan?.scene.id === s.id && scan.layer === key ? scan : { scene: s, layer: key };
      let items;
      try { items = store.read(scope); } catch { continue; }
      for (const item of items) for (const step of item.recipe.steps) {
        const cap = model.caps.find(c => c.layer === key && c.id === step.id);
        if (!cap) continue;
        for (const [map,id] of [[byCap,cap.id],[byLine,cap.line]]) {
          if (!map.has(id)) map.set(id,new Map());
          map.get(id).set(item.id,{ item, label:s.label });
        }
      }
    }
    const add = (parent, items) => {
      if (!items?.size || !parent) return;
      const n = badge(`${items.size} 个配方`);
      n.dataset.supplement = 'recipes';
      n.title += '\n' + [...items.values()].map(({item,label}) => `${label} · ${item.recipe.name} · ${stateOf(item)}`).join('\n');
      parent.append(n);
    };
    for (const row of host.querySelectorAll('.ctree-line')) add(row, byLine.get(row.dataset.line));
    for (const row of host.querySelectorAll('.lf-cap[data-node]')) add(row, byCap.get(row.dataset.node.slice(4)));
    const selectedLine = host.querySelector('.ctree-line.selected')?.dataset.line;
    const drawer = host.querySelector('.ctree-drawer');
    if (!drawer || !byLine.has(selectedLine)) return;
    const group = node('section');
    group.dataset.supplement = 'details';
    for (const {item,label} of byLine.get(selectedLine).values()) {
      const d = node('details'), title = node('summary');
      title.append(badge(stateOf(item)), ` ${label} · ${item.recipe.name}`);
      d.append(title, node('p', `组合与参数：${item.source.model} · ${item.source.completion}`),
        node('code', JSON.stringify(item.recipe.steps)), button('查看配方与验证', () => {
          scene.value = item.scene; scene.onchange(); layer.value = item.layer; layer.onchange();
          const row = [...history.children].find(n => n.dataset.recipe === item.id);
          if (row) { row.querySelector('details').open = true; row.scrollIntoView({block:'center'}); }
        }));
      group.append(d);
    }
    drawer.querySelector('.ctree-nums')?.after(group);
  }

  async function run(note, work) {
    if (busy) return;
    busy = true;
    message.textContent = note;
    retry.disabled = form.disabled = true;
    history.inert = true;
    try { await work(); }
    catch (e) { message.textContent = '未完成：' + e.message; }
    finally { busy = retry.disabled = history.inert = false; form.disabled = !ready(); }
  }

  function drawTree() {
    if (!model || !selected()) return;
    const layers = layersFor(selected());
    const caps = model.caps.filter(c => layers.includes(c.layer));
    const lines = new Set(caps.flatMap(c => c.lines));
    summary.textContent = `查看场景能力树 · ${lines.size} 条线 / ${caps.length} 个可选能力（按层匹配，不代表已验证）`;
    list.replaceChildren();
    // Authored compositions reference existing lines; they are not learned model
    // recipes, and do not change the source nodes' certification or counts.
    const id = selected().id, recipe = tidalRecipes[id];
    if (recipe && onQuarter) {
      const group = node('details');
      group.append(node('summary',`Astra 原创组合 · ${recipe.name}`),
        node('p',recipe.rules.join(' → ')),button('在系统工坊预览街区',()=>onQuarter(id,'fusion')));
      if (recipe.lesson) {
        const link=node('a','学习对照 · Oskar 边层级平滑 ↗');
        link.href=recipe.lesson;
        link.target='_blank';
        link.rel='noopener';
        group.append(button('在十二门徒对比山体平滑',()=>onQuarter(id,'relief')),link);
      }
      for (const source of recipe.sources) {
        const cap = model.caps.find(c=>c.id===source);
        if (cap) group.append(button('关联 · '+cap.name,()=>onTrace(source)));
      }
      list.append(group);
    }
    for (const key of layers) {
      const group = node('details'), items = caps.filter(c => c.layer === key);
      group.append(node('summary', `${names[key]} · ${items.length}`));
      for (const c of items) {
        const match = scan?.allowed.find(x => x.id === c.id);
        const b = button(c.name + (match ? ` · ${match.targets} 个目标` : ''), () => onTrace(c.id));
        b.title = `追溯 ${c.id} 的视频、原版与重构来源`;
        group.append(b);
      }
      list.append(group);
    }
    branches.hidden = false;
  }

  function drawHistory() {
    history.replaceChildren();
    if (!ready()) return;
    store = growthStore();
    annotate();
    for (const item of store.read(scan || { scene: selected(), layer: layer.value })) {
      const row = node('div'), detail = node('details'), proof = item.evidence;
      row.dataset.status = item.status;
      row.dataset.recipe = item.id;
      const description = item.recipe.steps.map(x => model.caps.find(c => c.id === x.id)?.name || x.id).join(' → ');
      const title = node('summary');
      title.append(badge(stateOf(item)), ` ${item.recipe.name} ｜ ${description}`);
      detail.append(title, node('p', `目标：${item.goal}`),
        node('p', `Glimmer-1.5 补充组合与参数 · ${item.source.model} · ${item.source.completion}`), node('code', JSON.stringify(item.recipe.steps)));
      if (proof) {
        detail.append(node('p', `上次验证 · ${proof.changed} 项作用 · ${proof.issue || '所有检查通过'} · ${proof.planHash.slice(0,12)}`));
        for (const c of proof.checks) detail.append(node('small', `${c.name} · ${c.status} · ${c.detail}`));
      }
      const verify = preview => run('正在重采样与验证…', async () => {
        await sample();
        const context = scan, evidence = await verifyRecipe(scan, item.recipe);
        if (context !== scan) throw Error('场景已变化，请重新验证');
        const saved = store.record(scan, item, evidence);
        drawHistory();
        message.textContent = evidence.issue || `副本验证通过 · ${evidence.changed} 项作用 · ${evidence.checks.length} 项检查。未写入游戏。`;
        if (preview && !evidence.issue) {
          await onPreview(saved);
          message.textContent = '工坊已重新执行配方并预览，尚未采用。';
        }
      });
      row.append(detail, button('副本验证', () => verify(false)));
      if (item.status === 'verified') row.append(button('复用到工坊预览', () => verify(true)));
      history.append(row);
    }
  }

  async function sample() {
    const s = selected(), key = layer.value;
    const r = await request('scenes.sample', { id: s.id, layer: key });
    if (r.scene !== s.id) throw Error(r.reason || '实景未就绪');
    const next = await scanGrowth(s, key, r.site || r.rows, model, getExperience());
    if (selected()?.id !== s.id || layer.value !== key) throw Error('场景已变化，请重新扫描');
    scan = next;
    if (key === 'gscene' && scan.stats.distinctColors === 1) {
      const dark = parseInt(scan.stats.mainColors[0].slice(1,3),16) < 128;
      goal.placeholder = `单色材质，使用整体色调略微${dark ? '提高' : '降低'}明度，保留色相与饱和度`;
    }
    drawTree();
    drawHistory();
    message.textContent = `匹配 ${scan.allowed.length} 个能力 · 建议先试「${scan.allowed[0].name}」（本机失败优先，再试少用能力）。`;
  }

  function reset() {
    scan = null;
    goal.placeholder = goals[layer.value] || '';
    message.textContent = layer.value ? '根据目标与本机经验组合配方。只验证数据副本，视觉效果需在工坊确认。' : '暂无采样适配器';
    count.textContent = `系统工坊 · ${scenes.length} 个场景` + (layer.value === 'gscene' ? ' · 最多调整使用频率最高的 500 种未锁定材质' : '');
    form.disabled = !model || busy;
    generate.disabled = scanBtn.disabled = !ready();
    drawTree();
    try { drawHistory(); } catch (e) { message.textContent = '本机记录不可用：' + e.message; }
  }
  scene.onchange = () => {
    layer.replaceChildren(...layersFor(selected()).filter(k => GROWTH_LAYERS[k]).map(k => new Option(GROWTH_LAYERS[k], k)));
    goal.value = '';
    reset();
  };
  layer.onchange = () => { goal.value = ''; reset(); };
  return {
    annotate,
    setModel(value) { model = value; if (scenes.length) reset(); },
    setScenes(rows) {
      plan?.setScenes(rows);
      if (!rows?.length) return;
      if (JSON.stringify(rows) === JSON.stringify(scenes)) return;
      const previous = scene.value;
      scenes = rows;
      scene.replaceChildren(...rows.map(s => new Option(s.label, s.id)));
      if (rows.some(s => s.id === previous)) scene.value = previous;
      scene.onchange();
    }
  };
}
