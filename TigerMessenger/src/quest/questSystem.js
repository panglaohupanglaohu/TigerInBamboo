// =====================================================================
//  任务系统：接信 → 送达
// =====================================================================
import * as THREE from "three";
import { setGroup, townRewardEarned, unlockTownReward } from "../ui/uiLayers.js?v=ui-layers-r6-joystick";
import { P } from "../core/params.js";
import { createNpc, setNpcMarker, animateMarkers } from "./npc.js";
import {
  elQuestStatus,
  elScoreNum,
  elScoreTotal,
  elLetterList,
  elCompassNeedle,
  elCompassLabel,
  elJournalPanel,
  elJournalList,
  elJournalToggle,
  elJournalClear,
  showToast,
  showBubble,
  hideBubble,
  showNpcHint,
  hideNpcHint,
} from "../ui/hud.js";
import { sfxPickup, sfxDeliver, sfxWin } from "../audio/sfx.js";
import { WORLD_SCALE } from "../world/worldScale.js";
import {
  recordDelivery,
  recordPickup,
  journalCount,
  renderJournalList,
  clearJournal,
  warmMemoryBridge,
} from "./letterJournal.js";
import { withQuestWorldIds } from "../world/citadel/questAdapter.js";

/**
 * 信件任务：寄件人 → 收件人
 * pos 的 y 会被贴到平台顶面
 */
const QUEST_DEFS_BASE = [
  {
    id: "q1",
    letter: "竹林邀请函",
    sender: { name: "小虎", pos: [3, 0, 4], color: 0xff9e6b },
    receiver: { name: "阿竹", pos: [6, 1.2, -4], color: 0x7dffb2 },
  },
  {
    id: "q2",
    letter: "夜色明信片",
    sender: { name: "月见", pos: [-7, 1.5, -2], color: 0xc9a8ff },
    receiver: { name: "星野", pos: [-9, 4.2, 7], color: 0x9ec5ff },
  },
  {
    id: "q3",
    letter: "密信 · 检查点",
    sender: { name: "驿站", pos: [0, 2.0, -12], color: 0xffe08a },
    receiver: { name: "远方", pos: [7, 3.5, 11], color: 0xff8ab8 },
  },
  {
    id: "q4",
    letter: "月光回信",
    sender: { name: "阿竹", pos: [13, 3.6, -3], color: 0x7dffb2 },
    receiver: { name: "月影", pos: [-4, 4.8, -18], color: 0xa8d4ff },
  },
];

/** 任务 NPC 是主岛布局锚点：缩放 x/z，保留 y 高度与交互半径。 */
export const QUEST_DEFS = QUEST_DEFS_BASE.map((q) =>
  withQuestWorldIds({
    ...q,
    sender: {
      ...q.sender,
      pos: [q.sender.pos[0] * WORLD_SCALE, q.sender.pos[1], q.sender.pos[2] * WORLD_SCALE],
    },
    receiver: {
      ...q.receiver,
      pos: [q.receiver.pos[0] * WORLD_SCALE, q.receiver.pos[1], q.receiver.pos[2] * WORLD_SCALE],
    },
  })
);

/**
 * @param {object} deps
 * @param {THREE.Scene} deps.scene
 * @param {object[]} deps.platforms 世界平台（用于 NPC 贴地）
 * @param {object} deps.player 玩家状态（position / holdingLetter）
 * @param {THREE.Group} deps.messengerMesh 信使模型（切换 letter 道具可见性）
 * @param {THREE.PointLight} deps.holdAura 持信光环
 * @param {THREE.PerspectiveCamera} deps.camera 气泡投影用
 * @param {() => boolean} deps.isGameStarted 未开始前不交互
 */
