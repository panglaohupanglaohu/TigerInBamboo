/* 草卡动层（先静后动）：只读 grass-cards-still.js 冻结的卡片，按镜头方向给视角 alpha、按时间给风摆角。
 * 原版 REACode/src/grasscards.js 的 viewAlphaRaw / viewAlpha / swayAngle 逐行搬来，算法与常量不变。 */

/**
 * 视角 alpha：卡片越接近"正对相机"越实，越接近侧看越透。
 *
 * 用的是卡片法线（卡片平面朝向 rot 方向）与视线的关系，再乘一个 floor ——
 * 关键在**不要归零**：归零会闪（20 片卡一起消失/出现），片子里侧看只是变淡。
 * 1205420678859632640 那句 "alpha is view angle modulated by leaf texture mapped to a
 * sphere" 是同一件事的另一种做法（把视角映到球面再查叶子贴图），这里是解析式。
 */
/** 不设下限的原始视角因子：|dot(法线, 视线)|。侧看时就是 0 —— 硬剔除的判定用的就是它。 */
export function viewAlphaRaw(card, camDir) {
  const nx = Math.cos(card.rot);
  const nz = Math.sin(card.rot);
  return Math.abs(nx * camDir.x + nz * camDir.z);
}

export function viewAlpha(card, camDir, floor = 0.22) {
  // 卡片平面法线（绕 Y 转 rot）
  const nx = Math.cos(card.rot);
  const nz = Math.sin(card.rot);
  const d = Math.abs(nx * camDir.x + nz * camDir.z);
  return floor + (1 - floor) * Math.min(1, d * 1.6);
}

/** 风摆：整片卡绕根部转一个小角度，相位按卡片自己的 phase 错开。 */
export function swayAngle(card, t, wind = 0.55, speed = 1.6) {
  return Math.sin(t * speed + card.phase) * 0.22 * wind * (0.6 + 0.4 * Math.abs(Math.sin(card.phase * 3)));
}
