import * as T from 'three';

// A single seal on both faces of the wind mesh. All paths are in flag coordinates.
export function dragonBannerTexture(){
  const c=document.createElement('canvas'); c.width=1024;c.height=512;
  const g=c.getContext('2d');g.scale(4,4);
  const ink='#861c19', red='#b22919', gold='#ffdb64';
  function draw(d,fill,stroke,width=1){
    const p=new Path2D(d);
    if(fill){g.fillStyle=fill;g.fill(p);}
    if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke(p);}
  }
  // Horizontal rail, rectangular silk panel and separate dark streamers.
  const black='#281d25';
  g.fillStyle=black;g.fillRect(0,0,252,8);
  for(let i=0;i<6;i++){
    const y=11+i*19;
    draw('M139 '+y+' q50 5 113 -2 l-10 5 12 5 q-50 6 -115 1Z',i%2?black:'#602322');
  }
  g.fillStyle='#df9f3a';g.fillRect(1,6,152,120);
  g.strokeStyle=black;g.lineWidth=5;g.strokeRect(3,6,149,119);
  g.fillStyle='#f1d5a0';g.beginPath();g.arc(77,66,53,0,Math.PI*2);g.fill();
  g.lineWidth=4;g.stroke();
  g.translate(17,24);g.scale(.59,.66);
  // Coiled body and flame tail.
  draw('M73 62 C114 -30 222 42 152 74 C121 89 94 57 87 84 C83 102 130 106 153 85 Q171 72 185 84 Q177 85 175 92 Q189 88 193 74 Q200 104 163 104 L169 97 C106 139 31 91 80 61 C109 44 135 75 149 52 C163 31 101 24 88 68Z',red,ink,2);
  draw('M90 48Q122 9 153 36 M161 56C132 91 97 43 77 77 Q69 99 111 106',null,gold,3);
  for(let i=0;i<8;i++){
    g.save();g.translate(97+i*7,30-9*Math.sin(i*.42));g.rotate(i*.15-.5);
    draw('M-4 1L1 -8L4 3Z',ink);g.restore();
  }
  for(let i=0;i<7;i++)draw('M'+(95+7*i)+' 62 q5 5 0 10',null,gold,1.3);
  // Antlers, swept mane, brow and jaws.
  draw('M61 42L39 21 55 30 55 16 70 34 91 13 84 25 103 20 71 45Z',ink);
  draw('M32 48L47 48 57 34 86 32 77 40 100 36 88 49 105 48 88 60 100 70 78 67 72 81 62 64 51 76 25 70 47 68 55 57 33 62 24 55 25 44Z',red,ink,2);
  draw('M41 58L45 66 49 56 M30 58L33 65 37 58 M53 42L74 44 60 50Z',gold);
  draw('M57 40L50 34 75 40 67 42Z M27 49L39 51 34 55Z M60 44L66 44 62 48Z',ink);
  draw('M30 51C8 19 36 14 38 30 Q38 38 30 34 M43 65C4 89 28 108 48 96 Q57 89 44 87',null,ink,2);
  draw('M134 63L120 48 111 49 104 39 105 49 96 46 104 55 96 59 114 56 125 70Z M82 78L58 86 50 101 41 104 51 106 46 114 59 106 64 114 64 100 71 92 88 91Z',ink);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace; t.anisotropy=4;return t;
}

export function crownSquad(squad){
  const cloth=squad.flag.userData.cloth;
  cloth.material.map?.dispose();
  cloth.material.map=dragonBannerTexture();
  cloth.material.needsUpdate=true;
}
