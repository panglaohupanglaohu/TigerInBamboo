// Inject the renderer namespace so the workshop and game share the same geometry builder.
export function addBankMesh(T,land,{plants,line},level){
  const batch=[[],[],[],[]],obj=new T.Object3D();
  function add(k,x,y,z,w,h,d,color,angle=0){
   obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(0,x*11,angle);obj.updateMatrix();
   batch[k].push([obj.matrix.clone(),new T.Color(color)]);
  }
  for(const {x,y,z,i,cover,flux} of plants){
   if(cover==='locked'||y<=level)continue;
   let seed=i;
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   const wet=y-level<.52||flux>3;
   const size=.65+rand()*.65;
   add(3,x,y+.01,z,.55*size,.018,.42*size,0x686437);
   if(cover==='tree'){
    const h=size*(flux>3?3.1:4.3);
    if(y-level>.3)add(3,x+.6,y+.015,z,1.35,.028,.62,0x646530,0);
    for(let j=0;j<7;j++){
     const a=rand()*6.28;
     add(2,x+.45*Math.cos(a),y+.12,z+.45*Math.sin(a),.32,.14+rand()*.25,.28,j%2?0x718337:0x455f36);
    }
    add(0,x,y+h*.31,z,.085,h*.65,.085,0x493528);
    if(flux<=3&&rand()<.57){
     for(let j=0;j<4;j++){
      const w=h*(.23-.031*j);
      for(let k=0;k<6;k++){
       const a=k*1.047+j;
       add(1,x+w*.58*Math.cos(a),y+h*(.34+j*.14),z+w*.58*Math.sin(a),w*.57,h*(.19+rand()*.1),w*.55,[0x1e5346,0x346649,0x52764c,0x688748][j],.19);
      }
      add(1,x,y+h*(.43+j*.14),z,w,h*.45,w,[0x194842,0x225747,0x367054,0x618553][j]);
     }
    }else{
     const palette=flux>3?[0x356450,0x59834c,0x98a74a]:[0x53692c,0x97a43c,0xe4ad3e];
     for(let j=0;j<18;j++){
      const a=j*2.4,r=.23*h*rand(),w=h*(.10+.1*rand());
      add(2,x+r*Math.cos(a),y+h*(.55+.019*j),z+r*Math.sin(a),w,w*1.2,w,palette[Math.floor(j/6)]);
     }
    }
   }else if(cover==='shrub'){
    for(let j=0;j<6;j++)add(2,x+rand()*.9-.45,y+.18,z+rand()*.8-.4,.32,.24+rand()*.4,.31,wet?0x547b44:0x8c932e);
   }else{
    for(let j=0;j<12;j++)add(1,x+rand()*.55-.27,y+.1,z+rand()*.5-.25,.035,(wet?.82:.38)*rand()+.22,.035,rand()<.5?0xbcc057:0xcc923b,rand()-.5);
   }
  }
  for(let i=0;i<line.length-1;i++){
   // Estimate exposure over several segments so cut triangles do not alternate materials.
   const [x,z]=line[i],n=line.length-1;
   const [a,b]=line[(i+n-6)%n],[c,d]=line[(i+6)%n];
   const bend=((x-a)*(d-z)-(z-b)*(c-x))/Math.max(.01,Math.hypot(x-a,z-b)*Math.hypot(c-x,d-z));
   const r=.1+.12*Math.sin(x*2+z)+Math.min(.72,Math.abs(bend)*3.6);
   if(r>.13)add(2,x,level+.015,z,r*1.5,r*.97,r*1.32,i%3?0x918978:0x645e54);
   if(Math.abs(bend)<.12&&Math.sin(x*.8+z)>.04){
    for(let j=0;j<22;j++){
     const t=i*23+j,w=.015+.012*Math.sin(t),h=.48+.31*Math.cos(t*17)+.22*(3-level);
     const px=x+.44*Math.cos(t*11),pz=z+.27*Math.sin(t*5);
     add(1,px,level+h*.41,pz,w,h,w,j%3?0x98934a:0x6c8236,.24*Math.cos(t));
     if(j%5===0)add(2,px,level+h*.86,pz,.029,.085,.029,0xd49a42);
    }
   }
  }
  [new T.CylinderGeometry(.6,1,1,6),new T.ConeGeometry(1,1,8),new T.DodecahedronGeometry(1),new T.IcosahedronGeometry(1)].forEach((geo,k)=>{
   const m=new T.InstancedMesh(geo,new T.MeshLambertMaterial({flatShading:true}),batch[k].length);
   batch[k].forEach(([matrix,c],j)=>{m.setMatrixAt(j,matrix);m.setColorAt(j,c);});land.add(m);
  });
 }
