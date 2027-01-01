// =====================================================================
//  湖沼虎 V3 外皮：Blender 整体蒙皮模型（骨骼 + 条纹投影着色 + 墨线外壳）
//  - 只换外观：旧 V1 关节（身体/头/四足/尾）继续由步态、地面求解、行为驱动，
//    新骨骼每帧跟随旧关节（脚掌用 IK 贴到旧脚掌的运动上）。
//  - 尾巴情绪（放松摆 / 烦躁抽 / 预备颤动）、停下时张望、耳朵抖动。
//  - ?tiger=classic 保留旧外观。
// =====================================================================
import { groomTiger } from './tigerFur.js';
import * as THREE from '../vendor/three/three.module.js';
import { TIGER_CORAL_PALETTE as PAL } from './tigerCoralGait.js';

const BASE = new URL('../models/tiger-v3/', import.meta.url);
export const TIGER_V3_URL = new URL('tiger-v3.glb', BASE).href;
export const TIGER_V3_K = 1.36; // build scale (ref units -> tiger local)
const MAPS = { side: { z0: -4.4, z1: 3.4, yh: 2.8 }, face: { fw: 0.62, y0: 1.62, y1: 2.78 } };
const OUTLINE_W = 0.03;
// 水墨设色：宣纸留白、赭石淡彩、墨分浓淡；通身只有眼睛一点藤黄（点睛）
const INK = { paper: '#EFE7D6', ochre: '#C27A30', ochreDeep: '#7A4420', ink: '#17161A', inkLight: '#55525A', wash: '#8E8A86', line: '#1B1A1E', eye: '#8AC9D8', nose: '#8E5448' };
// Old V1 rig rest frames (tiger-local), measured from the shipped rig.
const OLD = {
  body: new THREE.Matrix4().makeTranslation(0, 2.4, 0),
  head: new THREE.Matrix4().compose(new THREE.Vector3(0, 3.3, 2.45), new THREE.Quaternion(), new THREE.Vector3(1.1, 1.02, 1.04)),
  legs: [[-0.87, 2.1, 1.53], [0.87, 2.1, 1.53], [-0.85, 2.1, -1.78], [0.85, 2.1, -1.78]],
  sole: new THREE.Vector3(0, -2.075, 0.18),
};
const LEG_IDS = ['n52', 'n59', 'n66', 'n73'], PAW_IDS = ['n55', 'n62', 'n69', 'n76'];
// old leg index -> new side suffix
const LEG_SIDE = ['R', 'L', 'R', 'L'];
// 回滚开关：URL 带 ?tiger=noscap 时，肩胛/髋/摆胯全部退回 rest 姿态（等价于改动前的行为）
const SCAP_ON = !(typeof location !== 'undefined' && /tiger=noscap/.test(location.search || ''));
// 回滚开关：URL 带 ?tiger=noeye 时，眼睑/眨眼/主动注视全部关闭（等价于改动前的"死眼球"）
const EYE_ON = !(typeof location !== 'undefined' && /tiger=noeye/.test(location.search || ''));
// 腰带驱动幅度（相对腰带骨长的比例）：前肢同向滑动、后肢反向摆胯
// peakFloor/peakDecay：pz 归一所用"实测前后摆幅峰值"的跟踪参数（快升慢降）。
// 用体长归一时 pz 只有 0.1 量级 → 肩胛转 1°，皮下纹丝不动；改用实测摆幅后 pz 吃满 [-1,1]。
const GIRDLE = { fore: -0.24, hind: 0.17, sink: 0.05, pelvis: 0.07, shoulder: 0.06, peakFloor: 0.14, peakDecay: 0.28 };
// 回滚开关：URL 带 ?tiger=norigfix 时，蒙皮驱动（aim 限幅/缩放均匀化/NaN 守卫）全部退回改动前行为
const RIG_FIX_ON = !(typeof location !== 'undefined' && /tiger=norigfix/.test(location.search || ''));
// 回滚开关：URL 带 ?tiger=noskinfix 时，本轮"坐标计算"修复（列长度均匀缩放）退回 decompose 路径
const SKIN_FIX_ON = !(typeof location !== 'undefined' && /tiger=noskinfix/.test(location.search || ''));
// 单根骨骼相对 rest 的最大摆角（rad）：越过即钳制，杜绝 IK 越过奇异点时 180° 翻转把蒙皮撕成碎片
const AIM_MAX = 1.45;
// 骨骼缩放允许区间：蒙皮只接受均匀缩放，非均匀分量是"压扁/拉长"的成因
const BONE_SCALE_MIN = 0.6, BONE_SCALE_MAX = 1.6;
// 回滚开关：URL 带 ?tiger=noguard 时，本轮"延迟炸开"自愈守卫（骨骼体检/回滚/几何快照）全部关闭
const GUARD_ON = !(typeof location !== 'undefined' && /tiger=noguard/.test(location.search || ''));
// 回滚开关：URL 带 ?tiger=noguardfix 时，本轮"延迟炸开"根因修复（guard 坐标系修正 + 极端变换回退）全部关闭
const GUARD_FIX_ON = !(typeof location !== 'undefined' && /tiger=noguardfix/.test(location.search || ''));
// 回滚开关：URL 带 ?tiger=noghost 时，墨线外壳不跟随蒙皮网格局部变换（退回改动前行为）
const GHOST_FIX_ON = !(typeof location !== 'undefined' && /tiger=noghost/.test(location.search || ''));
// 回滚开关：URL 带 ?tiger=noguardfix2 时，本轮"延迟炸开"根因修复二（guard 漂移检查改用虎局部坐标系 + rest 漂移计入 bodyA）全部关闭
const GUARD_FIX2_ON = !(typeof location !== 'undefined' && /tiger=noguardfix2/.test(location.search || ''));
// 回滚开关：URL 带 ?tiger=nogrowfix 时，本轮"坐标累积拉长"根因修复（bodyD 缩放剥离 + IK 目标钳制）全部关闭
const GROW_FIX_ON = !(typeof location !== 'undefined' && /tiger=nogrowfix/.test(location.search || ''));
// 回滚开关：URL 带 ?tiger=nogaitfix 时，本轮"步态高频传入躯干"修复（缓动放慢/体型缩放/over 低通）全部关闭
const GAIT_FIX_ON = !(typeof location !== 'undefined' && /tiger=nogaitfix/.test(location.search || ''));
// 回滚开关：URL 带 ?tiger=noheadfix 时，本轮"头颈坐标系"修复（body 相对头增量 + 注视俯仰生效 + 翻头守卫 + 遥测）全部关闭
const HEAD_FIX_ON = !(typeof location !== 'undefined' && /tiger=noheadfix/.test(location.search || ''));
// 回滚开关：URL 带 ?tiger=nosolefix 时，本轮"母虎悬空"修复（V3 足骨 rest 基线误差剥离 + 旧足节点世界矩阵现算）全部关闭
const SOLE_FIX_ON = !(typeof location !== 'undefined' && /tiger=nosolefix/.test(location.search || ''));
// 回滚开关：URL 带 ?tiger=nofoottel 时，足底遥测 footTel 停止写入（只读诊断，不影响画面）
const FOOT_TEL_ON = !(typeof location !== 'undefined' && /tiger=nofoottel/.test(location.search || ''));
// 单帧最大步长：切后台/GC 造成的超长帧会把 IK 推到奇异点，是"跑一会儿才炸"的常见起点
const DT_MAX = 0.05;

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
const _aimV = new THREE.Vector3(), _aimV2 = new THREE.Vector3(), _aimX = new THREE.Vector3(), _aimY = new THREE.Vector3(), _aimZ = new THREE.Vector3(), _aimM = new THREE.Matrix4();
const _IDENT_Q = new THREE.Quaternion();
const _gm = new THREE.Matrix4();

