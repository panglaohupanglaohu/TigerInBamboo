// 各向异性形变桩：与 WorldMesh.shape.at(p, y) 同签名，用来覆盖 buildShore 的 shape 分支。
export const fakeShape = { at: (p, y) => [p.x * 1.08 + 0.06 * Math.sin(p.z * 1.3), p.z * 0.94 + 0.04 * Math.cos(p.x * 0.7) + y * 0] };
