export function lakeInk(parts) {
  const kindMap = {
    column: '#754C40',
    beam: '#694537',
    rafter: '#936849',
    purlin: '#795441',
    strut: '#815947',
    ridge: '#455355'
  };

  const bracketMap = {
    '#2E8B57': '#60766C',
    '#DAA520': '#A58A60'
  };

  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (kindMap[p.kind] !== undefined) {
      p.color = kindMap[p.kind];
    } else if (p.kind === 'bracket') {
      const c = p.color;
      if (bracketMap[c] !== undefined) {
        p.color = bracketMap[c];
      } else {
        p.color = '#815442';
      }
    }
  }
}
