// Interactive Engine · 需求模型（need-based AI）
// 做法取自游戏业界的「双阈值需求」：低于 low 才起意去满足，一直满足到高于 high 才罢手——
// 单阈值会让角色吃一口、走开、再回来吃一口；双阈值（迟滞）才像真的饿了吃饱为止。
export class Need {
  /** value：0 空 → 1 满；drainSec：从满到空所需世界秒 */
  constructor({ value = 0.6, drainSec = 480, low = 0.35, high = 0.8, label = "" } = {}) {
    this.value = value; this.drainSec = drainSec; this.low = low; this.high = high; this.label = label;
    this.active = value < low;
  }
  update(dtWorld, rate = 1) {
    this.value = Math.max(0, this.value - (dtWorld / this.drainSec) * rate);
    if (this.value < this.low) this.active = true;
    return this.active;
  }
  feed(amount) {
    this.value = Math.min(1, this.value + amount);
    if (this.value >= this.high) this.active = false;
  }
  /** 迫切度 0..1：越空越急（效用评分用） */
  get urgency() { return Math.min(1, Math.max(0, (this.high - this.value) / this.high)); }
  describe() { return this.value < this.low * 0.5 ? "很饿" : this.active ? "饿了" : this.value > this.high ? "饱足" : "尚可"; }
}

/**
 * 环境容纳量 K（logistic）：族群不是靠一个写死的上限封顶，而是被资源托住。
 * 鱼靠芦苇（荫蔽与落虫）和水量；锦鸡靠成竹（竹米与林下虫）。hardCap 只是硬上限。
 */
export function carryingCapacity({ reedClumps, matureBamboo, rain }, hard) {
  return {
    fish: Math.max(2, Math.min(hard.fish, Math.round(2 + reedClumps * 0.42 + (rain ? 1 : 0)))),
    pheasant: Math.max(2, Math.min(hard.pheasant, Math.round(2 + matureBamboo / 22))),
  };
}
