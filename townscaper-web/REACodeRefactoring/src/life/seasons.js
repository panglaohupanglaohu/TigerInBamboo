// Cool slopes, sunlit turf, shaded stone, lit stone, sand; calibrated for the daylight filmic curve.
export const seasons={
 spring:{land:['#64ac9e','#a5c795','#9baba2','#e4d3bb','#ebdcb5'],leaf:['#6d9586','#91b29a','#a9c194'],lawn:['#9eb68e','#afc397','#99b695']},
 summer:{land:['#63b1af','#8ead81','#89999b','#d9cfbe','#e3d4ad'],leaf:['#538279','#689887','#7ba396'],lawn:['#91aa80','#9eb68e','#88aa8c']},
 autumn:{land:['#cf8b71','#ffb271','#dc9379','#ffddac','#ffe1ae'],leaf:['#5c827c','#77a094','#9bb398'],lawn:['#e6ba8b','#dbab70','#d29466']},
 winter:{land:['#7e9ba9','#d7ded2','#828fa0','#c0c7cb','#d8d4c5'],leaf:['#718b90','#9aafb0','#bbcaca'],lawn:['#b8c8c5','#a0b7b9','#d1d7ce']}
};
export function seasonalFoliage(key){
 const theme=seasons[key]??seasons.summer;
 return {grass:theme.lawn,dry:theme.lawn,crown:theme.leaf,hedge:theme.leaf,shrub:theme.leaf,
   shrubWarm:[theme.leaf[1],theme.leaf[0],theme.leaf[2],theme.leaf[1],theme.leaf[0]]};
}
