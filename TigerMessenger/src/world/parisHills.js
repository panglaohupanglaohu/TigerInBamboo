// Horizontal scale applies to both axes of the city chart.
export const span=Math.sqrt(1.5), rise=1.5;
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
export const streamX=b=>1.02+.24*Math.sin((b+19)*.44)-5.3*ease((-b-24)/12)+2*ease((-b-38)/12);
export const streamWidth=b=>.84+.63*ease((-b-23)/7)+.62*ease((b+12)/6);
export const streamLevel=b=>.02+Math.max(0,-b-6)*.205;
export const streamDistance=(a,b)=>Math.hypot(a-streamX(b),Math.max(0,-50-b,b+6));
export function cityHill(a,b){
 const hill=(x,z,w,d,h)=>h*Math.exp(-(((a-x)/w)**2+((b-z)/d)**2));
 const hills=hill(-17,-45,22,21,9)+hill(31,-39,25,23,8)+hill(-62,10,20,20,5)
  +hill(31,46,24,21,6)+hill(-18,34,20,16,4)+hill(0,33,12,16,3);
 return hills*ease((Math.abs(b)-5)/18);
}
