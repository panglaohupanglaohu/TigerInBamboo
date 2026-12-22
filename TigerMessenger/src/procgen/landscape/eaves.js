export function eaves(T, G, roof, ink) {
  const R = roof.length, C = roof[0].length;
  const pos = [], col = [], idx = [];
  const W = new T.Color(ink?.beam ?? 0x693326), F = new T.Color(ink?.column ?? 0x754c40);
  const vc = (r, g, b) => { col.push(r, g, b); };
  const push = (x, y, z, c) => { pos.push(x, y, z); vc(c.r, c.g, c.b); };
  const quad = (a, b, c, d) => { idx.push(a, b, c, a, c, d); };
  const S = 0.10;

  for (let x = 0; x < R; x++)
    for (let z = 0; z < C; z++) {
      const [px, py, pz] = roof[x][z];
      push(px, py - S, pz, W);
    }

  for (let x = 0; x < R - 1; x++)
    for (let z = 0; z < C - 1; z++) {
      const a = x * C + z, b = a + 1, c = a + C, d = c + 1;
      quad(a, c, d, b);
    }

  const edge = (indices, flip) => {
    for (let i = 0; i < indices.length - 1; i++) {
      const t = indices[i], b = indices[i + 1];
      const [tx, ty, tz] = roof[Math.floor(t / C)][t % C];
      const [bx, by, bz] = roof[Math.floor(b / C)][b % C];
      const n = pos.length / 3;
      push(tx, ty, tz, F);
      push(bx, by, bz, F);
      push(bx, by - S, bz, F);
      push(tx, ty - S, tz, F);
      if (flip) quad(n, n + 1, n + 2, n + 3);
      else quad(n + 3, n + 2, n + 1, n);
    }
  };

  edge(Array.from({length:C},(_,z)=>z), false);
  edge(Array.from({length:R},(_,x)=>x*C+(C-1)), false);
  edge(Array.from({length:C},(_,z)=>(R-1)*C+(C-1-z)), false);
  edge(Array.from({length:R},(_,x)=>(R-1-x)*C), false);

  const bg = new T.BufferGeometry();
  bg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  bg.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  bg.setIndex(idx);
  bg.computeVertexNormals();

  const soffit = new T.Mesh(bg, new T.MeshStandardMaterial({
    vertexColors: true, side: T.FrontSide
  }));
  soffit.name = 'soffit';
  G.add(soffit);

  const tileEnds = [];
  for (let x = 0; x < R; x++) {
    tileEnds.push(roof[x][0]);
    tileEnds.push(roof[x][C - 1]);
  }

  const cg = new T.CylinderGeometry(0.085, 0.085, 0.055, 16);
  cg.rotateX(Math.PI / 2);
  const im = new T.InstancedMesh(cg,
    new T.MeshStandardMaterial({ color: ink?.ridge ?? 0x455355 }), tileEnds.length);
  const m = new T.Matrix4();
  for (let i = 0; i < tileEnds.length; i++) {
    const [px, py, pz] = tileEnds[i];
    m.makeTranslation(px, py - 0.025, pz);
    im.setMatrixAt(i, m);
  }
  im.instanceMatrix.needsUpdate = true;
  im.name = 'tileEnds';
  G.add(im);
}
