// 视角预设：每个机位都保持屏风画的"平远"构图
import * as THREE from "../assets/vendor/three/three.module.js";

export class CameraDirector {
  constructor(camera, controls) {
    this.camera = camera;
    this.controls = controls;
    this.preset = "panorama";
    this._blend = 0;
    this._from = new THREE.Vector3();
    this._fromTarget = new THREE.Vector3();
    this._bindButtons();
  }

  _bindButtons() {
    document.querySelectorAll("#camera-presets .preset").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#camera-presets .preset").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.set(btn.dataset.preset);
      });
    });
  }

  set(preset) {
    this.preset = preset;
    this._blend = 0;
    this._from.copy(this.camera.position);
    this._fromTarget.copy(this.controls.target);
    this.controls.enabled = preset === "panorama";
  }

  update(dt, tiger, pheasant) {
    if (this.preset === "pheasant" && !pheasant) this.set("panorama"); // 鸟类暂不上场
    const desired = new THREE.Vector3();
    const look = new THREE.Vector3();
    switch (this.preset) {
      case "scroll":
      case "plum":
      case "pine": {
        const scroll=this.birds?.scroll;
        if(!scroll){this.set("panorama");return}
        scroll.frame(this.preset,this.scrollIndex??0,this.camera,desired,look);
        break;
      }
      case "birds": {
        if (!this.birds?.frame(this.birdIndex ?? 0, desired, look)) {
          this.set("panorama");
          return;
        }
        break;
      }
      case "follow": {
        // 随虎：斜后上方，取画谱"回望"之势
        const back = new THREE.Vector3(0, 0, -1).applyQuaternion(tiger.group.quaternion);
        // 有幼虎（tiger._familyCub）时取母子中点并后撤抬高，保证「一大一小」同框
        const cub = tiger._familyCub?.group ?? null;
        look.copy(tiger.group.position);
        if (cub) look.add(cub.position).multiplyScalar(0.5);
        const eyes=this.facePortrait?.entity.userData.tigerV3?.eyes?.userData.eyes;
        if(eyes?.length===2){
          const [{mesh:a},{mesh:b}]=eyes;
          a.getWorldPosition(look);
          b.getWorldPosition(desired);
          const span=look.distanceTo(desired);
          const forward=a.getWorldDirection(new THREE.Vector3()).add(b.getWorldDirection(new THREE.Vector3())).normalize();
          const up=forward.clone().cross(new THREE.Vector3().subVectors(look,desired)).normalize();
          look.lerp(desired,.5).addScaledVector(up,-.32*span);
          desired.copy(look).addScaledVector(forward,span*Math.max(5.5,7/this.camera.aspect));
          // Follow the head without a lag between gaze and camera during a turn.
          if(this._blend===1)this.controls.target.copy(look);
          break;
        }
        if (this.familyPortrait) {
          look.y += .86;
          const portrait=this.familyPortrait;
          const offset=new THREE.Vector3(), focus=new THREE.Vector3();
          const distance=Math.max(4.65,7.2/this.camera.aspect,
            cub ? cub.position.distanceTo(tiger.group.position)*1.45 : 0);
          // Compare sightlines to both bodies. Keep the previous angle when scores are close.
          let best=Infinity;
          const targets=cub?[tiger.group,cub]:[tiger.group];
          for(const angle of [0,.52,-.52,Math.PI,Math.PI+.52,Math.PI-.52]){
            offset.set(Math.cos(angle),.34,Math.sin(angle))
              .multiplyScalar(distance).applyQuaternion(tiger.group.quaternion).add(look);
            let score=portrait.angle===angle?-.8:0;
            for(const t of targets){
              focus.copy(t.position);
              const dx=offset.x-focus.x,dz=offset.z-focus.z;
              const blocked=(x,z,r)=>{
                const k=((x-focus.x)*dx+(z-focus.z)*dz)/(dx*dx+dz*dz || 1);
                return k>.04 && k<1 && Math.hypot(x-focus.x-k*dx,z-focus.z-k*dz)<r;
              };
              for(const rock of portrait.rocks) if(blocked(rock.x,rock.z,rock.r))score+=3;
              for(const b of portrait.grove.bamboos) if(blocked(b.x,b.z,(b.radius||.08)+.24))score++;
            }
            if(score<best){best=score;desired.copy(offset);portrait.next=angle;}
          }
          portrait.angle=portrait.next;
          if(this._blend===1)desired.lerp(this.camera.position,Math.exp(-dt*5));
          break;
        }
        look.y += 1.2;
        desired.copy(look)
          .addScaledVector(back, cub ? 8.2 : 6.5)
          .add(new THREE.Vector3(cub ? 2.8 : 2.2, cub ? 3.6 : 3.0, 0));
        break;
      }
      case "rabbit": {
        const p=this.rabbit.group.position;
        desired.set(p.x+1.7,p.y+.72,p.z+1.95);
        look.set(p.x,p.y+.26,p.z);
        break;
      }
      case "pheasant": {
        const p = pheasant.group.position;
        desired.set(p.x + 3.4, p.y + 2.0, p.z + 3.8);
        look.set(p.x, p.y + 0.3, p.z);
        break;
      }
      case "stream": {
        // 溪涧平远：低机位顺水而望
        desired.set(-2, 3.2, -20);
        look.set(2, 0.2, 8);
        break;
      }
      default: {
        // 全景：屏风正面，金地为底
        desired.set(-20, 13.2, -7);
        look.set(6.25, 7, -.3);
        break;
      }
    }
    if (this.preset === "panorama") {
      if (this._blend < 1) {
        this._blend = Math.min(this._blend + dt * 1.5, 1);
        const k = ease(this._blend);
        this.camera.position.lerpVectors(this._from, desired, k);
        this.controls.target.lerpVectors(this._fromTarget, look, k);
      }
      this.controls.update();
      return;
    }
    // 平滑趋近目标机位
    this._blend = Math.min(this._blend + dt * 1.2, 1);
    const k = ease(this._blend);
    this.camera.position.lerpVectors(this._from, desired, k);
    this._from.copy(this.camera.position);
    this.controls.target.lerp(look, Math.min(dt * 5, 1));
    this.camera.lookAt(this.controls.target);
  }
}

function ease(t) { return t * t * (3 - 2 * t); }

export function updateAgentPanel(tiger, rabbit, custom, pheasants) {
  const t = document.getElementById("tiger-state");
  const r = document.getElementById("rabbit-state");
  const u = document.getElementById("custom-state");
  const p = document.getElementById("pheasant-state");
  if (t) {
    t.textContent = tiger.state;
    const row = t.closest(".agent");
    if (row && tiger.agentProfile) {
      row.dataset.agentId = tiger.agentProfile.id;
      row.dataset.foodChainLevel = tiger.agentProfile.foodChainLevel;
      row.dataset.llm = tiger.mind?.llm?.model || "";
    }
  }
  if (r && rabbit) {
    r.textContent = rabbit.stateLabel;
    const row = r.closest(".agent");
    if (row && rabbit.agentProfile) {
      row.dataset.agentId = rabbit.agentProfile.id;
      row.dataset.foodChainLevel = rabbit.agentProfile.foodChainLevel;
      row.dataset.llm = rabbit.mind?.llm?.model || "";
    }
  }
  if (u && custom) u.textContent = custom.stateLabel;
  if (p && pheasants) {
    const list = Array.isArray(pheasants) ? pheasants : [pheasants];
    p.textContent = list.map((x) => x.stateLabel).join(" · ") || "—";
  }
}
