// 高山圣城山体 v2 能力链（纯数据，无渲染依赖）：mountainV2.js 执行它，系统工坊实践检验把它当登记整链复跑 mountain.anchor。
import baked from './mountainDefaultCitadel.js?v=default-r2';

export function v2Recipe(over = {}) {
  const p = baked.plan || {};
  const step = (id, key, extra = {}) => ({ id, params: { ...(p[key] || {}), ...extra, ...(over[key] || {}) } });
  return [
    step('mountain.protect', 'protect', { railFree: 1 }),
    step('mountain.anchor', 'anchor'),
    step('mountain.massif', 'massif', { peak: 30 }),
    step('mountain.erode', 'erode'),
    step('mountain.rolling', 'rolling'),
    step('mountain.talus', 'talus'),
    step('mountain.terrace', 'terrace'),
    step('mountain.pathway', 'pathway'),
    step('mountain.lowpoly', 'style'),
  ];
}
