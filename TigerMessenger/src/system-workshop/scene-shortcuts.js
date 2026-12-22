export function mountSceneShortcuts(select, refresh) {
  const SCENES = {
    'morris-lake': '莫西斯湖', bookshop: '书店镇', apostles: '十二门徒',
    moss: '苔庭', citadel: '高山圣城', 'old-port': '旧港湾',
    swamp: '湖沼', 'moon-lake': '月湖', gate: '叹息之门', crystal: '水晶城'
  };

  const btns = new Map();

  function createBtn(id, label) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.sceneId = id;
    b.textContent = label;
    b.disabled = true;
    b.title = '等待场景登记';
    b.addEventListener('click', () => {
      if (b.disabled || select.value === id) return;
      select.value = id;
      if (typeof select.onchange === 'function') select.onchange();
    });
    btns.set(id, b);
    return b;
  }

  const wrap = document.createElement('div');
  wrap.className = 'scene-shortcuts';
  wrap.setAttribute('role', 'group');
  wrap.setAttribute('aria-label', '选择实景');

  for (const id of Object.keys(SCENES)) {
    wrap.appendChild(createBtn(id, SCENES[id]));
  }

  const status = document.createElement('small');
  status.setAttribute('role', 'status');
  wrap.appendChild(status);

  const rb = document.createElement('button');
  rb.type = 'button';
  rb.textContent = '刷新场景';
  rb.addEventListener('click', async () => {
    try { await refresh(); } catch (e) { status.textContent = '刷新失败：' + e.message; }
  });
  wrap.appendChild(rb);

  select.parentElement.appendChild(wrap);

  return function sync(rows, currentId, busy = false) {
    const reg = new Set((rows || []).map(r => r.id));

    // 动态插入字典外的场景按钮（在 status 之前）
    for (const row of rows || []) {
      if (!btns.has(row.id)) {
        wrap.insertBefore(createBtn(row.id, row.label || row.id), status);
      }
    }

    const total = btns.size;
    let count = 0;
    for (const [id, b] of btns) {
      const ok = reg.has(id);
      if (ok) count++;
      b.disabled = !ok || busy;
      b.title = ok ? '' : '等待场景登记';
      b.setAttribute('aria-pressed', String(id === currentId));
    }

    status.textContent = count < total
      ? `${count}/${total} 已登记，等待加载…`
      : `${count}/${total} 已登记`;

    rb.disabled = busy;

    return count === total;
  };
}