function coatMaterial(sideMap, faceMap, snow, isOutline = false) {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, side: isOutline ? THREE.BackSide : THREE.FrontSide });
  if (isOutline) m.color.set(INK.line);
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      uSnow:snow, uSide: { value: sideMap }, uFace: { value: faceMap }, uK: { value: TIGER_V3_K }, uOutline: { value: OUTLINE_W },
      uCoat: { value: new THREE.Color(PAL.coat) }, uInk: { value: new THREE.Color(INK.ink) }, uIvory: { value: new THREE.Color(PAL.ivory) }, uAmber: { value: new THREE.Color(INK.eye) },
      uPaper: { value: new THREE.Color(INK.paper) }, uOchre: { value: new THREE.Color(INK.ochre) }, uOchreDeep: { value: new THREE.Color(INK.ochreDeep) },
      uInkLight: { value: new THREE.Color(INK.inkLight) }, uWash: { value: new THREE.Color(INK.wash) },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uOutline;varying vec3 vRestP;varying vec3 vRestN;varying vec3 vViewN;
        float lnH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float lnN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lnH(i),lnH(i+vec2(1,0)),f.x),mix(lnH(i+vec2(0,1)),lnH(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
        vRestP=position;vRestN=normal;
        #ifdef USE_SKINNING
        vViewN=normalize(normalMatrix*objectNormal);
        #else
        vViewN=normalize(normalMatrix*normal);
        #endif
        ${isOutline ? `
        // 提按顿挫：线宽沿形体起伏，粗处如重按、细处如提笔
        float press=.35+1.45*lnN(position.zy*1.7+position.x*.9)*lnN(position.yz*4.3+7.);
        #ifdef USE_SKINNING
        transformed+=normalize(objectNormal)*uOutline*press;
        #else
        transformed+=normalize(normal)*uOutline*press;
        #endif` : ''}`);
    if (isOutline) return;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uSnow;uniform sampler2D uSide;uniform sampler2D uFace;uniform float uK;uniform vec3 uCoat;uniform vec3 uInk;uniform vec3 uIvory;uniform vec3 uAmber;
        uniform vec3 uPaper;uniform vec3 uOchre;uniform vec3 uOchreDeep;uniform vec3 uInkLight;uniform vec3 uWash;
        varying vec3 vRestP;varying vec3 vRestN;varying vec3 vViewN;
        float wH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float wN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wH(i),wH(i+vec2(1,0)),f.x),mix(wH(i+vec2(0,1)),wH(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <map_fragment>', `
        vec3 p=vRestP/uK;vec3 n=normalize(vRestN);
        float sv=clamp(p.y/${MAPS.side.yh.toFixed(3)},0.,1.)*.5+(p.x>0.?.5:0.);
        vec2 suv=vec2((p.z-(${MAPS.side.z0.toFixed(3)}))/${(MAPS.side.z1 - MAPS.side.z0).toFixed(3)},sv);
        vec4 s=texture2D(uSide,suv);
        vec2 fuv=vec2((p.x+${MAPS.face.fw.toFixed(3)})/${(2 * MAPS.face.fw).toFixed(3)},(p.y-${MAPS.face.y0.toFixed(3)})/${(MAPS.face.y1 - MAPS.face.y0).toFixed(3)});
        vec4 f=texture2D(uFace,clamp(fuv,0.,1.));
        float w=smoothstep(2.18,2.42,p.z)*smoothstep(.05,.45,n.z)*step(abs(p.x),${MAPS.face.fw.toFixed(3)});
        float ink=mix(s.r,f.r,w),ivo=mix(s.g,f.g,w);
        // inside of the legs is ivory but keeps its stripes; belly and chin undersides are ivory
        float leg=(1.-smoothstep(1.15,1.35,p.y))*step(.16,abs(p.x))*max(step(.75,p.z),step(p.z,-.75));
        ivo=max(ivo,leg*smoothstep(-.05,-.45,n.x*sign(p.x)));
        ivo=max(ivo,smoothstep(-.3,-.7,n.y)*step(p.z,2.9)*step(-2.2,p.z));
        // white chest between the forelegs; back of the forelegs white up to the elbow
        ivo=max(ivo,smoothstep(.3,.6,n.z)*(1.-smoothstep(.22,.34,abs(p.x)))*step(1.05,p.y)*step(p.y,2.05)*step(1.3,p.z)*step(p.z,2.3));
        ivo=max(ivo,smoothstep(-.25,-.6,n.z)*step(.9,p.z)*step(p.z,2.0)*(1.-smoothstep(1.0,1.2,p.y)));
        // ---------- 水墨淡彩 ----------
        // 笔触噪声：墨纹多为竖向笔势，沿 y 低频、跨 z 高频 → 拖笔的丝状飞白
        vec2 q=p.zy;
        float grain=wN(q*3.1+p.x*1.7)*.6+wN(q*7.3+11.)*.4;          // 墨边洇化
        float streak=wN(vec2(p.z*46.+p.x*9.,p.y*3.2))*.65+wN(vec2(p.z*110.,p.y*6.))*.35; // 飞白丝
        float tone=wN(q*1.9+5.)*.55+wN(q*5.7)*.45;                  // 浓淡
        float fr=1.-abs(normalize(vViewN).z);                       // 形体转折处
        // 纸：留白处即宣纸本色，腹下略罩淡墨
        vec3 paper=uPaper*(.965+.05*wN(q*70.));
        // 赭石淡彩：没骨罩染，色有聚散；转折处积色
        float wash=.72+.28*(wN(q*1.3+2.)*.6+wN(q*3.9+9.)*.4);
        vec3 coat=mix(paper,uOchre,wash);
        coat=mix(coat,uOchreDeep,smoothstep(.5,1.,fr)*.55+smoothstep(.62,.9,tone)*.3);
        coat=mix(coat,coat*vec3(.7,.66,.62),smoothstep(1.9,2.75,p.y)*(1.-smoothstep(1.6,2.3,p.z))*(.2+.4*tone)); // 脊背罩一层淡墨，上重下轻
        // 鼻梁深赭：中线窄带自眉心至鼻镜，参考照鼻梁深色
        float bridge=(1.-smoothstep(.035,.085,abs(p.x)))*smoothstep(2.02,2.14,p.y)*(1.-smoothstep(2.52,2.62,p.y))*w;
        coat=mix(coat,uOchreDeep*vec3(1.,.95,.9),bridge*.22);
        vec3 col=mix(coat,paper,smoothstep(.42,.6,ivo+(grain-.5)*.3));
        col=mix(col,uWash,smoothstep(.55,1.,fr)*.22*smoothstep(.4,.6,ivo));   // 白处边缘淡墨晕
        col=mix(col,uAmber,smoothstep(.45,.55,f.b*w));                         // 点睛：唯一的亮色
        // 墨：边缘洇化 + 飞白 + 浓淡（焦、浓、重、淡）
        float inkM=smoothstep(.34,.6,ink+(grain-.5)*.46);
        float dryK=smoothstep(.5,.74,streak)*(1.-smoothstep(.8,1.,ink))*.9+smoothstep(.72,.92,streak)*.55;
        inkM*=1.-dryK*(1.-w*.8);                                               // 面部墨线不破
        vec3 inkC=mix(uInkLight,uInk,smoothstep(.2,.85,tone+ink*.25));
        col=mix(col,inkC,inkM);
        col=mix(col,inkC,(1.-inkM)*smoothstep(.3,.5,ink)*.16);                 // 墨晕外沿
        // Facial markings in rest space stay attached through head turns.
        float head=smoothstep(2.22,2.48,p.z)*smoothstep(1.76,1.96,p.y);
        if(head>.001){
          // 毛流沿鼻梁短直，在颧骨两侧斜向下展开，鬓毛顺颊后掠。
          float ax=abs(p.x), cheek=smoothstep(.11,.30,ax);
          float warp=wN(p.xy*17.+p.z*4.)-.5;
          vec2 strand=vec2(ax+cheek*(.67*(p.y-2.25)-.45*(p.z-2.76))+.009*warp,p.y+.38*p.z);
          float detail=1.-smoothstep(.0018,.006,length(fwidth(strand)));
          float fiber=(wN(strand*vec2(360.,110.))-.5)*detail+
                      (wN(strand*vec2(164.,57.)+p.z*12.)-.5)*.63;
          float freckle=wN(p.xy*390.+p.z*176.)-.5;
          float ripple=warp*.018+fiber*.024+.005*sin(67.*p.y+32.*p.z);
          ripple*=smoothstep(1.96,2.16,p.y);
          float x=ax+ripple, y=p.y+ripple*.66;
          float brow=smoothstep(2.33,2.43,y);
          float rim=length(vec2((x-.17)/.135,(y-2.33-.26*(x-.17))/.126));
          float white=1.-smoothstep(.73,1.04,rim);
          float ruff=smoothstep(.19,.34,x)*(1.-smoothstep(2.22,2.49,y));
          float blaze=smoothstep(.08,.21,x)*(1.-smoothstep(.22,.33,x))*brow;
          vec3 base=mix(uOchreDeep,uOchre,.75-.48*smoothstep(.025,.145,x)+.25*warp);
          base=mix(base,paper,max(max(white,ruff),blaze*.85));
          float mask=smoothstep(2.02,2.12,y);
          col=mix(col,base,head*max(mask,ruff)*.94);
          float mark=0.;
          for(int i=0;i<3;i++){
            float k=float(i);
            float arch=2.407+.061*k-(.55+.27*k)*x*x+.013*sin(24.*x+1.9*k)-.09*x;
            float width=(.004+.008*sin(min(3.14,x*16.)))*(1.-smoothstep(.095+.033*k,.17+.043*k,x));
            mark=max(mark,(1.-smoothstep(width,width+.008,abs(y-arch)))*(1.-smoothstep(.235,.29,x)));
          }
          mark=max(mark,(1.-smoothstep(.004,.016,x))*smoothstep(2.35,2.5,y));
          float tear=abs(x-(.106+.61*(2.294-y)));
          mark=max(mark,(1.-smoothstep(.003,.012,tear))*(1.-smoothstep(.014,.047,abs(y-2.272))));
          float fork=abs(x-(.024+(2.45-y)*.57));
          mark=max(mark,(1.-smoothstep(.002,.012,fork))*(1.-smoothstep(.021,.063,abs(y-2.405))));
          float eyeR=abs((x-.17)/.081);
          eyeR=pow(eyeR,1.6)+abs(y-2.315-.26*(x-.17))/.042;
          mark=max(mark,1.-smoothstep(.86,1.12,eyeR));
          // 眼尾回钩与颊纹断续相接，纹路转到侧颈后随深度展开。
          float sideDepth=max(0.,2.75-p.z);
          float arc=x+.43*sideDepth;
          float hook=length(vec2((x-.155)/.12,(y-2.321)/.103));
          mark=max(mark,(1.-smoothstep(.065,.19,abs(hook-1.)))*smoothstep(.14,.23,x)*(1.-smoothstep(2.31,2.38,y)));
          for(int j=0;j<4;j++){
            float k=float(j);
            float h=(y-2.19+.029*k)/(.162+.037*k);
            float band=.206+.093*k+.043*sin(h*4.7+.86*k)-.035*h*h+.011*sin(46.*y+k*2.);
            band+=.025*cos(8.*h+k)*exp(-k);
            float width=(.012+.004*k)*(.74+.36*sin(39.*y+k*2.)+.19*warp)*(1.-smoothstep(.50,1.,abs(h)));
            mark=max(mark,(1.-smoothstep(width,width+.012,abs(arc-band)))*(1.-smoothstep(.58,.99,abs(h))));
            float tip=abs(arc-band-.065*(h+.6));
            mark=max(mark,(1.-smoothstep(.003,.015,tip))*(1.-smoothstep(.21,.48,abs(h+.24))));
          }
          float pad=length(vec2((x-.091)/.123,(y-1.978-.16*x)/.107));
          col=mix(col,base,head*(1.-smoothstep(.11,.25,x))*smoothstep(2.045,2.12,y));
          col=mix(col,paper,head*(1.-smoothstep(.74,1.16,pad)));
          vec2 spots=vec2(x*31.+warp*.35,(y-x*.24)*41.+.2*warp);
          float dotM=1.-smoothstep(.14,.34,length(fract(spots)-.5));
          mark=max(mark,dotM*.94*smoothstep(.06,.11,x)*(1.-smoothstep(.14,.19,x))*(1.-smoothstep(.045,.071,abs(y-1.984))));
          mark=max(mark,(1.-smoothstep(.002,.006,x))*(1.-smoothstep(.05,.084,abs(y-1.965))));
          float lip=1.899+.027*exp(-x*28.)+.57*x*x;
          mark=max(mark,(1.-smoothstep(.006,.019,abs(y-lip)))*(1.-smoothstep(.10,.18,x)));
          col*=1.-.38*smoothstep(.62,1.17,pad)*(1.-smoothstep(1.17,1.6,pad));
          col*=1.-.48*exp(-1.6*eyeR);
          col*=1.-.66*exp(-pow(abs(y-1.889)*34.,2.))*(1.-smoothstep(.10,.2,x));
          col=mix(col,uInk,mark*head*.96);
          col*=1.+head*(fiber*.48+.55*freckle*detail+.21*warp-.47*(1.-max(0.,n.z))-.14*max(0.,-n.y));
        }
        float l=dot(normalize(vViewN),normalize(vec3(-.35,.75,.55)));
        // Two scales of coat grain, anchored to skin even at panorama distance.
        float legFlow=1.-smoothstep(.86,1.56,p.y);
        vec2 lay=mix(vec2(p.z,p.y-.35*p.z+.07*sin(4.*p.z)+.39*p.x),vec2(p.y,p.x+p.z),legFlow);
        lay.y+=.029*(wN(p.zy*9.+p.x*7.)-.5);
        float comb=wN(lay*vec2(6.,47.))-.5;
        float down=wN(lay*vec2(19.,142.))-.5;
        float detail=1.-smoothstep(.007,.03,length(fwidth(lay)));
        col*=.55+.52*smoothstep(-.55,.9,l)+.13*smoothstep(-.3,.85,normalize(vViewN).y);
        col*=1.+(.36*comb+.58*down*detail+.42*(wN(lay*317.)-.5)*detail)*(1.-head*.7);
        col+=vec3(.095,.071,.044)*pow(fr,2.)*(.72+comb);

        // Warm guard hair on the back, grey skylight on throat, flanks and paws.
        float ivory=smoothstep(.28,.58,col.b);
        float snowBounce=1.-smoothstep(.05,2.45,p.y);
        vec3 winter=col*mix(vec3(.75,.69,.62),vec3(.86,.95,1.08),ivory);
        winter+=vec3(.013,.021,.031)*(.28+.72*snowBounce);
        float ridge=smoothstep(.46,.9,n.y)*smoothstep(1.84,2.35,p.y);
        float fleck=smoothstep(.83,.99,wN((p.xz+.21*p.y)*98.));
        winter=mix(winter,vec3(.77,.81,.84),ridge*fleck*.68*detail);
        col=mix(col,winter,uSnow);
        diffuseColor.rgb=col*diffuse;`);
  };
  m.customProgramCacheKey = () => 'tiger-v3-ink-' + (isOutline ? 'line' : 'fill');
  return m;
}

function partMaterial(kind) {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  if (kind === 'nose') {
    // 鼻镜淡彩：赭石粉为地，轮廓墨缘 + 鼻翼两道墨弧 + 鼻孔影
    m.color.set('#B0705C');
    m.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, {
        uInk: { value: new THREE.Color(INK.ink) }, uLite: { value: new THREE.Color('#C98878') },
        uC: { value: new THREE.Vector3(0, 2.80, 4.235) }, uH: { value: new THREE.Vector3(0.130, 0.076, 0.0325) },
      });
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNp;varying vec3 vNn;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNp=position;vNn=normal;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uInk;uniform vec3 uLite;uniform vec3 uC;uniform vec3 uH;varying vec3 vNp;varying vec3 vNn;')
        .replace('#include <map_fragment>', `
          vec2 qn=vec2((vNp.x-uC.x)/uH.x,(vNp.y-uC.y)/uH.y);   // 归一：x∈[-1,1] y∈[-1,1]
          float fwd=smoothstep(.15,.6,normalize(vNn).z);      // 正面程度
          vec3 col=mix(diffuseColor.rgb,uLite,smoothstep(.2,.9,qn.y)*.5*fwd);  // 鼻梁高处略提亮
          // 鼻翼墨弧：下部两侧月牙（|x|.3~1, y<-.1）向后弯
          float x=abs(qn.x), y=qn.y;
          float groove=abs(y-(.81*x-.36-.19*cos(5.*x)));
          float nostril=(1.-smoothstep(.13,.35,groove))*smoothstep(.15,.38,x);
          float rim=smoothstep(.62,.98,x+.21*(1.-y));
          col=mix(col,uInk,max(rim,nostril)*.97);
          col*=.52+.39*smoothstep(-.6,.9,y)+.14*fwd+.24*fract(sin(dot(floor(qn*65.),vec2(11.3,77.1)))*374.27);
          col=mix(col,uInk,(1.-smoothstep(.015,.055,x))*(1.-smoothstep(-.87,-.21,y)));
          // 轮廓墨缘
          col=mix(col,uInk,(1.-smoothstep(.3,.75,normalize(vNn).z))*.55);
          diffuseColor.rgb=col;`);
    };
    m.customProgramCacheKey = () => 'tiger-v3-nose';
    return m;
  }
  const col = { eye: INK.eye, pupil: INK.ink, nose: INK.nose }[kind];
  if (col) { m.color.set(col); return m; }
  // ear: dark cup with swept hairs; back ink with a white spot
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uCoat: { value: new THREE.Color(INK.ochre) }, uInk: { value: new THREE.Color(INK.ink) }, uIvory: { value: new THREE.Color(INK.paper) }, uK: { value: TIGER_V3_K } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRestP;varying vec3 vRestN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRestP=position;vRestN=normal;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uCoat;uniform vec3 uInk;uniform vec3 uIvory;uniform float uK;varying vec3 vRestP;varying vec3 vRestN;')
      .replace('#include <map_fragment>', `
        vec3 p=vRestP/uK;vec2 c=vec2(sign(p.x)*.27,2.51);float d=length((p.xy-c)/vec2(.13,.13));
        vec3 col;
        if(vRestN.z>0.){
          vec2 q=(p.xy-c)*vec2(sign(p.x),1.)/.13;
          float a=atan(q.y+.68,q.x+.42)+.058*sin(12.*q.x+q.y*3.)+.13*d;
          float hairs=fract(sin(floor(a*88.))*43758.54);
          float radial=d+.17*(hairs-.5)+.07*sin(q.y*27.);
          col=mix(uInk,uCoat,.09+.32*smoothstep(.48,.83,radial));
          col=mix(col,uIvory,.46*pow(hairs,4.)*(1.-smoothstep(.4,.87,d))*smoothstep(-.25,.48,q.x+q.y));
          col=mix(col,uInk,smoothstep(.78,1.,radial));
        }
        else{float spot=length((p.xy-c-vec2(0.,.01))/vec2(.055,.05));col=spot<1.?uIvory:uInk;}
        diffuseColor.rgb=col*diffuse;`);
  };
  m.customProgramCacheKey = () => 'tiger-v3-ear';
  return m;
}


/** White tapered whiskers, rooted on the skin surface, carried by the head bone. */
function buildWhiskers(skinGeo, headBone, headRest) {
  const K = TIGER_V3_K, pos = skinGeo.attributes.position;
  const surfaceZ = (x, y) => { let best = -Infinity; for (let i = 0; i < pos.count; i++) { const px = pos.getX(i) / K, py = pos.getY(i) / K; if (Math.abs(px - x) < .03 && Math.abs(py - y) < .03) best = Math.max(best, pos.getZ(i) / K); } return best; };
  const group = new THREE.Group(); group.name = 'tiger-v3-whiskers';
  const core = new THREE.MeshBasicMaterial({ color: '#F7F2E6', fog: false });
  const toBone = headRest.clone().invert();
  const specs = [];
  // three rows on each whisker pad: long, sweeping out and back, drooping slightly
  for (const sd of [1, -1]) {
    // 九缕主须：长短错落、弓形各异——上排扬、中排平、下排垂
    [[.105, 1.99, .44, .30], [.15, 1.992, .50, .16], [.115, 1.962, .42, .02], [.165, 1.958, .46, -.10], [.13, 1.93, .34, -.24], [.12,1.975,.45,.19], [.144,1.945,.39,-.36], [.11,1.955,.50,-.17], [.155,1.98,.49,.09]]
      .forEach(([x, y, len, rise]) => specs.push({ sd, x, y, len, rise, r: .00185 }));

  }
  for (const w of specs) {
    const z0 = surfaceZ(w.x, w.y); if (!Number.isFinite(z0)) continue;
    const a = new THREE.Vector3(w.sd * w.x, w.y, z0 - .01);
    const out = new THREE.Vector3(w.sd * .9, w.rise * .82, .12).normalize();
    const pts = [a, a.clone().addScaledVector(out, w.len * .35).add(new THREE.Vector3(0, .045, .02)),
      a.clone().addScaledVector(out, w.len * .68).add(new THREE.Vector3(0, -.01, -.03)),
      a.clone().addScaledVector(out, w.len).add(new THREE.Vector3(0, -.16, -.14))].map(p => p.multiplyScalar(K));
    const curve = new THREE.CatmullRomCurve3(pts);
    {
      const g = new THREE.TubeGeometry(curve, 14, 1, 5, false), p = g.attributes.position;
      for (let i = 0; i <= 14; i++) {
        const u = i / 14, c = curve.getPointAt(u), rad = ((w.r * K) * (1 - .85 * u));
        for (let j = 0; j <= 5; j++) { const k = i * 6 + j; _v.fromBufferAttribute(p, k).sub(c).normalize().multiplyScalar(rad).add(c); p.setXYZ(k, _v.x, _v.y, _v.z); }
      }
      g.applyMatrix4(toBone); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, core); m.frustumCulled = false; group.add(m);
    }
  }
  headBone.add(group);
  return group;
}

// Sculpt both sockets before binding the groom. Round the whisker pads and recess the lip.
function shapeSockets(geo){
  const pos=geo.attributes.position,K=TIGER_V3_K;
  for(let i=0;i<pos.count;i++){
    const x=Math.abs(pos.getX(i)/K),y=pos.getY(i)/K,z=pos.getZ(i)/K;
    if(z<2.53||x>.42)continue;
    if(y<2.20 && z>2.84){
      // 鼻梁向鼻镜上缘平滑过渡，鼻翼根部埋入吻部。
      const bridge=Math.exp(-(x*x/.007+(y-2.114)**2/.004));
      const pad=Math.exp(-((x-.103)**2/.005+(y-1.986)**2/.0037));
      const chin=Math.exp(-(x*x/.017+(y-1.85)**2/.0017));
      const lip=Math.exp(-((y-1.901)**2/.00052+x*x/.035));
      pos.setZ(i,K*(z+.028*bridge+.041*pad+.042*chin-.021*lip));
      pos.setX(i,pos.getX(i)*(1+.12*pad));
      pos.setY(i,pos.getY(i)-K*.024*chin);
      continue;
    }
    if(y<2.06)continue;
    const dx=(x-.17)/.104,dy=(y-2.315-.24*(x-.17))/.073;
    const bowl=Math.exp(-1.26*(dx*dx+dy*dy));
    const brow=Math.exp(-.64*dx*dx-2.5*(dy-1.25)**2);
    pos.setZ(i,K*(z-.049*bowl+.033*brow));
  }
  pos.needsUpdate=true;
  geo.computeVertexNormals();
}

// Project the lid seam onto the actual front triangle at every point.
// The cornea rises only inside that seam. Its rim sinks under the skin.
function buildEyes(skinGeo, headBone, headRest) {
  const K=TIGER_V3_K, pos=skinGeo.attributes.position;
  const tri=new THREE.Triangle(), hit=new THREE.Vector3();
  const ray=new THREE.Ray(new THREE.Vector3(),new THREE.Vector3(0,0,-1));
  const triangles=[];
  const index=i=>skinGeo.index?skinGeo.index.getX(i):i;
  for(let i=0;i<(skinGeo.index?.count??pos.count);i+=3){
    tri.setFromAttributeAndIndices(pos,index(i),index(i+1),index(i+2));
    if(Math.max(tri.a.z,tri.b.z,tri.c.z)>2.55*K &&
       Math.max(tri.a.y,tri.b.y,tri.c.y)>2.24*K &&
       Math.min(tri.a.y,tri.b.y,tri.c.y)<2.39*K) triangles.push(tri.clone());
  }
  function front(x,y){
    ray.origin.set(x*K,y*K,4*K);
    let z=-Infinity;
    for(const {a,b,c} of triangles)if(ray.intersectTriangle(a,b,c,false,hit))z=Math.max(z,hit.z);
    if(!Number.isFinite(z))throw Error('Tiger eye outside facial surface');
    return z;
  }
  const group=new THREE.Group(),toBone=headRest.clone().invert();
  const shared={uBlink:{value:0},uGaze:{value:new THREE.Vector2()}};
  group.userData={uniforms:shared,eyes:[]};
  for(const sd of [1,-1]){
    const cx=sd*.17,cy=2.315,cz=front(cx,cy);
    const geo=new THREE.PlaneGeometry(2,2,32,20),p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i),x=cx+.073*u,y=cy+.047*v+sd*.018*u;
      const dome=.016*(1-u*u-v*v)-.002;
      p.setXYZ(i,(x-cx)*K,(y-cy)*K,front(x,y)-cz+dome*K);
    }
    geo.computeVertexNormals();
    const mat=new THREE.ShaderMaterial({
      uniforms:{...shared,uSide:{value:sd}},
      vertexShader:`varying vec2 q;
        void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 q;
        uniform float uSide,uBlink; uniform vec2 uGaze;
        void main(){
          float lid=1.-pow(abs(q.x),1.65);
          float bottom=-.61*lid, top=mix(.51*lid,bottom,uBlink);
          if(q.y<bottom-.095||q.y>top+.10||abs(q.x)>.91)discard;
          vec2 d=vec2(q.x*1.53,q.y+.38*uSide*q.x)+uGaze*.6;
          float r=length(d);
          vec3 ink=vec3(.009,.006,.006);
          float ray=sin(atan(d.y,d.x)*43.+r*7.);
          vec3 iris=mix(vec3(.22,.51,.62),vec3(.024,.082,.15),smoothstep(.32,.68,r));
          iris*=.82+.12*ray-.53*d.y;
          vec3 c=mix(ink,iris,smoothstep(.26,.31,r)*(1.-smoothstep(.59,.71,r)));
          c+=vec3(.76,.86,1.)*(1.-smoothstep(.042,.094,length(d-vec2(-.16,.19))));
          c=mix(ink,c,smoothstep(.0,.085,min(top-q.y,q.y-bottom)));
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const eye=new THREE.Mesh(geo,mat);
    eye.name=sd>0?'eye-L':'eye-R';
    eye.position.set(cx*K,cy*K,cz);
    eye.applyMatrix4(toBone);
    headBone.add(eye);
    group.userData.eyes.push({mesh:eye,mat,sd});
  }
  return group;
}

function bone(root, name) { return root.getObjectByName(name) || root.getObjectByName(name.replace(/\./g, '')); }

/** Set a bone's transform from a desired tiger-local matrix. */
function setBoneTigerLocal(bone, tigerInv, desired) {
  // 缺骨守卫：调用方漏检时在此兜底，绝不抛异常（GLTF 少一根骨不能让整只虎停摆）
  if (!bone || !bone.parent || !desired) return;
  bone.parent.updateWorldMatrix(true, false);
  _m.copy(tigerInv).multiply(bone.parent.matrixWorld).invert().multiply(desired);
  if (RIG_FIX_ON) {
    // 一帧脏数据（NaN/Inf）绝不写入：否则该骨骼之后的所有帧都被污染，整只虎撕成碎片
    const e = _m.elements;
    for (let i = 0; i < 16; i++) if (!Number.isFinite(e[i])) return;
  }
  _m.decompose(bone.position, bone.quaternion, _v2);
  if (RIG_FIX_ON) {
    // 蒙皮只接受均匀缩放：非均匀分量把网格压扁（幼虎贴地）或单向拉长（母虎细长柱）
    const s = _v2;
    let avg;
    if (SKIN_FIX_ON) {
      // 列长度即真实缩放：decompose 在含剪切/负分量时给出错误三轴，正是细长柱与压扁的成因
      const e = _m.elements;
      const colLen = i => Math.hypot(e[i * 4], e[i * 4 + 1], e[i * 4 + 2]);
      const lens = [colLen(0), colLen(1), colLen(2)].filter(v => Number.isFinite(v) && v > 1e-6);
      avg = lens.length ? lens.reduce((a, v) => a + v, 0) / lens.length : (Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.z)) / 3;
    } else avg = (Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.z)) / 3;
    const k = THREE.MathUtils.clamp(Number.isFinite(avg) && avg > 0 ? avg : 1, BONE_SCALE_MIN, BONE_SCALE_MAX);
    s.set(k, k, k);
  }
  bone.updateMatrixWorld(true);
}
// 空对象守卫：obj 缺失（旧关节/骨骼不存在）时返回 null，由调用方各自回退，绝不抛异常
function tigerLocal(obj, tigerInv, out = new THREE.Matrix4()) {
  if (!obj || !obj.matrixWorld) return null;
  obj.updateWorldMatrix(true, false);
  return out.copy(tigerInv).multiply(obj.matrixWorld);
}

