export function shoreMap({ line, polygons, freeByRing }) {
  const fig = document.createElement('figure');
  Object.assign(fig.style, { margin: '8px 0' });

  const cvs = document.createElement('canvas');
  cvs.width = 800;
  cvs.height = 800;
  Object.assign(cvs.style, { width: '100%', height: 'auto', display: 'block' });

  const cap = document.createElement('figcaption');
  cap.textContent = `沿共边第 ${freeByRing.map((_,i)=>i+1).join(" / ")} 圈允许空格 ${freeByRing.join(" / ")}，仅网格筛查 | 蓝线岸界 · 赭色受限 · 青绿允许 · 紫色占用 · 点击选格`;

  const out = document.createElement('output');

  const btnWrap = document.createElement('div');
  const zoomBtn = document.createElement('button');
  zoomBtn.type = 'button';
  zoomBtn.textContent = '放大查看';
  btnWrap.append(zoomBtn);

  const dlg = document.createElement('dialog');
  Object.assign(dlg.style, { width: 'min(86vw, 800px, 72vh)', border: 'none', padding: '1em' });

  const dlgClose = document.createElement('button');
  dlgClose.type = 'button';
  dlgClose.textContent = '关闭';
  dlg.append(dlgClose);

  fig.append(cvs, cap, out, btnWrap);

  /* ── coordinate helpers ── */
  const allPts = [...line, ...polygons.flatMap(p => p.pts)];
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of allPts) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  const pad = 40, W = 800 - 2 * pad;
  const sc = Math.min(W / (x1 - x0 || 1), W / (z1 - z0 || 1));
  const ox = pad + (W - (x1 - x0) * sc) / 2;
  const oz = pad + (W - (z1 - z0) * sc) / 2;
  const tx = x => ox + (x - x0) * sc;
  const tz = z => oz + (z - z0) * sc;

  /* ── drawing ── */
  const ctx = cvs.getContext('2d');
  let selId = null;
  const paths = new Map();

  function draw() {
    ctx.fillStyle = '#f5f0e8';
    ctx.fillRect(0, 0, 800, 800);
    paths.clear();

    for (const p of polygons) {
      const path = new Path2D();
      p.pts.forEach(([x, z], i) =>
        i === 0 ? path.moveTo(tx(x), tz(z)) : path.lineTo(tx(x), tz(z))
      );
      path.closePath();
      paths.set(p.id, path);

      ctx.fillStyle = p.occupied ? '#3a0066' : !p.allowed ? '#cc7722' : '#00897b';
      ctx.globalAlpha = .55;
      ctx.fill(path);
      ctx.globalAlpha = 1;

      if (p.id === selId) {
        ctx.strokeStyle = '#ff1744';
        ctx.lineWidth = 3;
      } else {
        ctx.strokeStyle = '#555';
        ctx.lineWidth = 0.5;
      }
      ctx.stroke(path);
    }

    /* shoreline */
    ctx.beginPath();
    ctx.strokeStyle = '#1565c0';
    ctx.lineWidth = 1.5;
    line.forEach(([x, z], i) =>
      i === 0 ? ctx.moveTo(tx(x), tz(z)) : ctx.lineTo(tx(x), tz(z))
    );
    ctx.stroke();
  }

  /* ── click selection ── */
  cvs.addEventListener('click', e => {
    const r = cvs.getBoundingClientRect();
    const mx = (e.clientX - r.left) * 800 / r.width;
    const my = (e.clientY - r.top) * 800 / r.height;

    selId = null;
    for (const p of polygons) {
      if (ctx.isPointInPath(paths.get(p.id), mx, my)) {
        selId = p.id;
        break;
      }
    }

    if (selId === null) {
      out.textContent = '';
      draw();
      return;
    }

    const p = polygons.find(q=>q.id===selId);
  out.textContent = '格号 ' + selId + ' ' + (p.hit ? '命中岸线' : '第 ' + p.distance + ' 圈') + ' ' + (p.allowed ? '允许' : '受限') + ' ' + (p.occupied ? '占用' : '空');
  draw();
 });

 fig.append(dlg);

 zoomBtn.addEventListener('click', () => {
   dlg.append(cvs, cap, out);
   dlg.showModal();
 });

 dlgClose.addEventListener('click', () => dlg.close());

 dlg.addEventListener('close', () => {
   fig.insertBefore(cvs, btnWrap);
   fig.insertBefore(cap, btnWrap);
   fig.insertBefore(out, btnWrap);
 });

 draw();
 return fig;
}
