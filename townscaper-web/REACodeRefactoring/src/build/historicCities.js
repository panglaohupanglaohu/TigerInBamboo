// Original miniature architectural studies. Slot 7 is the studio sample.
export function historicCities(style){
 function city(id,name,colors,materials,slope,overhang,window='tall'){
   const p=style(name,colors,materials);
   p.architecture={roofType:id,wall:p.colors[7],roof:p.harbour.roof,trim:p.harbour.frame,slope,overhang,window,timber:false};
   return p;
 }
 return {
   paris:city('paris','法国 · 巴黎奥斯曼','e1c9aa eadac3 e7ceb0 d8c3a6 e4d2b7 f2e2c5 d7bd9c ead8b9 f0dbb8 d5bda4 e9d9c4 dec7ad f3dfc0 e2c6a8 f3e3ce','495968 637482 374656 d7c9b7 c8baa6 543a2e 354958 fff3db b19b83',1.12,.05),
   karlsruhe:city('karlsruhe','巴登 · 新古典主义','ddbd91 f1c562 dfad80 e1b99e f4dec3 d9a481 edc787 f0daad d5b999 d48d71 eaca98 d9b28e e5c790 d19d76 f4dfb5','a65038 c46d49 793f34 c9af8a ddc49d 385548 365160 ffedcf ab7959',.87,.055),
   carcassonne:city('carcassonne','法国 · 卡尔卡松','c9ae8b ccb393 d7bd98 c4a583 c5b49e cfaf89 bca07c e2c59b bca585 c19d7a d4ba93 d6bc9c c4ac8b d7b88e d5b390','354958 536171 273644 b99e7d d0b495 613a26 2b343d e3c59c 987958',1.36,.068),
   karlstejn:city('karlstejn','捷克 · 山城古堡','bdb3a2 d8cdb3 b7ad9b a3927b e4d7bc cabc9e b9ae99 e9ddc6 a39687 b8aa95 cdbca3 a3998c b5a391 cec6bb d4bf9e','354654 48586b 202f39 988975 b2a795 57372a 263743 d8cdb6 877869',1.73,.075),
   bohemia:city('bohemia','波西米亚 · 彩绘街屋','cd795b efc36f 94b4a2 d9a7a2 f4dfb3 b35947 ddaa72 f7e6c4 81a5ac b47a79 ed996e d9b366 9ca886 d3aa9a e4c3b0','b44a32 d1653d 783827 b49c89 c9b197 37625a 324453 fff0ce 9c5840',1.21,.045,'arch'),
   edinburgh:city('edinburgh','苏格兰 · 爱丁堡老城','af9271 c4ae8c 968679 a0806a b9ac94 d2be9b 9b9085 bba78a a89a83 b88d75 c6b89e b39d86 a29275 9a8171 cdb596','424f60 566373 343b44 857e77 a1988b 553e33 273748 d8cab0 8f7e65',1.62,.027),
   aberdeen:city('aberdeen','苏格兰 · 阿伯丁银城','a5acb0 c2c4c1 969da2 b4afa7 b3bdc4 a1a1a1 b8b6b3 bfc2c6 9ea9ab a1a9b7 aba79f b5b6bb 929ca5 c3bfba a8a6ac','384553 515d6c 313841 8c9094 a8a9a7 293f48 2f414e f5f1de 838a91',1.13,.04),
   bath:city('bath','英国 · 巴斯排屋','e0c599 eed5a4 d8bb91 e3cca6 d5c2a4 d9bc8b f2dcb9 e8d1aa d1b68f ebd5b2 e0c49b e6cda0 ddc6a5 e3cfb4 f0d8ac','60646a 747778 544d46 c4b297 d0c3ab 264c43 344956 fff4dc b29874',.48,.024),
   venice:city('venice','意大利 · 威尼斯河岸','da9675 f1d295 e1ac89 d7937f eac9a6 e8a771 ecd6bc f5e3c4 d99e89 b96f56 e7b875 e3b581 c78b78 d5b8a3 f2cabe','c6744b d78a61 8c4d38 b8a598 cfbdab 356762 294451 f8ebce b78465',.86,.065,'arch'),
   porto:city('porto','葡萄牙 · 波尔图河岸','5987a5 e1b052 55928b a56555 b4a2a0 df8869 dabd89 759db2 a5bfc2 b95641 cf814c d9a866 608c86 84b1c4 e8ae97','ba5939 d47146 803b29 988d7b b2a997 28584e 294754 fcf2cf 547ea1',.79,.088,'arch')
 };
}

