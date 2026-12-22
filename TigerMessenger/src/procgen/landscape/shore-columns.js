export function auditShoreColumns(points, { grid, index, scale, world, restored, allowed }) {
  if (!Array.isArray(points) || points.length < 4) throw new Error('points必须为数组且至少包含4个点');
  const n = points.length;

  // 末点有限性检查
  const last = points[n - 1];
  if (!Number.isFinite(last.x) || !Number.isFinite(last.z)) throw new Error('末点坐标必须为有限数值');

  // 闭环检查
  if (Math.abs(points[n - 1].x - points[0].x) > 1e-9 || Math.abs(points[n - 1].z - points[0].z) > 1e-9)
    throw new Error('路径未闭合，末点与首点不重合');

  if (!Number.isFinite(scale) || scale <= 0) throw new Error('scale必须为正有限数值');

  const cells = grid.cells;
  const cellCount = cells.length;

  // 四数组长度各等于cells.length，所有元素有限且一致
  for (const k of ['solid', 'rock', 'river', 'color']) {
    if (!(Array.isArray(world[k]) || ArrayBuffer.isView(world[k])) || world[k].length !== cellCount)
      throw new Error(k + '数组长度必须等于格数' + cellCount);
    if (!(Array.isArray(restored[k]) || ArrayBuffer.isView(restored[k])) || restored[k].length !== cellCount)
      throw new Error('restored.' + k + '数组长度必须等于格数' + cellCount);
    for (let i = 0; i < cellCount; i++) {
      if (!Number.isFinite(world[k][i]))
        throw new Error(k + '[' + i + ']元素必须为有限数值');
      if (!Number.isFinite(restored[k][i]))
        throw new Error('restored.' + k + '[' + i + ']元素必须为有限数值');
      if (world[k][i] !== restored[k][i])
        throw new Error(k + '[' + i + ']与restored不一致');
    }
  }

  // 格心有限且反查同一对象，格号等于数组位置
  for (let i = 0; i < cellCount; i++) {
    const c = cells[i];
    if (!Number.isFinite(c.cx) || !Number.isFinite(c.cz))
      throw new Error('格[' + i + ']中心坐标必须为有限数值');
    if (!Number.isInteger(c.id) || c.id !== i)
      throw new Error('格[' + i + ']的id必须等于数组位置' + i);
    const back = index.cellAt(c.cx, c.cz);
    if (back !== c)
      throw new Error('格[' + i + ']反查cellAt返回对象不一致');
  }

  let mapped = 0, outside = 0, maxError = 0;
  const hitCells = new Set(), restrictedSet = new Set();
  let sample = null;

  for (let i = 0; i < n - 1; i++) {
    const p = points[i];
    if (!Number.isFinite(p.x) || !Number.isFinite(p.z))
      throw new Error('点[' + i + ']坐标必须为有限数值');

    const cell = index.cellAt(p.x / scale, p.z / scale);
    if (!cell) { outside++; continue; }

    // 命中点检查：grid.cells[cell.id]===cell且id整数
    if (!Number.isInteger(cell.id))
      throw new Error('命中格[' + i + ']的id必须为整数');
    if (grid.cells[cell.id] !== cell)
      throw new Error('命中格[' + i + ']通过grid.cells[cell.id]反查不一致');

    mapped++;
    hitCells.add(cell.id);
    if (!allowed(cell)) restrictedSet.add(cell.id);

    // 最大误差：由grid.cells[cell.id]取格心加dx dz后乘scale恢复米坐标对比
    const dx = p.x / scale - cell.cx;
    const dz = p.z / scale - cell.cz;
    if (!Number.isFinite(dx) || !Number.isFinite(dz))
      throw new Error('点[' + i + ']偏移量计算结果非有限数值');

    const recoveredX = (cell.cx + dx) * scale;
    const recoveredZ = (cell.cz + dz) * scale;
    if (!Number.isFinite(recoveredX) || !Number.isFinite(recoveredZ))
      throw new Error('点[' + i + ']恢复米坐标非有限数值');

    const errX = Math.abs(recoveredX - p.x);
    const errZ = Math.abs(recoveredZ - p.z);
    if (errX >= 1e-7 || errZ >= 1e-7)
      throw new Error('点[' + i + ']恢复米坐标误差超限: dx=' + errX + ' dz=' + errZ);

    maxError = Math.max(maxError, errX, errZ);

    if (!sample) {
      sample = { cellId: cell.id, dx, dz, solid: world.solid[cell.id], rock: world.rock[cell.id] };
    }
  }

  // O(cells)非空列统计：每个格独立判断
  let occupied = 0;
  for (let i = 0; i < cellCount; i++) {
    if (world.solid[i] !== 0) occupied++;
  }

  return { columns: cellCount, occupied, mapped, outside, cells: hitCells.size, restricted: restrictedSet.size, maxError, sample };
}
