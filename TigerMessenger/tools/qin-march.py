"""Original score for Dragon March. Render with Python, numpy and macOS afconvert."""
import numpy as np, tempfile, subprocess, wave
from pathlib import Path
sr=44100
rng=np.random.default_rng(927)
def render(name,bpm,bars,peace=False):
 beat=60/bpm
 n=round(bars*4*beat*sr)
 mix=np.zeros((n,2))
 def put(at,y,vol,pan=0):
  start=round(at*beat*sr)%n
  chunk=y[:,None]*vol*np.sqrt([1-pan,1+pan])
  k=min(len(chunk),n-start)
  mix[start:start+k]+=chunk[:k]
  mix[:len(chunk)-k]+=chunk[k:]
 def conch(at,hz,length,vol,pan):
  # Breath pressure opens the resonance, then sags as the player releases.
  t=np.arange(int(sr*length))/sr
  def ease(x):
   x=np.clip(x,0,1)
   return x*x*(3-2*x)
  pressure=ease((t-.055)/.32)*ease((length-t)/.58)
  pressure*=.89+.08*np.sin(t*3.1-.75)+.03*np.sin(t*8.73)
  noise=rng.normal(size=len(t))
  drift=np.interp(t,np.arange(0,length+.04,.04),rng.normal(size=len(np.arange(0,length+.04,.04))))
  f=hz*(.992+.009*pressure-.135*np.exp(-t*9)-.067*ease((t-length+.55)/.55)+.0018*drift+.003*np.sin(5*t))
  p=np.cumsum(f)*(2*np.pi/sr)
  breath=np.convolve(noise,np.hanning(53)/4,mode='same')
  lip=p+.017*breath
  shell=np.sin(lip)+pressure*(.52*np.sin(2*lip+.62)+.24*np.sin(3*lip+.85))
  shell+=pressure**3*(.17*np.sin(5*lip)+.066*np.sin(8*lip+.3))
  y=shell*pressure+(.025+.11*np.exp(-t*6))*breath*ease(t/.09)*ease((length-t)/.32)
  put(at/beat,y,vol,pan)
  # Distant returns off opposite valley walls and independent diffuse tails.
  for lag,gain,side in [(.31,.25,-.72),(.65,.19,.86),(1.23,.13,-.54),(1.88,.069,.67)]:
   reflected=np.interp(t*(1-lag*.0014),t,y)
   put((at+lag)/beat,reflected,vol*gain,side)
  size=1<<(len(t)+int(sr*3.1)).bit_length()
  spec=np.fft.rfft(y,size)
  tau=np.arange(int(sr*3))/sr
  for side in (-1,1):
   ir=rng.normal(size=len(tau))*ease(tau/.19)*np.exp(-tau*1.72)
   ir=np.convolve(ir,np.ones(39)/39,mode='same')
   echo=np.fft.irfft(spec*np.fft.rfft(ir,size),size)[:len(t)+len(ir)]
   put((at+.08)/beat,echo,vol*.095/np.std(echo),side*.94)
 def column(m,act):
  # Mono low drum and distant conch. Let the attack through before the pedal swells.
  for i in ((0,2),(0,1.5,2),(0,1,2,3))[act]:
   t=np.arange(round(sr*.82))/sr
   f=36.708 if i in (0,2) else 41.203
   p=2*np.pi*f*t+5*(1-np.exp(-t*32))
   wavefront=np.sin(p)+.29*np.sin(2*p)+.15*np.sin(3*p)
   put(m+i,wavefront*(1-np.exp(-t*140))*np.exp(-t*4.6)*np.minimum(1,(.82-t)*10),.98)
  if m%32==0:
   conch(m*beat+.24,[110,146.83,110][act],2.65,.22,-.16)
  # Alternate iron accents in the gaps between the massed drum strokes.
  for j in range(4):
   t=np.arange(round(sr*.35))/sr
   y=sum(np.sin(2*np.pi*f*t)*np.exp(-t*d) for f,d in [(181,18),(374,24),(621,20),(1363,36),(2488,45)])
   put(m+j+.5,y*np.minimum(1,t*800)*np.minimum(1,(.35-t)*40),.082 if j%2 else .045,(-1)**j*.64)
 def note(at,key,vol,dur,kind,pan=0):
  t=np.arange(int(sr*dur*beat))/sr
  hz=440*2**((key-69)/12)
  a=2*np.pi*t
  if kind=='drum':
   # Stretched skin modes, short stick transient and a longer bass shell.
   low=key<40
   p=a*hz+6*(1-np.exp(-t*38))
   noise=rng.normal(size=len(t))
   stick=np.convolve(noise,np.ones(9)/3,'same')*np.exp(-t*66)
   y=(np.sin(p)+.46*np.sin(1.59*p)+.28*np.sin(2.14*p)+.18*np.sin(2.92*p))*np.exp(-t*(5 if low else 10))
   y+=.36*stick+.22*np.sin(a*hz*4.16)*np.exp(-t*31)
  elif kind=='gong':
   y=sum(np.sin(a*hz*k)*np.exp(-t*.26*k) for k in (1,1.42,2.13,2.77,3.9,5.06,7.22))*.26*np.exp(-t*.92)
  elif kind=='chorus':
   # Alternating open vowels, staggered voices on both sides of the stage.
   y=np.zeros_like(t)
   for cents in [-9,0,7]:
    f=hz*2**(cents/1200)
    phase=a*f+.064*np.sin(a*5.2+cents)+rng.random()*6
    for partial in range(1,26):
     h=partial*f
     strength=.14/partial+sum(g*np.exp(-((h-fc)/spread)**2) for fc,spread,g in [(665,110,.26),(1120,145,.20),(2480,180,.085)])
     y+=strength*np.sin(phase*partial)
   y*=np.minimum(1,t*12)*np.minimum(1,(t[-1]-t)*6)
  elif kind=='reed':
   p=a*hz+.16*np.sin(a*5.3)*np.minimum(1,t*3)+1.8*np.exp(-t*27)
   y=(np.sin(p)+.39*np.sin(2*p)+.17*np.sin(3*p)+.09*np.sin(4*p))*(1-np.exp(-t*22))*(.84+.12*np.cos(7*t))
  else:
   p=a*hz+.6*np.exp(-t*31)
   y=sum(np.sin(k*p*(1+.00023*k*k))*np.exp(-t*(1.7+k*.97))/k**.78 for k in range(1,8))
  if not peace and kind!='drum':
   vol*=dict(pluck=.19,reed=.15,chorus=.23,gong=.46)[kind]
  fade=.12 if kind=='reed' else .025
  put(at,y*np.minimum(1,t/.003)*np.minimum(1,(t[-1]-t)/fade),vol,pan)
 # D pentatonic, answering phrases over a changing open fifth.
 themes=[[62,69,74,76,74,69,67,64],[62,64,67,69,74,79,76,74],
 [81,79,76,74,69,74,76,79],[76,74,69,67,64,67,69,62],
 [69,74,76,79,81,86,81,79],[76,79,74,69,67,64,62,57],
 [62,67,69,74,76,74,69,64],[67,64,62,57,62,69,62,62]]
 def cello(at,key,length,gain,pan):
  t=np.arange(round(sr*length))/sr
  env=np.minimum(1,t/.22)*np.minimum(1,(t[-1]-t)/.24)*(.63+.37*np.sin(np.pi*t/length))
  for sign in (-1,1):
   f=440*2**((key-69+sign*.045)/12)
   p=2*np.pi*f*t+.076*np.sin(2*np.pi*(4.9+.2*sign)*t)
   y=sum(np.sin(k*p)*(.42+np.exp(-((k*f-490)/240)**2))/k**.83 for k in range(1,17))
   put(at/beat,y*env,gain,pan+sign*.14)
 if not peace:
  for bar in range(24):
   cello(2*bar,[38,45,50,52,53,52,50,45][bar%8],2.03,.072,-.23)
 for b in range(bars):
  m=b*4; phrase=themes[b%8]; root=[38,38,43,45,38,43,45,38][b%8]
  if b%4==0:note(m,52 if not peace else 69,.25,6,'gong',.22)
  if not peace:
   act=b//8
   column(m,act)
   for i in [(0,2),(0,1.5,2),(0,1,2,3)][act]:
    note(m+i,35 if i in (0,2) else 38,.98 if not i else .82,2,'drum')
   answer=[(.75,1.5,3,3.5),(.5,1,1.75,2.5,3,3.5),(.5,.75,1.5,2.5,2.75,3.5)][act]
   if b%4==3:answer=(.5,1.25,1.5,2.5,*[3+j/8 for j in range(8)])
   for j,i in enumerate(answer):
    note(m+i,46 if j%2 else 50,.24+.34*(i/4),.9,'drum',(-1)**j*.52)
   for i in (0,2):note(m+i,root,.42,2,'pluck',-.24)
  for i,k in enumerate(phrase):
   if peace and i%2:continue
   note(m+i*.5,k,.32 if i%2==0 else .23,2.8,'pluck',.34)
   if i%2==0:note(m+i*.5+.035,k-12,.24,2.8,'pluck',-.48)
  if b>=2 or peace:
   for i,d in ([(0,2),(4,1),(6,1)] if b%2==0 else [(0,1.5),(3,.5),(4,2)]):
    note(m+i*.5,phrase[i]-(12 if peace or b<8 else 0),.15 if peace else .24,d,'reed',-.17)
  if not peace and b%4 in (2,3):
   for at,key in ((0,50),(2,57)) if b%4==2 else ((0,55),(1,52),(2,50)):
    note(m+at,key,.19,1.6 if at==2 or b%4==2 else .86,'chorus',.32 if b%4==2 else -.32)
  if b%4==3 and not peace:
   for i in range(8):note(m+3+i/8,phrase[-1]+12,.09,1,'pluck',.45)
 for delay,gain in [(.082,.12),(.174,.1),(.31,.095),(.52,.08),(.81,.05)]:
  mix[:]+=gain*(1 if peace else .43)*np.roll(mix[:,::-1],int(sr*delay),axis=0)
 y=np.tanh(mix*(1.16 if peace else .84))*.89
 if not peace:
  save('qin-conch-body',y)
  # A non-looping eight-bar entrance. Constant quarter-note grid throughout.
  body=y
  n=sr*16
  mix=np.zeros((n,2))
  conch(0,110,3.18,.54,-.12)
  conch(5.2,109.4,2.42,.27,.58)
  conch(10.55,146.83,2.25,.34,-.36)
  for i in range(4,16):
   note(i/beat,35,.62+.036*(i-4),1.95,'drum')
   t=np.arange(sr)/sr
   put(i/beat,np.sin(2*np.pi*36.708*t+5*(1-np.exp(-t*32)))*np.exp(-t*4.6)*np.minimum(t*140,1),.57+.03*(i-4))
   if i>=10:note(i/beat+1,46,(i-9)*.052,.9,'drum',.35)
  for i,key in enumerate([38,41,43,45,50,52]):
   cello(4+2*i,key,2,.11+.025*i,.16)
   if i>=2:cello(4+2*i,key+7,2,.09,-.29)
  for delay,amount in [(.09,.12),(.22,.1),(.51,.055)]:
   lag=round(delay*sr)
   mix[lag:]+=mix[:-lag,::-1]*amount
  mix[-2205:]*=np.linspace(1,0,2205)[:,None]
  y=np.vstack((.89*np.tanh(mix*.84),body))
 save(name,y)

def save(name,y):
 n=len(y)
 with tempfile.TemporaryDirectory() as tmp:
  path=Path(tmp)/'score.wav'
  with wave.open(str(path),'wb') as w:
   w.setparams((2,2,sr,n,'NONE',''));w.writeframes((y*32767).astype('<i2').tobytes())
  subprocess.run(['afconvert','-f','m4af','-d','aac','-b','192000',str(path),'music/'+name+'.m4a'],check=True)
render('qin-conch',120,24)
render('qin-truce',80,8,True)