// The facade helper uses local metres, with x=0 at the centre of each wall.
export function historicFace(id,beam,len,L,K,entry,street,level,form){
 if(id==='paris'){
   beam(0,L-.038,0,len,.034,.026,K.frame);
   if(level===3||level===5){
     beam(0,.005,.028,len,.028,.086,K.band);
     beam(0,.125,.065,len,.014,.014,K.roofTrim);
     const count=Math.max(3,Math.round(len/.085));
     for(let i=0;i<count;i++)beam(((i+.5)/count-.5)*len,.028,.065,.009,.098,.012,K.roofTrim);
   }
 }else if(id==='carcassonne'){
   beam(0,L-.037,0,len,.027,.015,K.band);
 }else if(id==='karlstejn'){
   for(const side of [-1,1])for(let j=0;j<3;j++){
     const width=j%2?.078:.049;
     beam(side*(len-width)/2,j*L/3,0,width,L/3-.007,.012,K.band);
   }
   if(form==='tower'||level%3===0)beam(0,L-.05,0,len,.037,.031,K.roofTrim);
 }else if(id==='bohemia'){
   beam(0,L-.046,0,len,.026,.029,K.frame);
   beam(0,L-.068,0,len,.013,.016,K.band);
   for(const side of [-1,1]){
     const x=side*(len-.052)/2;
     beam(x,0,0,.038,L,.014,K.frame);
     for(let j=0;j<4;j++)beam(x,.045+j*.1,.014,.054,.038,.006,K.frame);
   }
 }else if(id==='edinburgh'){
   for(const side of [-1,1])for(let i=0;i<4;i++){
     const width=i%2?.055:.092;
     beam(side*(len-width)/2,i*L/4,.001,width,L/4-.006,.014,K.band);
   }
   beam(0,L-.034,0,len,.026,.019,K.band);
 }else if(id==='aberdeen'){
   for(let i=1;i<=4;i++)beam(0,i*L/5,0,len,.004,.003,K.band);
   beam(0,L-.045,0,len,.035,.027,K.band);
   beam(0,L-.016,0,len,.013,.034,K.frame);
 }else if(id==='bath'||id==='karlsruhe'){
   for(const side of [-1,1]){
     const x=side*(len-.074)/2;
     beam(x,0,0,.052,L-.05,.029,K.frame);
     beam(x,L-.095,0,.082,.032,.043,K.frame);
     beam(x,.005,0,.072,.033,.038,K.band);
   }
   beam(0,L-.065,0,len,.038,.041,K.band);
   beam(0,L-.03,0,len,.03,.055,K.frame);
   if(entry){
     for(const side of [-1,1])beam(side*.106,0,0,.028,.298,.049,K.frame);
     beam(0,.29,0,.275,.032,.063,K.frame);
   }
 }else if(id==='venice'){
   beam(0,L-.044,0,len,.036,.032,K.frame);
   beam(0,L-.059,0,len,.014,.019,K.band);
   if(level===2)beam(0,.004,0,len,.026,.024,K.frame);
   if(form==='tower'){
     for(const side of [-1,1])beam(side*(len-.055)/2,0,0,.041,L,.018,K.frame);
     beam(0,L-.088,0,len,.024,.045,K.frame);
   }
   if(form==='corner'||form==='end'){
     for(const side of [-1,1])beam(side*(len-.042)/2,0,0,.034,L,.013,K.band);
   }
   if(level===3&&!entry&&len>.48){
     const width=Math.min(len*.83,.62);
     beam(0,.085,0,width,.029,.098,K.frame);
     beam(0,.187,.082,width,.018,.021,K.frame);
     for(let j=0;j<=8;j++)beam(width*(j/8-.5),.11,.085,.014,.079,.014,K.frame);
     for(const side of [-1,1])beam(side*width/2,.187,0,.014,.018,.098,K.frame);
   }
 }else if(id==='porto'){
   const tiles=Math.max(3,Math.round(len/.076));
   for(const y of [.055,L-.066]){
     beam(0,y,0,len,.047,.005,K.frame);
     for(let j=0;j<tiles;j++)beam((j+.5)*len/tiles-len/2,y+.007,.005,.033,.032,.002,K.band);
   }
   if(!street&&level>2&&len>.49){
     const width=len*.76;
     beam(0,.084,0,width,.031,.136,K.frame);
     for(const y of [.125,.227])beam(0,y,.124,width,.013,.012,K.rail);
     for(let i=0;i<=8;i++)beam(width*(i/8-.5),.112,.126,.009,.119,.009,K.rail);
     for(const side of [-1,1])beam(side*width*.5,.227,0,.013,.013,.136,K.rail);
   }
 }else return false;
 return true;
}

