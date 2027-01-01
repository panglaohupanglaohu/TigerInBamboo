from PIL import Image,ImageDraw
from pathlib import Path
def contact(names,file,width,height):
 out=Image.new('RGB',(width*3,(height+22)*((len(names)+2)//3)),'#122d32')
 for i,n in enumerate(names):
  p=Path(n+'.png')
  if not p.exists():continue
  im=Image.open(p);im.thumbnail((width,height))
  x,y=(i%3)*width,(i//3)*(height+22)
  out.paste(im,(x,y));ImageDraw.Draw(out).text((x+5,y+height+3),p.stem,fill='white')
 out.save(file+'.jpg',quality=90)
contact(['fast/'+s for s in 'bookshop citadel apostles moss old-port swamp moon-lake gate crystal'.split()],'regions',310,194)
contact(['final-game','final-mobile','final-quest']+['final-stage-'+str(i) for i in range(6)],'story',310,194)
