// 龙纛十八骑。唐俑参考的披甲战马，按材质合并，共用几何。马本地 +Z 为前，蹄底 y=0。
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { organicEllipsoidSurface } from '../morrisOrganicMesh.js?v=horse-organic-r1';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
let torsoGeo = null, neckGeo = null;
const torso = () => torsoGeo ??= organicEllipsoidSurface([{ p: [0, 1.72, 0], r: [.60, .60, 1.12] }, { p: [0, 1.68, .72], r: [.56, .67, .55] }, { p: [0, 1.70, -.78], r: [.65, .64, .54] }], { min: [-.85, .82, -1.5], max: [.85, 2.5, 1.5], step: .075, blend: .16 });
const headNeck = () => neckGeo ??= organicEllipsoidSurface([{ p: [0, .20, .015], r: [.32, .46, .29] }, { p: [0, .63, .13], r: [.26, .56, .25] }, { p: [0, 1.02, .34], r: [.22, .48, .26] }, { p: [0, 1.36, .53], r: [.235, .29, .38] }, { p: [0, 1.22, .85], r: [.175, .22, .43] }, { p: [0, 1.12, 1.08], r: [.17, .155, .22] }], { min: [-.5, -.36, -.4], max: [.5, 1.85, 1.43], step: .055, blend: .105 });

/** 把 group 的直接子网格按材质合并（静态部件用；合并后几何可被 clone 共享）。 */
export function compactByMaterial(group) {
  group.updateMatrixWorld(true);
  const buckets = new Map(), inv = group.matrixWorld.clone().invert();
  for (const m of [...group.children]) {
    if (!m.isMesh) continue;
    let g = m.geometry.clone().applyMatrix4(inv.clone().multiply(m.matrixWorld));
    if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!buckets.has(m.material)) buckets.set(m.material, []);
    buckets.get(m.material).push(g); group.remove(m);
  }
  for (const [material, geos] of buckets) {
    const g = mergeGeometries(geos, false); geos.forEach((x) => x.dispose());
    const m = new T.Mesh(g, material); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; group.add(m);
  }
  return group;
}

const COATS = { pike: 0xbdb7a2, foot: 0x683b27, bow: 0x292626 };   // 莫西斯湖三匹马的毛色：米白 / 栗 / 黑褐
const templates = {};