/** Rotate bone (tiger-local rest matrix R) so its +Y axis points from `from` toward `to`; returns matrix. */
function aimMatrix(rest, from, to, out = new THREE.Matrix4()) {
  // 缺 rest/from/to 守卫：退回单位阵，避免 transformDirection(undefined) 抛异常
  if (!rest || !from || !to) { out.identity(); return out; }
  const restDir = _aimV.set(0, 1, 0).transformDirection(rest);
  const rq = new THREE.Quaternion().setFromRotationMatrix(rest);
  const dir = _aimV2.copy(to).sub(from);
  const len = dir.length();
  // 退化守卫：from==to 时 normalize(0) 会把 NaN 灌进整条骨骼链 → 网格碎成黑/白片
  if (!Number.isFinite(len) || len < 1e-5) { out.copy(rest); return out; }
  dir.multiplyScalar(1 / len);
  const dot = THREE.MathUtils.clamp(restDir.dot(dir), -1, 1);
  let q;
  if (dot < -0.9995) {
    // 反平行：setFromUnitVectors 的旋转轴在此处不确定，帧间抖动即 180° 翻转（背脊竖黑片/白碎片的成因）
    _aimX.set(Math.abs(restDir.y) < 0.9 ? 0 : 1, Math.abs(restDir.y) < 0.9 ? 1 : 0, 0);
    _aimY.crossVectors(restDir, _aimX).normalize();
    _aimZ.crossVectors(restDir, _aimY).normalize();
    _aimM.makeBasis(_aimY, _aimZ, restDir.clone().negate());
    q = new THREE.Quaternion().setFromRotationMatrix(_aimM);
  } else {
    q = new THREE.Quaternion().setFromUnitVectors(restDir, dir);
  }
  if (RIG_FIX_ON) {
    // 摆角限幅：只削奇异点附近的突变，正常步态（<83°）不受影响
    const ang = 2 * Math.acos(THREE.MathUtils.clamp(Math.abs(q.w), -1, 1));
    if (ang > AIM_MAX) q.slerp(_IDENT_Q, 1 - AIM_MAX / ang);
  }
  return out.compose(from, q.multiply(rq), new THREE.Vector3(1, 1, 1));
}

