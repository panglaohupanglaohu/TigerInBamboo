from pathlib import Path
import re
p=Path('src/main.js');s=p.read_text()
def cut(a,b,new=''):
 global s
 i=s.index(a);j=s.index(b,i);s=s[:i]+new+s[j:]
cut('import {courierEncounter}', 'const activeCitadel=', 'let patrol=null, patrolLoading=false;\n')
cut('const battleDirector=', 'function updatePatrol')
cut('// 圣城战观战镜头','const keys = createInput')
cut('  const director=battleDirector();','if (!cockpitView&&!targetCityInspection','  ')
cut("  if (entryParams.get('tour') === 'bookshop-battle' && entryBookshop)", "  if (entryParams.get('tour') === 'moon-grass')")
cut("const follow=document.createElement('button');follow.textContent=batianFollowCamera", 'batianHud.append(select')
s=s.replace('back,follow,status','back,status').replace('batianFollowCamera?camera.position:','').replace('followPatrol=patrolLoading=false','patrolLoading=false').replace('patrol.update(dt,globalThis.__tmBattleCam===true)','patrol.update(dt,false)').replace(",onPhase:p=>{if(warMenu&&p==='citadel')setBattleCam(true);}",'')
s=re.sub(r'\(battleCamActive\(\) \? \w+\(\w+\) : (cameraRig\.\w+\(\w+\))\)',r'\1',s)
s=''.join(l for l in s.splitlines(True) if not any(k in l for k in ['setBattleCam(', 'let batianFollowCamera=']))
p.write_text(s)
p=Path('index.html');s=p.read_text();p.write_text(''.join(l for l in s.splitlines(True) if not any(k in l for k in ['quest-war-cam','battle-cam-bar','id="dragon-patrol"'])))
p=Path('src/world/vikings/dragonMarch.js');s=p.read_text().replace('<button>观战</button> ','').replace('[view,sound,retry,exit]','[sound,retry,exit]').replace('=view.style.cssText','=sound.style.cssText')
p.write_text(''.join(l for l in s.splitlines(True) if '__tmSetBattleCam' not in l))
p=Path('src/world/vikings/dragonPatrol.js');s=p.read_text().replace(' <button>返回 Esc</button>','').replace('[next,sound,exit]','[next,sound]').replace(' document.body.append(bar);',' bar.hidden=true;')
p.write_text(s.replace(' exit.onclick=()=>globalThis.__tmSetBattleCam(false);\n',''))
