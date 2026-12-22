export function addPurlins(parts, xs) {
  for (const z of [-2, -1, 0, 1, 2]) {
    const sample = z + (z < 0 ? -.07 : .07);
    const r = parts.find(p => p.kind === 'rafter' && p.a[2] <= sample && sample <= p.b[2]);
    if (!r) throw new Error(`No rafter at z=${sample}`);
    const m = (r.b[1] - r.a[1]) / (r.b[2] - r.a[2]);
    const top = r.a[1] + (sample - r.a[2]) * m - r.width / 2 * Math.hypot(1, m);
    if (top - .14 <= 3.825) throw new Error(`Purlin clearance at z=${z}`);
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i];
      parts.push({ kind: 'strut', a: [x, 3.825, z], b: [x, top - .14, z], width: .125, color: '#943722' });
      if (i < xs.length - 1) {
        parts.push({ kind: 'purlin', a: [x, top - .07, z], b: [xs[i + 1], top - .07, z], width: .14, color: '#874322' });
      }
    }
  }
}
