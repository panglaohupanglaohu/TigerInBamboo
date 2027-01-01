from pathlib import Path
p=Path('../../../src/story/rescueCampaign.js');s=p.read_text()
i=s.index('  panel.innerHTML');j=s.index('  const restart',i)
s=s[:i]+'''  panel.hidden = true;
  panel.innerHTML = `<h2>家书</h2>
    <div class="rescue-chapter"></div>
    <div class="rescue-objective"></div>
    <div class="rescue-nav"></div>
    <button type="button" class="rescue-action"></button>
    <p class="rescue-story" aria-live="polite"></p>
    <div class="rescue-abilities">
      <button data-power="shield">1 · 阿喀琉斯的掩护</button>
      <button data-power="lure">2 · 奥德休斯的佯动</button>
    </div>`;
  document.getElementById('journal-panel')?.prepend(panel);
'''+s[j:]
s=s.replace("  panel.querySelector('.rescue-body').append(restart);","  panel.append(restart);").replace("    try { localStorage.removeItem(SAVE_KEY);", "    if (!window.confirm('重新开始家书？当前救援进度将被清除，信袋和地图会保留。')) return;\n    try { localStorage.removeItem(SAVE_KEY);")
i=s.index("  $('.rescue-heading')");j=s.index('  window.addEventListener',i)
s=s[:i]+s[j:];p.write_text(s)
p=Path('../../../src/ui/rescue.css');p.write_text('''/* 家书随信袋打开，沿用信袋的字体和底色。 */
#rescue-campaign { margin-bottom: 12px; padding-bottom: 12px; border-bottom: 1px solid #28453930; font: 13px/1.55 system-ui; }
#rescue-campaign[hidden], #rescue-campaign [hidden], #rescue-campaign :empty { display: none; }
#rescue-campaign .rescue-chapter { font-weight: 650; }
#rescue-campaign .rescue-nav { color: #246954; font-variant-numeric: tabular-nums; }
#rescue-campaign .rescue-abilities { display: flex; gap: 6px; }
#rescue-campaign button { flex: 1; padding: 6px; margin-top: 6px; border: 1px solid #80ac9d; border-radius: 6px; color: #174a3c; background: #e8f6ed; cursor: pointer; font: inherit; }
#rescue-campaign button:disabled { cursor: default; background: transparent; color: #526065; }
#rescue-campaign .rescue-action { width: 100%; }
#rescue-campaign .rescue-restart { padding: 2px 0; font-size: 11px; background: none; border: 0; color: #6d5342; text-decoration: underline; }
#rescue-campaign .rescue-battle-status { margin: 6px 0; font-size: 12px; }
''')
p=Path('../../../index.html');s=p.read_text().replace('href="./src/ui/rescue.css"','href="./src/ui/rescue.css?v=journal1"').replace('title="信使记忆（L）"','title="家书与信使记忆（L）"');p.write_text(s)
p=Path('../../../src/main.js');s=p.read_text();p.write_text(''.join(l for l in s.splitlines(True) if 'namedObjectRef' not in l))
