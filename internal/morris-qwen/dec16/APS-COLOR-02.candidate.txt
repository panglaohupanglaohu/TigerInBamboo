export function coastPalette(terrain, town) {
  const colors = [...town.colors];
  colors[1] = '#d69c49';
  colors[2] = '#70915b';
  colors[3] = '#417994';
  colors[7] = '#e8d9b8';
  colors[9] = '#b24939';
  colors[12] = '#47816b';

  return {
    terrain: {
      ...terrain,
      rock: '#b6b5a7',
      rockShade: '#949f9d',
      rockPale: '#cfc8b2',
      rockDark: '#647981',
      strata: '#83867d',
      grass: '#96aa79',
      grassDeep: '#748f6d',
      moss: '#b2b780',
      mossDeep: '#83966a',
      lip: '#e0c697',
      sand: '#d6c39e',
      sandBright: '#e3d7b6'
    },
    town: { ...town, colors },
    scrub: ['#b38e50', '#c9ad69', '#71834e', '#859758', '#c38143'],
    grove: ['#284e43', '#456948', '#356049'],
    road: '#ead5ad'
  };
}