function solveTwoBone(S, T, L1, L2, pole, outJoint) {
  const d0 = _v.copy(T).sub(S); let d = d0.length();
  // 退化守卫：肩点与落点重合时 u=normalize(0)=0，整条腿骨骼变 NaN → 四肢消失/碎片
  if (!Number.isFinite(d) || d < 1e-5) {
    const u0 = _aimV.set(0, -1, 0);
    return outJoint.copy(S).addScaledVector(u0, L1 * 0.5);
  }
  const u = d0.clone().multiplyScalar(1 / d);
  d = Math.min(Math.max(d, Math.abs(L1 - L2) + 1e-3), L1 + L2 - 1e-4);
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const v = pole.clone().addScaledVector(u, -pole.dot(u));
  const vl = v.length();
  // pole 与骨轴平行时 v 退化为零向量：改用稳定正交基，避免肘/膝翻转
  if (vl < 1e-4) {
    _aimX.set(Math.abs(u.y) < 0.9 ? 0 : 1, Math.abs(u.y) < 0.9 ? 1 : 0, 0);
    v.crossVectors(u, _aimX).normalize();
  } else v.multiplyScalar(1 / vl);
  return outJoint.copy(S).addScaledVector(u, a).addScaledVector(v, h);
}

/** 由骨骼 rest 矩阵核实解剖轴：返回映射到虎局部 target(上/前) 最接近的骨局部单位轴（含负向）。
 *  监工要求从 HEAD_REST/rest.head 核实 head 骨解剖轴；g45 误用骨局部 (0,1,0)/(0,0,1) 当上/前导致每帧误判锁头。 */
function restAxisToward(restM, target) {
  if (!restM) return null;
  let best = null, bestDot = -2;
  for (const a of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const d = new THREE.Vector3(a[0], a[1], a[2]).transformDirection(restM);
    const dot = d.dot(target);
    if (dot > bestDot) { bestDot = dot; best = new THREE.Vector3(a[0], a[1], a[2]); }
  }
  return best;
}

