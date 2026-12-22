export function mountGuide() {
  // ── 1. details#learning-stats 包裹 .learning-metrics ──────────────
  const workshop = document.querySelector('#learning-workshop');
  if (workshop) {
    const metrics = workshop.querySelector('.learning-metrics');
    if (metrics && !document.getElementById('learning-stats')) {
      const details = document.createElement('details');
      details.id = 'learning-stats';

      const summary = document.createElement('summary');
      summary.textContent = '查看学习统计与验证口径';
      details.appendChild(summary);

      // 从原位置摘出 .learning-metrics，放入 details
      metrics.parentNode.insertBefore(details, metrics);
      details.appendChild(metrics);
    }
  }

  // ── 2. aside#growth-guide 插入 #scene-growth fieldset 之前 ────────
  const sceneGrowth = document.getElementById('scene-growth');
  if (!sceneGrowth) return;

  const fieldset = sceneGrowth.querySelector(':scope > fieldset');
  if (!fieldset) return;

  // 避免重复挂载
  if (document.getElementById('growth-guide')) return;

  const aside = document.createElement('aside');
  aside.id = 'growth-guide';

  const strong = document.createElement('strong');
  strong.textContent = '本机配方流程';
  aside.appendChild(strong);

  const ol = document.createElement('ol');
  const steps = [
    '选场景和能力层',
    '扫描实景并生成候选',
    '在副本上验证',
    '回到工坊对照'
  ];
  for (const text of steps) {
    const li = document.createElement('li');
    li.textContent = text;
    ol.appendChild(li);
  }
  aside.appendChild(ol);

  const small = document.createElement('small');
  aside.appendChild(small);

  fieldset.parentNode.insertBefore(aside, fieldset);

  // ── MutationObserver：监听 #scene-growth 后代变化 ────────────────
  let updating = false;

  function updateGuide() {
    if (updating) return;
    updating = true;
    try {
      const selects = fieldset.querySelectorAll('select');
      const sel1 = selects[0] || null;
      const sel2 = selects[1] || null;

      // 确定当前步骤索引
      let currentStep = -1;
      if (sel1 && sel1.options.length === 0) {
        currentStep = 0;
        small.textContent = '等待实景连接，连接后可选场景。';
      } else if (sel2 && sel2.options.length === 0) {
        currentStep = 0;
        small.textContent = '当前场景暂无可组合的能力层，请换场景。';
      } else {
        // 两个 select 都有选项 → 查看配方记录
        const firstRecord = sceneGrowth.querySelector(':scope > div > [data-status]');

        if (!firstRecord || !firstRecord.textContent.trim()) {
          currentStep = 1;
          small.textContent =
            '输入目标。Glimmer-1.5 只组合已登记能力，生成前会重新扫描。';
        } else if (
          firstRecord.getAttribute('data-status') === 'verified'
        ) {
          currentStep = 3;
          small.textContent =
            '本次副本通过，预览仍需人工确认。';
        } else {
          currentStep = 2;
          small.textContent = '先验证候选。';
        }
      }

      // 更新 aria-current=step（仅 ol > li，不触发 observer）
      const lis = ol.querySelectorAll('li');
      for (let i = 0; i < lis.length; i++) {
        if (i === currentStep) {
          lis[i].setAttribute('aria-current', 'step');
        } else {
          lis[i].removeAttribute('aria-current');
        }
      }
    } finally {
      updating = false;
    }
  }

  // 初始渲染
  updateGuide();

  const observer = new MutationObserver((mutations) => {
    if (updating) return;

    for (const m of mutations) {
      // 忽略来自 aside 内部的变化
      if (aside.contains(m.target)) continue;

      // 忽略仅涉及 aria-current 属性变化的 mutation
      if (m.type === 'attributes' && m.attributeName === 'aria-current') {
        continue;
      }

      updateGuide();
      break;
    }
  });

  observer.observe(sceneGrowth, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-status']
  });
}
