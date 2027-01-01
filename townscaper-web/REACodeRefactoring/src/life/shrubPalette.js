import {seasons,seasonalFoliage} from './seasons.js';

// Shade and light share the same swatches as the generated cliff and garden clusters.
export function shrubPalette(season='summer'){
 const {leaf}=seasons[season]??seasons.summer;
 return seasonalFoliage(season).shrubWarm.map((tone,i)=>[leaf[i%2],tone]);
}
export const shrubBank=seasonalFoliage('summer').shrubWarm;
