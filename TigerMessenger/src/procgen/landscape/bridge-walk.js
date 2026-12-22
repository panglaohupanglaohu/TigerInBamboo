export function bridgeWalk(length, seconds) {
  if (typeof length !== 'number' || !Number.isFinite(length) || length <= 3) {
    throw new RangeError('length must be a finite number greater than 3');
  }
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
    throw new RangeError('seconds must be a non-negative finite number');
  }

  const DURATION = 12;
  const zStart = length + 0.25;
  const zEnd = -1.75;

  let t = seconds / DURATION;
  if (t >= 1) t = 1;

  // Cubic smoothstep: 3t² - 2t³
  const s = t * t * (3 - 2 * t);

  const z = zStart + (zEnd - zStart) * s;
  const done = seconds >= DURATION;

  return {
    eye: [0, 1.6, z],
    target: [0, 1.55, z - 4],
    done
  };
}
