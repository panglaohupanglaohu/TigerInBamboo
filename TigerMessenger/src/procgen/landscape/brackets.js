export function brackets(P, xs, zs) {
  for (const x of xs) for (const z of zs) {
    const s = Math.sign(z);
    P('bracket', [x, 3.4, z], [x, 3.495, z], .23, '#8B2500');
    P('bracket', [x - .42, 3.54, z], [x + .42, 3.54, z], .09, '#B22222');
    P('bracket', [x - .42, 3.54, z], [x - .59, 3.605, z], .09, '#B22222');
    P('bracket', [x + .42, 3.54, z], [x + .59, 3.605, z], .09, '#B22222');
    P('bracket', [x, 3.63, z - .29 * s], [x, 3.63, z + .64 * s], .09, '#2E8B57');
    P('bracket', [x, 3.63, z + .64 * s], [x, 3.705, z + .76 * s], .09, '#2E8B57');
    P('bracket', [x - .34, 3.585, z], [x - .34, 3.675, z], .105, '#DAA520');
    P('bracket', [x + .34, 3.585, z], [x + .34, 3.675, z], .105, '#DAA520');
  }
}
