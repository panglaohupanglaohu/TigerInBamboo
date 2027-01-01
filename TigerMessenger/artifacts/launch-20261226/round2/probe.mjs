export async function probe(page, id) {
  const readState = () => page.evaluate(() => {
    const p = window.__tm.player.position;
    const pos = { x: p.x, y: p.y, z: p.z };
    const radius = window.__tm.playerSupportRadius(p);
    const support = Number.isFinite(radius) ? radius : null;
    const diff = support === null ? null : p.length() - support;
    return {
      position: pos,
      onGround: !!window.__tm.player.onGround,
      support,
      diff
    };
  });

  let start = null;
  let end = null;
  let error = null;
  try {
    start = await readState();
    await page.keyboard.down('w');
    try {
      await page.waitForTimeout(1000);
    } finally {
      await page.keyboard.up('w').catch(() => {});
    }
    end = await readState();
  } catch (e) {
    error = e && e.message ? e.message : String(e);
    try { await page.keyboard.up('w'); } catch (_) {}
    try { end = await readState(); } catch (_) {}
  }

  let distance = null;
  if (start && end) {
    const dx = end.position.x - start.position.x;
    const dy = end.position.y - start.position.y;
    const dz = end.position.z - start.position.z;
    distance = Math.hypot(dx, dy, dz);
  }

  return {
    id,
    start,
    end,
    distance,
    startDiff: start ? start.diff : null,
    endDiff: end ? end.diff : null,
    startOnGround: start ? start.onGround : null,
    endOnGround: end ? end.onGround : null,
    error
  };
}