export function createQuestSystem({
  scene, platforms, player, messengerMesh, holdAura, camera, isGameStarted,
  /** 送信人是否正在驾驶载具——是则不许接信/送信（见 main.js 的同名闸） */
  guideFirstFlight = false,
  getStoryRoute = () => null,
  isBusyRiding = () => false,
}) {
  let questIndex = 0;
  let deliveredCount = 0;
  /** @type {'idle'|'carry'} */
  let questPhase = "idle";

  /** @type {Map<string, THREE.Group>} */
  const npcGroups = new Map();

  // 为每个任务创建 sender / receiver NPC
  for (const q of QUEST_DEFS) {
    npcGroups.set(`${q.id}-sender`, createNpc(scene, platforms, q.sender, "sender"));
    npcGroups.set(`${q.id}-receiver`, createNpc(scene, platforms, q.receiver, "receiver"));
  }

  elScoreTotal.textContent = String(QUEST_DEFS.length);

  // ---------- 信使记忆（信袋） ----------
  // 信袋状态行（四层记忆桥接提示）
  let elJournalStatus = document.getElementById("journal-status");
  if (!elJournalStatus && elJournalPanel) {
    elJournalStatus = document.createElement("p");
    elJournalStatus.id = "journal-status";
    elJournalStatus.className = "journal-status";
    const h2 = elJournalPanel.querySelector("h2");
    if (h2 && h2.nextSibling) elJournalPanel.insertBefore(elJournalStatus, h2.nextSibling);
    else elJournalPanel.appendChild(elJournalStatus);
  }

  function refreshJournalUI() {
    renderJournalList(elJournalList, elJournalStatus);
    if (elJournalToggle) {
      const n = journalCount();
      elJournalToggle.textContent = n > 0 ? `信袋 · ${n}` : "信袋";
    }
  }

  const reward = document.getElementById("town-reward");
  if (journalCount() > 0) unlockTownReward();
  function syncReward() {
    if (!reward) return;
    const ready = townRewardEarned();
    reward.textContent = ready ? "✦ 建城" : "建城奖励";
    reward.title = ready ? "打开建城奖励，建造和保存城堡" : "送达第一封信，解锁建城";
    reward.setAttribute("aria-label", reward.title);
    reward.setAttribute("aria-disabled", String(!ready));
  }
  syncReward();
  reward?.addEventListener("click", () => {
    if (!townRewardEarned()) return showToast(reward.title, 3);
    if (!document.getElementById("morris-townscaper-hud")) return showToast("建城场景尚未就绪，请稍后再试", 3);
    toggleJournal(false);
    setGroup("build");
  });

  // 预热主站记忆模块（不阻塞）
  warmMemoryBridge().catch(() => {});

  function toggleJournal(force) {
    if (!elJournalPanel) return;
    const open =
      typeof force === "boolean" ? force : !elJournalPanel.classList.contains("open");
    elJournalPanel.classList.toggle("open", open);
    if (open) refreshJournalUI();
  }

  if (elJournalToggle) {
    elJournalToggle.addEventListener("click", (e) => {
      e.preventDefault();
      toggleJournal();
    });
  }
  if (elJournalClear) {
    elJournalClear.addEventListener("click", (e) => {
      e.preventDefault();
      clearJournal();
      refreshJournalUI();
      showToast("信袋已清空", 1.6);
    });
  }
  window.addEventListener("keydown", (e) => {
    if (e.code === "KeyL" && !e.repeat && !e.metaKey && !e.ctrlKey) {
      toggleJournal();
    }
  });
  refreshJournalUI();

  function setCheckpointHere() {
    if (player.checkpoint) player.checkpoint.copy(player.position);
  }

  function refreshLetterList() {
    if (!elLetterList) return;
    elLetterList.innerHTML = "";
    for (let i = 0; i < QUEST_DEFS.length; i++) {
      const q = QUEST_DEFS[i];
      const li = document.createElement("li");
      const dot = document.createElement("span");
      dot.className = "dot";
      let label = q.letter;
      if (i < questIndex) {
        dot.classList.add("done");
        li.classList.add("muted");
      } else if (i === questIndex) {
        dot.classList.add("active");
        if (questPhase === "carry") label += ` → ${q.receiver.name}`;
        else label += ` @ ${q.sender.name}`;
      }
      li.appendChild(dot);
      li.appendChild(document.createTextNode(label));
      elLetterList.appendChild(li);
    }
  }

  function refreshNpcHighlights() {
    for (let i = 0; i < QUEST_DEFS.length; i++) {
      const q = QUEST_DEFS[i];
      const s = npcGroups.get(`${q.id}-sender`);
      const r = npcGroups.get(`${q.id}-receiver`);
      const isCurrent = i === questIndex;

      if (!isCurrent) {
        setNpcMarker(s, false);
        setNpcMarker(r, false);
      } else if (questPhase === "idle") {
        setNpcMarker(s, true);
        setNpcMarker(r, false);
      } else {
        setNpcMarker(s, false);
        setNpcMarker(r, true);
      }
    }
  }

  let flightLine = null;
  let lastHint = "";
  function updateFlightHint(state, nearTiger, canBoard) {
    const route = getStoryRoute();
    const title = flightLine.previousElementSibling;
    const place = route ? "家书 · " + route.place : "乘热气球，找到小虎";
    if (title.textContent !== place) title.textContent = place;
    const hint = route
      ? route.reachable ? route.hint
        : state === "flying" ? route.hint + "<br>W 前进 · A/D 转向 · Space 上升 · Ctrl 下降"
        : canBoard || state === "climbing" || state === "descending" ? flightHint(state, false, canBoard)
        : route.hint
      : flightHint(state, nearTiger, canBoard);
    if (hint === lastHint) return;
    lastHint = hint;
    flightLine.innerHTML = hint.replace(/\b(WASD|Space|Ctrl|F|Q|E)\b/g, "<kbd>$1</kbd>");
  }

  function updateQuestUI() {
    flightLine = null;
    lastHint = "";
    const q = QUEST_DEFS[questIndex];
    elScoreNum.textContent = String(deliveredCount);
    refreshLetterList();

    if (!q) {
      elQuestStatus.innerHTML =
        `<span class="done">全部送达！</span><br />夜色信使任务完成。`;
      if (elCompassLabel) elCompassLabel.textContent = "完成";
      return;
    }

    if (guideFirstFlight && questIndex === 0 && questPhase === "idle") {
      elQuestStatus.innerHTML = '<strong>乘热气球，找到小虎</strong><span id="quest-flight" aria-live="polite"></span>';
      flightLine = elQuestStatus.querySelector("#quest-flight");
      updateFlightHint("idle", false, false);
      if (elCompassLabel) elCompassLabel.textContent = q.sender.name;
    } else if (questPhase === "idle") {
      elQuestStatus.innerHTML =
        `任务 ${questIndex + 1}：接过 <strong>${q.letter}</strong><br />` +
        `前往寄件人 <strong>${q.sender.name}</strong>`;
      if (elCompassLabel) elCompassLabel.textContent = q.sender.name;
    } else {
      elQuestStatus.innerHTML =
        `任务 ${questIndex + 1}：送达 <strong>${q.letter}</strong><br />` +
        `交给收件人 <strong>${q.receiver.name}</strong>`;
      if (elCompassLabel) elCompassLabel.textContent = q.receiver.name;
    }
  }

  /** 罗盘：针尖指向当前目标（屏幕上为相对相机前向的水平角） */
  function updateCompass() {
    if (!elCompassNeedle) return;
    const q = QUEST_DEFS[questIndex];
    if (!q) {
      elCompassNeedle.style.transform = "rotate(0deg)";
      return;
    }
    const targetNpc =
      questPhase === "idle"
        ? npcGroups.get(`${q.id}-sender`)
        : npcGroups.get(`${q.id}-receiver`);
    const route = flightLine && getStoryRoute();
    if (!route && !targetNpc) return;
    const label = route?.place ?? (questPhase === "idle" ? q.sender.name : q.receiver.name);
    if (elCompassLabel && elCompassLabel.textContent !== label) elCompassLabel.textContent = label;

    // 球面：目标在玩家切平面上的方向 vs 相机前向（均去掉径向）
    const up = new THREE.Vector3().copy(player.position).normalize();
    const toTarget = new THREE.Vector3()
      .subVectors(route?.position ?? targetNpc.position, player.position)
      .addScaledVector(up, 0);
    toTarget.addScaledVector(up, -toTarget.dot(up));
    if (toTarget.lengthSq() < 1e-8) {
      elCompassNeedle.style.transform = "rotate(0deg)";
      return;
    }
    toTarget.normalize();

    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    camDir.addScaledVector(up, -camDir.dot(up));
    if (camDir.lengthSq() < 1e-8) camDir.set(0, 0, -1);
    else camDir.normalize();

    const camRight = new THREE.Vector3().crossVectors(camDir, up).normalize();
    // 相对角：在切平面用 atan2(右分量, 前分量)
    const x = toTarget.dot(camRight);
    const z = toTarget.dot(camDir);
    // CSS positive rotation is clockwise, x points towards camera right.
    const deg = (Math.atan2(x, z) * 180) / Math.PI;
    elCompassNeedle.style.transform = `rotate(${deg}deg)`;
  }

  /** 球面世界：用欧氏距离（弦长）做靠近判定，阈值略放宽 */
  function horizontalDist(a, b) {
    return a.distanceTo(b);
  }

  function tryInteract() {
    if (!isGameStarted()) return;
    const q = QUEST_DEFS[questIndex];
    if (!q) return;

    if (questPhase === "idle") {
      const s = npcGroups.get(`${q.id}-sender`);
      if (horizontalDist(player.position, s.position) <= P.talkRange) {
        questPhase = "carry";
        player.holdingLetter = true;
        messengerMesh.userData.letter.visible = true;
        holdAura.intensity = 1.2;
        setCheckpointHere();
        recordPickup({
          id: q.id,
          letter: q.letter,
          from: q.sender.name,
          to: q.receiver.name,
        });
        sfxPickup();
        showToast(`已接过「${q.letter}」→ 去找 ${q.receiver.name}`);
        refreshNpcHighlights();
        updateQuestUI();
      }
    } else {
      const r = npcGroups.get(`${q.id}-receiver`);
      if (horizontalDist(player.position, r.position) <= P.talkRange) {
        player.holdingLetter = false;
        messengerMesh.userData.letter.visible = false;
        holdAura.intensity = 0;
        deliveredCount += 1;
        setCheckpointHere();
        recordDelivery({
          id: `${q.id}_${Date.now()}`,
          letter: q.letter,
          from: q.sender.name,
          to: q.receiver.name,
        });
        refreshJournalUI();
        sfxDeliver();
        const unlocked = unlockTownReward();
        syncReward();
        showToast(`「${q.letter}」已送达 ${q.receiver.name}！` + (unlocked ? "  已解锁建城奖励" : ""), unlocked ? 5 : 3);
        questIndex += 1;
        questPhase = "idle";
        refreshNpcHighlights();
        updateQuestUI();
        if (questIndex >= QUEST_DEFS.length) {
          sfxWin();
          const total = journalCount();
          showToast(
            `全部信件送达 · 你是真正的夜色信使（信袋共 ${total} 封）`,
            4
          );
          toggleJournal(true);
        }
      }
    }
  }

  // E 键交互（规格对齐实验页）：靠近显示「[E] 与居民交谈」，按 E 接信/送达
  const _bubbleWorld = new THREE.Vector3();

  /** 当前可交互的目标 NPC（在对话距离内才返回） */
  function currentTarget() {
    // 坐在飞艇/飞行器/小船上不算「站在居民面前」：搭乘期 player.position 是座位，
    // 载具停在村口就会落进 talkRange，隔着船舷接信送信。
    // 闸放在这里而不是 keydown 里：提示气泡与「[E] 与居民交谈」一并跟着消失。
    if (isBusyRiding()) return null;
    const q = QUEST_DEFS[questIndex];
    if (!q) return null;
    const key = questPhase === "idle" ? `${q.id}-sender` : `${q.id}-receiver`;
    const g = npcGroups.get(key);
    return g && horizontalDist(player.position, g.position) <= P.talkRange ? g : null;
  }

  window.addEventListener("keydown", (e) => {
    if (e.code !== "KeyE" || e.repeat || !isGameStarted()) return;
    if (currentTarget()) tryInteract();
  });

  function updateInteraction(dt, state = "idle", canBoard = false) {
    if (!isGameStarted()) {
      hideBubble();
      hideNpcHint();
      return;
    }

    const q = QUEST_DEFS[questIndex];
    if (!q) {
      hideBubble();
      hideNpcHint();
      return;
    }

    const near = currentTarget();
    if (flightLine) updateFlightHint(state, !!near, canBoard);
    let text = "";
    if (near) {
      text =
        questPhase === "idle"
          ? `${q.sender.name}：这封「${q.letter}」拜托你了`
          : `${q.receiver.name}：是给我的信吗？`;
      _bubbleWorld.copy(near.position);
      _bubbleWorld.addScaledVector(near.position.clone().normalize(), 2.6);
      _bubbleWorld.project(camera);
      if (_bubbleWorld.z < 1) {
        showBubble(
          text,
          (_bubbleWorld.x * 0.5 + 0.5) * window.innerWidth,
          (-_bubbleWorld.y * 0.5 + 0.5) * window.innerHeight
        );
      } else {
        hideBubble();
      }
      showNpcHint();
    } else {
      hideBubble();
      hideNpcHint();
    }
  }

  refreshNpcHighlights();
  updateQuestUI();

  return {
    updateQuestUI,
    updateInteraction,
    updateCompass,
    animateMarkers: (t) => animateMarkers(npcGroups, t),
  };
}

function flightHint(state, nearTiger, canBoard) {
  if (state === "flying") {
    return "跟着罗盘飞向小虎，按 F 索降<br>WASD 飞行 · Space 上升 · Ctrl 下降";
  }
  if (state === "climbing") {
    return "登艇中……";
  }
  if (state === "descending") {
    return "索降中……";
  }
  if (state === "idle") {
    if (nearTiger) {
      return "按 E 接过小虎的竹林邀请函";
    }
    if (canBoard) {
      return "按 F 抓住垂绳，登上热气球";
    }
    return "按 Q 召唤热气球，再到绳下按 F 登艇";
  }
  return "";
}
