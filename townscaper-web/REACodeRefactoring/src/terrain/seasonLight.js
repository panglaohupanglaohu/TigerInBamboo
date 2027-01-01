import {seasons} from '../life/seasons.js';

export function setLandscape(view,season){
 const scheme=seasons[season]??seasons.summer;
 view.town.season=season;
 view.landTones.value.forEach((c,i)=>c.set(scheme.land[i]));
 view.shrubColor.value.set(scheme.leaf[1]);
 view.worldMesh.invalidate();
 view.changed();
}

export const landLight=/* glsl */`
if (abs(vField.z)>.5 && vField.z<1.5 && uSeasonOn>.5 && uColorVolumeOn<.5 && uStrataDebug<.5 && uTextureOnly<.5) {
  vec3 wn = inverseTransformDirection(normal,viewMatrix);
  float exposure = dot(wn,uSlopeSun);
  float flood = smoothstep(-.34,.96,exposure);
  float patchNoise = bn(vWPos.xz*.39)-.5;
  bool stone = vField.z<-.5;
  vec3 ramp = stone ? mix(uLandTones[2],uLandTones[3],flood) :
      mix(uLandTones[0],uLandTones[1],smoothstep(.12,1.,exposure+patchNoise*.24));
  if (!stone) ramp=mix(uLandTones[4],ramp,smoothstep(.48,.91,vWPos.y+patchNoise*.14));
  float value=dot(outgoingLight,vec3(.25,.62,.13));
  float shade=smoothstep(.015,.24,value);
  vec3 fill=ramp*mix(vec3(.52,.65,.72),vec3(1.),shade)*(1.+patchNoise*.10);
  float strength=(stone?.73:.79)*(1.-uNight)*(1.-uSnow*smoothstep(.55,.85,vUp));
  // Recover warm red highlights lost in the shoulder of the filmic curve.
  if (ramp.r>ramp.g && vWPos.y>.52) fill.r*=1.+.44*smoothstep(.04,.32,ramp.r-ramp.g);
  if (!stone && uShrub>.5) strength*=mix(.28,1.,smoothstep(.0,.25,vEdge));
  outgoingLight=mix(outgoingLight,fill,strength);
}
`;