// Masonry steps follow each half of the actual ridge, including skewed lots.
export function crowSteps(w,a,b,mid,base,nx,nz,wall,K,stack){
 const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
 const count=Math.max(3,Math.min(6,Math.round(len/.19)));
 const point=(t,y,d)=>[a.x+dx*t+nx*d,y,a.z+dz*t+nz*d];
 const out=[nx,0,nz],up=[0,1,0];
 for(let i=0;i<2*count;i++){
   const t=i/(2*count),u=(i+1)/(2*count);
   const step=Math.min(i+1,2*count-i);
   const y=base+(mid.y-base)*step/count+.046;
   const low=base+(mid.y-base)*(step-1)/count-.028;
   for(const d of [-.036,.046])w.quad(point(t,low,d),point(u,low,d),point(u,y,d),point(t,y,d),d<0?[-nx,0,-nz]:out,wall);
   for(const v of [t,u])w.quad(point(v,low,-.036),point(v,low,.046),point(v,y,.046),point(v,y,-.036),[dx*(v===t?-1:1),0,dz*(v===t?-1:1)],wall);
   w.quad(point(t,y,-.036),point(u,y,-.036),point(u,y,.046),point(t,y,.046),up,K.band);
   w.beam(point(t,y,.005),point(u,y,.005),.022,K.band);
 }
 if(stack){
   const [x,y,z]=point(.5,mid.y+.03,0);
   w.box(x,y,z,.132,.145,.132,wall);
   w.box(x,y+.134,z,.16,.032,.16,K.band);
   for(const d of [-.033,.033])w.box(x+d,y+.166,z,.044,.058,.044,K.roofTrim);
 }
}

// Classify each storey separately so stepping a row down makes a new end face.
export function unitForm(world,c,h){
 const joined=[];
 for(let i=0;i<c.n;i++){
   const n=world.neighbor(c,i);
   if(n&&world.isBuilt(n,h)&&!world.deckAt?.(n,h))joined.push(i);
 }
 if(!joined.length)return h>=4?'tower':'detached';
 if(joined.length===1)return 'end';
 if(joined.length===2)return joined[1]-joined[0]===c.n/2?'row':'corner';
 return 'court';
}

export function cityWindows(id,form,len,lv){
 if(id==='carcassonne')return len>.31?[[.5,.035,.132]]:[];
 if(id==='karlstejn')return form==='tower'||len<.55?[[.5,.043,.155]]:[[.35,.056,.135],[.65,.056,.135]];
 if(id==='bohemia')return len>.48?[[.27,.081,.125],[.73,.081,.125]]:[[.5,.09,.128]];
 if(!['karlsruhe','venice','edinburgh','aberdeen','porto','bath'].includes(id))return null;
 const wide=len>.665,paired=len>.465;
 let count=1;
 if(id==='venice'&&lv===3&&wide)count=3;
 else if(paired&&(id==='bath'||id==='karlsruhe'||id==='aberdeen'||form==='row'||form==='court'||form==='end'))count=2;
 if(form==='tower'&&id!=='bath')count=1;
 const width=count===3?.071:count===2?.081:.094;
 const height=form==='tower'?.177:id==='venice'&&lv===3?.156:id==='bath'||id==='karlsruhe'?.168:.134;
 return (count===3?[.196,.5,.804]:count===2?[.27,.73]:[.5]).map(t=>[t,width,height]);
}

// Curved plaster coping follows a bell profile above the clay-tile gable.
export function scrollGable(w,P,base,rise,normal,wall,K){
 const height=t=>base+.042+rise*(1.09*Math.exp(-((t-.5)**2)/.055)+.08*Math.cos(4*Math.PI*t));
 for(let j=0;j<20;j++){
   const u=j/20,v=(j+1)/20;
   const a=P(u,height(u),.061),b=P(v,height(v),.061);
   w.quad(P(u,base-.014,.061),P(v,base-.014,.061),b,a,normal,wall);
   w.beam(a,b,.029,K.frame);
   w.quad(a,b,P(v,height(v),-.018),P(u,height(u),-.018),[0,1,0],K.frame);
 }
 w.beam(P(0,base,.06),P(1,base,.06),.035,K.frame);
 for(const t of [.06,.5,.94]){
   const [x,y,z]=P(t,height(t),.06);
   w.box(x,y,z,.036,.06,.036,K.frame);
 }
}