function build(kind) {
  const coat = COATS[kind] ?? COATS.foot, light = new T.Color(coat).getHSL({}).l > .55;
  const M = (c, r = .8, m = 0, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
  const skin = M(coat), mane = M(light ? 0xcbb995 : 0x2c231d), hoof = M(0x302f2b), ivory = M(light ? 0xf6e8c8 : 0xd9c9a6), dark = M(0x1b2424);
  const velvet = M(0x823327, .95, 0, { side: T.DoubleSide }), gold = M(0xc99c61, .58, .28), blue = M(0x1d4255, .9);
  const root = new T.Group(); root.name = `dragon-horse-${kind}`;
  const body = new T.Group(), neck = new T.Group(), tail = new T.Group(); body.name = 'horse-body'; neck.name = 'horse-neck'; tail.name = 'horse-tail';
  root.add(body, neck, tail);
  const ell = (p, m, pos, sc) => { const o = new T.Mesh(new T.SphereGeometry(1, 12, 8), m); o.position.set(...pos); o.scale.set(...sc); p.add(o); return o; };
  const tube = (p, m, pts, r = .025, seg = 0) => { const o = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((q) => V(...q))), seg || Math.max(6, pts.length * 3), r, 5, false), m); p.add(o); return o; };

  body.add(new T.Mesh(torso(), skin));
  // 腿：大腿 + 膝下（管骨、距毛、蹄），膝关节可动
  let li = 0;
  for (const x of [-.43, .43]) for (const z of [-.83, .7]) {
    const leg = new T.Group(); leg.name = `horse-leg-${li}`; leg.position.set(x, 1.6, z); root.add(leg);
    ell(leg, skin, [0, -.48, 0], [.16, .62, .175]);
    const knee = new T.Group(); knee.name = `horse-knee-${li}`; knee.position.set(0, -.86, 0);
    ell(knee, skin, [0, -.18, .06], [.089, .38, .10]); ell(knee, ivory, [0, -.45, .04], [.108, .14, .125]); ell(knee, hoof, [0, -.61, .1], [.127, .105, .184]);
    compactByMaterial(knee); compactByMaterial(leg); leg.add(knee); li++;
  }
  // 颈头：耳、眼、鼻孔、长鬃、金辔头（额带 / 颊带 / 鼻带）+ 额前红缨
  neck.position.set(0, 1.76, .83);
  neck.add(new T.Mesh(headNeck(), skin));
  for (const s of [-1, 1]) {
    ell(neck, dark, [s * .211, 1.44, .65], [.022, .027, .031]); ell(neck, dark, [s * .15, 1.26, 1.28], [.045, .028, .04]);
    ell(neck, skin, [s * .14, 1.69, .45], [.065, .17, .055]).rotation.z = s * -.24;
    tube(neck, gold, [[s * .24, 1.63, .5], [s * .27, 1.35, .82], [s * .2, 1.22, 1.14]], .026);
    tube(neck, gold, [[s * .2, 1.22, 1.14], [s * .34, 1.0, .5], [s * .36, .62, -.1]], .014);   // 缰绳拉回骑手手边
  }
  for (let i = 0; i < 16; i++) { const f = i / 15; tube(neck, mane, [[-.02, 1.55 - f * 1.42, .29 - f * .48], [-.13, 1.49 - f * 1.42, .20 - f * .40], [-.19 - .025 * Math.sin(i), 1.29 - f * 1.35, .12 - f * .34]], .02 + (i % 3) * .004, 4); }
  tube(neck, gold, [[-.25, 1.55, .61], [0, 1.6, .76], [.25, 1.55, .61]], .03);
  tube(neck, gold, [[-.2, 1.3, 1.12], [0, 1.39, 1.14], [.2, 1.3, 1.12]], .026);
  ell(neck, velvet, [0, 1.52, .86], [.05, .11, .05]); ell(neck, gold, [0, 1.63, .8], [.045, .045, .045]);   // 当卢红缨
  tube(neck, velvet, [[-.3, .42, .22], [0, .3, .38], [.3, .42, .22]], .05); for (const x of [-.18, 0, .18]) ell(neck, gold, [x, .26 - Math.abs(x) * -.3, .36 - Math.abs(x) * .5], [.055, .06, .045]);   // 攀胸 + 金铃
  // Tang figurine silhouette: a bell-shaped chamfron collar continuing to the chest.
  const lamellar=M(({pike:0x849087,foot:0xa87640,bow:0x343c3b})[kind]??0x63776f,.78,.13,{side:T.DoubleSide});
  // Subtle pigment variation, baked once in the shared material texture.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fbf7ed';ctx.fillRect(0,0,256,256);
  let seed=317;
  const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
  for(let j=0;j<1000;j++){
    ctx.fillStyle=j%2?'#41241848':'#23626840';
    ctx.beginPath();ctx.arc(rand()*256,rand()*256,rand()**4*6+.5,0,Math.PI*2);ctx.fill();
  }
  lamellar.map=new T.CanvasTexture(canvas);lamellar.map.colorSpace=T.SRGBColorSpace;
  const trim=M(0x502d23),bronze=M(0xc69a5b,.58,.24);
  const profile=[[-.64,.72,.61,-.015],[-.48,.735,.62,-.015],[.07,.65,.57,.01],[.58,.496,.493,.13],[.94,.373,.415,.28],[1.23,.284,.331,.42],[1.45,.222,.256,.49]];
  function ring([y,w,d,z],a){
    return [Math.sin(a)*w,y+.048*Math.cos(a),z+d*Math.cos(a)];
  }
  const pts=[],tri=[];
  for(let j=0;j<profile.length;j++)for(let i=0;i<=24;i++){
    const a=2*Math.PI*i/24,k=pts.length/3;
    pts.push(...ring(profile[j],a));
    if(j&&i)tri.push(k-26,k-25,k,k-26,k,k-1);
  }
  const shell=new T.BufferGeometry();shell.setAttribute('position',new T.Float32BufferAttribute(pts,3));shell.setAttribute('uv',new T.Float32BufferAttribute(Array.from({length:pts.length/3},(_,i)=>[i%25/24,Math.floor(i/25)/6]).flat(),2));shell.setIndex(tri);shell.computeVertexNormals();
  neck.add(new T.Mesh(shell,lamellar));
  for(const j of [0,1,3,5])tube(neck,j===1?velvet:trim,Array.from({length:25},(_,i)=>ring(profile[j],i*Math.PI/12)),j===1?.065:.023);
  for(let i=-5;i<=5;i++){
    const a=i*Math.PI/8;
    tube(neck,trim,profile.map(row=>ring(row,a)),.009);
    for(const j of [1,3,5])ell(neck,bronze,ring(profile[j],a),[.032,.032,.032]);
  }
  for(const side of [-1,1]){
    ell(neck,dark,[side*.232,1.43,.72],[.036,.04,.06]);
    tube(neck,trim,[[side*.205,1.56,.68],[side*.245,1.36,.86],[side*.184,1.23,1.12]],.026);
  }
  ell(neck,bronze,[0,1.46,.956],[.147,.065,.288]).rotation.x=.51;
  ell(neck,trim,[0,1.19,1.253],[.165,.085,.051]);
  ell(neck,gold,[0,1.61,.74],[.052,.068,.08]);
  if(light){
    const spot=M(0x675447);
    for(const s of [-1,1])for(let k=0;k<12;k++){
      const r=.026+.019*(1+Math.cos(k*2.8));
      ell(body,spot,[s*(.28+.27*Math.sin(k*2.4)),1.83+.26*Math.sin(k*1.4),-1.23+.12*Math.sin(k*2.4)**2],[r,r*1.24,r]);
      ell(neck,spot,[s*(.28-.05*(k%3)),.54+(k%6)*.14,.22+.16*(k%2)],[r,r*1.2,r]);
    }
  }
  // 尾
  tail.position.set(0, 1.9, -1.12);
  for (let i = 0; i < 10; i++) tube(tail, mane, [[Math.sin(i * 1.3) * .08, 0, 0], [Math.sin(i * 1.3) * .14, -.55, -.24], [Math.sin(i * 1.3) * .17, -1.3, -.18]], .03, 5);
  // 鞍披：两侧垂到腹下，扇贝形下缘挂流苏；金边、卷草、团花
  for (const s of [-1, 1]) {
    const pos = [], idx = [];
    for (let j = 0; j <= 12; j++) for (let i = 0; i <= 6; i++) { const u = j / 12, z = -1.03 + u * 2.0, v = i / 6, y = 2.22 - v * (1.14 + .055 * Math.cos(u * Math.PI * 8)), x = s * (.44 + .24 * Math.sin(v * Math.PI * .8)); pos.push(x, y, z); }
    for (let j = 0; j < 12; j++) for (let i = 0; i < 6; i++) { const a = j * 7 + i; idx.push(a, a + 7, a + 1, a + 1, a + 7, a + 8); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv",new T.Float32BufferAttribute(Array.from({length:pos.length/3},(_,i)=>[Math.floor(i/7)/12,i%7/6]).flat(),2)); g.setIndex(idx); g.computeVertexNormals(); body.add(new T.Mesh(g, lamellar));
    for (const y of [1.14, 2.15]) tube(body, gold, Array.from({ length: 9 }, (_, i) => [s * (y < 1.5 ? .68 : .47), y, -1.03 + i * .25]), .03);
    tube(body,velvet,[[s*.655,1.23,-1.03],[s*.697,1.19,0],[s*.655,1.23,.97]],.067);
    for(let k=0;k<11;k++){
      const z=-.96+k*.19;
      ell(body,bronze,[s*.688,1.21,z],[.031,.035,.035]);
    }
    for (const z of [-.98, .98]) tube(body, gold, [[s * .46, 2.15, z], [s * .62, 1.72, z], [s * .69, 1.14, z]], .028);
    // 马镫
    tube(body, dark, [[s * .52, 2.1, .05], [s * .66, 1.6, .1], [s * .68, 1.22, .12]], .014, 4);
    const st = new T.Mesh(new T.TorusGeometry(.085, .018, 5, 10), gold); st.position.set(s * .68, 1.14, .12); st.rotation.y = Math.PI / 2; body.add(st);
  }
  // 鞍：前后鞍桥（高桥鞍）
  ell(body, blue, [0, 2.28, -.1], [.44, .13, .6]);
  tube(body, gold, [[-.36, 2.3, .42], [0, 2.56, .46], [.36, 2.3, .42]], .05);
  tube(body, gold, [[-.42, 2.3, -.62], [0, 2.52, -.7], [.42, 2.3, -.62]], .05);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI * 2 / 6; ell(body, gold, [Math.cos(a) * .57, 1.7 + Math.sin(a) * .42, .99], [.06, .065, .04]); }
  tube(body, velvet, [[-.5, 1.9, -1.0], [0, 2.02, -1.22], [.5, 1.9, -1.0]], .045);   // 鞦带
  compactByMaterial(body); compactByMaterial(neck); compactByMaterial(tail);
  neck.rotation.x = .12;   // 乘骑姿：颈昂起（莫里斯马 riding 姿态）
  return root;
}

