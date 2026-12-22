import {bayFrame} from './bays.js';
import {lakeInk} from './lake-ink.js';
import {brackets} from './brackets.js';
import {addPurlins} from './purlin.js';
import {yingzao,songFrame} from './yingzao.js';
export function portico(style, count=3, {left=1,right=1,method}={}) {
  if (style !== 'east' && style !== 'west') throw new Error('style must be east or west');
  if(style==='west' && count!==3)throw Error('拱廊需要完整三间');
  const {half,axes:xs,intervals,roofSteps}=bayFrame(count);
  const rule=style==='east'&&method?yingzao(method,count):null;
  // Keep samples at each purlin and extrapolate the last slope to the eave.
  const at=j=>rule?Math.sign(j-8)*(Math.abs(j-8)<=6?Math.abs(j-8)/3:2+.4*(Math.abs(j-8)-6)):-2.8+j*(5.6/16);
  const parts = [];
  const P = (kind, a, b, w, c) => {
    if (w <= 0) return;
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    if (dx * dx + dy * dy + dz * dz < 1e-12) return;
    parts.push({ kind, a, b, width: w, color: c });
  };
  const Y = (x, z) => {
    const t = Math.abs(z) / 2.8;
    if (style === 'east') {
      const profile=rule?4.4+rule.lift(z):4.1+1.8*(1-t)**2;
      return profile+0.6*Math.max(0,Math.abs(x)-half)**2*t**2;
    }
    return 5.7 - 1.7 * t;
  };

  const zs = [-2, 2];
  if (style === 'east') {

    if(rule)songFrame(parts,xs,zs,rule);
    else {
    // Columns from 0 to 3.3
    for (const x of xs) for (const z of zs) {
      P('column', [x, 0, z], [x, 3.3, z], 0.25, '#8B2500');
    }

    brackets(P, xs, zs);
    // Horizontal beams at z=±2
    for (const z of zs) {
      P('beam', [-half, 3.3, z], [half, 3.3, z], 0.2, '#8B2500');
      P('beam', [-half, 3.75, z], [half, 3.75, z], 0.15, '#DAA520');
    }
    // Cross beams along x at each column x
    for (const x of xs) {
      P('beam', [x, 3.75, -2], [x, 3.75, 2], 0.15, '#8B2500');
    }

    }
    // Longitudinal rows of rafters (椽条) following roof surface, y - 0.05
    for (let i = 0; i <= intervals; i++) {
      const x = -half + i * (2*half / intervals);
      for (let j = 0; j < 16; j++) {
        const z1 = at(j),z2=at(j+1);
        const y1 = Y(x, z1) - 0.05;
        const y2 = Y(x, z2) - 0.05;
        P('rafter', [x, y1, z1], [x, y2, z2], 0.08, '#8B4513');
      }
    }

    // Ridge
    P('ridge', [-half-left*.5, Y(0,0), 0], [half+right*.5, Y(0,0), 0], 0.2, '#DAA520');

  } else {
    // west


    // Side walls: 10 vertical columns per side at x=±4.5, z from -1.8 to 1.8 step 0.4
    for (const x of [-4.5, 4.5]) {
      for (let z = -1.8; z <= 1.8 + 1e-9; z += 0.4) {
        const yTop = Y(x, z);
        P('wall', [x, 0, z], [x, yTop, z], 0.4, '#C2B280');
      }
    }

    // Piers at 8 positions (xs × zs) from 0 to 2.35
    for (const x of xs) for (const z of zs) {
      P('pier', [x, 0, z], [x, 2.35, z], 0.5, '#C2B280');
    }

    // Supplementary columns from 2.35 to Y(x,z) at each pier position
    for (const x of xs) for (const z of zs) {
      const yTop = Y(x, z);
      P('pier', [x, 2.35, z], [x, yTop, z], 0.35, '#C2B280');
    }

    // Arches: 192 segments total (2 rows × 3 bays × 32 segments each)
    for (const z of zs) {
      for (let bay = 0; bay < 3; bay++) {
        const cx = (xs[bay] + xs[bay + 1]) / 2;
        const r = (xs[bay + 1] - xs[bay]) / 2;
        for (let s = 0; s < 32; s++) {
          const a1 = Math.PI * s / 32, a2 = Math.PI * (s + 1) / 32;
          P('arch',
            [cx - r * Math.cos(a1), 2.35 + r * Math.sin(a1), z],
            [cx - r * Math.cos(a2), 2.35 + r * Math.sin(a2), z],
            0.2, '#B8A878');
        }
      }
    }

    // Arch crown beam at y=3.96
    for (const z of zs) {
      P('beam', [-4.5, 3.96, z], [4.5, 3.96, z], 0.2, '#A0926B');
    }

    // Horizontal tie beams at z=±2
    for (const z of zs) {
      P('beam', [-4.5, 2.35, z], [4.5, 2.35, z], 0.2, '#A0926B');
    }

    // Triangular trusses from Y(x,±2) to ridge and horizontal tie beams
    for (const x of xs) {
      const yL = Y(x, -2);
      const yR = Y(x, 2);
      // Left rafter: from (x, yL, -2) to ridge (x, 5.7, 0)
      P('truss', [x, yL, -2], [x, 5.7, 0], 0.15, '#A0926B');
      // Right rafter: from (x, yR, 2) to ridge (x, 5.7, 0)
      P('truss', [x, yR, 2], [x, 5.7, 0], 0.15, '#A0926B');
      // Horizontal tie beam at base of truss
      P('truss', [x, yL, -2], [x, yR, 2], 0.12, '#A0926B');
    }

    // Ridge
    P('ridge', [-5, 5.7, 0], [5, 5.7, 0], 0.2, '#A0926B');
  }

  // Roof surface: width follows the connected bays
  const roof = [];
  for (let i = 0; i <= roofSteps; i++) {
    const x = -(half+left) + i * ((2*half+left+right) / roofSteps);
    const row = [];
    for (let j = 0; j < 17; j++) {
      const z = at(j);
      row.push([x, Y(x, z), z]);
    }
    roof.push(row);
  }

  const seated = seatRoof(parts, style);
  if (style === 'east') { addPurlins(seated, xs); lakeInk(seated); }
  return { parts: seated, roof };
}

export function seatRoof(parts, style) {
  const e = style === 'east';
  return parts.filter(p => !(
    !e && p.kind === 'beam' && p.a[1] === 2.35 && p.b[1] === 2.35
  )).map(p => {
    const q = { ...p, a: [...p.a], b: [...p.b] };
    if (e) {
      if (q.kind === 'rafter') { q.a[1] -= 0.12; q.b[1] -= 0.12; }
    } else {
      if (q.kind === 'wall' && Math.abs(q.a[0] - q.b[0]) < 1e-6 && Math.abs(q.a[2] - q.b[2]) < 1e-6) {
        if (q.a[1] > q.b[1]) q.a[1] -= 0.16; else q.b[1] -= 0.16;
      }
      else if (q.kind === 'pier' && Math.max(q.a[1], q.b[1]) > 4) {
        if (q.a[1] > q.b[1]) q.a[1] -= 0.16; else q.b[1] -= 0.16;
      }
      else if (q.kind === 'truss') q.a[1] -= 0.11, q.b[1] -= 0.11;
    }
    return q;
  });
}
