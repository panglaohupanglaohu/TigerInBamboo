export function mountReviewJump(region, reviewButton) {
  if (!region || !reviewButton) return;

  const insert = () => {
    region.querySelectorAll('.tier-pane > .tier-agent .agent-actions').forEach(row => {
      if (row.querySelector('button[data-review-jump]')) return;
      const native = row.querySelector('button:not([data-review-jump])');
      if (!native) return;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.reviewJump = '';
      btn.textContent = '进入对照与验证';
      btn.addEventListener('click', () => {
        reviewButton.click();
        requestAnimationFrame(() => {
          if (!native.isConnected || !native.offsetParent) return;
          native.focus();
          native.scrollIntoView({ block: 'center' });
        });
      });
      row.appendChild(btn);
    });
  };

  insert();

  let guard = false;
  new MutationObserver(() => {
    if (guard) return;
    guard = true;
    insert();
    guard = false;
  }).observe(region, { childList: true, subtree: true });
}