export function upgradeTigerToV3(tiger, opts = {}) {
  if (!tiger.userData.tigerV3Pending) tiger.userData.tigerV3Pending = buildTigerV3(tiger, opts);
  return tiger.userData.tigerV3Pending;
}
async function buildTigerV3(tiger, { url = TIGER_V3_URL, loader = null } = {}) {
  const { GLTFLoader } = await import('../vendor/three/jsm/loaders/GLTFLoader.js');
  const texLoader = new THREE.TextureLoader();
  const [gltf, sideMap, faceMap] = await Promise.all([
    (loader || new GLTFLoader()).loadAsync(url),
    texLoader.loadAsync(new URL('tiger-v3-side.png', BASE).href),
    texLoader.loadAsync(new URL('tiger-v3-face.png', BASE).href),
  ]);
  for (const t of [sideMap, faceMap]) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; }
  const root = gltf.scene; root.name = 'tiger-v3-skin';
  // 鼻镜整形：原网格过大，绕包围盒中心压缩并微移，贴近真实虎鼻比例
  {
    const nose = root.getObjectByName('nose');
    if (nose) {
      nose.geometry.computeBoundingBox();
      const bb = nose.geometry.boundingBox, c = bb.getCenter(new THREE.Vector3());
      const pos = nose.geometry.attributes.position;
      const SX = 1.04, SY = .91, SZ = 1.38, DX = 0, DY = -.029, DZ = -.012;
      for (let i = 0; i < pos.count; i++) {
        const u=(pos.getX(i)-c.x)/.119, v=(pos.getY(i)-c.y)/.074;
        const wing=Math.abs(u);
        pos.setXYZ(i,c.x+u*.119*SX*(1+.08*v)+DX,
          c.y+v*.074*SY*(1-.24*wing)+DY+.030*wing**1.6,
          c.z+(pos.getZ(i)-c.z)*SZ+DZ-.051*wing*wing-.022*v);

      }
      pos.needsUpdate = true;
      nose.geometry.computeVertexNormals();
      nose.geometry.computeBoundingSphere();
    }
    // 耳朵圆化：尖顶翻折成圆弧形——过高的顶点向外向下翻卷
    for (const nm of ['ear_L', 'ear_R']) {
      const ear = root.getObjectByName(nm);
      if (!ear) continue;
      ear.geometry.computeBoundingBox();
      const bb = ear.geometry.boundingBox;
      const cx = (bb.min.x + bb.max.x) / 2, hw = (bb.max.x - bb.min.x) / 2;
      const y0 = bb.min.y, hh = bb.max.y - bb.min.y;
      const ep = ear.geometry.attributes.position;
      for (let i = 0; i < ep.count; i++) {
        let x = ep.getX(i), y = ep.getY(i), z = ep.getZ(i);
        const nx = (x - cx) / hw, ny = (y - y0) / hh;
        // 保留圆耳轮廓，耳尖略向外展。
        x += Math.sign(cx)*hw*.56*ny;
        y = y0 + (y-y0)*.91;
        z += ny*.036+.045*(1.-nx*nx);
        ep.setXYZ(i, x, y, z);
      }
      ep.needsUpdate = true;
      ear.geometry.computeBoundingSphere();
    }
  }
  const snow={value:0};
  const coat = coatMaterial(sideMap, faceMap,snow), line = coatMaterial(sideMap, faceMap,snow,true);
  const outlines = [];
  root.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    const kind = (o.material?.name || '').replace('tiger_', '');
    if (kind === 'coat') {
      shapeSockets(o.geometry);
      o.material = coat;
      const shell = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, line) : new THREE.Mesh(o.geometry, line);
      if (o.isSkinnedMesh) shell.bind(o.skeleton, o.bindMatrix);
      // 重影/拖尾修复：墨线外壳必须与蒙皮网格共享同一局部变换。
      // 外壳作为兄弟节点加入 o.parent 时局部变换默认为单位阵；一旦 GLTF 网格节点带非单位
      // 局部变换（幼虎整体缩放/偏移），外壳 matrixWorld 与填充网格错开。静止时错量小不易察觉，
      // 幼虎快速移动时错量被放大，呈现双影（重影）与残像（拖尾）。
      if (GHOST_FIX_ON) {
        shell.position.copy(o.position);
        shell.quaternion.copy(o.quaternion);
        shell.scale.copy(o.scale);
        shell.matrixAutoUpdate = true;
      }
      shell.frustumCulled = false; shell.name = 'tiger-v3-ink-outline'; shell.userData.isOutline = true;
      outlines.push([o, shell]);
    } else o.material = partMaterial(kind === 'ink' ? 'pupil' : kind);
  });
  const furUpdates=[];
  const furEnabled=new URLSearchParams(globalThis.location?.search).get("fur")!=="0";
  for (const [o, shell] of outlines) {
    o.parent.add(shell);
    if(furEnabled && o.isSkinnedMesh){
      const fur=groomTiger(o,coatMaterial(sideMap,faceMap,snow),tiger.userData.age==="cub");
      const centre=new THREE.Vector3();
      furUpdates.push(camera=>{
        o.updateWorldMatrix(true,false);
        const distance=centre.setFromMatrixPosition(o.matrixWorld).distanceTo(camera.position);
        // Preserve silhouette at all distances, progressively widen fine locks.
        fur.userData.spread.value=THREE.MathUtils.smoothstep(distance/o.matrixWorld.getMaxScaleOnAxis(),8,55);
        shell.visible=false;
      });
    }
  }
  tiger.add(root);

  // ---- old rig handles ----
  const nodes = new Map(); tiger.traverse(n => { if (n.userData.blenderSourceNode) nodes.set(n.userData.blenderSourceNode, n); });
  const oldBody = nodes.get('n1'), oldHead = nodes.get('n8');
  const oldLegs = LEG_IDS.map(id => nodes.get(id)), oldPaws = PAW_IDS.map(id => nodes.get(id));
  const oldRest = OLD.legs.map(p => new THREE.Vector3(...p).add(OLD.sole));
  const hidden = [];
  tiger.traverse(o => { if ((o.isMesh || o.isLine || o.isPoints) && !isUnder(o, root)) hidden.push(o); });
  const hideOld = on => { for (const o of hidden) o.visible = !on; };
  hideOld(true);

  // ---- new rig ----
  const B = n => bone(root, n);
  const names = ['root', 'pelvis', 'spine', 'chest', 'neck0', 'neck1', 'head', 'jaw', 'ear.L', 'ear.R',
    ...['L', 'R'].flatMap(s => ['scap', 'hum', 'rad', 'mc', 'fpaw', 'hip', 'fem', 'tib', 'mt', 'hpaw'].map(b => `${b}.${s}`)),
    ...Array.from({ length: 8 }, (_, i) => `tail${i}`)];
  const bones = {}; for (const n of names) bones[n] = B(n);
  root.updateMatrixWorld(true); tiger.updateWorldMatrix(true, false);
  const tigerInv0 = tiger.matrixWorld.clone().invert();
  // 逐骨判空：GLTF 里没有的骨骼记 null，后续所有引用点一律跳过，绝不在构建期抛异常
  const rest = {}, restLocal = {};
  for (const n of names) {
    const b = bones[n];
    rest[n] = b ? tigerLocal(b, tigerInv0) : null;
    restLocal[n] = b ? b.quaternion.clone() : null;
  }
  const P = m => (m ? new THREE.Vector3().setFromMatrixPosition(m) : new THREE.Vector3());
  // 头骨 rest 兜底：缺 head 骨时退回旧 V1 头帧，颈/头链与须眼仍可构建
  const HEAD_REST = rest.head || OLD.head;
  // ---- head/neck 解剖轴核实（监工最高优先级指令 1/2）----
  // 监工实测正常姿态：head 骨局部 +Z → 虎局部 +Y(上)、骨局部 +Y → 虎局部 +Z(前)。
  // restAxisToward 从 HEAD_REST/rest.neck1 自动核实（取映射到虎上/前最近的骨局部轴，含负向），
  // 守卫与 headTel 一律改用解剖轴；g45 拿骨局部 (0,1,0)/(0,0,1) 当上/前，正常姿态双双命中阈值 → 每帧锁头。
  const _upT = new THREE.Vector3(0, 1, 0), _fwT = new THREE.Vector3(0, 0, 1);
  const headUpAxis = restAxisToward(HEAD_REST, _upT) || new THREE.Vector3(0, 0, 1);
  const headFwdAxis = restAxisToward(HEAD_REST, _fwT) || new THREE.Vector3(0, 1, 0);
  const neckUpAxis = restAxisToward(rest.neck1, _upT) || new THREE.Vector3(0, 0, -1);
  const neckFwdAxis = restAxisToward(rest.neck1, _fwT) || new THREE.Vector3(0, 1, 0);
  const legSpecs = ['L', 'R'].flatMap(s => [
    { s, fore: true, g: `scap.${s}`, a: `hum.${s}`, b: `rad.${s}`, c: `mc.${s}`, paw: `fpaw.${s}` },
    { s, fore: false, g: `hip.${s}`, a: `fem.${s}`, b: `tib.${s}`, c: `mt.${s}`, paw: `hpaw.${s}` },
  ]);
  // 缺骨（含 scap/hip 腰带骨）的整条腿直接剔除：宁可不驱动，也绝不让 drive 里出现 undefined
  const legs = legSpecs.filter(L => bones[L.g] && bones[L.a] && bones[L.b] && bones[L.c] && bones[L.paw]
    && rest[L.g] && rest[L.a] && rest[L.b] && rest[L.c] && rest[L.paw]);
  legs.forEach((L, i) => { L.idx = i; });
  for (const L of legs) {
    L.L1 = Math.max(1e-3, P(rest[L.a]).distanceTo(P(rest[L.b]))); L.L2 = Math.max(1e-3, P(rest[L.b]).distanceTo(P(rest[L.c])));
    // 腰带骨（肩胛/髋）到第一关节的长度：腰带偏移按它归一，转角才不会失控
    L.L0 = Math.max(0.12, P(rest[L.g]).distanceTo(P(rest[L.a])));
    L.pawRest = P(rest[L.paw]); L.cRest = P(rest[L.c]);
    L.old = LEG_SIDE.findIndex((s, i) => s === L.s && (i < 2) === L.fore);
    // ---- 足底 rest 基线误差（母虎悬空根因，SOLE_FIX_ON）----
    // 可见足底由末端 IK 骨放在 target 上，而 target = L.pawRest + (oldPaw − oldRest[i])，
    // 这里混用了两条骨架的 rest 基线：
    //   oldRest[i].y = OLD.legs[i].y + OLD.sole.y = 2.1 + (−2.075) = 0.025 —— 旧枢轴足底 rest 基线（虎局部，即地面）；
    //   L.pawRest.y = V3 GLB 足骨 rest 高度（虎局部）。
    // 两者之差 err = L.pawRest.y − 0.025 是常量，逐帧被加进 IK 目标 → 可见足底恒被抬离 group 原点。
    // 旧枢轴自身的地面解算保证 nodeMinY ≈ groupY（g27 探针），故支撑相 dy≈0 时可见足底悬空量 = bs × err。
    // 母虎 bs=1 吃满 err，幼虎 bs≈0.48 只吃 0.48×err —— 正是"母虎悬空、幼虎贴地"的体型系数差异。
    L.soleErr = (L.old >= 0 && oldRest[L.old]) ? L.pawRest.y - oldRest[L.old].y : 0;
    if (!Number.isFinite(L.soleErr)) L.soleErr = 0;
  }
  // body geometry for terrain pitch / roll: paw spans and the pivot between shoulders and hips
  const gait = (() => {
    const fz = legs.filter(L => L.fore).map(L => L.pawRest.z), hz = legs.filter(L => !L.fore).map(L => L.pawRest.z), xs = legs.map(L => L.pawRest.x);
    const sh = legs.map(L => P(rest[L.a]));
    const avg = a => (a.length ? a.reduce((x, v) => x + v, 0) / a.length : 0);
    // 空腿表守卫：除零得 NaN 会顺着 bodyA 污染整只虎
    const foreZ = fz.length ? avg(fz) : 1.6, hindZ = hz.length ? avg(hz) : -1.6;
    const pivot = sh.length ? sh.reduce((a, v) => a.add(v), new THREE.Vector3()).multiplyScalar(1 / sh.length) : new THREE.Vector3(0, 2.1, 0);
    return { foreZ, hindZ, width: xs.length ? Math.max(...xs) - Math.min(...xs) : 1.7, pivot };
  })();

  let skinMesh = null; root.traverse(o => { if (o.isSkinnedMesh && o.material === coat) skinMesh = o; });
  // 头骨/headRest 缺失时不挂须与眼：buildWhiskers/buildEyes 内部 headBone.add，缺骨即抛
  const headBone = bones.head, headRest = HEAD_REST;
  const whiskers = (skinMesh && headBone && headRest) ? buildWhiskers(skinMesh.geometry, headBone, headRest) : null;
  const eyes = (skinMesh && headBone && headRest) ? buildEyes(skinMesh.geometry, headBone, headRest) : null;
  const tailRestQ = Array.from({ length: 8 }, (_, i) => restLocal[`tail${i}`] || new THREE.Quaternion());
  const oldTailRoot = tiger.userData.tailRoot, oldTail = tiger.userData.tailSegs || [];
  // Hanging tail: bends per bone about the local X axis (sagittal plane).
  const TAIL_HANG = [-0.28, -0.22, -0.14, -0.06, 0.04, 0.12, 0.2, 0.24];

  // ---- 延迟炸开的自愈守卫 ----
  // 用户现象：刚加载一切正常，跑一段时间后整只虎炸成碎片/细长柱/压扁贴地。
  // 成因：某一帧写入的坏值（NaN 注视目标、超长 dt 下的奇异 IK、旧关节 NaN）会成为下一帧的输入，
  //       误差逐帧累积且永不回弹——短时截图看不出，长时间必炸。
  // 对策：每帧末给每根受驱动骨骼体检；坏帧回滚到"最近一次通过体检"的局部变换，
  //       同一根连续失败则回滚 rest；一帧内多根同时坏 → 整只虎复位 rest 并清缓动状态。
  const guard = { heals: 0, hardHeals: 0, resets: 0, geoHeals: 0, bad: 0, geoT: 0 };
  const guardBones = names.map(n => bones[n]).filter(Boolean);
  const nameOf = new Map(); for (const n of names) if (bones[n]) nameOf.set(bones[n], n);
  const restLocalT = {}; for (const n of names) if (bones[n]) restLocalT[n] = { p: bones[n].position.clone(), q: bones[n].quaternion.clone(), s: bones[n].scale.clone() };
  const goodT = new Map(), failT = new Map();
  const DRIFT_MAX = 0.6 * TIGER_V3_K, REST_DRIFT_MAX = 1.8 * TIGER_V3_K;
  let geoSnap = null;
  if (skinMesh && skinMesh.geometry && skinMesh.geometry.attributes && skinMesh.geometry.attributes.position) geoSnap = Float32Array.from(skinMesh.geometry.attributes.position.array);

  function guardCheck(dt, inv, bodyA) {
    if (!GUARD_ON) return;
    root.updateMatrixWorld(true);
    let badCount = 0;
    for (const b of guardBones) {
      const nm = nameOf.get(b), e = b.matrixWorld.elements;
      let bad = false;
      for (let i = 0; i < 16; i++) if (!Number.isFinite(e[i])) { bad = true; break; }
      if (!bad) {
        const g = goodT.get(b);
        if (g) {
          // 坐标系修正二（GUARD_FIX2_ON）：漂移检查改用虎局部坐标系。
          // 旧代码用世界坐标比较：虎在世界中移动时所有骨骼世界坐标每帧都变，
          // 扑食等快速移动会让正常位移超过 DRIFT_MAX → 全骨骼误判漂移 → 连锁回滚 → 延迟炸开。
          // 虎局部坐标系已扣除虎的世界位移，只剩动画本身的骨骼运动，DRIFT_MAX 足够。
          let d;
          if (GUARD_FIX2_ON && g.tl) {
            tigerLocal(b, inv, _gm);
            d = Math.hypot(_gm.elements[12] - g.tl.x, _gm.elements[13] - g.tl.y, _gm.elements[14] - g.tl.z);
          } else if (GUARD_FIX_ON && g.wp) {
            d = Math.hypot(e[12] - g.wp.x, e[13] - g.wp.y, e[14] - g.wp.z);
          } else {
            d = Math.hypot(e[12] - g.p.x, e[13] - g.p.y, e[14] - g.p.z);
          }
          if (d > DRIFT_MAX) bad = true;
        }
      }
      if (!bad && rest[nm]) {
        tigerLocal(b, inv, _gm);
        // 坐标系修正二（GUARD_FIX2_ON）：rest 漂移检查计入 bodyA。
        // 旧代码只跟 rest 比较：bodyD/bodyA 的大位移（扑食时躯干前后移动）会让所有骨骼
        // 与 rest 的距离超过 REST_DRIFT_MAX → 全骨骼误判 → 整只虎复位 rest → 拉长/碎片。
        const ref = (GUARD_FIX2_ON && bodyA) ? _m.copy(bodyA).multiply(rest[nm]) : rest[nm];
        const r = ref.elements, d = Math.hypot(_gm.elements[12] - r[12], _gm.elements[13] - r[13], _gm.elements[14] - r[14]);
        if (d > REST_DRIFT_MAX) bad = true;
      }
      if (bad) {
        badCount++;
        const f = (failT.get(b) || 0) + 1; failT.set(b, f);
        const g = goodT.get(b);
        if (g && f < 3) { b.position.copy(g.p); b.quaternion.copy(g.q); b.scale.copy(g.s); guard.heals++; }
        else { const rt = restLocalT[nm]; if (rt) { b.position.copy(rt.p); b.quaternion.copy(rt.q); b.scale.copy(rt.s); } guard.hardHeals++; failT.set(b, 0); }
        b.updateMatrixWorld(true);
      } else {
        if (failT.get(b)) failT.set(b, 0);
        const tl = GUARD_FIX2_ON ? new THREE.Vector3().setFromMatrixPosition(tigerLocal(b, inv, _gm)) : null;
        goodT.set(b, { p: b.position.clone(), q: b.quaternion.clone(), s: b.scale.clone(), wp: GUARD_FIX_ON ? new THREE.Vector3(e[12], e[13], e[14]) : null, tl });
      }
    }
    guard.bad = badCount;
    if (badCount >= 3) {
      guard.resets++;
      for (const b of guardBones) { const rt = restLocalT[nameOf.get(b)]; if (rt) { b.position.copy(rt.p); b.quaternion.copy(rt.q); b.scale.copy(rt.s); } b.updateMatrixWorld(true); }
      goodT.clear(); failT.clear();
      state.pitch = 0; state.roll = 0; state.drop = 0; state.headYaw = 0; state.gaze.set(0, 0);
    }
    // 蒙皮顶点自身的延迟损坏：定期扫描，炸开即还原到构建时的干净几何
    if (skinMesh && geoSnap) {
      guard.geoT += dt || 0;
      if (guard.geoT > 1.5) {
        guard.geoT = 0;
        const arr = skinMesh.geometry.attributes.position.array;
        let bad = 0;
        for (let i = 0; i < arr.length; i += 97) if (!Number.isFinite(arr[i])) bad++;
        if (bad) { arr.set(geoSnap); skinMesh.geometry.attributes.position.needsUpdate = true; guard.geoHeals++; }
      }
    }
  }

  const state = { mood: 'relaxed', moodT: 0, look: 0, lookTarget: 0, lookT: 0, earT: [0, 0], earFlick: [0, 0], still: 0,
    // 眼：眨眼状态机 + 注视残差（回滚：EYE_ON=false 即整块失效）
    blinkPhase: 'idle', blinkV: 0, blinkT: 1.4, gaze: new THREE.Vector2(0, 0), headYaw: 0 };
  // guard 计数暴露给监工长跑验收：tiger.userData.tigerV3.guard 读数应为 0 或个位数
  // 验收遥测（headless 长跑直接读 tiger.userData.tigerV3.girdle）：
  //   scapDeg/hipDeg = 肩胛/髋腰带骨绕体轴的实际摆角（度，[L,R]），pelvisDeg = 骨盆摆胯角，
  //   pz/peakZ = 每腿落点前后归一量与其实测峰值（按 legs 顺序）。
  //   行走时应见正负交替、峰值≈GIRDLE.fore/hind 换算角（前 atan(.24)≈13.5°、后 atan(.17)≈9.7°），
  //   停下后归零 —— 即"肩胛在皮下前后滑动 + 后躯摆胯"的量化证据。
  const girdleTel = { scapDeg: [0, 0], hipDeg: [0, 0], pelvisDeg: 0, pz: [0, 0, 0, 0], peakZ: [0, 0, 0, 0], driven: 0, frames: 0 };
  // 头颈遥测（监工 180s 长跑直接读 tiger.userData.tigerV3.headTel 抓间歇坏帧）：
  // headFwd/headUp = head 骨解剖前/上（虎局部单位向量，由 HEAD_REST 核实：骨局部+Y=前、+Z=上）；
  // neckFwd/neckUp = neck1 解剖前/上（由 rest.neck1 核实）；earTipY = 双耳骨虎局部高度，
  // jawY = 下颌骨虎局部高度（耳应恒高于颌）；mood/headYaw/wantPitch/hqEuler = 驱动输入；
  // badFrames = 真翻覆/朝天坏帧累计（解剖轴判定，正常帧不增长），ring = 最近 8 帧坏帧计数快照，frames = 总帧数。
  const headTel = { headFwd: [0, 0, 1], headUp: [0, 1, 0], neckFwd: [0, 0, 1], neckUp: [0, 1, 0], earTipY: [0, 0], jawY: 0, mood: '', headYaw: 0, wantPitch: 0, hqEuler: [0, 0, 0], badFrames: 0, frames: 0, ring: [] };
  // 足底遥测（监工验收：tiger.userData.tigerV3.footTel）：
  // legs[i] = { id, sw, tgtY, soleY, err, clearW }：
  //   id     = 足骨名（如 fpaw.L）；sw = 步态摆动相 0..1（0=支撑）；
  //   tgtY   = 末端 IK 目标虎局部 Y（已剥基线误差）；soleY = 旧枢轴足底虎局部 Y（触地真值）；
  //   err    = 该腿 V3 足骨 rest 与旧枢轴足底 rest 的基线差（构建期量出，常量）；
  //   clearW = bs × tgtY，即足骨世界 Y 高出 group 原点（≈地面）的量，单位世界单位。
  // state/mood/drop/pitch/roll/bs/groupY = 当帧驱动输入与缓动状态；badFrames = 支撑足悬空/入地超限帧累计。
  const footTel = {
    legs: legs.map(L => ({ id: L.paw, sw: 0, tgtY: 0, soleY: 0, err: +(L.soleErr || 0).toFixed(4), clearW: 0 })),
    state: '', mood: '', drop: 0, pitch: 0, roll: 0, bs: 1, groupY: 0,
    badFrames: 0, frames: 0, ring: [],
  };
  const api = { pawSpan: gait.foreZ - gait.hindZ, eyes, updateFur(camera){ snow.value=tiger.userData.creekSnow??0; for(const update of furUpdates) update(camera); }, root, whiskers, bones, rest, state, hideOld, sideMap, faceMap, guard, girdle: girdleTel, headTel, footTel, setMood: m => { state.mood = m; state.moodT = 0; } };
  tiger.userData.tigerV3 = api;

  const drive = (dt, t) => {
    // 超长帧（切后台/GC）钳制：一帧 2s 的 dt 会把 IK 与缓动同时推到奇异点，之后永不回弹
    dt = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, DT_MAX) : 0;
    // 隐患A核对（本轮）：inv 必须在虎组变换定稿后现算。tiger.userData.update 先跑
    // motion/family（改虎组位置/朝向）再跑本 drive；此处先 updateWorldMatrix(true,false)
    // 把虎组最新世界矩阵定稿再求逆。guardCheck 与 setBoneTigerLocal 全程复用同一 inv，
    // 保证骨骼局部变换与虎组位移取自同一时刻，杜绝逐帧累积的坐标误差。
    tiger.updateWorldMatrix(true, false);
    const inv = tiger.matrixWorld.clone().invert();
    // 虎体型系数（监工分析第 3 条）：幼虎的缩小挂在虎组根节点上，经 matrixWorld 反映为世界缩放。
    // drop 上限/over 增益/pitch/roll 限幅按它缩放，小虎躯干振幅才不会相对体型过大；母虎 bs=1 不受影响。
    let bs = 1;
    if (GAIT_FIX_ON) {
      const te = tiger.matrixWorld.elements;
      bs = (Math.hypot(te[0], te[1], te[2]) + Math.hypot(te[4], te[5], te[6]) + Math.hypot(te[8], te[9], te[10])) / 3;
      if (!Number.isFinite(bs) || bs <= 1e-4) bs = 1;
      bs = THREE.MathUtils.clamp(bs, 0.25, 1.6);
    }
    // body: rigid delta of the old body group
    const body = tigerLocal(oldBody, inv) || OLD.body.clone(), bodyD = body.clone().multiply(OLD.body.clone().invert());
    // 极端变换检测：旧 body 缩放异常（扑食累积/动画错误）时回退 rest 并清累积状态，杜绝多次扑食后拉长
    if (GUARD_FIX_ON) {
      const be = bodyD.elements;
      const bCL = i => Math.hypot(be[i * 4], be[i * 4 + 1], be[i * 4 + 2]);
      const bSc = [bCL(0), bCL(1), bCL(2)].filter(v => Number.isFinite(v) && v > 1e-6);
      if (bSc.length) {
        const bMax = Math.max(...bSc), bMin = Math.min(...bSc);
        if (bMax > 1.7 || bMin < 0.5) {
          bodyD.copy(OLD.body);
          state.pitch = 0; state.roll = 0; state.drop = 0; state.headYaw = 0;
        }
      }
    }
    if (RIG_FIX_ON) {
      // 旧关节的非均匀缩放会被整只蒙皮继承 → 母虎拉成细长柱、幼虎压扁贴地。
      const bp = new THREE.Vector3(), bq = new THREE.Quaternion(), bs = new THREE.Vector3();
      bodyD.decompose(bp, bq, bs);
      if (GROW_FIX_ON) {
        // 隐患B修复（本轮，?tiger=nogrowfix 可回滚）：bodyD 只保留旋转+平移，缩放强制为 1。
        // 理由：蒙皮 rest 已是正确尺寸；旧 body 的缩放随扑食累积漂移时，躯干根骨骼放大
        // 而腿 IK 目标（pawRest+delta）不动 → 躯干拉长、腿显短（正是截图形态）。
        // 幼虎的缩小挂在虎组根节点上，tigerLocal 已扣除，不影响此处。
        bodyD.compose(bp, bq, new THREE.Vector3(1, 1, 1));
      } else {
        // 回滚路径：保留三轴均值的均匀缩放，丢弃各轴差异（姿态/步态不受影响）。
        let avg;
        if (SKIN_FIX_ON) {
          // 列长度求均匀缩放：旧 body 组的剪切/负缩放不再被 decompose 误读成单向拉伸
          const e = bodyD.elements;
          const colLen = i => Math.hypot(e[i * 4], e[i * 4 + 1], e[i * 4 + 2]);
          const lens = [colLen(0), colLen(1), colLen(2)].filter(v => Number.isFinite(v) && v > 1e-6);
          avg = lens.length ? lens.reduce((a, v) => a + v, 0) / lens.length : (Math.abs(bs.x) + Math.abs(bs.y) + Math.abs(bs.z)) / 3;
        } else avg = (Math.abs(bs.x) + Math.abs(bs.y) + Math.abs(bs.z)) / 3;
        const k = THREE.MathUtils.clamp(Number.isFinite(avg) && avg > 0 ? avg : 1, BONE_SCALE_MIN, BONE_SCALE_MAX);
        bodyD.compose(bp, bq, new THREE.Vector3(k, k, k));
      }
    }
    if (!Number.isFinite(bodyD.elements[12]) || !Number.isFinite(bodyD.elements[13]) || !Number.isFinite(bodyD.elements[14])) {
      bodyD.copy(OLD.body);
    }
    // ---- moods (from behaviour state) ----
    const ud = tiger.userData, walking = !!ud._walking && !ud._drinking;
    state.still = walking ? 0 : Math.min(600, state.still + dt);
    // mood ready 条件（监工指令 4）：恢复 _hunting——狩猎/接近时耳朵前压成 ready，不因 g45 只留 _greeting 而回退；_hunting 缺失时为安全无操作。
    const mood = (ud._greeting || ud._hunting) ? 'ready' : ud._companion ? 'relaxed' : (ud._mode === 'drink' || ud._drinking) ? 'calm' : walking ? 'relaxed' : (state.still > 6 ? 'irritated' : 'relaxed');
    if (mood !== state.mood) { state.mood = mood; state.moodT = 0; if (state.blinkPhase === 'idle') { state.blinkPhase = 'close'; state.blinkV = 0; } state.blinkT = 2.5 + Math.random() * 4.5; }
    state.moodT = Math.min(600, state.moodT + dt);
    // spine: small breathing / lateral flex with stride
    // ---- leg targets first. On uneven ground (stairs, a step edge) the body follows the paws like a real cat:
    //      pitch (front lower going down a stair), roll (toward the lower side), then lower the body for what is left.
    //      Legs are then clamped to their real length, so one side can never stretch. ----
    const winterWalk=walking ? ud.snowWalk || 0 : 0;
    const swing = ud.targetGait?.swing || [0, 0, 0, 0];
    const yawQ = new THREE.Quaternion().setFromRotationMatrix(bodyD);
    const plans = legs.map(L => {
      const i = L.old, oldNode = (i >= 0) ? oldLegs[i] : null;
      // 旧足节点世界矩阵现算：localToWorld 不触发 updateWorldMatrix，步态当帧改过足节点局部变换时
      // 会读到上一帧的世界矩阵，与当帧 inv（虎组新变换）错拍 → 足底目标滞后/错高。
      if (SOLE_FIX_ON && oldNode) oldNode.updateWorldMatrix(true, false);
      const oldPaw = (oldNode ? oldNode.localToWorld(_v2.copy(OLD.sole)) : _v2.copy(OLD.sole)).applyMatrix4(inv);
      // 旧脚掌矩阵一旦含 NaN，会顺着 IK 把整条腿骨骼污染成碎片：退回 rest 脚位
      if (!Number.isFinite(oldPaw.x) || !Number.isFinite(oldPaw.y) || !Number.isFinite(oldPaw.z)) oldPaw.copy(OLD.sole).applyMatrix4(inv);
      // 旧枢轴足底虎局部 Y（触地真值，遥测用）——必须在 sub(base) 之前取
      const soleY = oldPaw.y;
      // 旧脚位缺失（LEG_SIDE 未匹配到，i=-1）时退回静止落点：绝不让 undefined 进 Vector3.sub
      const base = (i >= 0 && oldRest[i]) ? oldRest[i] : null;
      const target = base ? L.pawRest.clone().add(oldPaw.sub(base)) : L.pawRest.clone();
      // ---- 足底 rest 基线误差剥离（SOLE_FIX_ON，?tiger=nosolefix 回滚）----
      // 原式 target.y = L.pawRest.y + (oldPaw.y − oldRest.y) 混用两条 rest 基线：
      //   oldRest.y = 2.1 + (−2.075) = 0.025（旧枢轴足底 rest，虎局部地面）；
      //   L.pawRest.y = V3 GLB 足骨 rest 高度。
      // 差 err = L.pawRest.y − 0.025 是常量，逐帧加进 IK 目标 → 可见足底恒悬空 bs×err。
      // 剥离后 target.y ≡ oldPaw.y：可见足底 Y 严格跟随旧枢轴足底（tiger.js 已解到地面/坡面），
      // 支撑相触地、抬脚相可离地、扑击腾空、落地贴地、坡面跟随。err 为虎局部常量，
      // 世界悬空量 = bs×err，天然按体型缩放（母虎 bs=1 吃满，幼虎 bs≈0.48 同比例）。
      if (SOLE_FIX_ON) target.y -= L.soleErr;
      const sw = THREE.MathUtils.clamp(swing[i] || 0, 0, 1);
      const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (L.fore ? 1.0 : 0.55) * sw*(1-.38*winterWalk));
      const cOff = L.cRest.clone().sub(L.pawRest).applyQuaternion(tilt).applyQuaternion(yawQ);
      return { L, target, sw, cOff, dy: target.y - L.pawRest.y, soleY };
    });
    // stance paws carry the ground height; a swinging paw is lifted on purpose and should not tilt the body
    const groundY = (f) => { let s = 0, w = 0; for (const p of plans) if (f(p.L)) { const k = 1 - 0.85 * p.sw; s += p.dy * k; w += k; } return w ? s / w : 0; };
    const foreY = groundY(L => L.fore), hindY = groundY(L => !L.fore), posY = groundY(L => L.pawRest.x > 0), negY = groundY(L => L.pawRest.x < 0);
    const bodyLen = Math.max(0.5, gait.foreZ - gait.hindZ), bodyWid = Math.max(0.3, gait.width);
    // 俯仰/侧倾限幅与增益按虎体型缩放（监工要求）：幼虎 bs≈0.48，姿态振幅相对体型不再过大
    const pitchCap = 0.42 * bs, rollCap = 0.22 * bs, rollGain = 0.6 * bs;
    const pitchWant = THREE.MathUtils.clamp(Math.atan2(hindY - foreY, bodyLen), -pitchCap, pitchCap);
    const rollWant = THREE.MathUtils.clamp(Math.atan2(posY - negY, bodyWid) * rollGain, -rollCap, rollCap);
    // 缓动放慢（监工要求：时间常数至少翻倍）：dt*8 → dt*4，躯干不再随步态逐拍俯仰振荡
    const ease = Math.min(1, (dt || 1) * (GAIT_FIX_ON ? 4 : 8));
    state.pitch = (state.pitch ?? 0) + (pitchWant - (state.pitch ?? 0)) * ease;
    state.roll = (state.roll ?? 0) + (rollWant - (state.roll ?? 0)) * ease;
    if (!Number.isFinite(state.pitch)) state.pitch = 0;
    if (!Number.isFinite(state.roll)) state.roll = 0;
    const pivot = gait.pivot.clone().applyMatrix4(bodyD);
    const tiltM = new THREE.Matrix4().makeTranslation(pivot.x, pivot.y, pivot.z)
      .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(state.pitch, 0, state.roll, 'XZY')))
      .multiply(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z));
    // also sink the whole body by the average ground drop under it (both sides of a step), before checking reach
    const avgDrop = Math.max(0, -Math.min(0, (foreY + hindY) / 2)) * 0.5;
    const over = Math.max(0, ...plans.map(p => {
      const S0 = P(rest[p.L.a]).applyMatrix4(bodyD).applyMatrix4(tiltM); S0.y -= avgDrop;
      return S0.distanceTo(p.target.clone().add(p.cOff)) - 0.97 * (p.L.L1 + p.L.L2);
    }));
    // over 低通（监工要求）：步态周期内的高频分量（每步脚掌可达性波动）不得传入躯干。
    // 时间常数约 0.4s，远慢于步频；地形跟随由 avgDrop 直通承担，不受此低通影响。
    let overUse = over;
    if (GAIT_FIX_ON) {
      state.overSm = (state.overSm ?? 0) + (over - (state.overSm ?? 0)) * Math.min(1, dt * 2.5);
      if (!Number.isFinite(state.overSm)) state.overSm = 0;
      overUse = state.overSm;
    }
    // drop 上限与 over 增益按虎体型缩放（监工分析第 3 条）：幼虎 bs≈0.48，垂直振幅相对体型不再过大
    const want = THREE.MathUtils.clamp(avgDrop + overUse * 0.8 * bs, 0, 0.6 * TIGER_V3_K * bs);
    // 缓动放慢（监工要求：时间常数至少翻倍）：dt*10 → dt*5
    state.drop = (state.drop ?? 0) + (want - (state.drop ?? 0)) * Math.min(1, (dt || 1) * (GAIT_FIX_ON ? 5 : 10));
    if (!Number.isFinite(state.drop)) state.drop = 0;
    const adj = new THREE.Matrix4().makeTranslation(0, -state.drop, 0).multiply(tiltM);
    const bodyA = adj.clone().multiply(bodyD);
    // 体轴单位向量（虎局部）：骨盆摆胯与肩胛/髋滑移共用同一份，避免两处各算一遍导致轴向不一致
    const fwdAxis = new THREE.Vector3(0, 0, 1).transformDirection(bodyA);
    const upAxis = new THREE.Vector3(0, 1, 0).transformDirection(bodyA);
    const gDown = new THREE.Vector3(0, -1, 0);   // 腰带下沉方向（肩胛前伸时肩背略沉）
    if (bones.root) setBoneTigerLocal(bones.root, inv, bodyA.clone().multiply(rest.root));
    const phase = ud.targetGait?.phase ?? 0;
    const flex = walking ? 0.05 * Math.sin(phase * Math.PI * 2) : 0;
    if (bones.spine && bones.chest && restLocal.spine && restLocal.chest) {
      bones.spine.quaternion.copy(restLocal.spine).multiply(_q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), flex));
      bones.chest.quaternion.copy(restLocal.chest).multiply(_q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -flex * 0.6));
    }
    // 骨盆摆胯：猫科行走时后躯随对侧后肢左右拧转，胯部皮肤因此跟着走。
    // 改走虎局部坐标系：绕"体轴 upAxis"、过骨盆原点拧转，再交给 setBoneTigerLocal。
    // 旧写法直接改骨骼局部四元数——局部 Y 轴朝向由骨骼自身决定（猜错就变成 roll/俯仰而非摆胯），
    // 且绕开了 NaN 守卫与均匀缩放钳制。swayEnv 包络让停下时摆胯平滑淡出而不是硬切回 rest。
    if (SCAP_ON && bones.pelvis && rest.pelvis) {
      const envWant = walking ? 1 : 0;
      const envNow = (state.swayEnv ?? 0) + (envWant - (state.swayEnv ?? 0)) * Math.min(1, (dt || 0) * 3);
      state.swayEnv = Number.isFinite(envNow) ? envNow : 0;
      const hipSway = GIRDLE.pelvis * Math.sin(phase * Math.PI * 2) * state.swayEnv;
      girdleTel.pelvisDeg = Number.isFinite(hipSway) ? hipSway * 180 / Math.PI : 0;
      const pm = bodyA.clone().multiply(rest.pelvis);
      if (Number.isFinite(hipSway) && Math.abs(hipSway) > 1e-5) {
        const pp = P(pm);
        const swayM = new THREE.Matrix4().makeTranslation(pp.x, pp.y, pp.z)
          .multiply(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromAxisAngle(upAxis, hipSway)))
          .multiply(new THREE.Matrix4().makeTranslation(-pp.x, -pp.y, -pp.z));
        pm.premultiply(swayM);
      }
      setBoneTigerLocal(bones.pelvis, inv, pm);
    }
    bones.root?.updateMatrixWorld(true);
    // ---- head & neck follow old head (+ idle look-around) ----
    const headNow = (oldHead ? tigerLocal(oldHead, inv) : null) || HEAD_REST.clone();
    const headD = headNow.clone().multiply(OLD.head.clone().invert());
    // strip the old head's scale out of the delta
    const hp = new THREE.Vector3(), hq = new THREE.Quaternion(), hs = new THREE.Vector3();
    // 旧头关节矩阵一旦含 NaN，会顺着 headM 灌进头骨与颈骨：头身糊成一团、脸成黑白糊块的成因
    const hsrc = (Number.isFinite(headNow.elements[12]) && Number.isFinite(headNow.elements[13]) && Number.isFinite(headNow.elements[14])) ? headNow : HEAD_REST;
    // 头颈坐标系修复（HEAD_FIX_ON，?tiger=noheadfix 回滚）：头增量改在躯干坐标系里求。
    // 根因：旧 headM 只含 adj（drop+地形倾斜），而 neck/root 用 bodyA=adj·bodyD；旧躯干一旦带旋转
    // （接近转向/问候俯仰/卧息沉降/驻足重心转移），颈随躯干转、头不随 → 头相对躯干翻覆、脖子拧。
    // headRelD = body⁻¹·headNow·OLD.head⁻¹·OLD.body：剥离躯干旋转后的"头相对躯干"增量，
    // 与 neck/root 共用 bodyA 基 → 各状态头骨朝向恒与躯干一致，且无双重计数。
    if (HEAD_FIX_ON) headD.copy(body.clone().invert().multiply(hsrc).multiply(OLD.head.clone().invert()).multiply(OLD.body));
    else headD.copy(hsrc).multiply(OLD.head.clone().invert());
    headD.decompose(hp, hq, hs);
    if (RIG_FIX_ON) {
      if (!Number.isFinite(hp.x) || !Number.isFinite(hp.y) || !Number.isFinite(hp.z)) hp.set(0, 0, 0);
      if (!Number.isFinite(hq.x) || !Number.isFinite(hq.y) || !Number.isFinite(hq.z) || !Number.isFinite(hq.w)) hq.identity();
      const hlen = i => Math.hypot(headD.elements[i * 4], headD.elements[i * 4 + 1], headD.elements[i * 4 + 2]);
      const hlens = [hlen(0), hlen(1), hlen(2)].filter(v => Number.isFinite(v) && v > 1e-6);
      const havg = hlens.length ? hlens.reduce((a, v) => a + v, 0) / hlens.length : (Math.abs(hs.x) + Math.abs(hs.y) + Math.abs(hs.z)) / 3;
      const hk = THREE.MathUtils.clamp(Number.isFinite(havg) && havg > 0 ? havg : 1, BONE_SCALE_MIN, BONE_SCALE_MAX);
      hs.set(hk, hk, hk);
    }
    if (!walking && state.still > 1.5 && !ud._drinking) {
      state.lookT -= dt; if (state.lookT <= 0) { state.lookTarget = (Math.random() * 2 - 1) * 0.55; state.lookT = 2 + Math.random() * 3; }
    } else state.lookTarget = 0;
    state.look += (state.lookTarget - state.look) * Math.min(1, dt * 2.2);
    const headRestPos = P(HEAD_REST);
    // ---- 注视目标：tiger.userData.lookAt / gazeTarget（玩家、飞鸟）优先；
    //      无目标时退化为 idle 张望 + 缓慢漂移。头只转七成，余下三成留给眼球。----
    const gazeSrc = (ud.lookAt && ud.lookAt.isVector3) ? ud.lookAt : ((ud.gazeTarget && ud.gazeTarget.isVector3) ? ud.gazeTarget : null);
    let wantYaw = state.look, wantPitch = 0.02 * Math.sin(t * 0.41), gDist = Infinity;
    if (gazeSrc) {
      const lp = gazeSrc.clone().applyMatrix4(inv).sub(headRestPos.clone().applyMatrix4(bodyA));
      gDist = lp.length();
      if (gDist > 1e-3) {
        lp.applyQuaternion(yawQ.clone().invert());
        wantYaw = THREE.MathUtils.clamp(Math.atan2(lp.x, lp.z), -0.95, 0.95);
        wantPitch = THREE.MathUtils.clamp(Math.atan2(lp.y, Math.hypot(lp.x, lp.z)), -0.42, 0.42);
      }
    }
    const headYawWant = Number.isFinite(wantYaw) ? wantYaw * 0.7 : 0;   // 头七成
    state.headYaw += (headYawWant - state.headYaw) * Math.min(1, dt * 3.2);
    // 注视目标（玩家/飞鸟）可能带 NaN：一旦污染 state.headYaw，之后每帧都歪，头永远糊在肩上
    if (!Number.isFinite(state.headYaw)) state.headYaw = 0;
    const look = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), state.headYaw);
    // 注视俯仰真正生效（HEAD_FIX_ON）：wantPitch 此前只进眼球 uGaze，头从不俯仰（监工核对项）。
    // 缓动 + 限幅 ±0.32rad（≈18°）绕头局部 X 轴：可微低觅食、可微抬张望，下巴绝不对天。
    let headPitchQ = null;
    if (HEAD_FIX_ON) {
      const pitchWant = THREE.MathUtils.clamp(Number.isFinite(wantPitch) ? wantPitch : 0, -0.32, 0.32);
      state.headPitch = (state.headPitch ?? 0) + (pitchWant - (state.headPitch ?? 0)) * Math.min(1, dt * 3.2);
      if (!Number.isFinite(state.headPitch)) state.headPitch = 0;
      // 俯仰符号核实（监工指令 3）：head 骨解剖横轴=骨局部+X→虎局部-X，俯仰在虎 rest 系施加。
      // 目标在上(wantPitch>0)需绕虎-X 正转=抬头；原 (1,0,0) 正转=低头，与眼球 uGaze(上) 相反，故取解剖横轴 (-1,0,0)。
      headPitchQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-1, 0, 0), state.headPitch);
    }
    let headM;
    if (HEAD_FIX_ON) {
      // 头骨 = bodyA · headRelD · HEAD_REST（位置），朝向 = bodyA·hq·look·pitch·HEAD_REST。
      // 与 neck/root 同一 bodyA 基：躯干转头随转、躯干伏头随伏，头骨朝向恒与躯干一致。
      const headRelM = new THREE.Matrix4().compose(hp, hq, new THREE.Vector3(1, 1, 1));
      const hPos = headRestPos.clone().applyMatrix4(headRelM).applyMatrix4(bodyA);
      const qHead = new THREE.Quaternion().setFromRotationMatrix(bodyA).multiply(hq)
        .multiply(headPitchQ ? look.clone().multiply(headPitchQ) : look.clone())
        .multiply(new THREE.Quaternion().setFromRotationMatrix(HEAD_REST));
      headM = new THREE.Matrix4().compose(hPos, qHead, new THREE.Vector3(1, 1, 1));
      // 翻头守卫（解剖轴，监工指令 1）：head 骨解剖上=headUpAxis、解剖前=headFwdAxis（由 HEAD_REST 核实）。
      // 正常姿态 hUp.y≈1、hFwd.y≈0，不得触发；只有真翻覆（hUp.y<0.2，含 180°）或朝天（hFwd.y>0.85）才计数并退回。
      const hUp = headUpAxis.clone().transformDirection(headM);
      const hFwd = headFwdAxis.clone().transformDirection(headM);
      if (!Number.isFinite(hUp.y) || hUp.y < 0.2 || hFwd.y > 0.85) {
        headTel.badFrames++;
        headM = bodyA.clone().multiply(HEAD_REST);
      }
    } else {
      headM = adj.clone().multiply(new THREE.Matrix4().compose(headRestPos.clone().applyQuaternion(hq).add(hp), hq.clone().multiply(look).multiply(new THREE.Quaternion().setFromRotationMatrix(HEAD_REST)), new THREE.Vector3(1, 1, 1)));
    }
    const headPos = P(headM);
    const n0 = P(tigerLocal(bones.neck0, inv) || rest.neck0);
    const mid = n0.clone().lerp(headPos, 0.5); mid.y += 0.06 * TIGER_V3_K;
    if (bones.neck0 && bones.neck1 && rest.neck0 && rest.neck1) {
      setBoneTigerLocal(bones.neck0, inv, aimMatrix(bodyA.clone().multiply(rest.neck0), n0, mid));
      setBoneTigerLocal(bones.neck1, inv, aimMatrix(bodyA.clone().multiply(rest.neck1), P(tigerLocal(bones.neck1, inv) || rest.neck1), headPos));
    }
    if (bones.head) setBoneTigerLocal(bones.head, inv, headM);
    // jaw: drinking laps
    const jawA = ud.drinkDetail?.active ? Math.max(0, ud.drinkDetail.jawAngle || 0) * 1.4 : 0;
    if (bones.jaw && restLocal.jaw) { bones.jaw.quaternion.copy(restLocal.jaw).multiply(_q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), jawA)); bones.jaw.updateMatrixWorld(true); }
    // ears: occasional flicks, flattened back a little when irritated
    for (const [i, s] of [[0, 'L'], [1, 'R']]) {
      state.earT[i] -= dt; if (state.earT[i] <= 0) { state.earFlick[i] = 1; state.earT[i] = 2.5 + Math.random() * 5; }
      state.earFlick[i] = Math.max(0, state.earFlick[i] - dt * 5);
      const back = state.mood === 'irritated' ? 0.35 : state.mood === 'ready' ? -0.15 : 0;
      const e = bones[`ear.${s}`], er = restLocal[`ear.${s}`]; if (!e || !er) continue;
      e.quaternion.copy(er).multiply(_q.setFromEuler(new THREE.Euler(back + 0.5 * Math.sin(state.earFlick[i] * Math.PI * 3) * state.earFlick[i], 0, 0)));
      e.updateMatrixWorld(true);
    }
    // ---- 头颈遥测（HEAD_FIX_ON）：监工 180s 长跑直接读 tiger.userData.tigerV3.headTel 抓间歇坏帧 ----
    // 字段语义（监工指令 2）：headFwd/headUp = head 骨解剖前/上（虎局部单位向量）；neckFwd/neckUp = neck1 解剖前/上。
    if (HEAD_FIX_ON) {
      headTel.frames++;
      const hFwdT = headFwdAxis.clone().transformDirection(headM);
      const hUpT = headUpAxis.clone().transformDirection(headM);
      headTel.headFwd = [+hFwdT.x.toFixed(3), +hFwdT.y.toFixed(3), +hFwdT.z.toFixed(3)];
      headTel.headUp = [+hUpT.x.toFixed(3), +hUpT.y.toFixed(3), +hUpT.z.toFixed(3)];
      const nb = bones.neck1;
      if (nb) {
        const nM = tigerLocal(nb, inv, new THREE.Matrix4());
        if (nM) {
          const nF = neckFwdAxis.clone().transformDirection(nM), nU = neckUpAxis.clone().transformDirection(nM);
          headTel.neckFwd = [+nF.x.toFixed(3), +nF.y.toFixed(3), +nF.z.toFixed(3)];
          headTel.neckUp = [+nU.x.toFixed(3), +nU.y.toFixed(3), +nU.z.toFixed(3)];
        }
      }
      for (const [i, s] of [[0, 'L'], [1, 'R']]) {
        const eb = bones[`ear.${s}`];
        if (eb) { const eM = tigerLocal(eb, inv, new THREE.Matrix4()); if (eM) headTel.earTipY[i] = +eM.elements[13].toFixed(3); }
      }
      const jb = bones.jaw;
      if (jb) { const jM = tigerLocal(jb, inv, new THREE.Matrix4()); if (jM) headTel.jawY = +jM.elements[13].toFixed(3); }
      headTel.mood = state.mood;
      headTel.headYaw = +state.headYaw.toFixed(3);
      headTel.wantPitch = +(Number.isFinite(wantPitch) ? wantPitch : 0).toFixed(3);
      const hE = new THREE.Euler().setFromQuaternion(hq);
      headTel.hqEuler = [+hE.x.toFixed(3), +hE.y.toFixed(3), +hE.z.toFixed(3)];
      headTel.ring.push(headTel.badFrames); if (headTel.ring.length > 8) headTel.ring.shift();
    }
    // ---- 眼睛：眨眼状态机 + 主动注视（头没转完的那三成由眼球补上）----
    if (EYE_ON && eyes && eyes.userData && eyes.userData.uniforms) {
      const eu = eyes.userData.uniforms;
      if (state.blinkPhase === 'idle') {
        state.blinkT -= dt;
        if (state.blinkT <= 0 || (gDist < 2.6 && !state.wasNear)) { state.blinkPhase = 'close'; state.blinkV = 0; }   // 靠近时强制一次
      } else if (state.blinkPhase === 'close') {
        state.blinkV = Math.min(1, state.blinkV + dt / 0.09);                                     // 闭合 0.09s
        if (state.blinkV >= 1) state.blinkPhase = 'open';
      } else {
        state.blinkV = Math.max(0, state.blinkV - dt / 0.07);                                     // 张开 0.07s
        if (state.blinkV <= 0) { state.blinkPhase = 'idle'; state.blinkT = 2.5 + Math.random() * 4.5; }
      }
      state.wasNear = gDist < 2.6;
      const bv = state.blinkV;
      eu.uBlink.value = state.blinkPhase === 'close' ? bv * bv : 1 - (1 - bv) * (1 - bv);         // 非对称缓动
      // 残差 → uGaze：60ms 快速 saccade + 微 tremor，限幅 0.22
      const gx = THREE.MathUtils.clamp((wantYaw - state.headYaw) * 0.42, -0.22, 0.22);
      const gy = THREE.MathUtils.clamp(wantPitch * 0.34, -0.22, 0.22);
      const k = Math.min(1, (dt || 0) / 0.06);
      state.gaze.x += ((Number.isFinite(gx) ? gx : 0) - state.gaze.x) * k;
      state.gaze.y += ((Number.isFinite(gy) ? gy : 0) - state.gaze.y) * k;
      if (!Number.isFinite(state.gaze.x)) state.gaze.x = 0;
      if (!Number.isFinite(state.gaze.y)) state.gaze.y = 0;
      const trem = 0.0045 * Math.sin(t * 21.3) + 0.003 * Math.sin(t * 37.9);
      eu.uGaze.value.set(state.gaze.x + trem, state.gaze.y + trem * 0.6);
    }
    // ---- girdles: 肩胛/髋才是四肢的"第一关节"。落点相对静止位的前后量 pz 驱动它们，
    //      肩背与胯下的蒙皮随之滑移，不再被上臂/大腿硬拉出糖果纸褶皱。----
    const girdleLen = Math.max(.4, gait.foreZ - gait.hindZ);
    const pkCap = Math.max(0.3, 0.45 * girdleLen);   // 峰值上限：单帧异常摆幅不得长期压低 pz
    girdleTel.driven = 0; girdleTel.frames++;
    for (const { L, target } of plans) {
      // ① pz 归一分母改用"实测前后摆幅峰值"。体长≈3.3 而落点前后摆幅只有 0.2~0.6，
      //    用体长归一时 pz 永远停在 0.1 量级 → 肩胛只转 1°，皮下纹丝不动（本轮根因）。
      //    峰值快升慢降：走→跑一个周期内跟上，停下后缓慢回落；idle 时 dz≈0 故 pz≈0，不会空转。
      const dz = target.z - L.pawRest.z;
      const adz = Math.abs(Number.isFinite(dz) ? dz : 0);
      const pk = Number.isFinite(L.peakZ) ? L.peakZ : GIRDLE.peakFloor;
      L.peakZ = THREE.MathUtils.clamp(Math.max(adz, pk * Math.exp(-(dt || 0) * GIRDLE.peakDecay)), GIRDLE.peakFloor, pkCap);
      const pz = THREE.MathUtils.clamp(Number.isFinite(L.peakZ) && L.peakZ > 1e-6 ? dz / L.peakZ : 0, -1, 1);
      L.pz = pz;
      L.gShift = null; L.gTip = null;
      const li = L.idx | 0;
      if (li >= 0 && li < girdleTel.pz.length) { girdleTel.pz[li] = pz; girdleTel.peakZ[li] = L.peakZ; }
      if (!SCAP_ON) continue;
      const g = bones[L.g], gr = rest[L.g];
      if (!g || !gr) {
        // 缺腰带骨兜底：第一关节根仍沿体轴微移 GIRDLE.shoulder*pz，避免上臂/大腿根与躯干脱开露白缝
        if (Number.isFinite(pz) && Math.abs(pz) > 1e-4) L.gShift = fwdAxis.clone().multiplyScalar(L.L0 * GIRDLE.shoulder * pz);
        continue;
      }
      const restM = bodyA.clone().multiply(gr);
      const dir0 = new THREE.Vector3(0, 1, 0).transformDirection(restM);   // 骨骼轴向自适应，不猜轴
      const sc = P(gr).applyMatrix4(bodyA);
      const amp = (L.fore ? THREE.MathUtils.lerp(GIRDLE.fore,.27,winterWalk) : GIRDLE.hind) * pz;               // 前肢同向、后肢反向
      const tip = sc.clone()
        .addScaledVector(dir0, L.L0)
        .addScaledVector(fwdAxis, L.L0 * amp)
        .addScaledVector(gDown, L.L0 * GIRDLE.sink * Math.abs(pz)+winterWalk*(L.fore?.12:.07)*(1-swing[L.old]));
      // ② 驱动端点相对"中性端点(sc+dir0*L0)"的纯位移量：上臂/大腿根叠上它，
      //    就严格跟着肩胛/髋末端走（不露白缝），且每帧从 rest 重新起算、不累积。
      L.gShift = tip.clone().sub(sc).addScaledVector(dir0, -L.L0);
      L.gTip = tip;
      if (Number.isFinite(amp)) {
        const deg = amp * 180 / Math.PI, side = (L.s === 'L') ? 0 : 1;
        if (L.fore) girdleTel.scapDeg[side] = deg; else girdleTel.hipDeg[side] = deg;
        girdleTel.driven++;
      }
      setBoneTigerLocal(g, inv, aimMatrix(restM, sc, tip));
    }
    // ---- legs: IK onto the old paws' motion, never longer than the real leg ----
    for (const { L, target, sw, cOff } of plans) {
      if (!bones[L.a] || !bones[L.b] || !bones[L.c] || !bones[L.paw]) continue;
      // 上臂/大腿根锚在"躯干带动的 rest 位置"上，再叠加肩胛/髋驱动端的位移量。
      // 旧写法读上一帧骨骼位置再累加偏移＝逐帧积分：偏移只要有残差，肩/胯就会缓慢漂离躯干，
      // 长跑（2min/8min）后腿根与肩背脱开、露出白缝。锚定后每帧都从 rest 重新起算，零漂移。
      const S = P(rest[L.a]).applyMatrix4(bodyA);
      if (SCAP_ON && L.gShift) S.add(L.gShift);
      // 隐患C修复（本轮，?tiger=nogrowfix 可回滚）：IK 目标相对肩点钳制。
      // 旧骨骼一旦拉伸，target 无限外移，腿骨被拉向不可达点 → 腿变短截/身体拉长。
      // 上限与 over 计算一致取 0.97*(L1+L2)，直接落到 target 本身。
      if (GROW_FIX_ON && !winterWalk) {
        const maxReach = 0.97 * (L.L1 + L.L2);
        const toT = target.clone().sub(S);
        const dT = toT.length();
        if (Number.isFinite(dT) && dT > maxReach) target.copy(S).addScaledVector(toT, maxReach / dT);
      }
      let cPos = target.clone().add(cOff);
      const reach = 0.985 * (L.L1 + L.L2), dist = cPos.distanceTo(S);
      if (dist > reach) { const pull = cPos.clone().sub(S).multiplyScalar(reach / dist).add(S).sub(cPos); cPos.add(pull); target.add(pull); }
      const pole = new THREE.Vector3(0, 0, L.fore ? -1 : 1).applyQuaternion(yawQ);
      const E = solveTwoBone(S, cPos, L.L1, L.L2, pole, new THREE.Vector3());
      setBoneTigerLocal(bones[L.a], inv, aimMatrix(bodyA.clone().multiply(rest[L.a]), S, E));
      setBoneTigerLocal(bones[L.b], inv, aimMatrix(bodyA.clone().multiply(rest[L.b]), E, cPos));
      setBoneTigerLocal(bones[L.c], inv, aimMatrix(bodyA.clone().multiply(rest[L.c]), cPos, target));
      const curl = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (L.fore ? 0.9 : 0.6) * sw);
      setBoneTigerLocal(bones[L.paw], inv, new THREE.Matrix4().compose(target, yawQ.clone().multiply(curl).multiply(new THREE.Quaternion().setFromRotationMatrix(rest[L.paw])), new THREE.Vector3(1, 1, 1)));
    }
    // ---- tail: hang + old tail motion + mood ----
    const m = state.mood, mt = state.moodT;
    for (let i = 0; i < 8; i++) {
      const u = i / 7, b = bones[`tail${i}`];
      if (!b) continue;
      let bend = TAIL_HANG[i], sway = 0, lift = 0;
      const old = oldTail[i];
      if (old) { const oz = old.rotation.z - (old.userData.baseRot?.z || 0), oy = old.rotation.y - (old.userData.baseRot?.y || 0); if (Number.isFinite(oz)) sway += oz; if (Number.isFinite(oy)) sway += oy; }
      if (i === 0 && oldTailRoot && Number.isFinite(oldTailRoot.rotation.z)) sway += oldTailRoot.rotation.z * 0.5;
      if (m === 'relaxed') sway += 0.10 * Math.sin(t * 1.6 - u * 2.2) * (0.3 + u);
      else if (m === 'calm') sway += 0.05 * Math.sin(t * 1.1 - u * 2) * u;
      else if (m === 'irritated') { // horizontal whip left-right
        lift = i < 4 ? 0.22 : 0; sway += 0.32 * Math.sin(t * 6.5 - u * 3.2) * (0.25 + u);
      } else if (m === 'ready') { // horizontal, only the end twitching
        lift = i < 4 ? 0.24 : 0.05; sway += (u > 0.7 ? 0.25 * Math.sin(t * 18) * (u - 0.7) / 0.3 : 0);
      }
      if (winterWalk && m==="relaxed"){
        const wave=Math.sin(phase*2*Math.PI-2.4*u);
        sway=THREE.MathUtils.lerp(sway,.063*wave*(.35+u),winterWalk);
        bend+=winterWalk*.034*u*Math.cos(phase*2*Math.PI-3*u);
      }
      if (!Number.isFinite(sway)) sway = 0;
      b.quaternion.copy(tailRestQ[i]).multiply(_q.setFromEuler(new THREE.Euler(bend + lift, 0, sway)));
    }
    bones.tail0?.updateMatrixWorld(true);
    // ---- 足底遥测（SOLE_FIX_ON / FOOT_TEL_ON，?tiger=nofoottel 回滚）----
    // 监工 180s 长跑直接读 tiger.userData.tigerV3.footTel：
    //   支撑相（sw<0.3）legs[i].clearW 应≈0（足骨世界 Y 贴 group 原点/地面）；
    //   抬脚相 clearW>0 属正常步态；扑击弧线 clearW 整体升高、落地回落≈0；
    //   badFrames 持续增长即仍有悬空/入地，需带证据打回。
    if (FOOT_TEL_ON) {
      footTel.frames++;
      footTel.state = walking ? 'walk' : ud._drinking ? 'drink' : ud._greeting ? 'greet' : ud._hunting ? 'hunt' : ud._companion ? 'comp' : 'idle';
      footTel.mood = state.mood;
      footTel.drop = +state.drop.toFixed(4);
      footTel.pitch = +state.pitch.toFixed(4);
      footTel.roll = +(state.roll || 0).toFixed(4);
      footTel.bs = +bs.toFixed(4);
      footTel.groupY = +tiger.matrixWorld.elements[13].toFixed(4);
      let bad = 0;
      for (let li = 0; li < plans.length && li < footTel.legs.length; li++) {
        const p = plans[li], ft = footTel.legs[li];
        ft.sw = +p.sw.toFixed(3);
        ft.tgtY = +p.target.y.toFixed(4);
        ft.soleY = +p.soleY.toFixed(4);
        ft.clearW = +(bs * p.target.y).toFixed(4);
        // 坏帧判定：支撑相（sw<0.3）且足骨世界 Y 高出地面 >0.18（悬空）或低于 −0.10（入地）
        if (p.sw < 0.3 && (bs * p.target.y > 0.18 || bs * p.target.y < -0.10)) bad++;
      }
      if (bad) footTel.badFrames++;
      footTel.ring.push(bad); if (footTel.ring.length > 8) footTel.ring.shift();
    }
    // 每帧末体检：坏帧当场回滚，绝不让它成为下一帧的输入（延迟炸开的唯一入口）
    guardCheck(dt, inv, bodyA);
  };
  const prev = tiger.userData.update;
  tiger.userData.update = function (dt, t, runtime) {
    prev?.call(this, dt, t, runtime);
    hideOld(true);
    try {
      drive(dt || 0, t || 0);
    } catch (err) {
      // 单帧驱动异常不得升级为 pageerror 中断整只虎：复位易发散状态，下一帧继续
      state.pitch = 0; state.roll = 0; state.drop = 0;
      if (!tiger.userData._skinErrWarned) { tiger.userData._skinErrWarned = true; console.warn('[tiger-v3] drive frame skipped:', err); }
    }
  };
  api.drive = drive;
  api.detach = () => { tiger.userData.update = prev; };
  drive(0, 0);
  return api;
}
function isUnder(o, root) { for (let p = o; p; p = p.parent) if (p === root) return true; return false; }
export function revertTigerV3(tiger) {
  const api = tiger.userData.tigerV3; if (!api) return;
  api.root.removeFromParent(); api.hideOld(false); api.detach(); delete tiger.userData.tigerV3; delete tiger.userData.tigerV3Pending;
}