export const HORSE_SADDLE_Y = 2.40, HORSE_SADDLE_Z = -.1, HORSE_HALF_WIDTH = .72, HORSE_LENGTH = 3.1;

/** 新实例：与同 kind 模板共享几何与材质。userData.horse = 可动部件。 */
export function createDragonHorse(kind = 'foot') {
  const inst = (templates[kind] ??= build(kind)).clone(true);
  const pick = (n) => inst.getObjectByName(n);
  inst.userData.horse = { body: pick('horse-body'), neck: pick('horse-neck'), tail: pick('horse-tail'), legs: [0, 1, 2, 3].map((i) => pick(`horse-leg-${i}`)), knees: [0, 1, 2, 3].map((i) => pick(`horse-knee-${i}`)), phase: Math.random() * 6.28, gait: 0, bob: 0 };
  return inst;
}

/** 步态：drive ∈ [0,1]（0 = 原地，1 = 冲锋）。对角步（左后+右前 / 右后+左前），摆动相屈膝；原地时甩尾、点头。
 *  与 morrisHorse.animateMorrisHorse 同一套相位编排（trot offsets [0,.5,.5,0]）。 */
export function animateDragonHorse(root, drive, dt, time) {
  const h = root.userData.horse; if (!h) return;
  const k = 1 - Math.exp(-dt * 8); h.gait += (drive - h.gait) * k;
  const g = h.gait, canter = g > .72;
  h.phase += dt * (3.2 + g * 9.5) * (g > .03 ? 1 : 0);
  const off = canter ? [0, .08, .26, .34] : [0, .5, .5, 0], duty = canter ? .32 : .5;
  let air = 0;
  for (let j = 0; j < 4; j++) {
    const f = ((h.phase / (Math.PI * 2) + off[j]) % 1 + 1) % 1, stance = f < duty, u = stance ? f / duty : (f - duty) / (1 - duty);
    const swing = stance ? 1 - 2 * u : -1 + 2 * (u * u * (3 - 2 * u)), amp = (canter ? .62 : .42) * Math.min(1, g * 2.2);
    h.legs[j].rotation.x += (swing * amp - h.legs[j].rotation.x) * k;
    const flex = j % 2 === 0 ? -(canter ? 1.15 : .8) : (canter ? 1.3 : .95);
    h.knees[j].rotation.x += ((stance ? 0 : Math.sin(u * Math.PI) * flex * Math.min(1, g * 2.2)) - h.knees[j].rotation.x) * k;
    if (!stance) air++;
  }
  h.bob = g > .03 ? Math.abs(Math.sin(h.phase)) * (canter ? .11 : .05) * Math.min(1, g * 2) + (air === 4 ? .05 : 0) : 0;
  h.body.position.y = h.bob; h.neck.position.y = 1.76 + h.bob; h.tail.position.y = 1.9 + h.bob;
  h.neck.rotation.x += ((g > .03 ? .12 + g * .14 + Math.sin(h.phase) * .05 : .1 + Math.sin(time * .7 + h.phase) * .05) - h.neck.rotation.x) * k;
  h.neck.rotation.z = Math.sin(time * .43 + h.phase) * .03 * (1 - g);
  h.tail.rotation.x += ((.04 + g * .8) - h.tail.rotation.x) * k;
  h.tail.rotation.z = Math.sin(time * (1.4 + g * 3) + h.phase) * (.09 + g * .12);
}
