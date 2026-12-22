export function auditTerraceShape(world, shape, expectedMode) {
  if (!shape || !shape.enabled) {
    throw new Error('地形形状未启用');
  }

  const validModes = ['none', 'dumb', 'hierarchical'];
  if (validModes.indexOf(shape.mode) === -1) {
    throw new Error('无效的地形模式: ' + shape.mode);
  }

  if (shape.mode !== expectedMode) {
    throw new Error(
      '地形模式不匹配: 期望 "' + expectedMode + '", 实际为 "' + shape.mode + '"'
    );
  }

  const slices = shape.slices;
  if (!Number.isInteger(slices) || slices <= 0) {
    throw new Error('切片数必须为正整数');
  }

  const verts = world.grid.verts;
  let cliffPoints = 0;
  let moved = 0;

  for (let i = 0; i < verts.length; i++) {
    const vert = verts[i];
    const id = vert.id;
    const ox = vert.x;
    const oz = vert.z;

    for (let s = 0; s < slices; s++) {
      const rank = shape.rank(id, s);
      if (rank !== 'cliff-top' && rank !== 'cliff-foot') {
        continue;
      }

      cliffPoints++;

      const result = shape.at(vert, s);
      const nx = result[0];
      const nz = result[1];

      if (!Number.isFinite(nx) || !Number.isFinite(nz)) {
        throw new Error(
          '顶点 ' + id + ' 层 ' + s + ' 的坐标非有限数'
        );
      }

      const dx = nx - ox;
      const dz = nz - oz;
      if (Math.sqrt(dx * dx + dz * dz) > 1e-5) {
        moved++;
      }
    }
  }

  return { mode: shape.mode, cliffPoints, moved };
}
