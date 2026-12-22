import {mountReviewJump} from './review-jump.js';
export function mountWorkshopFlow(tabs) {
  const system = document.getElementById('system-workshop');
  if (!system) return;

  const sysMain = system.querySelector('.sys-main');
  if (!sysMain) return;

  const nav = document.createElement('nav');
  nav.id = 'workflow-bar';
  nav.setAttribute('aria-label', '系统工作流程');

  const pipeRegion = sysMain.querySelector('.pipe-region');
  const sceneEl = pipeRegion ? pipeRegion.querySelector('.scene') : null;
  if (sceneEl) nav.appendChild(sceneEl);

  const steps = [
    { key: 'live', label: '① 实景' },
    { key: 'compose', label: '② 编排管线' },
    { key: 'review', label: '③ 对照与验证' },
    { key: 'records', label: '版本与记录' },
    { key: 'library', label: '能力库' }
  ];

  const stepButtons = [];
  steps.forEach(({ key, label }) => {
    const btn = document.createElement('button');
    btn.dataset.step = key;
    btn.textContent = label;
    if (key === 'library') btn.setAttribute('aria-expanded', 'false');
    else btn.setAttribute('aria-pressed', 'false');
    nav.appendChild(btn);
    stepButtons.push(btn);
  });

  const pipeTabs = pipeRegion ? pipeRegion.querySelector('.pipe-tabs') : null;
  if (pipeTabs) nav.appendChild(pipeTabs);
  sysMain.prepend(nav);
  mountReviewJump(pipeRegion, nav.querySelector('[data-step="review"]'));

  function syncStepButtons(activeKey) {
    stepButtons.forEach(btn => {
      if (btn.dataset.step === 'library') return;
      btn.setAttribute('aria-pressed', String(btn.dataset.step === activeKey));
    });
  }

  function setStep(key) {
    system.dataset.step = key;
    syncStepButtons(key);
    window.scrollTo(0, 0);
  }

  stepButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.step;
      if (k === 'library') {
        const isOpen = system.dataset.library === 'open';
        system.dataset.library = isOpen ? 'closed' : 'open';
        btn.setAttribute('aria-expanded', String(!isOpen));
        return;
      }
      setStep(k);
    });
  });

  if (window.innerWidth >= 1200) {
    system.dataset.library = 'open';
    const libBtn = stepButtons.find(b => b.dataset.step === 'library');
    if (libBtn) libBtn.setAttribute('aria-expanded', 'true');
  } else {
    system.dataset.library = 'closed';
  }

  if (pipeTabs) pipeTabs.addEventListener('click', () => setStep('compose'));

  const editBtn = system.querySelector('#edit');
  if (editBtn) editBtn.addEventListener('click', () => setStep('live'));

  // ── Learning Workshop ────────────────────────────────────────────────

  const learningWorkshop = document.getElementById('learning-workshop');
  let learnActionButtons = [];

  function syncLearnButtons(activeKey) {
    learnActionButtons.forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.action === activeKey));
    });
  }

  function setLearnAction(key) {
    if (!learningWorkshop) return;
    learningWorkshop.dataset.action = key;
    syncLearnButtons(key);
    const url = new URL(location.href);
    if (key === 'plan' || key === 'grow') url.searchParams.set('work', key);
    else url.searchParams.delete('work');
    history.replaceState(null, '', url);
  }

  function clickLearningButton(selector) {
    const el = learningWorkshop.querySelector(selector);
    if (el) el.click();
  }

  if (learningWorkshop) {
    const learnNav = document.createElement('nav');
    learnNav.id = 'learning-actions';
    const actions = [
      { key: 'trace', label: '来源与重构' },
      { key: 'plan', label: '能力规划' },
      { key: 'grow', label: 'Glimmer-1.5 工作台' },
      { key: 'queue', label: '补学队列' }
    ];
    actions.forEach(({ key, label }) => {
      const btn = document.createElement('button');
      btn.dataset.action = key;
      btn.textContent = label;
      btn.setAttribute('aria-pressed', 'false');
      learnNav.appendChild(btn);
      learnActionButtons.push(btn);
    });

    const heading = learningWorkshop.querySelector('.learning-heading');
    if (heading && heading.nextSibling) learningWorkshop.insertBefore(learnNav, heading.nextSibling);
    else if (heading) learningWorkshop.appendChild(learnNav);
    else learningWorkshop.prepend(learnNav);

    learnActionButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.action;
        switch (k) {
          case 'trace':
            clickLearningButton('button[data-learning-stage="flow"]');
            setLearnAction('trace');
            break;
          case 'queue':
            clickLearningButton('button[data-learning-view="lineage"]');
            setLearnAction('queue');
            break;
          case 'grow':
            clickLearningButton('button[data-learning-view="tree"]');
            setLearnAction('grow');
            break;
          case 'plan':
            clickLearningButton('button[data-learning-view="tree"]');
            setLearnAction('plan');
            const sg = document.getElementById('scene-growth');
            if (sg) { const d = sg.querySelector('details:first-child'); if (d) d.setAttribute('open', ''); }
            break;
        }
        window.scrollTo(0, 0);
      });
    });

    function handleLearningNavClick(e) {
      const t = e.target;
      setLearnAction(t.dataset && t.dataset.learningView === 'lineage' ? 'queue' : 'trace');
    }
    const learningTabs = learningWorkshop.querySelector('.learning-tabs');
    const learningSubViews = learningWorkshop.querySelector('.learning-subviews');
    if (learningTabs) learningTabs.addEventListener('click', handleLearningNavClick);
    if (learningSubViews) learningSubViews.addEventListener('click', handleLearningNavClick);

    // Restore from URL work param only when hash is #learning
    const initWork = new URL(location.href).searchParams.get('work');
    if (location.hash === '#learning' && (initWork === 'plan' || initWork === 'grow')) {
      clickLearningButton('button[data-learning-view="tree"]');
      setLearnAction(initWork);
    } else {
      learningWorkshop.dataset.action = 'trace';
      syncLearnButtons('trace');
    }

    // tm events → exit plan/grow, switch to trace display only
    window.addEventListener('tm.learning.radar', () => {
      const a = learningWorkshop.dataset.action;
      if (a === 'plan' || a === 'grow') setLearnAction('trace');
    });
    window.addEventListener('tm.learning.lineage', () => {
      const a = learningWorkshop.dataset.action;
      if (a === 'plan' || a === 'grow') setLearnAction('trace');
    });

    // MutationObserver on host dataset.learningView
    new MutationObserver(() => {
      const view = learningWorkshop.dataset.learningView;
      const a = learningWorkshop.dataset.action;
      if (view && view !== 'tree' && (a === 'plan' || a === 'grow')) setLearnAction('trace');
    }).observe(learningWorkshop, { attributes: true, attributeFilter: ['data-learning-view'] });
  }

  // ── Hashchange ───────────────────────────────────────────────────────

  const composeRoutes = ['object', 'planet', 'mountain', 'fx', 'battle'];

  window.addEventListener('hashchange', () => {
    const hash = location.hash;
    if (hash === '#learning') {
      const tab = document.getElementById('learning-workshop-tab');
      if (tab) tab.click();
      return;
    }
    const key = hash.replace('#', '');
    if (composeRoutes.includes(key)) { tabs.set(key); setStep('compose'); }
    else if (key === 'scene') { tabs.set(key); setStep('live'); }
  });

  // Initial step based on current hash
  const initKey = location.hash.replace('#', '');
  if (composeRoutes.includes(initKey)) setStep('compose');
  else setStep('live');

  return setStep;
}
