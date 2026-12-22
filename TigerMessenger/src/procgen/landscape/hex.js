const SQRT3 = Math.sqrt(3);

function validateNum(v, name) {
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    throw new TypeError(`${name} must be a finite number`);
  }
}

function validateInt(v, name) {
  if (typeof v !== 'number' || !Number.isSafeInteger(v)) {
    throw new TypeError(`${name} must be a safe integer`);
  }
}

function noNegZero(v) {
  return v === 0 ? 0 : v;
}

export function hexCenter(q, r, size, ox = 0, oz = 0) {
  validateInt(q, 'q');
  validateInt(r, 'r');
  validateNum(size, 'size');
  validateNum(ox, 'ox');
  validateNum(oz, 'oz');
  if (size <= 0) {
    throw new RangeError('size must be positive');
  }
  const x = ox + SQRT3 * size * (q + r / 2);
  const z = oz + 1.5 * size * r;
  if (!Number.isFinite(x) || !Number.isFinite(z)) {
    throw new RangeError('hexCenter result overflowed');
  }
  return { x: noNegZero(x), z: noNegZero(z) };
}

function cubeRound(xf, zf) {
  const yf = -xf - zf;
  let rx = Math.round(xf);
  let ry = Math.round(yf);
  let rz = Math.round(zf);
  const dx = Math.abs(rx - xf);
  const dy = Math.abs(ry - yf);
  const dz = Math.abs(rz - zf);
  if (dx > dy && dx > dz) {
    rx = -ry - rz;
  } else if (dy > dz) {
    ry = -rx - rz;
  } else {
    rz = -rx - ry;
  }
  return { q: noNegZero(rx), r: noNegZero(rz) };
}

export function hexAt(x, z, size, ox = 0, oz = 0) {
  validateNum(x, 'x');
  validateNum(z, 'z');
  validateNum(size, 'size');
  validateNum(ox, 'ox');
  validateNum(oz, 'oz');
  if (size <= 0) {
    throw new RangeError('size must be positive');
  }
  const xf = ((x - ox) / SQRT3 - (z - oz) / 3) / size;
  const zf = (2 / 3 * (z - oz)) / size;
  const result = cubeRound(xf, zf);
  if (!Number.isSafeInteger(result.q) || !Number.isSafeInteger(result.r)) {
    throw new RangeError('hexAt result is not a safe integer');
  }
  return result;
}

export function hexNeighbors(q, r) {
  validateInt(q, 'q');
  validateInt(r, 'r');
  const dirs = [
    [1, 0], [0, 1], [-1, 1],
    [-1, 0], [0, -1], [1, -1]
  ];
  return dirs.map(([dq, dr]) => {
    const nq = q + dq;
    const nr = r + dr;
    if (!Number.isSafeInteger(nq) || !Number.isSafeInteger(nr)) {
      throw new RangeError('hexNeighbors result is not a safe integer');
    }
    return { q: nq, r: nr };
  });
}
