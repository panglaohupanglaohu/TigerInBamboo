// 移植桩：虎眼点光已在场景内（挂于头组），无需集中注册表
export function registerLocalLight() { return { id: 'swamp-tiger-eye-stub' }; }
export function getLocalLightHub() { return { register: registerLocalLight }; }
