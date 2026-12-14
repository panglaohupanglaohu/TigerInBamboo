import * as T from 'three';

const chalk = '#fff1cd', ink = '#244457', brass = '#ffbf45', coping = '#dbba8c';
const facades = ['#fce7bf', '#d16448', '#ffcc6e', '#f6e4c4', '#4f9891', '#e88256'];
const tiles = ['#bb4336', '#3b6670', '#c25538', '#348281', '#293f54', '#cc523b'];

// A translucent contact patch on only the affected top triangles. Never recolour
// or replace the game rock: the original remains available behind the comparison.
export function groundShade(geometry, scale, plan) {
  const {position,normal} = geometry.attributes, idx = geometry.index;
  const points = [], rgba = [], alpha = new Float32Array(position.count);
  const lots = [...plan.houses,...plan.gardens];
  for (let i=0;i<position.count;i++) {
    if (normal.getY(i)<.62) continue;
    const x = position.getX(i)*scale, z = position.getZ(i)*scale, y = position.getY(i)*scale;
    for (const p of lots) {
      if (Math.abs(y-p.floor)>1.6) continue;
      const d = Math.hypot(x-p.x-.76,z-p.z+.76);
      alpha[i] = Math.max(alpha[i],Math.min(.46,(3.76-d)*.29));
    }
  }
  const count = idx?.count ?? position.count;
  for (let i=0;i<count;i+=3) {
    const a=idx?idx.getX(i):i, b=idx?idx.getX(i+1):i+1, c=idx?idx.getX(i+2):i+2;
    if (!alpha[a] && !alpha[b] && !alpha[c]) continue;
    for (const j of [a,b,c]) {
      points.push(position.getX(j),position.getY(j),position.getZ(j));
      rgba.push(.011,.034,.064,alpha[j]);
    }
  }
  const patch = new T.BufferGeometry();
  patch.setAttribute('position',new T.Float32BufferAttribute(points,3));
  patch.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
  const mesh = new T.Mesh(patch,new T.MeshBasicMaterial({vertexColors:true,transparent:true,
    depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  mesh.name = 'astra-contact-shade';
  mesh.userData.courierSolid = false;
  mesh.raycast = () => {};
  return mesh;
}

// One vertex-colour batch per settlement. Local sun and cool bounced light are baked
// into the facets: no extra lights or shadow passes in the surrounding game.
export function quarterMesh(plan, { beacon = false, seed = 0, harbour = false } = {}) {
  const positions = [], colours = [];
  let origin, cos, sin;
  function frame(p, yaw) { origin = p; cos = Math.cos(yaw); sin = Math.sin(yaw); }
  function vertex(x, y, z) {
    return new T.Vector3(origin.x + cos*x - sin*z, origin.floor + y, origin.z + sin*x + cos*z);
  }
  function face(colour, ...vertices) {
    const [a, b, c] = vertices;
    const n = T.Triangle.getNormal(a, b, c, new T.Vector3());
    const sun = Math.max(harbour ? .34 : 0, -.51*n.x + .68*n.y + .53*n.z);
    const tint = new T.Color(colour).multiply(new T.Color().setRGB(.36 + .8*sun, .44 + .63*sun, .62 + .38*sun));
    for (let i = 1; i < vertices.length-1; i++) for (const p of [a, vertices[i], vertices[i+1]]) {
      positions.push(p.x, p.y, p.z);
      const bounce = harbour ? 1 : Math.min(1,.69+Math.max(0,p.y-origin.floor)*.18);
      colours.push(tint.r*bounce, tint.g*bounce, tint.b*bounce);
    }
  }
  function loft(colour, base, top) {
    for (let i = 0; i < base.length; i++) {
      const j = (i+1) % base.length;
      face(colour, base[i], top[i], top[j], base[j]);
    }
    face(colour, ...top.reverse());
    face(colour, ...base);
  }
  function box(colour, x, y, z, w, h, d) {
    const ring = dy => [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>vertex(x+u*w/2,dy,z+v*d/2));
    loft(colour, ring(y), ring(y+h));
  }
  function drum(colour, y, h, r, t = r, x = 0, z = 0) {
    const ring = (dy, radius) => Array.from({length:12},(_,i)=>vertex(x+radius*Math.cos(i*Math.PI/6),dy,z+radius*Math.sin(i*Math.PI/6)));
    loft(colour, ring(y,r), ring(y+h,t));
  }
  function lantern() {
    drum(ink,0,.55,1.68);
    drum(chalk,.55,4.2,1.54,1.2);
    drum('#d44c36',4.75,2.1,1.2,1.03);
    drum(chalk,6.85,2.05,1.03,.94);
    drum(ink,8.9,.45,1.14,1.62);
    drum(coping,9.35,.18,1.67);
    drum(brass,9.53,1.72,.86);
    for (let i=0;i<8;i++) drum(ink,9.53,1.78,.065,.065,.89*Math.sin(i*Math.PI/4),.89*Math.cos(i*Math.PI/4));
    drum(ink,11.25,.15,1.22);
    drum('#c64535',11.4,1.32,1.22,.14);
    drum(ink,12.72,1.8,.065);
    face('#ed483b',vertex(0,14.5,0),vertex(0,13.45,0),vertex(2.55,13.77,.32));
    for (let y=1;y<9;y+=2.26) box(ink,0,y,1.44-.074*y,.36,.83,.33);
  }
  function cottage(i) {
    const k = (i+seed)%facades.length, stories = [2,1,2,3,1,1][k], eave = 2.08*stories;
    const wall = facades[k], tile = tiles[k];
    box(wall,0,0,0,3.22,eave,3.2);
    box(ink,0,0,0,3.32,.19,3.32);
    box(ink,0,eave-.14,0,3.55,.18,3.54);
    const ridge = eave+1.45;
    for (const side of [-1,1]) {
      face(wall,vertex(-1.61*side,eave,1.6*side),vertex(1.61*side,eave,1.6*side),vertex(0,ridge,1.6*side));
      face(tile,vertex(0,ridge+.14,1.83*side),vertex(1.85*side,eave,1.83*side),
        vertex(1.85*side,eave,-1.83*side),vertex(0,ridge+.14,-1.83*side));
      for (let level=0;level<stories;level++) {
        const y = .64+level*2.08;
        for (const u of [-.79,.79]) {
          if (level || side<0) {
            box(ink,u,y,1.61*side,.49,.85,.11);
            box(chalk,u,y-.08,1.68*side,.74,.13,.19);
          }
          box(ink,side*1.62,y,u,.09,.81,.5);
          if (k%2===0) {
            for (const j of [-1,1]) box('#407473',side*1.64,y,u+.36*j,.1,.81,.15);
            box(brass,side*1.67,y+.06,u,.035,.66,.032);
          }
          box(chalk,side*1.68,y-.1,u,.19,.12,.68);
        }
      }
    }
    box(ink,0,0,1.62,.87,1.82,.16);
    box(coping,0,1.82,1.76,1.38,.14,.68);
    box(chalk,.84,eave+.32,-.88,.44,1.21,.5);
    box(ink,.84,eave+1.53,-.88,.56,.15,.62);
    box(tile,0,ridge+.07,0,.19,.14,3.72);
    if (stories>=2) {
      box(coping,0,2.04,0,3.32,.1,3.32);
      box(ink,0,eave+.4,-1.62,.38,.44,.1);
      box('#835546',0,1.94,-1.83,2.58,.12,.74);
      box('#bc694c',0,2.4,-2.13,2.58,.09,.09);
      for (let j=-3;j<=3;j++) box('#895b4d',j*.41,2,-2.13,.07,.42,.07);
    }
  }
  function evergreen(x,z,h) {
    drum('#683c31',-.15,h*.48,.1,.095,x,z);
    drum('#245c54',h*.22,h*.32,h*.18,h*.12,x,z);
    drum('#368268',h*.5,h*.54,h*.16,.02,x,z);
  }
  function winterPort() {
    // A copper belfry over the highest shared roof. The snow line and roof cap
    // come from the real baked WorldMesh, not a nominal voxel height.
    if (plan.tower) {
      frame(plan.tower,0);
      drum(ink,-.42,.49,.51,.55);
      drum(chalk,.07,.1,.56);
      drum(brass,.19,.38,.18,.12);
      for (let i=0;i<6;i++) drum(ink,.17,.55,.036,.036,.4*Math.cos(i*Math.PI/3),.4*Math.sin(i*Math.PI/3));
      drum('#22645f',.72,.28,.63,.32);
      drum('#307e77',1,.81,.32,.03);
      drum(brass,1.81,.73,.034);
      face('#cb3724',vertex(0,2.54,0),vertex(0,2.12,0),vertex(.96,2.19,.02));
    }
    for (const p of plan.posts) {
      frame(p,0);
      drum(ink,-.1,.69,.04);
      drum(brass,.59,.17,.081,.094);
      drum(ink,.76,.12,.13,.01);
    }
    for (const p of plan.boats) {
      frame(p,p.yaw);
      const ring=(y,w)=>[[-.25,-.72],[.25,-.72],[.3,.19],[0,.94],[-.3,.19]].map(([x,z])=>vertex(x*w,y,z*w));
      loft('#924631',ring(-.05,.72),ring(.16,1));
      loft(chalk,ring(.16,1),ring(.21,1.02));
      loft('#87482e',ring(.21,.86),ring(.23,.86));
      drum(ink,.22,1.69,.027);
      face(p.colour,vertex(0,1.82,0),vertex(0,.36,0),vertex(-.21,.53,-.87));
      face(chalk,vertex(0,1.58,0),vertex(0,.36,0),vertex(.1,.41,.73));
    }
  }
  function village() {
    for (const [i,p] of plan.street.entries()) {
      frame(p,plan.angle);
      box(coping,0,p.base-p.floor,0,2.46,p.floor-p.base,2.46);
      if (i===0) drum(chalk,.01,.08,1.53);
    }
    // Short stair flights explicitly join the street nodes and every door.
    function steps(p,q,door=false) {
      frame(p, Math.atan2(p.x-q.x,q.z-p.z));
      const from = door ? 1.54 : 1.19, end = 2.81, n = Math.max(2,Math.ceil(Math.abs(p.floor-q.floor)/.17));
      const len = (end-from)/n, base = Math.min(p.base,q.base)-p.floor;
      for (let i=0;i<n;i++) box(i%2?'#e6c89f':'#efd6b1',0,base,from+len*(i+.5),door?1.32:2.13,(q.floor-p.floor)*(i+.5)/n-base+.012,len+.01);
    }
    plan.street.slice(1).forEach((p,i)=>steps(p,plan.street[i]));
    plan.houses.forEach((p,i)=>{
      frame(p,p.yaw);
      box('#847d72',0,p.base-p.floor,0,3.36,p.floor-p.base,3.36);
      if (!i && beacon) lantern(); else cottage(i);
      steps(p,plan.street.find(q=>q.i===p.road),true);
    });
    for (const [i,p] of plan.gardens.entries()) {
      frame(p,plan.angle);
      box('#8e9274',0,p.base-p.floor,0,2.9,p.floor-p.base,2.9);
      box('#87ab54',0,-.035,0,2.94,.09,2.94);
      evergreen(-.6,.14,3.4+i%3);
      evergreen(.62,-.6,2.6+i%2);
      for (const x of [-1,0,1]) drum('#f1b63d',.03,.23,.16,.12,x,1.04);
      steps(p,plan.street.find(q=>q.i===p.road),true);
    }
  }
  if (harbour) winterPort(); else village();
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  geometry.computeBoundingSphere();
  const mesh = new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));
  mesh.name = 'astra-tidal-quarter';
  mesh.userData.courierSolid = false;
  mesh.raycast = () => {};
  return mesh;
}
