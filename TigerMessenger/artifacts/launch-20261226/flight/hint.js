function flightHint(state, nearTiger, summoned) {
  if (state === "flying") {
    return "跟随罗盘飞向小虎：WASD 飞行，Space 升，Ctrl 降，F 索降";
  }
  if (state === "climbing") {
    return "登艇中……";
  }
  if (state === "descending") {
    return "索降中……";
  }
  if (state === "idle") {
    if (nearTiger) {
      return "按 E 接信";
    }
    if (summoned) {
      return "走到垂绳下方，按 F 登艇";
    }
    return "按 Q 召唤热气球，再到绳下按 F 登艇";
  }
  return "";
}
